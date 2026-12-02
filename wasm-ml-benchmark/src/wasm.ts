import type { RuntimeAdapter, SessionLike } from './types.js';

/**
 * WebAssembly ONNX Runtime (onnxruntime-web), WASM execution provider, single thread.
 * The package is imported lazily so that the caller can time the import (T2).
 *
 * Note: the .wasm binary itself is fetched and compiled on the first session
 * creation, so that cost lands in T4 (session creation), not in T2.
 */
export async function loadRuntime(): Promise<RuntimeAdapter> {
  const mod: any = await import('onnxruntime-web');
  const ort = mod.default ?? mod;

  ort.env.wasm.numThreads = 1;

  return {
    kind: 'wasm',
    version: String(ort.env?.versions?.web ?? ort.env?.versions?.common ?? 'unknown'),
    createTensor: (data, dims) => new ort.Tensor('float32', data, dims),
    createSession: (model) =>
      ort.InferenceSession.create(model, {
        executionProviders: ['wasm'],
        graphOptimizationLevel: 'all',
      }) as Promise<SessionLike>,
  };
}
