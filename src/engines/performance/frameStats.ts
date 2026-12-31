export interface FrameSummary {
  fps: number;
  medianMs: number;
  p95Ms: number;
  samples: number;
}

/** Rolling window of frame times. */
export class FrameStats {
  private readonly times: Float64Array;
  private next = 0;
  private count = 0;

  constructor(capacity = 300) {
    this.times = new Float64Array(capacity);
  }

  record(frameMs: number): void {
    this.times[this.next] = frameMs;
    this.next = (this.next + 1) % this.times.length;
    this.count = Math.min(this.count + 1, this.times.length);
  }

  summarize(): FrameSummary {
    if (this.count === 0) return { fps: 0, medianMs: 0, p95Ms: 0, samples: 0 };
    const sorted = this.times.slice(0, this.count).sort();
    const at = (q: number): number => sorted[Math.ceil(q * this.count) - 1] ?? 0;
    const total = sorted.reduce((sum, t) => sum + t, 0);
    return {
      fps: (1000 * this.count) / total,
      medianMs: at(0.5),
      p95Ms: at(0.95),
      samples: this.count,
    };
  }
}
