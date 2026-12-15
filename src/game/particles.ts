import * as THREE from 'three';

interface Particle {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  color: THREE.Color;
  age: number;
  maxAge: number;
  size: number;
  gravity: number;
  drag: number;
}

const MAX_PARTICLES = 560;

export class ParticleSystem {
  public readonly mesh: THREE.InstancedMesh;
  private particles: Particle[];
  private cursor = 0;
  private dummy = new THREE.Object3D();
  private zeroMatrix = new THREE.Matrix4().makeScale(0, 0, 0);
  private geo: THREE.BufferGeometry;
  private mat: THREE.MeshBasicMaterial;

  constructor() {
    this.geo = new THREE.OctahedronGeometry(0.28, 0);
    this.mat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.92,
    });
    this.mesh = new THREE.InstancedMesh(this.geo, this.mat, MAX_PARTICLES);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;

    this.particles = [];
    const white = new THREE.Color('#ffffff');
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        color: new THREE.Color('#ffffff'),
        age: 0,
        maxAge: 0.5,
        size: 1,
        gravity: 0,
        drag: 0.96,
      });
      this.mesh.setMatrixAt(i, this.zeroMatrix);
      this.mesh.setColorAt(i, white);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  public spawn(
    pos: THREE.Vector3,
    vel: THREE.Vector3,
    hexColor: string,
    size: number,
    maxAge: number,
    gravity = 12,
    drag = 0.96
  ): void {
    const p = this.particles[this.cursor];
    this.cursor = (this.cursor + 1) % MAX_PARTICLES;
    p.active = true;
    p.pos.copy(pos);
    p.vel.copy(vel);
    p.color.set(hexColor);
    p.age = 0;
    p.maxAge = maxAge;
    p.size = size;
    p.gravity = gravity;
    p.drag = drag;
  }

  public emitDriftSparks(
    origin: THREE.Vector3,
    backwardDir: THREE.Vector3,
    upDir: THREE.Vector3,
    tier: 0 | 1 | 2 | 3
  ): void {
    const palette =
      tier === 3
        ? ['#ff38e4', '#ff99f5', '#ffffff']
        : tier === 2
          ? ['#ff7e1a', '#ffd038', '#ffffff']
          : tier === 1
            ? ['#28e8ff', '#8df5ff', '#ffffff']
            : ['#ffe08a', '#ffffff'];

    const count = tier === 0 ? 1 : tier + 1;
    const baseSize = tier === 0 ? 0.55 : 0.72 + tier * 0.22;

    for (let i = 0; i < count; i++) {
      const vel = backwardDir
        .clone()
        .multiplyScalar(7 + Math.random() * 8)
        .addScaledVector(upDir, 3 + Math.random() * 5);
      vel.x += (Math.random() - 0.5) * 6;
      vel.z += (Math.random() - 0.5) * 6;
      this.spawn(
        origin,
        vel,
        palette[i % palette.length],
        baseSize * (0.7 + Math.random() * 0.5),
        0.22 + Math.random() * 0.16,
        14,
        0.92
      );
    }
  }

  public emitBoostFlame(
    origin: THREE.Vector3,
    backwardDir: THREE.Vector3,
    colorHex: string
  ): void {
    const vel = backwardDir.clone().multiplyScalar(10 + Math.random() * 6);
    vel.x += (Math.random() - 0.5) * 2.5;
    vel.y += (Math.random() - 0.5) * 2.5;
    vel.z += (Math.random() - 0.5) * 2.5;
    this.spawn(origin, vel, colorHex, 0.9 + Math.random() * 0.5, 0.24, 0, 0.9);
  }

  public emitBurst(
    origin: THREE.Vector3,
    colors: string[],
    count: number,
    speed = 14,
    size = 1.0,
    maxAge = 0.55,
    gravity = 16
  ): void {
    for (let i = 0; i < count; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI;
      const spd = speed * (0.4 + Math.random() * 0.8);
      const vel = new THREE.Vector3(
        Math.sin(phi) * Math.cos(theta) * spd,
        Math.abs(Math.cos(phi)) * spd + 3,
        Math.sin(phi) * Math.sin(theta) * spd
      );
      this.spawn(
        origin,
        vel,
        colors[i % colors.length],
        size * (0.65 + Math.random() * 0.7),
        maxAge * (0.7 + Math.random() * 0.5),
        gravity,
        0.95
      );
    }
  }

  public update(dt: number): void {
    let anyActive = false;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;

      p.age += dt;
      if (p.age >= p.maxAge) {
        p.active = false;
        this.mesh.setMatrixAt(i, this.zeroMatrix);
        anyActive = true;
        continue;
      }

      anyActive = true;
      p.vel.y -= p.gravity * dt;
      const dragPow = Math.pow(p.drag, dt * 60);
      p.vel.multiplyScalar(dragPow);
      p.pos.addScaledVector(p.vel, dt);

      const t = 1 - p.age / p.maxAge;
      const s = p.size * t;
      this.dummy.position.copy(p.pos);
      this.dummy.rotation.set(p.age * 7, p.age * 9, p.age * 5);
      this.dummy.scale.setScalar(Math.max(0.01, s));
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
      this.mesh.setColorAt(i, p.color);
    }

    if (anyActive) {
      this.mesh.instanceMatrix.needsUpdate = true;
      if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    }
  }

  public clear(): void {
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles[i].active = false;
      this.mesh.setMatrixAt(i, this.zeroMatrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  public dispose(): void {
    this.geo.dispose();
    this.mat.dispose();
  }
}
