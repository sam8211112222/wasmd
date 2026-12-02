/**
 * Decision-model experiment 3 - break-even validation.
 *
 * For every profiled model whose predicted break-even point N* falls inside the
 * testable range, measure both deployments densely around N* to see whether (and
 * where) the performance inversion really happens. Writes results/break-even-dense.csv.
 * Models without a predicted crossover are reported and skipped: "no break-even"
 * is checked against the validation grid by the analysis script instead.
 *
 * Usage: node dist/experiments/break-even-validation.js [--models a,b] [--reps 10] [--max-n 3000] [--keep]
 */
import { existsSync, rmSync } from 'node:fs';
import { join } from 'node:path';

import { breakEven } from '../src/costmodel.js';
import { DEPLOYMENTS, DEPLOYMENT_GROUP, loadProfile } from '../src/profile.js';
import { RESULTS_DIR, runPlan } from '../src/runner.js';
import type { Task } from '../src/runner.js';
import { DEVELOPMENT_MODELS, VALIDATION_MODELS } from '../src/types.js';

function option(name: string, fallback: string): string {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1] : fallback;
}

const models = option('models', [...DEVELOPMENT_MODELS, ...VALIDATION_MODELS].join(',')).split(',');
const reps = Number(option('reps', '10'));
const maxN = Number(option('max-n', '3000'));

/** Inference counts from 0.5 x N* to 2 x N*, denser close to N*. */
export function denseGrid(nStar: number): number[] {
  const factors = [0.5, 0.65, 0.8, 0.9, 1, 1.1, 1.25, 1.5, 2];
  const around = [-2, -1, 1, 2].map((d) => Math.round(nStar) + d);
  const all = [...factors.map((f) => Math.round(nStar * f)), ...around].filter((n) => n >= 1);
  return [...new Set(all)].sort((a, b) => a - b);
}

if (!process.argv.includes('--keep')) {
  const path = join(RESULTS_DIR, 'break-even-dense.csv');
  if (existsSync(path)) rmSync(path);
}

const tasks: Task[] = [];
for (const model of models) {
  const profile = loadProfile(model);
  if (!profile) {
    console.log(`[break-even] ${model}: no profile - run model-validation first`);
    continue;
  }
  const point = breakEven(profile.params.wasm, profile.params.docker);
  if (point.kind === 'none') {
    console.log(`[break-even] ${model}: no predicted crossover (${point.cheaperFirst} cheaper for every N) - skipped`);
    continue;
  }
  if (point.nStar! * 2 > maxN) {
    console.log(`[break-even] ${model}: predicted N* = ${point.nStar!.toFixed(1)} is outside the testable range - skipped`);
    continue;
  }
  const grid = denseGrid(point.nStar!);
  console.log(`[break-even] ${model}: predicted N* = ${point.nStar!.toFixed(2)}, testing N = ${grid.join(', ')}`);
  for (let repetition = 1; repetition <= reps; repetition++) {
    for (const count of grid) {
      for (const deployment of DEPLOYMENTS) {
        tasks.push({
          experiment: 'break-even-dense', group: DEPLOYMENT_GROUP[deployment], model, state: 'cold',
          count, warmup: 0, idleMs: 0, repetition,
        });
      }
    }
  }
}
if (tasks.length === 0) process.exit(0);
const { failed } = await runPlan('break-even-dense', tasks);
process.exit(failed ? 1 : 0);
