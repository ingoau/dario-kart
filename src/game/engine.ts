import * as THREE from 'three';
import { AudioEngine } from './audio';
import { buildKart, type BuiltKart } from './kartBuilder';
import { ParticleSystem } from './particles';
import {
  createPhysicsWorld,
  getPlayerRacer,
  stepPhysicsWorld,
  type PhysicsWorldState,
} from './physics';
import { buildTrackVisuals, type BuiltTrackVisuals } from './trackBuilder';
import {
  buildTrackData,
  sampleTrackAtS,
  signedCyclicDeltaS,
  trackFrameQuaternion,
  trackToWorldPosition,
  worldToMinimap,
} from './tracks';
import {
  GRAND_PRIX_ORDER,
  GRAND_PRIX_POINTS,
  RACER_PROFILES,
  SPEED_CLASS_MULTIPLIER,
  type GameMode,
  type HudSnapshot,
  type InputState,
  type ItemType,
  type RaceEvent,
  type RacePhase,
  type SpeedClass,
  type TrackData,
  type TrackId,
} from './types';

const ALL_ITEMS: ItemType[] = [
  'mushroom',
  'triple_mushroom',
  'banana',
  'green_shell',
  'red_shell',
  'star',
  'blue_shell',
];

function pickRandom<T>(list: readonly T[]): T {
  return list[Math.floor(Math.random() * list.length)];
}

const CALLOUT_POOLS = {
  rocketStart: [
    'CHINCHILLA-OPTIMAL START!',
    'EXPONENTIAL SCALING START!',
    '10× COMPUTE LAUNCH!',
    'ROCKET START — ASL-3!',
  ],
  rocketStall: ['OVERFITTING THE START!', 'GRADIENT EXPLOSION!', 'OVER-REV STALL!'],
  miniTurbo: ['MINI-TURBO!', 'TOKEN BURST!', 'FAST INFERENCE!'],
  superTurbo: ['SUPER MINI-TURBO!', 'SONNET OVERDRIVE!', 'CONTEXT WINDOW BOOST!'],
  ultraTurbo: [
    'ULTRA MINI-TURBO!',
    'EMERGENT SPEED!',
    'OPUS-CLASS TURBO!',
    '10²⁶ FLOPs SURGE!',
  ],
  trickBoost: [
    'CONSTITUTIONAL TRICK!',
    'INTERPRETABLE AIR!',
    'GOLDEN GATE JUMP!',
    'SPARSE AUTOENCODER FLIP!',
  ],
  draftBoost: [
    'ATTENTION MECHANISM DRAFT!',
    'SLIPSTREAM ALIGNMENT!',
    'KV-CACHE DRAFT BOOST!',
  ],
  star: [
    'MACHINES OF LOVING SPEED!',
    '100% CONSTITUTIONAL STAR!',
    'HELPFUL · HARMLESS · INVINCIBLE!',
  ],
  wipeout: [
    'OUT OF DISTRIBUTION!',
    'HALLUCINATED THE APEX!',
    'REWARD HACKED!',
    'MISALIGNED SPIN-OUT!',
  ],
  victory: [
    '1ST PLACE — SCALING LAWS CONFIRMED!',
    '1ST PLACE — MACHINES OF LOVING DRIFT!',
    '1ST PLACE — DARIO TAKES THE CUP!',
  ],
} as const;

const BEST_TIME_STORAGE_KEY = 'dario-kart-8-best-times-v1';

export type BestTimesMap = Record<string, number>;

export function loadBestTimes(): BestTimesMap {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(BEST_TIME_STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as BestTimesMap;
  } catch {
    return {};
  }
}

function saveBestTime(trackId: TrackId, speedClass: SpeedClass, timeSec: number): boolean {
  if (typeof window === 'undefined') return false;
  const key = `${trackId}_${speedClass}`;
  const map = loadBestTimes();
  const prev = map[key];
  if (prev === undefined || timeSec < prev) {
    map[key] = timeSec;
    try {
      window.localStorage.setItem(BEST_TIME_STORAGE_KEY, JSON.stringify(map));
    } catch {
      // ignore storage quota errors
    }
    return true;
  }
  return false;
}

export class DarioKartEngine {
  private canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private hemiLight: THREE.HemisphereLight;
  private sunLight: THREE.DirectionalLight;

  private audio = new AudioEngine();
  private particles = new ParticleSystem();

  private trackData!: TrackData;
  private trackVisuals: BuiltTrackVisuals | null = null;
  private world!: PhysicsWorldState;
  private karts = new Map<string, BuiltKart>();

  // Dynamic 3D meshes for transient world objects
  private dynamicGroup = new THREE.Group();
  private bananaMeshes = new Map<number, THREE.Group>();
  private projectileMeshes = new Map<number, THREE.Group>();
  private droppedCoinMeshes = new Map<number, THREE.Mesh>();

  // Shared geometries & materials for dynamic objects
  private sharedBananaGeo = new THREE.ConeGeometry(0.24, 1.15, 8);
  private sharedBananaMat = new THREE.MeshStandardMaterial({
    color: '#ffe82b',
    emissive: '#c28500',
    emissiveIntensity: 0.35,
    roughness: 0.4,
  });
  private sharedShellGeo = new THREE.SphereGeometry(0.75, 16, 12);
  private sharedShellRingGeo = new THREE.TorusGeometry(0.72, 0.16, 8, 18);
  private sharedDroppedCoinGeo = new THREE.CylinderGeometry(0.58, 0.58, 0.16, 16);
  private sharedDroppedCoinMat = new THREE.MeshStandardMaterial({
    color: '#ffe038',
    emissive: '#ff9800',
    emissiveIntensity: 0.55,
    metalness: 0.85,
    roughness: 0.2,
  });

