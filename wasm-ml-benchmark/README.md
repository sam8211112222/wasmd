# wasm-ml-benchmark

**基於效能成本建模之 WebAssembly 與 Docker 機器學習推論部署決策研究**
**Performance Cost Modeling for Deployment Decisions of Machine Learning Inference
Using WebAssembly and Docker**

## Research questions

**核心研究問題**：在不同 CPU 資源限制下，能否僅以少量效能量測建立成本模型，預測 Docker 與
WebAssembly 執行 AI 推論的總執行時間，據以選擇較快的部署方案，並界定此方法的適用範圍？

**Main research question**: under different CPU limits, can a cost model fitted from a few
performance measurements predict the total execution time of AI inference on Docker and
WebAssembly, select the faster deployment, and identify the range in which this selection
is useful?

**RQ1：效能取捨與臨界點** — CPU 資源限制與推論次數如何改變 Docker 與 WebAssembly 的初始化、
首次推論與後續推論時間，以及兩者的效能切換臨界點？

**RQ1: trade-off and break-even point** — how do the CPU limit and the inference count
change initialisation, first-inference and steady-state inference time on Docker and
WebAssembly, and the break-even point between them?

**RQ2：預測準確性** — 成本模型預測總執行時間與臨界點的準確度為何，此準確度如何隨 CPU 資源
限制變化？

**RQ2: prediction accuracy** — how accurately does the cost model predict total execution
time and the break-even point, and how does this accuracy change with the CPU limit?

**RQ3：決策有效性** — 相較於固定使用單一部署方案或僅依冷啟動時間選擇，所提方法在各 CPU
資源限制下能降低多少總執行時間？

**RQ3: decision effectiveness** — compared with always using one deployment or choosing by
cold-start time alone, how much total execution time does the proposed method save under
each CPU limit?

**RQ4：泛化能力與量測成本** — 對未參與方法開發的 AI 模型，僅經少量效能量測後，預測誤差與
選擇正確率是否與開發模型相當？

**RQ4: generalisation and measurement cost** — for AI models not used in developing the
method, are the prediction error and decision accuracy after a few measurements comparable
to those of the development models?

RQ2 and RQ3 are the main contributions; RQ1 provides the basis and RQ4 shows that the
method is not tied to the models it was developed on.

| RQ | Experiments | Metrics | Result (details in *CPU limits* and `results-linux-rust/`) |
|---|---|---|---|
| RQ1 | 1, 3, under every CPU limit | `S`, `F`, `I`; break-even point `N*`; throttling statistics | Of 60 workloads WASM is faster for 27 without a limit, 19 at 0.75 CPU, 9 at 0.5 CPU and 6 at 0.25 CPU: the break-even point moves towards smaller `N` and then disappears |
| RQ2 | 2, 3 | MAPE with 95% CI; predicted vs observed `N*` | MAPE 4.4% without a limit, 4.1% at 1 CPU, 5.6% at 0.75 CPU, 9.7% at 0.5 CPU, 14.5% at 0.25 CPU. Without a limit all 9 predicted break-even points were observed (error 4.7% to 24.7%) and both "no break-even" predictions were confirmed |
| RQ3 | 4 | decision accuracy; total time relative to the oracle | On the 60 common workloads the total time of the proposed method is never above that of a baseline: +0.00% to +0.44% over the oracle, against +0.44% to +7.10% for "always Docker" |
| RQ4 | 2, 4 on the held-out models | held-out MAPE and decision accuracy; profiling time | Without a limit: held-out MAPE 3.43% (development 4.49%), 35/35 correct. Under limits held-out and development MAPE stay close (3.88 / 4.30%, 5.49 / 5.61%, 10.70 / 9.02%, 15.69 / 13.72% at 1, 0.75, 0.5, 0.25 CPU). Profiling takes 96.2% less time than the full measurement |

