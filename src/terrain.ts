import * as THREE from 'three';
import { R, TUNE, type Biome, type GameMode } from './config';
import { CH, Heights, bump } from './heights';
import { barkTexture, biomeTextures, logEndTexture, markerTexture, rampTexture, roughnessTexture } from './textures';
import { treeTiers } from './tree';
import { mat, pickOf, rand } from './util';

export interface WorldEnv {
  biome: Biome;
  mode: GameMode;
  options: { sky: boolean; drunk: boolean };
  spawnDog(): THREE.Group;
}

export interface WorldItem {
  x: number;
  ring?: boolean;
  bottle?: boolean;
  fuel?: boolean;
  r?: number;
  level?: number;
  o: THREE.Mesh;
}

export interface Chunk {
  g: THREE.Group;
  logs: { x: number; y: number }[];
  items: WorldItem[];
  pics?: THREE.Mesh[];
  ramp?: number;
  owned?: { dispose(): void }[];
}

type StripPoint = [number, number, number?];

export class World extends Heights {
  readonly chunks = new Map<number, Chunk>();

  private readonly tier: THREE.BufferGeometry[];
  private readonly grass: THREE.MeshStandardMaterial;
  private readonly lip: THREE.MeshStandardMaterial;
  private readonly rock: THREE.MeshStandardMaterial;
  private readonly fringe: THREE.MeshStandardMaterial;
  private readonly greens: THREE.MeshStandardMaterial[];
  private readonly snowM: THREE.MeshStandardMaterial;
  private readonly trunkG: THREE.CylinderGeometry;
  private readonly trunkM: THREE.MeshStandardMaterial;
  private readonly bark: THREE.MeshStandardMaterial;
  private readonly endM: THREE.MeshStandardMaterial;
  private readonly barkT: THREE.Texture;
  private readonly roughT: THREE.Texture;
  private readonly waterM: THREE.ShaderMaterial;
  private readonly waterG: THREE.BufferGeometry;
  private readonly waterF: THREE.BufferGeometry;
  private readonly ringG: THREE.TorusGeometry;
  private readonly ringM: THREE.MeshStandardMaterial;
  private readonly picG: THREE.PlaneGeometry;
  private readonly logG: THREE.CylinderGeometry;
  private readonly canRed: THREE.MeshStandardMaterial;
  private readonly canBlue: THREE.MeshStandardMaterial;
  private readonly boxG: THREE.BoxGeometry;
  private readonly handleG: THREE.BoxGeometry;
  private readonly capG: THREE.CylinderGeometry;
  private readonly rampM: THREE.MeshStandardMaterial;
  private readonly lipG: THREE.BoxGeometry;
  private readonly lipM: THREE.MeshStandardMaterial;
  private readonly bottleG: THREE.LatheGeometry;
  private readonly labelG: THREE.CylinderGeometry;
  private readonly corkG: THREE.CylinderGeometry;
  private readonly labelM: THREE.MeshStandardMaterial;
  private bottleM?: THREE.MeshStandardMaterial;
  private readonly bladeG: THREE.BufferGeometry;
  private readonly bladeM: THREE.MeshStandardMaterial;
  private readonly driftG: THREE.SphereGeometry;
  private readonly postG: THREE.BoxGeometry;

