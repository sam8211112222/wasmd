/**
 * Phase 2, experiment 1 - repeated session creation and release in one process.
 * Question: does memory keep accumulating (case A) or plateau and get reused (case B)?
 *
 * One row per cycle in results/session-churn.csv.
 *
 * Usage: node dist/experiments/session-churn.js [--models a,b] [--runtimes native,wasm]
 *        [--gc natural,manual] [--cycles 100] [--reps 5] [--keep]
 */
import { MODELS } from '../src/types.js';
import type { RuntimeKind } from '../src/types.js';
import { appendCsv, memoryFields, resetCsv, runLifecycle } from '../src/lifecycle-runner.js';
import type { GcMode } from '../src/lifecycle-runner.js';

const FILE = 'session-churn.csv';
const FIELDS = [
  'run_id', 'runtime', 'gc', 'model', 'model_size', 'repetition', 'cycle',
  'session_create_time', 'inference_time', 'release_time',
  ...memoryFields('loaded'), ...memoryFields('released'),
  'initial_rss', 'runtime_rss', 'import_time',
];

function option(name: string, fallback: string): string {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1] : fallback;
}

const models = option('models', Object.keys(MODELS).join(',')).split(',');
const runtimes = option('runtimes', 'native,wasm').split(',') as RuntimeKind[];
const gcModes = option('gc', 'natural,manual').split(',') as GcMode[];
const cycles = Number(option('cycles', '100'));
const reps = Number(option('reps', '5'));

resetCsv(FILE, process.argv.includes('--keep'));

let failed = 0;
const total = reps * models.length * runtimes.length * gcModes.length;
let done = 0;
for (let rep = 1; rep <= reps; rep++) {
  for (const model of models) {
    for (const runtime of runtimes) {
      for (const gc of gcModes) {
        const startedAt = Date.now();
        const result = await runLifecycle({ mode: 'churn', runtime, gc, models: [model], cycles });
        done++;
        const runId = `churn-${runtime}-${gc}-${model}-r${rep}`;
        if (!result.success) {
          failed++;
          console.log(`[session-churn ${done}/${total}] ${runId}: FAILED ${result.error}`);
          continue;
        }
        appendCsv(FILE, FIELDS, result.rows.map((row) => ({
          run_id: runId, runtime, gc, repetition: rep,
          initial_rss: result.initial_rss, runtime_rss: result.runtime_rss, import_time: result.import_time,
          ...row,
        })) as never);
        const first = result.rows[0] as Record<string, number>;
        const last = result.rows[result.rows.length - 1] as Record<string, number>;
        console.log(
          `[session-churn ${done}/${total}] ${runId}: released RSS ${(first.released_rss / 2 ** 20).toFixed(0)} -> ` +
          `${(last.released_rss / 2 ** 20).toFixed(0)} MB, ${((Date.now() - startedAt) / 1000).toFixed(0)}s`,
        );
      }
    }
  }
}
process.exit(failed ? 1 : 0);
