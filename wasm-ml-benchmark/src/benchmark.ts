/**
 * Benchmark worker: one process = one measurement.
 *
 * The external runner (src/runner.ts) spawns this script on the host or inside a
 * fresh container and times T1 (environment startup) as the delay between the
 * spawn and the `@@START` marker printed below. Everything else (T2..T6 and the
 * memory lifecycle) is measured in-process and reported on the `@@RESULT` line.
 *
 * States:
 *   cold  import runtime -> read model -> create session -> N inferences
 *   warm  runtime already initialised by a throw-away session that was released;
 *         measures creating a new session + N inferences
 *   hot   session kept alive and warmed up with `--warmup` inferences;
 *         measures the following N inferences
 */
import { existsSync, readFileSync, writeFileSync, writeSync } from 'node:fs';
import { join } from 'node:path';
import { performance } from 'node:perf_hooks';
import { setTimeout as sleep } from 'node:timers/promises';

const nodeBootTime = performance.now();
writeSync(1, '@@START\n');

import { MemoryTimeline, peakRss, rssNow } from './memory.js';
import { SampleReader } from './samples.js';
import { MODELS } from './types.js';
import type { RuntimeAdapter, RuntimeKind, SessionLike, State, WorkerArgs, WorkerResult } from './types.js';

function parseArgs(argv: string[]): WorkerArgs {
  const opts = new Map<string, string>();
  for (let i = 0; i < argv.length; i += 2) {
    const key = argv[i];
    const value = argv[i + 1];
    if (!key?.startsWith('--') || value === undefined) throw new Error(`bad argument: ${key}`);
    opts.set(key.slice(2), value);
  }
  const runtime = opts.get('runtime') as RuntimeKind;
  const state = (opts.get('state') ?? 'cold') as State;
  const model = opts.get('model') ?? '';
  if (runtime !== 'native' && runtime !== 'wasm') throw new Error('--runtime must be native|wasm');
  if (!['cold', 'warm', 'hot'].includes(state)) throw new Error('--state must be cold|warm|hot');
  if (!MODELS[model]) throw new Error(`--model must be one of ${Object.keys(MODELS).join('|')}`);
  return {
    runtime,
    model,
    state,
    count: Number(opts.get('count') ?? 1),
    warmup: Number(opts.get('warmup') ?? 0),
    idleMs: Number(opts.get('idle-ms') ?? 0),
    modelsDir: opts.get('models-dir') ?? 'models',
    datasetsDir: opts.get('datasets-dir') ?? 'datasets',
    dumpOutputs: opts.get('dump-outputs'),
  };
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return NaN;
  const rank = (p / 100) * (sorted.length - 1);
  const lo = Math.floor(rank);
  const hi = Math.ceil(rank);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (rank - lo);
}

function argmax(data: Float32Array, offset = 0, length = data.length): number {
  let best = 0;
  for (let i = 1; i < length; i++) if (data[offset + i] > data[offset + best]) best = i;
  return best;
}

async function loadRuntime(kind: RuntimeKind): Promise<RuntimeAdapter> {
  const mod = kind === 'native' ? await import('./native.js') : await import('./wasm.js');
  return mod.loadRuntime();
}

