import * as THREE from 'three';

export type TrackId = 'rainbow' | 'circuit' | 'foundry';
export type SpeedClass = '50cc' | '100cc' | '150cc';
export type GameMode = 'single' | 'grandprix';

export type ItemType =
  | 'mushroom'
  | 'triple_mushroom'
  | 'banana'
  | 'green_shell'
  | 'red_shell'
  | 'star'
  | 'blue_shell';

export type RacePhase =
  | 'menu'
  | 'countdown'
  | 'racing'
  | 'paused'
  | 'finished'
  | 'podium';

export interface RacerProfile {
  id: string;
  name: string;
  isPlayer: boolean;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  helmetStyle: 'dario' | 'visor' | 'crown' | 'spikes' | 'cap' | 'crest' | 'star' | 'visor_alt';
  emblem: string;
  /** Slight per-character stat flavor (all balanced around 1.0) */
  topSpeedMod: number;
  accelMod: number;
  handlingMod: number;
  /** AI skill rating 0.85..1.05 */
  aiSkill: number;
  /** Preferred lateral lane offset fraction (-0.55..0.55) */
  preferredLane: number;
}

export interface TrackSample {
  /** Normalized progress u in [0, 1) */
  u: number;
  /** Arc length in meters from start line */
  s: number;
  position: THREE.Vector3;
  tangent: THREE.Vector3;
  /** Right-hand lateral vector (banked with track roll) */
  right: THREE.Vector3;
  /** Surface normal vector (banked with track roll) */
  up: THREE.Vector3;
  /** Banking angle in radians */
  bank: number;
  /** Signed horizontal curvature (rad/m) — positive = curving right, negative = curving left */
  curvature: number;
  /** Road surface half-width at this sample */
  halfWidth: number;
}

export interface BoostPadDef {
  /** Normalized track u */
  u: number;
  /** Lateral offset in meters */
  lateral: number;
  width: number;
  length: number;
}

export interface JumpRampDef {
  /** Normalized track u */
  u: number;
  /** Lateral offset in meters */
  lateral: number;
  width: number;
  length: number;
  launchSpeed: number;
}

export interface ItemBoxRowDef {
  u: number;
  count: number;
  spread: number;
}

export interface CoinArcDef {
  uStart: number;
  uSpan: number;
  count: number;
  lateralStart: number;
  lateralEnd: number;
}

export interface TrackTheme {
  skyTop: string;
  skyHorizon: string;
  skyBottom: string;
  fogColor: string;
  fogDensity: number;
  ambientSky: string;
  ambientGround: string;
  ambientIntensity: number;
  sunColor: string;
  sunIntensity: number;
  sunPosition: [number, number, number];
  roadStyle: 'rainbow' | 'asphalt' | 'foundry';
  accentPrimary: string;
  accentSecondary: string;
  railColors: string[];
  worldType: 'space' | 'coastal' | 'volcanic';
}

export interface TrackConfig {
  id: TrackId;
  name: string;
  subtitle: string;
  difficulty: '★★☆' | '★★★' | '★★★★';
  badgeColor: string;
  laps: number;
  roadHalfWidth: number;
  shoulderWidth: number;
  controlPoints: Array<{
    x: number;
    y: number;
    z: number;
    bank?: number;
  }>;
  boostPads: BoostPadDef[];
  jumpRamps: JumpRampDef[];
  itemRows: ItemBoxRowDef[];
  coinArcs: CoinArcDef[];
  theme: TrackTheme;
}

export interface TrackData {
  config: TrackConfig;
  samples: TrackSample[];
  length: number;
  /** 2D normalized minimap points in [0, 1] x [0, 1] */
  minimapPoints: Array<{ x: number; y: number }>;
  minimapBounds: {
    minX: number;
    maxX: number;
    minZ: number;
    maxZ: number;
  };
}

export interface InputState {
  gas: boolean;
  brake: boolean;
  left: boolean;
  right: boolean;
  drift: boolean;
  item: boolean;
  lookBack: boolean;
}

export interface WorldItemBox {
  id: number;
  u: number;
  s: number;
  lateral: number;
  respawnTimer: number;
  active: boolean;
}

export interface WorldCoin {
  id: number;
  u: number;
  s: number;
  lateral: number;
  respawnTimer: number;
  active: boolean;
  dropped?: boolean;
}

export interface WorldHazard {
  id: number;
  type: 'banana';
  s: number;
  lateral: number;
  ownerId: string;
  graceTimer: number;
  active: boolean;
}

