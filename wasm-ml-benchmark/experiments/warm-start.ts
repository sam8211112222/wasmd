/**
 * Experiment 2 - warm start and steady-state inference performance.
 *
 *   warm  process + runtime kept, old session released; measures creating a new
 *         session, the first inference and the following ones
 *   hot   process + runtime + session kept, 10 warm-up inferences discarded;
 *         measures the next N inferences (mean / P50 / P95 / peak RSS)
 *
 * Every round starts from a brand-new process / container. The cold state is
 * covered by experiment 1 and experiment 3.
 *
 * Usage: node dist/experiments/warm-start.js [--models a,b] [--groups G1,G2] [--reps 10] [--counts 100]
 */
import { GROUPS, MODELS } from '../src/types.js';
import type { State } from '../src/types.js';
import { isMain, parseOptions, runPlan, writeEnvironment } from '../src/runner.js';
import type { ExperimentOptions, Task } from '../src/runner.js';

export const WARMUP = 10;

export const DEFAULTS: ExperimentOptions = {
  models: Object.keys(MODELS),
  groups: GROUPS,
  reps: 10,
  counts: [100],
};

export function plan(opts: ExperimentOptions): Task[] {
  const tasks: Task[] = [];
  const states: State[] = ['warm', 'hot'];
  for (let rep = 1; rep <= opts.reps; rep++) {
    for (const model of opts.models) {
      for (const count of opts.counts) {
        for (const state of states) {
          for (const group of opts.groups) {
            tasks.push({
              experiment: 'warm-start', group, model, state, count,
              warmup: state === 'hot' ? WARMUP : 0, idleMs: 0, repetition: rep,
            });
          }
        }
      }
    }
  }
  return tasks;
}

export function run(opts: Partial<ExperimentOptions> = {}) {
  return runPlan('warm-start', plan({ ...DEFAULTS, ...opts }));
}

if (isMain(import.meta.url)) {
  writeEnvironment();
  const { failed } = await runPlan('warm-start', plan(parseOptions(process.argv.slice(2), DEFAULTS)));
  process.exit(failed ? 1 : 0);
}
