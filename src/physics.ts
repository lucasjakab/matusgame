import * as THREE from 'three';
import { TUNE, type Biome, type CarSpec, type GameMode } from './config';
import type { World } from './terrain';
import type { AudioEngine } from './audio';

export interface Player {
  x: number;
  y: number;
  vx: number;
  vy: number;
  a: number;
  w: number;
  fuel: number;
  meter: number;
  boost: number;
  bonus: number;
  dist: number;
  air: number;
  spin: number;
  still: number;
  shake: number;
  punch: number;
  combo: number;
  drunk: number;
  next: number;
  daze: number;
  sunk?: number;
}

export function createPlayer(y: number): Player {
  return {
    x: 0, y, vx: 0, vy: 0, a: 0, w: 0, fuel: 100, meter: 0, boost: 0, bonus: 0,
    dist: 0, air: 0, spin: 0, still: 0, shake: 0, punch: 0, combo: 0, drunk: 0,
    next: 1000, daze: 0,
  };
}

export type PuffFn = (
  x: number, y: number, z: number, vx: number, vy: number,
  color: string, life: number, size: number, glow?: boolean,
) => void;

export interface PhysicsDeps {
  world: World;
  car: CarSpec;
  biome: Biome;
  mode: GameMode;
  keys: { gas: boolean; brake: boolean };
  puff: PuffFn;
  sound: AudioEngine;
  onFlip(back: boolean): void;
  onRing(pos: THREE.Vector3, scale: number): void;
  onDrink(): void;
  onBoostPickup(): void;
  onToast(text: string): void;
  onEnd(reason: string): void;
}

const pickOf = <T>(a: T[]): T => a[Math.random() * a.length | 0];

