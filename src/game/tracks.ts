import * as THREE from 'three';
import type { TrackConfig, TrackData, TrackId, TrackSample } from './types';

const WORLD_UP = new THREE.Vector3(0, 1, 0);

export const TRACK_CONFIGS: Record<TrackId, TrackConfig> = {
  rainbow: {
    id: 'rainbow',
    name: 'Rainbow Starway',
    subtitle: 'Machines of Loving Drift · Orbital Scaling Highway',
    difficulty: '★★☆',
    badgeColor: '#ff4ad8',
    laps: 3,
    roadHalfWidth: 9.2,
    shoulderWidth: 1.6,
    controlPoints: [
      { x: 0, y: 14, z: 140, bank: 0 },
      { x: 95, y: 16, z: 138, bank: 0.14 },
      { x: 165, y: 24, z: 85, bank: 0.24 },
      { x: 170, y: 30, z: -15, bank: 0.22 },
      { x: 115, y: 22, z: -105, bank: 0.16 },
      { x: 45, y: 10, z: -150, bank: -0.14 },
      { x: -18, y: 6, z: -108, bank: -0.22 },
      { x: -72, y: 14, z: -148, bank: 0.18 },
      { x: -152, y: 26, z: -105, bank: 0.24 },
      { x: -172, y: 22, z: -8, bank: 0.20 },
      { x: -135, y: 12, z: 88, bank: 0.18 },
      { x: -72, y: 14, z: 136, bank: 0.08 },
    ],
    boostPads: [
      { u: 0.075, lateral: -3.2, width: 3.4, length: 9 },
      { u: 0.075, lateral: 3.2, width: 3.4, length: 9 },
      { u: 0.24, lateral: -2.5, width: 3.6, length: 9 },
      { u: 0.43, lateral: 0, width: 4.2, length: 10 },
      { u: 0.62, lateral: 2.8, width: 3.6, length: 9 },
      { u: 0.81, lateral: -3.0, width: 3.6, length: 9 },
      { u: 0.92, lateral: 0, width: 4.6, length: 10 },
    ],
    jumpRamps: [
      { u: 0.16, lateral: 0, width: 7.5, length: 10, launchSpeed: 13.5 },
      { u: 0.53, lateral: -1.5, width: 7.2, length: 10, launchSpeed: 14.5 },
      { u: 0.74, lateral: 1.5, width: 7.5, length: 10, launchSpeed: 14 },
    ],
    itemRows: [
      { u: 0.11, count: 5, spread: 13.5 },
      { u: 0.34, count: 5, spread: 13.5 },
      { u: 0.58, count: 5, spread: 13.5 },
      { u: 0.85, count: 5, spread: 13.5 },
    ],
    coinArcs: [
      { uStart: 0.04, uSpan: 0.045, count: 5, lateralStart: 0, lateralEnd: 2.8 },
      { uStart: 0.20, uSpan: 0.055, count: 5, lateralStart: -3.5, lateralEnd: -3.5 },
      { uStart: 0.38, uSpan: 0.055, count: 5, lateralStart: 3.5, lateralEnd: -2.0 },
      { uStart: 0.65, uSpan: 0.055, count: 5, lateralStart: -3.0, lateralEnd: 3.0 },
      { uStart: 0.88, uSpan: 0.045, count: 5, lateralStart: 2.0, lateralEnd: 0 },
    ],
    theme: {
      skyTop: '#050018',
      skyHorizon: '#29085c',
      skyBottom: '#08011c',
      fogColor: '#160438',
      fogDensity: 0.0014,
      ambientSky: '#b7dfff',
      ambientGround: '#4e1272',
      ambientIntensity: 1.4,
      sunColor: '#fff2e6',
      sunIntensity: 2.4,
      sunPosition: [-80, 130, 60],
      roadStyle: 'rainbow',
      accentPrimary: '#38e8ff',
      accentSecondary: '#ff4ad8',
      railColors: ['#ff3565', '#ff9922', '#ffeb3b', '#3df27b', '#34e8ff', '#7c5cff', '#f24aff'],
      worldType: 'space',
    },
  },

  circuit: {
    id: 'circuit',
    name: 'Anthropic Circuit',
    subtitle: '548 Market St Bay · Helpful, Harmless & Blazing Fast',
    difficulty: '★★★',
    badgeColor: '#22d3ee',
    laps: 3,
    roadHalfWidth: 9.0,
    shoulderWidth: 2.4,
    controlPoints: [
      { x: 0, y: 6, z: 155, bank: 0 },
      { x: 112, y: 6, z: 152, bank: 0.08 },
      { x: 185, y: 11, z: 95, bank: 0.22 },
      { x: 162, y: 18, z: 12, bank: 0.16 },
      { x: 88, y: 14, z: -28, bank: -0.18 },
      { x: 125, y: 9, z: -112, bank: 0.22 },
      { x: 52, y: 6, z: -168, bank: 0.20 },
      { x: -55, y: 10, z: -155, bank: 0.15 },
      { x: -135, y: 16, z: -92, bank: 0.20 },
      { x: -175, y: 12, z: 5, bank: 0.18 },
      { x: -130, y: 7, z: 98, bank: 0.16 },
      { x: -78, y: 6, z: 150, bank: 0.06 },
    ],
    boostPads: [
      { u: 0.06, lateral: 0, width: 4.2, length: 9 },
      { u: 0.26, lateral: 3.4, width: 3.6, length: 9 },
      { u: 0.45, lateral: -3.2, width: 3.6, length: 9 },
      { u: 0.67, lateral: 0, width: 4.2, length: 10 },
      { u: 0.86, lateral: -2.8, width: 3.6, length: 9 },
      { u: 0.94, lateral: 2.8, width: 3.6, length: 9 },
    ],
    jumpRamps: [
      { u: 0.19, lateral: 0, width: 7.5, length: 10, launchSpeed: 13 },
      { u: 0.56, lateral: 0, width: 7.5, length: 10, launchSpeed: 14 },
      { u: 0.78, lateral: 2.0, width: 6.8, length: 10, launchSpeed: 13.5 },
    ],
    itemRows: [
      { u: 0.10, count: 5, spread: 13.0 },
      { u: 0.35, count: 5, spread: 13.0 },
      { u: 0.60, count: 5, spread: 13.0 },
      { u: 0.83, count: 5, spread: 13.0 },
    ],
    coinArcs: [
      { uStart: 0.03, uSpan: 0.04, count: 5, lateralStart: -2.5, lateralEnd: 2.5 },
      { uStart: 0.22, uSpan: 0.05, count: 5, lateralStart: 3.5, lateralEnd: 3.5 },
      { uStart: 0.40, uSpan: 0.05, count: 5, lateralStart: -3.5, lateralEnd: 0 },
      { uStart: 0.70, uSpan: 0.05, count: 5, lateralStart: 0, lateralEnd: -3.5 },
      { uStart: 0.90, uSpan: 0.04, count: 5, lateralStart: -2.5, lateralEnd: 0 },
    ],
    theme: {
      skyTop: '#1174e0',
      skyHorizon: '#8ee6ff',
      skyBottom: '#1c88b8',
      fogColor: '#98e0f8',
      fogDensity: 0.0009,
      ambientSky: '#d4f3ff',
      ambientGround: '#3d7c58',
      ambientIntensity: 1.55,
      sunColor: '#fff8e0',
      sunIntensity: 2.8,
      sunPosition: [120, 160, 90],
      roadStyle: 'asphalt',
      accentPrimary: '#00e5ff',
      accentSecondary: '#ff5252',
      railColors: ['#ffffff', '#e62e3d'],
      worldType: 'coastal',
    },
  },

  foundry: {
    id: 'foundry',
    name: 'Alignment Foundry',
    subtitle: '10²⁶ FLOPs Magma Datacenter · ASL-3 Turbo Core',
    difficulty: '★★★★',
    badgeColor: '#ff7024',
    laps: 3,
    roadHalfWidth: 8.6,
    shoulderWidth: 1.5,
    controlPoints: [
      { x: 0, y: 12, z: 150, bank: 0 },
      { x: 105, y: 14, z: 142, bank: 0.16 },
      { x: 175, y: 26, z: 72, bank: 0.26 },
      { x: 138, y: 34, z: -18, bank: 0.24 },
      { x: 55, y: 20, z: -48, bank: -0.22 },
      { x: 96, y: 12, z: -135, bank: 0.24 },
      { x: 18, y: 18, z: -178, bank: 0.22 },
      { x: -75, y: 30, z: -140, bank: 0.20 },
      { x: -162, y: 24, z: -76, bank: 0.24 },
      { x: -158, y: 12, z: 32, bank: 0.20 },
      { x: -102, y: 18, z: 118, bank: 0.16 },
      { x: -58, y: 13, z: 148, bank: 0.08 },
    ],
    boostPads: [
      { u: 0.08, lateral: 0, width: 4.0, length: 10 },
      { u: 0.25, lateral: -2.8, width: 3.5, length: 9 },
      { u: 0.44, lateral: 2.8, width: 3.5, length: 9 },
      { u: 0.61, lateral: 0, width: 4.2, length: 10 },
      { u: 0.77, lateral: -2.5, width: 3.6, length: 9 },
      { u: 0.91, lateral: 0, width: 4.6, length: 11 },
    ],
    jumpRamps: [
      { u: 0.17, lateral: 0, width: 7.4, length: 10, launchSpeed: 15 },
      { u: 0.49, lateral: 0, width: 7.4, length: 10, launchSpeed: 15.5 },
      { u: 0.84, lateral: 0, width: 7.4, length: 10, launchSpeed: 14.5 },
    ],
    itemRows: [
      { u: 0.12, count: 5, spread: 12.2 },
      { u: 0.36, count: 5, spread: 12.2 },
      { u: 0.64, count: 5, spread: 12.2 },
      { u: 0.87, count: 5, spread: 12.2 },
    ],
    coinArcs: [
      { uStart: 0.04, uSpan: 0.04, count: 5, lateralStart: 0, lateralEnd: -2.5 },
      { uStart: 0.28, uSpan: 0.05, count: 5, lateralStart: -3.2, lateralEnd: 3.2 },
      { uStart: 0.54, uSpan: 0.05, count: 5, lateralStart: 3.0, lateralEnd: 0 },
      { uStart: 0.71, uSpan: 0.05, count: 5, lateralStart: -3.0, lateralEnd: -3.0 },
      { uStart: 0.94, uSpan: 0.04, count: 5, lateralStart: 2.5, lateralEnd: 0 },
    ],
    theme: {
      skyTop: '#16040a',
      skyHorizon: '#6e1d0b',
      skyBottom: '#2d0802',
      fogColor: '#3a0e08',
      fogDensity: 0.0018,
      ambientSky: '#ffb88c',
      ambientGround: '#ff4200',
      ambientIntensity: 1.35,
      sunColor: '#ffaa55',
      sunIntensity: 2.6,
      sunPosition: [70, 110, -80],
      roadStyle: 'foundry',
      accentPrimary: '#ff6a1a',
      accentSecondary: '#ffdc40',
      railColors: ['#ff5500', '#ffb300', '#ff2244'],
      worldType: 'volcanic',
    },
  },
};

