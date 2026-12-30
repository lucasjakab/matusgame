import './style.css';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { TUNE, BIOMES, type Biome, type BiomeKey, type GameMode } from './config';
import { AudioEngine } from './audio';
import { ParticleSystem } from './particles';
import { World } from './terrain';
import { Scenery } from './scenery';
import { CarGarage } from './car';
import { createPlayer, stepPhysics, type Player, type PhysicsDeps, type PuffFn } from './physics';
import {
  $, toast, clearToast, renderOptions, renderHud, type Options, type OptionKey,
} from './ui';

// ---- persistence migration ----
try {
  for (const k of ['biome', 'mode', 'sky', 'drunk', 'best-distance', 'best-trick']) {
    const v = localStorage.getItem('mr-' + k);
    if (v !== null && localStorage.getItem('matus-racing-' + k) === null) localStorage.setItem('matus-racing-' + k, v);
  }
} catch { /* storage unavailable */ }

// ---- menu button functionality ----
function toggleMenu(): void {
  if (state === 'garage') {
    // If we're in garage, we can't go to pause - just return
    return;
  } else if (state === 'pause') {
    // If we're in pause, return to game
    setState('play');
  } else if (state === 'play') {
    // If we're in play, go to pause menu
    setState('pause');
  } else if (state === 'over') {
    // If we're in game over, go to garage
    setState('garage');
  }
}

// Add event listener for menu button
const menuButton = $('menu');
if (menuButton) {
  menuButton.addEventListener('click', toggleMenu);
}

let biomeKey: BiomeKey = 'summer';
try { if (localStorage.getItem('matus-racing-biome') === 'winter') biomeKey = 'winter'; } catch { /* ignore */ }
let B: Biome = BIOMES[biomeKey];

let mode: GameMode = 'distance';
try { if (localStorage.getItem('matus-racing-mode') === 'trick') mode = 'trick'; } catch { /* ignore */ }

const opts: Options = { sky: true, drunk: true };
try {
  for (const k of Object.keys(opts) as OptionKey[]) opts[k] = localStorage.getItem('matus-racing-' + k) !== 'off';
} catch { /* ignore */ }

// ---- renderer / scene ----
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = TUNE.exposure;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(38, 1, .1, 600);
const fx = $<HTMLCanvasElement>('fx');
const g2 = fx.getContext('2d')!;
let fw = innerWidth, fh = innerHeight, fxDrawn = false;
const resize = (): void => {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  const dpr = Math.min(devicePixelRatio || 1, 2);
  fw = innerWidth;
  fh = innerHeight;
  fx.width = Math.round(fw * dpr);
  fx.height = Math.round(fh * dpr);
  g2.setTransform(dpr, 0, 0, dpr, 0, 0);
  fxDrawn = true;
};
addEventListener('resize', resize);
resize();

scene.fog = new THREE.FogExp2('#c2dcc0', TUNE.fogDensity);

const env = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), .04).texture;
const carLight = new THREE.PointLight('#fff4e4', 18, 11, 1.5);
scene.add(carLight);
scene.add(new THREE.HemisphereLight('#cfe4ff', '#4d6b35', 1.3));
const sun = new THREE.DirectionalLight('#fff0cf', 2.6);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -25, right: 25, top: 25, bottom: -25, far: 80 });
sun.shadow.bias = -.0005;
scene.add(sun, sun.target);

// ---- effects ----
const dotCanvas = document.createElement('canvas');
dotCanvas.width = dotCanvas.height = 64;
{
  const g = dotCanvas.getContext('2d')!;
  const a = g.createRadialGradient(32, 32, 2, 32, 32, 32);
  a.addColorStop(0, '#fff');
  a.addColorStop(1, '#fff0');
  g.fillStyle = a;
  g.fillRect(0, 0, 64, 64);
}
const dot = new THREE.CanvasTexture(dotCanvas);
dot.colorSpace = THREE.SRGBColorSpace;
const particles = new ParticleSystem(scene, dot);
const puff: PuffFn = (x, y, z, vx, vy, color, life, size, glow) => particles.puff(x, y, z, vx, vy, color, life, size, glow);