  // Game & Championship State
  private phase: RacePhase = 'menu';
  private trackId: TrackId = 'rainbow';
  private speedClass: SpeedClass = '100cc';
  private mode: GameMode = 'grandprix';
  private grandPrixIndex = 0;
  private grandPrixPoints = new Map<string, number>();

  // Input
  private keyState: Record<string, boolean> = {};
  private touchState: Partial<InputState> = {};
  private itemPressedLatch = false;
  private prevItemDown = false;

  // Camera & Juice State
  private camPos = new THREE.Vector3(0, 18, 160);
  private camLook = new THREE.Vector3(0, 14, 140);
  private cameraShake = 0;
  private goFlashTimer = 0;
  private callout: { text: string; color: string; id: number; timer: number } | null = null;
  private calloutCounter = 1;
  private rouletteTickAcc = 0;
  private rouletteIconIdx = 0;
  private isNewRecord = false;
  private fireworkTimer = 0;

  // Loop & Callback
  private rafId = 0;
  private lastFrameTime = 0;
  private elapsedTime = 0;
  private hudEmitAcc = 0;
  private onHudUpdate: (snapshot: HudSnapshot, trackData: TrackData) => void;
  private onBestTimesUpdate?: (times: BestTimesMap) => void;
  private disposed = false;

  // Temp vectors to avoid allocations in render loop
  private tmpVecA = new THREE.Vector3();
  private tmpVecB = new THREE.Vector3();
  private tmpVecC = new THREE.Vector3();
  private tmpQuat = new THREE.Quaternion();

  constructor(
    canvas: HTMLCanvasElement,
    onHudUpdate: (snapshot: HudSnapshot, trackData: TrackData) => void,
    onBestTimesUpdate?: (times: BestTimesMap) => void
  ) {
    this.canvas = canvas;
    this.onHudUpdate = onHudUpdate;
    this.onBestTimesUpdate = onBestTimesUpdate;

    this.sharedDroppedCoinGeo.rotateX(Math.PI / 2);

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(
      66,
      window.innerWidth / Math.max(1, window.innerHeight),
      0.2,
      1400
    );

    this.hemiLight = new THREE.HemisphereLight('#b7dfff', '#4e1272', 1.4);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#fff2e6', 2.4);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 260;
    const d = 55;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.scene.add(this.particles.mesh);
    this.scene.add(this.dynamicGroup);

    // Build all 8 karts once
    for (const profile of RACER_PROFILES) {
      const built = buildKart(profile);
      this.karts.set(profile.id, built);
      this.scene.add(built.root);
      this.grandPrixPoints.set(profile.id, 0);
    }

    // Load default track for live attract mode menu
    this.loadTrack(this.trackId);

    // Event listeners
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);

