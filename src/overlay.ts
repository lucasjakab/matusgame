import { $ } from './ui';

/** 2D effects drawn over the 3D view: speed lines, drunk tint and ring arrows. */
export class Overlay {
  private readonly g = $<HTMLCanvasElement>('fx').getContext('2d')!;
  private w = innerWidth;
  private h = innerHeight;
  private dirty = false;

  resize(): void {
    const canvas = this.g.canvas;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    this.w = innerWidth;
    this.h = innerHeight;
    canvas.width = Math.round(this.w * dpr);
    canvas.height = Math.round(this.h * dpr);
    this.g.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.dirty = true;
  }

  clear(): void {
    if (!this.dirty) return;
    this.g.clearRect(0, 0, this.w, this.h);
    this.dirty = false;
  }

  speedLines(): void {
    const { g, w, h } = this;
    this.dirty = true;
    g.strokeStyle = '#fff8';
    g.lineWidth = 2;
    for (let i = 0; i < 30; i++) {
      const x = Math.random() * w;
      const y = Math.random() < .5 ? Math.random() * h * .3 : h * (.7 + Math.random() * .3);
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + 60 + Math.random() * 140, y);
      g.stroke();
    }
  }

  /** Tint, vignette and HUD wobble; `da` is the daze amount from 0 to 1. */
  daze(T: number, da: number): void {
    const { g, w, h } = this;
    if (da > .02) {
      this.dirty = true;
      g.save();
      g.globalAlpha = da * .16 * (1 + Math.sin(T * 2.7));
      g.fillStyle = '#ffa040';
      g.fillRect(0, 0, w, h);
      g.globalAlpha = da * .55;
      const r0 = Math.min(w, h) * .28, r1 = Math.hypot(w, h) * .6;
      const rg = g.createRadialGradient(w / 2, h / 2, r0, w / 2, h / 2, r1);
      rg.addColorStop(0, 'rgba(20,0,35,0)');
      rg.addColorStop(1, 'rgba(20,0,35,1)');
      g.fillStyle = rg;
      g.fillRect(0, 0, w, h);
      g.restore();
    }
    $('hud').style.transform = da > .02 ? `translate(${Math.sin(T * 1.8) * 9 * da}px,${Math.cos(T * 2.3) * 6 * da}px) rotate(${Math.sin(T * 2) * 3 * da}deg)` : '';
  }

  /** Arrow for a ring above the screen; `ndcX` is in normalized device coordinates. */
  ringArrow(ndcX: number, level: number): void {
    const g = this.g;
    const x = Math.max(30, Math.min(this.w - 30, (ndcX + 1) / 2 * this.w));
    const y = Math.min(180, this.h * .25);
    this.dirty = true;
    g.strokeStyle = '#ffd22e';
    g.lineWidth = 4;
    g.beginPath();
    g.arc(x, y, 10, 0, 7);
    g.stroke();
    g.fillStyle = '#fff';
    g.textAlign = 'center';
    g.font = '16px sans-serif';
    g.fillText('↑ ' + level + ' m', x, y + 30);
  }
}