// ---- modules ----
const wind = { value: 0 };
let player: Player | undefined;
let garage: CarGarage;

const world = new World(scene, renderer.capabilities.getMaxAnisotropy(), wind, env, {
  get biome() { return B; },
  get mode() { return mode; },
  get options() { return opts; },
  spawnDog: () => garage.spawnDog(),
});
const scenery = new Scenery(scene, renderer.capabilities.getMaxAnisotropy(), wind, dot, sun, biomeKey, B);
garage = new CarGarage(scene, env, () => {
  if (player) player.w = 0;
});
const sound = new AudioEngine();

const garageSet = new THREE.Group();
scene.add(garageSet);
let garageTree: THREE.Group;

function buildGarage(): void {
  garageSet.clear();
  const t = world.spawnTree(1), d = garage.spawnDog();
  garageTree = t;
  t.scale.setScalar(.8);
  d.rotation.y = TUNE.dogYaw;
  garageSet.add(t, d);
}

// ---- game state ----
let state: 'garage' | 'pause' | 'over' | 'play' = 'garage';
let best = 0;
try { best = +(localStorage.getItem('matus-racing-best-' + mode) ?? 0) || 0; } catch { /* ignore */ }
const keys = { gas: false, brake: false };

let last = performance.now(), acc = 0, fov = 38, dist = 27, T = 0, alt = 0;
const cam = new THREE.Vector3(8, 10, 27);
const P = { x: 0, y: 0, a: 0 };
const mod = (v: number, m: number): number => (v % m + m) % m;

const points = (): number => player!.bonus + (mode === 'distance' ? Math.floor(player!.dist) : 0);

function reset(): void {
  scenery.resetPictures();
  const seed = Math.random() * 999, pool0 = 190 + Math.random() * 100;
  garage.spin = 0;
  garage.rig.rotation.set(0, 0, 0);
  scenery.paintSky();
  world.regenerate(seed, pool0);
  player = createPlayer(world.H(0) + .82);
  acc = 0;
  Object.assign(P, { x: 0, y: player.y, a: 0 });
  particles.clear();
}

function setState(s: typeof state): void {
  state = document.body.dataset.s = s;
  keys.gas = keys.brake = false;
  if (s !== 'play') {
    clearToast();
    sound.silence();
  }
}

function start(): void {
  if (!garage.car || garage.loading) return;
  sound.resume();
  reset();
  garage.rig.rotation.set(0, 0, 0);
  setState('play');
}

function boost(): void {
  const S = player!;
  S.boost = TUNE.boostTime;
  S.meter = 0;
  toast('BOOST!');
  sound.whoosh(3, 200, 3000, .6);
  sound.tone(90, 500, .7, 'sawtooth', .2);
}

function end(why: string): void {
  const S = player!;
  setState('over');
  const score = points();
  if (score > best) {
    best = score;
    try { localStorage.setItem('matus-racing-best-' + mode, String(best)); } catch { /* ignore */ }
  }
  $('why').textContent = why;
  $('result').innerHTML = `Distance ${Math.floor(S.dist)} m<br>Score ${score}<br>Best ${best}`;
  sound.tone(200, 30, .8, 'sawtooth', .4);
  sound.whoosh(.6, 900, 80, .8);
}

function drink(): void {
  const S = player!;
  S.drunk = TUNE.drunkMin + Math.random() * (TUNE.drunkMax - TUNE.drunkMin);
  toast('DRUNK!');
  sound.tone(2400, 2300, .12, 'triangle', .25);
  sound.tone(3100, 3000, .16, 'triangle', .2, .07);
  sound.tone(320, 90, .16, 'sine', .4, .25);
  sound.tone(280, 70, .16, 'sine', .4, .45);
}

function flip(back: boolean): void {
  const S = player!;
  S.combo++;
  S.bonus += 250;
  S.punch = 1;
  toast((back ? 'BACKFLIP' : 'FRONTFLIP') + '! +250' + (S.combo > 1 ? ' (x' + S.combo + ')' : ''));
  [880, 1175, 1568].forEach((f, i) => sound.tone(f, f, .35, 'triangle', .18, i * .08));
  for (let i = 0; i < 45; i++) {
    const a = i * .7, v = 3 + Math.random() * 8;
    puff(S.x, S.y + .5, 1, S.vx * .8 + Math.cos(a) * v, S.vy * .5 + Math.sin(a) * v + 3, i % 3 ? '#ffd23a' : '#fff', .8, .45, true);
  }
}

