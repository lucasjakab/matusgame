import { TUNE, type GameMode } from './config';
import { rand } from './util';

export const CH = 40;
const POOL = 7;

export const bump = (d: number): number =>
  d <= 0 || d >= 9.5 ? 0 : d < 7 ? 1.8 * (d / 7) ** 2 : 1.8 * (9.5 - d) / 2.5;

export interface ChunkShape {
  logs: { x: number; y: number }[];
  ramp?: number;
}

/** Seeded height field: hills, pools, ramps and logs. No rendering. */
export abstract class Heights {
  abstract readonly chunks: Map<number, ChunkShape>;
  seed = 0;
  pool0 = 230;

  protected abstract get mode(): GameMode;

  private vn(x: number): number {
    const i = Math.floor(x), f = x - i;
    const a = rand(i + this.seed), b = rand(i + 1 + this.seed);
    return (a + (b - a) * f * f * (3 - 2 * f)) * 2 - 1;
  }

  private steep(x: number): number {
    const m = Math.min(1, Math.max(0, (this.vn(x / 90 + 300) - .2) * 2));
    return m * m * (3 - 2 * m) * TUNE.steep * this.vn(x / 14 + 700);
  }

  H0(x: number): number {
    const d = Math.max(0, x - 18);
    const a = Math.min(1, d / 35) * (this.mode === 'distance' ? TUNE.distanceHill : 1 + Math.min(d / 900, .7)) * TUNE.hill;
    return a * (3.2 * this.vn(x / 36) + 1.3 * this.vn(x / 16 + 57) + .45 * this.vn(x / 8 + 131))
      + Math.max(0, -14 - x) * 1.2
      + this.steep(x) * Math.min(1, d / 60);
  }

  site(x: number): number | null {
    const k = Math.round((x - this.pool0) / 260);
    return k < 0 ? null : this.pool0 + k * 260;
  }

  width(x: number): number {
    const k = Math.round((x - this.pool0) / 260);
    const r = rand(k * 13.7 + this.seed + 5);
    return POOL * (r < .5 ? 1 : r < .8 ? 2 : 5 + rand(k * 3.1 + this.seed));
  }

  inPool(x: number, pad = 0): boolean {
    const s = this.site(x);
    return s !== null && Math.abs(x - s) < this.width(x) / 2 + pad;
  }

  H(x: number): number {
    let y = this.H0(x);
    const w = this.site(x);
    if (w === null) return y;
    const W = this.width(x), d = x - w, a = Math.abs(d);
    const flat = W / 2 + (W > 20 ? 45 : 16);
    if (a > flat + 20) return y;
    const t = Math.max(0, (a - flat) / 20);
    y += (this.H0(w) - y) * (1 - t * t * (3 - 2 * t));
    if (d > -W / 2 - 10 && d <= -W / 2) y += 1.6 * ((d + W / 2 + 10) / 10) ** 2;
    if (a < W / 2) y -= 3.5 * Math.min(1, W / 2 - a);
    return y;
  }

  ground(x: number): number {
    let y = this.H(x);
    const c = this.chunks.get(Math.floor(x / CH));
    if (c?.ramp !== undefined) y += bump(x - c.ramp);
    if (c) {
      for (const l of c.logs) {
        const d = x - l.x;
        if (Math.abs(d) < .45) y = Math.max(y, l.y + Math.sqrt(.2025 - d * d));
      }
    }
    return y;
  }
}
