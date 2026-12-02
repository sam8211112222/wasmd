/**
 * Output-consistency check between runtimes.
 *
 * 1. Runs every model over all 100 samples with the native runtime on the host and
 *    stores the raw outputs as the reference (datasets/reference/<model>.bin).
 * 2. Runs the other groups over the same samples; each worker compares its outputs
 *    against the reference (top-1 agreement, max absolute difference) and against
 *    the ground-truth labels (top-1 accuracy).
 *
 * The reference is also used by every benchmark run to fill the `top1_agreement`
 * and `max_output_abs_diff` CSV columns.
 *
 * Usage: node dist/scripts/verify_consistency.js [--models a,b] [--groups G1,G2,G3,G4]
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { GROUPS, MODELS } from '../src/types.js';
import type { WorkerResult } from '../src/types.js';
import {
  DATASETS_DIR, MODELS_DIR, RESULTS_DIR, WORKER, ensureDockerImage, parseOptions, runOnce,
} from '../src/runner.js';

const SAMPLES = 100;
/** Float32 outputs of two correct implementations should agree far below this. */
const MAX_ABS_DIFF_TOLERANCE = 1e-2;

const opts = parseOptions(process.argv.slice(2), {
  models: Object.keys(MODELS).filter((m) => existsSync(join(MODELS_DIR, MODELS[m].file))),
  groups: GROUPS,
  reps: 1,
  counts: [SAMPLES],
});

mkdirSync(join(DATASETS_DIR, 'reference'), { recursive: true });
mkdirSync(RESULTS_DIR, { recursive: true });

const report: Record<string, unknown>[] = [];
let failed = false;
const references = new Map<string, WorkerResult>();

for (const model of opts.models) {
  const referencePath = join(DATASETS_DIR, 'reference', `${model}.bin`);
  const stdout = execFileSync(process.execPath, [
    WORKER, '--runtime', 'native', '--model', model, '--state', 'cold', '--count', String(SAMPLES),
    '--models-dir', MODELS_DIR, '--datasets-dir', DATASETS_DIR, '--dump-outputs', referencePath,
  ], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  const line = stdout.split('\n').find((l) => l.startsWith('@@RESULT '));
  const reference = JSON.parse(line!.slice('@@RESULT '.length)) as WorkerResult;
  if (!reference.success) throw new Error(`reference run failed for ${model}: ${reference.error}`);
  references.set(model, reference);
  console.log(`${model}: reference written (host native), top-1 accuracy ${reference.top1_accuracy}`);
}

// Built after the references exist so that the bundled image contains them.
if (opts.groups.some((g) => g.deployment === 'docker')) ensureDockerImage(true);

for (const model of opts.models) {
  const reference = references.get(model)!;
  for (const group of opts.groups) {
    const outcome = await runOnce({
      experiment: 'consistency', group, model, state: 'cold', count: SAMPLES, warmup: 0, idleMs: 0, repetition: 1,
    });
    const r = outcome.result;
    const ok = !outcome.error && r !== null && r.top1_agreement === 1 &&
      (r.max_output_abs_diff ?? Infinity) <= MAX_ABS_DIFF_TOLERANCE;
    if (!ok) failed = true;
    report.push({
      model,
      group: group.id,
      deployment: group.deployment,
      runtime: group.runtime,
      samples: SAMPLES,
      top1_agreement: r?.top1_agreement ?? null,
      max_output_abs_diff: r?.max_output_abs_diff ?? null,
      top1_accuracy: r?.top1_accuracy ?? null,
      reference_top1_accuracy: reference.top1_accuracy,
      ok,
      error: outcome.error,
    });
    console.log(
      `${model} ${group.id}: agreement=${r?.top1_agreement} max_abs_diff=${r?.max_output_abs_diff} ` +
      `accuracy=${r?.top1_accuracy} ${ok ? 'OK' : 'MISMATCH'}${outcome.error ? ` (${outcome.error})` : ''}`,
    );
  }
}

writeFileSync(
  join(RESULTS_DIR, 'consistency.json'),
  `${JSON.stringify({ tolerance: MAX_ABS_DIFF_TOLERANCE, reference: 'host native (G1)', results: report }, null, 2)}\n`,
);
process.exit(failed ? 1 : 0);
