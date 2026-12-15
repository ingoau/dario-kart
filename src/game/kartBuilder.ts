import * as THREE from 'three';
import type { RacerProfile, RacerState } from './types';

export interface BuiltKart {
  /** Root positioned on track surface (includes track frame orientation) */
  root: THREE.Group;
  /** Shadow disc glued to track surface (stays at yOffset=0 during jumps) */
  shadowMesh: THREE.Mesh;
  /** Inner chassis group that hops, leans, drifts, spins out, and does trick flips */
  bodyGroup: THREE.Group;
  /** Steerable front wheel pivots */
  frontLeftPivot: THREE.Group;
  frontRightPivot: THREE.Group;
  /** Rolling wheel meshes */
  wheels: THREE.Object3D[];
  /** Exhaust flame cones */
  flames: THREE.Mesh[];
  /** Super Star rainbow aura ring */
  starAura: THREE.Mesh;
  /** Painted body materials (for star rainbow flash) */
  paintMaterials: THREE.MeshStandardMaterial[];
  /** Base primary color */
  baseColor: THREE.Color;
  /** Driver head group for subtle look-into-turn animation */
  driverHead: THREE.Object3D;
  updateVisuals: (state: RacerState, time: number, dt: number) => void;
  dispose: () => void;
}

let cachedDarioCanvas: HTMLCanvasElement | null = null;
let cachedDarioTexture: THREE.CanvasTexture | null = null;
let darioLoadPromise: Promise<string> | null = null;

function drawDarioPortraitOnCanvas(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  size: number
): void {
  ctx.clearRect(0, 0, size, size);

  // Subtle warm background inside portrait medallion
  ctx.save();
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size * 0.46, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();

  ctx.fillStyle = '#e5c9ae';
  ctx.fillRect(0, 0, size, size);

  // Straighten Dario's smiling face from the 794x1330 cover art.
  // Face center in cover art is approx (292, 704), tilted ~-26 deg counter-clockwise.
  const scale = (size / 245) * (img.naturalWidth / 794);
  const faceX = img.naturalWidth * 0.368;
  const faceY = img.naturalHeight * 0.532;

  ctx.translate(size / 2, size / 2 + size * 0.02);
  ctx.rotate((25.5 * Math.PI) / 180);
  ctx.scale(scale, scale);
  ctx.drawImage(img, -faceX, -faceY);
  ctx.restore();

  // Crisp glossy crimson & white racing medallion border
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size * 0.46, 0, Math.PI * 2);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = size * 0.055;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size * 0.48, 0, Math.PI * 2);
  ctx.strokeStyle = '#e61e2a';
  ctx.lineWidth = size * 0.032;
  ctx.stroke();
}

