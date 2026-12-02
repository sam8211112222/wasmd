/**
 * Lifecycle worker (phase 2): everything happens inside ONE process.
 *
 *   --mode churn     create session -> 1 inference -> release, repeated `--cycles`
 *                    times with the same model. Shows whether memory keeps
 *                    accumulating or plateaus and is reused.
 *   --mode sequence  run the models of `--models` one after another; each stage
 *                    reads the model, creates a session, runs `--inferences`
 *                    inferences, releases the session and idles for `--idle-ms`.
 *                    Shows whether memory cost depends on the models that ran before.
 *
 *   --gc natural     leave garbage collection to V8
 *   --gc manual      force a full GC after every release (needs node --expose-gc)
 *
 * Prints one `@@RESULT <json>` line.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { performance } from 'node:perf_hooks';
import { setImmediate as nextTick, setTimeout as sleep } from 'node:timers/promises';

import { peakRss } from './memory.js';
import { SampleReader } from './samples.js';
import { MODELS } from './types.js';
import type { ModelSpec, RuntimeAdapter, RuntimeKind } from './types.js';
import { installWasmMemoryProbe, wasmMemoryBytes } from './wasm-memory.js';

interface Args {
  mode: 'churn' | 'sequence';
  runtime: RuntimeKind;
  models: string[];
  cycles: number;
  inferences: number;
  idleMs: number;
  gc: 'natural' | 'manual';
  modelsDir: string;
  datasetsDir: string;
}

function parseArgs(argv: string[]): Args {
  const opts = new Map<string, string>();
  for (let i = 0; i < argv.length; i += 2) opts.set(argv[i].slice(2), argv[i + 1]);
  const models = (opts.get('models') ?? '').split(',').filter(Boolean);
  for (const m of models) if (!MODELS[m]) throw new Error(`unknown model: ${m}`);
  if (models.length === 0) throw new Error('--models is required');
  return {
    mode: opts.get('mode') === 'sequence' ? 'sequence' : 'churn',
    runtime: opts.get('runtime') === 'wasm' ? 'wasm' : 'native',
    models,
    cycles: Number(opts.get('cycles') ?? 100),
    inferences: Number(opts.get('inferences') ?? 10),
    idleMs: Number(opts.get('idle-ms') ?? 1000),
    gc: opts.get('gc') === 'manual' ? 'manual' : 'natural',
    modelsDir: opts.get('models-dir') ?? 'models',
    datasetsDir: opts.get('datasets-dir') ?? 'datasets',
  };
}

function snapshot(prefix: string): Record<string, number | null> {
  const m = process.memoryUsage();
  return {
    [`${prefix}_rss`]: m.rss,
    [`${prefix}_heap_used`]: m.heapUsed,
    [`${prefix}_external`]: m.external,
    [`${prefix}_array_buffers`]: m.arrayBuffers,
    [`${prefix}_wasm_memory`]: wasmMemoryBytes(),
  };
}

async function collect(mode: Args['gc']): Promise<void> {
  if (mode !== 'manual') return;
  const gc = (globalThis as { gc?: () => void }).gc;
  if (!gc) throw new Error('--gc manual needs node --expose-gc');
  gc();
  await nextTick(); // let finalizers run
  gc();
}

class Inputs {
  private readonly readers = new Map<string, SampleReader>();
  constructor(private readonly datasetsDir: string) {}

  read(spec: ModelSpec, index: number): Float32Array {
    let reader = this.readers.get(spec.dataset);
    if (!reader) {
      const elements = spec.shape.reduce((a, b) => a * b, 1);
      reader = new SampleReader(join(this.datasetsDir, spec.dataset, 'inputs.bin'), elements);
      this.readers.set(spec.dataset, reader);
    }
    return reader.read(index);
  }
}

async function churn(args: Args, runtime: RuntimeAdapter, inputs: Inputs) {
  const spec = MODELS[args.models[0]];
  const modelBytes = readFileSync(join(args.modelsDir, spec.file));
  const rows: Record<string, unknown>[] = [];
  for (let cycle = 1; cycle <= args.cycles; cycle++) {
    let t = performance.now();
    let session: Awaited<ReturnType<RuntimeAdapter['createSession']>> | null = await runtime.createSession(modelBytes);
    const sessionCreate = performance.now() - t;

    const tensor = runtime.createTensor(inputs.read(spec, cycle - 1), spec.shape);
    t = performance.now();
    await session.run({ [session.inputNames[0]]: tensor });
    const inference = performance.now() - t;
    const loaded = snapshot('loaded');

    t = performance.now();
    await session.release();
    const release = performance.now() - t;
    session = null;
    await collect(args.gc);

    rows.push({
      cycle,
      model: spec.name,
      model_size: modelBytes.byteLength,
      session_create_time: sessionCreate,
      inference_time: inference,
      release_time: release,
      ...loaded,
      ...snapshot('released'),
    });
  }
  return rows;
}

async function sequence(args: Args, runtime: RuntimeAdapter, inputs: Inputs) {
  const rows: Record<string, unknown>[] = [];
  for (const [index, name] of args.models.entries()) {
    const spec = MODELS[name];
    let t = performance.now();
    let modelBytes: Buffer | null = readFileSync(join(args.modelsDir, spec.file));
    const modelRead = performance.now() - t;
    const modelSize = modelBytes.byteLength;

    t = performance.now();
    let session: Awaited<ReturnType<RuntimeAdapter['createSession']>> | null = await runtime.createSession(modelBytes);
    const sessionCreate = performance.now() - t;
    let stagePeak = process.memoryUsage.rss();

    const latencies: number[] = [];
    for (let i = 0; i < args.inferences; i++) {
      const tensor = runtime.createTensor(inputs.read(spec, i), spec.shape);
      t = performance.now();
      await session.run({ [session.inputNames[0]]: tensor });
      latencies.push(performance.now() - t);
      stagePeak = Math.max(stagePeak, process.memoryUsage.rss());
    }
    const loaded = snapshot('loaded');

    t = performance.now();
    await session.release();
    const release = performance.now() - t;
    session = null;
    modelBytes = null;
    await collect(args.gc);
    const released = snapshot('released');

    await sleep(args.idleMs);
    const idle = snapshot('idle');

    rows.push({
      stage: index + 1,
      model: spec.name,
      model_size: modelSize,
      model_read_time: modelRead,
      session_create_time: sessionCreate,
      first_inference_time: latencies[0],
      mean_inference_time: latencies.reduce((a, b) => a + b, 0) / latencies.length,
      release_time: release,
      stage_peak_rss: stagePeak,
      process_peak_rss: peakRss().bytes,
      ...loaded,
      ...released,
      ...idle,
    });
  }
  return rows;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const start = snapshot('initial');

  let t = performance.now();
  let runtime: RuntimeAdapter;
  if (args.runtime === 'wasm') {
    installWasmMemoryProbe();
    runtime = await (await import('./wasm.js')).loadRuntime();
  } else {
    runtime = await (await import('./native.js')).loadRuntime();
  }
  const importTime = performance.now() - t;
  const baseline = snapshot('runtime');

  const inputs = new Inputs(args.datasetsDir);
  const rows = args.mode === 'churn' ? await churn(args, runtime, inputs) : await sequence(args, runtime, inputs);
  return {
    success: true,
    mode: args.mode,
    runtime: args.runtime,
    gc: args.gc,
    node_version: process.version,
    import_time: importTime,
    ...start,
    ...baseline,
    rows,
  };
}

main()
  .then((result) => {
    process.stdout.write(`@@RESULT ${JSON.stringify(result)}\n`);
  })
  .catch((error: unknown) => {
    const message = error instanceof Error ? (error.stack ?? error.message) : String(error);
    process.stdout.write(`@@RESULT ${JSON.stringify({ success: false, error: message })}\n`, () => process.exit(1));
  });
