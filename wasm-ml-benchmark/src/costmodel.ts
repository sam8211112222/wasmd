/**
 * Performance cost model and deployment decision.
 *
 *   T_r(N) = S_r + F_r + (N - 1) * I_r
 *
 *   S  environment + model initialisation (T1 startup + T2 import + T3 model read + T4 session)
 *   F  first inference
 *   I  steady-state inference
 *   r  deployment: w = WASM, d = Docker (native runtime in a container)
 *
 *   N* = 1 + (S_d + F_d - S_w - F_w) / (I_w - I_d)       break-even point
 *   r* = argmin_r T_r(N)                                  decision
 */

export interface CostParams {
  S: number;
  F: number;
  I: number;
}

/** One cold profiling run reduced to the three model terms (ms). */
export type ProfileSample = CostParams;

export type Deployment = 'wasm' | 'docker';

export interface BreakEven {
  /** crossover: the cheaper deployment changes at N*; none: one deployment wins for every N >= 1. */
  kind: 'crossover' | 'none';
  nStar: number | null;
  /** Deployment that is cheaper for small N (below N*), or for every N when kind = none. */
  cheaperFirst: Deployment;
  /** Deployment that is cheaper above N* (null when kind = none). */
  cheaperLater: Deployment | null;
}

export function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/** Parameters = per-term medians over the profiling runs. */
export function estimateParams(samples: ProfileSample[]): CostParams {
  if (samples.length === 0) throw new Error('no profiling samples');
  return {
    S: median(samples.map((s) => s.S)),
    F: median(samples.map((s) => s.F)),
    I: median(samples.map((s) => s.I)),
  };
}

export function predict(p: CostParams, n: number): number {
  return p.S + p.F + (n - 1) * p.I;
}

export function breakEven(wasm: CostParams, docker: CostParams): BreakEven {
  const first: Deployment = predict(wasm, 1) <= predict(docker, 1) ? 'wasm' : 'docker';
  const slopeGap = wasm.I - docker.I;
  const offsetGap = docker.S + docker.F - wasm.S - wasm.F;
  const nStar = slopeGap === 0 ? NaN : 1 + offsetGap / slopeGap;
  if (!Number.isFinite(nStar) || nStar <= 1) {
    // Lines never cross for N >= 1: whoever is cheaper at N = 1 with the smaller slope wins,
    // otherwise the one with the smaller slope has already overtaken before N = 1.
    const winner: Deployment = Number.isFinite(nStar) ? (slopeGap < 0 ? 'wasm' : 'docker') : first;
    return { kind: 'none', nStar: null, cheaperFirst: winner, cheaperLater: null };
  }
  return { kind: 'crossover', nStar, cheaperFirst: first, cheaperLater: first === 'wasm' ? 'docker' : 'wasm' };
}

export function decide(wasm: CostParams, docker: CostParams, n: number): Deployment {
  return predict(wasm, n) <= predict(docker, n) ? 'wasm' : 'docker';
}

// ---------------------------------------------------------------------------
// Uncertainty from the profiling runs (bootstrap over runs)
// ---------------------------------------------------------------------------

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let z = state;
    z = Math.imul(z ^ (z >>> 15), z | 1);
    z ^= z + Math.imul(z ^ (z >>> 7), z | 61);
    return ((z ^ (z >>> 14)) >>> 0) / 4294967296;
  };
}

function quantile(sorted: number[], q: number): number {
  const rank = q * (sorted.length - 1);
  const lo = Math.floor(rank);
  const hi = Math.ceil(rank);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (rank - lo);
}

export interface Uncertainty {
  /** 95% interval of T_wasm(N) - T_docker(N) in ms; an interval containing 0 means "no clear winner". */
  differenceCi: [number, number];
  significant: boolean;
  /** 95% interval of N* over the resamples that have a crossover (null when fewer than half do). */
  nStarCi: [number, number] | null;
  /** Share of resamples in which a crossover exists. */
  crossoverShare: number;
}

export function uncertainty(
  wasm: ProfileSample[], docker: ProfileSample[], n: number, rounds = 2000, seed = 42,
): Uncertainty {
  const random = mulberry32(seed);
  const resample = (samples: ProfileSample[]) => samples.map(() => samples[Math.floor(random() * samples.length)]);
  const differences: number[] = [];
  const stars: number[] = [];
  for (let i = 0; i < rounds; i++) {
    const w = estimateParams(resample(wasm));
    const d = estimateParams(resample(docker));
    differences.push(predict(w, n) - predict(d, n));
    const point = breakEven(w, d);
    if (point.nStar !== null) stars.push(point.nStar);
  }
  differences.sort((a, b) => a - b);
  stars.sort((a, b) => a - b);
  const differenceCi: [number, number] = [quantile(differences, 0.025), quantile(differences, 0.975)];
  return {
    differenceCi,
    significant: differenceCi[0] > 0 || differenceCi[1] < 0,
    nStarCi: stars.length >= rounds / 2 ? [quantile(stars, 0.025), quantile(stars, 0.975)] : null,
    crossoverShare: stars.length / rounds,
  };
}