**Range of applicability.** The method is useful where a trade-off exists, which on this
setup means 0.75 CPU and above. At 0.5 CPU and below the trade-off mostly disappears and
the choice degenerates to "use Docker": on the held-out models at 0.5 CPU "always Docker"
is correct for 23/24 workloads and the proposed method for 21/24, and on the dense runs
close to the predicted break-even points "always Docker" is better at 0.5 and 0.25 CPU
(33/35 against 23/35, 13/13 against 7/13).

## Scope

| Item | Status |
|---|---|
| Cold-start cost measurement | kept (input to the model) |
| Steady-state inference measurement | kept (input to the model) |
| Break-even cost model | **core** |
| Deployment decision method | **core** |
| Deployment decision tool (CLI) | **core** |
| Prediction validation on new models | **core** |
| CPU limits (1, 0.75, 0.5, 0.25 CPU) with throttling statistics | **core**: second factor of every research question, and the range of applicability |
| Memory usage | supplementary metric |
| Memory history dependence, session/process lifecycle | future work (pilot data kept, see below) |
| SIMD analysis, allocator internals, distributed systems, training, quantisation, dynamic resource management, real serverless platforms | out of scope |

Validity is limited to: a single Linux VM with a fixed specification, CPU only, ONNX
image-classification models, one inference engine (tract, Rust) compiled both natively
and to WebAssembly. The two deployments are not treated as equivalent in isolation or
security.

### Related work and positioning

Comparing WebAssembly with containers is not new, and this project does not claim to be
the first to do so. Measurements of start-up and execution time of the two are background
here, not a contribution.

| Work | What it addresses | Difference from this project |
|---|---|---|
| Shillaker and Pietzuch, *Faasm: Lightweight Isolation for Efficient Stateful Serverless Computing* (USENIX ATC 2020, arXiv:2002.09344) | a serverless runtime that isolates functions with WebAssembly and lets them share memory; reports ML inference and training results against a container-based platform | builds a new runtime; does not decide, per workload, between an existing WASM runtime and an existing container |
| Kang et al., *HybridServe: Adaptive WebAssembly-Container Runtime Selection for Edge Serverless Computing* (WoSC11 '25, doi:10.1145/3774899.3775011) | selecting between a WebAssembly and a container runtime in edge serverless computing | closest in goal. Only the bibliographic record was checked so far: read the full text and state the difference precisely before citing it |

What this project contributes is narrower: a three-parameter cost model fitted from a few
short profiling runs, the deployment decision derived from it, its validation on held-out
models against simple baselines, its evaluation under four CPU limits, and the range in
which it is useful (0.75 CPU and above on this setup; it is least reliable close to the
break-even point).

## Cost model

Three parameters per deployment `r` (`w` = WASM, `d` = Docker):

| Parameter | Definition | Measured as |
|---|---|---|
| `S` | environment and model initialisation | T1 startup + T2 runtime import + T3 model read + T4 session creation |
| `F` | first inference | first `session.run()` |
| `I` | steady-state inference | mean of all later `session.run()` calls |

```
T_r(N) = S_r + F_r + (N - 1) * I_r                     total time of N inferences from a cold start
N*     = 1 + (S_d + F_d - S_w - F_w) / (I_w - I_d)     break-even point
r*     = argmin over r in {w, d} of T_r(N)             decision
```

Special cases handled by the tool: no break-even for `N >= 1` (one deployment always
wins), a difference that is within profiling noise (bootstrap interval of
`T_w(N) - T_d(N)` contains 0), and a break-even point or `N` beyond the validated range.

**Profiling** (the "small number of measurements"): by default 5 cold runs of 10
inferences per deployment, plus one discarded run each. Parameters are the per-term
medians over those runs.

**Deployments compared**

Both come from the same Rust source (`rust/tract-infer`, inference engine: tract).

| | Deployment | How it runs | Group id |
|---|---|---|---|
| `w` | WebAssembly | host process: Wasmtime runs the module (`wasm32-wasip1`, SIMD128) from an ahead-of-time compiled `.cwasm`, so nothing is compiled at start | R2 |
| `d` | Docker | fresh container (`ubuntu:24.04` + native binary + models) | R3 |
| | native process | reference only: the native binary without a container | R1 |

Why this pair: with ONNX Runtime's WASM build inside Node.js (the earlier pilot, groups
G1-G4) the WASM side needs about 175 ms just to initialise the runtime, more than the
roughly 100 ms a container costs on Linux, so Docker won for every model and every
inference count. A precompiled module on a standalone runtime starts in about 17 ms,
which restores a real trade-off: WASM starts sooner, native code infers faster.