export interface WorldProjectile {
  id: number;
  type: 'green_shell' | 'red_shell' | 'blue_shell';
  ownerId: string;
  targetId: string | null;
  s: number;
  lateral: number;
  speed: number;
  lateralVel: number;
  bouncesLeft: number;
  life: number;
  graceTimer: number;
  active: boolean;
}

export interface RacerState {
  profile: RacerProfile;
  /** Continuous unwrapped arc-length progress (can start slightly negative on grid) */
  totalS: number;
  /** Wrapped distance along track [0, trackLength) */
  s: number;
  /** Lateral offset from centerline in meters (+ = right, - = left) */
  lateral: number;
  /** Forward speed along kart heading (m/s) */
  speed: number;
  /** Yaw heading offset relative to track tangent (radians, + = turned right) */
  heading: number;
  /** Current visual steering angle (-1..1) */
  steerVisual: number;
  /** Height above track surface (m) */
  yOffset: number;
  /** Vertical velocity (m/s) */
  vy: number;
  /** Whether kart is currently airborne */
  airborne: boolean;
  /** Window after launching off a jump ramp where pressing drift triggers a trick boost */
  trickWindow: number;
  /** Trick spin animation progress (0..1) */
  trickSpin: number;
  /** 0 = not drifting, -1 = drifting left, +1 = drifting right */
  driftDir: -1 | 0 | 1;
  /** Drift charge duration in seconds */
  driftCharge: number;
  /** Drift mini-turbo tier: 0 = none, 1 = blue, 2 = orange, 3 = magenta */
  driftTier: 0 | 1 | 2 | 3;
  /** Visual hop timer */
  hopTimer: number;
  /** Active speed boost timer (seconds) */
  boostTimer: number;
  /** Current boost strength multiplier (0..0.55) */
  boostStrength: number;
  /** Active Super Star invincibility timer */
  starTimer: number;
  /** Spin-out stun timer (seconds) */
  spinOutTimer: number;
  /** Spin-out visual rotation */
  spinOutAngle: number;
  /** Slipstream drafting charge (0..1.35) */
  draftCharge: number;
  /** Number of coins held (0..10 active bonus, totalCoins tracks total picked up) */
  coins: number;
  totalCoinsCollected: number;
  /** Current held item & charges */
  heldItem: ItemType | null;
  heldItemCharges: number;
  /** Item roulette animation timer (>0 means spinning) */
  rouletteTimer: number;
  roulettePendingItem: ItemType | null;
  /** Current lap (1..laps) */
  lap: number;
  /** Highest validated checkpoint progress on current lap (prevents reverse-lap exploit) */
  lapCheckpoint: number;
  /** Completed lap split times (seconds) */
  lapTimes: number[];
  lapStartTime: number;
  /** Whether racer has finished the race */
  finished: boolean;
  finishTime: number | null;
  /** Current race rank (1..8) */
  rank: number;
  /** Wrong-way timer */
  wrongWayTimer: number;
  /** Countdown revving state (for rocket start) */
  revCharge: number;
  /** AI internal timers */
  aiTargetLane: number;
  aiLaneTimer: number;
  aiItemDelay: number;
  aiDriftLock: number;
  /** Recent visual wheel spin */
  wheelSpin: number;
  /** Off-road flag */
  offRoad: boolean;
}

export interface RaceEvent {
  type:
    | 'countdown_tick'
    | 'countdown_go'
    | 'rocket_start'
    | 'rocket_stall'
    | 'hop'
    | 'drift_tier'
    | 'boost'
    | 'trick_boost'
    | 'draft_boost'
    | 'coin'
    | 'item_box'
    | 'item_ready'
    | 'item_use'
    | 'hit_spinout'
    | 'shell_explode'
    | 'lap_complete'
    | 'final_lap'
    | 'race_finish'
    | 'star_start';
  racerId: string;
  isPlayer: boolean;
  position?: THREE.Vector3;
  tier?: number;
  item?: ItemType;
  label?: string;
}

export interface RacerHudSummary {
  id: string;
  name: string;
  isPlayer: boolean;
  primaryColor: string;
  rank: number;
  lap: number;
  finished: boolean;
  finishTime: number | null;
  bestLap: number | null;
  coins: number;
  minimapX: number;
  minimapY: number;
  grandPrixPoints: number;
}

