/**
 * Probe for WebAssembly linear memory size.
 *
 * RSS only shows what the OS has resident. To see how large the WASM heap itself
 * is (it can grow but never shrink), every WebAssembly.Memory that is created or
 * exported by an instance is tracked. Must be installed before the WASM runtime
 * package is imported. It adds no work to the inference path.
 */
const memories = new Set<WebAssembly.Memory>();
let installed = false;

export function installWasmMemoryProbe(): void {
  if (installed) return;
  installed = true;
  const W = WebAssembly as any;
  const OriginalMemory = W.Memory;
  const OriginalInstance = W.Instance;

  const scan = (instance: any): void => {
    for (const value of Object.values(instance?.exports ?? {})) {
      if (value instanceof OriginalMemory) memories.add(value as WebAssembly.Memory);
    }
  };

  W.Memory = new Proxy(OriginalMemory, {
    construct(target, args) {
      const memory = new target(...args);
      memories.add(memory);
      return memory;
    },
  });
  W.Instance = new Proxy(OriginalInstance, {
    construct(target, args) {
      const instance = new target(...args);
      scan(instance);
      return instance;
    },
  });
  for (const name of ['instantiate', 'instantiateStreaming']) {
    const original = W[name];
    if (typeof original !== 'function') continue;
    W[name] = async function (...args: unknown[]) {
      const result = await original.apply(WebAssembly, args);
      scan(result instanceof OriginalInstance ? result : result.instance);
      return result;
    };
  }
}

/** Total size of all tracked linear memories in bytes; null when none exists. */
export function wasmMemoryBytes(): number | null {
  if (memories.size === 0) return null;
  let total = 0;
  for (const memory of memories) total += memory.buffer.byteLength;
  return total;
}