export const TRACK_LIST: TrackConfig[] = [
  TRACK_CONFIGS.rainbow,
  TRACK_CONFIGS.circuit,
  TRACK_CONFIGS.foundry,
];

const SAMPLE_COUNT = 640;

/** Wrap distance s into [0, length) */
export function wrapS(s: number, length: number): number {
  const m = s % length;
  return m < 0 ? m + length : m;
}

/** Signed shortest cyclic distance from sFrom to sTo in [-length/2, length/2] */
export function signedCyclicDeltaS(sFrom: number, sTo: number, length: number): number {
  let d = (sTo - sFrom) % length;
  if (d > length * 0.5) d -= length;
  if (d < -length * 0.5) d += length;
  return d;
}

/** Build precomputed arc-length-parameterized track frames and minimap */
export function buildTrackData(trackId: TrackId): TrackData {
  const config = TRACK_CONFIGS[trackId];
  const pts = config.controlPoints.map((p) => new THREE.Vector3(p.x, p.y, p.z));
  const curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal', 0.5);
  const length = curve.getLength();

  // Build smooth banking curve over u using periodic Catmull-Rom interpolation
  const bankValues = config.controlPoints.map((p) => p.bank ?? 0);
  const nCtrl = bankValues.length;
  const sampleBank = (u: number): number => {
    const scaled = ((u % 1) + 1) % 1 * nCtrl;
    const i1 = Math.floor(scaled) % nCtrl;
    const i0 = (i1 - 1 + nCtrl) % nCtrl;
    const i2 = (i1 + 1) % nCtrl;
    const i3 = (i1 + 2) % nCtrl;
    const t = scaled - Math.floor(scaled);
    const t2 = t * t;
    const t3 = t2 * t;
    return (
      0.5 *
      (2 * bankValues[i1] +
        (-bankValues[i0] + bankValues[i2]) * t +
        (2 * bankValues[i0] - 5 * bankValues[i1] + 4 * bankValues[i2] - bankValues[i3]) * t2 +
        (-bankValues[i0] + 3 * bankValues[i1] - 3 * bankValues[i2] + bankValues[i3]) * t3)
    );
  };

  // First pass: positions & tangents
  const rawPositions: THREE.Vector3[] = [];
  const rawTangents: THREE.Vector3[] = [];
  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const u = i / SAMPLE_COUNT;
    rawPositions.push(curve.getPointAt(u));
    rawTangents.push(curve.getTangentAt(u).normalize());
  }

  // Second pass: curvature, banked frames
  const samples: TrackSample[] = [];
  const stepS = length / SAMPLE_COUNT;
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;

  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const u = i / SAMPLE_COUNT;
    const s = u * length;
    const position = rawPositions[i];
    const tangent = rawTangents[i];

    minX = Math.min(minX, position.x);
    maxX = Math.max(maxX, position.x);
    minZ = Math.min(minZ, position.z);
    maxZ = Math.max(maxZ, position.z);

    // Unbanked right & up
    const right0 = new THREE.Vector3().crossVectors(tangent, WORLD_UP).normalize();
    const up0 = new THREE.Vector3().crossVectors(right0, tangent).normalize();

    // Horizontal signed curvature (+ = curving right, - = curving left)
    const prevT = rawTangents[(i - 2 + SAMPLE_COUNT) % SAMPLE_COUNT];
    const nextT = rawTangents[(i + 2) % SAMPLE_COUNT];
    const dT = new THREE.Vector3().subVectors(nextT, prevT);
    const curvature = dT.dot(right0) / (4 * stepS);

    const bank = sampleBank(u);
    const cosB = Math.cos(bank);
    const sinB = Math.sin(bank);
    const right = new THREE.Vector3()
      .addScaledVector(right0, cosB)
      .addScaledVector(up0, -sinB)
      .normalize();
    const up = new THREE.Vector3()
      .addScaledVector(up0, cosB)
      .addScaledVector(right0, sinB)
      .normalize();

    samples.push({
      u,
      s,
      position,
      tangent,
      right,
      up,
      bank,
      curvature,
      halfWidth: config.roadHalfWidth,
    });
  }

  // Compute normalized minimap coordinates with margin
  const spanX = Math.max(1, maxX - minX);
  const spanZ = Math.max(1, maxZ - minZ);
  const span = Math.max(spanX, spanZ);
  const padX = (span - spanX) * 0.5;
  const padZ = (span - spanZ) * 0.5;
  const margin = 0.08;
  const scale = 1 - margin * 2;

  const minimapPoints: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < SAMPLE_COUNT; i += 4) {
    const p = samples[i].position;
    minimapPoints.push({
      x: margin + ((p.x - minX + padX) / span) * scale,
      y: margin + ((p.z - minZ + padZ) / span) * scale,
    });
  }

  return {
    config,
    samples,
    length,
    minimapPoints,
    minimapBounds: { minX, maxX, minZ, maxZ },
  };
}

