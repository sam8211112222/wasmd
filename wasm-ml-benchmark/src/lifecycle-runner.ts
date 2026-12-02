/** Spawns the lifecycle worker (host only) and flattens its rows into CSV rows. */
import { spawn } from 'node:child_process';
import { existsSync, rmSync } from 'node:fs';
import { join } from 'node:path';

import { DATASETS_DIR, MODELS_DIR, RESULTS_DIR, ROOT, appendCsv } from './runner.js';
import type { RuntimeKind } from './types.js';

export const LIFECYCLE_WORKER = join(ROOT, 'dist', 'src', 'lifecycle.js');

export type GcMode = 'natural' | 'manual';

export interface LifecycleTask {
  mode: 'churn' | 'sequence';
  runtime: RuntimeKind;
  gc: GcMode;
  models: string[];
  cycles?: number;
  inferences?: number;
  idleMs?: number;
}

export interface LifecycleResult {
  success: boolean;
  error?: string;
  import_time: number;
  rows: Record<string, unknown>[];
  [key: string]: unknown;
}

export function runLifecycle(task: LifecycleTask): Promise<LifecycleResult> {
  return new Promise((resolve) => {
    const args = [
      ...(task.gc === 'manual' ? ['--expose-gc'] : []),
      LIFECYCLE_WORKER,
      '--mode', task.mode,
      '--runtime', task.runtime,
      '--gc', task.gc,
      '--models', task.models.join(','),
      '--cycles', String(task.cycles ?? 100),
      '--inferences', String(task.inferences ?? 10),
      '--idle-ms', String(task.idleMs ?? 1000),
      '--models-dir', MODELS_DIR,
      '--datasets-dir', DATASETS_DIR,
    ];
    let stdout = '';
    let stderr = '';
    const child = spawn(process.execPath, args, { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] });
    child.stdout.on('data', (chunk: Buffer) => { stdout += chunk.toString('utf8'); });
    child.stderr.on('data', (chunk: Buffer) => { stderr += chunk.toString('utf8'); });
    child.on('error', (error) => resolve({ success: false, error: error.message, import_time: NaN, rows: [] }));
    child.on('close', (code) => {
      const line = stdout.split('\n').find((l) => l.startsWith('@@RESULT '));
      if (!line) {
        resolve({ success: false, error: `exit ${code}: ${stderr.trim().split('\n').slice(-2).join(' | ')}`, import_time: NaN, rows: [] });
        return;
      }
      resolve(JSON.parse(line.slice('@@RESULT '.length)) as LifecycleResult);
    });
  });
}

const MEMORY_SUFFIXES = ['rss', 'heap_used', 'external', 'array_buffers', 'wasm_memory'];
export const memoryFields = (prefix: string): string[] => MEMORY_SUFFIXES.map((s) => `${prefix}_${s}`);

export function resetCsv(file: string, keep: boolean): void {
  const path = join(RESULTS_DIR, file);
  if (!keep && existsSync(path)) rmSync(path);
}

export { appendCsv };
