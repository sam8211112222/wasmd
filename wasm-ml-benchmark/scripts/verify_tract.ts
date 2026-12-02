/**
 * Output-consistency check for the Rust / tract deployments.
 *
 * 1. Runs every model over all 100 samples with the native binary on the host and stores
 *    the raw outputs as the reference (datasets/reference-tract/<model>.bin).
 * 2. Runs R1 (native process), R2 (Wasmtime, precompiled) and R3 (native binary in Docker)
 *    over the same samples; each run reports top-1 agreement and max absolute difference
 *    against that reference, plus top-1 accuracy against the labels.
 *
 * Usage: node dist/scripts/verify_tract.js [--models a,b]
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { MODELS, RUST_GROUPS } from '../src/types.js';
import { DATASETS_DIR, MODELS_DIR, RESULTS_DIR, RUST_NATIVE, ensureDockerImage, runOnce } from '../src/runner.js';

const SAMPLES = 100;
const MAX_ABS_DIFF_TOLERANCE = 1e-2;

const index = process.argv.indexOf('--models');
const models = (index >= 0 ? process.argv[index + 1].split(',') : Object.keys(MODELS))
  .filter((m) => existsSync(join(MODELS_DIR, MODELS[m].file)));

mkdirSync(join(DATASETS_DIR, 'reference-tract'), { recursive: true });
mkdirSync(RESULTS_DIR, { recursive: true });

for (const model of models) {
  const spec = MODELS[model];
  execFileSync(RUST_NATIVE, [
    '--model-name', spec.name, '--model-file', join(MODELS_DIR, spec.file),
    '--inputs', join(DATASETS_DIR, spec.dataset, 'inputs.bin'), '--shape', spec.shape.join(','),
    '--count', String(SAMPLES), '--dump-outputs', join(DATASETS_DIR, 'reference-tract', `${model}.bin`),
  ], { stdio: 'ignore' });
}
// Built after the references exist so that the image contains them.
ensureDockerImage(true);

const report: Record<string, unknown>[] = [];
let failed = false;
for (const model of models) {
  for (const group of RUST_GROUPS) {
    const outcome = await runOnce({
      experiment: 'consistency', group, model, state: 'cold', count: SAMPLES, warmup: 0, idleMs: 0, repetition: 1,
    });
    const r = outcome.result;
    const ok = !outcome.error && r !== null && r.top1_agreement === 1 &&
      (r.max_output_abs_diff ?? Infinity) <= MAX_ABS_DIFF_TOLERANCE;
    if (!ok) failed = true;
    report.push({
      model, group: group.id, deployment: group.deployment, runtime: group.runtime, samples: SAMPLES,
      top1_agreement: r?.top1_agreement ?? null, max_output_abs_diff: r?.max_output_abs_diff ?? null,
      top1_accuracy: r?.top1_accuracy ?? null, ok, error: outcome.error,
    });
    console.log(
      `${model} ${group.id}: agreement=${r?.top1_agreement} max_abs_diff=${r?.max_output_abs_diff} ` +
      `accuracy=${r?.top1_accuracy} ${ok ? 'OK' : 'MISMATCH'}${outcome.error ? ` (${outcome.error})` : ''}`,
    );
  }
}
writeFileSync(
  join(RESULTS_DIR, 'consistency-tract.json'),
  `${JSON.stringify({ tolerance: MAX_ABS_DIFF_TOLERANCE, reference: 'host native tract (R1)', results: report }, null, 2)}\n`,
);
process.exit(failed ? 1 : 0);