## Quick start

Run everything on one Linux machine or VM (see *Environment* below).

```bash
nvm use                 # Node.js 22 (.nvmrc); only drives the experiments
npm ci
python3 -m venv .venv && .venv/bin/pip install numpy pillow matplotlib

npm run models          # download the ONNX models
npm run data            # download MNIST + Imagenette, pre-process 100 samples each (seed 42)
npm run build           # compile the TypeScript runner
npm run build:rust      # native binary, .wasm, and Wasmtime-precompiled .cwasm -> rust/dist/
npm run verify:rust     # reference outputs + consistency of R1 / R2 / R3, builds the Docker image
```

### Deployment advisor

```bash
node dist/src/advisor.js --model mobilenetv2 --inferences 20
```

Profiles the model (or reuses `results/profiles/<model>.json`; `--reprofile` forces a
new profile), then prints the fitted `S`, `F`, `I`, the predicted total time on both
deployments, the break-even point with its interval, the predicted saving and the
recommendation. `--json` gives machine-readable output; `--profile-runs`,
`--profile-inferences` and `--max-validated` tune the profile and the validated range.

### The four experiments

```bash
npm run bench:validation        # experiments 1, 2, 4: profiles + validation grid
npm run bench:break-even-dense  # experiment 3: dense runs around each predicted N*
npm run analyze:decision        # metrics, figures, results/decision-summary.md
```

| # | Experiment | What is done | Metrics |
|---|---|---|---|
| 1 | Baseline measurement | profile every model on both deployments | `S`, `F`, `I` per model and deployment |
| 2 | Cost-model accuracy | predict `T(N)` for `N` in 1, 2, 5, 10, 20, 50, 100 from the profile; compare with independent cold runs (10 repetitions each) | MAE, MAPE, 95% CI |
| 3 | Break-even validation | dense measurements from 0.5 N\* to 2 N\* | predicted vs observed crossover; "no break-even" is a valid outcome |
| 4 | Decision validation | score decision methods on every (model, N) workload, with the held-out models reported separately | decision accuracy, cost relative to the oracle, measurement-cost reduction |

Decision methods compared in experiment 4:

| Method | Rule |
|---|---|
| Baseline 1 | always Docker |
| Baseline 2 | always WASM |
| Baseline 3 | whichever has the faster cold start (lower measured `T(1)`) |
| Proposed | `argmin T_r(N)` from the profiled cost model |
| Oracle | the deployment that was actually faster in the full measurements |

### CPU limits

The same experiments can be repeated under a CPU quota that applies to both deployments:

```bash
scripts/with_cpu_limit.sh 0.5 node dist/experiments/model-validation.js
scripts/with_cpu_limit.sh 0.5 node dist/experiments/break-even-validation.js
.venv/bin/python scripts/analyze_cpu_limits.py   # fig11 + cpu-limit-summary.md
```

`with_cpu_limit.sh <cpus> <command>` (Linux, cgroup v2, needs `sudo`) creates
`/sys/fs/cgroup/bench/limited` with `cpu.max = <cpus> x 100 ms / 100 ms`, exports
`BENCH_CPU_LIMIT` and `BENCH_CGROUP`, and writes to `results/cpu-<cpus>/`. The runner then
starts containers with `docker run --cpus <cpus>` and moves every host worker process into
the limited cgroup before it `exec`s, so the quota covers the whole process lifetime. The
runner itself is not limited. Profiles are measured under the same limit as the workloads.