export interface HudSnapshot {
  phase: RacePhase;
  trackId: TrackId;
  trackName: string;
  speedClass: SpeedClass;
  mode: GameMode;
  countdownValue: number;
  countdownLabel: string;
  rocketMeter: number;
  raceTime: number;
  lap: number;
  totalLaps: number;
  rank: number;
  totalRacers: number;
  speedKmh: number;
  maxSpeedKmh: number;
  coins: number;
  driftTier: 0 | 1 | 2 | 3;
  driftChargeNorm: number;
  boosting: boolean;
  starActive: boolean;
  wrongWay: boolean;
  incomingWarning: 'red_shell' | 'blue_shell' | null;
  heldItem: ItemType | null;
  heldItemCharges: number;
  rouletteActive: boolean;
  rouletteDisplayItem: ItemType | null;
  callout: { text: string; color: string; id: number } | null;
  racers: RacerHudSummary[];
  playerFinishTime: number | null;
  playerBestLap: number | null;
  isNewRecord: boolean;
  muted: boolean;
  grandPrixRaceIndex: number;
  grandPrixTotalRaces: number;
}

export const SPEED_CLASS_MULTIPLIER: Record<SpeedClass, number> = {
  '50cc': 0.84,
  '100cc': 1.0,
  '150cc': 1.18,
};

export const GRAND_PRIX_POINTS = [15, 12, 10, 9, 8, 7, 6, 5];

export const GRAND_PRIX_ORDER: TrackId[] = ['rainbow', 'circuit', 'foundry'];

export const RACER_PROFILES: RacerProfile[] = [
  {
    id: 'dario',
    name: 'Dario Amodei',
    isPlayer: true,
    primaryColor: '#e61e2a',
    secondaryColor: '#ffffff',
    accentColor: '#38e8ff',
    helmetStyle: 'dario',
    emblem: 'D',
    topSpeedMod: 1.01,
    accelMod: 1.02,
    handlingMod: 1.02,
    aiSkill: 1.0,
    preferredLane: 0,
  },
  {
    id: 'opus',
    name: 'Claude Opus',
    isPlayer: false,
    primaryColor: '#d97757',
    secondaryColor: '#f5eadb',
    accentColor: '#ffd166',
    helmetStyle: 'star',
    emblem: 'O',
    topSpeedMod: 1.03,
    accelMod: 0.98,
    handlingMod: 1.0,
    aiSkill: 1.02,
    preferredLane: -0.25,
  },
  {
    id: 'daniela',
    name: 'Daniela A.',
    isPlayer: false,
    primaryColor: '#ff63b8',
    secondaryColor: '#fff0f8',
    accentColor: '#ffe047',
    helmetStyle: 'crown',
    emblem: 'A',
    topSpeedMod: 1.0,
    accelMod: 1.03,
    handlingMod: 1.04,
    aiSkill: 1.0,
    preferredLane: 0.25,
  },
  {
    id: 'bowser_rlhf',
    name: 'RLHF Bowser',
    isPlayer: false,
    primaryColor: '#ff8a1e',
    secondaryColor: '#264d2d',
    accentColor: '#ff3b30',
    helmetStyle: 'spikes',
    emblem: 'R',
    topSpeedMod: 1.04,
    accelMod: 0.95,
    handlingMod: 0.95,
    aiSkill: 1.01,
    preferredLane: -0.4,
  },
  {
    id: 'sonnet',
    name: 'Claude Sonnet',
    isPlayer: false,
    primaryColor: '#8b5cf6',
    secondaryColor: '#f5f3ff',
    accentColor: '#38e8ff',
    helmetStyle: 'visor',
    emblem: 'S',
    topSpeedMod: 1.01,
    accelMod: 1.03,
    handlingMod: 1.03,
    aiSkill: 0.99,
    preferredLane: 0.4,
  },
  {
    id: 'haiku',
    name: 'Claude Haiku',
    isPlayer: false,
    primaryColor: '#22d3ee',
    secondaryColor: '#ffffff',
    accentColor: '#ff3355',
    helmetStyle: 'cap',
    emblem: 'H',
    topSpeedMod: 0.97,
    accelMod: 1.07,
    handlingMod: 1.05,
    aiSkill: 0.95,
    preferredLane: -0.15,
  },
  {
    id: 'constitutional',
    name: 'Constitutional Bot',
    isPlayer: false,
    primaryColor: '#34d399',
    secondaryColor: '#ecfdf5',
    accentColor: '#ffe966',
    helmetStyle: 'crest',
    emblem: 'C',
    topSpeedMod: 1.01,
    accelMod: 0.99,
    handlingMod: 1.01,
    aiSkill: 0.96,
    preferredLane: 0.15,
  },
  {
    id: 'scaling_wario',
    name: 'Scaling Wario',
    isPlayer: false,
    primaryColor: '#ffd426',
    secondaryColor: '#7a2ff5',
    accentColor: '#52ff8b',
    helmetStyle: 'visor_alt',
    emblem: 'W',
    topSpeedMod: 1.03,
    accelMod: 0.96,
    handlingMod: 0.96,
    aiSkill: 0.93,
    preferredLane: 0.5,
  },
];
