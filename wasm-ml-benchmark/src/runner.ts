/**
 * External benchmark runner shared by all experiments.
 *
 * Spawns one worker (src/benchmark.ts) per measurement, either as a fresh Node.js
 * process on the host or inside a fresh Docker container, times T1 (environment
 * startup) from the outside, and appends raw rows to the CSV files in results/.
 */
import { execFileSync, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import { dirname, join } from 'node:path';
import { performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';

import { ALL_GROUPS, MODELS } from './types.js';
import type { CpuStat, Group, State, WorkerResult } from './types.js';

function findRoot(): string {
  let dir = dirname(fileURLToPath(import.meta.url));
  while (!existsSync(join(dir, 'package.json'))) {
    const parent = dirname(dir);
    if (parent === dir) throw new Error('project root not found');
    dir = parent;
  }
  return dir;
}

export const ROOT = findRoot();
/** Override to keep the results of different conditions apart, e.g. results/cpu-0.5. */
export const RESULTS_DIR = process.env.BENCH_RESULTS_DIR ?? join(ROOT, 'results');
export const MODELS_DIR = join(ROOT, 'models');
export const DATASETS_DIR = join(ROOT, 'datasets');
export const WORKER = join(ROOT, 'dist', 'src', 'benchmark.js');
export const DOCKER_IMAGE = process.env.BENCH_IMAGE ?? 'wasm-ml-benchmark:latest';
/**
 * Where containers get models and datasets from:
 *   image  baked into a second image layer (default; what a real deployment ships)
 *   mount  read-only bind mounts (on Docker Desktop this adds host-VM file sharing cost)
 */
export const DOCKER_STORAGE: 'image' | 'mount' = process.env.BENCH_DOCKER_STORAGE === 'mount' ? 'mount' : 'image';
export const DOCKER_BUNDLED_IMAGE = `${DOCKER_IMAGE.split(':')[0]}:bundled`;
export const DOCKER_RUN_IMAGE = DOCKER_STORAGE === 'image' ? DOCKER_BUNDLED_IMAGE : DOCKER_IMAGE;

// Rust / tract deployments (built by scripts/build_rust.sh).
export const RUST_DIST = join(ROOT, 'rust', 'dist');
export const RUST_NATIVE = join(RUST_DIST, 'tract-infer');
export const RUST_CWASM = join(RUST_DIST, 'tract-infer.cwasm');
export const DOCKER_TRACT_IMAGE = `${DOCKER_IMAGE.split(':')[0]}:tract`;
export const WASMTIME = process.env.BENCH_WASMTIME ??
  (existsSync(join(os.homedir(), '.wasmtime', 'bin', 'wasmtime')) ? join(os.homedir(), '.wasmtime', 'bin', 'wasmtime') : 'wasmtime');
/** Optional CPU pinning, e.g. BENCH_CPUSET=2 (taskset on Linux hosts, --cpuset-cpus in Docker). */
const CPUSET = process.env.BENCH_CPUSET;
/**
 * CPU quota applied to both deployments (set by scripts/with_cpu_limit.sh):
 *   BENCH_CPU_LIMIT  number of CPUs, e.g. 0.5 -> `docker run --cpus 0.5`
 *   BENCH_CGROUP     cgroup v2 directory with the same quota in cpu.max; host processes
 *                    join it before they exec the worker
 */
export const CPU_LIMIT = process.env.BENCH_CPU_LIMIT ? Number(process.env.BENCH_CPU_LIMIT) : null;
const CPU_CGROUP = process.env.BENCH_CGROUP;
if (CPU_LIMIT !== null && !CPU_CGROUP) throw new Error('BENCH_CPU_LIMIT needs BENCH_CGROUP - use scripts/with_cpu_limit.sh');

/** Start a host process inside the quota cgroup: the shell joins it, then execs the worker. */
function limited(cmd: string, args: string[]): { cmd: string; args: string[] } {
  if (CPU_LIMIT === null) return { cmd, args };
  return { cmd: '/bin/sh', args: ['-c', `echo $$ > "${CPU_CGROUP}/cgroup.procs" && exec "$@"`, 'sh', cmd, ...args] };
}

/** Counters of the quota cgroup; null when no CPU limit is set or the file is unreadable. */
function readCgroupCpuStat(): CpuStat | null {
  if (!CPU_CGROUP) return null;
  try {
    const fields = new Map(readFileSync(join(CPU_CGROUP, 'cpu.stat'), 'utf8').trim().split('\n')
      .map((line) => line.split(' ') as [string, string]));
    const get = (name: string) => Number(fields.get(name) ?? 0);
    return {
      usage_usec: get('usage_usec'), nr_periods: get('nr_periods'),
      nr_throttled: get('nr_throttled'), throttled_usec: get('throttled_usec'),
    };
  } catch {
    return null;
  }
}

const RUN_TIMEOUT_MS = Number(process.env.BENCH_TIMEOUT_MS ?? 30 * 60 * 1000);

export interface Task {
  experiment: string;
  group: Group;
  model: string;
  state: State;
  count: number;
  warmup: number;
  idleMs: number;
  repetition: number;
}

export interface RunOutcome {
  startupTime: number;
  wallTime: number;
  result: WorkerResult | null;
  error: string | null;
  /**
   * CPU accounting of the run under a CPU limit. Host processes: change of the quota
   * cgroup's counters over the whole process lifetime (runs are sequential, so nothing
   * else is in that cgroup). Containers: the container's own cpu.stat as read by the
   * worker just before it exits.
   */
  cpuStat: CpuStat | null;
}

// ---------------------------------------------------------------------------
// CLI options shared by the experiment scripts
// ---------------------------------------------------------------------------

export interface ExperimentOptions {
  models: string[];
  groups: Group[];
  reps: number;
  counts: number[];
}

export function parseOptions(argv: string[], defaults: ExperimentOptions): ExperimentOptions {
  const opts = { ...defaults };
  for (let i = 0; i < argv.length; i++) {
    const [key, inline] = argv[i].split('=', 2);
    const value = inline ?? argv[++i];
    if (value === undefined) throw new Error(`missing value for ${key}`);
    switch (key) {
      case '--models':
        opts.models = value.split(',');
        for (const m of opts.models) if (!MODELS[m]) throw new Error(`unknown model: ${m}`);
        break;
      case '--groups':
        opts.groups = value.split(',').map((id) => {
          const group = ALL_GROUPS.find((g) => g.id === id.toUpperCase());
          if (!group) throw new Error(`unknown group: ${id}`);
          return group;
        });
        break;
      case '--reps':
        opts.reps = Number(value);
        break;
      case '--counts':
        opts.counts = value.split(',').map(Number);
        break;
      default:
        throw new Error(`unknown option: ${key}`);
    }
  }
  return opts;
}

// ---------------------------------------------------------------------------
// Running one worker
// ---------------------------------------------------------------------------

function workerArgs(task: Task, modelsDir: string, datasetsDir: string): string[] {
  return [
    '--runtime', task.group.runtime,
    '--model', task.model,
    '--state', task.state,
    '--count', String(task.count),
    '--warmup', String(task.warmup),
    '--idle-ms', String(task.idleMs),
    '--models-dir', modelsDir,
    '--datasets-dir', datasetsDir,
  ];
}

/** Arguments of the Rust worker; `models` / `datasets` are the paths as the worker sees them. */
function tractArgs(task: Task, models: string, datasets: string): string[] {
  const spec = MODELS[task.model];
  return [
    '--model-name', spec.name,
    '--model-file', `${models}/${spec.file}`,
    '--inputs', `${datasets}/${spec.dataset}/inputs.bin`,
    '--labels', `${datasets}/${spec.dataset}/labels.json`,
    '--reference', `${datasets}/reference-tract/${spec.name}.bin`,
    '--shape', spec.shape.join(','),
    '--count', String(task.count),
    '--runtime', task.group.runtime,
  ];
}

function tractCommand(task: Task): { cmd: string; args: string[] } {
  if (task.state !== 'cold') throw new Error('the Rust worker only implements cold runs');
  if (task.group.deployment === 'docker') {
    const args = ['run', '--rm'];
    if (CPUSET) args.push('--cpuset-cpus', CPUSET);
    if (CPU_LIMIT !== null) args.push('--cpus', String(CPU_LIMIT));
    args.push(DOCKER_TRACT_IMAGE, ...tractArgs(task, '/app/models', '/app/datasets'));
    return { cmd: 'docker', args };
  }
  const pin = CPUSET && process.platform === 'linux' ? ['taskset', '-c', CPUSET] : [];
  const [cmd, ...rest] = task.group.runtime === 'wasm'
    ? [...pin, WASMTIME, 'run', '--allow-precompiled',
      '--dir', `${MODELS_DIR}::/models`, '--dir', `${DATASETS_DIR}::/datasets`,
      RUST_CWASM, ...tractArgs(task, '/models', '/datasets')]
    : [...pin, RUST_NATIVE, ...tractArgs(task, MODELS_DIR, DATASETS_DIR)];
  return limited(cmd, rest);
}

function command(task: Task): { cmd: string; args: string[] } {
  if (task.group.engine === 'tract') return tractCommand(task);
  if (task.group.deployment === 'docker') {
    const args = ['run', '--rm'];
    if (DOCKER_STORAGE === 'mount') {
      args.push('-v', `${MODELS_DIR}:/app/models:ro`, '-v', `${DATASETS_DIR}:/app/datasets:ro`);
    }
    if (CPUSET) args.push('--cpuset-cpus', CPUSET);
    if (CPU_LIMIT !== null) args.push('--cpus', String(CPU_LIMIT));
    args.push(DOCKER_RUN_IMAGE, ...workerArgs(task, '/app/models', '/app/datasets'));
    return { cmd: 'docker', args };
  }
  const nodeArgs = [WORKER, ...workerArgs(task, MODELS_DIR, DATASETS_DIR)];
  if (CPUSET && process.platform === 'linux') {
    return limited('taskset', ['-c', CPUSET, process.execPath, ...nodeArgs]);
  }
  return limited(process.execPath, nodeArgs);
}

/**
 * Spawn a fresh process/container for one task.
 * T1 = time from spawn() until the worker's `@@START` marker reaches this process.
 */
export function runOnce(task: Task): Promise<RunOutcome> {
  return new Promise((resolve) => {
    const { cmd, args } = command(task);
    let stdout = '';
    let stderr = '';
    let startedAt: number | null = null;

    const inContainer = cmd === 'docker';
    const statBefore = inContainer ? null : readCgroupCpuStat();
    const hostCpuStat = (): CpuStat | null => {
      const after = statBefore && readCgroupCpuStat();
      if (!statBefore || !after) return null;
      return {
        usage_usec: after.usage_usec - statBefore.usage_usec,
        nr_periods: after.nr_periods - statBefore.nr_periods,
        nr_throttled: after.nr_throttled - statBefore.nr_throttled,
        throttled_usec: after.throttled_usec - statBefore.throttled_usec,
      };
    };

    const spawnedAt = performance.now();
    const child = spawn(cmd, args, { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] });
    const timer = setTimeout(() => child.kill('SIGKILL'), RUN_TIMEOUT_MS);

    child.stdout.on('data', (chunk: Buffer) => {
      if (startedAt === null) startedAt = performance.now();
      stdout += chunk.toString('utf8');
    });
    child.stderr.on('data', (chunk: Buffer) => {
      stderr += chunk.toString('utf8');
    });
    child.on('error', (error) => {
      clearTimeout(timer);
      resolve({ startupTime: NaN, wallTime: performance.now() - spawnedAt, result: null, error: error.message, cpuStat: null });
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      const wallTime = performance.now() - spawnedAt;
      const startupTime = startedAt === null ? NaN : startedAt - spawnedAt;
      const line = stdout.split('\n').find((l) => l.startsWith('@@RESULT '));
      if (!stdout.startsWith('@@START') || !line) {
        const detail = (stderr || stdout).trim().split('\n').slice(-3).join(' | ');
        resolve({ startupTime, wallTime, result: null, error: `exit ${code}: ${detail}`, cpuStat: null });
        return;
      }
      const result = JSON.parse(line.slice('@@RESULT '.length)) as WorkerResult;
      const cpuStat = inContainer ? (CPU_LIMIT !== null ? result.cpu_stat ?? null : null) : hostCpuStat();
      resolve({ startupTime, wallTime, result, error: result.success ? null : (result.error ?? 'worker failed'), cpuStat });
    });
  });
}

// ---------------------------------------------------------------------------
// CSV output
// ---------------------------------------------------------------------------

const RUN_FIELDS = [
  'experiment_id', 'deployment', 'runtime', 'model', 'model_size', 'state', 'repetition', 'inference_count',
  'startup_time', 'import_time', 'model_read_time', 'session_create_time', 'first_inference_time',
  'mean_inference_time', 'p50_inference_time', 'p95_inference_time', 'total_time',
  'peak_rss', 'peak_cgroup_memory', 'released_rss', 'throughput',
  'top1_agreement', 'max_output_abs_diff', 'success',
  // Extra columns beyond the base schema.
  'group', 'experiment', 'warmup_count', 'wall_time', 'node_boot_time', 'prime_session_create_time',
  'inference_total_time', 'steady_inference_time', 'top1_accuracy', 'error',
  // CPU accounting under a CPU limit (cgroup v2 cpu.stat); empty without a limit.
  'cpu_usage_usec', 'cpu_nr_periods', 'cpu_nr_throttled', 'cpu_throttled_usec',
] as const;

const MEMORY_FIELDS = [
  'experiment_id', 'experiment', 'group', 'deployment', 'runtime', 'model', 'model_size', 'state', 'repetition',
  'inference_count', 'initial_rss', 'runtime_rss', 'session_rss', 'peak_rss', 'peak_rss_source', 'released_rss',
  'idle_rss', 'idle_ms', 'peak_cgroup_memory', 'peak_cgroup_source', 'memory_time_mb_s',
  'session_heap_used', 'session_external', 'session_array_buffers',
] as const;

const LATENCY_FIELDS = [
  'experiment_id', 'experiment', 'group', 'deployment', 'runtime', 'model', 'state', 'repetition',
  'phase', 'index', 'latency_ms',
] as const;

type Cell = string | number | boolean | null | undefined;

function csvCell(value: Cell): string {
  if (value === null || value === undefined || (typeof value === 'number' && Number.isNaN(value))) return '';
  if (typeof value === 'number') return Number.isInteger(value) ? String(value) : String(Number(value.toPrecision(10)));
  const text = String(value);
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function appendCsv(file: string, fields: readonly string[], rows: Record<string, Cell>[]): void {
  mkdirSync(RESULTS_DIR, { recursive: true });
  const path = join(RESULTS_DIR, file);
  let text = existsSync(path) ? '' : `${fields.join(',')}\n`;
  for (const row of rows) text += `${fields.map((f) => csvCell(row[f])).join(',')}\n`;
  appendFileSync(path, text);
}

/**
 * Cost of serving the task in its state:
 *   cold = T1 + T2 + T3 + T4 + sum(inference)
 *   warm = T4 + sum(inference)          (runtime already initialised)
 *   hot  = sum(inference)               (session already warmed up)
 */
function totalTime(task: Task, outcome: RunOutcome, r: WorkerResult): number {
  if (task.state === 'hot') return r.inference_total_time;
  if (task.state === 'warm') return r.session_create_time + r.inference_total_time;
  return outcome.startupTime + r.import_time + r.model_read_time + r.session_create_time + r.inference_total_time;
}

/** Mean latency of all measured inferences after the first one (null when there is only one). */
export function steadyInferenceTime(r: WorkerResult): number | null {
  if (r.latencies.length < 2) return null;
  const rest = r.latencies.slice(1);
  return rest.reduce((a, b) => a + b, 0) / rest.length;
}

function record(task: Task, outcome: RunOutcome): void {
  const id = `${task.experiment}-${task.group.id}-${task.model}-${task.state}-n${task.count}-r${task.repetition}`;
  const r = outcome.result?.success ? outcome.result : null;
  const base = {
    experiment_id: id,
    experiment: task.experiment,
    group: task.group.id,
    deployment: task.group.deployment,
    runtime: task.group.runtime,
    model: task.model,
    model_size: r?.model_size ?? statSync(join(MODELS_DIR, MODELS[task.model].file)).size,
    state: task.state,
    repetition: task.repetition,
    inference_count: task.count,
  };

  appendCsv(`${task.experiment}.csv`, RUN_FIELDS, [{
    ...base,
    startup_time: outcome.startupTime,
    import_time: r?.import_time,
    model_read_time: r?.model_read_time,
    session_create_time: r?.session_create_time,
    first_inference_time: r?.first_inference_time,
    mean_inference_time: r?.mean_inference_time,
    p50_inference_time: r?.p50_inference_time,
    p95_inference_time: r?.p95_inference_time,
    total_time: r ? totalTime(task, outcome, r) : null,
    peak_rss: r?.memory.peak_rss,
    peak_cgroup_memory: r?.memory.peak_cgroup_memory,
    released_rss: r?.memory.released_rss,
    throughput: r?.throughput,
    top1_agreement: r?.top1_agreement,
    max_output_abs_diff: r?.max_output_abs_diff,
    success: r !== null,
    warmup_count: task.warmup,
    wall_time: outcome.wallTime,
    node_boot_time: r?.node_boot_time,
    prime_session_create_time: r?.prime_session_create_time,
    inference_total_time: r?.inference_total_time,
    steady_inference_time: r ? steadyInferenceTime(r) : null,
    top1_accuracy: r?.top1_accuracy,
    error: outcome.error,
    cpu_usage_usec: outcome.cpuStat?.usage_usec,
    cpu_nr_periods: outcome.cpuStat?.nr_periods,
    cpu_nr_throttled: outcome.cpuStat?.nr_throttled,
    cpu_throttled_usec: outcome.cpuStat?.throttled_usec,
  }]);
  if (!r) return;

  appendCsv('memory-usage.csv', MEMORY_FIELDS, [{ ...base, ...r.memory }]);

  const latencyRow = (phase: string) => (latency: number, index: number) => ({
    ...base, phase, index, latency_ms: latency,
  });
  appendCsv('inference-latency.csv', LATENCY_FIELDS, [
    ...r.warmup_latencies.map(latencyRow('warmup')),
    ...r.latencies.map(latencyRow('measured')),
  ]);
}

// ---------------------------------------------------------------------------
// Running a plan
// ---------------------------------------------------------------------------

/**
 * Shuffle the tasks inside every repetition with a seeded PRNG. A fixed order would
 * give each configuration a fixed predecessor (e.g. a host run always following a
 * long Docker run), which shows up as a systematic bias.
 */
export function shuffleWithinRepetition(tasks: Task[], seed = 42): Task[] {
  let state = seed >>> 0;
  const random = () => { // mulberry32
    state = (state + 0x6d2b79f5) >>> 0;
    let z = state;
    z = Math.imul(z ^ (z >>> 15), z | 1);
    z ^= z + Math.imul(z ^ (z >>> 7), z | 61);
    return ((z ^ (z >>> 14)) >>> 0) / 4294967296;
  };
  const byRep = new Map<number, Task[]>();
  for (const task of tasks) byRep.set(task.repetition, [...(byRep.get(task.repetition) ?? []), task]);
  const out: Task[] = [];
  for (const group of byRep.values()) {
    for (let i = group.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [group[i], group[j]] = [group[j], group[i]];
    }
    out.push(...group);
  }
  return out;
}

export async function runPlan(name: string, planned: Task[]): Promise<{ ok: number; failed: number }> {
  const tasks = shuffleWithinRepetition(planned);
  const groups = [...new Set(tasks.map((t) => t.group))];
  if (groups.some((g) => g.deployment === 'docker')) ensureDockerImage();
  if (!existsSync(WORKER)) throw new Error(`${WORKER} not found - run "npm run build" first`);
  if (groups.some((g) => g.engine === 'tract') && !(existsSync(RUST_NATIVE) && existsSync(RUST_CWASM))) {
    throw new Error(`${RUST_DIST} is incomplete - run "npm run build:rust" first`);
  }

  // One discarded run per group so the first measured run is not an outlier
  // (page cache, Docker layer mount, ...).
  for (const group of groups) {
    const first = tasks.find((t) => t.group === group)!;
    await runOnce({ ...first, count: 1, warmup: 0, idleMs: 0, state: 'cold' });
  }

  let ok = 0;
  let failed = 0;
  const startedAt = Date.now();
  for (const [index, task] of tasks.entries()) {
    const outcome = await runOnce(task);
    record(task, outcome);
    if (outcome.error) failed++;
    else ok++;
    const r = outcome.result;
    const summary = outcome.error
      ? `FAILED ${outcome.error}`
      : `startup=${outcome.startupTime.toFixed(0)}ms session=${r!.session_create_time.toFixed(1)}ms ` +
        `mean=${r!.mean_inference_time.toFixed(3)}ms`;
    console.log(
      `[${name} ${index + 1}/${tasks.length}] ${task.group.id} ${task.model} ${task.state} ` +
      `n=${task.count} rep=${task.repetition}: ${summary}`,
    );
  }
  console.log(`[${name}] done: ${ok} ok, ${failed} failed, ${((Date.now() - startedAt) / 1000).toFixed(0)}s`);
  return { ok, failed };
}

// ---------------------------------------------------------------------------
// Docker image and environment description
// ---------------------------------------------------------------------------

let imageChecked = false;

/**
 * Build the images. Always runs `docker build` (cached, a few seconds) so the
 * images can never be stale relative to dist/, models/ or datasets/.
 */
export function ensureDockerImage(force = false): void {
  if (imageChecked && !force) return;
  const build = (args: string[]) => execFileSync('docker', ['build', '-q', ...args], { cwd: ROOT, stdio: ['ignore', 'ignore', 'inherit'] });
  // Same Node.js version inside the container as on the host.
  build(['--build-arg', `NODE_VERSION=${process.versions.node}`, '-t', DOCKER_IMAGE, '.']);
  if (DOCKER_STORAGE === 'image') {
    build(['--build-arg', `BASE_IMAGE=${DOCKER_IMAGE}`, '-f', 'Dockerfile.bundled', '-t', DOCKER_BUNDLED_IMAGE, '.']);
  }
  // The Rust image needs a Linux binary, so it is only built where the host is Linux.
  if (process.platform === 'linux' && existsSync(RUST_NATIVE)) {
    build(['-f', 'Dockerfile.tract', '-t', DOCKER_TRACT_IMAGE, '.']);
  }
  imageChecked = true;
}

function tryExec(cmd: string, args: string[]): string | null {
  try {
    return execFileSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return null;
  }
}

export function writeEnvironment(extra: Record<string, unknown> = {}): void {
  mkdirSync(RESULTS_DIR, { recursive: true });
  const pkg = (name: string): string | null => {
    try {
      return JSON.parse(readFileSync(join(ROOT, 'node_modules', name, 'package.json'), 'utf8')).version;
    } catch {
      return null;
    }
  };
  const models = Object.values(MODELS)
    .filter((m) => existsSync(join(MODELS_DIR, m.file)))
    .map((m) => {
      const bytes = readFileSync(join(MODELS_DIR, m.file));
      return { name: m.name, file: m.file, bytes: bytes.byteLength, sha256: createHash('sha256').update(bytes).digest('hex') };
    });
  const environment = {
    generated_at: new Date().toISOString(),
    host: {
      platform: process.platform,
      arch: process.arch,
      os_release: os.release(),
      os_version: os.version(),
      cpu_model: os.cpus()[0]?.model,
      cpu_count: os.cpus().length,
      total_memory: os.totalmem(),
    },
    node: process.version,
    packages: {
      'onnxruntime-node': pkg('onnxruntime-node'),
      'onnxruntime-web': pkg('onnxruntime-web'),
    },
    rust: {
      rustc: tryExec('rustc', ['--version']),
      wasmtime: tryExec(WASMTIME, ['--version']),
      tract: tryExec('sh', ['-c', `grep -A1 'name = "tract-onnx"' "${join(ROOT, 'rust', 'tract-infer', 'Cargo.lock')}" | tail -1`]),
      wasm_target: 'wasm32-wasip1, +simd128, precompiled with wasmtime compile',
    },
    docker: {
      image: DOCKER_RUN_IMAGE,
      model_storage: DOCKER_STORAGE,
      client_server: tryExec('docker', ['version', '--format', '{{.Client.Version}} / {{.Server.Version}}']),
      server_os: tryExec('docker', ['info', '--format', '{{.OperatingSystem}} / {{.KernelVersion}} / {{.Architecture}}']),
      container_node: tryExec('docker', ['run', '--rm', '--entrypoint', 'node', DOCKER_RUN_IMAGE, '--version']),
    },
    settings: {
      threads: 1,
      batch_size: 1,
      graph_optimization_level: 'all',
      cpuset: CPUSET ?? null,
      cpu_limit: CPU_LIMIT,
    },
    models,
    ...extra,
  };
  writeFileSync(join(RESULTS_DIR, 'environment.json'), `${JSON.stringify(environment, null, 2)}\n`);
}

/** True when the calling module is the script Node was started with. */
export function isMain(metaUrl: string): boolean {
  return process.argv[1] !== undefined && fileURLToPath(metaUrl) === process.argv[1];
}
