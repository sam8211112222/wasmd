/**
 * Decision-model experiments 1, 2 and 4.
 *
 *   1. Profile every model with a few short cold runs -> S, F, I (results/profiles/).
 *   2. Measure the real total time on a grid of inference counts with independent
 *      cold runs (results/validation.csv). scripts/analyze_decision.py compares the
 *      predictions against these (MAE / MAPE) and scores the decision methods.
 *
 * Deployments compared: precompiled WASM on Wasmtime (R2) vs the native binary in Docker (R3).
 *
 * Usage: node dist/experiments/model-validation.js [--models a,b] [--counts 1,2,5,10,20,50,100]
 *        [--reps 10] [--profile-runs 5] [--profile-inferences 10] [--keep]
 */
import { existsSync, rmSync } from 'node:fs';
import { join } from 'node:path';

import { DEFAULT_PROFILE_INFERENCES, DEFAULT_PROFILE_RUNS, DEPLOYMENTS, DEPLOYMENT_GROUP, profileModel } from '../src/profile.js';
import { RESULTS_DIR, runPlan, writeEnvironment } from '../src/runner.js';
import type { Task } from '../src/runner.js';
import { DEVELOPMENT_MODELS, VALIDATION_MODELS } from '../src/types.js';

function option(name: string, fallback: string): string {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1] : fallback;
}

const models = option('models', [...DEVELOPMENT_MODELS, ...VALIDATION_MODELS].join(',')).split(',');
const counts = option('counts', '1,2,5,10,20,50,100').split(',').map(Number);
const reps = Number(option('reps', '10'));
const profileRuns = Number(option('profile-runs', String(DEFAULT_PROFILE_RUNS)));
const profileInferences = Number(option('profile-inferences', String(DEFAULT_PROFILE_INFERENCES)));

if (!process.argv.includes('--keep')) {
  const path = join(RESULTS_DIR, 'validation.csv');
  if (existsSync(path)) rmSync(path);
}
writeEnvironment({ experiment: 'model-validation', deployments: { wasm: 'R2 Wasmtime AOT (host process)', docker: 'R3 Docker, native binary' } });

for (const model of models) {
  const profile = await profileModel(model, profileRuns, profileInferences);
  const { wasm, docker } = profile.params;
  console.log(
    `[profile] ${model}: wasm S=${wasm.S.toFixed(1)} F=${wasm.F.toFixed(2)} I=${wasm.I.toFixed(3)} | ` +
    `docker S=${docker.S.toFixed(1)} F=${docker.F.toFixed(2)} I=${docker.I.toFixed(3)} ` +
    `(${(profile.profiling_time_ms / 1000).toFixed(1)} s)`,
  );
}

const tasks: Task[] = [];
for (let repetition = 1; repetition <= reps; repetition++) {
  for (const model of models) {
    for (const count of counts) {
      for (const deployment of DEPLOYMENTS) {
        tasks.push({
          experiment: 'validation', group: DEPLOYMENT_GROUP[deployment], model, state: 'cold',
          count, warmup: 0, idleMs: 0, repetition,
        });
      }
    }
  }
}
const { failed } = await runPlan('validation', tasks);
process.exit(failed ? 1 : 0);