async function main(): Promise<WorkerResult> {
  const args = parseArgs(process.argv.slice(2));
  const spec = MODELS[args.model];
  const timeline = new MemoryTimeline();
  const initialRss = timeline.sample(true);

  // T2: runtime import
  let t = performance.now();
  const runtime = await loadRuntime(args.runtime);
  const importTime = performance.now() - t;
  const runtimeRss = timeline.sample(true);

  // T3: model read
  const modelPath = join(args.modelsDir, spec.file);
  t = performance.now();
  const modelBytes = readFileSync(modelPath);
  const modelReadTime = performance.now() - t;

  // Harness I/O (not part of any timed phase).
  const elements = spec.shape.reduce((a, b) => a * b, 1);
  const reader = new SampleReader(join(args.datasetsDir, spec.dataset, 'inputs.bin'), elements);
  const labelsPath = join(args.datasetsDir, spec.dataset, 'labels.json');
  const labels: number[] | null = existsSync(labelsPath) ? JSON.parse(readFileSync(labelsPath, 'utf8')) : null;
  const referencePath = join(args.datasetsDir, 'reference', `${spec.name}.bin`);
  let reference: Float32Array | null = null;
  if (!args.dumpOutputs && existsSync(referencePath)) {
    const raw = readFileSync(referencePath);
    reference = new Float32Array(raw.buffer, raw.byteOffset, raw.byteLength / 4);
  }

  // Warm state: initialise the runtime with a throw-away session, then release it.
  let primeSessionCreateTime: number | null = null;
  if (args.state === 'warm') {
    t = performance.now();
    const prime = await runtime.createSession(modelBytes);
    primeSessionCreateTime = performance.now() - t;
    await prime.run({ [prime.inputNames[0]]: runtime.createTensor(reader.read(0), spec.shape) });
    await prime.release();
    timeline.sample(true);
  }

  // T4: session creation (includes WASM instantiation on the cold path)
  t = performance.now();
  const session: SessionLike = await runtime.createSession(modelBytes);
  const sessionCreateTime = performance.now() - t;
  const sessionRss = timeline.sample(true);
  const sessionMem = process.memoryUsage();

  const inputName = session.inputNames[0];
  const outputName = session.outputNames[0];

  // T5/T6: inferences
  const warmupLatencies: number[] = [];
  const latencies: number[] = [];
  const dumped: Float32Array[] = [];
  let firstInferenceTime = NaN;
  let compared = 0;
  let agree = 0;
  let correct = 0;
  let maxAbsDiff = 0;

  const total = args.warmup + args.count;
  for (let i = 0; i < total; i++) {
    const tensor = runtime.createTensor(reader.read(i), spec.shape);
    const start = performance.now();
    const outputs = await session.run({ [inputName]: tensor });
    const elapsed = performance.now() - start;

    if (i === 0) firstInferenceTime = elapsed;
    if (i < args.warmup) {
      warmupLatencies.push(elapsed);
    } else {
      latencies.push(elapsed);
    }

    // Correctness bookkeeping, outside the timed region.
    const out = outputs[outputName].data as Float32Array;
    const sampleIndex = i % reader.sampleCount;
    const top1 = argmax(out);
    if (args.dumpOutputs) dumped.push(Float32Array.from(out));
    if (i < reader.sampleCount) {
      compared++;
      if (labels && labels[sampleIndex] === top1) correct++;
      if (reference) {
        const offset = sampleIndex * out.length;
        if (argmax(reference, offset, out.length) === top1) agree++;
        for (let k = 0; k < out.length; k++) {
          const diff = Math.abs(out[k] - reference[offset + k]);
          if (diff > maxAbsDiff) maxAbsDiff = diff;
        }
      }
    }
    timeline.sample();
  }
  timeline.sample(true);

  // Memory lifecycle after the task.
  await session.release();
  reader.close();
  const releasedRss = timeline.sample(true);
  let idleRss: number | null = null;
  if (args.idleMs > 0) {
    await sleep(args.idleMs);
    idleRss = rssNow();
  }
  const peak = peakRss();
  const cgroup = timeline.cgroupPeak();

  if (args.dumpOutputs) {
    const length = dumped[0].length;
    const all = new Float32Array(dumped.length * length);
    dumped.forEach((row, i) => all.set(row, i * length));
    writeFileSync(args.dumpOutputs, new Uint8Array(all.buffer));
  }

  const sorted = [...latencies].sort((a, b) => a - b);
  const inferenceTotal = latencies.reduce((a, b) => a + b, 0);

  return {
    success: true,
    runtime: args.runtime,
    runtime_version: runtime.version,
    node_version: process.version,
    platform: `${process.platform}-${process.arch}`,
    model: spec.name,
    model_size: modelBytes.byteLength,
    state: args.state,
    inference_count: args.count,
    warmup_count: args.warmup,
    node_boot_time: nodeBootTime,
    import_time: importTime,
    model_read_time: modelReadTime,
    session_create_time: sessionCreateTime,
    prime_session_create_time: primeSessionCreateTime,
    first_inference_time: firstInferenceTime,
    mean_inference_time: inferenceTotal / latencies.length,
    p50_inference_time: percentile(sorted, 50),
    p95_inference_time: percentile(sorted, 95),
    inference_total_time: inferenceTotal,
    throughput: latencies.length / (inferenceTotal / 1000),
    top1_agreement: reference && compared > 0 ? agree / compared : null,
    max_output_abs_diff: reference && compared > 0 ? maxAbsDiff : null,
    top1_accuracy: labels && compared > 0 ? correct / compared : null,
    memory: {
      initial_rss: initialRss,
      runtime_rss: runtimeRss,
      session_rss: sessionRss,
      peak_rss: peak.bytes,
      peak_rss_source: peak.source,
      released_rss: releasedRss,
      idle_rss: idleRss,
      idle_ms: args.idleMs,
      peak_cgroup_memory: cgroup.bytes,
      peak_cgroup_source: cgroup.source,
      memory_time_mb_s: timeline.memoryTimeMbS(),
      session_heap_used: sessionMem.heapUsed,
      session_external: sessionMem.external,
      session_array_buffers: sessionMem.arrayBuffers,
    },
    warmup_latencies: warmupLatencies,
    latencies,
  };
}

main()
  .then((result) => {
    // Async write: a large payload must not hit EAGAIN on a pipe.
    const round = (v: number) => Math.round(v * 1e4) / 1e4;
    result.latencies = result.latencies.map(round);
    result.warmup_latencies = result.warmup_latencies.map(round);
    // No process.exit() on success: onnxruntime-node aborts in its static destructors
    // when the process is torn down that way; a natural exit is clean.
    process.stdout.write(`@@RESULT ${JSON.stringify(result)}\n`);
  })
  .catch((error: unknown) => {
    const message = error instanceof Error ? (error.stack ?? error.message) : String(error);
    writeSync(1, `@@RESULT ${JSON.stringify({ success: false, error: message })}\n`);
    process.exit(1);
  });
