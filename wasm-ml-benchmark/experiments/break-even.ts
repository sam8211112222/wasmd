/**
 * Experiment 3 - break-even point (core experiment).
 * Every run starts cold, creates one session and performs N sequential inferences.
 * total_time = T1 + T2 + T3 + T4 + sum(inference) is fitted to T(n) = S + n*I by
 * scripts/analyze.py.
 *
 * Usage: node dist/experiments/break-even.js [--models a,b] [--groups G1,G2] [--reps 10] [--counts 1,5,10,50,100]
 */
import { GROUPS, MODELS } from '../src/types.js';
import { isMain, parseOptions, runPlan, writeEnvironment } from '../src/runner.js';
import type { ExperimentOptions, Task } from '../src/runner.js';

export const DEFAULTS: ExperimentOptions = {
  models: Object.keys(MODELS),
  groups: GROUPS,
  reps: 10,
  // 500 and 1000 are opt-in: pass --counts 1,5,10,50,100,500,1000
  counts: [1, 5, 10, 50, 100],
};

export function plan(opts: ExperimentOptions): Task[] {
  const tasks: Task[] = [];
  for (let rep = 1; rep <= opts.reps; rep++) {
    for (const model of opts.models) {
      for (const count of opts.counts) {
        for (const group of opts.groups) {
          tasks.push({ experiment: 'break-even', group, model, state: 'cold', count, warmup: 0, idleMs: 0, repetition: rep });
        }
      }
    }
  }
  return tasks;
}

export function run(opts: Partial<ExperimentOptions> = {}) {
  return runPlan('break-even', plan({ ...DEFAULTS, ...opts }));
}

if (isMain(import.meta.url)) {
  writeEnvironment();
  const { failed } = await runPlan('break-even', plan(parseOptions(process.argv.slice(2), DEFAULTS)));
  process.exit(failed ? 1 : 0);
}