  constructor(
    private readonly scene: THREE.Scene,
    private readonly maxAniso: number,
    private readonly wind: { value: number },
    private readonly envMap: THREE.Texture,
    private readonly env: WorldEnv,
  ) {
    super();
    this.barkT = barkTexture(maxAniso);
    this.bark = mat({ map: this.barkT, bumpMap: this.barkT, bumpScale: 2 });
    this.endM = mat({ map: logEndTexture(maxAniso) });
    this.roughT = roughnessTexture(maxAniso);
    this.bark.roughnessMap = this.roughT;

    this.grass = mat({});
    this.lip = mat({ side: THREE.DoubleSide });
    this.rock = mat({ bumpScale: 4 });
    this.fringe = mat({ alphaTest: .5, side: THREE.DoubleSide });

    this.tier = treeTiers();
    this.greens = [0, 1, 2].map(() => mat({ vertexColors: true, side: THREE.DoubleSide }));
    this.snowM = mat({ color: '#f4faff', side: THREE.DoubleSide });
    this.trunkG = new THREE.CylinderGeometry(.24, .42, 3, 10);
    this.trunkM = mat({ map: this.barkT, bumpMap: this.barkT, bumpScale: 3, color: '#b89880' });

    const windUniform = this.wind;
    this.waterM = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: { t: windUniform },
      vertexShader: `uniform float t;varying vec3 w;varying float e;void main(){e=(.5-abs(uv.x-.5))*length(modelMatrix[0].xyz);vec4 q=modelMatrix*vec4(position,1.);q.y+=.07*sin(q.x*1.6+t*3.)+.05*sin(q.z*3.-t*2.3);w=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}`,
      fragmentShader: `uniform float t;varying vec3 w;varying float e;void main(){float r=sin(w.x*3.+t*2.+sin(w.z*4.))*sin(w.z*5.-t*1.7+w.x);vec3 c=mix(vec3(.02,.2,.4),vec3(.45,.75,.92),pow(abs(r),3.)*.8+.12);float f=smoothstep(1.2,0.,e+.25*sin(w.z*7.+t*4.));gl_FragColor=vec4(mix(c,vec3(1.),f),.8+f*.2);
#include <colorspace_fragment>
}`,
    });
    this.waterG = new THREE.PlaneGeometry(1, 6.35, 160, 6).rotateX(-R);
    this.waterF = new THREE.PlaneGeometry(1, 2.7);

    this.logG = new THREE.CylinderGeometry(.45, .45, 4.8, 14);
    this.canRed = mat({ color: '#e03524', roughness: .4 });
    this.canBlue = mat({ color: '#1ea7ff', emissive: '#0a5aa0' });
    this.boxG = new THREE.BoxGeometry(.8, 1, .45);
    this.handleG = new THREE.BoxGeometry(.45, .2, .15);
    this.capG = new THREE.CylinderGeometry(.35, .35, 1.1, 12);

    this.ringG = new THREE.TorusGeometry(2.5, .4, 12, 48);
    this.ringM = mat({ color: '#ffd22e', emissive: '#ff9a00', emissiveIntensity: .9, fog: false, metalness: .4, roughness: .3 });
    this.picG = new THREE.PlaneGeometry(1, 1);

    this.rampM = mat({ side: THREE.DoubleSide, map: rampTexture(maxAniso) });
    this.lipG = new THREE.BoxGeometry(.35, .18, 4.9);
    this.lipM = mat({ color: '#ffd21f', emissive: '#6a4a00' });

    this.bottleG = new THREE.LatheGeometry(
      [[0, 0], [.45, 0], [.52, .12], [.52, 1.15], [.2, 1.6], [.17, 2.05], [.23, 2.1], [0, 2.12]]
        .map(([x, y]) => new THREE.Vector2(x, y - 1)), 24);
    this.labelG = new THREE.CylinderGeometry(.535, .535, .5, 24, 1, true);
    this.corkG = new THREE.CylinderGeometry(.2, .2, .18, 12);
    this.labelM = mat({ color: '#f1e2b8' });

    this.bladeG = new THREE.BufferGeometry().setAttribute(
      'position', new THREE.Float32BufferAttribute([-.07, 0, 0, .07, 0, 0, 0, .55, 0], 3));
    this.bladeG.computeVertexNormals();
    const windRef = this.wind;
    this.bladeM = mat({ side: THREE.DoubleSide });
    this.bladeM.onBeforeCompile = o => {
      o.uniforms.wind = windRef;
      o.vertexShader = 'uniform float wind;\n' + o.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\ntransformed.x+=sin(wind*2.+instanceMatrix[3].x*.7)*.18*position.y;');
    };
    this.driftG = new THREE.SphereGeometry(1, 14, 8);
    this.postG = new THREE.BoxGeometry(.18, 1.1, .18);
  }

  protected get mode(): GameMode {
    return this.env.mode;
  }

  applyBiome(b: Biome): void {
    const t = b.t ??= biomeTextures(b, this.maxAniso);
    this.grass.map = this.lip.map = t.grass;
    this.lip.color.set(b.lip);
    this.rock.map = this.rock.bumpMap = t.soil;
    this.fringe.map = t.fringe;
    this.greens.forEach((m, i) => m.color.set(b.tree[i]));
    this.rock.roughnessMap = this.grass.roughnessMap = this.roughT;
    this.grass.bumpMap = this.lip.bumpMap = t.grass;
  }

  private strip(x0: number, a: StripPoint, b: StripPoint, m: THREE.Material, su = 6, sv = 6, flat = false): THREE.Mesh {
    const p: number[] = [], uv: number[] = [], ix: number[] = [], n = 64;
    for (let i = 0; i <= n; i++) {
      const x = x0 + CH * i / n;
      for (const f of [a, b]) {
        const [dy, z, abs] = f;
        const y = (abs ? 0 : this.H(x)) + dy;
        p.push(x, y, z);
        uv.push(x / su, flat ? (f === b ? 1 : 0) : (a[1] === b[1] ? y : z) / sv);
      }
      if (i < n) {
        const k = i * 2;
        ix.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(ix);
    g.computeVertexNormals();
    const s = new THREE.Mesh(g, m);
    s.receiveShadow = true;
    s.userData.own = true;
    return s;
  }

  private add(g: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material | THREE.Material[], x: number, y: number, z: number): THREE.Mesh {
    const o = new THREE.Mesh(geo, m);
    o.position.set(x, y, z);
    o.castShadow = o.receiveShadow = true;
    g.add(o);
    return o;
  }

  private tree(n: number): THREE.Group {
    const t = new THREE.Group();
    t.userData.sway = n;
    this.add(t, this.trunkG, this.trunkM, 0, 1.35, 0);
    this.tier.forEach((q, j) => {
      const y = 3 + j * .52;
      this.add(t, q, this.greens[n % 3], 0, y, 0).rotation.y = j;
      if (this.env.biome.snow) {
        const radius = (q as THREE.ConeGeometry).parameters.radius;
        const c = this.add(t, q, this.snowM, 0, y + radius * .22, 0);
        c.scale.setScalar(.7);
        c.rotation.y = j;
      }
    });
    return t;
  }

  private rampMesh(r: number, g: THREE.Group): void {
    for (const side of [false, true]) {
      const p: number[] = [], uv: number[] = [], ix: number[] = [];
      for (let i = 0; i <= 38; i++) {
        const d = i / 4, x = r + d, h = this.H(x), y = h + bump(d) + .04;
        if (side) p.push(x, h - .2, 2.4, x, y, 2.4);
        else p.push(x, y, 2.4, x, y, -2.4);
        uv.push(d / 2, 0, d / 2, side ? 1 : 2);
        if (i < 38) {
          const k = i * 2;
          ix.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
        }
      }
      const q = new THREE.BufferGeometry();
      q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      q.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      q.setIndex(ix);
      q.computeVertexNormals();
      this.add(g, q, this.rampM, 0, 0, 0).userData.own = true;
    }
    this.add(g, this.lipG, this.lipM, r + 7, this.H(r + 7) + 1.82, 0);
  }

  private decorate(i: number, c: Chunk, g: THREE.Group): void {
    const x0 = i * CH;
    const { mode, options } = this.env;
    if (mode === 'trick' && i > 1) {
      for (let j = 0; j < 2; j++) {
        const q = i * 7.7 + j * 91 + this.seed;
        if (rand(q) >= .75) continue;
        const u = rand(q + 1), k = u < .6 ? 1 : u < .82 ? 1.5 : u < .96 ? 2 : 2.5;
        const r = 3.4 * k, level = rand(q + 2) < .35 ? r + 5 + rand(q + 3) * 14 : 50 + 10 * (rand(q + 3) * 5 | 0);
        const x = x0 + 4 + j * 20 + rand(q + 4) * 12;
        const o = this.add(g, this.ringG, this.ringM, x, this.H(x) + level, 0);
        o.castShadow = false;
        o.scale.setScalar(k);
        c.items.push({ x, ring: true, r, level: Math.round(level), o });
      }
    }
    for (let n = Math.max(1, Math.ceil((x0 + 200) / 350)); options.sky && n * 350 - 200 < x0 + CH; n++) {
      const x = n * 350 - 200 + rand(n * 5.7 + this.seed) * 40 - 20;
      const m = new THREE.Mesh(this.picG);
      m.visible = false;
      m.renderOrder = 5;
      const h = 11 + rand(n * 3.3 + this.seed) * 29;
      m.position.set(x, this.H(x) + h, -1.2);
      m.userData.big = h > 24;
      m.userData.slot = n;
      g.add(m);
      (c.pics ??= []).push(m);
    }
    if (i > 2 && !c.logs.length && !this.inPool(x0 + 20, 60) && rand(i * 6.1 + this.seed) < .3) {
      c.ramp = x0 + 10 + rand(i + this.seed + 7) * 6;
      this.rampMesh(c.ramp, g);
    }
    if (options.drunk && i > 3 && !this.inPool(x0 + 28, 6) && rand(i * 8.9 + this.seed) < .07) {
      const x = x0 + 28;
      this.bottleM ??= new THREE.MeshStandardMaterial({
        color: '#7a3f10', roughness: .12, metalness: .35, emissive: '#2c1300', envMap: this.envMap,
      });
      const o = this.add(g, this.bottleG, this.bottleM, x, this.H(x) + 1.3, 0);
      this.add(o, this.labelG, this.labelM, 0, -.4, 0);
      this.add(o, this.corkG, this.lipM, 0, 1.18, 0);
      c.items.push({ x, bottle: true, o });
    }
    if (i > 0 && i % 25 === 0) {
      const x = i * CH, y = this.H(x);
      const m = new THREE.MeshBasicMaterial({ color: '#ffe14a', transparent: true, opacity: .7, fog: false, depthWrite: false, side: THREE.DoubleSide });
      const a = new THREE.Mesh(new THREE.PlaneGeometry(.7, 220), m);
      const b = new THREE.Mesh(new THREE.PlaneGeometry(1, 6.4).rotateX(-R), m);
      a.position.set(x, y + 107, -3);
      b.position.set(x, y + .15, 0);
      g.add(a, b);
      a.userData.own = b.userData.own = true;
      const t = markerTexture(x + 'm');
      const l = new THREE.SpriteMaterial({ map: t, fog: false });
      // Marker materials are unique per chunk, so drop() has to free them.
      (c.owned ??= []).push(m, l, t);
      for (const h of [7, 30, 60, 90]) {
        const n = new THREE.Sprite(l);
        n.scale.set(6, 2.25, 1);
        n.position.set(x, y + h, -2.8);
        g.add(n);
      }
    }
    {
      const w = this.site(x0 + 20);
      if (w !== null && this.width(w) > 20) {
        const x = w - this.width(w) / 2 - 40;
        if (Math.floor(x / CH) === i) {
          const o = this.add(g, this.capG, this.canBlue, x, this.H(x) + 1.4, 0);
          o.scale.setScalar(1.5);
          c.items.push({ x, o });
        }
      }
    }
    if (i > 0 && i % 10 === 0) {
      const x = this.inPool(x0 + 1, 4) ? this.site(x0)! + this.width(x0) / 2 + 6 : x0 + 1;
      const d = this.env.spawnDog();
      d.position.set(x, this.H(x) - .1, -1.9);
      d.rotation.y = TUNE.dogYaw;
      g.add(d);
      const t = this.tree(i);
      t.position.set(x - 3.8, this.H(x - 3.8) - .03, -2.5);
      t.scale.setScalar(.7);
      g.add(t);
    }
  }

  private turf(x0: number, g: THREE.Group, i: number): void {
    const B = this.env.biome;
    const m = new THREE.InstancedMesh(this.bladeG, this.bladeM, TUNE.blades);
    const dum = new THREE.Object3D(), col = new THREE.Color();
    for (let k = 0; k < TUNE.blades; k++) {
      const back = k < TUNE.blades * .7, x = x0 + Math.random() * CH;
      dum.position.set(x, this.inPool(x, 1) ? -999 : this.H(x) - .03, back ? -1.7 - Math.random() * 1.3 : 2.6 + Math.random() * .4);
      dum.scale.set(1, back ? .5 + Math.random() : .25 + Math.random() * .3, 1);
      dum.rotation.set(0, Math.random() - .5, 0);
      dum.updateMatrix();
      m.setMatrixAt(k, dum.matrix);
      m.setColorAt(k, col.set(pickOf(B.blades)));
    }
    g.add(m);
    for (let x = x0 + 2; x < x0 + CH; x += 4) {
      if (Math.floor(x / 60) % 2 === 0 && !this.inPool(x, 2)) this.add(g, this.postG, this.trunkM, x, this.H(x) + .5, -2.9);
    }
    if (B.snow) {
      for (let k = 0; k < 5; k++) {
        const x = x0 + rand(i * 4.4 + k + this.seed) * CH;
        if (!this.inPool(x, 3)) this.add(g, this.driftG, this.snowM, x, this.H(x) - .1, -2.5).scale.set(1.8, .45, .7);
      }
    }
  }

  private makeChunk(i: number): void {
    const x0 = i * CH, g = new THREE.Group();
    const c: Chunk = { g, logs: [], items: [] };
    const { mode } = this.env;
    g.add(
      this.strip(x0, [0, 3], [0, -3], this.grass),
      this.strip(x0, [-.25, 3.3], [0, 3], this.lip),
      this.strip(x0, [-.75, 3], [-.25, 3.3], this.lip),
      this.strip(x0, [-45, 3, 1], [-.7, 3], this.rock, 14, 14),
      this.strip(x0, [-1.25, 3.12], [-.35, 3.31], this.fringe, 4, 1, true),
      this.strip(x0, [.5, -3.05], [-.05, -2.95], this.fringe, 4, 1, true),
      this.strip(x0, [-3, -3.1], [0, -3], this.lip),
    );
    for (let k = 0; k < 5; k++) {
      const x = x0 + k * 8 + rand(i + k * 31 + this.seed) * 6;
      if (rand(i * 9 + k + this.seed) < .45 || this.inPool(x, 3) || Math.abs(x) < 13 || Math.abs(x - Math.round(x / 400) * 400) < 5) continue;
      const t = this.tree(i + k + 3000);
      t.position.set(x, this.H(x) - .03, -2.5);
      t.scale.setScalar(.6 + rand(i * 3 + k) * .6);
      g.add(t);
    }
    const w = this.site(x0 + 20);
    if (w !== null && Math.floor(w / CH) === i) {
      const y = this.H0(w) - .9;
      for (const o of [this.add(g, this.waterG, this.waterM, w, y, .17), this.add(g, this.waterF, this.waterM, w, y - 1.35, 3.37)]) {
        o.castShadow = false;
        o.scale.x = this.width(w);
      }
    }
    if (i > 1 && rand(i * 5.3 + this.seed) < .4 && !this.inPool(x0 + 20, 45)) {
      const s = x0 + 8 + rand(i + this.seed) * 18;
      for (let k = 0; k < 4; k++) {
        const x = s + k * 1.7, y = this.H(x) - .18;
        c.logs.push({ x, y });
        const l = this.add(g, this.logG, [this.bark, this.endM, this.endM], x, y, .1);
        l.rotation.x = R;
      }
    }
    if (i > 0 && i % (mode === 'trick' ? TUNE.fuelEveryTrick : TUNE.fuelEveryDistance) === 0 && !this.inPool(x0 + 32, 6)) {
      const x = x0 + 32;
      const o = this.add(g, this.boxG, this.canRed, x, this.H(x) + 1.3, 0);
      c.items.push({ x, fuel: true, o });
      this.add(o, this.handleG, this.trunkM, 0, .6, 0);
    }
    if (i % (mode === 'trick' ? TUNE.boostEveryTrick : TUNE.boostEveryDistance) === 1 && !this.inPool(x0 + 4, 6)) {
      const x = x0 + 4;
      c.items.push({ x, o: this.add(g, this.capG, this.canBlue, x, this.H(x) + 1.4, 0) });
    }
    this.turf(x0, g, i);
    this.decorate(i, c, g);
    this.scene.add(g);
    this.chunks.set(i, c);
  }

  private drop(i: number): void {
    const c = this.chunks.get(i);
    if (!c) return;
    this.scene.remove(c.g);
    c.g.traverse(o => {
      const m = o as THREE.Mesh;
      if (m.userData.own) m.geometry.dispose();
      if ((m as THREE.InstancedMesh).isInstancedMesh) (m as THREE.InstancedMesh).dispose();
    });
    for (const r of c.owned ?? []) r.dispose();
    this.chunks.delete(i);
  }

  stream(x: number): void {
    const c = Math.floor(x / CH);
    for (let i = c - 3; i <= c + 3; i++) if (!this.chunks.has(i)) this.makeChunk(i);
    for (const i of this.chunks.keys()) if (Math.abs(i - c) > 3) this.drop(i);
  }

  regenerate(seed: number, pool0: number): void {
    this.seed = seed;
    this.pool0 = pool0;
    for (const i of [...this.chunks.keys()]) this.drop(i);
    this.stream(0);
  }

  spawnTree(n: number): THREE.Group {
    return this.tree(n);
  }
}
