import * as THREE from 'three';

interface Particle {
  s: THREE.Sprite;
  life: number;
  max: number;
  size: number;
  vx: number;
  vy: number;
}

export class ParticleSystem {
  private parts: Particle[] = [];
  private next = 0;

  constructor(scene: THREE.Scene, dot: THREE.Texture, count = 220) {
    for (let i = 0; i < count; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, transparent: true, depthWrite: false }));
      s.visible = false;
      scene.add(s);
      this.parts.push({ s, life: 0, max: 1, size: 1, vx: 0, vy: 0 });
    }
  }

  puff(x: number, y: number, z: number, vx: number, vy: number, color: string, life: number, size: number, glow = false): void {
    const p = this.parts[this.next++ % this.parts.length];
    p.vx = vx;
    p.vy = vy;
    p.life = life;
    p.max = life;
    p.size = size;
    p.s.position.set(x, y, z);
    p.s.material.color.set(color);
    p.s.material.blending = glow ? THREE.AdditiveBlending : THREE.NormalBlending;
    p.s.visible = true;
  }

  clear(): void {
    for (const p of this.parts) {
      p.life = 0;
      p.s.visible = false;
    }
  }

  update(dt: number): void {
    for (const p of this.parts) {
      if (p.life <= 0) continue;
      p.life -= dt;
      p.s.position.x += p.vx * dt;
      p.s.position.y += p.vy * dt;
      p.vy -= 4 * dt;
      p.s.material.opacity = Math.max(0, p.life / p.max);
      p.s.scale.setScalar(p.size * (2 - p.life / p.max));
      p.s.visible = p.life > 0;
    }
  }
}
