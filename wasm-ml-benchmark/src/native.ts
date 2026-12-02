import type { RuntimeAdapter, SessionLike } from './types.js';

/**
 * Native ONNX Runtime (onnxruntime-node), CPU execution provider, single thread.
 * The package is imported lazily so that the caller can time the import (T2).
 */
export async function loadRuntime(): Promise<RuntimeAdapter> {
  const mod: any = await import('onnxruntime-node');
  const ort = mod.default ?? mod;

  return {
    kind: 'native',
    version: String(ort.env?.versions?.node ?? ort.env?.versions?.common ?? 'unknown'),
    createTensor: (data, dims) => new ort.Tensor('float32', data, dims),
    createSession: (model) =>
      ort.InferenceSession.create(model, {
        executionProviders: ['cpu'],
        intraOpNumThreads: 1,
        interOpNumThreads: 1,
        graphOptimizationLevel: 'all',
      }) as Promise<SessionLike>,
  };
}
