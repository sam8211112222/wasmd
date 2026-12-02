/**
 * Runs the experiments of one profile and writes results/*.csv + environment.json.
 *
 *   first-round  break-even only: MNIST + MobileNetV2, n = 1/10/100, 10 reps, cold (240 runs)
 *   poc          first-round + cold-start, warm/hot and memory-idle on the same two models
 *   full         the complete design on all three models (long)
 *
 * Usage: node dist/scripts/run_all.js [--profile first-round|poc|full] [--keep]
 *   --keep  append to existing CSV files instead of starting from empty ones
 */
import { existsSync, rmSync } from 'node:fs';
import { join } from 'node:path';

import { RESULTS_DIR, ensureDockerImage, writeEnvironment } from '../src/runner.js';
import * as breakEven from '../experiments/break-even.js';
import * as coldStart from '../experiments/cold-start.js';
import * as memoryUsage from '../experiments/memory-usage.js';
import * as warmStart from '../experiments/warm-start.js';

const argv = process.argv.slice(2);
const profileIndex = argv.indexOf('--profile');
const profile = profileIndex >= 0 ? argv[profileIndex + 1] : 'first-round';
const keep = argv.includes('--keep');

const SMALL = ['mnist', 'mobilenetv2'];
const ALL = ['mnist', 'mobilenetv2', 'resnet50'];

type Step = () => Promise<{ ok: number; failed: number }>;
const profiles: Record<string, Step[]> = {
  'first-round': [
    () => breakEven.run({ models: SMALL, counts: [1, 10, 100], reps: 10 }),
  ],
  poc: [
    () => breakEven.run({ models: SMALL, counts: [1, 10, 100], reps: 10 }),
    () => coldStart.run({ models: SMALL, reps: 10 }),
    () => warmStart.run({ models: SMALL, reps: 10 }),
    () => memoryUsage.run({ models: SMALL, reps: 3 }),
  ],
  full: [
    () => coldStart.run({ models: ALL, reps: 30 }),
    () => warmStart.run({ models: ALL, reps: 10 }),
    () => breakEven.run({ models: ALL, counts: [1, 5, 10, 50, 100, 500, 1000], reps: 10 }),
    () => memoryUsage.run({ models: ALL, reps: 3 }),
  ],
};

const steps = profiles[profile];
if (!steps) {
  console.error(`unknown profile "${profile}" (expected ${Object.keys(profiles).join(' | ')})`);
  process.exit(2);
}

if (!keep) {
  for (const file of ['cold-start.csv', 'warm-start.csv', 'break-even.csv', 'memory-usage-idle.csv', 'memory-usage.csv', 'inference-latency.csv']) {
    const path = join(RESULTS_DIR, file);
    if (existsSync(path)) rmSync(path);
  }
}

ensureDockerImage();
writeEnvironment({ profile });

let failed = 0;
for (const step of steps) failed += (await step()).failed;
process.exit(failed ? 1 : 0);