function ringHit(p: THREE.Vector3, k: number): void {
  const S = player!;
  S.bonus += 100;
  toast('+100');
  sound.tone(1320, 1320, .3, 'triangle', .2);
  sound.tone(1760, 1760, .4, 'sine', .15, .08);
  for (let i = 0; i < 30; i++) {
    const a = i / 30 * 6.283;
    puff(p.x + Math.cos(a) * 2.5 * k, p.y + Math.sin(a) * 2.5 * k, .3, Math.cos(a) * 5, Math.sin(a) * 5, i % 2 ? '#ffd23a' : '#fff', .6, .4, true);
  }
}

const physicsDeps: PhysicsDeps = {
  world,
  get car() { return garage.car!; },
  get biome() { return B; },
  get mode() { return mode; },
  keys,
  puff,
  sound,
  onFlip: flip,
  onRing: ringHit,
  onDrink: drink,
  onBoostPickup: boost,
  onToast: toast,
  onEnd: end,
};

function applyBiome(k: BiomeKey): void {
  biomeKey = k;
  B = BIOMES[k];
  world.applyBiome(B);
  scenery.applyBiome(k, B);
  buildGarage();
  document.querySelectorAll<HTMLElement>('[data-b]').forEach(e => e.classList.toggle('on', e.dataset.b === k));
  try { localStorage.setItem('matus-racing-biome', k); } catch { /* ignore */ }
  reset();
}

