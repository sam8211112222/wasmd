/**
 * Phase 2, experiment 2 - model switching and historical memory peak.
 * Question: does a process that once ran a large model stay expensive when it
 * later runs only a small one? Compare the last stage of sequence C with D.
 *
 *   A  mnist -> mobilenetv2 -> resnet50
 *   B  resnet50 -> mobilenetv2 -> mnist
 *   C  mnist -> resnet50 -> mnist
 *   D  mnist -> mnist -> mnist
 *
 * Every sequence runs in its own process; each stage releases its session before
 * the next model is loaded. One row per stage in results/model-switch.csv.
 *
 * Usage: node dist/experiments/model-switch.js [--sequences A,B,C,D] [--runtimes native,wasm]
 *        [--gc natural,manual] [--inferences 10] [--idle-ms 1000] [--reps 20] [--keep]
 */
import { shuffleWithinRepetition } from '../src/runner.js';
import type { RuntimeKind } from '../src/types.js';
import { appendCsv, memoryFields, resetCsv, runLifecycle } from '../src/lifecycle-runner.js';
import type { GcMode } from '../src/lifecycle-runner.js';

export const SEQUENCES: Record<string, string[]> = {
  A: ['mnist', 'mobilenetv2', 'resnet50'],
  B: ['resnet50', 'mobilenetv2', 'mnist'],
  C: ['mnist', 'resnet50', 'mnist'],
  D: ['mnist', 'mnist', 'mnist'],
};

const FILE = 'model-switch.csv';
const FIELDS = [
  'run_id', 'sequence', 'runtime', 'gc', 'repetition', 'stage', 'model', 'model_size', 'previous_models',
  'model_read_time', 'session_create_time', 'first_inference_time', 'mean_inference_time', 'release_time',
  'stage_peak_rss', 'process_peak_rss',
  ...memoryFields('loaded'), ...memoryFields('released'), ...memoryFields('idle'),
  'initial_rss', 'runtime_rss', 'idle_ms',
];

function option(name: string, fallback: string): string {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1] : fallback;
}

const sequences = option('sequences', 'A,B,C,D').split(',');
const runtimes = option('runtimes', 'native,wasm').split(',') as RuntimeKind[];
const gcModes = option('gc', 'natural,manual').split(',') as GcMode[];
const inferences = Number(option('inferences', '10'));
const idleMs = Number(option('idle-ms', '1000'));
const reps = Number(option('reps', '20'));

resetCsv(FILE, process.argv.includes('--keep'));

interface Job { sequence: string; runtime: RuntimeKind; gc: GcMode; repetition: number }
const planned: Job[] = [];
for (let repetition = 1; repetition <= reps; repetition++) {
  for (const sequence of sequences) {
    for (const runtime of runtimes) {
      for (const gc of gcModes) planned.push({ sequence, runtime, gc, repetition });
    }
  }
}
// Same seeded shuffle as phase 1 (it only needs the `repetition` field).
const jobs = shuffleWithinRepetition(planned as never) as unknown as Job[];

let failed = 0;
for (const [index, job] of jobs.entries()) {
  const models = SEQUENCES[job.sequence];
  const result = await runLifecycle({ mode: 'sequence', runtime: job.runtime, gc: job.gc, models, inferences, idleMs });
  const runId = `switch-${job.sequence}-${job.runtime}-${job.gc}-r${job.repetition}`;
  if (!result.success) {
    failed++;
    console.log(`[model-switch ${index + 1}/${jobs.length}] ${runId}: FAILED ${result.error}`);
    continue;
  }
  appendCsv(FILE, FIELDS, result.rows.map((row, stage) => ({
    run_id: runId, sequence: job.sequence, runtime: job.runtime, gc: job.gc, repetition: job.repetition,
    previous_models: models.slice(0, stage).join('>'),
    initial_rss: result.initial_rss, runtime_rss: result.runtime_rss, idle_ms: idleMs,
    ...row,
  })) as never);
  const idle = result.rows.map((row) => ((row.idle_rss as number) / 2 ** 20).toFixed(0)).join(' / ');
  console.log(`[model-switch ${index + 1}/${jobs.length}] ${runId}: idle RSS per stage ${idle} MB`);
}
process.exit(failed ? 1 : 0);