export function getDarioPortraitTexture(): THREE.CanvasTexture {
  if (cachedDarioTexture) return cachedDarioTexture;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Immediate crisp fallback placeholder before PNG finishes loading
  ctx.fillStyle = '#e61e2a';
  ctx.beginPath();
  ctx.arc(128, 128, 120, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'italic 900 132px Impact, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('D', 128, 134);

  cachedDarioCanvas = canvas;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  cachedDarioTexture = texture;

  loadDarioPortraitDataUrl();
  return texture;
}

export function loadDarioPortraitDataUrl(): Promise<string> {
  if (darioLoadPromise) return darioLoadPromise;
  darioLoadPromise = new Promise((resolve) => {
    if (typeof window === 'undefined') {
      resolve('');
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const targetCanvas = cachedDarioCanvas ?? document.createElement('canvas');
      targetCanvas.width = 256;
      targetCanvas.height = 256;
      const ctx = targetCanvas.getContext('2d');
      if (ctx) {
        drawDarioPortraitOnCanvas(ctx, img, 256);
      }
      if (cachedDarioTexture) {
        cachedDarioTexture.needsUpdate = true;
      }
      try {
        resolve(targetCanvas.toDataURL('image/png'));
      } catch {
        resolve('/dario-kart.png');
      }
    };
    img.onerror = () => resolve('/dario-kart.png');
    img.src = '/dario-kart.png';
  });
  return darioLoadPromise;
}

function createEmblemTexture(letter: string, bg: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(64, 64, 60, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = bg;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(64, 64, 52, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = bg;
  ctx.font = 'italic 900 72px Impact, "Arial Black", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(letter, 64, 68);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 12, 64, 64, 60);
  grad.addColorStop(0, 'rgba(0,0,0,0.62)');
  grad.addColorStop(0.65, 'rgba(0,0,0,0.32)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}

let sharedShadowTexture: THREE.CanvasTexture | null = null;

export function buildKart(profile: RacerProfile): BuiltKart {
  const disposables: Array<{ dispose: () => void }> = [];
  const own = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };

  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // Soft ground shadow disc (stays on road surface while kart jumps)
  if (!sharedShadowTexture) sharedShadowTexture = createShadowTexture();
  const shadowGeo = own(new THREE.PlaneGeometry(2.85, 4.1));
  const shadowMat = own(
    new THREE.MeshBasicMaterial({
      map: sharedShadowTexture,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
    })
  );
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  shadowMesh.rotation.x = -Math.PI / 2;
  shadowMesh.position.y = 0.08;
  root.add(shadowMesh);

  const primaryMat = own(
    new THREE.MeshStandardMaterial({
      color: profile.primaryColor,
      metalness: 0.38,
      roughness: 0.22,
    })
  );
  const secondaryMat = own(
    new THREE.MeshStandardMaterial({
      color: profile.secondaryColor,
      metalness: 0.25,
      roughness: 0.3,
    })
  );
  const accentMat = own(
    new THREE.MeshStandardMaterial({
      color: profile.accentColor,
      emissive: profile.accentColor,
      emissiveIntensity: 0.65,
      roughness: 0.25,
    })
  );
  const darkMat = own(
    new THREE.MeshStandardMaterial({
      color: '#171924',
      metalness: 0.4,
      roughness: 0.55,
    })
  );
  const chromeMat = own(
    new THREE.MeshStandardMaterial({
      color: '#d8e3f0',
      metalness: 0.88,
      roughness: 0.16,
    })
  );

  // --- Sculpted Kart Chassis (Forward = -Z, Right = +X, Up = +Y) ---
  // Lower floor pan
  const floorPan = new THREE.Mesh(own(new THREE.BoxGeometry(1.72, 0.22, 3.15)), darkMat);
  floorPan.position.set(0, 0.34, 0.05);
  floorPan.castShadow = true;
  bodyGroup.add(floorPan);

  // Main body hull
  const mainHull = new THREE.Mesh(own(new THREE.BoxGeometry(1.55, 0.44, 2.25)), primaryMat);
  mainHull.position.set(0, 0.58, 0.15);
  mainHull.castShadow = true;
  bodyGroup.add(mainHull);

  // Aerodynamic sloped nose cone (-Z)
  const noseMain = new THREE.Mesh(own(new THREE.BoxGeometry(1.18, 0.38, 1.1)), primaryMat);
  noseMain.position.set(0, 0.52, -1.32);
  noseMain.rotation.x = 0.12;
  noseMain.castShadow = true;
  bodyGroup.add(noseMain);

  // Rounded front bumper lip
  const frontBumper = new THREE.Mesh(
    own(new THREE.CylinderGeometry(0.18, 0.2, 1.48, 12)),
    secondaryMat
  );
  frontBumper.rotation.z = Math.PI / 2;
  frontBumper.position.set(0, 0.36, -1.86);
  bodyGroup.add(frontBumper);

  // Emblem badge on nose hood
  const emblemTex = own(createEmblemTexture(profile.emblem, profile.primaryColor));
  const emblemMesh = new THREE.Mesh(
    own(new THREE.CircleGeometry(0.32, 20)),
    own(new THREE.MeshBasicMaterial({ map: emblemTex }))
  );
  emblemMesh.position.set(0, 0.74, -1.36);
  emblemMesh.rotation.x = -Math.PI / 2 + 0.14;
  bodyGroup.add(emblemMesh);

  // Left & Right Sculpted Sidepods with Neon Trim
  const podGeo = own(new THREE.BoxGeometry(0.42, 0.36, 1.65));
  const trimGeo = own(new THREE.BoxGeometry(0.45, 0.09, 1.42));
  for (const side of [-1, 1]) {
    const pod = new THREE.Mesh(podGeo, secondaryMat);
    pod.position.set(side * 0.92, 0.5, 0.08);
    pod.castShadow = true;
    bodyGroup.add(pod);

    const trim = new THREE.Mesh(trimGeo, accentMat);
    trim.position.set(side * 0.93, 0.54, 0.08);
    bodyGroup.add(trim);
  }

  // Rear Engine Cowling & Spoiler Wing (+Z)
  const engineBlock = new THREE.Mesh(own(new THREE.BoxGeometry(1.1, 0.48, 0.85)), darkMat);
  engineBlock.position.set(0, 0.74, 1.15);
  engineBlock.castShadow = true;
  bodyGroup.add(engineBlock);

  const wingStrutGeo = own(new THREE.BoxGeometry(0.1, 0.56, 0.26));
  for (const side of [-0.52, 0.52]) {
    const strut = new THREE.Mesh(wingStrutGeo, darkMat);
    strut.position.set(side, 1.12, 1.42);
    strut.rotation.x = 0.2;
    bodyGroup.add(strut);
  }
  const wingBlade = new THREE.Mesh(own(new THREE.BoxGeometry(1.78, 0.12, 0.44)), primaryMat);
  wingBlade.position.set(0, 1.38, 1.52);
  wingBlade.rotation.x = 0.16;
  wingBlade.castShadow = true;
  bodyGroup.add(wingBlade);

  const wingTipGeo = own(new THREE.BoxGeometry(0.08, 0.34, 0.5));
  for (const side of [-0.88, 0.88]) {
    const tip = new THREE.Mesh(wingTipGeo, secondaryMat);
    tip.position.set(side, 1.38, 1.52);
    bodyGroup.add(tip);
  }

  // Twin Angled Chrome Exhaust Pipes + Boost Flame Cones
  const pipeGeo = own(new THREE.CylinderGeometry(0.14, 0.17, 0.72, 12));
  const flameGeo = own(new THREE.ConeGeometry(0.22, 1.45, 10));
  flameGeo.rotateX(Math.PI / 2); // Point cone tip toward +Z (behind kart)
  const flames: THREE.Mesh[] = [];
  for (const side of [-0.36, 0.36]) {
    const pipe = new THREE.Mesh(pipeGeo, chromeMat);
    pipe.position.set(side, 0.92, 1.58);
    pipe.rotation.x = Math.PI / 2 - 0.35;
    pipe.rotation.z = side * -0.25;
    bodyGroup.add(pipe);

    const flameMat = own(
      new THREE.MeshBasicMaterial({
        color: '#38e8ff',
        transparent: true,
        opacity: 0.92,
      })
    );
    const flame = new THREE.Mesh(flameGeo, flameMat);
    flame.position.set(side * 1.1, 1.0, 2.22);
    flame.visible = false;
    bodyGroup.add(flame);
    flames.push(flame);
  }

  // Racing Seat & Steering Column
  const seatBack = new THREE.Mesh(own(new THREE.BoxGeometry(0.92, 0.82, 0.24)), darkMat);
  seatBack.position.set(0, 1.0, 0.65);
  seatBack.rotation.x = 0.18;
  bodyGroup.add(seatBack);

  const steeringCol = new THREE.Mesh(
    own(new THREE.CylinderGeometry(0.06, 0.06, 0.65, 8)),
    darkMat
  );
  steeringCol.position.set(0, 0.96, -0.45);
  steeringCol.rotation.x = 0.65;
  bodyGroup.add(steeringCol);

  const steeringWheel = new THREE.Mesh(own(new THREE.TorusGeometry(0.24, 0.05, 8, 16)), darkMat);
  steeringWheel.position.set(0, 1.16, -0.25);
  steeringWheel.rotation.x = 0.5;
  bodyGroup.add(steeringWheel);

  // --- Driver Torso, Arms & Iconic Head ---
  const driverTorso = new THREE.Mesh(
    own(new THREE.CylinderGeometry(0.32, 0.38, 0.62, 12)),
    profile.isPlayer ? primaryMat : secondaryMat
  );
  driverTorso.position.set(0, 1.12, 0.22);
  driverTorso.castShadow = true;
  bodyGroup.add(driverTorso);

  // Driver arms reaching forward toward steering wheel
  const armGeo = own(new THREE.CylinderGeometry(0.1, 0.1, 0.56, 8));
  for (const side of [-0.36, 0.36]) {
    const arm = new THREE.Mesh(armGeo, primaryMat);
    arm.position.set(side, 1.18, -0.02);
    arm.rotation.x = Math.PI / 2 - 0.18;
    arm.rotation.z = side * 0.45;
    bodyGroup.add(arm);
  }

  const driverHead = new THREE.Group();
  driverHead.position.set(0, 1.76, 0.22);
  bodyGroup.add(driverHead);

  if (profile.helmetStyle === 'dario') {
    // Crisp sculpted 3D circular medallion showing Dario's smiling face upright!
    const darioTex = getDarioPortraitTexture();
    const headThickness = 0.28;
    const rimMesh = new THREE.Mesh(
      own(new THREE.CylinderGeometry(0.68, 0.68, headThickness, 28)),
      primaryMat
    );
    rimMesh.rotation.x = Math.PI / 2;
    rimMesh.castShadow = true;
    driverHead.add(rimMesh);

    const faceGeo = own(new THREE.CircleGeometry(0.66, 28));
    const faceMat = own(
      new THREE.MeshBasicMaterial({
        map: darioTex,
      })
    );
    // Rear-facing portrait (visible to player's chase camera!)
    const rearFace = new THREE.Mesh(faceGeo, faceMat);
    rearFace.position.z = headThickness / 2 + 0.01;
    driverHead.add(rearFace);

    // Front-facing portrait (visible when looking from front / menu orbit!)
    const frontFace = new THREE.Mesh(faceGeo, faceMat);
    frontFace.position.z = -(headThickness / 2 + 0.01);
    frontFace.rotation.y = Math.PI;
    driverHead.add(frontFace);
  } else {
    // Stylized Rival Helmet / Character Head
    const skinMat = own(new THREE.MeshStandardMaterial({ color: '#f2c19d', roughness: 0.5 }));
    const headSphere = new THREE.Mesh(own(new THREE.SphereGeometry(0.45, 18, 14)), skinMat);
    headSphere.castShadow = true;
    driverHead.add(headSphere);

    const helmetDome = new THREE.Mesh(
      own(new THREE.SphereGeometry(0.49, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.62)),
      primaryMat
    );
    helmetDome.position.y = 0.04;
    driverHead.add(helmetDome);

    // Visor facing forward (-Z)
    const visor = new THREE.Mesh(
      own(new THREE.BoxGeometry(0.68, 0.22, 0.26)),
      own(
        new THREE.MeshStandardMaterial({
          color: '#111827',
          emissive: profile.accentColor,
          emissiveIntensity: 0.45,
          metalness: 0.85,
          roughness: 0.1,
        })
      )
    );
    visor.position.set(0, 0.04, -0.34);
    driverHead.add(visor);

    // Distinct silhouette topper per rival!
    if (profile.helmetStyle === 'crown') {
      const crown = new THREE.Mesh(
        own(new THREE.CylinderGeometry(0.28, 0.22, 0.28, 6)),
        own(new THREE.MeshStandardMaterial({ color: '#ffd93d', metalness: 0.8, roughness: 0.2 }))
      );
      crown.position.y = 0.56;
      driverHead.add(crown);
    } else if (profile.helmetStyle === 'spikes') {
      const spikeGeo = own(new THREE.ConeGeometry(0.11, 0.34, 6));
      for (const sx of [-0.26, 0, 0.26]) {
        const spike = new THREE.Mesh(spikeGeo, secondaryMat);
        spike.position.set(sx, 0.54, sx === 0 ? 0 : 0.08);
        spike.rotation.z = -sx * 1.1;
        driverHead.add(spike);
      }
    } else if (profile.helmetStyle === 'cap') {
      const cap = new THREE.Mesh(
        own(new THREE.SphereGeometry(0.6, 16, 12)),
        secondaryMat
      );
      cap.scale.set(1.05, 0.72, 1.05);
      cap.position.y = 0.34;
      driverHead.add(cap);
    } else if (profile.helmetStyle === 'crest') {
      const crest = new THREE.Mesh(own(new THREE.BoxGeometry(0.16, 0.32, 0.65)), accentMat);
      crest.position.set(0, 0.48, 0.08);
      driverHead.add(crest);
    } else if (profile.helmetStyle === 'star') {
      const halo = new THREE.Mesh(own(new THREE.TorusGeometry(0.32, 0.055, 8, 18)), accentMat);
      halo.rotation.x = Math.PI / 2;
      halo.position.y = 0.62;
      driverHead.add(halo);
    }
  }

  // --- 4 Detailed Racing Wheels with MK8 Anti-Gravity Cyan Glow Rims ---
  const wheels: THREE.Object3D[] = [];
  const tireGeo = own(new THREE.CylinderGeometry(0.42, 0.42, 0.42, 18));
  tireGeo.rotateZ(Math.PI / 2);
  const tireMat = own(new THREE.MeshStandardMaterial({ color: '#14151c', roughness: 0.82 }));
  const hubGeo = own(new THREE.CylinderGeometry(0.24, 0.24, 0.45, 12));
  hubGeo.rotateZ(Math.PI / 2);
  const glowRingGeo = own(new THREE.TorusGeometry(0.29, 0.045, 8, 18));
  glowRingGeo.rotateY(Math.PI / 2);
  const glowRingMat = own(
    new THREE.MeshBasicMaterial({ color: '#38e8ff' })
  );

  const makeWheelAssembly = (isRear: boolean): THREE.Group => {
    const wg = new THREE.Group();
    const scale = isRear ? 1.12 : 0.96;
    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.scale.set(isRear ? 1.18 : 0.95, scale, scale);
    tire.castShadow = true;
    wg.add(tire);

    const hub = new THREE.Mesh(hubGeo, chromeMat);
    hub.scale.set(isRear ? 1.18 : 0.95, scale, scale);
    wg.add(hub);

    // Outer glowing MK8 rim accent
    for (const side of [-1, 1]) {
      const ring = new THREE.Mesh(glowRingGeo, glowRingMat);
      ring.position.x = side * (isRear ? 0.26 : 0.21);
      ring.scale.setScalar(scale);
      wg.add(ring);
    }
    wheels.push(wg);
    return wg;
  };

  const frontLeftPivot = new THREE.Group();
  frontLeftPivot.position.set(-1.18, 0.42, -1.08);
  frontLeftPivot.add(makeWheelAssembly(false));
  bodyGroup.add(frontLeftPivot);

  const frontRightPivot = new THREE.Group();
  frontRightPivot.position.set(1.18, 0.42, -1.08);
  frontRightPivot.add(makeWheelAssembly(false));
  bodyGroup.add(frontRightPivot);

  const rearLeft = makeWheelAssembly(true);
  rearLeft.position.set(-1.26, 0.47, 1.02);
  bodyGroup.add(rearLeft);

  const rearRight = makeWheelAssembly(true);
  rearRight.position.set(1.26, 0.47, 1.02);
  bodyGroup.add(rearRight);

  // Super Star Invincibility Aura Ring
  const starAura = new THREE.Mesh(
    own(new THREE.TorusGeometry(1.75, 0.14, 10, 28)),
    own(
      new THREE.MeshBasicMaterial({
        color: '#ffe838',
        transparent: true,
        opacity: 0.85,
      })
    )
  );
  starAura.rotation.x = Math.PI / 2;
  starAura.position.y = 0.72;
  starAura.visible = false;
  bodyGroup.add(starAura);

  const baseColor = new THREE.Color(profile.primaryColor);
  const paintMaterials = [primaryMat];
  const tempColor = new THREE.Color();

  const updateVisuals = (state: RacerState, time: number, _dt: number) => {
    // Hop + Jump elevation
    const hopOffset = state.hopTimer > 0 ? Math.sin((state.hopTimer / 0.18) * Math.PI) * 0.45 : 0;
    bodyGroup.position.y = state.yOffset + hopOffset;

    // Shadow shrinks softly when airborne
    const heightScale = Math.max(0.45, 1 - state.yOffset * 0.07);
    shadowMesh.scale.setScalar(heightScale);
    (shadowMesh.material as THREE.MeshBasicMaterial).opacity = 0.85 * heightScale;

    // Kart yaw: -heading + visual drift slip angle + spinOut wipeout angle
    const driftSlipVisual = state.driftDir * 0.34;
    const trickPitch = state.trickSpin > 0 ? state.trickSpin * Math.PI * 2 : 0;
    const targetRoll =
      state.driftDir !== 0
        ? state.driftDir * 0.13
        : -state.steerVisual * 0.08;

    bodyGroup.rotation.order = 'YXZ';
    bodyGroup.rotation.y = -state.heading - driftSlipVisual + state.spinOutAngle;
    bodyGroup.rotation.z = targetRoll;
    bodyGroup.rotation.x =
      trickPitch + (state.airborne ? Math.max(-0.32, Math.min(0.32, state.vy * 0.025)) : 0);

    // Subtle driver head turn into corners
    driverHead.rotation.y = -state.steerVisual * 0.32;

    // Steer front wheels + spin all 4 wheels
    const wheelSteerAngle = -state.steerVisual * 0.42;
    frontLeftPivot.rotation.y = wheelSteerAngle;
    frontRightPivot.rotation.y = wheelSteerAngle;
    for (const w of wheels) {
      w.rotation.x = -state.wheelSpin;
    }

    // Animated Exhaust Boost Flames
    const boosting = state.boostTimer > 0 || state.starTimer > 0;
    for (const flame of flames) {
      flame.visible = boosting;
      if (boosting) {
        const pulse = 0.85 + Math.sin(time * 48) * 0.25;
        flame.scale.set(pulse, pulse, 0.9 + state.boostStrength * 1.9 * pulse);
        const fMat = flame.material as THREE.MeshBasicMaterial;
        if (state.starTimer > 0) {
          tempColor.setHSL((time * 2.5) % 1, 1, 0.62);
          fMat.color.copy(tempColor);
        } else if (state.boostStrength >= 0.42) {
          fMat.color.set('#ff47e0'); // Ultra magenta flame
        } else if (state.boostStrength >= 0.3) {
          fMat.color.set('#ff8c1a'); // Super orange flame
        } else {
          fMat.color.set('#2eeeff'); // Mini cyan flame
        }
      }
    }

    // Super Star rainbow pulsing glow
    if (state.starTimer > 0) {
      starAura.visible = true;
      starAura.rotation.z = time * 6;
      tempColor.setHSL((time * 2.2) % 1, 0.95, 0.56);
      (starAura.material as THREE.MeshBasicMaterial).color.copy(tempColor);
      for (const m of paintMaterials) {
        m.color.copy(tempColor);
        m.emissive.copy(tempColor);
        m.emissiveIntensity = 0.6;
      }
    } else {
      starAura.visible = false;
      for (const m of paintMaterials) {
        m.color.copy(baseColor);
        m.emissive.set('#000000');
        m.emissiveIntensity = 0;
      }
    }
  };

  const dispose = () => {
    for (const d of disposables) d.dispose();
  };

  return {
    root,
    shadowMesh,
    bodyGroup,
    frontLeftPivot,
    frontRightPivot,
    wheels,
    flames,
    starAura,
    paintMaterials,
    baseColor,
    driverHead,
    updateVisuals,
    dispose,
  };
}