// ---- frame loop ----
renderer.setAnimationLoop(now => {
  const dt = Math.max(0, Math.min(.05, (now - last) / 1000));
  last = now;
  T += dt;
  const S = player;
  if (!S) return;
  let lx: number, ly: number;
  const b = state === 'play' && S.boost > 0;
  if (state === 'play') {
    acc += dt;
    while (acc >= 1 / 120 && state === 'play') {
      P.x = S.x; P.y = S.y; P.a = S.a;
      stepPhysics(1 / 120, S, physicsDeps);
      acc -= 1 / 120;
    }
    renderHud({
      mode, dist: S.dist, score: points(), best, fuel: S.fuel, boost: S.boost,
      boostTime: TUNE.boostTime, meter: S.meter, low: S.fuel < 25 && performance.now() % 600 < 400,
    });
    sound.updateEngine(Math.abs(S.vx), keys.gas, state === 'play', S.fuel > 0);
  }
  if (state === 'over' && S.sunk !== undefined && S.y > S.sunk - 1.6) S.y -= dt * 1.4;
  const al = state === 'play' ? acc * 120 : 1;
  const X = P.x + (S.x - P.x) * al, Y = state === 'over' ? S.y : P.y + (S.y - P.y) * al, A = P.a + (S.a - P.a) * al;
  world.stream(X);
  if (state !== 'pause') particles.update(dt);
  for (const c of world.chunks.values()) {
    for (const it of c.items) {
      it.o.rotation.y = it.ring ? .55 + Math.sin(T * 2 + it.x) * .25 : it.o.rotation.y + dt * 2;
    }
  }
  garageSet.visible = state === 'garage';
  {
    const tall = camera.aspect < 1;
    garageSet.position.set(tall ? -1.6 : -3.6, world.H(0), tall ? -2.6 : -1.4);
    garageTree.position.set(tall ? 3.6 : -3.8, -.03, -.4);
  }
  garage.rig.position.set(X, Y, 0);
  carLight.position.set(X + 3, Y + 2.5, 4.5);
  if (state === 'garage') {
    garage.spin += dt * .6;
    garage.rig.rotation.set(0, garage.spin, 0);
    cam.set(X, Y + 3, camera.aspect < 1 ? 19 : 12);
    lx = X;
    ly = Y - .7;
  } else {
    garage.rig.rotation.set(0, 0, A);
    const air = Math.max(0, Y - world.H(X) - 2);
    const want = (26 + Math.abs(S.vx) * .2 + Math.min(air, 40) * .9 + (b ? 6 : 0)) * (camera.aspect < 1 ? 1.45 : 1);
    const kx = Math.min(1, camera.aspect / 1.7);
    dist += (want - dist) * (1 - Math.exp(-dt * 2.5));
    const f = 1 - Math.exp(-dt * 6);
    cam.x += (X + dist * .2 * kx + S.vx * .12 - cam.x) * f;
    cam.y += (Y + dist * .21 - cam.y) * f;
    cam.z = dist;
    lx = cam.x - dist * .07 * kx;
    ly = cam.y - dist * .2;
  }
  fov += ((b ? 52 : 38) - fov) * Math.min(1, dt * 5);
  S.punch *= Math.exp(-dt * 7);
  camera.fov = fov - S.punch * 5;
  camera.updateProjectionMatrix();
  S.shake *= Math.exp(-dt * 7);
  const sh = state === 'play' ? S.shake + (b ? .1 : 0) : 0;
  camera.position.set(cam.x + (Math.random() - .5) * sh, cam.y + (Math.random() - .5) * sh, cam.z);
  camera.lookAt(lx, ly, 0);
  const sx = Math.round(X * 40) / 40, sy = Math.round(Y * 40) / 40;
  sun.position.set(sx - 9, sy + 24, 13);
  sun.target.position.set(sx + 4, sy, 0);
  alt += (Math.max(0, Y - world.H(X) - 4) - alt) * Math.min(1, dt * 3);

  wind.value = T;
  scenery.frameUpdate({ T, dt, cam, lx, ly, fov, alt, camera, state, playerX: S.x, chunks: world.chunks });
  for (const c of world.chunks.values()) {
    for (const o of c.g.children) {
      if (o.userData.sway !== undefined) o.rotation.z = Math.sin(T * 1.4 + o.userData.sway) * .018;
    }
  }
  if (B.snow && state !== 'pause' && Math.random() < .5) {
    const x = X + Math.random() * 30 - 8;
    puff(x, world.H(x) + .1, Math.random() * 5 - 2.5, 0, .6, '#bfe8ff', .35, .22, true);
  }

  if (fxDrawn) {
    g2.clearRect(0, 0, fw, fh);
    fxDrawn = false;
  }
  if (b) {
    fxDrawn = true;
    g2.strokeStyle = '#fff8';
    g2.lineWidth = 2;
    for (let i = 0; i < 30; i++) {
      const x = Math.random() * fw;
      const y = Math.random() < .5 ? Math.random() * fh * .3 : fh * (.7 + Math.random() * .3);
      g2.beginPath();
      g2.moveTo(x, y);
      g2.lineTo(x + 60 + Math.random() * 140, y);
      g2.stroke();
    }
  }

  if (state === 'play' && S.drunk > 0) S.drunk -= dt;
  S.daze = S.daze + ((S.drunk > 0 ? 1 : 0) - S.daze) * Math.min(1, dt * 2.5);
  const da = state === 'play' ? S.daze : 0;
  camera.rotateZ(Math.sin(T * 2.1) * .1 * da);
  camera.rotateX(Math.sin(T * 1.5) * .035 * da);
  camera.rotateY(Math.sin(T * 1.1) * .03 * da);
  camera.fov += Math.sin(T * 3) * 4 * da;
  camera.updateProjectionMatrix();
  if (da > .02) {
    fxDrawn = true;
    g2.save();
    g2.globalAlpha = da * .16 * (1 + Math.sin(T * 2.7));
    g2.fillStyle = '#ffa040';
    g2.fillRect(0, 0, fw, fh);
    g2.globalAlpha = da * .55;
    const r0 = Math.min(fw, fh) * .28, r1 = Math.hypot(fw, fh) * .6;
    const rg = g2.createRadialGradient(fw / 2, fh / 2, r0, fw / 2, fh / 2, r1);
    rg.addColorStop(0, 'rgba(20,0,35,0)');
    rg.addColorStop(1, 'rgba(20,0,35,1)');
    g2.fillStyle = rg;
    g2.fillRect(0, 0, fw, fh);
    g2.restore();
  }
  $('hud').style.transform = da > .02 ? `translate(${Math.sin(T * 1.8) * 9 * da}px,${Math.cos(T * 2.3) * 6 * da}px) rotate(${Math.sin(T * 2) * 3 * da}deg)` : '';

  renderer.render(scene, camera);

  if (state === 'play') {
    for (const c of world.chunks.values()) {
      for (const it of c.items) {
        if (!it.ring || !it.o.visible || it.x < X - 5 || it.x > X + 110) continue;
        const v = it.o.position.clone().project(camera);
        if (v.y < 1) continue;
        const x = Math.max(30, Math.min(fw - 30, (v.x + 1) / 2 * fw));
        const y = Math.min(180, fh * .25);
        fxDrawn = true;
        g2.strokeStyle = '#ffd22e';
        g2.lineWidth = 4;
        g2.beginPath();
        g2.arc(x, y, 10, 0, 7);
        g2.stroke();
        g2.fillStyle = '#fff';
        g2.textAlign = 'center';
        g2.font = '16px sans-serif';
        g2.fillText('↑ ' + it.level + ' m', x, y + 30);
      }
    }
  }
});

