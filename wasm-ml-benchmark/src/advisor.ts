/**
 * Deployment advisor: profile a model with a few short runs, predict the total
 * execution time of N inferences on WASM and on Docker, and recommend one.
 *
 * Usage:
 *   node dist/src/advisor.js --model mobilenetv2 --inferences 20
 *     [--profile-runs 5] [--profile-inferences 10] [--reprofile] [--max-validated 100] [--json]
 *
 * --model accepts a registered model name or a path such as models/mobilenetv2.onnx.
 * A stored profile (results/profiles/<model>.json) is reused unless --reprofile is given.
 */
import { basename } from 'node:path';

import { breakEven, decide, predict, uncertainty } from './costmodel.js';
import { DEFAULT_PROFILE_INFERENCES, DEFAULT_PROFILE_RUNS, loadProfile, profileModel } from './profile.js';
import { MODELS } from './types.js';

const LABEL = { wasm: 'WebAssembly', docker: 'Docker' } as const; // Wasmtime AOT vs native binary in Docker

function option(name: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

const ms = (value: number) => `${value.toLocaleString('en-US', { maximumFractionDigits: value < 100 ? 1 : 0 })} ms`;

const modelArg = option('model');
const inferences = Number(option('inferences') ?? NaN);
if (!modelArg || !Number.isInteger(inferences) || inferences < 1) {
  console.error('usage: node dist/src/advisor.js --model <name|path.onnx> --inferences <N>');
  process.exit(2);
}
const model = basename(modelArg).replace(/\.onnx$/, '');
if (!MODELS[model]) {
  console.error(`unknown model "${model}" (registered: ${Object.keys(MODELS).join(', ')})`);
  process.exit(2);
}
const maxValidated = Number(option('max-validated') ?? 100);

let profile = process.argv.includes('--reprofile') ? null : loadProfile(model);
const reused = profile !== null;
if (!profile) {
  profile = await profileModel(
    model,
    Number(option('profile-runs') ?? DEFAULT_PROFILE_RUNS),
    Number(option('profile-inferences') ?? DEFAULT_PROFILE_INFERENCES),
  );
}

const { wasm, docker } = profile.params;
const predicted = { wasm: predict(wasm, inferences), docker: predict(docker, inferences) };
const recommended = decide(wasm, docker, inferences);
const other = recommended === 'wasm' ? 'docker' : 'wasm';
const saving = 1 - predicted[recommended] / predicted[other];
const point = breakEven(wasm, docker);
const spread = uncertainty(profile.samples.wasm, profile.samples.docker, inferences);

const notes: string[] = [];
if (!spread.significant) {
  notes.push('The predicted difference is within profiling noise: either deployment is a reasonable choice.');
}
if (point.kind === 'crossover' && point.nStar! > maxValidated) {
  notes.push(`The break-even point lies beyond the validated range (N <= ${maxValidated}); treat it as an extrapolation.`);
}
if (inferences > maxValidated) {
  notes.push(`N = ${inferences} is beyond the validated range (N <= ${maxValidated}).`);
}

if (process.argv.includes('--json')) {
  console.log(JSON.stringify({
    model, inferences, params: profile.params, predicted, recommended, predicted_saving: saving,
    break_even: point, uncertainty: spread, profile_reused: reused,
    profiling_time_ms: profile.profiling_time_ms, notes,
  }, null, 2));
} else {
  const breakEvenText = point.kind === 'crossover'
    ? `N* = ${point.nStar!.toFixed(1)}` +
      (spread.nStarCi ? ` (95% interval ${spread.nStarCi[0].toFixed(1)} - ${spread.nStarCi[1].toFixed(1)})` : '') +
      `: ${LABEL[point.cheaperFirst]} below, ${LABEL[point.cheaperLater!]} above`
    : `none: ${LABEL[point.cheaperFirst]} is cheaper for every N`;
  const row = (name: string, p: typeof wasm) =>
    `  ${name.padEnd(12)} S = ${ms(p.S).padStart(9)}   F = ${ms(p.F).padStart(9)}   I = ${ms(p.I).padStart(9)}`;
  console.log([
    'Deployment Advisor',
    '',
    `Model            ${model}`,
    `Inference count  ${inferences}`,
    `Profile          ${profile.profile_runs} runs x ${profile.profile_inferences} inferences per deployment, ` +
      `${(profile.profiling_time_ms / 1000).toFixed(1)} s${reused ? ' (stored profile reused)' : ''}`,
    '',
    'Cost model  T(N) = S + F + (N - 1) * I',
    row('WebAssembly', wasm),
    row('Docker', docker),
    '',
    'Predicted total execution time',
    `  WebAssembly  ${ms(predicted.wasm).padStart(10)}`,
    `  Docker       ${ms(predicted.docker).padStart(10)}`,
    '',
    `Break-even point       ${breakEvenText}`,
    `Predicted time saving  ${(saving * 100).toFixed(1)}%`,
    `Recommended deployment ${LABEL[recommended]}`,
    ...(notes.length ? ['', ...notes.map((n) => `Note: ${n}`)] : []),
  ].join('\n'));
}