    this.lastFrameTime = performance.now();
    this.emitHud();
    this.rafId = requestAnimationFrame(this.loop);
  }

  public getTrackData(): TrackData {
    return this.trackData;
  }

  public previewTrack(trackId: TrackId): void {
    if (this.trackId === trackId && this.phase === 'menu') return;
    this.trackId = trackId;
    if (this.phase === 'menu') {
      this.loadTrack(trackId);
      this.emitHud();
    }
  }

  public setSpeedClass(sc: SpeedClass): void {
    this.speedClass = sc;
    this.emitHud();
  }

  public setGameMode(mode: GameMode): void {
    this.mode = mode;
    this.emitHud();
  }

  public startRace(options?: {
    trackId?: TrackId;
    speedClass?: SpeedClass;
    mode?: GameMode;
    continueGrandPrix?: boolean;
  }): void {
    this.audio.unlock();

    if (options?.speedClass) this.speedClass = options.speedClass;
    if (options?.mode) this.mode = options.mode;

    if (this.mode === 'grandprix') {
      if (options?.continueGrandPrix) {
        this.grandPrixIndex = Math.min(GRAND_PRIX_ORDER.length - 1, this.grandPrixIndex + 1);
      } else {
        this.grandPrixIndex = 0;
        for (const p of RACER_PROFILES) this.grandPrixPoints.set(p.id, 0);
      }
      this.trackId = GRAND_PRIX_ORDER[this.grandPrixIndex];
    } else if (options?.trackId) {
      this.trackId = options.trackId;
    }

    this.loadTrack(this.trackId);
    this.phase = 'countdown';
    this.goFlashTimer = 0;
    this.isNewRecord = false;
    this.callout = null;
    this.itemPressedLatch = false;
    this.prevItemDown = false;
    this.audio.stopMusic();
    this.trackVisuals?.setCountdownLights('off');

    // Snap chase camera cleanly behind Dario on the starting grid
    const player = getPlayerRacer(this.world);
    const f = sampleTrackAtS(this.trackData, player.s);
    this.camPos
      .copy(f.position)
      .addScaledVector(f.right, player.lateral)
      .addScaledVector(f.tangent, -11)
      .addScaledVector(f.up, 5.2);
    this.camLook
      .copy(f.position)
      .addScaledVector(f.right, player.lateral)
      .addScaledVector(f.tangent, 14)
      .addScaledVector(f.up, 1.6);

    this.emitHud();
  }

  public restartCurrentRace(): void {
    this.startRace({
      trackId: this.trackId,
      speedClass: this.speedClass,
      mode: this.mode,
      continueGrandPrix: false,
    });
  }

  public nextGrandPrixRace(): void {
    if (this.mode !== 'grandprix') {
      this.returnToMenu();
      return;
    }
    if (this.grandPrixIndex + 1 >= GRAND_PRIX_ORDER.length) {
      this.phase = 'podium';
      this.emitHud();
      return;
    }
    this.startRace({ continueGrandPrix: true });
  }

  public togglePause(): void {
    if (this.phase === 'racing') {
      this.phase = 'paused';
      this.audio.updateEngine(0, false, false, false);
      this.emitHud();
    } else if (this.phase === 'paused') {
      this.phase = 'racing';
      this.lastFrameTime = performance.now();
      this.emitHud();
    }
  }

  public returnToMenu(): void {
    this.phase = 'menu';
    this.audio.stopMusic();
    this.audio.updateEngine(0, false, false, false);
    this.loadTrack(this.trackId);
    this.emitHud();
  }

  public toggleMute(): boolean {
    this.audio.unlock();
    const m = this.audio.toggleMute();
    this.emitHud();
    return m;
  }

  public triggerItemUse(): void {
    this.audio.unlock();
    this.itemPressedLatch = true;
  }

  public setTouchInput(field: keyof InputState, value: boolean): void {
    this.audio.unlock();
    this.touchState[field] = value;
    if (field === 'item' && value) {
      this.itemPressedLatch = true;
    }
  }

  private loadTrack(trackId: TrackId): void {
    if (this.trackVisuals) {
      this.scene.remove(this.trackVisuals.root);
      this.trackVisuals.dispose();
      this.trackVisuals = null;
    }
    this.clearDynamicMeshes();
    this.particles.clear();

    this.trackData = buildTrackData(trackId);
    this.world = createPhysicsWorld(this.trackData, this.speedClass);
    this.trackVisuals = buildTrackVisuals(
      this.trackData,
      this.world.itemBoxes,
      this.world.coins
    );
    this.scene.add(this.trackVisuals.root);

    // Apply track lighting & fog theme
    const theme = this.trackData.config.theme;
    this.scene.fog = new THREE.FogExp2(theme.fogColor, theme.fogDensity);
    this.hemiLight.color.set(theme.ambientSky);
    this.hemiLight.groundColor.set(theme.ambientGround);
    this.hemiLight.intensity = theme.ambientIntensity;
    this.sunLight.color.set(theme.sunColor);
    this.sunLight.intensity = theme.sunIntensity;

    // Position all karts immediately on the grid
    this.syncKartTransforms(0);
  }

  private disposeGroupResources(group: THREE.Object3D): void {
    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        if (
          obj.geometry !== this.sharedBananaGeo &&
          obj.geometry !== this.sharedShellGeo &&
          obj.geometry !== this.sharedShellRingGeo &&
          obj.geometry !== this.sharedDroppedCoinGeo
        ) {
          obj.geometry.dispose();
        }
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (m !== this.sharedBananaMat && m !== this.sharedDroppedCoinMat) {
            m.dispose();
          }
        }
      }
    });
  }

  private clearDynamicMeshes(): void {
    this.bananaMeshes.forEach((g) => this.dynamicGroup.remove(g));
    this.bananaMeshes.clear();
    this.projectileMeshes.forEach((g) => {
      this.dynamicGroup.remove(g);
      this.disposeGroupResources(g);
    });
    this.projectileMeshes.clear();
    this.droppedCoinMeshes.forEach((m) => this.dynamicGroup.remove(m));
    this.droppedCoinMeshes.clear();
  }

  private createBananaMesh(): THREE.Group {
    const g = new THREE.Group();
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const peel = new THREE.Mesh(this.sharedBananaGeo, this.sharedBananaMat);
      peel.position.set(Math.cos(a) * 0.28, 0.45, Math.sin(a) * 0.28);
      peel.rotation.z = Math.cos(a) * 0.48 + Math.PI;
      peel.rotation.x = Math.sin(a) * 0.48;
      g.add(peel);
    }
    return g;
  }

  private createShellMesh(type: 'green_shell' | 'red_shell' | 'blue_shell'): THREE.Group {
    const g = new THREE.Group();
    const color =
      type === 'green_shell'
        ? '#26e85c'
        : type === 'red_shell'
          ? '#ff2e44'
          : '#2498ff';
    const shellMat = new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.55,
      roughness: 0.22,
      metalness: 0.3,
    });
    const dome = new THREE.Mesh(this.sharedShellGeo, shellMat);
    dome.scale.set(1.15, 0.78, 1.15);
    dome.position.y = 0.65;
    g.add(dome);

    const rimMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.4 });
    const rim = new THREE.Mesh(this.sharedShellRingGeo, rimMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.45;
    g.add(rim);

    if (type === 'blue_shell') {
      // Spikes + glowing white wings on the Spiny Blue Shell!
      const spikeGeo = new THREE.ConeGeometry(0.18, 0.52, 6);
      const spikeMat = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#a0e7ff', emissiveIntensity: 0.5 });
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const spike = new THREE.Mesh(spikeGeo, spikeMat);
        spike.position.set(Math.cos(a) * 0.55, 1.15, Math.sin(a) * 0.55);
        spike.rotation.z = -Math.cos(a) * 0.45;
        spike.rotation.x = Math.sin(a) * 0.45;
        g.add(spike);
      }
      const wingGeo = new THREE.BoxGeometry(0.9, 0.12, 0.45);
      for (const side of [-1, 1]) {
        const wing = new THREE.Mesh(wingGeo, spikeMat);
        wing.position.set(side * 1.1, 0.95, 0);
        wing.rotation.z = side * 0.35;
        g.add(wing);
      }
    }
    return g;
  }

  private pollInput(): InputState {
    const k = this.keyState;
    const t = this.touchState;

    let gpGas = false;
    let gpBrake = false;
    let gpLeft = false;
    let gpRight = false;
    let gpDrift = false;
    let gpItem = false;
    let gpLookBack = false;

    if (typeof navigator !== 'undefined' && navigator.getGamepads) {
      const pads = navigator.getGamepads();
      const gp = pads[0];
      if (gp) {
        const axisX = gp.axes[0] ?? 0;
        gpLeft = axisX < -0.25 || !!gp.buttons[14]?.pressed;
        gpRight = axisX > 0.25 || !!gp.buttons[15]?.pressed;
        gpGas = !!gp.buttons[0]?.pressed || (gp.buttons[7]?.value ?? 0) > 0.25;
        gpBrake = !!gp.buttons[1]?.pressed || (gp.buttons[6]?.value ?? 0) > 0.25;
        gpDrift = !!gp.buttons[5]?.pressed;
        gpItem = !!gp.buttons[4]?.pressed || !!gp.buttons[2]?.pressed;
        gpLookBack = !!gp.buttons[3]?.pressed;
      }
    }

    const itemDown = Boolean(
      k['KeyE'] ||
        k['KeyF'] ||
        k['Enter'] ||
        k['KeyX'] ||
        t.item ||
        gpItem
    );
    const itemTriggered = this.itemPressedLatch || (itemDown && !this.prevItemDown);
    this.prevItemDown = itemDown;
    this.itemPressedLatch = false;

    return {
      gas: Boolean(k['ArrowUp'] || k['KeyW'] || t.gas || gpGas),
      brake: Boolean(k['ArrowDown'] || k['KeyS'] || t.brake || gpBrake),
      left: Boolean(k['ArrowLeft'] || k['KeyA'] || t.left || gpLeft),
      right: Boolean(k['ArrowRight'] || k['KeyD'] || t.right || gpRight),
      drift: Boolean(k['Space'] || k['ShiftLeft'] || k['ShiftRight'] || t.drift || gpDrift),
      item: itemTriggered,
      lookBack: Boolean(k['KeyC'] || k['KeyB'] || t.lookBack || gpLookBack),
    };
  }

  private showCallout(text: string, color: string, duration = 1.6): void {
    this.callout = {
      text,
      color,
      id: this.calloutCounter++,
      timer: duration,
    };
  }

  private handleEvents(events: RaceEvent[]): void {
    for (const ev of events) {
      if (ev.type === 'countdown_tick') {
        this.audio.playCountdown(false);
        const stage = ev.tier === 3 ? '3' : ev.tier === 2 ? '2' : '1';
        this.trackVisuals?.setCountdownLights(stage);
      } else if (ev.type === 'countdown_go') {
        this.phase = 'racing';
        this.goFlashTimer = 0.85;
        this.audio.playCountdown(true);
        this.audio.startMusic(this.trackId);
        this.trackVisuals?.setCountdownLights('go');
      } else if (ev.type === 'rocket_start' && ev.isPlayer) {
        this.audio.playBoost(3);
        this.showCallout(pickRandom(CALLOUT_POOLS.rocketStart), '#38e8ff', 1.8);
        this.cameraShake = Math.max(this.cameraShake, 0.35);
        if (ev.position) {
          this.particles.emitBurst(ev.position, ['#38e8ff', '#ffe840', '#ffffff'], 24, 18, 1.1, 0.5);
        }
      } else if (ev.type === 'rocket_stall' && ev.isPlayer) {
        this.audio.playCrash();
        this.showCallout(pickRandom(CALLOUT_POOLS.rocketStall), '#ff6b6b', 1.4);
        if (ev.position) {
          this.particles.emitBurst(ev.position, ['#555566', '#888899', '#ff9944'], 18, 10, 1.3, 0.6);
        }
      } else if (ev.type === 'hop' && ev.isPlayer) {
        this.audio.playHop();
      } else if (ev.type === 'drift_tier' && ev.isPlayer) {
        this.audio.playDriftTier(ev.tier ?? 1);
      } else if (ev.type === 'boost') {
        if (ev.isPlayer) {
          this.audio.playBoost(ev.tier ?? 1);
          if (ev.label) {
            const col =
              ev.tier === 3 ? '#ff5ef2' : ev.tier === 2 ? '#ff9d2e' : '#38e8ff';
            const text =
              ev.tier === 3
                ? pickRandom(CALLOUT_POOLS.ultraTurbo)
                : ev.tier === 2
                  ? pickRandom(CALLOUT_POOLS.superTurbo)
                  : pickRandom(CALLOUT_POOLS.miniTurbo);
            this.showCallout(text, col, 1.3);
          }
          this.cameraShake = Math.max(this.cameraShake, 0.16);
        }
        if (ev.position) {
          this.particles.emitBurst(
            ev.position,
            ev.tier === 3 ? ['#ff47e0', '#ffffff'] : ['#2eeeff', '#ffe738'],
            12,
            13,
            0.9,
            0.35
          );
        }
      } else if (ev.type === 'trick_boost') {
        if (ev.isPlayer) {
          this.audio.playBoost(2);
          this.showCallout(pickRandom(CALLOUT_POOLS.trickBoost), '#ffe838', 1.4);
        }
        if (ev.position) {
          this.particles.emitBurst(ev.position, ['#ffe838', '#38e8ff', '#ff4ad8'], 20, 16, 1.0, 0.55);
        }
      } else if (ev.type === 'draft_boost' && ev.isPlayer) {
        this.audio.playBoost(2);
        this.showCallout(pickRandom(CALLOUT_POOLS.draftBoost), '#7df9ff', 1.4);
      } else if (ev.type === 'coin') {
        if (ev.isPlayer) this.audio.playCoin();
        if (ev.position) {
          this.particles.emitBurst(ev.position, ['#ffe738', '#fff8a6', '#ff9900'], 10, 11, 0.75, 0.4);
        }
      } else if (ev.type === 'item_box') {
        if (ev.isPlayer) this.audio.playItemBox();
        if (ev.position) {
          this.particles.emitBurst(
            ev.position,
            ['#ff3864', '#ffe738', '#2ee8ff', '#c84bff', '#ffffff'],
            18,
            15,
            0.95,
            0.5
          );
        }
      } else if (ev.type === 'item_ready' && ev.isPlayer) {
        this.audio.playItemReady();
      } else if (ev.type === 'item_use' && ev.isPlayer) {
        this.audio.playItemUse();
      } else if (ev.type === 'star_start' && ev.isPlayer) {
        this.audio.setStarMode(true);
        this.showCallout(pickRandom(CALLOUT_POOLS.star), '#ffe838', 2.0);
      } else if (ev.type === 'hit_spinout') {
        if (ev.isPlayer) {
          this.audio.playCrash();
          this.cameraShake = Math.max(this.cameraShake, 0.55);
          this.showCallout(pickRandom(CALLOUT_POOLS.wipeout), '#ff4757', 1.25);
        }
        if (ev.position) {
          this.particles.emitBurst(ev.position, ['#ff5533', '#ffd438', '#ffffff'], 22, 16, 1.1, 0.55);
        }
      } else if (ev.type === 'shell_explode') {
        if (ev.isPlayer || ev.item === 'blue_shell') {
          this.audio.playCrash();
          this.cameraShake = Math.max(this.cameraShake, ev.item === 'blue_shell' ? 0.75 : 0.4);
        }
        if (ev.position) {
          const cols =
            ev.item === 'blue_shell'
              ? ['#2498ff', '#7df9ff', '#ffffff']
              : ['#ff4747', '#ffae2b', '#ffffff'];
          this.particles.emitBurst(
            ev.position,
            cols,
            ev.item === 'blue_shell' ? 42 : 24,
            ev.item === 'blue_shell' ? 25 : 16,
            ev.item === 'blue_shell' ? 1.5 : 1.0,
            0.7
          );
        }
      } else if (ev.type === 'lap_complete' && ev.isPlayer) {
        this.audio.playLap(false);
        this.showCallout(ev.label ?? 'NEXT LAP!', '#38e8ff', 1.6);
      } else if (ev.type === 'final_lap' && ev.isPlayer) {
        this.audio.playLap(true);
        this.audio.setFinalLap(true);
        this.showCallout('FINAL LAP!', '#ff3878', 2.2);
      } else if (ev.type === 'race_finish' && ev.isPlayer) {
        this.onPlayerFinished();
      }
    }
  }

  private onPlayerFinished(): void {
    const player = getPlayerRacer(this.world);
    this.phase = 'finished';
    this.audio.stopMusic();
    this.audio.setStarMode(false);
    this.audio.playFinish(player.rank <= 3);

    if (player.finishTime !== null) {
      this.isNewRecord = saveBestTime(this.trackId, this.speedClass, player.finishTime);
      if (this.isNewRecord) {
        this.onBestTimesUpdate?.(loadBestTimes());
      }
    }

    // Award Grand Prix points based on final race ranks
    if (this.mode === 'grandprix') {
      const sorted = [...this.world.racers].sort((a, b) => a.rank - b.rank);
      sorted.forEach((r, idx) => {
        const pts = GRAND_PRIX_POINTS[idx] ?? 1;
        this.grandPrixPoints.set(r.profile.id, (this.grandPrixPoints.get(r.profile.id) ?? 0) + pts);
      });
    }

    this.showCallout(
      player.rank === 1 ? pickRandom(CALLOUT_POOLS.victory) : 'FINISH — RUN COMPLETE!',
      '#ffe838',
      2.6
    );
    this.emitHud();
  }

  private syncKartTransforms(dt: number): void {
    for (const racer of this.world.racers) {
      const built = this.karts.get(racer.profile.id);
      if (!built) continue;

      const sample = sampleTrackAtS(this.trackData, racer.s);
      built.root.position
        .copy(sample.position)
        .addScaledVector(sample.right, racer.lateral);
      trackFrameQuaternion(sample, built.root.quaternion);
      built.updateVisuals(racer, this.elapsedTime, dt);

      // Emit drift sparks & boost trails during active racing
      if (this.phase === 'racing' || this.phase === 'finished') {
        if (racer.driftDir !== 0 && !racer.airborne && racer.speed > 18) {
          const backDir = sample.tangent.clone().negate();
          const sparkOrigin = built.root.position
            .clone()
            .addScaledVector(sample.right, racer.driftDir * -1.1)
            .addScaledVector(sample.tangent, -1.1)
            .addScaledVector(sample.up, 0.35);
          this.particles.emitDriftSparks(sparkOrigin, backDir, sample.up, racer.driftTier);
        }

        if ((racer.boostTimer > 0 || racer.starTimer > 0) && Math.random() < 0.7) {
          const backDir = sample.tangent.clone().negate();
          const exhaustOrigin = built.root.position
            .clone()
            .addScaledVector(sample.tangent, -1.9)
            .addScaledVector(sample.up, 0.95 + racer.yOffset);
          const col =
            racer.starTimer > 0
              ? '#ffe838'
              : racer.boostStrength >= 0.42
                ? '#ff47e0'
                : '#2eeeff';
          this.particles.emitBoostFlame(exhaustOrigin, backDir, col);
        }
      }
    }
  }

  private syncWorldObjects(dt: number): void {
    if (!this.trackVisuals) return;

    // Item boxes visibility
    for (const box of this.world.itemBoxes) {
      const m = this.trackVisuals.itemBoxMeshes.get(box.id);
      if (m) m.visible = box.active;
    }

    // Track coins + dropped coins
    for (const coin of this.world.coins) {
      if (!coin.dropped) {
        const m = this.trackVisuals.coinMeshes.get(coin.id);
        if (m) m.visible = coin.active;
      } else {
        let mesh = this.droppedCoinMeshes.get(coin.id);
        if (coin.active && !mesh) {
          mesh = new THREE.Mesh(this.sharedDroppedCoinGeo, this.sharedDroppedCoinMat);
          this.dynamicGroup.add(mesh);
          this.droppedCoinMeshes.set(coin.id, mesh);
        }
        if (mesh) {
          if (!coin.active) {
            this.dynamicGroup.remove(mesh);
            this.droppedCoinMeshes.delete(coin.id);
          } else {
            trackToWorldPosition(this.trackData, coin.s, coin.lateral, 1.0, mesh.position);
            mesh.rotation.y += dt * 4.5;
          }
        }
      }
    }

    // Banana hazards
    for (const hz of this.world.hazards) {
      let mesh = this.bananaMeshes.get(hz.id);
      if (hz.active && !mesh) {
        mesh = this.createBananaMesh();
        this.dynamicGroup.add(mesh);
        this.bananaMeshes.set(hz.id, mesh);
      }
      if (mesh) {
        if (!hz.active) {
          this.dynamicGroup.remove(mesh);
          this.bananaMeshes.delete(hz.id);
        } else {
          const f = sampleTrackAtS(this.trackData, hz.s);
          mesh.position
            .copy(f.position)
            .addScaledVector(f.right, hz.lateral)
            .addScaledVector(f.up, 0.08);
          trackFrameQuaternion(f, mesh.quaternion);
        }
      }
    }

    // Projectiles (Green, Red, Blue Shells)
    for (const proj of this.world.projectiles) {
      let mesh = this.projectileMeshes.get(proj.id);
      if (proj.active && !mesh) {
        mesh = this.createShellMesh(proj.type);
        this.dynamicGroup.add(mesh);
        this.projectileMeshes.set(proj.id, mesh);
      }
      if (mesh) {
        if (!proj.active) {
          this.dynamicGroup.remove(mesh);
          this.disposeGroupResources(mesh);
          this.projectileMeshes.delete(proj.id);
        } else {
          const f = sampleTrackAtS(this.trackData, proj.s);
          const hoverY = proj.type === 'blue_shell' ? 2.4 + Math.sin(this.elapsedTime * 12) * 0.35 : 0.15;
          mesh.position
            .copy(f.position)
            .addScaledVector(f.right, proj.lateral)
            .addScaledVector(f.up, hoverY);
          mesh.rotation.y += dt * 11;
        }
      }
    }
  }

  private updateCamera(dt: number, lookBack: boolean): void {
    const player = getPlayerRacer(this.world);
    const f = sampleTrackAtS(this.trackData, player.s);

    // Move directional light shadow frustum to follow player kart
    const [sx, sy, sz] = this.trackData.config.theme.sunPosition;
    this.sunLight.position.set(
      f.position.x + sx * 0.45,
      f.position.y + sy * 0.55,
      f.position.z + sz * 0.45
    );
    this.sunLight.target.position.copy(f.position);
    this.sunLight.target.updateMatrixWorld();

    if (this.phase === 'menu' || this.phase === 'finished' || this.phase === 'podium') {
      // Cinematic sweeping orbit camera around Dario's kart!
      const orbitAngle = this.elapsedTime * (this.phase === 'menu' ? 0.32 : 0.55);
      const radius = this.phase === 'menu' ? 13.5 : 11.5;
      const kartCenter = this.tmpVecA
        .copy(f.position)
        .addScaledVector(f.right, player.lateral)
        .addScaledVector(f.up, 1.8);

      const desiredPos = this.tmpVecB
        .copy(kartCenter)
        .addScaledVector(f.right, Math.cos(orbitAngle) * radius)
        .addScaledVector(f.tangent, Math.sin(orbitAngle) * radius)
        .addScaledVector(f.up, 4.6 + Math.sin(orbitAngle * 2) * 1.1);

      this.camPos.lerp(desiredPos, 1 - Math.pow(0.02, dt));
      this.camLook.lerp(kartCenter, 1 - Math.pow(0.01, dt));
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);

      const targetFov = 58;
      this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 5);
      this.camera.updateProjectionMatrix();
      return;
    }

    // Dynamic Arcade Chase Camera (with Rear-View Look-Back!)
    const kartPos = this.tmpVecA
      .copy(f.position)
      .addScaledVector(f.right, player.lateral)
      .addScaledVector(f.up, player.yOffset);

    const boosting = player.boostTimer > 0 || player.starTimer > 0;
    const dist = lookBack ? -10.5 : boosting ? 9.4 : 10.6;
    const height = lookBack ? 4.4 : 4.9;
    const sideLag = lookBack ? 0 : -player.driftDir * 1.35 - player.steerVisual * 0.7;

    const desiredPos = this.tmpVecB
      .copy(kartPos)
      .addScaledVector(f.tangent, -dist)
      .addScaledVector(f.up, height)
      .addScaledVector(f.right, sideLag);

    const lookAhead = lookBack ? -18 : 16;
    const desiredLook = this.tmpVecC
      .copy(kartPos)
      .addScaledVector(f.tangent, lookAhead)
      .addScaledVector(f.up, 1.8);

    const smoothPos = lookBack ? 1 : 1 - Math.pow(0.0006, dt);
    const smoothLook = lookBack ? 1 : 1 - Math.pow(0.0002, dt);
    this.camPos.lerp(desiredPos, smoothPos);
    this.camLook.lerp(desiredLook, smoothLook);

    this.camera.position.copy(this.camPos);
    if (this.cameraShake > 0.005) {
      this.camera.position.x += (Math.random() - 0.5) * this.cameraShake * 1.4;
      this.camera.position.y += (Math.random() - 0.5) * this.cameraShake * 1.4;
      this.cameraShake = Math.max(0, this.cameraShake - dt * 1.8);
    }

    // Smoothly align camera up vector with subtle track banking
    this.camera.up.lerp(f.up, 1 - Math.pow(0.008, dt)).normalize();
    this.camera.lookAt(this.camLook);

    // Dynamic FOV surge with speed & boost!
    const speedRatio = Math.min(1.5, Math.max(0, player.speed / (52 * SPEED_CLASS_MULTIPLIER[this.speedClass])));
    const targetFov = 64 + speedRatio * 10 + (boosting ? 9 : 0);
    this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 6);
    this.camera.updateProjectionMatrix();
  }

  private getIncomingWarning(): 'red_shell' | 'blue_shell' | null {
    const player = getPlayerRacer(this.world);
    for (const proj of this.world.projectiles) {
      if (!proj.active) continue;
      if (proj.targetId !== player.profile.id) continue;
      if (proj.type === 'red_shell' || proj.type === 'blue_shell') {
        const dS = signedCyclicDeltaS(proj.s, player.s, this.trackData.length);
        if (dS > 0 && dS < 140) {
          return proj.type;
        }
      }
    }
    return null;
  }

  private emitHud(): void {
    const player = getPlayerRacer(this.world);
    const ccMult = SPEED_CLASS_MULTIPLIER[this.speedClass];
    const maxKmh = Math.round(52 * ccMult * 3.6);
    const speedKmh = Math.max(0, Math.round(Math.abs(player.speed) * 3.6));

    let countdownLabel = '';
    if (this.phase === 'countdown') {
      const c = Math.ceil(this.world.countdownTimer);
      countdownLabel = c > 0 ? String(Math.min(3, c)) : 'GO!';
    } else if (this.goFlashTimer > 0) {
      countdownLabel = 'GO!';
    }

    const racersSummary = this.world.racers
      .map((r) => {
        const sample = sampleTrackAtS(this.trackData, r.s);
        const worldPos = this.tmpVecA
          .copy(sample.position)
          .addScaledVector(sample.right, r.lateral);
        const mm = worldToMinimap(this.trackData, worldPos);
        const bestLap =
          r.lapTimes.length > 0 ? Math.min(...r.lapTimes) : null;
        return {
          id: r.profile.id,
          name: r.profile.name,
          isPlayer: r.profile.isPlayer,
          primaryColor: r.profile.primaryColor,
          rank: r.rank,
          lap: r.lap,
          finished: r.finished,
          finishTime: r.finishTime,
          bestLap,
          coins: r.coins,
          minimapX: mm.x,
          minimapY: mm.y,
          grandPrixPoints: this.grandPrixPoints.get(r.profile.id) ?? 0,
        };
      })
      .sort((a, b) => a.rank - b.rank);

    const playerBestLap =
      player.lapTimes.length > 0 ? Math.min(...player.lapTimes) : null;

    this.onHudUpdate(
      {
        phase: this.phase,
        trackId: this.trackId,
        trackName: this.trackData.config.name,
        speedClass: this.speedClass,
        mode: this.mode,
        countdownValue: Math.ceil(this.world.countdownTimer),
        countdownLabel,
        rocketMeter: Math.min(1, player.revCharge / 1.8),
        raceTime: this.world.raceTime,
        lap: Math.min(this.trackData.config.laps, player.lap),
        totalLaps: this.trackData.config.laps,
        rank: player.rank,
        totalRacers: this.world.racers.length,
        speedKmh,
        maxSpeedKmh: maxKmh,
        coins: player.coins,
        driftTier: player.driftTier,
        driftChargeNorm: Math.min(1, player.driftCharge / 2.25),
        boosting: player.boostTimer > 0,
        starActive: player.starTimer > 0,
        wrongWay: player.wrongWayTimer > 0.65,
        incomingWarning: this.phase === 'racing' ? this.getIncomingWarning() : null,
        heldItem: player.heldItem,
        heldItemCharges: player.heldItemCharges,
        rouletteActive: player.rouletteTimer > 0,
        rouletteDisplayItem:
          player.rouletteTimer > 0
            ? ALL_ITEMS[this.rouletteIconIdx % ALL_ITEMS.length]
            : player.heldItem,
        callout: this.callout
          ? { text: this.callout.text, color: this.callout.color, id: this.callout.id }
          : null,
        racers: racersSummary,
        playerFinishTime: player.finishTime,
        playerBestLap,
        isNewRecord: this.isNewRecord,
        muted: this.audio.isMuted(),
        grandPrixRaceIndex: this.grandPrixIndex,
        grandPrixTotalRaces: GRAND_PRIX_ORDER.length,
      },
      this.trackData
    );
  }

  private loop = (now: number): void => {
    if (this.disposed) return;

    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameTime) / 1000));
    this.lastFrameTime = now;
    this.elapsedTime += dt;

    const input = this.pollInput();

    if (this.phase === 'countdown' || this.phase === 'racing' || this.phase === 'finished') {
      const events = stepPhysicsWorld(this.world, input, dt);
      this.handleEvents(events);

      const player = getPlayerRacer(this.world);
      this.audio.setStarMode(player.starTimer > 0);
      const ccSpeed = 52 * SPEED_CLASS_MULTIPLIER[this.speedClass];
      const engineRatio =
        this.phase === 'countdown'
          ? player.revCharge * 0.65
          : Math.abs(player.speed) / ccSpeed;
      this.audio.updateEngine(
        engineRatio,
        player.driftDir !== 0,
        player.boostTimer > 0 || player.starTimer > 0,
        this.phase === 'countdown' || this.phase === 'racing'
      );

      // Roulette icon cycling + audio ticks
      if (player.rouletteTimer > 0) {
        this.rouletteTickAcc += dt;
        if (this.rouletteTickAcc >= 0.08) {
          this.rouletteTickAcc = 0;
          this.rouletteIconIdx++;
          this.audio.playRouletteTick();
        }
      }

      if (this.goFlashTimer > 0) {
        this.goFlashTimer = Math.max(0, this.goFlashTimer - dt);
      }

      if (this.callout) {
        this.callout.timer -= dt;
        if (this.callout.timer <= 0) this.callout = null;
      }

      // Celebratory fireworks on Rainbow Road or when finished!
      if (this.phase === 'finished' || this.trackData.config.theme.worldType === 'space') {
        this.fireworkTimer -= dt;
        if (this.fireworkTimer <= 0) {
          this.fireworkTimer = this.phase === 'finished' ? 0.55 : 2.6;
          const pf = sampleTrackAtS(this.trackData, player.s + 35);
          const fwPos = pf.position
            .clone()
            .addScaledVector(pf.right, (Math.random() - 0.5) * 45)
            .addScaledVector(pf.up, 18 + Math.random() * 14);
          this.particles.emitBurst(
            fwPos,
            ['#ff3864', '#ffe738', '#38e8ff', '#4dff88', '#e04bff'],
            22,
            20,
            1.1,
            0.85,
            8
          );
        }
      }
    }

    if (this.phase !== 'paused') {
      this.trackVisuals?.animate(this.elapsedTime, dt);
      this.syncKartTransforms(dt);
      this.syncWorldObjects(dt);
      this.particles.update(dt);
      this.updateCamera(dt, input.lookBack);
    }

    this.renderer.render(this.scene, this.camera);

    // Emit HUD snapshot ~20fps (super responsive without bogging down React)
    this.hudEmitAcc += dt;
    if (this.hudEmitAcc >= 0.05) {
      this.hudEmitAcc = 0;
      this.emitHud();
    }

    this.rafId = requestAnimationFrame(this.loop);
  };

  private handleResize = (): void => {
    const w = window.innerWidth;
    const h = Math.max(1, window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    this.audio.unlock();
    this.keyState[e.code] = true;

    if (
      this.phase !== 'menu' &&
      ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)
    ) {
      e.preventDefault();
    }

    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (this.phase === 'racing' || this.phase === 'paused') {
        this.togglePause();
      }
    } else if (e.code === 'KeyM') {
      this.toggleMute();
    } else if (e.code === 'KeyR' && this.phase === 'paused') {
      this.restartCurrentRace();
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keyState[e.code] = false;
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);

    this.audio.dispose();
    this.clearDynamicMeshes();
    this.trackVisuals?.dispose();
    this.karts.forEach((k) => k.dispose());
    this.particles.dispose();
    this.sharedBananaGeo.dispose();
    this.sharedBananaMat.dispose();
    this.sharedShellGeo.dispose();
    this.sharedShellRingGeo.dispose();
    this.sharedDroppedCoinGeo.dispose();
    this.sharedDroppedCoinMat.dispose();
    this.renderer.dispose();
  }
}
