import * as THREE from 'three';

/** Foliage cones of a pine, widest first. */
export function treeTiers(): THREE.BufferGeometry[] {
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
