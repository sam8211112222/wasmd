export type RuntimeKind = 'native' | 'wasm';
export type Deployment = 'host' | 'docker';
export type State = 'cold' | 'warm' | 'hot';

/** Inference engine: ONNX Runtime in Node.js (pilot) or tract in Rust (thesis experiments). */
export type Engine = 'ort' | 'tract';

export interface Group {
  id: 'G1' | 'G2' | 'G3' | 'G4' | 'R1' | 'R2' | 'R3';
  deployment: Deployment;
  runtime: RuntimeKind;
  engine: Engine;
}

export const GROUPS: Group[] = [
  { id: 'G1', deployment: 'host', runtime: 'native', engine: 'ort' },
  { id: 'G2', deployment: 'host', runtime: 'wasm', engine: 'ort' },
  { id: 'G3', deployment: 'docker', runtime: 'native', engine: 'ort' },
  { id: 'G4', deployment: 'docker', runtime: 'wasm', engine: 'ort' },
];

/** Rust / tract deployments: native process, precompiled WASM on Wasmtime, native binary in Docker. */
export const RUST_GROUPS: Group[] = [
  { id: 'R1', deployment: 'host', runtime: 'native', engine: 'tract' },
  { id: 'R2', deployment: 'host', runtime: 'wasm', engine: 'tract' },
  { id: 'R3', deployment: 'docker', runtime: 'native', engine: 'tract' },
];

export const ALL_GROUPS: Group[] = [...GROUPS, ...RUST_GROUPS];

export interface ModelSpec {
  name: string;
  file: string;
  dataset: string;
  /** Shape of one sample, NCHW with N = 1. */
  shape: [number, number, number, number];
}

const IMAGENET: [number, number, number, number] = [1, 3, 224, 224];

export const MODELS: Record<string, ModelSpec> = {
  mnist: { name: 'mnist', file: 'mnist.onnx', dataset: 'mnist', shape: [1, 1, 28, 28] },
  // Lightweight ImageNet classifiers (native inference of a few ms).
  squeezenet: { name: 'squeezenet', file: 'squeezenet.onnx', dataset: 'imagenette', shape: IMAGENET },
  lcnet_050: { name: 'lcnet_050', file: 'lcnet_050.onnx', dataset: 'imagenette', shape: IMAGENET },
  lcnet_100: { name: 'lcnet_100', file: 'lcnet_100.onnx', dataset: 'imagenette', shape: IMAGENET },
  mobilenetv3_small_075: { name: 'mobilenetv3_small_075', file: 'mobilenetv3_small_075.onnx', dataset: 'imagenette', shape: IMAGENET },
  mobilenetv2_050: { name: 'mobilenetv2_050', file: 'mobilenetv2_050.onnx', dataset: 'imagenette', shape: IMAGENET },
  shufflenet_v2_x0_5: { name: 'shufflenet_v2_x0_5', file: 'shufflenet_v2_x0_5.onnx', dataset: 'imagenette', shape: IMAGENET },
  mnasnet_small: { name: 'mnasnet_small', file: 'mnasnet_small.onnx', dataset: 'imagenette', shape: IMAGENET },
  tinynet_e: { name: 'tinynet_e', file: 'tinynet_e.onnx', dataset: 'imagenette106', shape: [1, 3, 106, 106] },
  // Heavier models: expected to have no break-even point (Docker always cheaper).
  mobilenetv2: { name: 'mobilenetv2', file: 'mobilenetv2.onnx', dataset: 'imagenette', shape: IMAGENET },
  resnet18: { name: 'resnet18', file: 'resnet18.onnx', dataset: 'imagenette', shape: IMAGENET },
  resnet50: { name: 'resnet50', file: 'resnet50.onnx', dataset: 'imagenette', shape: IMAGENET },
};

/** Minimal structural view of an ONNX Runtime session shared by both packages. */
export interface SessionLike {
  readonly inputNames: readonly string[];
  readonly outputNames: readonly string[];
  run(feeds: Record<string, unknown>): Promise<Record<string, { data: unknown; dims: readonly number[] }>>;
  release(): Promise<void>;
}

export interface RuntimeAdapter {
  kind: RuntimeKind;
  version: string;
  createTensor(data: Float32Array, dims: readonly number[]): unknown;
  createSession(model: Uint8Array): Promise<SessionLike>;
}

/** Arguments of one worker process (src/benchmark.ts). */
export interface WorkerArgs {
  runtime: RuntimeKind;
  model: string;
  state: State;
  /** Number of measured inferences. */
  count: number;
  /** Extra unmeasured inferences before the measured ones (hot state). */
  warmup: number;
  /** Wait after session release before sampling idle RSS. */
  idleMs: number;
  modelsDir: string;
  datasetsDir: string;
  /** Write raw outputs of every inference to this file (reference generation). */
  dumpOutputs?: string;
}

export interface MemoryReport {
  initial_rss: number;
  runtime_rss: number;
  session_rss: number;
  peak_rss: number;
  peak_rss_source: string;
  released_rss: number;
  idle_rss: number | null;
  idle_ms: number;
  peak_cgroup_memory: number | null;
  peak_cgroup_source: string | null;
  /** Integral of RSS over the task duration, in MB * s. */
  memory_time_mb_s: number;
  session_heap_used: number;
  session_external: number;
  session_array_buffers: number;
}

/** JSON emitted by the worker on its `@@RESULT` line. All times in ms. */
/** CPU accounting of one run, from cgroup v2 `cpu.stat`. */
export interface CpuStat {
  /** CPU time consumed, in microseconds. */
  usage_usec: number;
  /** Enforcement periods (100 ms each) in which the cgroup was runnable. */
  nr_periods: number;
  /** Periods in which the quota ran out and the cgroup was throttled. */
  nr_throttled: number;
  /** Total time spent throttled, in microseconds. */
  throttled_usec: number;
}

export interface WorkerResult {
  success: boolean;
  error?: string;
  runtime: RuntimeKind;
  runtime_version: string;
  node_version: string;
  platform: string;
  model: string;
  model_size: number;
  state: State;
  inference_count: number;
  warmup_count: number;
  /** Time from Node process origin to the first line of the worker script. */
  node_boot_time: number;
  import_time: number;
  model_read_time: number;
  session_create_time: number;
  /** Cold-path session creation observed while priming the runtime (warm state only). */
  prime_session_create_time: number | null;
  first_inference_time: number;
  mean_inference_time: number;
  p50_inference_time: number;
  p95_inference_time: number;
  /** Sum of measured inference latencies. */
  inference_total_time: number;
  throughput: number;
  top1_agreement: number | null;
  max_output_abs_diff: number | null;
  top1_accuracy: number | null;
  memory: MemoryReport;
  /** cgroup v2 cpu.stat of the worker's own cgroup (Rust worker in a container), else null. */
  cpu_stat?: CpuStat | null;
  warmup_latencies: number[];
  latencies: number[];
}

/**
 * Models used while designing the cost model vs. held-out models used only to validate it.
 * The split was fixed before any decision experiment was run. Held-out covers three
 * architecture families that never appear in the development set.
 */
export const DEVELOPMENT_MODELS = ['mnist', 'squeezenet', 'lcnet_050', 'mobilenetv3_small_075', 'mobilenetv2_050', 'mobilenetv2'];
export const VALIDATION_MODELS = ['shufflenet_v2_x0_5', 'tinynet_e', 'mnasnet_small', 'lcnet_100', 'resnet18'];
