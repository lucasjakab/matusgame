import * as THREE from 'three';

export interface FollowTarget {
  x: number;
  y: number;
  vx: number;
  /** Height above the ground beyond normal driving. */
  air: number;
  boosting: boolean;
  inGarage: boolean;
}

/** Side-on camera that follows the car and applies zoom, shake and drunk sway. */
export class ChaseCamera {
  readonly camera = new THREE.PerspectiveCamera(38, 1, .1, 600);
  /** Smoothed position without shake. */
  readonly cam = new THREE.Vector3(8, 10, 27);
  lx = 0;
  ly = 0;
  fov = 38;
  private dist = 27;

  resize(): void {
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
  }

  follow(dt: number, t: FollowTarget, punch: number, shake: number): void {
    const { camera, cam } = this;
    if (t.inGarage) {
      cam.set(t.x, t.y + 3, camera.aspect < 1 ? 19 : 12);
      this.lx = t.x;
      this.ly = t.y - .7;
    } else {
      const want = (26 + Math.abs(t.vx) * .2 + Math.min(t.air, 40) * .9 + (t.boosting ? 6 : 0)) * (camera.aspect < 1 ? 1.45 : 1);
      const kx = Math.min(1, camera.aspect / 1.7);
      this.dist += (want - this.dist) * (1 - Math.exp(-dt * 2.5));
      const f = 1 - Math.exp(-dt * 6);
      cam.x += (t.x + this.dist * .2 * kx + t.vx * .12 - cam.x) * f;
      cam.y += (t.y + this.dist * .21 - cam.y) * f;
      cam.z = this.dist;
      this.lx = cam.x - this.dist * .07 * kx;
      this.ly = cam.y - this.dist * .2;
    }
    this.fov += ((t.boosting ? 52 : 38) - this.fov) * Math.min(1, dt * 5);
    camera.fov = this.fov - punch * 5;
    camera.updateProjectionMatrix();
    camera.position.set(cam.x + (Math.random() - .5) * shake, cam.y + (Math.random() - .5) * shake, cam.z);
    camera.lookAt(this.lx, this.ly, 0);
  }

  sway(T: number, da: number): void {
    const camera = this.camera;
    camera.rotateZ(Math.sin(T * 2.1) * .1 * da);
    camera.rotateX(Math.sin(T * 1.5) * .035 * da);
    camera.rotateY(Math.sin(T * 1.1) * .03 * da);
    camera.fov += Math.sin(T * 3) * 4 * da;
    camera.updateProjectionMatrix();
  }
}
