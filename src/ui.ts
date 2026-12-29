import type { GameMode } from './config';

export const $ = <T extends HTMLElement = HTMLElement>(id: string): T =>
  document.getElementById(id) as T;

export const OPTION_LABELS = { sky: 'Images', drunk: 'Drunk Bottles' } as const;
export type OptionKey = keyof typeof OPTION_LABELS;
export type Options = Record<OptionKey, boolean>;

let toastTimer: ReturnType<typeof setTimeout> | undefined;

export function toast(text: string): void {
  const el = $('toast');
  el.textContent = text;
  el.classList.remove('pop');
  void el.offsetWidth;
  el.classList.add('pop');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $('toast').textContent = ''; }, 1500);
}

export function clearToast(): void {
  $('toast').textContent = '';
}

export function renderOptions(mode: GameMode, opts: Options): void {
  document.querySelectorAll<HTMLElement>('[data-m]').forEach(b => b.classList.toggle('on', b.dataset.m === mode));
  document.querySelectorAll<HTMLElement>('[data-o]').forEach(b => {
    const k = b.dataset.o as OptionKey;
    b.textContent = OPTION_LABELS[k] + ': ' + (opts[k] ? 'ON' : 'OFF');
    b.classList.toggle('on', opts[k]);
  });
}

export interface HudData {
  mode: GameMode;
  dist: number;
  score: number;
  best: number;
  fuel: number;
  boost: number;
  boostTime: number;
  meter: number;
  low: boolean;
}

let hudEls: {
  mode: HTMLElement; dist: HTMLElement; score: HTMLElement; best: HTMLElement;
  fuel: HTMLElement; boost: HTMLElement; bl: HTMLElement; low: HTMLElement;
} | undefined;
const hudCache = { mode: '', dist: '', score: '', best: '', fuel: '', boost: '', bl: '', low: '' };

export function renderHud(d: HudData): void {
  if (!hudEls) {
    $('stats').innerHTML = '<span style="color:#ffb52e">Matus Racing · <span id="hud-mode"></span></span><br>Distance <span id="hud-dist"></span> m<br>Score <span id="hud-score"></span><br>Best <span id="hud-best"></span>';
    hudEls = {
      mode: $('hud-mode'), dist: $('hud-dist'), score: $('hud-score'), best: $('hud-best'),
      fuel: $('fuel'), boost: $('boost'), bl: $('bl'), low: $('low'),
    };
  }
  const el = hudEls;
  const modeText = d.mode === 'trick' ? 'Trick' : 'Distance';
  if (hudCache.mode !== modeText) { el.mode.textContent = modeText; hudCache.mode = modeText; }
  const distText = String(Math.floor(d.dist));
  if (hudCache.dist !== distText) { el.dist.textContent = distText; hudCache.dist = distText; }
  const scoreText = String(d.score);
  if (hudCache.score !== scoreText) { el.score.textContent = scoreText; hudCache.score = scoreText; }
  const bestText = String(d.best);
  if (hudCache.best !== bestText) { el.best.textContent = bestText; hudCache.best = bestText; }
  const fuelCss = `width:${d.fuel.toFixed(1)}%;background:${d.fuel < 25 ? '#ff4a2c' : '#ffc62e'}`;
  if (hudCache.fuel !== fuelCss) { el.fuel.style.cssText = fuelCss; hudCache.fuel = fuelCss; }
  const boostCss = d.boost
    ? `width:${(d.boost / d.boostTime * 100).toFixed(1)}%;background:#35d4ff;box-shadow:0 0 14px #35d4ff`
    : `width:${d.meter.toFixed(1)}%;background:#f4841f`;
  if (hudCache.boost !== boostCss) { el.boost.style.cssText = boostCss; hudCache.boost = boostCss; }
  const blText = d.boost ? 'Boost ' + d.boost.toFixed(1) + ' s' : 'Boost';
  if (hudCache.bl !== blText) { el.bl.textContent = blText; hudCache.bl = blText; }
  const lowText = d.low ? 'Low fuel!' : '';
  if (hudCache.low !== lowText) { el.low.textContent = lowText; hudCache.low = lowText; }
}

export function showLoading(text?: string): void {
  const el = $('load');
  if (text !== undefined) el.textContent = text;
  el.style.display = 'grid';
}

export function hideLoading(): void {
  $('load').style.display = 'none';
}

export function setLoadingText(text: string): void {
  $('load').textContent = text;
}
