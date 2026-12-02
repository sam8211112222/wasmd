//! ONNX inference worker built on tract (pure Rust): one process = one cold measurement.
//!
//! The same source is compiled twice: as a native binary (run directly or inside a
//! Docker container) and as a WASI module (wasm32-wasip1) that Wasmtime runs from a
//! precompiled `.cwasm`. It speaks the same protocol as the Node.js worker
//! (`src/benchmark.ts`): an `@@START` line as soon as the program runs, so the external
//! runner can time environment startup, and one `@@RESULT <json>` line at the end.
//!
//! Usage:
//!   tract-infer --model-name NAME --model-file PATH --inputs PATH --shape 1,3,224,224
//!               --count N [--labels PATH] [--reference PATH] [--dump-outputs PATH]
//!               [--runtime native|wasm]
use std::collections::HashMap;
use std::fs::{self, File};
use std::io::{Read, Seek, SeekFrom, Write};
use std::time::Instant;

use tract_onnx::prelude::*;

fn ms(start: Instant) -> f64 {
    start.elapsed().as_secs_f64() * 1000.0
}

/// Resident set size in bytes from /proc (Linux native only; None under WASI).
fn proc_status(field: &str) -> Option<u64> {
    let status = fs::read_to_string("/proc/self/status").ok()?;
    let line = status.lines().find(|l| l.starts_with(field))?;
    let kb: u64 = line.split_whitespace().nth(1)?.parse().ok()?;
    Some(kb * 1024)
}

/// CPU accounting of this process's cgroup (cgroup v2 `cpu.stat`) as a JSON object.
/// Inside a container this is the container's own cgroup, which disappears with the
/// container, so the worker has to report it. "null" where it cannot be read (WASI).
fn cgroup_cpu_stat() -> String {
    let Ok(text) = fs::read_to_string("/sys/fs/cgroup/cpu.stat") else {
        return "null".to_string();
    };
    let field = |name: &str| -> u64 {
        text.lines()
            .find_map(|l| l.strip_prefix(name).and_then(|rest| rest.trim().parse().ok()))
            .unwrap_or(0)
    };
    format!(
        "{{\"usage_usec\":{},\"nr_periods\":{},\"nr_throttled\":{},\"throttled_usec\":{}}}",
        field("usage_usec "),
        field("nr_periods "),
        field("nr_throttled "),
        field("throttled_usec ")
    )
}

fn rss() -> u64 {
    proc_status("VmRSS:").unwrap_or(0)
}

fn percentile(sorted: &[f64], p: f64) -> f64 {
    if sorted.is_empty() {
        return f64::NAN;
    }
    let rank = p / 100.0 * (sorted.len() - 1) as f64;
    let (lo, hi) = (rank.floor() as usize, rank.ceil() as usize);
    sorted[lo] + (sorted[hi] - sorted[lo]) * (rank - lo as f64)
}

fn argmax(values: &[f32]) -> usize {
    let mut best = 0;
    for (i, v) in values.iter().enumerate() {
        if *v > values[best] {
            best = i;
        }
    }
    best
}

fn read_f32(path: &str) -> std::io::Result<Vec<f32>> {
    let raw = fs::read(path)?;
    Ok(raw.chunks_exact(4).map(|b| f32::from_le_bytes([b[0], b[1], b[2], b[3]])).collect())
}

fn json_num(value: f64) -> String {
    if value.is_finite() {
        format!("{:.6}", value)
    } else {
        "null".to_string()
    }
}

fn json_opt(value: Option<f64>) -> String {
    value.map(json_num).unwrap_or_else(|| "null".to_string())
}

