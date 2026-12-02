import { closeSync, openSync, readSync, statSync } from 'node:fs';

/** Reads pre-processed samples one at a time so dataset size never inflates RSS. */
export class SampleReader {
  private readonly fd: number;
  private readonly bytesPerSample: number;
  readonly sampleCount: number;
  private readonly buffer: Float32Array;

  constructor(path: string, elementsPerSample: number) {
    this.bytesPerSample = elementsPerSample * 4;
    this.sampleCount = Math.floor(statSync(path).size / this.bytesPerSample);
    if (this.sampleCount === 0) throw new Error(`no samples in ${path}`);
    this.fd = openSync(path, 'r');
    this.buffer = new Float32Array(elementsPerSample);
  }

  read(index: number): Float32Array {
    const view = new Uint8Array(this.buffer.buffer);
    readSync(this.fd, view, 0, this.bytesPerSample, (index % this.sampleCount) * this.bytesPerSample);
    return this.buffer;
  }

  close(): void {
    closeSync(this.fd);
  }
}
