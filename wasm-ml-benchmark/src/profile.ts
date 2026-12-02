/**
 * Lightweight profiling: a handful of short cold runs per deployment, reduced to the
 * cost-model parameters S, F and I. This is the "small number of measurements" the
 * decision method is allowed to spend on a model.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { performance } from 'node:perf_hooks';

import { estimateParams } from './costmodel.js';
import type { CostParams, Deployment, ProfileSample } from './costmodel.js';
import { RESULTS_DIR, ensureDockerImage, runOnce, steadyInferenceTime } from './runner.js';
import { RUST_GROUPS } from './types.js';
import type { Group } from './types.js';

/** The two deployments the decision is made between. */
export const DEPLOYMENT_GROUP: Record<Deployment, Group> = {
  wasm: RUST_GROUPS.find((g) => g.id === 'R2')!,   // host process: Wasmtime running the precompiled module
  docker: RUST_GROUPS.find((g) => g.id === 'R3')!, // fresh container running the native binary
};
export const DEPLOYMENTS: Deployment[] = ['wasm', 'docker'];

export const DEFAULT_PROFILE_RUNS = 5;
export const DEFAULT_PROFILE_INFERENCES = 10;

export interface Profile {
  model: string;
  created_at: string;
  profile_runs: number;
  profile_inferences: number;
  /** Wall-clock time spent profiling (both deployments), ms. */
  profiling_time_ms: number;
  samples: Record<Deployment, ProfileSample[]>;
  params: Record<Deployment, CostParams>;
}

export const PROFILES_DIR = join(RESULTS_DIR, 'profiles');
const profilePath = (model: string) => join(PROFILES_DIR, `${model}.json`);

export function loadProfile(model: string): Profile | null {
  return existsSync(profilePath(model)) ? (JSON.parse(readFileSync(profilePath(model), 'utf8')) as Profile) : null;
}

export async function profileModel(
  model: string,
  runs = DEFAULT_PROFILE_RUNS,
  inferences = DEFAULT_PROFILE_INFERENCES,
): Promise<Profile> {
  if (inferences < 2) throw new Error('profiling needs at least 2 inferences per run to separate F from I');
  ensureDockerImage();
  const samples: Record<Deployment, ProfileSample[]> = { wasm: [], docker: [] };

  // One discarded run per deployment (page cache, image layers), not counted as profiling data
  // but counted in the profiling time, since a user of the method pays for it too.
  const startedAt = performance.now();
  for (const deployment of DEPLOYMENTS) {
    await runOnce({
      experiment: 'profile', group: DEPLOYMENT_GROUP[deployment], model, state: 'cold',
      count: 1, warmup: 0, idleMs: 0, repetition: 0,
    });
  }
  for (let run = 1; run <= runs; run++) {
    for (const deployment of DEPLOYMENTS) {
      const outcome = await runOnce({
        experiment: 'profile', group: DEPLOYMENT_GROUP[deployment], model, state: 'cold',
        count: inferences, warmup: 0, idleMs: 0, repetition: run,
      });
      const r = outcome.result;
      if (outcome.error || !r) throw new Error(`profiling ${model} on ${deployment} failed: ${outcome.error}`);
      samples[deployment].push({
        S: outcome.startupTime + r.import_time + r.model_read_time + r.session_create_time,
        F: r.first_inference_time,
        I: steadyInferenceTime(r)!,
      });
    }
  }
  const profile: Profile = {
    model,
    created_at: new Date().toISOString(),
    profile_runs: runs,
    profile_inferences: inferences,
    profiling_time_ms: performance.now() - startedAt,
    samples,
    params: { wasm: estimateParams(samples.wasm), docker: estimateParams(samples.docker) },
  };
  mkdirSync(PROFILES_DIR, { recursive: true });
  writeFileSync(profilePath(model), `${JSON.stringify(profile, null, 2)}\n`);
  return profile;
}