/** Fast interpolated sample at arc-length s */
export function sampleTrackAtS(track: TrackData, s: number): TrackSample {
  const wrapped = wrapS(s, track.length);
  const exactIdx = (wrapped / track.length) * track.samples.length;
  const i0 = Math.floor(exactIdx) % track.samples.length;
  const i1 = (i0 + 1) % track.samples.length;
  const alpha = exactIdx - Math.floor(exactIdx);

  const a = track.samples[i0];
  const b = track.samples[i1];

  const position = new THREE.Vector3().lerpVectors(a.position, b.position, alpha);
  const tangent = new THREE.Vector3().lerpVectors(a.tangent, b.tangent, alpha).normalize();
  const right = new THREE.Vector3().lerpVectors(a.right, b.right, alpha).normalize();
  const up = new THREE.Vector3().crossVectors(right, tangent).normalize();
  // Re-orthogonalize right
  right.crossVectors(tangent, up).normalize();

  return {
    u: wrapped / track.length,
    s: wrapped,
    position,
    tangent,
    right,
    up,
    bank: a.bank + (b.bank - a.bank) * alpha,
    curvature: a.curvature + (b.curvature - a.curvature) * alpha,
    halfWidth: a.halfWidth + (b.halfWidth - a.halfWidth) * alpha,
  };
}

