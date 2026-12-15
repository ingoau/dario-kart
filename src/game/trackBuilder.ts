import * as THREE from 'three';
import { sampleTrackAtS, trackFrameQuaternion } from './tracks';
import type { TrackData, WorldCoin, WorldItemBox } from './types';

export interface BuiltTrackVisuals {
  root: THREE.Group;
  boostTexture: THREE.CanvasTexture;
  lavaTexture?: THREE.CanvasTexture;
  startLights: THREE.MeshStandardMaterial[];
  itemBoxMeshes: Map<number, THREE.Group>;
  coinMeshes: Map<number, THREE.Mesh>;
  orbitalRings: THREE.Mesh[];
  animate: (time: number, dt: number) => void;
  setCountdownLights: (stage: 'off' | '3' | '2' | '1' | 'go') => void;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function createRoadTexture(style: 'rainbow' | 'asphalt' | 'foundry'): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 512);

  if (style === 'rainbow') {
    // Iridescent MK8 Rainbow Road glass tile pattern
    const cols = 8;
    const rows = 8;
    const cw = 512 / cols;
    const ch = 512 / rows;
    const palette = [
      '#ff3864',
      '#ff9124',
      '#ffe838',
      '#34eb77',
      '#24e2ff',
      '#6c5ce7',
      '#df47ff',
      '#ff4aa2',
    ];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const hueIdx = (c + r) % palette.length;
        const grad = ctx.createLinearGradient(c * cw, r * ch, (c + 1) * cw, (r + 1) * ch);
        grad.addColorStop(0, palette[hueIdx]);
        grad.addColorStop(1, palette[(hueIdx + 1) % palette.length]);
        ctx.fillStyle = grad;
        ctx.globalAlpha = 0.78;
        ctx.fillRect(c * cw, r * ch, cw, ch);

        // Dark cosmic glass tint in center for contrast
        ctx.globalAlpha = 0.32;
        ctx.fillStyle = '#0d0424';
        ctx.fillRect(c * cw + 3, r * ch + 3, cw - 6, ch - 6);

        // Crisp glowing grid seam
        ctx.globalAlpha = 0.85;
        ctx.strokeStyle = 'rgba(255,255,255,0.65)';
        ctx.lineWidth = 2;
        ctx.strokeRect(c * cw + 1, r * ch + 1, cw - 2, ch - 2);
      }
    }
    // Bright neon edge borders & center guide line
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 14, 512);
    ctx.fillRect(498, 0, 14, 512);
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fillRect(252, 0, 8, 512);
  } else if (style === 'asphalt') {
    // Rich dark Grand Prix tarmac with subtle grain
    ctx.fillStyle = '#252936';
    ctx.fillRect(0, 0, 512, 512);

    // Subtle aggregate texture
    for (let i = 0; i < 6500; i++) {
      const x = (i * 73) % 512;
      const y = (i * 197 + ((i * 13) % 512)) % 512;
      const shade = i % 2 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.09)';
      ctx.fillStyle = shade;
      ctx.fillRect(x, y, 2, 2);
    }

    // Racing line rubber darken
    const laneGrad = ctx.createLinearGradient(0, 0, 512, 0);
    laneGrad.addColorStop(0, 'rgba(0,0,0,0)');
    laneGrad.addColorStop(0.25, 'rgba(0,0,0,0.18)');
    laneGrad.addColorStop(0.5, 'rgba(0,0,0,0.04)');
    laneGrad.addColorStop(0.75, 'rgba(0,0,0,0.18)');
    laneGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = laneGrad;
    ctx.fillRect(0, 0, 512, 512);

    // Red/white rumble curbs on outer edges
    for (let y = 0; y < 512; y += 64) {
      const isRed = (y / 64) % 2 === 0;
      ctx.fillStyle = isRed ? '#e8293b' : '#f4f7fb';
      ctx.fillRect(0, y, 26, 64);
      ctx.fillRect(486, y, 26, 64);
    }
    // Crisp white inner track lines
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(30, 0, 8, 512);
    ctx.fillRect(474, 0, 8, 512);
    // Dashed center line
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    for (let y = 16; y < 512; y += 64) {
      ctx.fillRect(252, y, 8, 32);
    }
  } else {
    // Neon Foundry: dark forged iron + glowing magma grid seams
    ctx.fillStyle = '#1b1419';
    ctx.fillRect(0, 0, 512, 512);

    // Industrial metal diamond plates
    ctx.strokeStyle = '#33242b';
    ctx.lineWidth = 3;
    for (let y = 0; y < 512; y += 64) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();
    }
    for (let x = 0; x < 512; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 512);
      ctx.stroke();
    }

    // Glowing molten seams along rails and center
    const edgeGlow = ctx.createLinearGradient(0, 0, 48, 0);
    edgeGlow.addColorStop(0, '#ff6a00');
    edgeGlow.addColorStop(0.5, '#ffaa00');
    edgeGlow.addColorStop(1, 'rgba(255,100,0,0)');
    ctx.fillStyle = edgeGlow;
    ctx.fillRect(0, 0, 48, 512);

    const edgeGlowR = ctx.createLinearGradient(464, 0, 512, 0);
    edgeGlowR.addColorStop(0, 'rgba(255,100,0,0)');
    edgeGlowR.addColorStop(0.5, '#ffaa00');
    edgeGlowR.addColorStop(1, '#ff6a00');
    ctx.fillStyle = edgeGlowR;
    ctx.fillRect(464, 0, 48, 512);

    // Hazard diagonal stripes on shoulders
    ctx.fillStyle = '#ff9800';
    for (let y = -64; y < 576; y += 48) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(20, y + 20);
      ctx.lineTo(20, y + 36);
      ctx.lineTo(0, y + 16);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(512, y);
      ctx.lineTo(492, y + 20);
      ctx.lineTo(492, y + 36);
      ctx.lineTo(512, y + 16);
      ctx.closePath();
      ctx.fill();
    }

    // Center glowing ember seam
    ctx.fillStyle = 'rgba(255, 110, 20, 0.7)';
    ctx.fillRect(253, 0, 6, 512);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function createBoostTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#090220';
  ctx.fillRect(0, 0, 256, 256);

  const colors = ['#00f5ff', '#39ff7a', '#ffea28', '#ff47c2'];
  for (let i = 0; i < 4; i++) {
    const y = i * 64 + 12;
    ctx.fillStyle = colors[i];
    ctx.beginPath();
    ctx.moveTo(128, y);
    ctx.lineTo(234, y + 34);
    ctx.lineTo(234, y + 54);
    ctx.lineTo(128, y + 22);
    ctx.lineTo(22, y + 54);
    ctx.lineTo(22, y + 34);
    ctx.closePath();
    ctx.fill();
  }

  // Bright cyan borders
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 12, 256);
  ctx.fillRect(244, 0, 12, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRampTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  const grad = ctx.createLinearGradient(0, 256, 0, 0);
  grad.addColorStop(0, '#1a237e');
  grad.addColorStop(0.5, '#00b0ff');
  grad.addColorStop(1, '#ffea00');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Chevrons pointing up the ramp
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  for (let y = 24; y < 240; y += 54) {
    ctx.beginPath();
    ctx.moveTo(128, y);
    ctx.lineTo(226, y + 32);
    ctx.lineTo(226, y + 46);
    ctx.lineTo(128, y + 16);
    ctx.lineTo(30, y + 46);
    ctx.lineTo(30, y + 32);
    ctx.closePath();
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCheckeredTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 128);
  const size = 32;
  for (let y = 0; y < 128; y += size) {
    for (let x = 0; x < 512; x += size) {
      ctx.fillStyle = (x / size + y / size) % 2 === 0 ? '#ffffff' : '#11121a';
      ctx.fillRect(x, y, size, size);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBannerTexture(trackName: string, accent: string): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(1024, 256);
  const grad = ctx.createLinearGradient(0, 0, 1024, 0);
  grad.addColorStop(0, '#12062e');
  grad.addColorStop(0.5, '#2b0d63');
  grad.addColorStop(1, '#12062e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 256);

  // Top & bottom checkered trim
  for (let x = 0; x < 1024; x += 32) {
    ctx.fillStyle = (x / 32) % 2 === 0 ? '#ffffff' : '#111118';
    ctx.fillRect(x, 0, 32, 22);
    ctx.fillRect(x, 234, 32, 22);
  }

  // Neon accent bars
  ctx.fillStyle = accent;
  ctx.fillRect(0, 22, 1024, 6);
  ctx.fillRect(0, 228, 1024, 6);

  // Main title
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'italic 900 78px Impact, "Arial Black", sans-serif';
  ctx.fillStyle = '#000000';
  ctx.fillText('DARIO KART 8 DELUXE', 516, 110);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('DARIO KART 8 DELUXE', 512, 106);

  ctx.font = 'bold 34px Arial, sans-serif';
  ctx.fillStyle = '#ffe84d';
  ctx.fillText(`ANTHROPIC GRAND PRIX · ${trackName.toUpperCase()}`, 512, 182);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSkyDomeTexture(top: string, horizon: string, bottom: string): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(32, 512);
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, top);
  grad.addColorStop(0.46, horizon);
  grad.addColorStop(0.62, bottom);
  grad.addColorStop(1, bottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 32, 512);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createLavaTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#2d0600';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 65; i++) {
    const x = (i * 97) % 512;
    const y = (i * 151) % 512;
    const r = 28 + (i % 5) * 18;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, '#fff275');
    g.addColorStop(0.35, '#ff6d00');
    g.addColorStop(0.75, '#a81800');
    g.addColorStop(1, 'rgba(45,6,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 14);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBillboardTexture(
  kicker: string,
  headline: string,
  accent: string
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 224);
  const grad = ctx.createLinearGradient(0, 0, 512, 224);
  grad.addColorStop(0, '#100626');
  grad.addColorStop(0.55, '#1d0d42');
  grad.addColorStop(1, '#0d0420');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 224);

  // Neon frame & corner stripes
  ctx.strokeStyle = accent;
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 496, 208);

  ctx.fillStyle = accent;
  ctx.fillRect(20, 20, 12, 184);

  // Anthropic-style terracotta sparkle dot
  ctx.fillStyle = '#d97757';
  ctx.beginPath();
  ctx.arc(466, 46, 16, 0, Math.PI * 2);
  ctx.fill();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = '800 24px Arial, sans-serif';
  ctx.fillStyle = accent;
  ctx.fillText(kicker.toUpperCase(), 52, 62);

  ctx.font = 'italic 900 44px Impact, "Arial Black", sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(headline, 52, 138, 428);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const TRACK_BILLBOARDS: Record<string, Array<{ kicker: string; headline: string; accent: string }>> = {
  rainbow: [
    { kicker: 'DARIO AMODEI ESSAY', headline: 'MACHINES OF LOVING DRIFT', accent: '#ff4ad8' },
    { kicker: 'COMPUTE SCALING LAWS', headline: '10x DRIFT = 10x SPEED', accent: '#38e8ff' },
    { kicker: 'SAFETY STANDARD', headline: 'ASL-3 TURBO ZONE', accent: '#ffe838' },
    { kicker: 'ANTHROPIC RESEARCH', headline: '200K CONTEXT AHEAD', accent: '#d97757' },
    { kicker: 'INTERPRETABILITY LAB', headline: 'SPARSE AUTOENCODER TUNED', accent: '#46ed7b' },
    { kicker: 'RESPONSIBLE SCALING', headline: 'COUNTRY OF GENIUSES GP', accent: '#a78bfa' },
  ],
  circuit: [
    { kicker: 'SAN FRANCISCO HQ', headline: '548 MARKET ST PIT LANE', accent: '#d97757' },
    { kicker: 'CONSTITUTIONAL AI', headline: 'HELPFUL · HARMLESS · FAST', accent: '#38e8ff' },
    { kicker: 'CLAUDE 4.5 SERIES', headline: 'ZERO APEX HALLUCINATIONS', accent: '#ffe838' },
    { kicker: 'DARIO RACING TEAM', headline: 'OPUS · SONNET · HAIKU', accent: '#ff5252' },
    { kicker: 'ALIGNMENT CHECKPOINT', headline: 'STAY IN DISTRIBUTION!', accent: '#34d399' },
    { kicker: 'RLHF TELEMETRY', headline: 'NO REWARD HACKING!', accent: '#ff4ad8' },
  ],
  foundry: [
    { kicker: 'TRAINING RUN CLUSTER', headline: '10^26 FLOPs OVERDRIVE', accent: '#ff6a1a' },
    { kicker: 'WARNING: HOT WEIGHTS', headline: 'DANGER: REWARD HACKING', accent: '#ffdc40' },
    { kicker: 'MECHANISTIC INTERP', headline: 'GOLDEN GATE CLAUDE', accent: '#d97757' },
    { kicker: 'RSP PROTOCOL', headline: 'ASL-4 SPINY SHELL ZONE', accent: '#38e8ff' },
    { kicker: 'DARIO AMODEI LABS', headline: 'EXPONENTIAL ACCELERATION', accent: '#ff3864' },
    { kicker: 'ALIGNMENT FOUNDRY', headline: 'CONSTITUTIONAL TURBO', accent: '#46ed7b' },
  ],
};

function createQuestionTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(128, 128);
  const grad = ctx.createLinearGradient(0, 0, 128, 128);
  grad.addColorStop(0, '#ff3565');
  grad.addColorStop(0.33, '#ffe738');
  grad.addColorStop(0.66, '#2ee8ff');
  grad.addColorStop(1, '#c84bff');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, 116, 116);

  ctx.font = '900 84px Impact, "Arial Black", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillText('?', 68, 72);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('?', 64, 68);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildTrackVisuals(
  track: TrackData,
  itemBoxes: WorldItemBox[],
  coins: WorldCoin[]
): BuiltTrackVisuals {
  const root = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const trackDisposable = <T extends { dispose: () => void }>(obj: T): T => {
    disposables.push(obj);
    return obj;
  };

  const { theme } = track.config;
  const halfW = track.config.roadHalfWidth;
  const shoulderW = track.config.shoulderWidth;
  const deckHalfW = halfW + shoulderW;
  const deckThickness = 2.0;

  // 1. Sky Dome
  const skyTex = trackDisposable(
    createSkyDomeTexture(theme.skyTop, theme.skyHorizon, theme.skyBottom)
  );
  const skyGeo = trackDisposable(new THREE.SphereGeometry(780, 32, 20));
  const skyMat = trackDisposable(
    new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false })
  );
  root.add(new THREE.Mesh(skyGeo, skyMat));

  // 2. Main Road Surface Ribbon (smooth UV-mapped quad strip)
  const segs = track.samples.length;
  const roadTex = trackDisposable(createRoadTexture(theme.roadStyle));
  const repeatAlong = Math.round(track.length / 18);
  roadTex.repeat.set(1, repeatAlong);

  const roadPositions: number[] = [];
  const roadNormals: number[] = [];
  const roadUvs: number[] = [];
  const roadIndices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const sample = track.samples[i % segs];
    const v = i / segs;
    const leftP = sample.position.clone().addScaledVector(sample.right, -halfW);
    const rightP = sample.position.clone().addScaledVector(sample.right, halfW);

    roadPositions.push(leftP.x, leftP.y, leftP.z, rightP.x, rightP.y, rightP.z);
    roadNormals.push(
      sample.up.x,
      sample.up.y,
      sample.up.z,
      sample.up.x,
      sample.up.y,
      sample.up.z
    );
    roadUvs.push(0, v, 1, v);

    if (i < segs) {
      const base = i * 2;
      roadIndices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
    }
  }

  const roadGeo = trackDisposable(new THREE.BufferGeometry());
  roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(roadPositions, 3));
  roadGeo.setAttribute('normal', new THREE.Float32BufferAttribute(roadNormals, 3));
  roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(roadUvs, 2));
  roadGeo.setIndex(roadIndices);

  const roadMat = trackDisposable(
    new THREE.MeshStandardMaterial({
      map: roadTex,
      roughness: theme.roadStyle === 'rainbow' ? 0.25 : 0.62,
      metalness: theme.roadStyle === 'rainbow' ? 0.35 : 0.14,
      emissive: theme.roadStyle === 'rainbow' ? new THREE.Color('#2a0855') : new THREE.Color('#000000'),
      emissiveIntensity: theme.roadStyle === 'rainbow' ? 0.45 : 0,
      side: THREE.DoubleSide,
    })
  );
  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.receiveShadow = true;
  root.add(roadMesh);

  // 3. Structural Deck Base & Shoulders (gives road solid 3D thickness + shoulders)
  const deckPos: number[] = [];
  const deckIdx: number[] = [];
  // Cross-section per sample: 4 vertices: top-left, top-right, bottom-right, bottom-left
  for (let i = 0; i <= segs; i++) {
    const sample = track.samples[i % segs];
    const tl = sample.position
      .clone()
      .addScaledVector(sample.right, -deckHalfW)
      .addScaledVector(sample.up, -0.08);
    const tr = sample.position
      .clone()
      .addScaledVector(sample.right, deckHalfW)
      .addScaledVector(sample.up, -0.08);
    const br = sample.position
      .clone()
      .addScaledVector(sample.right, deckHalfW * 0.88)
      .addScaledVector(sample.up, -deckThickness);
    const bl = sample.position
      .clone()
      .addScaledVector(sample.right, -deckHalfW * 0.88)
      .addScaledVector(sample.up, -deckThickness);

    deckPos.push(
      tl.x, tl.y, tl.z,
      tr.x, tr.y, tr.z,
      br.x, br.y, br.z,
      bl.x, bl.y, bl.z
    );

    if (i < segs) {
      const a = i * 4;
      const b = (i + 1) * 4;
      // Top shoulder surface (sits 8cm below main road so zero z-fighting)
      deckIdx.push(a + 0, a + 1, b + 0, a + 1, b + 1, b + 0);
      // Right outer skirt
      deckIdx.push(a + 1, a + 2, b + 1, a + 2, b + 2, b + 1);
      // Underside
      deckIdx.push(a + 2, a + 3, b + 2, a + 3, b + 3, b + 2);
      // Left outer skirt
      deckIdx.push(a + 3, a + 0, b + 3, a + 0, b + 0, b + 3);
    }
  }

  const deckGeo = trackDisposable(new THREE.BufferGeometry());
  deckGeo.setAttribute('position', new THREE.Float32BufferAttribute(deckPos, 3));
  deckGeo.setIndex(deckIdx);
  deckGeo.computeVertexNormals();

  const shoulderColor =
    theme.worldType === 'coastal'
      ? '#3d8f4e'
      : theme.worldType === 'volcanic'
        ? '#2e1612'
        : '#1e0e44';
  const deckMat = trackDisposable(
    new THREE.MeshStandardMaterial({
      color: shoulderColor,
      roughness: 0.72,
      metalness: 0.2,
    })
  );
  const deckMesh = new THREE.Mesh(deckGeo, deckMat);
  deckMesh.receiveShadow = true;
  root.add(deckMesh);

  // 4. Instanced Glowing Guardrails along both track edges
  const railCount = 260;
  const railLen = (track.length / railCount) * 0.92;
  const railGeo = trackDisposable(new THREE.BoxGeometry(0.55, 0.75, railLen));
  const railMat = trackDisposable(
    new THREE.MeshStandardMaterial({
      color: '#ffffff',
      emissive: '#ffffff',
      emissiveIntensity: theme.worldType === 'coastal' ? 0.12 : 0.65,
      roughness: 0.3,
      metalness: 0.3,
    })
  );
  const railInstanced = new THREE.InstancedMesh(railGeo, railMat, railCount * 2);
  const dummy = new THREE.Object3D();
  const colorObj = new THREE.Color();
  const railOffset = deckHalfW + 0.15;

  let rIdx = 0;
  for (let i = 0; i < railCount; i++) {
    const s = ((i + 0.5) / railCount) * track.length;
    const f = sampleTrackAtS(track, s);
    const q = trackFrameQuaternion(f);
    const hex = theme.railColors[i % theme.railColors.length];
    colorObj.set(hex);

    for (const side of [-1, 1]) {
      dummy.position
        .copy(f.position)
        .addScaledVector(f.right, side * railOffset)
        .addScaledVector(f.up, 0.42);
      dummy.quaternion.copy(q);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      railInstanced.setMatrixAt(rIdx, dummy.matrix);
      railInstanced.setColorAt(rIdx, colorObj);
      rIdx++;
    }
  }
  railInstanced.instanceMatrix.needsUpdate = true;
  if (railInstanced.instanceColor) railInstanced.instanceColor.needsUpdate = true;
  root.add(railInstanced);

  // 5. Checkered Start/Finish Line Strip + Grand Overhead Archway & Countdown Lights
  const startSample = sampleTrackAtS(track, 0);
  const startQuat = trackFrameQuaternion(startSample);

  const checkerTex = trackDisposable(createCheckeredTexture());
  const checkerGeo = trackDisposable(new THREE.PlaneGeometry(halfW * 2, 4.4));
  const checkerMat = trackDisposable(
    new THREE.MeshStandardMaterial({
      map: checkerTex,
      roughness: 0.45,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    })
  );
  const checkerMesh = new THREE.Mesh(checkerGeo, checkerMat);
  checkerMesh.position.copy(startSample.position).addScaledVector(startSample.up, 0.06);
  checkerMesh.quaternion.copy(startQuat);
  checkerMesh.rotateX(-Math.PI / 2);
  root.add(checkerMesh);

  // Overhead Start Gantry
  const gantry = new THREE.Group();
  gantry.position.copy(startSample.position);
  gantry.quaternion.copy(startQuat);

  const pillarGeo = trackDisposable(new THREE.BoxGeometry(1.4, 13.5, 1.8));
  const pillarMat = trackDisposable(
    new THREE.MeshStandardMaterial({
      color: '#1b1636',
      metalness: 0.65,
      roughness: 0.25,
    })
  );
  const neonStripGeo = trackDisposable(new THREE.BoxGeometry(0.3, 13.2, 1.95));
  const neonStripMat = trackDisposable(
    new THREE.MeshStandardMaterial({
      color: theme.accentPrimary,
      emissive: theme.accentPrimary,
      emissiveIntensity: 1.3,
    })
  );

  for (const side of [-1, 1]) {
    const pillar = new THREE.Mesh(pillarGeo, pillarMat);
    pillar.position.set(side * (deckHalfW + 0.8), 6.2, 0);
    pillar.castShadow = true;
    gantry.add(pillar);

    const strip = new THREE.Mesh(neonStripGeo, neonStripMat);
    strip.position.set(side * (deckHalfW + 0.15), 6.2, 0);
    gantry.add(strip);
  }

  // Top banner beam
  const bannerTex = trackDisposable(createBannerTexture(track.config.name, theme.accentPrimary));
  const beamW = (deckHalfW + 1.5) * 2;
  const beamGeo = trackDisposable(new THREE.BoxGeometry(beamW, 3.6, 1.4));
  const beamSideMat = trackDisposable(
    new THREE.MeshStandardMaterial({ color: '#1b1636', metalness: 0.6, roughness: 0.3 })
  );
  const beamFaceMat = trackDisposable(
    new THREE.MeshStandardMaterial({
      map: bannerTex,
      emissive: '#ffffff',
      emissiveMap: bannerTex,
      emissiveIntensity: 0.35,
      roughness: 0.3,
    })
  );
  const beam = new THREE.Mesh(beamGeo, [
    beamSideMat,
    beamSideMat,
    beamSideMat,
    beamSideMat,
    beamFaceMat,
    beamFaceMat,
  ]);
  beam.position.set(0, 11.8, 0);
  gantry.add(beam);

  // 4 Countdown Traffic Lamps hanging under the gantry
  const startLights: THREE.MeshStandardMaterial[] = [];
  const lampHousingGeo = trackDisposable(new THREE.BoxGeometry(10.5, 1.8, 1.5));
  const lampHousing = new THREE.Mesh(lampHousingGeo, pillarMat);
  lampHousing.position.set(0, 9.2, 0);
  gantry.add(lampHousing);

  const bulbGeo = trackDisposable(new THREE.SphereGeometry(0.65, 16, 12));
  for (let i = 0; i < 4; i++) {
    const mat = trackDisposable(
      new THREE.MeshStandardMaterial({
        color: '#222230',
        emissive: '#000000',
        emissiveIntensity: 0,
        roughness: 0.2,
      })
    );
    startLights.push(mat);
    const bulb = new THREE.Mesh(bulbGeo, mat);
    bulb.position.set(-3.6 + i * 2.4, 9.2, 0.72);
    gantry.add(bulb);
  }
  root.add(gantry);

  // 6. Glowing Animated Boost Pads
  const boostTexture = trackDisposable(createBoostTexture());
  const boostMat = trackDisposable(
    new THREE.MeshStandardMaterial({
      map: boostTexture,
      emissive: '#ffffff',
      emissiveMap: boostTexture,
      emissiveIntensity: 0.85,
      roughness: 0.2,
      polygonOffset: true,
      polygonOffsetFactor: -3,
    })
  );
  for (const pad of track.config.boostPads) {
    const f = sampleTrackAtS(track, pad.u * track.length);
    const q = trackFrameQuaternion(f);
    const padGeo = trackDisposable(new THREE.PlaneGeometry(pad.width, pad.length));
    const padMesh = new THREE.Mesh(padGeo, boostMat);
    padMesh.position
      .copy(f.position)
      .addScaledVector(f.right, pad.lateral)
      .addScaledVector(f.up, 0.09);
    padMesh.quaternion.copy(q);
    padMesh.rotateX(-Math.PI / 2);
    root.add(padMesh);
  }

  // 7. Sculpted 3D Jump Ramps
  const rampTex = trackDisposable(createRampTexture());
  const rampMat = trackDisposable(
    new THREE.MeshStandardMaterial({
      map: rampTex,
      emissive: '#38e8ff',
      emissiveIntensity: 0.25,
      roughness: 0.35,
      metalness: 0.25,
    })
  );
  for (const ramp of track.config.jumpRamps) {
    const f = sampleTrackAtS(track, ramp.u * track.length);
    const q = trackFrameQuaternion(f);
    // Wedge shape sloping up in -Z (forward direction)
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(ramp.length, 0);
    shape.lineTo(ramp.length, 1.85);
    shape.closePath();

    const extrudeGeo = trackDisposable(
      new THREE.ExtrudeGeometry(shape, {
        depth: ramp.width,
        bevelEnabled: false,
      })
    );
    // Orient wedge so length goes from +Z/2 to -Z/2 (rising toward -Z forward) and width along X
    extrudeGeo.translate(-ramp.length / 2, 0, -ramp.width / 2);
    extrudeGeo.rotateY(Math.PI / 2);

    const rampMesh = new THREE.Mesh(extrudeGeo, rampMat);
    rampMesh.position
      .copy(f.position)
      .addScaledVector(f.right, ramp.lateral)
      .addScaledVector(f.up, 0.02);
    rampMesh.quaternion.copy(q);
    root.add(rampMesh);

    // Top illuminated deck plate on slope for crisp chevrons
    const slopeLen = Math.hypot(ramp.length, 1.85);
    const slopeAngle = Math.atan2(1.85, ramp.length);
    const plateGeo = trackDisposable(new THREE.PlaneGeometry(ramp.width * 0.94, slopeLen));
    const plate = new THREE.Mesh(plateGeo, rampMat);
    plate.position.set(0, 0.95, 0);
    plate.rotation.x = -Math.PI / 2 + slopeAngle;
    rampMesh.add(plate);
  }

  // 8. Item Boxes (?)
  const itemBoxMeshes = new Map<number, THREE.Group>();
  const qTex = trackDisposable(createQuestionTexture());
  const outerBoxGeo = trackDisposable(new THREE.BoxGeometry(1.75, 1.75, 1.75));
  const outerBoxMat = trackDisposable(
    new THREE.MeshStandardMaterial({
      map: qTex,
      emissive: '#ffffff',
      emissiveMap: qTex,
      emissiveIntensity: 0.5,
      transparent: true,
      opacity: 0.88,
      roughness: 0.15,
      metalness: 0.25,
    })
  );
  const innerCoreGeo = trackDisposable(new THREE.OctahedronGeometry(0.65, 0));
  const innerCoreMat = trackDisposable(
    new THREE.MeshBasicMaterial({ color: '#ffffff', wireframe: true })
  );

  for (const box of itemBoxes) {
    const f = sampleTrackAtS(track, box.s);
    const group = new THREE.Group();
    group.position
      .copy(f.position)
      .addScaledVector(f.right, box.lateral)
      .addScaledVector(f.up, 1.75);
    const cube = new THREE.Mesh(outerBoxGeo, outerBoxMat);
    const core = new THREE.Mesh(innerCoreGeo, innerCoreMat);
    group.add(cube, core);
    root.add(group);
    itemBoxMeshes.set(box.id, group);
  }

  // 9. Gold Coins
  const coinMeshes = new Map<number, THREE.Mesh>();
  const coinGeo = trackDisposable(new THREE.CylinderGeometry(0.62, 0.62, 0.18, 18));
  coinGeo.rotateX(Math.PI / 2);
  const coinMat = trackDisposable(
    new THREE.MeshStandardMaterial({
      color: '#ffdf38',
      emissive: '#ff9500',
      emissiveIntensity: 0.55,
      metalness: 0.85,
      roughness: 0.18,
    })
  );
  for (const coin of coins) {
    const f = sampleTrackAtS(track, coin.s);
    const mesh = new THREE.Mesh(coinGeo, coinMat);
    mesh.position
      .copy(f.position)
      .addScaledVector(f.right, coin.lateral)
      .addScaledVector(f.up, 1.15);
    root.add(mesh);
    coinMeshes.set(coin.id, mesh);
  }

  // 10. Glowing Trackside Anthropic & Dario Amodei Billboards!
  const slogans = TRACK_BILLBOARDS[track.config.id] ?? TRACK_BILLBOARDS.rainbow;
  const boardGeo = trackDisposable(new THREE.BoxGeometry(11.5, 5.1, 0.55));
  const postGeo = trackDisposable(new THREE.CylinderGeometry(0.32, 0.38, 6.5, 8));
  const postMat = trackDisposable(
    new THREE.MeshStandardMaterial({ color: '#1b1636', metalness: 0.7, roughness: 0.3 })
  );
  const boardFrameMat = trackDisposable(
    new THREE.MeshStandardMaterial({ color: '#15102b', metalness: 0.6, roughness: 0.3 })
  );

  for (let i = 0; i < slogans.length; i++) {
    const slogan = slogans[i];
    const u = (0.09 + i * (0.86 / slogans.length)) % 1;
    const f = sampleTrackAtS(track, u * track.length);
    const side = i % 2 === 0 ? 1 : -1;
    const tex = trackDisposable(
      createBillboardTexture(slogan.kicker, slogan.headline, slogan.accent)
    );
    const faceMat = trackDisposable(
      new THREE.MeshStandardMaterial({
        map: tex,
        emissive: '#ffffff',
        emissiveMap: tex,
        emissiveIntensity: 0.45,
        roughness: 0.3,
      })
    );
    const boardGroup = new THREE.Group();
    boardGroup.position
      .copy(f.position)
      .addScaledVector(f.right, side * (deckHalfW + 5.8))
      .addScaledVector(f.up, 0.2);
    boardGroup.quaternion.copy(trackFrameQuaternion(f));
    // Angle slightly inward toward approaching racers!
    boardGroup.rotateY(side * -0.45);

    for (const px of [-3.6, 3.6]) {
      const post = new THREE.Mesh(postGeo, postMat);
      post.position.set(px, 3.2, 0);
      boardGroup.add(post);
    }
    const board = new THREE.Mesh(boardGeo, [
      boardFrameMat,
      boardFrameMat,
      boardFrameMat,
      boardFrameMat,
      faceMat,
      faceMat,
    ]);
    board.position.set(0, 6.4, 0);
    boardGroup.add(board);
    root.add(boardGroup);
  }

  // 11. Bespoke World Environments!
  const orbitalRings: THREE.Mesh[] = [];
  let lavaTexture: THREE.CanvasTexture | undefined;

  if (theme.worldType === 'space') {
    // 2500 colorful stars
    const starCount = 2500;
    const starPos = new Float32Array(starCount * 3);
    const starCol = new Float32Array(starCount * 3);
    const starPalette = ['#ffffff', '#a0e7ff', '#ff9cee', '#fff59d', '#b388ff'];
    const c = new THREE.Color();
    for (let i = 0; i < starCount; i++) {
      const theta = ((i * 2.39996) % (Math.PI * 2));
      const phi = Math.acos(1 - 2 * ((i + 0.5) / starCount));
      const r = 340 + (i % 7) * 42;
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.cos(phi);
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
      c.set(starPalette[i % starPalette.length]);
      starCol[i * 3] = c.r;
      starCol[i * 3 + 1] = c.g;
      starCol[i * 3 + 2] = c.b;
    }
    const starGeo = trackDisposable(new THREE.BufferGeometry());
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(starCol, 3));
    const starMat = trackDisposable(
      new THREE.PointsMaterial({
        size: 2.4,
        vertexColors: true,
        transparent: true,
        opacity: 0.9,
        fog: false,
      })
    );
    root.add(new THREE.Points(starGeo, starMat));

    // Giant ringed planet in the cosmic sky
    const planetGroup = new THREE.Group();
    planetGroup.position.set(-220, 145, -280);
    const planetGeo = trackDisposable(new THREE.SphereGeometry(56, 32, 24));
    const planetMat = trackDisposable(
      new THREE.MeshStandardMaterial({
        color: '#8e5cff',
        emissive: '#38127a',
        emissiveIntensity: 0.65,
        roughness: 0.5,
      })
    );
    planetGroup.add(new THREE.Mesh(planetGeo, planetMat));

    const ringGeo = trackDisposable(new THREE.RingGeometry(74, 112, 48));
    const ringMat = trackDisposable(
      new THREE.MeshBasicMaterial({
        color: '#ff70e4',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.55,
        fog: false,
      })
    );
    const pRing = new THREE.Mesh(ringGeo, ringMat);
    pRing.rotation.x = Math.PI * 0.42;
    pRing.rotation.y = 0.3;
    planetGroup.add(pRing);
    root.add(planetGroup);

    // Glowing orbital accelerator rings around track stretches
    const gatePositions = [0.15, 0.31, 0.48, 0.67, 0.89];
    const gateGeo = trackDisposable(new THREE.TorusGeometry(deckHalfW + 5.2, 0.55, 12, 42));
    for (let i = 0; i < gatePositions.length; i++) {
      const f = sampleTrackAtS(track, gatePositions[i] * track.length);
      const hex = theme.railColors[(i * 2) % theme.railColors.length];
      const gateMat = trackDisposable(
        new THREE.MeshStandardMaterial({
          color: hex,
          emissive: hex,
          emissiveIntensity: 1.15,
          roughness: 0.2,
        })
      );
      const ring = new THREE.Mesh(gateGeo, gateMat);
      ring.position.copy(f.position).addScaledVector(f.up, 4.0);
      ring.quaternion.copy(trackFrameQuaternion(f));
      root.add(ring);
      orbitalRings.push(ring);
    }

    // Floating holographic neon skyline far below inside the loop
    const cityGeo = trackDisposable(new THREE.BoxGeometry(1, 1, 1));
    const cityMat = trackDisposable(
      new THREE.MeshStandardMaterial({
        color: '#1b1145',
        emissive: '#421d9e',
        emissiveIntensity: 0.45,
        roughness: 0.4,
        metalness: 0.5,
      })
    );
    const cityCount = 48;
    const cityInst = new THREE.InstancedMesh(cityGeo, cityMat, cityCount);
    for (let i = 0; i < cityCount; i++) {
      const a = (i / cityCount) * Math.PI * 2 + (i % 3) * 0.14;
      const r = 18 + (i % 5) * 14;
      const h = 16 + (i % 7) * 9;
      const w = 5 + (i % 4) * 2.5;
      dummy.position.set(Math.cos(a) * r, -48 + h / 2, Math.sin(a) * r);
      dummy.rotation.set(0, a, 0);
      dummy.scale.set(w, h, w);
      dummy.updateMatrix();
      cityInst.setMatrixAt(i, dummy.matrix);
    }
    cityInst.instanceMatrix.needsUpdate = true;
    root.add(cityInst);
  } else if (theme.worldType === 'coastal') {
    // Sparkling ocean plane
    const waterGeo = trackDisposable(new THREE.PlaneGeometry(1800, 1800));
    const waterMat = trackDisposable(
      new THREE.MeshStandardMaterial({
        color: '#0e9bd8',
        emissive: '#04385c',
        emissiveIntensity: 0.3,
        roughness: 0.18,
        metalness: 0.35,
      })
    );
    const water = new THREE.Mesh(waterGeo, waterMat);
    water.rotation.x = -Math.PI / 2;
    water.position.y = -2.5;
    root.add(water);

    // Sunlit green coastal island terrain inside & around circuit
    const islandGeo = trackDisposable(new THREE.CylinderGeometry(230, 265, 6, 48));
    const islandMat = trackDisposable(
      new THREE.MeshStandardMaterial({
        color: '#3bb55c',
        roughness: 0.85,
      })
    );
    const island = new THREE.Mesh(islandGeo, islandMat);
    island.position.y = -3.2;
    island.receiveShadow = true;
    root.add(island);

    // Modern architectural glass towers in the central park
    const towerGeo = trackDisposable(new THREE.BoxGeometry(1, 1, 1));
    const towerMat = trackDisposable(
      new THREE.MeshStandardMaterial({
        color: '#dff6ff',
        emissive: '#1e6e94',
        emissiveIntensity: 0.25,
        metalness: 0.72,
        roughness: 0.18,
      })
    );
    const towerCount = 26;
    const towers = new THREE.InstancedMesh(towerGeo, towerMat, towerCount);
    for (let i = 0; i < towerCount; i++) {
      const a = (i / towerCount) * Math.PI * 2;
      const r = 18 + (i % 4) * 15;
      const h = 24 + (i % 6) * 14;
      const w = 9 + (i % 3) * 4;
      dummy.position.set(Math.cos(a) * r, h / 2 - 2, Math.sin(a) * r);
      dummy.rotation.set(0, a * 0.5, 0);
      dummy.scale.set(w, h, w);
      dummy.updateMatrix();
      towers.setMatrixAt(i, dummy.matrix);
    }
    towers.instanceMatrix.needsUpdate = true;
    root.add(towers);

    // Stylized palm/cypress trees around the circuit (safely clear of road)
    const trunkGeo = trackDisposable(new THREE.CylinderGeometry(0.45, 0.7, 9, 8));
    const trunkMat = trackDisposable(new THREE.MeshStandardMaterial({ color: '#7a4d2c', roughness: 0.9 }));
    const crownGeo = trackDisposable(new THREE.DodecahedronGeometry(3.8, 1));
    const crownMat = trackDisposable(new THREE.MeshStandardMaterial({ color: '#27a348', roughness: 0.75 }));
    const treeCount = 64;
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
    const crowns = new THREE.InstancedMesh(crownGeo, crownMat, treeCount);
    let tIdx = 0;
    for (let i = 0; i < treeCount; i++) {
      const f = sampleTrackAtS(track, ((i + 0.3) / treeCount) * track.length);
      const side = i % 2 === 0 ? 1 : -1;
      const dist = deckHalfW + 8 + (i % 4) * 5;
      const pos = f.position.clone().addScaledVector(f.right, side * dist);
      pos.y = Math.max(0, pos.y - 4);
      dummy.position.set(pos.x, pos.y + 4.5, pos.z);
      dummy.rotation.set(0, i * 1.1, 0);
      dummy.scale.set(1, 0.9 + (i % 3) * 0.2, 1);
      dummy.updateMatrix();
      trunks.setMatrixAt(tIdx, dummy.matrix);

      dummy.position.set(pos.x, pos.y + 10.2, pos.z);
      dummy.scale.set(1.1, 0.85, 1.1);
      dummy.updateMatrix();
      crowns.setMatrixAt(tIdx, dummy.matrix);
      tIdx++;
    }
    trunks.instanceMatrix.needsUpdate = true;
    crowns.instanceMatrix.needsUpdate = true;
    root.add(trunks, crowns);

    // Fluffy clouds overhead
    const cloudGeo = trackDisposable(new THREE.SphereGeometry(14, 12, 10));
    const cloudMat = trackDisposable(
      new THREE.MeshStandardMaterial({
        color: '#ffffff',
        emissive: '#cceeff',
        emissiveIntensity: 0.25,
        roughness: 1,
      })
    );
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const r = 210 + (i % 3) * 70;
      const cloud = new THREE.Group();
      cloud.position.set(Math.cos(a) * r, 85 + (i % 4) * 14, Math.sin(a) * r);
      for (let j = -1; j <= 1; j++) {
        const puff = new THREE.Mesh(cloudGeo, cloudMat);
        puff.position.set(j * 11, j === 0 ? 3 : 0, (j % 2) * 5);
        puff.scale.set(1.4, 0.65, 1.0);
        cloud.add(puff);
      }
      root.add(cloud);
    }

    // Trackside Grandstand near start straight
    const standGroup = new THREE.Group();
    const standSample = sampleTrackAtS(track, 24);
    standGroup.position
      .copy(standSample.position)
      .addScaledVector(standSample.right, -(deckHalfW + 12));
    standGroup.quaternion.copy(trackFrameQuaternion(standSample));
    const standBodyGeo = trackDisposable(new THREE.BoxGeometry(10, 12, 46));
    const standBodyMat = trackDisposable(
      new THREE.MeshStandardMaterial({ color: '#e8eef5', roughness: 0.5 })
    );
    const standRoofGeo = trackDisposable(new THREE.BoxGeometry(12, 1.2, 48));
    const standRoofMat = trackDisposable(
      new THREE.MeshStandardMaterial({ color: '#e61e2a', roughness: 0.4 })
    );
    const standBody = new THREE.Mesh(standBodyGeo, standBodyMat);
    standBody.position.set(0, 4, 0);
    const standRoof = new THREE.Mesh(standRoofGeo, standRoofMat);
    standRoof.position.set(1.5, 11.5, 0);
    standGroup.add(standBody, standRoof);
    root.add(standGroup);
  } else {
    // Volcanic Neon Foundry!
    lavaTexture = trackDisposable(createLavaTexture());
    const lavaGeo = trackDisposable(new THREE.PlaneGeometry(1400, 1400));
    const lavaMat = trackDisposable(
      new THREE.MeshBasicMaterial({ map: lavaTexture })
    );
    const lava = new THREE.Mesh(lavaGeo, lavaMat);
    lava.rotation.x = -Math.PI / 2;
    lava.position.y = -14;
    root.add(lava);

    // Jagged obsidian volcanic spires
    const spireGeo = trackDisposable(new THREE.ConeGeometry(16, 85, 6));
    const spireMat = trackDisposable(
      new THREE.MeshStandardMaterial({
        color: '#221216',
        emissive: '#4d0c00',
        emissiveIntensity: 0.4,
        roughness: 0.85,
      })
    );
    const spireCount = 34;
    const spires = new THREE.InstancedMesh(spireGeo, spireMat, spireCount);
    for (let i = 0; i < spireCount; i++) {
      const a = (i / spireCount) * Math.PI * 2;
      const r = i % 3 === 0 ? 35 + (i % 4) * 12 : 225 + (i % 5) * 26;
      const hScale = 0.7 + (i % 5) * 0.32;
      dummy.position.set(Math.cos(a) * r, -18 + 38 * hScale, Math.sin(a) * r);
      dummy.rotation.set(0, i * 0.8, 0);
      dummy.scale.set(0.8 + (i % 3) * 0.4, hScale, 0.8 + (i % 4) * 0.35);
      dummy.updateMatrix();
      spires.setMatrixAt(i, dummy.matrix);
    }
    spires.instanceMatrix.needsUpdate = true;
    root.add(spires);

    // Fiery neon foundry arches over the track
    const archUs = [0.16, 0.33, 0.55, 0.74, 0.88];
    const archGeo = trackDisposable(new THREE.TorusGeometry(deckHalfW + 3.4, 0.9, 8, 22, Math.PI));
    const archMat = trackDisposable(
      new THREE.MeshStandardMaterial({
        color: '#2d1414',
        emissive: '#ff5500',
        emissiveIntensity: 0.85,
        metalness: 0.65,
        roughness: 0.3,
      })
    );
    for (const u of archUs) {
      const f = sampleTrackAtS(track, u * track.length);
      const arch = new THREE.Mesh(archGeo, archMat);
      arch.position.copy(f.position).addScaledVector(f.up, 0.5);
      arch.quaternion.copy(trackFrameQuaternion(f));
      root.add(arch);
    }
  }

  // Track support pillars beneath elevated segments (for coastal & volcanic)
  if (theme.worldType !== 'space') {
    const supGeo = trackDisposable(new THREE.CylinderGeometry(1.1, 1.5, 45, 8));
    const supMat = trackDisposable(
      new THREE.MeshStandardMaterial({
        color: theme.worldType === 'coastal' ? '#cbd5e1' : '#2a1818',
        roughness: 0.7,
        metalness: 0.25,
      })
    );
    const supCount = 36;
    const sups = new THREE.InstancedMesh(supGeo, supMat, supCount);
    for (let i = 0; i < supCount; i++) {
      const f = sampleTrackAtS(track, (i / supCount) * track.length);
      dummy.position.set(f.position.x, f.position.y - 24, f.position.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      sups.setMatrixAt(i, dummy.matrix);
    }
    sups.instanceMatrix.needsUpdate = true;
    root.add(sups);
  }

  const animate = (time: number, dt: number) => {
    // Scroll boost pad chevrons forward
    boostTexture.offset.y -= dt * 2.4;
    if (lavaTexture) {
      lavaTexture.offset.x += dt * 0.025;
      lavaTexture.offset.y += dt * 0.015;
    }

    // Bob & rotate active item boxes
    itemBoxMeshes.forEach((group, id) => {
      if (!group.visible) return;
      group.rotation.y = time * 1.9 + id * 0.7;
      group.rotation.x = Math.sin(time * 2.4 + id) * 0.24;
      group.children[1].rotation.y = -time * 3.5;
    });

    // Spin gold coins
    coinMeshes.forEach((mesh, id) => {
      if (!mesh.visible) return;
      mesh.rotation.y = time * 3.4 + id * 0.5;
    });

    // Slowly rotate orbital rings on Rainbow Starway
    for (let i = 0; i < orbitalRings.length; i++) {
      orbitalRings[i].rotation.z = time * (i % 2 === 0 ? 0.5 : -0.5);
    }
  };

  const setCountdownLights = (stage: 'off' | '3' | '2' | '1' | 'go') => {
    for (let i = 0; i < startLights.length; i++) {
      const m = startLights[i];
      if (stage === 'off') {
        m.color.set('#222230');
        m.emissive.set('#000000');
        m.emissiveIntensity = 0;
      } else if (stage === 'go') {
        m.color.set('#2bff78');
        m.emissive.set('#14ff66');
        m.emissiveIntensity = 2.6;
      } else {
        const litCount = stage === '3' ? 1 : stage === '2' ? 2 : 3;
        if (i < litCount) {
          m.color.set('#ff3333');
          m.emissive.set('#ff1e1e');
          m.emissiveIntensity = 2.4;
        } else {
          m.color.set('#222230');
          m.emissive.set('#000000');
          m.emissiveIntensity = 0;
        }
      }
    }
  };

  const dispose = () => {
    for (const d of disposables) d.dispose();
  };

  return {
    root,
    boostTexture,
    lavaTexture,
    startLights,
    itemBoxMeshes,
    coinMeshes,
    orbitalRings,
    animate,
    setCountdownLights,
    dispose,
  };
}
