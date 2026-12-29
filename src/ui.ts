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

export function renderHud(d: HudData): void {
  $('stats').innerHTML = `<span style="color:#ffb52e">Matus Racing · ${d.mode === 'trick' ? 'Trick' : 'Distance'}</span><br>Distance ${Math.floor(d.dist)} m<br>Score ${d.score}<br>Best ${d.best}`;
  $('fuel').style.cssText = `width:${d.fuel}%;background:${d.fuel < 25 ? '#ff4a2c' : '#ffc62e'}`;
  $('boost').style.cssText = d.boost
    ? `width:${d.boost / d.boostTime * 100}%;background:#35d4ff;box-shadow:0 0 14px #35d4ff`
    : `width:${d.meter}%;background:#f4841f`;
  $('bl').textContent = d.boost ? 'Boost ' + d.boost.toFixed(1) + ' s' : 'Boost';
  $('low').textContent = d.low ? 'Low fuel!' : '';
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
