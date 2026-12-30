import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Foliage cones of a pine, widest first. */
function treeTiers(): THREE.ConeGeometry[] {
    return [2, 1.8, 1.55, 1.3, 1.05, .8, .55].map(r => {
      const g = new THREE.ConeGeometry(r, r * 1.1, 48, 6, true);
      const p = g.attributes.position;
      const col: number[] = [];
      for (let i = 0; i < p.count; i++) {
        const y = p.getY(i);
        const t = .5 - y / (r * 1.1);
        const q = Math.abs(Math.sin(Math.atan2(p.getZ(i), p.getX(i)) * 6));
        const k = (.72 + .28 * t) * (1 + .26 * q * t * t);
        p.setXYZ(i, p.getX(i) * k, y - .22 * r * q * t * t * t, p.getZ(i) * k);
        const v = .35 + .95 * t ** 1.6 + .25 * q * t;
        col.push(v, v, v * .92);
      }
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      g.computeVertexNormals();
      return g;
    });
}

/** All tiers merged into one mesh for foliage and one for snow caps, to save draw calls. */
export function pineGeometry(): { foliage: THREE.BufferGeometry; snow: THREE.BufferGeometry } {
  const tiers = treeTiers();
  const stack = (scale: number, lift: (radius: number) => number): THREE.BufferGeometry =>
    mergeGeometries(tiers.map((g, j) => g.clone()
      .scale(scale, scale, scale)
      .rotateY(j)
      .translate(0, 3 + j * .52 + lift(g.parameters.radius), 0)));
  const merged = { foliage: stack(1, () => 0), snow: stack(.7, r => r * .22) };
  for (const g of tiers) g.dispose();
  return merged;
}