Every run under a limit also records the CPU accounting of its cgroup (`cpu.stat`:
`usage_usec`, `nr_periods`, `nr_throttled`, `throttled_usec`) in the `cpu_*` columns of
the CSV files. For the WASM process this is the change of the quota cgroup's counters over
the whole process lifetime; for a container it is the container's own `cpu.stat`, read by
the worker just before it exits.

Conditions are compared on the 60 workloads that all of them measured (10 models, without
ResNet18, x `N` in 1, 2, 5, 10, 20, 50; 10 repetitions). The unlimited run also has
ResNet18 and `N` = 100 (77 workloads, 77/77 correct, MAPE 4.0%); those extra workloads are
left out here. Cells: correct decisions, and in brackets the total time of the chosen
deployments relative to the oracle. Full tables: `results-linux-rust/cpu-limit-summary.md`.

| CPU | cost-model MAPE | proposed | always Docker | always WASM | cold-start only |
|---|---:|---:|---:|---:|---:|
| unlimited | 4.4% | 60/60 (+0.00%) | 33/60 (+7.10%) | 27/60 (+83.0%) | 33/60 (+51.3%) |
| 1 | 4.1% | 57/60 (+0.07%) | 37/60 (+5.19%) | 23/60 (+82.9%) | 29/60 (+51.8%) |
| 0.75 | 5.6% | 57/60 (+0.17%) | 41/60 (+3.87%) | 19/60 (+102.5%) | 25/60 (+65.3%) |
| 0.5 | 9.7% | 56/60 (+0.44%) | 51/60 (+1.53%) | 9/60 (+126.4%) | 33/60 (+43.3%) |
| 0.25 | 14.5% | 60/60 (+0.00%) | 54/60 (+0.44%) | 6/60 (+170.5%) | 60/60 (+0.00%) |

Stress test on the dense runs within 0.5x - 2x of each predicted break-even point (a
different workload set per condition, so only compare within a row):

| CPU | proposed | always Docker |
|---|---:|---:|
| unlimited | 67/73 | 47/73 |
| 1 | 56/67 | 41/67 |
| 0.75 | 50/58 | 39/58 |
| 0.5 | 23/35 | 33/35 |
| 0.25 | 7/13 | 13/13 |

CPU throttling per run of the validation grid (WASM / Docker):

| CPU | runs throttled | throttled time, share of total time | at N=1 | at N=10 | at N=50 |
|---|---:|---:|---:|---:|---:|
| 1 | 18.5 / 16.3% | 0.2 / 0.2% | 0.0 / 0.0% | 0.1 / 0.2% | 0.3 / 0.5% |
| 0.75 | 74.3 / 46.7% | 14.2 / 6.5% | 4.7 / 0.2% | 17.0 / 7.2% | 21.1 / 16.1% |
| 0.5 | 89.8 / 72.3% | 38.3 / 20.8% | 27.3 / 6.7% | 40.7 / 23.4% | 46.3 / 38.8% |
| 0.25 | 93.7 / 89.2% | 68.9 / 51.2% | 65.7 / 35.9% | 68.9 / 55.9% | 71.5 / 65.0% |

What the data support:

- A 1-CPU limit changes little: the workload is single-threaded and is throttled for
  0.2% of its time.
- Below 1 CPU the break-even point moves towards smaller `N` and then disappears. On the
  60 workloads WASM is the faster choice for 27 without a limit, 19 at 0.75 CPU, 9 at
  0.5 CPU and 6 at 0.25 CPU. At 0.25 CPU those six are all MNIST (`N` <= 50); for the
  other nine models the profile predicts "Docker for every `N`" and no crossover was
  measured. For MNIST the predicted crossover (`N*` about 723) was not seen in the dense
  runs from `N` = 361 to 1446, where Docker was always faster.
