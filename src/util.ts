import * as THREE from 'three';

export const pickOf = <T>(a: T[]): T => a[Math.random() * a.length | 0];
export const mod = (v: number, m: number): number => (v % m + m) % m;

/** Deterministic pseudo-random value in [0, 1) for a given input. */
export const rand = (n: number): number => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

export const mat = (o: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial =>
  new THREE.MeshStandardMaterial({ roughness: .95, ...o });

export function canvasTexture(
  w: number, h: number, maxAniso: number,
  draw: (g: CanvasRenderingContext2D, w: number, h: number) => void,
  repeat = true,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = maxAniso;
  return t;
}