export function stepPhysics(dt: number, S: Player, d: PhysicsDeps): void {
  const { world, car, biome: B, keys, sound, puff } = d;
  const I = 2.1 * car.weight, k = TUNE.spring * car.susp, sag = TUNE.gravity / (2 * k);
  const cos = Math.cos(S.a), sin = Math.sin(S.a), gas = keys.gas && S.fuel > 0, brake = keys.brake;
  let fX = 0, fY = -TUNE.gravity, tq = 0, on = 0, impact = 0;
  for (const lx of [-1.45, 1.45]) {
    const ly = -.8 - sag, rx = lx * cos - ly * sin, ry = lx * sin + ly * cos;
    const px = S.x + rx, py = S.y + ry, pen = world.ground(px) - py;
    if (pen <= 0) continue;
    on++;
    const g0 = world.ground(px);
    const s1 = (g0 - world.ground(px - .35)) / .35, s2 = (world.ground(px + .35) - g0) / .35;
    const sl = Math.abs(s1) < Math.abs(s2) ? s1 : s2, len = Math.hypot(sl, 1);
    const nx = -sl / len, ny = 1 / len, tx = ny, ty = -nx;
    const vx = S.vx - S.w * ry, vy = S.vy + S.w * rx;
    const vn = vx * nx + vy * ny, vt = vx * tx + vy * ty;
    impact = Math.max(impact, -vn);
    const N = Math.max(0, k * Math.min(pen, .8) - TUNE.damping * Math.sqrt(car.susp) * vn);
    let D = -vt * .12;
    if (gas) D += car.acc * .62 * Math.max(0, Math.min(1, (car.speed - vt) / 4));
    if (brake) D += vt > 1 ? -16 : (S.fuel > 0 && vt > -9 ? -7 : 0);
    fX += nx * N + tx * D;
    fY += ny * N + ty * D;
    tq += rx * ny * N - ry * nx * N + (rx * ty - ry * tx * .3) * D;
    if (pen > .6) {
      S.y += pen - .6;
      if (S.vy < 0) S.vy *= .5;
    }
    if (gas && Math.random() < .12) {
      puff(px, py + .1, (Math.random() - .5) * 2, -3 - Math.random() * 3, 2 + Math.random() * 3, pickOf(B.dust), .5, .35);
    }
  }
  if (S.boost > 0) {
    S.boost -= dt;
    const s = S.vx * cos + S.vy * sin;
    if (s < TUNE.boostSpeed) {
      fX += cos * TUNE.boostAccel;
      if (sin < 0) fY += sin * TUNE.boostAccel * .5;
    }
    if (sin > 0 && S.vy < TUNE.boostRise) fY += sin * TUNE.boostAccel * TUNE.boostLift;
    const bx = S.x - 2.3 * cos, by = S.y - 2.3 * sin;
    puff(bx, by, .5, S.vx * .6 - 7 * cos, -7 * sin + Math.random(), Math.random() < .6 ? '#ff7a12' : '#35a8ff', .22, 1.1, true);
    if (Math.random() < .2) puff(bx, by, .4, S.vx * .2, 1.5, '#777', .9, 1.4);
    if (S.boost <= 0) S.boost = 0;
  }
  S.vx += fX * dt;
  S.vy = Math.max(-36, S.vy + fY * dt);
  S.w += tq / I * dt;
  if (!on) {
    const t = TUNE.airControl / Math.sqrt(car.weight);
    if (keys.gas) S.w += t * dt;
    if (brake) S.w -= t * dt;
    S.air += dt;
    S.spin += S.w * dt;
    if (Math.abs(S.spin) >= 6.1) {
      const back = S.spin > 0;
      S.spin -= Math.sign(S.spin) * Math.PI * 2;
      d.onFlip(back);
    }
  }
  S.w *= 1 - (on ? 2.4 : S.boost > 0 && !keys.gas && !brake ? 4 : .5) * dt;
  S.w = Math.max(-6, Math.min(6, S.w));
  if (S.boost > 0 && !on && !keys.gas && !brake && Math.sin(S.a) < 0) {
    S.w += (-Math.sin(S.a) * 5 - S.w * 2) * dt;
  }
  if (on) {
    if (S.air > 1.3 && !S.combo) d.onToast('BIG AIR');
    S.combo = 0;
    if (impact > 9) {
      sound.tone(110, 35, .25, 'sine', Math.min(.6, impact / 30));
      S.shake = Math.min(.25, impact / 80);
    }
    S.air = S.spin = 0;
  }
  S.x += S.vx * dt;
  S.y += S.vy * dt;
  S.a += S.w * dt;
  for (const lx of [-1, 1]) {
    const c = Math.cos(S.a), s = Math.sin(S.a);
    const px = S.x + lx * c - .85 * s, py = S.y + lx * s + .85 * c;
    const pen = world.ground(px) - py;
    if (pen > 0 && !world.inPool(px)) {
      if (c < -.15) {
        d.onEnd('Landed on the roof');
        return;
      }
      S.y += Math.min(pen, .3);
      if (S.vy < 0) S.vy = 0;
      S.w -= s * 9 * dt;
    }
  }
  if (world.inPool(S.x)) {
    const level = world.H0(world.site(S.x)!) - .9;
    if (S.y - .6 < level) {
      S.sunk = level;
      for (let i = 0; i < 70; i++) {
        puff(S.x + Math.random() * 3 - 1.5, level, Math.random() * 4 - 1, Math.random() * 8 - 4, 3 + Math.random() * 9, i % 4 ? '#5cc8ff' : '#fff', 1, .6);
      }
      sound.whoosh(.9, 2200, 150, .9);
      d.onEnd('Sunk!');
      return;
    }
  } else if (S.y < world.ground(S.x) - .1) {
    if (Math.cos(S.a) < -.15) {
      d.onEnd('Landed on the roof');
      return;
    }
    S.y = world.ground(S.x) - .1;
    S.vy = Math.max(0, S.vy);
  }
  S.dist = Math.max(S.dist, S.x);
  if (S.dist >= S.next) {
    if (d.mode === 'trick') S.bonus += TUNE.milestone;
    d.onToast(S.next + 'm' + (d.mode === 'trick' ? ' +' + TUNE.milestone : '!'));
    [660, 880, 1320].forEach((f, i) => sound.tone(f, f, .35, 'triangle', .2, i * .1));
    S.next += 1000;
  }
  S.fuel = Math.max(0, S.fuel - TUNE.fuelDrain * (gas ? 1 : .55) * dt);

  for (const c of world.chunks.values()) {
    for (const it of c.items) {
      if (it.o.visible && Math.abs(it.x - S.x) < (it.r || 2.4) && Math.abs(it.o.position.y - S.y) < (it.r || 2.4)) {
        it.o.visible = false;
        if (it.ring) {
          d.onRing(it.o.position, it.o.scale.x);
          continue;
        }
        if (it.bottle) {
          d.onDrink();
          continue;
        }
        if (it.fuel) {
          S.fuel = 100;
          d.onToast('Fuel full');
          sound.tone(660, 660, .12, 'square', .12);
          sound.tone(990, 990, .2, 'square', .12, .1);
        } else {
          d.onBoostPickup();
        }
      }
    }
  }
  S.still = S.fuel <= 0 && Math.hypot(S.vx, S.vy) < .8 && !S.boost ? S.still + dt : 0;
  if (S.still > 1.2) d.onEnd('Out of fuel');
}
