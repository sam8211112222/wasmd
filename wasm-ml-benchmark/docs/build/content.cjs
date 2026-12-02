// Text of the thesis draft. Every number comes from results-linux-rust/ (decision-summary.md,
// cpu-limit-summary.md, the cpu-<limit>/decision-summary.md files, and validation.csv / profiles
// for the two-parameter comparison, the output-consistency check and the profiling payback).
module.exports = ({ P, H1, H2, H3, BULLETS, EQ, NOTE, TABLE, FIGURE }) => {
  // ------------------------------------------------------------------ Abstract
  H1('Abstract');
  P('Machine learning inference in edge and on-demand computing is often served by short-lived workers that start, run a small number of inferences and exit. Two ways of packaging such a worker are a WebAssembly module on a standalone runtime and native code in a Docker container. They trade off differently: the WebAssembly module starts sooner, the native code infers faster. Neither the cold-start time nor the time of a single inference is therefore enough to tell which of the two finishes a workload first.');
  P('This thesis proposes a cost model based on lightweight profiling. In this thesis, cost means execution time, not money, energy or hardware. The total time of a worker is split into initialisation, first inference and steady-state inference; the three parameters are fitted from five short profiling runs per deployment, the break-even point between the two deployments is derived in closed form, and a deployment advisor chooses the deployment with the lower predicted total time. The method is evaluated with one inference engine (tract, written in Rust) built both as a precompiled WebAssembly module for Wasmtime and as a native binary in a container, on eleven public ONNX image-classification models of which five took no part in developing the method, against three simple decision rules and an oracle, under five CPU quota conditions.');
  P('Without a CPU limit the model predicts total execution time with a mean absolute percentage error of 4.0% (4.4% on the workloads common to all conditions), and the decision matches the oracle on all 77 workloads. Pooled over the five CPU conditions, 290 of 300 decisions are correct (96.7%), and 114 of 120 on the held-out models (95.0%), against 72.0% for always choosing Docker; profiling takes 3.8% of the time of the full measurement. The CPU quotas also show where the method stops being useful: the error grows to 14.5% at 0.25 CPU, the break-even point moves towards one inference and then disappears, and at 0.5 CPU and below always choosing Docker is as good or better near the predicted break-even point. Kernel throttling statistics are consistent with this loss of accuracy: the share of time a run spends throttled changes with the number of inferences, which a model that is linear in the number of inferences has no term for.');
  P('Keywords: WebAssembly, Docker, machine learning inference, performance cost model, break-even point, deployment decision, CPU resource limits.');

  // ------------------------------------------------------------------ 1
  H1('1. Introduction');
  H2('1.1 Research background');
  P('Machine learning models are increasingly served in edge computing, microservices and on-demand computing, where the choice of deployment under limited computing resources is a system-performance question. WebAssembly was designed as a portable, sandboxed compilation target for the web {haas}, and standalone runtimes now run the same modules outside the browser. For serverless and edge computing this is attractive because a module can be instantiated much faster than a container can be created {hall,gackstatter}. The price is execution speed: code compiled to WebAssembly generally runs slower than the same code compiled natively {jangda}, while Docker containers run native code at close to bare-metal speed {felter}.');

  H2('1.2 Research motivation');
  P('For a worker that starts cold, runs *N* inferences and exits, these two properties pull in opposite directions. With few inferences the start-up cost dominates and WebAssembly finishes first; with many inferences the per-inference cost dominates and the container wins. Somewhere in between is a break-even point. Workloads on serverless platforms are frequently short and infrequently invoked, so cold starts are a real part of their cost {shahrad}, and the break-even point can fall inside the range of practical workloads. A faster start therefore does not imply a shorter total time, and a deployment cannot be chosen from the cold-start time or the single-inference time alone.');
  P('Finding the break-even point by measuring every candidate inference count on both deployments is expensive, and the result changes with the model and with the CPU available. The practical question is whether a few short measurements are enough to decide, and under which conditions such a prediction can no longer be trusted.');

  H2('1.3 Research objectives and research questions');
  P('The thesis does not set out to show that WebAssembly is faster than Docker. Its main research question is whether, under different CPU limits, a cost model fitted from a few performance measurements can predict the total execution time of inference on Docker and WebAssembly, select the faster deployment, and identify the range in which this selection is useful. Table 1 lists the four sub-questions and how each is validated. RQ2 and RQ3 are the main contributions; RQ1 provides the basis and RQ4 shows that the method is not tied to the models it was developed on.');
  BULLETS([
    'RQ1. How do the CPU limit and the inference count change initialisation, first-inference and steady-state inference time on Docker and WebAssembly, and the break-even point between them?',
    'RQ2. How accurately does the cost model predict total execution time and the break-even point, and how does this accuracy change with the CPU limit?',
    'RQ3. Compared with always using one deployment or choosing by cold-start time alone, how much total execution time does the proposed method save under each CPU limit?',
    'RQ4. For models that took no part in developing the method, are the prediction error and the decision accuracy after a few measurements comparable to those of the development models?',
  ]);
  TABLE('Research questions and their validation.', [
    ['Question', 'Validated by', 'Sections'],
    ['RQ1', 'initialisation, first-inference and steady-state time, break-even point and throttling statistics under each CPU limit', '5.2, 5.4, 5.7'],
    ['RQ2', 'MAE, MAPE and 95% confidence intervals of the predicted total time; predicted against observed break-even point', '5.3, 5.4, 5.7'],
    ['RQ3', 'decision accuracy and excess time over the oracle against three baselines; range of applicability', '5.5, 5.7, 5.8'],
    ['RQ4', 'prediction error and decision accuracy on held-out models; profiling time', '5.6, 5.7'],
  ], [1.2, 6, 1.4]);

  H2('1.4 Scope and limitations');
  P('The study covers one Linux virtual machine of fixed specification, CPU-only execution, single-threaded sequential inference with batch size 1, public ONNX image-classification models, and one inference engine. Cost always means execution time. The CPU conditions are CPU-time quotas enforced by the Linux scheduler; they describe a quota-limited environment and are not a simulation of low-end edge hardware. Memory usage is recorded as a supplementary metric only. Concurrency, batching, warm reuse of workers, GPU execution, other runtimes and real serverless platforms are outside the scope. The two deployments are not treated as equivalent in isolation or security.');

  H2('1.5 Contributions');
  P('Comparing WebAssembly with containers, modelling their performance and selecting between them at run time are all established topics, and this thesis does not claim to be the first work on any of them. Measurements of start-up and execution time are treated as background. The contribution lies in how a small profile is turned into a concrete deployment decision, and in how well and how far that decision holds:');
  BULLETS([
    'A lightweight cost model of a cold-started inference worker, fitted from five short profiling runs per deployment, with the break-even point in closed form.',
    'A deployment decision method derived from the model, and a command-line advisor that implements it.',
    'A validation on eleven models, five of them held out, against three simple baselines and an oracle, including a stress test close to the predicted break-even points. The held-out models are still profiled individually; no zero-shot prediction for unmeasured models is claimed.',
    'An evaluation of the model and of the decision under four CPU quotas with per-run throttling statistics, which shows how the trade-off changes with the CPU limit and identifies the range in which the method is useful.',
  ]);

  H2('1.6 Organisation of the thesis');
  P('Chapter 2 reviews the literature and states the research gap. Chapter 3 presents the method: the deployment architecture, the measured phases, the cost model, the break-even point, the decision algorithm and the advisor. Chapter 4 describes the experimental design. Chapter 5 reports and discusses the results, including the range in which the method applies and its failure cases. Chapter 6 concludes and lists future work.');

  // ------------------------------------------------------------------ 2
  H1('2. Literature Review');
  H2('2.1 Machine learning inference and model deployment');
  P('A trained model is usually exported to an exchange format such as ONNX and executed by an inference engine, for example ONNX Runtime {onnx} or tract {tract}. Model families designed for CPU inference, such as MobileNetV2 {sandler}, MobileNetV3 {howard}, ShuffleNetV2 {ma} and PP-LCNet {cui}, make inference feasible on small machines, where the time to start a worker is no longer negligible beside the time to run it. Khan et al. {khan} evaluate WebAssembly runtimes for performance and energy on machine learning and arithmetic workloads; their record was located for this draft but the full text has not been read, so it is cited as context only.');

  H2('2.2 Containerisation and Docker');
  P('Docker packages an application with its dependencies and runs it in an isolated set of kernel namespaces and control groups {merkel}. Felter et al. {felter} found the run-time overhead of containers for CPU and memory workloads to be small compared with virtual machines. Starting a container is not free, however: creating the namespaces, the control group and the file-system view takes on the order of a hundred milliseconds on the system used here. Manco et al. {manco} show that container start-up time is significant enough to motivate specialised lightweight virtual machines.');

  H2('2.3 WebAssembly execution architecture');
  H3('2.3.1 WebAssembly and WASI');
  P('WebAssembly is a low-level, typed, sandboxed bytecode with a formal semantics {haas}. Outside the browser a module reaches files, clocks and other system services through the WebAssembly System Interface (WASI). Jangda et al. {jangda} ran the SPEC CPU benchmarks in browsers and measured a substantial slow-down of WebAssembly relative to native code, which they trace to code-generation differences such as register use and additional checks. The per-inference penalty observed in this thesis is of the same kind.');
  H3('2.3.2 The Wasmtime runtime');
  P('Wasmtime {wasmtime} is a standalone runtime that executes WASI modules as an ordinary host process. It is the runtime used in this thesis; Gackstatter et al. {gackstatter} and Kang et al. {hybridserve} include it among the runtimes they compare with containers.');
  H3('2.3.3 Ahead-of-time and just-in-time compilation');
  P('A module can be compiled to machine code when it is loaded or ahead of time. Ahead-of-time compilation removes compilation from the start-up path, which is the property the comparison in this thesis depends on. Marcelino et al. {lumos} report that ahead-of-time compiled WebAssembly reduces cold-start latency by up to 16% relative to containers, while interpreted WebAssembly has up to 55 times higher warm latency.');

  H2('2.4 Cold start and steady-state performance');
  P('Shahrad et al. {shahrad} characterise the workload of a large serverless platform and show that many functions are invoked rarely, which makes the cost of starting a worker matter. Hall and Ramachandran {hall} propose WebAssembly as an execution model for serverless functions at the edge because of its start-up behaviour. Gackstatter et al. {gackstatter} integrate WebAssembly runtimes (Wasmtime, Wasmer and WAMR) into Apache OpenWhisk and report cold-start latency reduced by up to 99.5% on single-board computers and by up to 94% on server-class machines relative to Docker-based execution. Kang et al. {hybridserve} measure cold starts up to 88.1% shorter with WebAssembly but execution 36.15% slower for compute-intensive workloads. These works establish both sides of the trade-off; their figures come from different hardware and workloads and are not directly comparable with the single quota-limited virtual machine used here.');

  H2('2.5 Performance measurement and cost modelling');
  P('Marcelino et al. {lumos} present Lumos, a performance model and benchmarking tool for serverless runtimes. The model organises the factors that influence performance into workload, system and environment factors, and the tool measures cold-start time, I/O latency, serialisation and execution time for containers (runc) and WebAssembly (WasmEdge, interpreted and ahead-of-time compiled) on eight general-purpose functions, none of which is machine learning inference. Its performance model identifies and structures influencing factors; it does not predict the total time of a given number of invocations or derive a break-even point. A performance model and a benchmarking tool are therefore not new in themselves, and this thesis claims neither as a contribution.');

  H2('2.6 CPU resource limits and Linux control groups');
  P('Linux limits the CPU time of a control group with the bandwidth controller of the Completely Fair Scheduler {turner}. A group receives a quota of run time per enforcement period; when the quota is used up, the group is throttled until the next period {kernel_bwc}. A quota of 0.25 CPU with a 100 ms period thus allows about 25 ms of CPU time per period. It is not a uniform slow-down of the processor: a piece of work that fits within the quota of one period is not delayed at all. Under control group v2 the kernel reports per group the CPU time used, the number of periods, the number of throttled periods and the total throttled time {kernel_cgroup}. Ugedal and Kumar {ugedal} show that the run-time accounting of the bandwidth controller can throttle processes unnecessarily and degrade performance. This supports, as a mechanism, the expectation that execution time does not scale in proportion to the quota; it does not by itself show that the prediction errors measured in this thesis are caused by throttling.');

  H2('2.7 Related deployment-decision research and research gap');
  P('Shillaker and Pietzuch {faasm} build Faasm, a serverless runtime that isolates functions with WebAssembly and lets them share memory. Their evaluation includes machine learning inference with TensorFlow Lite and MobileNet and uses the container-based platform Knative as baseline. Faasm replaces the container with a new runtime; it does not decide between two existing deployments for a given workload.');
  P('The closest work in goal is HybridServe by Kang et al. {hybridserve}. It routes a request to a warm container when one is available and otherwise serves it with WebAssembly while a container is prepared in the background; it is evaluated on NVIDIA Jetson Orin Nano devices with invocation patterns from the Azure Functions trace. The decision is taken per request at arrival time and depends solely on the availability of a warm container; its authors name selection that also considers CPU, memory and network conditions as future work. This thesis asks a different question for a different setting: for a worker that is started once, runs a known number of inferences and exits, which single deployment finishes first, predicted before execution from a small profile.');
  TABLE('Positioning against the works read in full. A dash means the item is not a main method or validation of that work, not that the work never mentions the idea.', [
    ['Item', 'Faasm', 'Gackstatter et al.', 'HybridServe', 'Lumos', 'This thesis'],
    ['WebAssembly against containers', '✓', '✓', '✓', '✓', '✓'],
    ['Cold-start analysis', '✓', '✓', '✓', '✓', '✓'],
    ['Machine learning inference', '✓', '-', '-', '-', '✓'],
    ['Performance model', '-', '-', '-', '✓', '✓'],
    ['Deployment selection method', '-', '-', '✓', '-', '✓'],
    ['Break-even inference count predicted', '-', '-', '-', '-', '✓'],
    ['Decision validated on held-out models', '-', '-', '-', '-', '✓'],
    ['Decision validated under several CPU quotas', '-', '-', '-', '-', '✓'],
  ], [3.6, 1, 1.5, 1.4, 1, 1.2]);
  P('Existing work has compared WebAssembly with containers in cold-start latency, execution performance and resource use, and has improved serverless deployment with hybrid execution or with performance-analysis frameworks. In the literature examined for this thesis, however, little work addresses the case of one cold start followed by several machine learning inferences by fitting an execution-time model from a small number of measurements, deriving the break-even point between the deployments, and validating the resulting decision across models and CPU limits. This thesis addresses that gap. The search was not exhaustive, so the claim is limited to the works examined.');

  // ------------------------------------------------------------------ 3
  H1('3. Method');
  H2('3.1 Overall research framework');
  P('The method is a pipeline in which every experiment serves one question. Public ONNX models are executed by a single Rust inference engine, tract, which is built in two ways: as a WebAssembly module precompiled for Wasmtime, and as a native binary in a Docker container. A lightweight profiling step measures three time parameters per deployment, *S*, *F* and *I*. The cost model turns these into a predicted total time for any inference count and into a break-even point *N**. The deployment advisor recommends the deployment with the lower predicted time. Four validations follow: accuracy of the predicted time, the break-even point, the decision on models not used in development, and sensitivity to CPU quotas.');

  H2('3.2 Deployment architecture for inference');
  H3('3.2.1 Rust and the tract inference engine');
  P('Both deployments are built from the same Rust source with the tract inference engine {tract}. Using one engine for both sides keeps the comparison between the two ways of deploying it, rather than between two engines. An earlier pilot used ONNX Runtime {onnx} compiled to WebAssembly inside Node.js. There the WebAssembly side needed about 175 ms to initialise its runtime, more than the roughly 100 ms a container costs on this system, so Docker won for every model and every inference count and there was no decision to make.');
  H3('3.2.2 WebAssembly ahead-of-time deployment');
  P('The WebAssembly deployment is a host process in which Wasmtime runs a module built for the `wasm32-wasip1` target with SIMD128 and precompiled ahead of time. A precompiled module on a standalone runtime starts in about 17 ms, which restores the trade-off the pilot lacked.');
  H3('3.2.3 Docker native deployment');
  P('The Docker deployment is a fresh container, based on Ubuntu 24.04, that contains the native binary and the models. Every measurement creates a new container with `docker run`.');

  H2('3.3 Execution phases and their measurement');
  H3('3.3.1 Environment start-up cost');
  P('Environment start-up is timed by an external runner from spawning the worker, either a Wasmtime process or `docker run`, until the first output line of the worker arrives. It contains process or container creation and, for WebAssembly, loading the precompiled module.');
  H3('3.3.2 Model loading and initialisation cost');
  P('Reading the model file and creating the inference session are timed inside the worker. Together with environment start-up they form the initialisation time *S*.');
  H3('3.3.3 First-inference cost');
  P('The first inference *F* is timed separately from the later ones because it can include one-time work such as lazy allocation.');
  H3('3.3.4 Steady-state inference cost');
  P('The steady-state cost *I* is the mean time of the inferences after the first within a run. Reading input samples and checking outputs happen outside the timed regions.');

  H2('3.4 Lightweight performance cost model');
  P('For a deployment *r* (*w* for WebAssembly, *d* for Docker) the total time of a cold-started worker that runs *N* inferences is modelled as');
  EQ('T_r(N) = S_r + F_r + (N − 1) · I_r');
  P('The parameters come from a deliberately small measurement: five cold runs of ten inferences on each deployment, preceded by one discarded run each. Each parameter is the median over the five runs. This is the only measurement the decision method is allowed to use for a model.');
  P('As a function of *N* the model is a straight line, *T(N)* = *A* + *N* · *I* with *A* = *S* + *F* − *I*, so it has two degrees of freedom, an intercept and a slope. Measuring *S*, *F* and *I* separately attributes cost to execution phases; it does not make the model more expressive. The contribution of the thesis is therefore not the formula but the profiling procedure, the decision derived from it and the validation of where it holds. Section 5.3 compares the model with a two-parameter variant.');

  H2('3.5 Derivation of the break-even point');
  P('Setting the two totals equal gives the inference count at which the deployments take the same time:');
  EQ('N* = 1 + (S_d + F_d − S_w − F_w) / (I_w − I_d)');
  P('A break-even point exists for *N* ≥ 1 only if one deployment has the lower cost for a single inference and the other the lower steady-state cost. Otherwise one deployment is predicted to be faster for every inference count.');

  H2('3.6 Deployment decision algorithm');
  P('The decision for a workload of *N* inferences is the deployment with the lower predicted total, that is the *r* that minimises *T_r(N)*. Equivalently, when a break-even point exists, WebAssembly is chosen for *N* below *N** and Docker above it.');

  H2('3.7 Prediction uncertainty and special cases');
  P('Three special cases are handled explicitly: no break-even point exists for *N* ≥ 1, so one deployment is predicted to win for every *N*; the predicted difference is within the profiling noise, judged by whether a bootstrap interval of *T_w(N)* − *T_d(N)* contains zero; and the break-even point or the requested *N* lies beyond the range that was validated. In the second and third case the advisor reports that its recommendation is uncertain.');

  H2('3.8 Design and implementation of the deployment advisor');
  P('The method is implemented as a command-line tool. Given a model and an inference count it profiles the model, or reuses a stored profile, and reports the fitted parameters, the predicted total time on both deployments, the break-even point with its interval, the predicted saving and a recommendation.');

  // ------------------------------------------------------------------ 4
  H1('4. Experimental Design');
  H2('4.1 Experimental environment');
  TABLE('Reference environment of all reported results.', [
    ['Item', 'Value'],
    ['Host', 'Apple M1 Pro, macOS 15.3, used only to run the virtual machine'],
    ['Virtual machine', 'Lima 2.3 (vz), 4 vCPU, 8 GB RAM, Ubuntu 24.04, aarch64, Linux 6.8'],
    ['Container engine', 'Docker 29.1'],
    ['WebAssembly runtime', 'Wasmtime 51.0, module precompiled ahead of time'],
    ['Inference engine', 'tract 0.21.20 (Rust 1.100), built natively and for wasm32-wasip1 with SIMD128'],
    ['Fixed conditions', 'CPU only, 1 thread, batch size 1, sequential inference'],
  ], [2, 6]);

  H2('4.2 Models and public datasets');
  P('All models are public 32-bit floating-point ONNX models from the ONNX Model Zoo, obtained from its Hugging Face repository. Inputs are 100 images of the MNIST test split {lecun} and 100 images of the Imagenette v2 validation split, selected with a fixed seed and pre-processed once, so that every deployment reads exactly the same input file and no image decoding happens at run time. No private or company data are used.');

  H2('4.3 Development and held-out models');
  TABLE('Models. The development / held-out split was fixed before any decision experiment ran. ResNet18 is not part of the CPU-limit experiments.', [
    ['Model', 'Size', 'Input', 'Role'],
    ['MNIST CNN {lecun}', '26 KB', '28 × 28', 'development'],
    ['SqueezeNet 1.1 {iandola}', '5 MB', '224 × 224', 'development'],
    ['LCNet 0.5x {cui}', '7.5 MB', '224 × 224', 'development'],
    ['MobileNetV3-Small 0.75x {howard}', '8.2 MB', '224 × 224', 'development'],
    ['MobileNetV2 0.5x {sandler}', '7.9 MB', '224 × 224', 'development'],
    ['MobileNetV2 1.0x {sandler}', '14 MB', '224 × 224', 'development'],
    ['ShuffleNetV2 0.5x {ma}', '5.5 MB', '224 × 224', 'held-out'],
    ['TinyNet-E {han}', '8.2 MB', '106 × 106', 'held-out'],
    ['MnasNet-Small {tan}', '8.1 MB', '224 × 224', 'held-out'],
    ['LCNet 1.0x {cui}', '11.8 MB', '224 × 224', 'held-out'],
    ['ResNet18 {he}', '45 MB', '224 × 224', 'held-out'],
  ], [4, 1.3, 1.6, 1.8]);
  P('The six development models were used while the cost model, the profiling settings and the decision rule were designed. The five held-out models were measured only after these were fixed. A held-out model is still profiled like any other model; what is held out is its influence on the design of the method, so the experiment tests whether the method applies to models that took no part in its development, not whether an unmeasured model can be predicted.');

  H2('4.4 Experimental variables and controls');
  P('The independent variables are the deployment (WebAssembly or Docker), the model, the inference count *N* and the CPU quota. The dependent variable is the total time of one cold-started worker. Every measurement is one fresh worker. The order of runs is shuffled within each repetition with a fixed seed, and one discarded run per deployment precedes each experiment. Threads, batch size, inputs and optimisation level are fixed. The operating-system file cache is not cleared between runs.');

  H2('4.5 Evaluation metrics and statistical methods');
  P('Prediction accuracy is reported as mean absolute error (MAE) and mean absolute percentage error (MAPE) over individual runs. The oracle is the deployment with the lower median measured total time for a workload, and decision accuracy is the share of workloads on which a method agrees with the oracle. Because a wrong choice between two nearly equal options costs little, two measures of excess time over the oracle are reported as well, and they must not be confused: the total-time excess, which is the summed time of the chosen deployments relative to the summed time of the oracle and is dominated by long workloads, and the mean per-workload excess, which is the average of the percentage excess of each workload and weights short workloads equally. Confidence intervals are 95% bootstrap intervals. The association between throttling and prediction error is measured with the Spearman rank correlation.');
  TABLE('The five experiments.', [
    ['#', 'Experiment', 'What is done', 'Metrics'],
    ['1', 'Baseline measurement', 'profile every model on both deployments', 'S, F, I'],
    ['2', 'Cost-model accuracy', 'predict T(N) for N in 1, 2, 5, 10, 20, 50, 100 and compare with 10 independent cold runs each', 'MAE, MAPE, 95% CI'],
    ['3', 'Break-even validation', 'dense measurements from 0.5 N* to 2 N*', 'predicted against observed crossover'],
    ['4', 'Decision validation', 'score decision methods on every (model, N) workload', 'decision accuracy, time relative to the oracle, measurement cost'],
    ['5', 'CPU limits', 'repeat experiments 1 to 4 under each CPU quota', 'the above, and throttling statistics'],
  ], [0.5, 2.2, 4.3, 3]);

  H2('4.6 Baseline performance measurement');
  P('Experiment 1 profiles every model on both deployments as described in Section 3.4 and yields *S*, *F* and *I*. Each run also reports its agreement with reference outputs produced by the native build for the same samples; top-1 accuracy against the labels is recorded as a sanity check only.');

  H2('4.7 Cost-model accuracy experiment');
  P('Experiment 2 predicts the total time for *N* in 1, 2, 5, 10, 20, 50 and 100 and compares it with ten independent cold runs per model, deployment and inference count that were not used for profiling, 1540 runs in total.');

  H2('4.8 Break-even validation experiment');
  P('Experiment 3 measures every model with a predicted break-even point densely between 0.5 and 2 times that point on both deployments, and locates the observed crossover with a bootstrap interval. Models without a predicted break-even point are checked on the validation grid.');

  H2('4.9 Comparison of deployment decision methods');
  P('Experiment 4 compares the proposed method with three rules that need less information: always Docker, always WebAssembly, and choosing whichever has the faster cold start, that is the lower predicted time for one inference. The methods are scored on every workload of the validation grid and, as a stress test, on the dense workloads near the predicted break-even points. The time spent profiling is compared with the time of the full measurement the oracle needs.');

  H2('4.10 CPU-limit experiment');
  P('In the CPU-limit experiment both deployments run under the same CPU quota of 1, 0.75, 0.5 or 0.25 CPU with a 100 ms period. Containers are started with the `--cpus` option of Docker; the Wasmtime process joins a control group with the equivalent `cpu.max` setting before it executes the worker, so the quota covers its whole lifetime. Profiles are measured under the same limit as the workloads. The measurement boundary is not symmetric: the quota covers the processes inside a container but not the work of the Docker daemon and the container runtime that creates it, so part of the container start-up cost is paid outside the quota, while the Wasmtime process is limited throughout. Each run records the throttling counters of its control group (`nr_periods`, `nr_throttled`, `throttled_usec`). The CPU-limit experiments use ten models (without ResNet18) and inference counts up to 50; comparisons across conditions use only the 60 workloads that every condition measured. The four limits were measured twice, in two complete runs on different days.');

  // ------------------------------------------------------------------ 5
  H1('5. Results and Discussion');
  H2('5.1 Consistency of inference results');
  P('In all 6340 validation runs (1540 without a CPU limit and 1200 under each of the four limits), on both deployments, the predicted class agreed with the native reference output for every processed sample, and the largest absolute difference of any output value was 3.4 × 10⁻⁵. The two deployments therefore compute the same results, and the comparison that follows is one of time only.');

  H2('5.2 Baseline performance of WebAssembly and Docker');
  TABLE('Parameters from profiling without a CPU limit, in ms, and the predicted break-even point. * = held-out model.', [
    ['Model', 'S (WASM)', 'F (WASM)', 'I (WASM)', 'S (Docker)', 'F (Docker)', 'I (Docker)', 'Predicted N*'],
    ['MNIST', '16.3', '0.17', '0.138', '90.2', '0.09', '0.055', '887.7'],
    ['SqueezeNet 1.1', '49.9', '45.58', '45.436', '121.3', '14.45', '13.415', '2.3'],
    ['LCNet 0.5x', '48.3', '13.14', '13.285', '119.3', '5.09', '5.126', '8.7'],
    ['MobileNetV3-S 0.75x', '95.0', '13.14', '13.471', '150.1', '5.33', '5.270', '6.8'],
    ['MobileNetV2 0.5x', '77.6', '32.02', '32.644', '141.4', '11.01', '11.007', '3.0'],
    ['MobileNetV2 1.0x', '108.2', '94.83', '95.256', '164.8', '35.99', '36.190', 'none'],
    ['ShuffleNetV2 0.5x *', '86.7', '10.25', '10.149', '142.3', '3.78', '3.624', '8.5'],
    ['TinyNet-E *', '88.5', '7.52', '7.588', '139.4', '3.35', '3.106', '11.4'],
    ['MnasNet-Small *', '114.0', '20.72', '20.677', '156.1', '7.89', '7.730', '3.3'],
    ['LCNet 1.0x *', '51.7', '31.89', '32.199', '122.3', '12.79', '12.417', '3.6'],
    ['ResNet18 *', '158.1', '159.99', '160.088', '249.5', '48.54', '48.727', 'none'],
  ], [3, 1.2, 1.2, 1.2, 1.3, 1.3, 1.3, 1.4]);
  P('The WebAssembly deployment initialises 42 to 91 ms sooner than the container for every model, and its steady-state inference is 2.4 to 3.4 times slower. For nine of the eleven models this gives a break-even point; for MobileNetV2 1.0x and ResNet18 the first inference on WebAssembly already costs more than the start-up advantage, so Docker is predicted to be faster for every inference count. The steady-state penalty is much larger than the 36% that Kang et al. {hybridserve} report for compute-intensive functions, which reflects the WebAssembly build of this particular engine (Section 5.9).');

  H2('5.3 Accuracy of the cost model');
  TABLE('Accuracy of the predicted total time without a CPU limit.', [
    ['Scope', 'Runs', 'MAPE', '95% CI', '95th percentile of APE'],
    ['All models', '1540', '4.01%', '3.79% to 4.23%', '12.6%'],
    ['Development models', '840', '4.49%', '4.16% to 4.82%', '14.1%'],
    ['Held-out models', '700', '3.43%', '3.17% to 3.70%', '9.9%'],
  ], [3, 1.2, 1.2, 2.4, 2.4]);
  P('The mean absolute percentage error over all 1540 validation runs is 4.01%. The error falls with the inference count, from 5.4% at one inference to 2.7% at 100, because the variable start-up time makes up a smaller part of longer runs. The largest relative errors belong to MNIST, whose runs last only tens of milliseconds, so that a few milliseconds of start-up variation are a large fraction. A simple linear model is thus sufficient in this setting, and no learned predictor is needed.');
  FIGURE('results-linux-rust/fig8_cost_model_accuracy.png', 2434, 1847, 'Predicted total time (lines) against the median of independent cold runs (dots) without a CPU limit. * = held-out model.');
  P('Section 3.4 noted that the model has only two degrees of freedom. A two-parameter variant that drops the separate first inference, *T(N)* = *S* + *N* · *I*, gives a MAPE of 4.00% on the same runs and the same 77 decisions; under the CPU limits it gives 4.12%, 5.67%, 9.54% and 14.51% against 4.13%, 5.56%, 9.69% and 14.51%, and 57, 58, 56 and 60 correct decisions against 57, 57, 56 and 60. The first inference differs from the steady-state inference by at most about 8% for every model except MNIST. In these data the separate measurement of *F* therefore serves interpretation only and adds no predictive value.');

  H2('5.4 Predicted and observed break-even points');
  TABLE('Predicted and observed break-even points without a CPU limit. * = held-out model.', [
    ['Model', 'Predicted N*', 'Observed N*', '95% CI', 'Relative error'],
    ['MNIST', '887.7', '801.8', '766.1 to 845.9', '10.7%'],
    ['SqueezeNet 1.1', '2.26', '2.16', '2.0 to 2.3', '4.7%'],
    ['LCNet 0.5x', '8.71', '7.80', '6.9 to 8.5', '11.8%'],
    ['MobileNetV3-S 0.75x', '6.76', '5.42', '4.8 to 6.2', '24.7%'],
    ['MobileNetV2 0.5x', '2.98', '2.60', '2.4 to 2.8', '14.8%'],
    ['MobileNetV2 1.0x', 'none', 'no crossover', '-', '-'],
    ['ShuffleNetV2 0.5x *', '8.53', '7.46', '6.7 to 8.1', '14.3%'],
    ['TinyNet-E *', '11.43', '10.69', '9.8 to 12.1', '6.9%'],
    ['MnasNet-Small *', '3.26', '3.05', '2.7 to 3.2', '7.2%'],
    ['LCNet 1.0x *', '3.60', '3.40', '3.2 to 3.6', '6.1%'],
    ['ResNet18 *', 'none', 'no crossover', '-', '-'],
  ], [3, 1.6, 1.6, 2.2, 1.8]);
  P('For all nine models with a predicted crossover, a crossover was observed in the dense measurements, and for the two models without one none was observed on the validation grid. The value of the model is thus not only locating the break-even point but also telling whether one exists. The predicted point is later than the observed one for all nine models, by 4.7% to 24.7%, which is less than one and a half inferences for every model except MNIST. The prediction lies inside the bootstrap interval of the observation for three of the nine models, so the model locates the break-even point approximately, not exactly. An error in the same direction for nine of nine models is a systematic bias and not noise; its cause has not been established and is left as an open point.');
  FIGURE('results-linux-rust/fig9_break_even_validation.png', 2639, 1768, 'Measured difference between the two deployments around each predicted break-even point, without a CPU limit.');

  H2('5.5 Comparison of deployment decision methods');
  TABLE('Decision methods without a CPU limit: correct decisions, and total time of the chosen deployments relative to the oracle.', [
    ['Method', 'All (77)', 'Development (42)', 'Held-out (35)', 'Total time, all'],
    ['Always Docker', '49', '25', '24', '+3.10%'],
    ['Always WASM', '28', '17', '11', '+133.94%'],
    ['Cold-start only', '42', '24', '18', '+50.19%'],
    ['Proposed', '77', '42', '35', '+0.00%'],
  ], [2.4, 1.4, 2, 1.8, 1.8]);
  P('On the validation grid the proposed method agrees with the oracle on all 77 workloads. The best simple rule, always Docker, is right on 49. The two excess measures differ sharply for this rule: its total-time excess is only 3.1% because the workloads it gets wrong are the short ones, while its mean per-workload excess is 41%.');
  P('The grid is a favourable test, since most of its workloads are far from the break-even point. On the 73 dense workloads within 0.5 to 2 times the predicted break-even point the proposed method is right on 67 (91.8%) and always Docker on 47. The six errors are workloads on which the two deployments differ by 1.0% to 5.4%, and the mean excess time of the proposed method there is 0.17%.');
  FIGURE('results-linux-rust/fig10_decision_methods.png', 1962, 624, 'Mean excess time over the oracle per decision method, without a CPU limit.');
  P('Measurement cost. Profiling all eleven models took 50.5 s, against 1317.3 s for the full measurement that the oracle needs, a reduction of 96.2% (90.4% to 96.8% per model); under the CPU limits the reduction is 92.6% to 94.0%. Counted in measured inference calls on the common grid, profiling uses 50 calls per model and deployment against 880, without the discarded runs.');
  P('Whether a profile pays for itself depends on how often the workload recurs. For the nine models with a break-even point, choosing WebAssembly instead of always Docker saves 30 to 77 ms per execution at one inference, so a profile of 1.3 to 4.6 s is recovered after 17 to 125 executions. Closer to the break-even point the saving shrinks and the payback grows to hundreds of executions, for example about 850 for SqueezeNet at two inferences, where the saving is 5.4 ms. The method is thus intended for workloads that are executed repeatedly, with the profile stored and reused; for a workload that runs once, profiling costs more than it can save.');

  H2('5.6 Applicability to held-out models');
  P('The held-out models are predicted no worse than the development models: the MAPE is 3.43% against 4.49%, the break-even error is 6.1% to 14.3% against 4.7% to 24.7%, and the decision is correct on all 35 held-out workloads of the grid, where always Docker is right on 24. The absence of a break-even point was also predicted correctly for the held-out ResNet18. Since every held-out model is profiled individually, this shows that the profiling procedure and the decision rule transfer to models that did not shape them; it does not show prediction without measurement.');

  H2('5.7 Effect of CPU resource limits');
  TABLE('The 60 workloads measured under every condition: cost-model error, correct decisions, and in brackets the total time of the chosen deployments relative to the oracle.', [
    ['CPU', 'MAPE', 'Proposed', 'Always Docker', 'Always WASM', 'Cold-start only'],
    ['Unlimited', '4.4%', '60 (+0.00%)', '33 (+7.10%)', '27 (+83.0%)', '33 (+51.3%)'],
    ['1', '4.1%', '57 (+0.07%)', '37 (+5.19%)', '23 (+82.9%)', '29 (+51.8%)'],
    ['0.75', '5.6%', '57 (+0.17%)', '41 (+3.87%)', '19 (+102.5%)', '25 (+65.3%)'],
    ['0.5', '9.7%', '56 (+0.44%)', '51 (+1.53%)', '9 (+126.4%)', '33 (+43.3%)'],
    ['0.25', '14.5%', '60 (+0.00%)', '54 (+0.44%)', '6 (+170.5%)', '60 (+0.00%)'],
  ], [1.2, 1, 1.9, 1.9, 1.9, 1.9]);
  P('A limit of one CPU changes little, as expected for a single-threaded workload. Below one CPU the parameters, the break-even point, the model error and the usefulness of the decision all change, as the following subsections show.');
  H3('5.7.1 Changes in initialisation and steady-state cost');
  P('Down to 0.5 CPU the initialisation time of the container changes little (by at most about 13% of its unlimited value), while that of WebAssembly grows for the larger models; at 0.5 CPU the WebAssembly deployment of MobileNetV3-Small already initialises later than the container. At 0.25 CPU both grow, WebAssembly more, and WebAssembly initialises later than the container for five of the ten models. Part of this difference follows from the measurement boundary described in Section 4.10, since some container start-up work is done outside the quota. The steady-state inference at 0.25 CPU costs 5.9 to 6.9 times its unlimited value on WebAssembly and 3.1 to 6.7 times on Docker, where a proportional slow-down would be 4 times; MNIST, whose inference fits well inside one quota period, is unchanged.');
  H3('5.7.2 Shift and disappearance of the break-even point');
  P('The break-even point moves towards smaller inference counts and then disappears (Figure 4). WebAssembly is the faster choice on 27 of the 60 workloads without a limit, on 23 at 1 CPU, on 19 at 0.75 CPU, on 9 at 0.5 CPU and on 6 at 0.25 CPU, where all six belong to MNIST. At 0.25 CPU the model predicts no break-even point for nine of the ten models.');
  FIGURE('results-linux-rust/fig11_break_even_vs_cpu.png', 1290, 814, 'Observed break-even point per model under CPU limits. * = held-out model.');
  H3('5.7.3 Change in the prediction error of the cost model');
  P('The MAPE stays below 6% without a limit, at 1 CPU and at 0.75 CPU (4.4%, 4.1% and 5.6%), and rises to 9.7% at 0.5 CPU and 14.5% at 0.25 CPU. The profile measures the steady-state inference time at ten inferences only, so the model is least wrong at ten inferences and worse on both sides; at 0.25 CPU the error is 20.3% at one inference, 10.3% at ten and 13.4% at fifty.');
  H3('5.7.4 CPU throttling statistics');
  TABLE('CPU throttling per run of the validation grid, WASM / Docker. Throttled time is the time a run was held back by the quota, as a share of its measured total time.', [
    ['CPU', 'Runs throttled', 'Throttled time', 'at N = 1', 'at N = 10', 'at N = 50'],
    ['1', '18.5 / 16.3%', '0.2 / 0.2%', '0.0 / 0.0%', '0.1 / 0.2%', '0.3 / 0.5%'],
    ['0.75', '74.3 / 46.7%', '14.2 / 6.5%', '4.7 / 0.2%', '17.0 / 7.2%', '21.1 / 16.1%'],
    ['0.5', '89.8 / 72.3%', '38.3 / 20.8%', '27.3 / 6.7%', '40.7 / 23.4%', '46.3 / 38.8%'],
    ['0.25', '93.7 / 89.2%', '68.9 / 51.2%', '65.7 / 35.9%', '68.9 / 55.9%', '71.5 / 65.0%'],
  ], [1, 1.9, 1.9, 1.7, 1.7, 1.7]);
  P('The share of time a run spends throttled is not a constant of the condition: it grows with the inference count, because a short run fits into fewer quota periods, and it is larger for WebAssembly, which needs more CPU time for the same work. This challenges the assumption of a fixed steady-state cost per inference, and it is consistent with the pattern of errors in Section 5.7.3.');
  P('Within a single condition, however, runs that were throttled more are not predicted worse: the rank correlation between the throttled share of a run and its prediction error is weakly to moderately negative, between -0.38 and -0.01. The data therefore do not support the statement that more throttling of a run means a larger error, and they are not sufficient to establish that throttling causes the loss of accuracy. The supported statement is narrower: under strict quotas the distribution of throttled time changes with the workload in a way a model that is linear in the inference count has no term for.');
  H3('5.7.5 Validity of the deployment decision under limits');
  TABLE('Stress test near the predicted break-even points, and held-out models on the common workloads: correct decisions. The near-break-even workload set differs per condition, so the two methods should be compared within a row, not down a column.', [
    ['CPU', 'Near N*: proposed', 'Near N*: always Docker', 'Held-out: proposed', 'Held-out: always Docker'],
    ['Unlimited', '67 / 73', '47 / 73', '24 / 24', '13 / 24'],
    ['1', '56 / 67', '41 / 67', '23 / 24', '14 / 24'],
    ['0.75', '50 / 58', '39 / 58', '22 / 24', '17 / 24'],
    ['0.5', '23 / 35', '33 / 35', '21 / 24', '23 / 24'],
    ['0.25', '7 / 13', '13 / 13', '24 / 24', '24 / 24'],
  ], [1.2, 2, 2.3, 2, 2.3]);
  P('Table 12 shows the limit of the method. Down to 0.75 CPU it is clearly better than always Docker close to the break-even point. At 0.5 and 0.25 CPU it is worse: the profile still predicts crossovers that do not occur, most visibly for MNIST, whose predicted break-even point of about 723 inferences at 0.25 CPU was not observed anywhere between 361 and 1446 inferences. On the held-out models at 0.5 CPU, always Docker is right on 23 of 24 workloads and the proposed method on 21. In total time the advantage of the proposed method over always Docker shrinks from 7.1 percentage points without a limit to 0.44 at 0.25 CPU, where the cold-start rule is also right on all 60 workloads.');
  TABLE('Correct decisions pooled over the five CPU conditions with equal weight (60 common workloads each). This is not the workload distribution of a production system.', [
    ['Method', 'All (300)', 'Accuracy', 'Held-out (120)', 'Accuracy, held-out'],
    ['Proposed', '290', '96.7%', '114', '95.0%'],
    ['Always Docker', '216', '72.0%', '91', '75.8%'],
    ['Cold-start only', '180', '60.0%', '59', '49.2%'],
    ['Always WASM', '84', '28.0%', '29', '24.2%'],
  ], [2.4, 1.5, 1.5, 2, 2.2]);
  P('Pooled over the five conditions the proposed method is right on 290 of 300 decisions and on 114 of 120 for the held-out models. The pooled figure summarises the experiment but hides its most informative part: 120 of the 290 correct decisions come from the unlimited and the 0.25 CPU conditions, and at 0.25 CPU the cold-start rule reaches the same 60 of 60. The pooled accuracy should therefore always be read together with Table 12 and with the excess times in Table 10, which stay below 0.5% for the proposed method in every condition.');
  P('The numbers are stable across the two complete runs. The number of correct decisions of the proposed method differed by at most two workloads per condition (59, 56, 55 and 59 in the first run for 1, 0.75, 0.5 and 0.25 CPU; 57, 57, 56 and 60 in the second, reported here) and the error by at most one percentage point. The workloads that changed side are ones on which the two deployments differ by a few percent.');

  H2('5.8 Range of applicability and failure cases');
  P('The method pays off when the trade-off actually exists: with at least about 0.75 CPU on this system, for models whose break-even point lies within the range of practical inference counts, and for workloads that recur often enough to repay the profile. There a fixed rule is wrong on a third or more of the workloads. With 0.5 CPU or less the trade-off has mostly disappeared, and choosing Docker without profiling is as good. When the trade-off between the deployments vanishes, a predictive decision is not better than a simple fixed strategy; stating this boundary is part of the result. The observed failure cases are:');
  BULLETS([
    'Strict quotas. At 0.5 CPU and below the model predicts break-even points that are not observed, and near those points it is worse than always Docker.',
    'Workloads close to the break-even point. Within a few percent of equal time the decision is unreliable in every condition, although each such error costs little.',
    'Location of the break-even point. The predicted point is later than the observed one for all nine models, by up to 25%.',
    'Very short runs. For MNIST a few milliseconds of start-up variation give relative errors of up to 41%.',
  ]);

  H2('5.9 Validity and limitations');
  BULLETS([
    'One machine and one architecture. All results come from a single aarch64 Linux virtual machine on a laptop host. Container start-up time and the ratio between WebAssembly and native speed both depend on the machine, the Docker version and the engine, so the numbers do not transfer as they are.',
    'Virtual-machine effect at 0.25 CPU. A fixed workload consumed more CPU time under 0.25 CPU than under 1 CPU, and unequally: the median ratio is 1.64 for WebAssembly and 1.27 for Docker (1.07 and 1.03 at 0.5 CPU). A plausible cause is that the host schedules a mostly idle virtual CPU on slower cores; this was not verified. The 0.25 CPU results are therefore biased against WebAssembly by this setup and need to be repeated on bare-metal Linux before they are generalised.',
    'A quota is not a slower processor. The CPU conditions limit CPU time per period and do not reproduce a low-end device; conclusions about edge hardware require measurements on such hardware.',
    'Asymmetric quota boundary. Part of the container start-up is done by the Docker daemon outside the quota, while the Wasmtime process is limited for its whole lifetime (Section 4.10).',
    'One inference engine. tract is not the fastest native engine, and its WebAssembly build is about 2.4 to 3.4 times slower than its native build. Another engine would shift the break-even points.',
    'One task family. Eleven image-classification models cannot establish how model size relates to the break-even point and say nothing about other model types.',
    'Dependence on one model under tight quotas. At 0.5 CPU and below, almost all of the gain over always Docker comes from MNIST.',
    'Unequal grids. The run without a limit includes ResNet18 and 100 inferences; cross-condition comparisons use the 60 common workloads only.',
    'Profiling settings. Five runs of ten inferences were fixed in advance; how the results depend on the number of runs and of inferences per run has not been measured.',
    'The operating-system file cache is not cleared between runs, and the native and WebAssembly builds share the optimisation level but not necessarily the same compute kernels.',
    'Memory. Resident set size is not available under WASI and is stored as not available; no memory comparison is made.',
  ]);

  // ------------------------------------------------------------------ 6
  H1('6. Conclusion and Future Work');
  H2('6.1 Conclusions');
  BULLETS([
    'RQ1. WebAssembly initialises sooner and Docker infers faster, so a break-even point exists for nine of the eleven models without a CPU limit. A tighter quota slows WebAssembly more than Docker: on the 60 common workloads WebAssembly is the faster deployment for 27 without a limit, 23 at 1 CPU, 19 at 0.75 CPU, 9 at 0.5 CPU and 6 at 0.25 CPU. The break-even point moves towards one inference and then disappears for most models, so that at 0.5 CPU and below the choice largely reduces to Docker.',
    'RQ2. Five profiling runs of ten inferences predict the total time of 1 to 100 inferences with a mean error of 4.0% without a CPU limit, and the error stays below 6% down to 0.75 CPU; it rises to 9.7% at 0.5 CPU and 14.5% at 0.25 CPU, consistent with the throttling statistics. Without a limit every predicted crossover was observed and both predicted absences were confirmed, with the predicted point 5% to 25% later than the observed one.',
    'RQ3. Without a limit the method is right on 77 of 77 workloads against 49 for the best fixed strategy, and on 67 of 73 near the break-even point. On the 60 common workloads its total time is never above that of a baseline under any CPU condition: 0.00% to 0.44% over the oracle, against 0.44% to 7.10% for always choosing Docker; pooled over the CPU conditions it is right on 290 of 300 decisions. The saving is concentrated at 0.75 CPU and above; at 0.5 CPU and below it shrinks to less than 1.1 percentage points, and close to the predicted break-even point always choosing Docker does as well or better.',
    'RQ4. Yes. Without a limit the prediction error on the held-out models is 3.4% against 4.5% on the development models, and all 35 held-out decisions are right. Under the CPU limits the two errors stay close (3.9% against 4.3% at 1 CPU, 5.5% against 5.6% at 0.75 CPU, 10.7% against 9.0% at 0.5 CPU, 15.7% against 13.7% at 0.25 CPU), and pooled over the CPU conditions 114 of 120 held-out decisions are right. Profiling takes 3.8% of the time of the full measurement.',
  ]);

  H2('6.2 Contributions');
  P('The thesis provides a deployment decision method that has a low measurement cost (3.8% of the full measurement), is interpretable (three phase costs and a closed-form break-even point), is validated on models that did not shape it, and identifies its own range of applicability. Its mathematical novelty is low by design; the contribution is a system-performance one.');

  H2('6.3 Practical deployment recommendations');
  BULLETS([
    'Profile a model once per target environment and store the profile; the profile is specific to the machine, the engine and the CPU quota.',
    'Use the predicted break-even point for workloads that recur; a one-off workload does not repay the profile.',
    'When the requested inference count is close to the predicted break-even point, either deployment is acceptable, since the measured difference there is a few percent.',
    'With a quota of about 0.5 CPU or less, or when the model predicts no break-even point, choose Docker without further analysis.',
  ]);

  H2('6.4 Future work');
  BULLETS([
    'Repeat the CPU-limit experiments on bare-metal Linux, and on physical edge devices, to separate the effect of the quota from that of the virtual machine.',
    'A non-linear, quota-aware cost model, driven by the throttling counters that are now recorded.',
    'Sensitivity of the method to the number of profiling runs and inferences per run, and a decision rule that uses the prediction uncertainty near the break-even point.',
    'An explanation of the systematic bias of the predicted break-even point.',
    'Other inference engines and model families, multi-threaded inference and dynamic workloads. Memory retention and the reuse of warm workers, for which pilot data exist, are left for later work.',
  ]);
};
