import * as THREE from 'three';
import { R, SKIES, type Biome, type BiomeKey } from './config';
import type { Chunk } from './terrain';

interface Cloud {
  m: THREE.Mesh;
  t: THREE.Texture;
  z: number;
  f: number;
  v: number;
}

const RIDGE = [[-28, -11, 7], [-52, -11, 12], [-82, -10, 22], [-115, -8, 36]];

const mod = (v: number, m: number): number => (v % m + m) % m;
const pickOf = <T>(a: T[]): T => a[Math.random() * a.length | 0];
const rand = (n: number): number => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const mat = (o: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial =>
  new THREE.MeshStandardMaterial({ roughness: .95, ...o });

export interface SceneryFrame {
  T: number;
  dt: number;
  cam: THREE.Vector3;
  lx: number;
  ly: number;
  fov: number;
  alt: number;
  camera: THREE.PerspectiveCamera;
  state: string;
  playerX: number;
  chunks: Map<number, Chunk>;
}

export class Scenery {
  private B: Biome;
  private biomeKey: BiomeKey;
  private readonly clouds: Cloud[];
  private readonly vortex: THREE.Mesh;
  private readonly skyU = {
    t: { value: 0 },
    cx: { value: 0 },
    asp: { value: 1 },
    top: { value: new THREE.Color() },
    mid: { value: new THREE.Color() },
    low: { value: new THREE.Color() },
    glow: { value: new THREE.Color() },
    sunP: { value: new THREE.Vector2() },
  };
  private readonly flakes: [number, number, number][];
  private readonly snow: THREE.Points;
  private readonly ridges: THREE.Mesh[];
  private readonly pines: THREE.InstancedMesh;
  private readonly rocks: THREE.InstancedMesh;
  private readonly walls: THREE.InstancedMesh;
  private readonly roofs: THREE.InstancedMesh;
  private readonly dum = new THREE.Object3D();
  private readonly col = new THREE.Color();
  private wk: number | null = null;
  private readonly mist: THREE.Sprite[];
  private readonly leaves: THREE.InstancedMesh;
  private readonly rim: THREE.DirectionalLight;

  private pics: (Promise<{ a: number; m: THREE.MeshBasicMaterial } | null> | undefined)[] = [];
  private bag: number[] = [];
  private seen: Record<number, number> = {};

  constructor(
    private readonly scene: THREE.Scene,
    private readonly maxAniso: number,
    private readonly wind: { value: number },
    private readonly dot: THREE.Texture,
    private readonly sun: THREE.DirectionalLight,
    windBiome: BiomeKey,
    biome: Biome,
  ) {
    this.biomeKey = windBiome;
    this.B = biome;
    const tex = (w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, repeat = true): THREE.CanvasTexture => {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      draw(c.getContext('2d')!, w, h);
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = maxAniso;
      return t;
    };

    this.clouds = ([[-130, .55, .002], [-121, .25, .0035]] as [number, number, number][]).map(([z, f, v]) => {
      const t = tex(1024, 256, (g, w) => {
        for (let i = 0; i < 24; i++) {
          const x = Math.random() * w, y = 70 + Math.random() * 120;
          for (let p = 0; p < 20; p++) {
            const px = x + Math.random() * 150 - 75, py = y + Math.random() * 22 - 11, r = 8 + Math.random() * 24;
            const col = py > y + 3 ? '#a9bfe0' : '#ffffff';
            for (const o of [-w, 0, w]) {
              g.save();
              g.translate(px + o, py);
              g.scale(2.8, p % 4 ? .7 : .3);
              const a = g.createRadialGradient(0, 0, 0, 0, 0, r);
              a.addColorStop(0, col + '40');
              a.addColorStop(1, col + '00');
              g.fillStyle = a;
              g.fillRect(-r, -r, r * 2, r * 2);
              g.restore();
            }
          }
        }
      });
      t.repeat.x = 1.4;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(600, 130), new THREE.MeshBasicMaterial({
        map: t, transparent: true, fog: false, depthWrite: false,
      }));
      scene.add(m);
      return { m, t, z, f, v };
    });
    this.clouds.forEach((c, i) => { c.m.renderOrder = -13 + i; });

    this.vortex = new THREE.Mesh(new THREE.PlaneGeometry(130, 130), new THREE.MeshBasicMaterial({
      transparent: true, fog: false, depthWrite: false,
      map: tex(1024, 1024, g => {
        for (let k = 0; k < 5; k++) {
          for (let i = 0; i < 90; i++) {
            const t = i / 90, q = k * 1.257 + t * 4.5;
            const x = 512 + Math.cos(q) * (20 + t * 420), y = 512 + Math.sin(q) * (20 + t * 420);
            const r = 25 + t * 60;
            const a = g.createRadialGradient(x, y, 0, x, y, r);
            a.addColorStop(0, `rgba(255,255,255,${.09 * (1 - t)})`);
            a.addColorStop(1, 'rgba(255,255,255,0)');
            g.fillStyle = a;
            g.fillRect(x - r, y - r, r * 2, r * 2);
          }
        }
      }, false),
    }));
    this.vortex.renderOrder = -14;
    scene.add(this.vortex);

    const skyU = this.skyU;
    skyU.t = wind;
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      uniforms: skyU,
      depthWrite: false,
      depthTest: false,
      vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `uniform float t,cx,asp;uniform vec3 top,mid,low,glow;uniform vec2 sunP;varying vec2 v;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int k=0;k<5;k++){s+=a*n(p);p*=2.03;a*=.5;}return s;}
void main(){vec3 c=mix(low,mid,smoothstep(.15,.55,v.y));c=mix(c,top,smoothstep(.55,1.,v.y));
float d=length((v-sunP)*vec2(asp,1.));c+=glow*(exp(-d*5.)*.3+exp(-d*16.)*.4);c=mix(c,vec3(1.),smoothstep(.04,.032,d));
for(int k=0;k<2;k++){float z=float(k);vec2 p=vec2(v.x*asp*(2.5+z*2.)+t*(.015+z*.02)+cx*(.002+z*.003),v.y*(7.+z*4.));
float a=smoothstep(.5,.78,fbm(p))*smoothstep(.3,.65,v.y),l=clamp((fbm(p)-fbm(p+vec2(0,.35)))*4.+.5,0.,1.);c=mix(c,mix(mid*.85,mix(vec3(1.),glow,.25),l),a*(.75-z*.25));}
gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
}`,
    }));
    sky.frustumCulled = false;
    sky.renderOrder = -100;
    scene.add(sky);

    this.flakes = Array.from({ length: 600 }, () => [Math.random() * 90, Math.random() * 45, Math.random() * 32 - 20]);
    this.snow = new THREE.Points(
      new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(1800), 3)),
      new THREE.PointsMaterial({ map: dot, size: .28, transparent: true, depthWrite: false }),
    );
    this.snow.frustumCulled = false;
    scene.add(this.snow);

    const ridgeM = mat({ vertexColors: true, flatShading: true, side: THREE.DoubleSide });
    this.ridges = RIDGE.map(() => {
      const g = new THREE.BufferGeometry(), ix: number[] = [];
      for (let i = 0; i < 160; i++) {
        for (let j = 0; j < 2; j++) {
          const a = i * 3 + j;
          ix.push(a, a + 1, a + 3, a + 1, a + 4, a + 3);
        }
      }
      g.setIndex(ix);
      for (const k of ['position', 'color']) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(1449), 3));
      const m = new THREE.Mesh(g, ridgeM);
      m.frustumCulled = false;
      scene.add(m);
      return m;
    });

    const inst = (g: THREE.BufferGeometry, c: string, n: number): THREE.InstancedMesh => {
      const m = new THREE.InstancedMesh(g, mat({ color: c, flatShading: true }), n);
      m.frustumCulled = false;
      scene.add(m);
      return m;
    };
    this.pines = inst(new THREE.LatheGeometry(
      [[.15, 0], [.15, .6], [1, .6], [.4, 1.5], [.75, 1.5], [.25, 2.4], [.5, 2.4], [0, 3.4]]
        .map(p => new THREE.Vector2(...p as [number, number])), 8), '#fff', 500);
    this.rocks = inst(new THREE.DodecahedronGeometry(1), '#8b8b86', 400);
    this.walls = inst(new THREE.BoxGeometry(), '#8a5a3a', 60);
    this.roofs = inst(new THREE.ConeGeometry(.75, 1, 4).rotateY(R / 2), '#a8422f', 40);

    this.mist = Array.from({ length: 14 }, () => {
      const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, transparent: true, opacity: .45, depthWrite: false }));
      o.scale.set(50, 9, 1);
      scene.add(o);
      return o;
    });
    this.rim = new THREE.DirectionalLight('#ffc36a', 1.4);
    this.rim.position.set(12, 8, -14);
    scene.add(this.rim);

    this.leaves = new THREE.InstancedMesh(
      new THREE.CircleGeometry(.17, 5),
      new THREE.MeshBasicMaterial({ color: '#e6a436', side: THREE.DoubleSide }),
      45,
    );
    this.leaves.frustumCulled = false;
    scene.add(this.leaves);

    this.applyBiome(windBiome, biome);
  }

  private pic(n: number): Promise<{ a: number; m: THREE.MeshBasicMaterial } | null> {
    return this.pics[n] ??= this.loadPic(n + 1);
  }

  private loadPic(n: number): Promise<{ a: number; m: THREE.MeshBasicMaterial } | null> {
    const url = './sky' + n + '.webp';
    return new Promise(done => {
      new THREE.TextureLoader().load(url, t => {
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = this.maxAniso;
        done({ a: t.image.width / t.image.height, m: new THREE.MeshBasicMaterial({ map: t, transparent: true, fog: false, depthWrite: false }) });
      }, undefined, e => {
        console.error('onError: could not load ' + url, e);
        done(null);
      });
    });
  }

  private nextPic(): number {
    if (!this.bag.length) {
      this.bag = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
      for (let i = 9; i > 0; i--) {
        const j = Math.random() * (i + 1) | 0;
        [this.bag[i], this.bag[j]] = [this.bag[j], this.bag[i]];
      }
    }
    return this.bag.pop()!;
  }

  private showPic(m: THREE.Mesh): void {
    m.userData.done = true;
    const idx = this.seen[m.userData.slot] ??= this.nextPic();
    this.pic(idx).then(p => {
      if (!p) return;
      m.material = p.m;
      const w = Math.min(5, 5 * p.a) * (m.userData.big ? 2.5 : 1.5);
      m.scale.set(w, w / p.a, 1);
      m.visible = true;
    });
  }

  resetPictures(): void {
    this.seen = {};
  }

  paintSky(): void {
    const a = pickOf(SKIES[this.biomeKey]);
    (['top', 'mid', 'low', 'glow'] as const).forEach((k, i) => this.skyU[k].value.set(a[i]));
    this.skyU.sunP.value.set(.6 + Math.random() * .25, .72 + Math.random() * .14);
    for (const c of this.clouds) {
      (c.m.material as THREE.MeshBasicMaterial).color.set(a[3]).lerp(new THREE.Color('#fff'), .55);
    }
  }

  applyBiome(k: BiomeKey, B: Biome): void {
    this.biomeKey = k;
    this.B = B;
    this.scene.fog!.color.set(B.fog);
    const snowMat = this.snow.material as THREE.PointsMaterial;
    snowMat.color.set(B.snow ? '#fff' : '#ffdf6a');
    snowMat.size = B.snow ? .28 : .17;
    this.leaves.visible = !B.snow;
    this.rim.color.set(B.rim);
    this.sun.color.set(B.snow ? '#e6efff' : '#ffe6b8');
    this.mist.forEach(m => m.material.color.set(B.fog));
    this.wk = null;
  }

  private rn(x: number, n: number): number {
    return [[38, .7], [13, .22], [5, .08]].reduce((s, [w, a]) => {
      const i = Math.floor(x / w), f = x / w - i, p = rand(i + n * 99), q = rand(i + 1 + n * 99);
      return s + a * (p + (q - p) * f * f * (3 - 2 * f));
    }, 0);
  }

  private ry(x: number, n: number): number {
    return RIDGE[n][1] + this.rn(x, n) * RIDGE[n][2];
  }

  private put(m: THREE.InstancedMesh, x: number, y: number, z: number, sx: number, sy = sx, sz = sx): void {
    this.dum.position.set(x, y, z);
    this.dum.scale.set(sx, sy, sz);
    this.dum.rotation.set(0, 0, 0);
    this.dum.updateMatrix();
    m.setMatrixAt(m.count++, this.dum.matrix);
  }

  private backdrop(camX: number): void {
    const k = Math.round(camX / 32);
    if (k === this.wk) return;
    this.wk = k;
    const c = k * 32, all = [this.pines, this.rocks, this.walls, this.roofs];
    const B = this.B;
    for (const m of all) m.count = 0;
    (this.pines.material as THREE.MeshStandardMaterial).color.set(B.tree[2]);
    this.ridges.forEach((m, n) => {
      const p = m.geometry.attributes.position as THREE.BufferAttribute;
      const q = m.geometry.attributes.color as THREE.BufferAttribute;
      const z = RIDGE[n][0];
      for (let i = 0; i <= 160; i++) {
        const x = c + (i - 80) * 4, y = this.ry(x, n);
        ([ [y, z], [y - 7, z + 5], [-600, z + 6] ] as [number, number][]).forEach(([h, d], j) => {
          p.setXYZ(i * 3 + j, x, h, d);
          this.col.set(!j && (B.snow || n > 2) && this.rn(x, n) > .55 ? '#fff' : B.ridge[n]);
          q.setXYZ(i * 3 + j, this.col.r, this.col.g, this.col.b);
        });
      }
      p.needsUpdate = q.needsUpdate = true;
      m.geometry.computeVertexNormals();
      if (n < 3) {
        for (let j = (c - 240) / 4; j < (c + 240) / 4; j++) {
          const v = rand(j * 3.7 + n * 51), x = j * 4 + v * 3;
          if (this.rn(x * 2.3, n + 7) > .5) this.put(this.pines, x, this.ry(x, n) - 2.4, z + 1.6, 1 + v * .7);
          else if (v < .14) this.put(this.rocks, x, this.ry(x, n) - 1.6, z + 1.4, .8 + v * 9, .7 + v * 6);
        }
      }
    });
    for (let j = Math.floor((c - 200) / 70); j < (c + 200) / 70; j++) {
      const x = j * 70 + rand(j * 9.1) * 30, n = j & 1, z = RIDGE[n][0] + 1.2, y = this.ry(x, n) - 1.5;
      if (j % 3) {
        this.put(this.walls, x, y + 1.2, z, 4, 2.6, 3);
        this.put(this.roofs, x, y + 3.4, z, 4, 2, 3.2);
      } else {
        this.put(this.walls, x, y + 3, z, .9, 7, .9);
        this.put(this.walls, x, y + 7, z, 2.8, 1.8, 2.8);
        this.put(this.roofs, x, y + 8.6, z, 3, 1.5, 3);
      }
    }
    for (const m of all) m.instanceMatrix.needsUpdate = true;
  }

  frameUpdate(f: SceneryFrame): void {
    const { T, dt, cam, lx, ly, fov, alt, camera, state, playerX, chunks } = f;
    this.skyU.cx.value = cam.x;
    this.skyU.asp.value = camera.aspect;
    this.backdrop(cam.x);
    this.mist.forEach((o, i) => {
      const px = cam.x + mod(i * 37 + T * 1.5 - cam.x, 280) - 140;
      o.position.set(px, -7 + Math.sin(px * .05 + i) * 2, -16 - (i % 3) * 20);
    });
    for (let i = 0; i < 45; i++) {
      this.dum.position.set(
        cam.x + mod(i * 17.3 + T * 1.3 + Math.sin(T + i) - cam.x, 60) - 36,
        cam.y - 20 + mod(i * 7.9 - T * 1.6 - cam.y, 30),
        mod(i * 3.1, 14) - 9);
      this.dum.scale.setScalar(1);
      this.dum.rotation.set(T * 2 + i, T + i, i);
      this.dum.updateMatrix();
      this.leaves.setMatrixAt(i, this.dum.matrix);
    }
    this.leaves.instanceMatrix.needsUpdate = true;

    const at = (z: number): [number, number, number] => {
      const k = (cam.z - z) / cam.z;
      return [cam.x + (lx - cam.x) * k, cam.y + (ly - cam.y) * k, (cam.z - z) * Math.tan(fov * Math.PI / 360)];
    };
    {
      const [x, y, h] = at(-135);
      this.vortex.position.set(x + h * .6 + Math.sin(T * .11) * 5, y + h * .5 - alt * .04, -135);
      this.vortex.rotation.z = -T * .05;
    }
    for (const c of this.clouds) {
      const [x, y, h] = at(c.z);
      c.m.position.set(x, y + c.f * h, c.z);
      c.t.offset.x = T * c.v + cam.x * .0006;
    }
    {
      const a = this.snow.geometry.attributes.position as THREE.BufferAttribute;
      this.flakes.forEach(([x, y, z], i) => a.setXYZ(
        i,
        cam.x + mod(x + Math.sin(T + i) - cam.x, 90) - 55,
        cam.y - 30 + mod(y - T * (this.B.snow ? 3 : .35) - cam.y, 45),
        z));
      a.needsUpdate = true;
    }
    {
      const [cx, cy, hh] = at(-1.2), hw = hh * camera.aspect, k = 1 - Math.exp(-dt * 5);
      for (const c of chunks.values()) {
        for (const m of c.pics || []) {
          m.quaternion.copy(camera.quaternion);
          if (state !== 'play') continue;
          const u = m.userData;
          if (!u.done) {
            if (m.position.x > playerX && Math.abs(cam.x - playerX) < 60 && Math.abs(m.position.x - cx) < hw) {
              this.showPic(m);
              u.t = 0;
              u.ox = m.position.x - cx;
              u.oy = m.position.y - cy;
            }
          } else if (u.t < 2) {
            u.t += dt;
            const mx = Math.max(0, hw - m.scale.x / 2 - .5), my = Math.max(0, hh - m.scale.y / 2 - .5);
            u.ox += (Math.max(-mx, Math.min(mx, u.ox)) - u.ox) * k;
            u.oy += (Math.max(Math.min(1.5, my), Math.min(my, u.oy)) - u.oy) * k;
            m.position.set(cx + u.ox, cy + u.oy, -1.2);
          }
        }
      }
    }
  }
}