- The cost model gets less accurate as the quota tightens (MAPE 4.1% at 1 CPU, 14.5% at
  0.25 CPU), and the throttling data show why a linear model does not fit. The share of
  time a run spends throttled is not constant: it grows with `N` (a short run fits in
  fewer quota periods) and it is larger for WASM, which needs more CPU time for the same
  work. The profile measures `I` at `N` = 10 only, so it is least wrong there and worse
  on both sides (0.25 CPU: MAPE 20.3% at `N` = 1, 10.3% at `N` = 10, 13.4% at `N` = 50).
  Within one condition, runs that were throttled more are not predicted worse (Spearman
  correlation between throttled share and error between -0.38 and -0.01), so the amount
  of throttling of a single run is not what the error follows. A quota-aware term is
  future work.
- Decision accuracy on the grid stays at 56/60 or better, but the advantage over "always
  Docker" shrinks with the quota: in total time from 7.1 percentage points without a
  limit to 0.44 at 0.25 CPU, where the cold-start rule is also 60/60. On the held-out
  models at 0.5 CPU "always Docker" is correct for 23/24 workloads and the proposed
  method for 21/24.
- Close to the predicted break-even point the method is better than "always Docker" down
  to 0.75 CPU and worse at 0.5 and 0.25 CPU. Under a tight quota the model still predicts
  crossovers that do not happen. The practical reading: with 0.5 CPU or less, on this
  setup, choosing Docker without profiling is as good.
- Repeatability: the limits were measured twice, in two full runs on different days. The
  number of correct decisions of the proposed method moved by at most two workloads
  (59, 56, 55, 59 in the first run for 1, 0.75, 0.5, 0.25 CPU; 57, 57, 56, 60 in the
  second, reported here), MAPE by at most one percentage point. The first run is kept
  in `results-linux-rust-cpu-run1/`, the second in `results-linux-rust/cpu-<cpus>/`.
  Workloads that flip
  have a measured gap between the two deployments of a few percent.
- VM caveat: a fixed workload consumed more CPU time under 0.25 CPU than under 1 CPU,
  and not equally: the median ratio is 1.64 for WASM and 1.27 for Docker (1.07 and 1.03
  at 0.5 CPU). A likely cause is that the host schedules a mostly idle vCPU on slower
  cores, which was not verified. Slow-downs therefore exceed `1/quota`, and the 0.25 CPU
  results are biased against WASM by an effect of this VM rather than of the quota
  itself. They need a check on bare-metal Linux before they are generalised.
- System boundary: the quota covers the processes inside the container, not the Docker
  daemon, containerd or runc work that creates it, so part of the container start-up
  cost is paid outside the quota. The Wasmtime process is inside its quota for its whole
  lifetime.

## Models and data

| Model | Size | Input | Role |
|---|---|---|---|
| MNIST CNN (`mnist-8`) | 26 KB | 28 x 28 | development |
| SqueezeNet 1.1 | 5 MB | 224 | development |
| LCNet 0.5x | 7.5 MB | 224 | development |
| MobileNetV3-Small 0.75x | 8.2 MB | 224 | development |
| MobileNetV2 0.5x | 7.9 MB | 224 | development |
| MobileNetV2 1.0x | 14 MB | 224 | development (expected: no break-even) |
| ShuffleNetV2 0.5x | 5.5 MB | 224 | held-out |
| TinyNet-E | 8.2 MB | 106 | held-out |
| MnasNet-Small | 8.1 MB | 224 | held-out |
| LCNet 1.0x | 11.8 MB | 224 | held-out |
| ResNet18 | 45 MB | 224 | held-out (expected: no break-even) |

All are public FP32 models from the ONNX Model Zoo (Hugging Face `onnxmodelzoo`). The
development / held-out split was fixed before any decision experiment ran; three of the
held-out architecture families never appear in the development set. ResNet50 stays
registered for the pilot experiments only.

Fixed conditions: CPU only, 1 thread, batch size 1, sequential inference.