/** Convert world (x, z) to normalized [0, 1] minimap coordinates */
export function worldToMinimap(
  track: TrackData,
  pos: THREE.Vector3
): { x: number; y: number } {
  const { minX, maxX, minZ, maxZ } = track.minimapBounds;
  const spanX = Math.max(1, maxX - minX);
  const spanZ = Math.max(1, maxZ - minZ);
  const span = Math.max(spanX, spanZ);
  const padX = (span - spanX) * 0.5;
  const padZ = (span - spanZ) * 0.5;
  const margin = 0.08;
  const scale = 1 - margin * 2;
  return {
    x: margin + ((pos.x - minX + padX) / span) * scale,
    y: margin + ((pos.z - minZ + padZ) / span) * scale,
  };
}

/** Place a 3D world position from track (s, lateral, yOffset) */
export function trackToWorldPosition(
  track: TrackData,
  s: number,
  lateral: number,
  yOffset = 0,
  target = new THREE.Vector3()
): THREE.Vector3 {
  const f = sampleTrackAtS(track, s);
  target
    .copy(f.position)
    .addScaledVector(f.right, lateral)
    .addScaledVector(f.up, yOffset);
  return target;
}

/** Build a proper right-handed basis quaternion where local -Z is forward (tangent), +X is right, +Y is up */
export function trackFrameQuaternion(
  sample: TrackSample,
  target = new THREE.Quaternion()
): THREE.Quaternion {
  const negT = sample.tangent.clone().negate();
  const mat = new THREE.Matrix4().makeBasis(sample.right, sample.up, negT);
  return target.setFromRotationMatrix(mat);
}
