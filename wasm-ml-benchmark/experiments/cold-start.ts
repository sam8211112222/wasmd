/**
 * Experiment 1 - cold start and model initialisation cost.
 * Every run is a fresh process / container that performs exactly one inference.
 * Phases T1..T5 are reported per run in results/cold-start.csv.
 *
 * Usage: node dist/experiments/cold-start.js [--models a,b] [--groups G1,G2] [--reps 30]
 */
import { GROUPS, MODELS } from '../src/types.js';
import { isMain, parseOptions, runPlan, writeEnvironment } from '../src/runner.js';
import type { ExperimentOptions, Task } from '../src/runner.js';

export const DEFAULTS: ExperimentOptions = {
  models: Object.keys(MODELS),
  groups: GROUPS,
  reps: 30,
  counts: [1],
};

export function plan(opts: ExperimentOptions): Task[] {
  const tasks: Task[] = [];
  // Groups are interleaved inside every repetition so slow drift affects all groups equally.
  for (let rep = 1; rep <= opts.reps; rep++) {
    for (const model of opts.models) {
      for (const group of opts.groups) {
        tasks.push({ experiment: 'cold-start', group, model, state: 'cold', count: 1, warmup: 0, idleMs: 0, repetition: rep });
      }
    }
  }
  return tasks;
}

export function run(opts: Partial<ExperimentOptions> = {}) {
  return runPlan('cold-start', plan({ ...DEFAULTS, ...opts }));
}

if (isMain(import.meta.url)) {
  writeEnvironment();
  const { failed } = await runPlan('cold-start', plan(parseOptions(process.argv.slice(2), DEFAULTS)));
  process.exit(failed ? 1 : 0);
}