- MNIST test split (Keras mirror), 100 images, seed 42, pixels / 255, `[1, 1, 28, 28]`.
- Imagenette v2 (320 px) validation split, 100 images, seed 42: resize shorter side to
  256, center crop 224, / 255, ImageNet mean/std normalisation, `[1, 3, 224, 224]`.
  A second copy of the same images at 106 px (resize 121, crop 106) feeds TinyNet-E.
  Labels are mapped to ImageNet-1k class indices.

Every deployment reads exactly the same `inputs.bin`; no image decoding happens at run time.

## Environment

Reference environment of the reported results:

- Where the data are: the scripts write to `results/`. The reported runs were copied
  from the VM into `results-linux-rust/` (unlimited at the top level, limits in
  `cpu-<cpus>/`, comparison in `cpu-limit-summary.md`); the first run of the limits is
  in `results-linux-rust-cpu-run1/`.

- Host: Apple M1 Pro, macOS 15.3; used only to run the VM.
- VM: Lima 2.3 (`vz`), 4 vCPU, 8 GB RAM, 30 GB disk, Ubuntu 24.04 (aarch64, kernel 6.8).
  The project lives on the VM's own disk, not on a shared folder.
- Docker 29.1, Rust 1.100 (`wasm32-wasip1` target), Wasmtime 51.0, tract 0.21.20,
  Node.js 22.23.5, Python 3.12 with NumPy, Pillow, Matplotlib.
- Keep the host awake during a run (for example `caffeinate -dims <command>` on macOS):
  a host sleep in the middle of a run changes the VM's speed and invalidates the profile.

## Layout

```
models/                 ONNX files (downloaded, not committed)
datasets/<name>/        inputs.bin (float32 NCHW), labels.json, meta.json
datasets/reference-tract/  native tract outputs used for the consistency columns
rust/tract-infer/       Rust inference worker (tract); builds native and wasm32-wasip1
rust/dist/              build output: tract-infer, tract-infer.wasm, tract-infer.cwasm
src/
  costmodel.ts          T(N), break-even, decision, bootstrap uncertainty
  profile.ts            lightweight profiling -> S, F, I
  advisor.ts            deployment advisor CLI
  runner.ts             external runner: spawn, T1 timing, CSV output
  benchmark.ts, native.ts, wasm.ts, memory.ts     Node.js / ONNX Runtime worker (pilot)
  lifecycle*.ts, wasm-memory.ts                   pilot lifecycle experiments
experiments/
  model-validation.ts   experiments 1, 2, 4
  break-even-validation.ts  experiment 3
  cold-start.ts, warm-start.ts, break-even.ts, memory-usage.ts   pilot, phase 1
  session-churn.ts, model-switch.ts                              pilot, phase 2
scripts/
  download_models.sh, prepare_data.py, build_rust.sh, verify_tract.ts
  analyze_decision.py   analysis of the four experiments
  verify_consistency.ts, run_all.ts, analyze.py, analyze_lifecycle.py   pilot phases
results/                output of the scripts; committed copy: macOS pilot, phase 1 and 2
results-linux-rust/     reported results: unlimited, cpu-<cpus>/, cpu-limit-summary.md
results-linux-rust-cpu-run1/   first run of the CPU limits (repeatability)
results-linux/          ONNX Runtime decision pilot on Linux
Dockerfile.tract        Docker deployment: native Rust binary + models + inputs
Dockerfile, Dockerfile.bundled   Node.js / ONNX Runtime images (pilot)
```

## What is measured

Every measurement is one fresh worker process, started by the external runner either as
`wasmtime run --allow-precompiled tract-infer.cwasm ...` or as `docker run --rm ...`.

| Phase | Column | How it is timed |
|-------|--------|-----------------|
| T1 environment startup | `startup_time` | by the **runner**: `spawn()` until the worker's first output line arrives (Wasmtime loading the precompiled module, or container start) |
| T3 model read | `model_read_time` | reading the ONNX file |
| T4 session creation | `session_create_time` | tract parsing, optimising and planning the model |
| T5 first inference | `first_inference_time` | first `run()` |
| T6 subsequent inferences | `steady_inference_time`, `inference-latency.csv` | each `run()` |

