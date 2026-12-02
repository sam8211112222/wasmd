// Text of the thesis draft. Every number comes from results-linux-rust/ (decision-summary.md,
// cpu-limit-summary.md and the cpu-<limit>/decision-summary.md files).
module.exports = ({ P, H1, H2, BULLETS, EQ, NOTE, TABLE, FIGURE }) => {
  // ------------------------------------------------------------------ Abstract
  H1('Abstract');
  P('Machine learning inference at the edge is often served by short-lived workers that start, run a small number of inferences and exit. Two ways of packaging such a worker are a WebAssembly module on a standalone runtime and native code in a container. They trade off differently: the WebAssembly module starts sooner, the native code infers faster. Which of the two finishes a workload first therefore depends on the model and on how many inferences the worker runs before it exits.');
  P('This thesis studies whether that choice can be made from a small number of measurements. A cost model with three parameters per deployment (initialisation, first inference, steady-state inference) is fitted from five short profiling runs, and the deployment with the lower predicted total time is chosen. The method is evaluated with one inference engine compiled both to WebAssembly and to native code, on eleven image-classification models of which five are held out, against three simple decision rules and an oracle.');
  P('Without a CPU limit the model predicts total execution time with a mean absolute percentage error of 4.0%, and the decision matches the oracle on all 77 workloads (35 of 35 on held-out models), while the best simple rule is right on 49. Profiling takes 3.8% of the time of the full measurement. A sensitivity analysis under CPU quotas of 1, 0.75, 0.5 and 0.25 CPU shows where the method stops being useful: the error grows to 14.5%, the break-even point moves towards one inference and then disappears, and at 0.5 CPU and below the method is no better than always choosing the container near the predicted break-even point. Throttling statistics from the kernel explain the loss of accuracy: the share of time a run spends throttled changes with the number of inferences, which a model that is linear in the number of inferences cannot represent.');
  P('Keywords: WebAssembly, containers, machine learning inference, cold start, cost model, deployment decision, CPU quota.');

  // ------------------------------------------------------------------ 1
  H1('1. Introduction');
  H2('1.1 Motivation');
  P('WebAssembly was designed as a portable, sandboxed compilation target for the web {haas}, and standalone runtimes now run the same modules outside the browser. For serverless and edge computing this is attractive because a module can be instantiated much faster than a container can be created {hall,gackstatter}. The price is execution speed: code compiled to WebAssembly generally runs slower than the same code compiled natively {jangda}, while containers run native code at close to bare-metal speed {felter}.');
  P('For a worker that starts cold, runs *N* inferences and exits, these two properties pull in opposite directions. With few inferences the start-up cost dominates and WebAssembly finishes first; with many inferences the per-inference cost dominates and the container wins. Somewhere in between is a break-even point. Workloads on serverless platforms are frequently short and infrequently invoked, so cold starts are a real part of their cost {shahrad}, and the break-even point can fall inside the range of practical workloads.');
  P('Finding that point by measuring every candidate inference count on both deployments is expensive, and the result changes with the model. The practical question is whether a few short measurements are enough to decide.');

  H2('1.2 Research questions');
  BULLETS([
    'RQ1. Can a small number of measurements predict the total execution time of a cold-started worker for any inference count?',
    'RQ2. Can a sufficiently accurate break-even model between WebAssembly and Docker be built from those measurements?',
    'RQ3. Does the resulting decision method choose the faster deployment across models and workloads, including models it was not developed on?',
    'RQ4. How do the break-even point and the accuracy of the cost model change when the CPU available to both deployments is limited? (sensitivity analysis)',
  ]);

  H2('1.3 Contributions');
  P('Comparing WebAssembly with containers is an established topic, and this thesis does not claim to be the first work on it. Measurements of start-up and execution time are treated as background. The contributions are narrower:');
  BULLETS([
    'A three-parameter cost model of a cold-started inference worker, fitted from five short profiling runs per deployment, with the break-even point in closed form.',
    'A deployment decision method derived from the model, and a command-line advisor that implements it.',
    'A validation on eleven models, five of them held out, against three simple baselines and an oracle, including a stress test close to the predicted break-even points.',
    'A sensitivity analysis under CPU quotas with per-run throttling statistics, which identifies the conditions under which the method stops being accurate or stops being useful.',
  ]);

  H2('1.4 Scope');
  P('The study covers one Linux virtual machine of fixed specification, CPU-only execution, single-threaded sequential inference with batch size 1, ONNX image-classification models, and one inference engine. Memory usage is recorded as a supplementary metric only. Concurrency, batching, warm reuse of workers, GPU execution, other runtimes and real serverless platforms are outside the scope. The two deployments are not treated as equivalent in isolation or security.');

  // ------------------------------------------------------------------ 2
  H1('2. Background and Related Work');
  H2('2.1 WebAssembly outside the browser');
  P('WebAssembly is a low-level, typed, sandboxed bytecode with a formal semantics {haas}. Standalone runtimes such as Wasmtime {wasmtime} execute modules through the WebAssembly System Interface and can compile a module ahead of time, so that no compilation happens when the module is started. Jangda et al. {jangda} ran the SPEC CPU benchmarks in browsers and measured a substantial slow-down of WebAssembly relative to native code, which they trace to code-generation differences such as register use and additional checks. The per-inference penalty observed in this thesis is of the same kind.');

  H2('2.2 Containers');
  P('Docker packages an application with its dependencies and runs it in an isolated set of kernel namespaces and control groups {merkel}. Felter et al. {felter} found the run-time overhead of containers for CPU and memory workloads to be small compared with virtual machines. Starting a container is not free, however: creating the namespaces, the control group and the file-system view takes on the order of a hundred milliseconds on the system used here. Manco et al. {manco} show that container start-up time is significant enough to motivate specialised lightweight virtual machines.');

  H2('2.3 Cold start in serverless and edge computing');
  P('Shahrad et al. {shahrad} characterise the workload of a large serverless platform and show that many functions are invoked rarely, which makes the cost of starting a worker matter. Hall and Ramachandran {hall} propose WebAssembly as an execution model for serverless functions at the edge because of its start-up behaviour, and Gackstatter et al. {gackstatter} integrate a WebAssembly runtime into an edge serverless platform and evaluate it against container-based execution.');

  H2('2.4 Choosing between WebAssembly and containers');
  P('Shillaker and Pietzuch {faasm} build Faasm, a serverless runtime that isolates functions with WebAssembly and lets them share memory, and report results for machine learning training and inference against a container-based platform. Their work replaces the container with a new runtime; it does not decide between two existing deployments for a given workload.');
  P('The closest work in goal is HybridServe by Kang et al. {hybridserve}. According to its abstract, it targets cold starts on resource-limited edge serverless platforms, measures several WebAssembly runtimes against containers, and serves requests with WebAssembly while a container is prepared in the background, switching to the container once it is ready. It thus combines both runtimes at run time and avoids choosing one. This thesis asks a different question for a different setting: for a worker that is started once, runs a known number of inferences and exits, which single deployment finishes first, predicted in advance from a small profile. It also examines how that answer changes under CPU quotas and where the prediction fails. (Note for the author: this paragraph is based on the abstract only; read the full paper and revise before submission.)');

  H2('2.5 CPU bandwidth control');
  P('Linux limits the CPU time of a control group with the bandwidth controller of the Completely Fair Scheduler {turner}. A group receives a quota of run time per enforcement period; when the quota is used up, the group is throttled until the next period {kernel_bwc}. The limit is therefore not a uniform slow-down: a piece of work that fits within the quota of one period is not delayed at all. Under control group v2 the kernel reports per group the CPU time used, the number of periods, the number of throttled periods and the total throttled time {kernel_cgroup}. Section 5.6 uses these counters.');

  H2('2.6 Positioning');
  P('The works above establish the two facts this thesis starts from, that WebAssembly starts faster and that native code runs faster, and propose runtimes or platforms that exploit them. This thesis addresses a smaller question that follows from them: given a model and an expected number of inferences, which of two existing deployments finishes first, and how few measurements are needed to answer that. It also reports where the answer cannot be trusted.');

  // ------------------------------------------------------------------ 3
  H1('3. Method');
  H2('3.1 Cost model');
  P('For a deployment *r* (*w* for WebAssembly, *d* for Docker) the total time of a cold-started worker that runs *N* inferences is modelled with three parameters: *S*, the time to start the environment and prepare the model; *F*, the time of the first inference; and *I*, the time of each later inference.');
  EQ('T_r(N) = S_r + F_r + (N − 1) · I_r');
  P('*S* is the sum of the measured environment start-up, model read and session creation times. The first inference is kept separate from the later ones because it can include one-time work such as lazy allocation.');

  H2('3.2 Break-even point and decision rule');
  P('Setting the two totals equal gives the inference count at which the deployments take the same time:');
  EQ('N* = 1 + (S_d + F_d − S_w − F_w) / (I_w − I_d)');
  P('The decision for a workload of *N* inferences is the deployment with the lower predicted total, that is the *r* that minimises *T_r(N)*. Three special cases are handled explicitly: no break-even point exists for *N* ≥ 1, so one deployment is predicted to win for every *N*; the predicted difference is within the profiling noise, judged by whether a bootstrap interval of *T_w(N)* − *T_d(N)* contains zero; and the break-even point or the requested *N* lies beyond the range that was validated.');

  H2('3.3 Profiling');
  P('The parameters come from a deliberately small measurement: five cold runs of ten inferences on each deployment, preceded by one discarded run each. Each parameter is the median over the five runs. This is the only measurement the decision method is allowed to use for a model.');

  H2('3.4 Deployment advisor');
  P('The method is implemented as a command-line tool. Given a model and an inference count it profiles the model, or reuses a stored profile, and reports the fitted parameters, the predicted total time on both deployments, the break-even point with its interval, the predicted saving and a recommendation.');

  // ------------------------------------------------------------------ 4
  H1('4. Experimental Setup');
  H2('4.1 Environment');
  TABLE('Reference environment of all reported results.', [
    ['Item', 'Value'],
    ['Host', 'Apple M1 Pro, macOS 15.3, used only to run the virtual machine'],
    ['Virtual machine', 'Lima 2.3 (vz), 4 vCPU, 8 GB RAM, Ubuntu 24.04, aarch64, Linux 6.8'],
    ['Container engine', 'Docker 29.1'],
    ['WebAssembly runtime', 'Wasmtime 51.0, module precompiled ahead of time'],
    ['Inference engine', 'tract 0.21.20 (Rust 1.100), built natively and for wasm32-wasip1 with SIMD128'],
    ['Fixed conditions', 'CPU only, 1 thread, batch size 1, sequential inference'],
  ], [2, 6]);

  H2('4.2 Deployments compared');
  P('Both deployments are built from the same Rust source with the tract inference engine {tract}. The WebAssembly deployment is a host process in which Wasmtime runs the precompiled module. The Docker deployment is a fresh container, based on Ubuntu 24.04, that contains the native binary and the models. Using one engine for both sides keeps the comparison between the two ways of deploying it, rather than between two engines.');
  P('An earlier pilot used ONNX Runtime {onnx} compiled to WebAssembly inside Node.js. There the WebAssembly side needed about 175 ms to initialise its runtime, more than the roughly 100 ms a container costs on this system, so Docker won for every model and every inference count and there was no decision to make. A precompiled module on a standalone runtime starts in about 17 ms, which restores the trade-off.');

  H2('4.3 Models and data');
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
  P('All models are public 32-bit floating-point ONNX models. Inputs are 100 images of the MNIST test split and 100 images of the Imagenette validation split, selected with a fixed seed and pre-processed once, so that every deployment reads exactly the same input file and no image decoding happens at run time. Each run reports its agreement with reference outputs produced by the native build; top-1 accuracy against the labels is recorded as a sanity check only.');

  H2('4.4 Measurement protocol');
  P('Every measurement is one fresh worker, started by an external runner either as a Wasmtime process or with `docker run`. Environment start-up is timed by the runner from spawning the worker until its first output line arrives; model read, session creation and every inference are timed inside the worker. Reading input samples and checking outputs happen outside the timed regions. The order of runs is shuffled within each repetition with a fixed seed, and one discarded run per deployment precedes each experiment. The operating-system file cache is not cleared between runs.');

  H2('4.5 Experiments, baselines and metrics');
  TABLE('The four experiments.', [
    ['#', 'Experiment', 'What is done', 'Metrics'],
    ['1', 'Baseline measurement', 'profile every model on both deployments', 'S, F, I'],
    ['2', 'Cost-model accuracy', 'predict T(N) for N in 1, 2, 5, 10, 20, 50, 100 and compare with 10 independent cold runs each', 'MAE, MAPE, 95% CI'],
    ['3', 'Break-even validation', 'dense measurements from 0.5 N* to 2 N*', 'predicted against observed crossover'],
    ['4', 'Decision validation', 'score decision methods on every (model, N) workload', 'decision accuracy, time relative to the oracle, measurement cost'],
  ], [0.5, 2.2, 4.3, 3]);
  P('The proposed method is compared with three rules that need less information: always Docker, always WebAssembly, and choosing whichever has the faster cold start, that is the lower predicted time for one inference. The oracle is the deployment with the lower median measured total time. Decision accuracy is the share of workloads on which a method agrees with the oracle. Because a wrong choice between two nearly equal options costs little, the time of the chosen deployments relative to the oracle is reported as well. Confidence intervals are 95% bootstrap intervals.');

  H2('4.6 CPU limits');
  P('For the sensitivity analysis both deployments run under the same CPU quota of 1, 0.75, 0.5 or 0.25 CPU with a 100 ms period. Containers are started with the `--cpus` option of Docker; the Wasmtime process joins a control group with the equivalent `cpu.max` setting before it executes the worker, so the quota covers its whole lifetime. Profiles are measured under the same limit as the workloads. The quota covers the processes inside a container but not the work of the Docker daemon and the container runtime that creates it, so part of the container start-up cost is paid outside the quota. Each run records the throttling counters of its control group. The CPU-limit experiments use ten models (without ResNet18) and inference counts up to 50; comparisons across conditions use only the 60 workloads that every condition measured.');

  // ------------------------------------------------------------------ 5
  H1('5. Results');
  H2('5.1 Cost-model parameters (experiment 1)');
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
  P('The WebAssembly deployment initialises 42 to 91 ms sooner than the container for every model, and its steady-state inference is 2.4 to 3.4 times slower. For nine of the eleven models this gives a break-even point; for MobileNetV2 1.0x and ResNet18 the first inference on WebAssembly already costs more than the start-up advantage, so Docker is predicted to be faster for every inference count.');

  H2('5.2 Cost-model accuracy (experiment 2)');
  TABLE('Accuracy of the predicted total time without a CPU limit.', [
    ['Scope', 'Runs', 'MAPE', '95% CI', '95th percentile of APE'],
    ['All models', '1540', '4.01%', '3.79% to 4.23%', '12.6%'],
    ['Development models', '840', '4.49%', '4.16% to 4.82%', '14.1%'],
    ['Held-out models', '700', '3.43%', '3.17% to 3.70%', '9.9%'],
  ], [3, 1.2, 1.2, 2.4, 2.4]);
  P('The mean absolute percentage error over all 1540 validation runs is 4.01%, and it is not higher on the held-out models (3.43%) than on the development models (4.49%). The error falls with the inference count, from 5.4% at one inference to 2.7% at 100, because the variable start-up time makes up a smaller part of longer runs. The largest relative errors belong to MNIST, whose runs last only tens of milliseconds, so that a few milliseconds of start-up variation are a large fraction.');
  FIGURE('results-linux-rust/fig8_cost_model_accuracy.png', 2434, 1847, 'Predicted total time (lines) against the median of independent cold runs (dots) without a CPU limit. * = held-out model.');

  H2('5.3 Break-even validation (experiment 3)');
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
  P('For all nine models with a predicted crossover, a crossover was observed in the dense measurements, and for the two models without one none was observed on the validation grid. The predicted point is consistently somewhat later than the observed one, by 4.7% to 24.7%, which is less than one and a half inferences for every model except MNIST. The prediction lies inside the bootstrap interval of the observation for three of the nine models, so the model locates the break-even point approximately, not exactly.');
  FIGURE('results-linux-rust/fig9_break_even_validation.png', 2639, 1768, 'Measured difference between the two deployments around each predicted break-even point, without a CPU limit.');

  H2('5.4 Decision validation (experiment 4)');
  TABLE('Decision methods without a CPU limit: correct decisions, and total time of the chosen deployments relative to the oracle.', [
    ['Method', 'All (77)', 'Development (42)', 'Held-out (35)', 'Total time, all'],
    ['Always Docker', '49', '25', '24', '+3.10%'],
    ['Always WASM', '28', '17', '11', '+133.94%'],
    ['Cold-start only', '42', '24', '18', '+50.19%'],
    ['Proposed', '77', '42', '35', '+0.00%'],
  ], [2.4, 1.4, 2, 1.8, 1.8]);
  P('On the validation grid the proposed method agrees with the oracle on all 77 workloads, including all 35 workloads of the held-out models. The best simple rule, always Docker, is right on 49. Measured by total time, always Docker loses only 3.1% because the workloads it gets wrong are the short ones; averaged per workload, its choice is 41% slower than the oracle.');
  P('The grid is a favourable test, since most of its workloads are far from the break-even point. On the 73 dense workloads within 0.5 to 2 times the predicted break-even point the proposed method is right on 67 (91.8%) and always Docker on 47. The six errors are workloads on which the two deployments differ by 1.0% to 5.4%, and the mean excess time of the proposed method there is 0.17%.');
  FIGURE('results-linux-rust/fig10_decision_methods.png', 1962, 624, 'Mean excess time over the oracle per decision method, without a CPU limit.');

  H2('5.5 Measurement cost');
  P('Profiling all eleven models took 50.5 s, against 1317.3 s for the full measurement that the oracle needs, a reduction of 96.2% (90.4% to 96.8% per model). Under the CPU limits the reduction is 92.6% to 94.0%.');

  H2('5.6 Sensitivity to CPU limits');
  TABLE('The 60 workloads measured under every condition: cost-model error, correct decisions, and in brackets the total time of the chosen deployments relative to the oracle.', [
    ['CPU', 'MAPE', 'Proposed', 'Always Docker', 'Always WASM', 'Cold-start only'],
    ['Unlimited', '4.4%', '60 (+0.00%)', '33 (+7.10%)', '27 (+83.0%)', '33 (+51.3%)'],
    ['1', '4.1%', '57 (+0.07%)', '37 (+5.19%)', '23 (+82.9%)', '29 (+51.8%)'],
    ['0.75', '5.6%', '57 (+0.17%)', '41 (+3.87%)', '19 (+102.5%)', '25 (+65.3%)'],
    ['0.5', '9.7%', '56 (+0.44%)', '51 (+1.53%)', '9 (+126.4%)', '33 (+43.3%)'],
    ['0.25', '14.5%', '60 (+0.00%)', '54 (+0.44%)', '6 (+170.5%)', '60 (+0.00%)'],
  ], [1.2, 1, 1.9, 1.9, 1.9, 1.9]);
  P('A limit of one CPU changes little, as expected for a single-threaded workload. Below one CPU three things happen together. First, the break-even point moves towards smaller inference counts and then disappears (Figure 4): WebAssembly is the faster choice on 27 of the 60 workloads without a limit, on 19 at 0.75 CPU, on 9 at 0.5 CPU and on 6 at 0.25 CPU, where all six belong to MNIST. Second, the cost model becomes less accurate, from 4.1% at one CPU to 14.5% at 0.25 CPU. Third, the advantage of the proposed method over always choosing Docker shrinks, in total time from 7.1 percentage points without a limit to 0.44 at 0.25 CPU, where the cold-start rule is also right on all 60 workloads.');
  FIGURE('results-linux-rust/fig11_break_even_vs_cpu.png', 1290, 814, 'Observed break-even point per model under CPU limits. * = held-out model.');
  TABLE('Stress test near the predicted break-even points, and held-out models on the common workloads: correct decisions. The near-break-even workload set differs per condition.', [
    ['CPU', 'Near N*: proposed', 'Near N*: always Docker', 'Held-out: proposed', 'Held-out: always Docker'],
    ['Unlimited', '67 / 73', '47 / 73', '24 / 24', '13 / 24'],
    ['1', '56 / 67', '41 / 67', '23 / 24', '14 / 24'],
    ['0.75', '50 / 58', '39 / 58', '22 / 24', '17 / 24'],
    ['0.5', '23 / 35', '33 / 35', '21 / 24', '23 / 24'],
    ['0.25', '7 / 13', '13 / 13', '24 / 24', '24 / 24'],
  ], [1.2, 2, 2.3, 2, 2.3]);
  P('Table 9 shows the limit of the method. Down to 0.75 CPU it is clearly better than always Docker close to the break-even point. At 0.5 and 0.25 CPU it is worse: the profile still predicts crossovers that do not occur, most visibly for MNIST, whose predicted break-even point of about 723 inferences at 0.25 CPU was not observed anywhere between 361 and 1446 inferences. On the held-out models at 0.5 CPU, always Docker is right on 23 of 24 workloads and the proposed method on 21.');

  TABLE('CPU throttling per run of the validation grid, WASM / Docker. Throttled time is the time a run was held back by the quota, as a share of its measured total time.', [
    ['CPU', 'Runs throttled', 'Throttled time', 'at N = 1', 'at N = 10', 'at N = 50'],
    ['1', '18.5 / 16.3%', '0.2 / 0.2%', '0.0 / 0.0%', '0.1 / 0.2%', '0.3 / 0.5%'],
    ['0.75', '74.3 / 46.7%', '14.2 / 6.5%', '4.7 / 0.2%', '17.0 / 7.2%', '21.1 / 16.1%'],
    ['0.5', '89.8 / 72.3%', '38.3 / 20.8%', '27.3 / 6.7%', '40.7 / 23.4%', '46.3 / 38.8%'],
    ['0.25', '93.7 / 89.2%', '68.9 / 51.2%', '65.7 / 35.9%', '68.9 / 55.9%', '71.5 / 65.0%'],
  ], [1, 1.9, 1.9, 1.7, 1.7, 1.7]);
  P('The throttling counters show why a linear model fits worse under a quota. The share of time a run spends throttled is not a constant of the condition: it grows with the inference count, because a short run fits into fewer quota periods, and it is larger for WebAssembly, which needs more CPU time for the same work. The profile measures the steady-state inference time at ten inferences only, so the model is least wrong at ten inferences and worse on both sides; at 0.25 CPU the error is 20.3% at one inference, 10.3% at ten and 13.4% at fifty.');
  P('Within a single condition, runs that were throttled more are not predicted worse: the rank correlation between the throttled share of a run and its prediction error lies between -0.38 and -0.01. The error therefore does not follow the amount of throttling of an individual run. It follows the fact that the amount changes with the inference count in a way the model has no term for.');
  P('The limits were measured twice, in two complete runs on different days. The number of correct decisions of the proposed method differed by at most two workloads per condition (59, 56, 55 and 59 in the first run for 1, 0.75, 0.5 and 0.25 CPU; 57, 57, 56 and 60 in the second, reported here) and the error by at most one percentage point. The workloads that changed side are ones on which the two deployments differ by a few percent.');

  // ------------------------------------------------------------------ 6
  H1('6. Discussion');
  H2('6.1 Answers to the research questions');
  BULLETS([
    'RQ1. Yes, without a CPU limit and within the validated range. Five profiling runs of ten inferences predict the total time of 1 to 100 inferences with a mean error of 4.0%, also on held-out models.',
    'RQ2. Approximately. Every predicted crossover was observed and both predicted absences were confirmed, but the predicted point is 5% to 25% later than the observed one.',
    'RQ3. Yes on the validation grid (77 of 77), and mostly near the break-even point (67 of 73), where the remaining errors cost less than 6% each.',
    'RQ4. A tighter quota moves the break-even point towards one inference and removes it for most models, raises the model error to 14.5% and removes the advantage of the method over always choosing Docker at 0.5 CPU and below.',
  ]);

  H2('6.2 When the method is worth using');
  P('The method pays off when the trade-off actually exists: with at least about 0.75 CPU on this system and for models whose break-even point lies within the range of practical inference counts. There a fixed rule is wrong on a third or more of the workloads, and the profile costs a few seconds. With 0.5 CPU or less the trade-off has mostly disappeared, and choosing Docker without profiling is as good. Stating this boundary is part of the result.');

  H2('6.3 Threats to validity');
  BULLETS([
    'One machine and one architecture. All results come from a single aarch64 Linux virtual machine on a laptop host. Container start-up time and the ratio between WebAssembly and native speed both depend on the machine, the Docker version and the engine, so the numbers do not transfer as they are.',
    'Virtual-machine effect at 0.25 CPU. A fixed workload consumed more CPU time under 0.25 CPU than under 1 CPU, and unequally: the median ratio is 1.64 for WebAssembly and 1.27 for Docker (1.07 and 1.03 at 0.5 CPU). A plausible cause is that the host schedules a mostly idle virtual CPU on slower cores; this was not verified. The 0.25 CPU results are therefore biased against WebAssembly by this setup and need to be repeated on bare-metal Linux before they are generalised.',
    'One inference engine. tract is not the fastest native engine, and its WebAssembly build is about 2.6 to 3.4 times slower than its native build. Another engine would shift the break-even points.',
    'One task family. Eleven image-classification models cannot establish how model size relates to the break-even point and say nothing about other model types.',
    'Dependence on one model under tight quotas. At 0.5 CPU and below, almost all of the gain over always Docker comes from MNIST.',
    'Unequal grids. The run without a limit includes ResNet18 and 100 inferences; cross-condition comparisons use the 60 common workloads only.',
    'The operating-system file cache is not cleared between runs, and the native and WebAssembly builds share the optimisation level but not necessarily the same compute kernels.',
    'Memory. Resident set size is not available under WASI and is stored as not available; no memory comparison is made.',
  ]);

  // ------------------------------------------------------------------ 7
  H1('7. Conclusion and Future Work');
  P('For a cold-started inference worker, whether a WebAssembly module or a container finishes first depends on the model and the number of inferences. A cost model with three parameters per deployment, fitted from five short runs, predicted the total time with a mean error of 4.0% and chose the faster deployment on every workload of the validation grid, including held-out models, at 3.8% of the cost of the full measurement. Under CPU quotas the trade-off shrinks and then disappears, the linear model becomes less accurate because throttling changes with the inference count, and at 0.5 CPU and below the method no longer improves on always choosing the container.');
  P('Three extensions follow directly from the limitations: a quota-aware term in the cost model, driven by the throttling counters that are now recorded; a repetition of the CPU-limit experiments on bare-metal Linux; and other inference engines and model families. Memory retention and the reuse of warm workers, for which pilot data exist, are left for later work.');
};
