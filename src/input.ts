import { $ } from './ui';

export interface Keys {
  gas: boolean;
  brake: boolean;
}

export interface InputHandlers {
  keys: Keys;
  state(): 'garage' | 'pause' | 'over' | 'play';
  cycleCar(dir: number): void;
  pause(): void;
  restart(): void;
  leave(): void;
}

const map: Record<string, keyof Keys> = { KeyD: 'gas', ArrowRight: 'gas', KeyA: 'brake', ArrowLeft: 'brake' };

/** Keyboard, window focus and on-screen pedals. */
export function bindInput({ keys, state, cycleCar, pause, restart, leave }: InputHandlers): void {
  addEventListener('keydown', e => {
    if (map[e.code]) {
      e.preventDefault();
      if (state() === 'play') keys[map[e.code]] = true;
      else if (state() === 'garage' && !e.repeat) cycleCar(map[e.code] === 'gas' ? 1 : -1);
    }
    if (e.repeat) return;
    if (e.code === 'KeyP' || e.code === 'Escape') pause();
    if (e.code === 'KeyR' && state() !== 'garage') restart();
  });
  addEventListener('keyup', e => {
    if (map[e.code]) keys[map[e.code]] = false;
  });
  addEventListener('blur', leave);
  for (const id of ['gas', 'brake'] as const) {
    const el = $(id);
    el.onpointerdown = () => { keys[id] = true; };
    el.onpointerup = el.onpointerleave = el.onpointercancel = () => { keys[id] = false; };
    el.oncontextmenu = e => e.preventDefault();
  }
}