(T2, runtime import, only exists for the Node.js pilot worker and is 0 here.)

For a cold run, `total_time` = T1 + T3 + T4 + sum of all inferences. Reading input
samples and the label/reference comparison happen outside the timed regions.
`wall_time` is spawn-to-exit and additionally contains teardown.

Run order is shuffled inside every repetition (seed 42) so that no configuration always
follows the same predecessor; one discarded run per deployment precedes each experiment.

**Correctness.** `npm run verify:rust` stores the native outputs of all 100 samples as
the reference. Every run reports `top1_agreement` and `max_output_abs_diff` against it,
plus `top1_accuracy` against the labels, for the samples it processed.

**Memory** (supplementary). The native worker reports RSS and peak RSS (`VmHWM`) from
`/proc`; under WASI these are not available. The CSV stores 0 with source `unavailable`
for those runs: treat them as N/A, never as a measured zero.

## Earlier pilot experiments

Kept for reference and as material for future work; not part of the thesis core.

- **Phase 1** (`npm run bench:poc`, `npm run analyze`): ONNX Runtime in Node.js, four
  groups (host/Docker x native/WASM), cold / warm / hot states, memory lifecycle.
- **ONNX Runtime decision pilot** (`results-linux/`): the same four decision experiments
  with Node.js + onnxruntime-web as the WASM side. On macOS a break-even appeared only
  because Docker Desktop adds VM and file-sharing cost; on Linux Docker won everywhere.
  `results-linux/wasmtime-poc.md` records the check that led to the Rust / Wasmtime setup.
- **Phase 2** (`npm run bench:churn`, `npm run bench:switch`, `npm run analyze:lifecycle`):
  repeated session creation/release and model-switching sequences inside one process.
  Finding: memory left behind depends on the largest model the process has run
  (WASM linear memory never shrinks). Candidate for future work on resource retention
  and dynamic lifecycle management.

## Limitations

- **One VM, one architecture**: all results come from a single aarch64 Linux VM on an
  Apple M1 Pro. Container start time and the WASM-to-native speed ratio both depend on
  the machine, the Docker version and the engine, so the numbers do not transfer as-is.
- **One inference engine**: tract is not the fastest native engine (ONNX Runtime is
  faster natively), and its WASM build is about 2.6x - 3.4x slower than its native
  build. Another engine would shift the break-even points.
- Do not run the WASM side on macOS and the Docker side in Docker Desktop: that compares
  two operating systems.
- The OS file cache is not cleared between runs.
- Native and WASM builds share the API and the optimisation level but not necessarily
  the same kernels: the comparison is between runtimes as shipped.
- The cost model is linear in `N` for a single cold start with sequential, batch-1
  inference. Concurrency, batching, warm reuse across requests and memory cost are not
  modelled.
- Eleven models (six development, five held-out; ten under CPU limits, without ResNet18)
  from one task family, image classification. They cannot establish a causal relation
  between model size and performance, and say nothing about other model types.
- The method is weakest exactly where the decision is close. On the dense runs around the
  predicted break-even points it is wrong more often than on the validation grid, and
  under tight CPU quotas it does not beat "always Docker" there (see *CPU limits*).
- Under 0.5 CPU and below, almost all of the gain over "always Docker" comes from one
  model (MNIST). With a tight quota the trade-off mostly disappears and the decision
  degenerates to "use Docker".
- The CPU-limit results come from a VM on a laptop host; the VM caveat in *CPU limits*
  applies to every absolute time measured there.
- Imagenette contains fine-grained neighbours of its ten classes in the 1000-class
  output space, so `top1_accuracy` is a sanity check, not a benchmark of the models.

Optional environment variables: `BENCH_CPUSET` (`taskset -c` on Linux hosts,
`--cpuset-cpus` for containers), `BENCH_DOCKER_STORAGE`, `BENCH_IMAGE`,
`BENCH_IDLE_MS`, `BENCH_TIMEOUT_MS`.
