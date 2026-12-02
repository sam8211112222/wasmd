/**
 * Experiment 4 - memory lifecycle.
 * Memory metrics are recorded for every run of experiments 1-3 already
 * (results/memory-usage.csv). This experiment adds the slow part: a cold task of
 * N inferences followed by a 30 s idle period after the session was released, so
 * that Idle RSS can be compared with Released RSS.
 *
 * Usage: node dist/experiments/memory-usage.js [--models a,b] [--groups G1,G2] [--reps 3] [--counts 100]
 */
import { GROUPS, MODELS } from '../src/types.js';
import { isMain, parseOptions, runPlan, writeEnvironment } from '../src/runner.js';
import type { ExperimentOptions, Task } from '../src/runner.js';

export const IDLE_MS = Number(process.env.BENCH_IDLE_MS ?? 30_000);

export const DEFAULTS: ExperimentOptions = {
  models: Object.keys(MODELS),
  groups: GROUPS,
  reps: 3,
  counts: [100],
};

export function plan(opts: ExperimentOptions): Task[] {
  const tasks: Task[] = [];
  for (let rep = 1; rep <= opts.reps; rep++) {
    for (const model of opts.models) {
      for (const count of opts.counts) {
        for (const group of opts.groups) {
          tasks.push({ experiment: 'memory-usage-idle', group, model, state: 'cold', count, warmup: 0, idleMs: IDLE_MS, repetition: rep });
        }
      }
    }
  }
  return tasks;
}

export function run(opts: Partial<ExperimentOptions> = {}) {
  return runPlan('memory-usage-idle', plan({ ...DEFAULTS, ...opts }));
}

if (isMain(import.meta.url)) {
  writeEnvironment();
  const { failed } = await runPlan('memory-usage-idle', plan(parseOptions(process.argv.slice(2), DEFAULTS)));
  process.exit(failed ? 1 : 0);
}