fn run(args: &HashMap<String, String>) -> TractResult<String> {
    let get = |key: &str| args.get(key).cloned().ok_or_else(|| TractError::msg(format!("missing --{}", key)));
    let shape: Vec<usize> = get("shape")?.split(',').map(|d| d.parse().unwrap()).collect();
    let count: usize = get("count")?.parse()?;
    let elements: usize = shape.iter().product();
    let runtime = args.get("runtime").cloned().unwrap_or_else(|| "native".to_string());
    let initial_rss = rss();

    // T3: model read
    let start = Instant::now();
    let model_bytes = fs::read(get("model-file")?)?;
    let model_read = ms(start);

    // T4: parse, optimise and plan the model (the equivalent of ONNX Runtime session creation)
    let start = Instant::now();
    let model = tract_onnx::onnx()
        .model_for_read(&mut &model_bytes[..])?
        .with_input_fact(0, f32::fact(&shape).into())?
        .into_optimized()?
        .into_runnable()?;
    let session_create = ms(start);
    let session_rss = rss();

    // Harness I/O, outside every timed phase.
    let mut inputs = File::open(get("inputs")?)?;
    let samples = (inputs.metadata()?.len() as usize / (elements * 4)).max(1);
    let labels: Option<Vec<usize>> = args.get("labels").and_then(|p| fs::read_to_string(p).ok()).map(|text| {
        text.trim().trim_matches(|c| c == '[' || c == ']').split(',').filter_map(|v| v.trim().parse().ok()).collect()
    });
    let reference: Option<Vec<f32>> = match (args.get("reference"), args.get("dump-outputs")) {
        (Some(path), None) => read_f32(path).ok(),
        _ => None,
    };

    let mut raw = vec![0u8; elements * 4];
    let mut latencies: Vec<f64> = Vec::with_capacity(count);
    let mut dumped: Vec<f32> = Vec::new();
    let (mut compared, mut agree, mut correct) = (0usize, 0usize, 0usize);
    let mut max_abs_diff = 0f32;

    // T5 / T6: inferences
    for i in 0..count {
        let sample = i % samples;
        inputs.seek(SeekFrom::Start((sample * elements * 4) as u64))?;
        inputs.read_exact(&mut raw)?;
        let values: Vec<f32> = raw.chunks_exact(4).map(|b| f32::from_le_bytes([b[0], b[1], b[2], b[3]])).collect();
        let tensor = Tensor::from_shape(&shape, &values)?;

        let start = Instant::now();
        let outputs = model.run(tvec!(tensor.into()))?;
        latencies.push(ms(start));

        // Correctness bookkeeping, outside the timed region.
        let view = outputs[0].to_array_view::<f32>()?;
        let out: Vec<f32> = view.iter().copied().collect();
        if args.contains_key("dump-outputs") {
            dumped.extend_from_slice(&out);
        }
        if i < samples {
            compared += 1;
            let top1 = argmax(&out);
            if let Some(labels) = &labels {
                if labels.get(sample) == Some(&top1) {
                    correct += 1;
                }
            }
            if let Some(reference) = &reference {
                let offset = sample * out.len();
                if offset + out.len() <= reference.len() {
                    let expected = &reference[offset..offset + out.len()];
                    if argmax(expected) == top1 {
                        agree += 1;
                    }
                    for (a, b) in out.iter().zip(expected) {
                        max_abs_diff = max_abs_diff.max((a - b).abs());
                    }
                }
            }
        }
    }
    let loaded_rss = rss();
    drop(model);
    let released_rss = rss();

    if let Some(path) = args.get("dump-outputs") {
        let bytes: Vec<u8> = dumped.iter().flat_map(|v| v.to_le_bytes()).collect();
        fs::write(path, bytes)?;
    }

    let total: f64 = latencies.iter().sum();
    let mut sorted = latencies.clone();
    sorted.sort_by(|a, b| a.partial_cmp(b).unwrap());
    let has_reference = reference.is_some() && compared > 0;
    let peak = proc_status("VmHWM:");

    Ok(format!(
        concat!(
            "{{\"success\":true,\"runtime\":\"{runtime}\",\"runtime_version\":\"tract-{version}\",",
            "\"node_version\":\"\",\"platform\":\"{os}-{arch}\",\"model\":\"{model}\",\"model_size\":{size},",
            "\"state\":\"cold\",\"inference_count\":{count},\"warmup_count\":0,\"node_boot_time\":0,\"import_time\":0,",
            "\"model_read_time\":{read},\"session_create_time\":{session},\"prime_session_create_time\":null,",
            "\"first_inference_time\":{first},\"mean_inference_time\":{mean},\"p50_inference_time\":{p50},",
            "\"p95_inference_time\":{p95},\"inference_total_time\":{total},\"throughput\":{throughput},",
            "\"top1_agreement\":{agreement},\"max_output_abs_diff\":{diff},\"top1_accuracy\":{accuracy},",
            "\"memory\":{{\"initial_rss\":{initial_rss},\"runtime_rss\":{initial_rss},\"session_rss\":{session_rss},",
            "\"peak_rss\":{peak_rss},\"peak_rss_source\":\"{peak_source}\",\"released_rss\":{released_rss},",
            "\"idle_rss\":null,\"idle_ms\":0,\"peak_cgroup_memory\":null,\"peak_cgroup_source\":null,",
            "\"memory_time_mb_s\":0,\"session_heap_used\":0,\"session_external\":0,\"session_array_buffers\":0}},",
            "\"cpu_stat\":{cpu_stat},",
            "\"warmup_latencies\":[],\"latencies\":[{latencies}]}}"
        ),
        runtime = runtime,
        version = env!("TRACT_VERSION"),
        os = std::env::consts::OS,
        arch = std::env::consts::ARCH,
        model = get("model-name")?,
        size = model_bytes.len(),
        count = count,
        read = json_num(model_read),
        session = json_num(session_create),
        first = json_num(latencies.first().copied().unwrap_or(f64::NAN)),
        mean = json_num(total / latencies.len() as f64),
        p50 = json_num(percentile(&sorted, 50.0)),
        p95 = json_num(percentile(&sorted, 95.0)),
        total = json_num(total),
        throughput = json_num(latencies.len() as f64 / (total / 1000.0)),
        agreement = json_opt(has_reference.then(|| agree as f64 / compared as f64)),
        diff = json_opt(has_reference.then(|| max_abs_diff as f64)),
        accuracy = json_opt((labels.is_some() && compared > 0).then(|| correct as f64 / compared as f64)),
        initial_rss = initial_rss,
        session_rss = session_rss,
        peak_rss = peak.unwrap_or(loaded_rss),
        peak_source = if peak.is_some() { "proc_vmhwm" } else { "unavailable" },
        released_rss = released_rss,
        cpu_stat = cgroup_cpu_stat(),
        latencies = latencies.iter().map(|v| format!("{:.4}", v)).collect::<Vec<_>>().join(","),
    ))
}

fn main() {
    // First output line: lets the external runner time environment startup (T1).
    println!("@@START");
    std::io::stdout().flush().ok();

    let argv: Vec<String> = std::env::args().skip(1).collect();
    let mut args = HashMap::new();
    for pair in argv.chunks(2) {
        if pair.len() == 2 && pair[0].starts_with("--") {
            args.insert(pair[0][2..].to_string(), pair[1].clone());
        }
    }
    match run(&args) {
        Ok(json) => println!("@@RESULT {}", json),
        Err(error) => {
            let message = format!("{:?}", error).replace('\\', "\\\\").replace('"', "'").replace('\n', " ");
            println!("@@RESULT {{\"success\":false,\"error\":\"{}\"}}", message);
            std::process::exit(1);
        }
    }
}
