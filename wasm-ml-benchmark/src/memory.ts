import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';

export function rssNow(): number {
  return process.memoryUsage.rss();
}

/**
 * Peak resident set size of this process in bytes.
 * Linux: VmHWM from /proc/self/status. Elsewhere: getrusage() max RSS.
 * The two sources are not identical metrics, so the source is reported too.
 */
export function peakRss(): { bytes: number; source: string } {
  if (process.platform === 'linux') {
    try {
      const match = /^VmHWM:\s+(\d+)\s+kB/m.exec(readFileSync('/proc/self/status', 'utf8'));
      if (match) return { bytes: Number(match[1]) * 1024, source: 'proc_vmhwm' };
    } catch {
      // fall through to getrusage
    }
  }
  // Node reports maxRSS in kilobytes on every platform.
  return { bytes: process.resourceUsage().maxRSS * 1024, source: 'getrusage_maxrss' };
}

function readCgroupNumber(file: string): number | null {
  try {
    const value = Number(readFileSync(`/sys/fs/cgroup/${file}`, 'utf8').trim());
    return Number.isFinite(value) ? value : null;
  } catch {
    return null;
  }
}

/** cgroup v2 current memory charge of the container (null outside cgroup v2). */
export function cgroupCurrent(): number | null {
  if (process.platform !== 'linux') return null;
  return readCgroupNumber('memory.current');
}

/** cgroup v2 memory.peak (kernel >= 5.19); null when unavailable. */
export function cgroupPeak(): number | null {
  if (process.platform !== 'linux') return null;
  return readCgroupNumber('memory.peak');
}

/**
 * Samples RSS over the task lifetime to compute the memory-time integral and,
 * where memory.peak is missing, a sampled cgroup peak. Sampling is rate limited
 * so that it stays negligible even for microsecond-scale inferences.
 */
export class MemoryTimeline {
  private lastT: number;
  private lastRss: number;
  private integralByteMs = 0;
  private maxCgroupCurrent: number | null = null;

  constructor(private readonly minIntervalMs = 5) {
    this.lastT = performance.now();
    this.lastRss = rssNow();
    this.trackCgroup();
  }

  private trackCgroup(): void {
    const current = cgroupCurrent();
    if (current !== null && (this.maxCgroupCurrent === null || current > this.maxCgroupCurrent)) {
      this.maxCgroupCurrent = current;
    }
  }

  /** Take a sample; returns the RSS used. `force` ignores the rate limit. */
  sample(force = false): number {
    const now = performance.now();
    if (!force && now - this.lastT < this.minIntervalMs) return this.lastRss;
    const rss = rssNow();
    this.integralByteMs += ((rss + this.lastRss) / 2) * (now - this.lastT);
    this.lastT = now;
    this.lastRss = rss;
    this.trackCgroup();
    return rss;
  }

  /** Integral of RSS over time in MB * s. */
  memoryTimeMbS(): number {
    return this.integralByteMs / (1024 * 1024) / 1000;
  }

  cgroupPeak(): { bytes: number | null; source: string | null } {
    const peak = cgroupPeak();
    if (peak !== null) return { bytes: peak, source: 'cgroup_memory_peak' };
    if (this.maxCgroupCurrent !== null) {
      return { bytes: this.maxCgroupCurrent, source: 'cgroup_memory_current_sampled' };
    }
    return { bytes: null, source: null };
  }
}