// ---- input ----
const map: Record<string, 'gas' | 'brake'> = { KeyD: 'gas', ArrowRight: 'gas', KeyA: 'brake', ArrowLeft: 'brake' };
const pause = (): void => {
  if (state === 'play') setState('pause');
  else if (state === 'pause') setState('play');
};
const garageScreen = (): void => {
  reset();
  setState('garage');
};
addEventListener('keydown', e => {
  if (map[e.code]) {
    e.preventDefault();
    if (state === 'play') keys[map[e.code]] = true;
    else if (state === 'garage' && !e.repeat) garage.cycle(map[e.code] === 'gas' ? 1 : -1);
  }
  if (e.repeat) return;
  if (e.code === 'KeyP' || e.code === 'Escape') pause();
  if (e.code === 'KeyR' && state !== 'garage') start();
});
addEventListener('keyup', e => {
  if (map[e.code]) keys[map[e.code]] = false;
});
addEventListener('blur', () => {
  if (state === 'play') setState('pause');
});
for (const id of ['gas', 'brake'] as const) {
  const el = $(id);
  el.onpointerdown = () => { keys[id] = true; };
  el.onpointerup = el.onpointerleave = el.onpointercancel = () => { keys[id] = false; };
  el.oncontextmenu = e => e.preventDefault();
}
$('play').onclick = start;
$('prev').onclick = () => garage.cycle(-1);
$('next').onclick = () => garage.cycle(1);
$('pb').onclick = $('resume').onclick = pause;
document.querySelectorAll<HTMLElement>('.re').forEach(b => { b.onclick = start; });
document.querySelectorAll<HTMLElement>('.gar').forEach(b => { b.onclick = garageScreen; });
$('mute').onclick = e => {
  sound.setMuted(!sound.muted);
  (e.target as HTMLElement).textContent = sound.muted ? 'Sound off' : 'Sound on';
  (e.target as HTMLElement).blur();
};
document.addEventListener('click', e => {
  (e.target as HTMLElement).closest('button')?.blur();
});
document.querySelectorAll<HTMLElement>('[data-b]').forEach(e => {
  e.onclick = () => applyBiome(e.dataset.b as BiomeKey);
});
document.querySelectorAll<HTMLElement>('[data-o]').forEach(b => {
  b.onclick = () => {
    const k = b.dataset.o as OptionKey;
    opts[k] = !opts[k];
    try { localStorage.setItem('matus-racing-' + k, opts[k] ? 'on' : 'off'); } catch { /* ignore */ }
    renderOptions(mode, opts);
    reset();
  };
});
document.querySelectorAll<HTMLElement>('[data-m]').forEach(b => {
  b.onclick = () => {
    mode = b.dataset.m as GameMode;
    best = 0;
    try {
      localStorage.setItem('matus-racing-mode', mode);
      best = +(localStorage.getItem('matus-racing-best-' + mode) ?? 0) || 0;
    } catch { /* ignore */ }
    renderOptions(mode, opts);
    reset();
  };
});

renderOptions(mode, opts);
applyBiome(biomeKey);
void garage.pick(0);

