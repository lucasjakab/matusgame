import * as THREE from 'three';
import type { Biome, BiomeTextures } from './config';
import { canvasTexture, pickOf } from './util';

function speck(g: CanvasRenderingContext2D, w: number, h: number, n: number, cols: string[], sw: number, sh: number): void {
  for (let i = 0; i < n; i++) {
    g.fillStyle = cols[i % cols.length];
    g.fillRect(Math.random() * w, Math.random() * h, sw, sh * (.5 + Math.random()));
  }
}

export function biomeTextures(b: Biome, maxAniso: number): BiomeTextures {
  return {
    grass: canvasTexture(1024, 1024, maxAniso, g => {
      g.scale(2, 2);
      const w = 512, h = 512;
      g.fillStyle = b.grass;
      g.fillRect(0, 0, w, h);
      g.lineWidth = 2;
      for (let i = 0; i < 5000; i++) {
        const x = Math.random() * w, y = Math.random() * h;
        g.strokeStyle = pickOf(b.blades);
        g.beginPath();
        g.moveTo(x, y);
        g.quadraticCurveTo(x + 2, y - 6, x + Math.random() * 10 - 5, y - 6 - Math.random() * 10);
        g.stroke();
      }
      speck(g, w, h, 70, b.snow ? ['#fff', '#9fd8ff'] : ['#fff6a0', '#fff'], 3, 2);
    }),
    soil: canvasTexture(1024, 1024, maxAniso, g => {
      g.scale(2, 2);
      const w = 512, h = 512;
      g.fillStyle = b.soil;
      g.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 64) {
        g.fillStyle = b.bands[y / 64 % 2 | 0];
        g.beginPath();
        for (let x = 0; x <= w; x += 32) g.lineTo(x, y + (x % w ? Math.random() * 22 : 8));
        g.lineTo(w, y + 38);
        g.lineTo(0, y + 38);
        g.fill();
      }
      speck(g, w, h, 5000, [...b.bands, '#0003'], 3, 3);
      for (let i = 0; i < 130; i++) {
        const x = Math.random() * w, y = Math.random() * h, r = 2 + Math.random() * 9;
        for (const [c, o, k] of [['#0006', 2, 1], [pickOf(b.stones), 0, 1], ['#fff3', -r * .3, .45]] as [string, number, number][]) {
          g.fillStyle = c;
          g.beginPath();
          g.ellipse(x + o, y + o, r * k, r * .7 * k, 0, 0, 7);
          g.fill();
        }
      }
      g.strokeStyle = '#0007';
      for (let i = 0; i < 45; i++) {
        let x = Math.random() * w, y = Math.random() * h;
        g.beginPath();
        g.moveTo(x, y);
        for (let k = 0; k < 4; k++) g.lineTo(x += Math.random() * 26 - 13, y += Math.random() * 20);
        g.stroke();
      }
    }),
    fringe: canvasTexture(256, 64, maxAniso, (g, w) => {
      g.fillStyle = b.grass;
      g.fillRect(0, 0, w, 9);
      for (let x = 0; x < w; x += 4) {
        g.fillStyle = pickOf(b.blades);
        g.beginPath();
        g.moveTo(x - 3, 0);
        g.lineTo(x + 7, 0);
        g.lineTo(x + Math.random() * 9 - 2, 14 + Math.random() * (b.snow ? 30 : 50));
        g.fill();
      }
    }),
  };
}

export function barkTexture(maxAniso: number): THREE.Texture {
  return canvasTexture(1024, 1024, maxAniso, g => {
    g.scale(8, 8);
    const w = 128, h = 128;
    g.fillStyle = '#6b432a';
    g.fillRect(0, 0, w, h);
    speck(g, w, h, 500, ['#4a2c1b', '#86573a', '#35200f'], 4, 18);
  });
}

export function logEndTexture(maxAniso: number): THREE.Texture {
  return canvasTexture(128, 128, maxAniso, g => {
    g.fillStyle = '#c89562';
    g.fillRect(0, 0, 128, 128);
    g.strokeStyle = '#8a5a32';
    g.lineWidth = 4;
    for (let r = 8; r < 70; r += 12) {
      g.beginPath();
      g.arc(64, 64, r, 0, 7);
      g.stroke();
    }
  }, false);
}

export function roughnessTexture(maxAniso: number): THREE.Texture {
  const t = canvasTexture(1024, 1024, maxAniso, g => {
    g.fillStyle = '#ddd';
    g.fillRect(0, 0, 1024, 1024);
    speck(g, 1024, 1024, 9000, ['#fff', '#aaa'], 5, 5);
  });
  t.colorSpace = THREE.NoColorSpace;
  return t;
}

export function rampTexture(maxAniso: number): THREE.Texture {
  return canvasTexture(128, 128, maxAniso, g => {
    g.fillStyle = '#c4833f';
    g.fillRect(0, 0, 128, 128);
    speck(g, 128, 128, 300, ['#a5662c', '#dc9d57'], 12, 3);
    g.fillStyle = '#5a3416';
    for (let x = 0; x < 128; x += 32) g.fillRect(x, 0, 4, 128);
  });
}

export function markerTexture(label: string): THREE.Texture {
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 96;
  const q = cv.getContext('2d')!;
  q.fillStyle = '#d9361f';
  q.fillRect(0, 0, 256, 96);
  q.fillStyle = '#fff';
  q.font = '56px "Lilita One",sans-serif';
  q.textAlign = 'center';
  q.fillText(label, 128, 68);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
