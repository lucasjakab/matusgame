import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { CARS, type CarSpec } from './config';
import { $, toast, showLoading, hideLoading, setLoadingText } from './ui';

function disposeHolder(holder: THREE.Group, keep?: THREE.Texture): void {
  const textures = new Set<THREE.Texture>();
  const materials = new Set<THREE.Material>();
  holder.traverse(o => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    m.geometry.dispose();
    for (const mat of ([] as THREE.Material[]).concat(m.material)) materials.add(mat);
  });
  for (const mat of materials) {
    for (const v of Object.values(mat)) {
      if (v instanceof THREE.Texture && v !== keep) textures.add(v);
    }
    mat.dispose();
  }
  for (const t of textures) t.dispose();
}

export class CarGarage {
  readonly rig = new THREE.Group();
  sel = 0;
  car: CarSpec | null = null;
  spin = 0;
  loading = false;

  private lastGood = -1;
  private lastHolder: THREE.Group | null = null;
  private activeHolder: THREE.Group | null = null;
  private readonly cache: (Promise<THREE.Group> | undefined)[] = [];
  private readonly loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  private readonly dogModel: Promise<THREE.Group | null>;

  constructor(
    scene: THREE.Scene,
    private readonly envMap: THREE.Texture,
    private readonly onCarChanged: () => void,
  ) {
    scene.add(this.rig);
    this.dogModel = this.loader.loadAsync('./dog.glb').then(gl => {
      const m = gl.scene, h = new THREE.Group(), out = new THREE.Group();
      h.add(m);
      const b = new THREE.Box3().setFromObject(h), c = b.getCenter(new THREE.Vector3()), k = 2.3 / (b.max.y - b.min.y);
      h.scale.setScalar(k);
      h.position.set(-c.x * k, -b.min.y * k, -c.z * k);
      m.traverse(o => {
        if ((o as THREE.Mesh).isMesh) o.castShadow = o.receiveShadow = true;
      });
      out.add(h);
      return out;
    }).catch(e => {
      console.warn('dog.glb failed', e);
      return null;
    });
    this.buildCards();
  }

  private buildCards(): void {
    CARS.forEach((c, i) => {
      const b = document.createElement('button');
      b.className = 'card';
      const bar = (n: string, v: number): string => `${n}<div class="bar"><i style="width:${v * 100}%"></i></div>`;
      b.innerHTML = `<b style="background:${c.color}">${i + 1}</b>${c.name}<br>${bar('Speed', c.speed / 34)}${bar('Acceleration', c.acc / 24)}${bar('Suspension', c.susp / 1.35)}`;
      b.onclick = () => { void this.pick(i); };
      $('cards').append(b);
    });
  }

  spawnDog(): THREE.Group {
    const g = new THREE.Group();
    void this.dogModel.then(d => {
      if (d) g.add(d.clone());
    });
    return g;
  }

  private load(i: number): Promise<THREE.Group> {
    return this.cache[i] ??= this.loader.loadAsync(CARS[i].file, e => {
      if (i === this.sel) {
        setLoadingText('Loading ' + CARS[i].name + ' ' + (e.total ? Math.round(e.loaded / e.total * 100) + '%' : ''));
      }
    }).then(gl => {
      const m = gl.scene, w = new THREE.Group();
      w.add(m);
      w.rotation.y = CARS[i].rotationY;
      const holder = new THREE.Group();
      holder.add(w);
      let b = new THREE.Box3().setFromObject(holder);
      holder.scale.setScalar(4.4 / b.getSize(new THREE.Vector3()).x);
      b = new THREE.Box3().setFromObject(holder);
      const c = b.getCenter(new THREE.Vector3());
      holder.position.set(-c.x, -b.min.y - .8, -c.z);
      m.traverse(o => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        mesh.castShadow = mesh.receiveShadow = true;
        for (const x of ([] as THREE.Material[]).concat(mesh.material)) {
          if (!(x as THREE.MeshStandardMaterial).isMeshStandardMaterial) continue;
          const std = x as THREE.MeshStandardMaterial;
          std.envMap = this.envMap;
          std.envMapIntensity = 1.25;
          std.metalness = Math.min(std.metalness, .55);
          std.roughness = Math.max(std.roughness, .25);
          const color = std.color;
          if (std.map) color.multiplyScalar(1.15);
          else if (color.r + color.g + color.b < .15 && !std.transparent) color.addScalar(.025);
          // Transmission makes three.js render the scene a second time; plain alpha glass is far cheaper.
          const glass = std as THREE.MeshPhysicalMaterial;
          if (glass.transmission > 0) {
            glass.transmission = 0;
            glass.transparent = true;
            glass.opacity = .4;
            glass.depthWrite = false;
          }
          std.needsUpdate = true;
        }
      });
      return holder;
    }).catch(e => {
      this.cache[i] = undefined;
      throw e;
    });
  }

  private markCard(): void {
    const cards = $('cards');
    [...cards.children].forEach((c, k) => c.classList.toggle('on', k === this.sel));
    const card = cards.children[this.sel] as HTMLElement;
    cards.scrollLeft = card.offsetLeft - cards.offsetLeft - (cards.clientWidth - card.offsetWidth) / 2;
  }

  async pick(i: number): Promise<void> {
    this.sel = (i + CARS.length) % CARS.length;
    const mine = this.sel;
    this.markCard();
    this.loading = true;
    showLoading('Loading ' + CARS[this.sel].name);
    try {
      const h = await this.load(mine);
      if (mine !== this.sel) return;
      if (this.activeHolder && this.activeHolder !== h) disposeHolder(this.activeHolder, this.envMap);
      this.rig.clear();
      this.spin = 0;
      this.rig.rotation.set(0, 0, 0);
      this.rig.add(h);
      this.car = CARS[mine];
      this.lastGood = mine;
      this.lastHolder = h;
      this.activeHolder = h;
      const w = h.children[0];
      w.rotation.set(0, this.car.rotationY, 0);
      w.position.set(0, 0, 0);
      this.onCarChanged();
      this.loading = false;
      hideLoading();
    } catch (e) {
      console.error(e);
      if (mine !== this.sel) return;
      this.loading = false;
      if (this.lastHolder) {
        this.sel = this.lastGood;
        this.car = CARS[this.sel];
        this.markCard();
        this.rig.clear();
        this.rig.add(this.lastHolder);
        toast('Could not load ' + CARS[mine].name + ' — keeping ' + this.car.name);
        hideLoading();
      } else {
        this.car = null;
        this.rig.clear();
        setLoadingText('Could not load ' + CARS[mine].file + '. Pick another car.');
      }
    }
  }

  cycle(dir: number): void {
    void this.pick(this.sel + dir);
  }
}
