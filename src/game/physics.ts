import {
  sampleTrackAtS,
  signedCyclicDeltaS,
  trackToWorldPosition,
  wrapS,
} from './tracks';
import {
  ItemType,
  RACER_PROFILES,
  RaceEvent,
  RacerState,
  SPEED_CLASS_MULTIPLIER,
  SpeedClass,
  TrackData,
  WorldCoin,
  WorldHazard,
  WorldItemBox,
  WorldProjectile,
  type InputState,
} from './types';

export interface PhysicsWorldState {
  track: TrackData;
  speedClass: SpeedClass;
  racers: RacerState[];
  itemBoxes: WorldItemBox[];
  coins: WorldCoin[];
  hazards: WorldHazard[];
  projectiles: WorldProjectile[];
  countdownTimer: number;
  countdownLastStep: number;
  raceTime: number;
  started: boolean;
  nextEntityId: number;
}

const BASE_TOP_SPEED = 52; // m/s at 100cc (~187 km/h)
const GRAVITY = 38; // m/s^2
const ROULETTE_DURATION = 1.35;

export function rollWeightedItem(rank: number, rng = Math.random): ItemType {
  const r = rng();
  if (rank <= 1) {
    if (r < 0.42) return 'banana';
    if (r < 0.76) return 'green_shell';
    return 'mushroom';
  }
  if (rank <= 3) {
    if (r < 0.28) return 'red_shell';
    if (r < 0.52) return 'green_shell';
    if (r < 0.78) return 'mushroom';
    return 'banana';
  }
  if (rank <= 5) {
    if (r < 0.28) return 'triple_mushroom';
    if (r < 0.56) return 'red_shell';
    if (r < 0.78) return 'mushroom';
    if (r < 0.90) return 'green_shell';
    return 'star';
  }
  // Ranks 6..8 comeback items
  if (r < 0.30) return 'star';
  if (r < 0.62) return 'triple_mushroom';
  if (r < 0.84) return 'blue_shell';
  return 'red_shell';
}

export function createPhysicsWorld(
  track: TrackData,
  speedClass: SpeedClass
): PhysicsWorldState {
  let nextEntityId = 1;

  // Build starting grid: Dario starts in P6 (row 3 right) for exciting overtakes
  const gridOrder = [
    RACER_PROFILES[1], // P1 Claude
    RACER_PROFILES[2], // P2 Princess Nova
    RACER_PROFILES[3], // P3 Mecha Bowser
    RACER_PROFILES[4], // P4 Turbo Yoshi
    RACER_PROFILES[5], // P5 Hyper Toad
    RACER_PROFILES[0], // P6 Dario (Player)
    RACER_PROFILES[6], // P7 Cosmic Rosa
    RACER_PROFILES[7], // P8 Volt Wario
  ];

  const racers: RacerState[] = gridOrder.map((profile, idx) => {
    const row = Math.floor(idx / 2);
    const col = idx % 2 === 0 ? -1 : 1;
    const startS = -(8 + row * 7.5 + (col > 0 ? 2.5 : 0));
    const startLateral = col * 3.1;
    return {
      profile,
      totalS: startS,
      s: wrapS(startS, track.length),
      lateral: startLateral,
      speed: 0,
      heading: 0,
      steerVisual: 0,
      yOffset: 0,
      vy: 0,
      airborne: false,
      trickWindow: 0,
      trickSpin: 0,
      driftDir: 0,
      driftCharge: 0,
      driftTier: 0,
      hopTimer: 0,
      boostTimer: 0,
      boostStrength: 0,
      starTimer: 0,
      spinOutTimer: 0,
      spinOutAngle: 0,
      draftCharge: 0,
      coins: 0,
      totalCoinsCollected: 0,
      heldItem: null,
      heldItemCharges: 0,
      rouletteTimer: 0,
      roulettePendingItem: null,
      lap: 1,
      lapCheckpoint: 0,
      lapTimes: [],
      lapStartTime: 0,
      finished: false,
      finishTime: null,
      rank: idx + 1,
      wrongWayTimer: 0,
      revCharge: 0,
      aiTargetLane: profile.preferredLane * track.config.roadHalfWidth * 0.72,
      aiLaneTimer: 1 + idx * 0.35,
      aiItemDelay: 1.5,
      aiDriftLock: 0,
      wheelSpin: 0,
      offRoad: false,
    };
  });

  // Populate Item Boxes
  const itemBoxes: WorldItemBox[] = [];
  for (const row of track.config.itemRows) {
    for (let i = 0; i < row.count; i++) {
      const frac = row.count === 1 ? 0 : i / (row.count - 1) - 0.5;
      const lat = frac * row.spread;
      itemBoxes.push({
        id: nextEntityId++,
        u: row.u,
        s: wrapS(row.u * track.length, track.length),
        lateral: lat,
        respawnTimer: 0,
        active: true,
      });
    }
  }

  // Populate Coins
  const coins: WorldCoin[] = [];
  for (const arc of track.config.coinArcs) {
    for (let i = 0; i < arc.count; i++) {
      const frac = arc.count === 1 ? 0 : i / (arc.count - 1);
      const u = (arc.uStart + frac * arc.uSpan) % 1;
      const lat = arc.lateralStart + (arc.lateralEnd - arc.lateralStart) * frac;
      coins.push({
        id: nextEntityId++,
        u,
        s: wrapS(u * track.length, track.length),
        lateral: lat,
        respawnTimer: 0,
        active: true,
      });
    }
  }

  return {
    track,
    speedClass,
    racers,
    itemBoxes,
    coins,
    hazards: [],
    projectiles: [],
    countdownTimer: 3.15,
    countdownLastStep: 4,
    raceTime: 0,
    started: false,
    nextEntityId,
  };
}

export function getPlayerRacer(world: PhysicsWorldState): RacerState {
  return world.racers.find((r) => r.profile.isPlayer) ?? world.racers[0];
}

function applyBoost(racer: RacerState, duration: number, strength: number): void {
  if (strength >= racer.boostStrength || racer.boostTimer <= 0.15) {
    racer.boostStrength = Math.max(racer.boostStrength, strength);
  }
  racer.boostTimer = Math.max(racer.boostTimer, duration);
}

function triggerSpinOut(
  world: PhysicsWorldState,
  racer: RacerState,
  events: RaceEvent[],
  severe = false
): void {
  if (racer.starTimer > 0 || racer.spinOutTimer > 0.35) return;

  racer.spinOutTimer = severe ? 1.45 : 1.05;
  racer.speed *= severe ? 0.25 : 0.42;
  racer.driftDir = 0;
  racer.driftCharge = 0;
  racer.driftTier = 0;
  racer.boostTimer = 0;
  racer.boostStrength = 0;
  racer.draftCharge = 0;

  // Drop up to 3 coins onto track behind the hit kart
  const dropCount = Math.min(3, racer.coins);
  racer.coins -= dropCount;
  for (let i = 0; i < dropCount; i++) {
    const offsetLat = (i - 1) * 1.9;
    const clampedLat = Math.max(
      -world.track.config.roadHalfWidth + 1.2,
      Math.min(world.track.config.roadHalfWidth - 1.2, racer.lateral + offsetLat)
    );
    world.coins.push({
      id: world.nextEntityId++,
      u: wrapS(racer.s - 3 - i * 1.2, world.track.length) / world.track.length,
      s: wrapS(racer.s - 3 - i * 1.2, world.track.length),
      lateral: clampedLat,
      respawnTimer: 0,
      active: true,
      dropped: true,
    });
  }

  events.push({
    type: 'hit_spinout',
    racerId: racer.profile.id,
    isPlayer: racer.profile.isPlayer,
    position: trackToWorldPosition(world.track, racer.s, racer.lateral, racer.yOffset + 1.2),
  });
}

function useRacerItem(
  world: PhysicsWorldState,
  racer: RacerState,
  events: RaceEvent[]
): void {
  // Snap-stop roulette early if spun past 0.42s
  if (racer.rouletteTimer > 0) {
    if (racer.rouletteTimer < ROULETTE_DURATION - 0.42 && racer.roulettePendingItem) {
      racer.heldItem = racer.roulettePendingItem;
      racer.heldItemCharges = racer.heldItem === 'triple_mushroom' ? 3 : 1;
      racer.roulettePendingItem = null;
      racer.rouletteTimer = 0;
      events.push({
        type: 'item_ready',
        racerId: racer.profile.id,
        isPlayer: racer.profile.isPlayer,
        item: racer.heldItem,
      });
    }
    return;
  }

  if (!racer.heldItem || racer.heldItemCharges <= 0) return;

  const item = racer.heldItem;
  racer.heldItemCharges -= 1;
  if (racer.heldItemCharges <= 0) {
    racer.heldItem = null;
  }

  const pos = trackToWorldPosition(world.track, racer.s, racer.lateral, racer.yOffset + 1.1);
  events.push({
    type: 'item_use',
    racerId: racer.profile.id,
    isPlayer: racer.profile.isPlayer,
    item,
    position: pos,
  });

  if (item === 'mushroom' || item === 'triple_mushroom') {
    applyBoost(racer, 1.35, 0.42);
    racer.speed = Math.max(racer.speed, BASE_TOP_SPEED * SPEED_CLASS_MULTIPLIER[world.speedClass] * 1.15);
    events.push({
      type: 'boost',
      racerId: racer.profile.id,
      isPlayer: racer.profile.isPlayer,
      position: pos,
      tier: 2,
    });
  } else if (item === 'star') {
    racer.starTimer = 7.5;
    racer.spinOutTimer = 0;
    applyBoost(racer, 7.5, 0.32);
    events.push({
      type: 'star_start',
      racerId: racer.profile.id,
      isPlayer: racer.profile.isPlayer,
      position: pos,
      label: 'SUPER STAR!',
    });
  } else if (item === 'banana') {
    world.hazards.push({
      id: world.nextEntityId++,
      type: 'banana',
      s: wrapS(racer.s - 3.6, world.track.length),
      lateral: racer.lateral,
      ownerId: racer.profile.id,
      graceTimer: 0.45,
      active: true,
    });
  } else if (item === 'green_shell') {
    const shellSpeed = 94 * SPEED_CLASS_MULTIPLIER[world.speedClass];
    world.projectiles.push({
      id: world.nextEntityId++,
      type: 'green_shell',
      ownerId: racer.profile.id,
      targetId: null,
      s: wrapS(racer.s + 3.4, world.track.length),
      lateral: racer.lateral,
      speed: shellSpeed,
      lateralVel: Math.sin(racer.heading) * 48,
      bouncesLeft: 4,
      life: 7.5,
      graceTimer: 0.2,
      active: true,
    });
  } else if (item === 'red_shell') {
    // Lock onto the racer directly ahead in rank (or 1st place if none)
    let target = world.racers.find((other) => other.rank === racer.rank - 1 && other.profile.id !== racer.profile.id);
    if (!target) {
      target = world.racers.find((other) => other.rank === 1 && other.profile.id !== racer.profile.id);
    }
    const shellSpeed = 90 * SPEED_CLASS_MULTIPLIER[world.speedClass];
    world.projectiles.push({
      id: world.nextEntityId++,
      type: 'red_shell',
      ownerId: racer.profile.id,
      targetId: target ? target.profile.id : null,
      s: wrapS(racer.s + 3.4, world.track.length),
      lateral: racer.lateral,
      speed: shellSpeed,
      lateralVel: 0,
      bouncesLeft: 1,
      life: 8.0,
      graceTimer: 0.2,
      active: true,
    });
  } else if (item === 'blue_shell') {
    const leader = world.racers.find((other) => other.rank === 1) ?? world.racers[0];
    const shellSpeed = 108 * SPEED_CLASS_MULTIPLIER[world.speedClass];
    world.projectiles.push({
      id: world.nextEntityId++,
      type: 'blue_shell',
      ownerId: racer.profile.id,
      targetId: leader.profile.id,
      s: wrapS(racer.s + 4.0, world.track.length),
      lateral: racer.lateral,
      speed: shellSpeed,
      lateralVel: 0,
      bouncesLeft: 0,
      life: 14.0,
      graceTimer: 0.25,
      active: true,
    });
  }
}

function computeAiInput(
  world: PhysicsWorldState,
  racer: RacerState,
  dt: number
): InputState {
  const track = world.track;
  const roadHalf = track.config.roadHalfWidth;

  // Periodically adjust target lane to overtake, chase coins/boost pads, and avoid bananas
  racer.aiLaneTimer -= dt;
  if (racer.aiLaneTimer <= 0) {
    racer.aiLaneTimer = 0.75 + Math.random() * 0.9;
    let desired = racer.profile.preferredLane * roadHalf * 0.68;

    // Look for boost pads ahead within 55m
    for (const pad of track.config.boostPads) {
      const padS = pad.u * track.length;
      const d = signedCyclicDeltaS(racer.s, padS, track.length);
      if (d > 4 && d < 58) {
        desired = pad.lateral;
        break;
      }
    }

    // Look for active item boxes ahead if empty-handed
    if (!racer.heldItem && racer.rouletteTimer <= 0) {
      for (const box of world.itemBoxes) {
        if (!box.active) continue;
        const d = signedCyclicDeltaS(racer.s, box.s, track.length);
        if (d > 4 && d < 46) {
          desired = box.lateral;
          break;
        }
      }
    }

    racer.aiTargetLane = Math.max(-roadHalf + 1.8, Math.min(roadHalf - 1.8, desired));
  }

  // Dodge immediate banana hazards ahead!
  let targetLane = racer.aiTargetLane;
  for (const hz of world.hazards) {
    if (!hz.active) continue;
    const d = signedCyclicDeltaS(racer.s, hz.s, track.length);
    if (d > 2 && d < 28 && Math.abs(hz.lateral - targetLane) < 2.2) {
      targetLane = hz.lateral > 0 ? hz.lateral - 3.6 : hz.lateral + 3.6;
      targetLane = Math.max(-roadHalf + 1.6, Math.min(roadHalf - 1.6, targetLane));
    }
  }

  // Look ahead for upcoming curvature to initiate stylish AI drifts on tight corners
  const lookAheadSample = sampleTrackAtS(track, racer.s + 22);
  const curv = lookAheadSample.curvature;

  const laneError = targetLane - racer.lateral;
  const desiredHeading = Math.max(-0.48, Math.min(0.48, laneError * 0.085 + curv * 8.5));
  const headingErr = desiredHeading - racer.heading;

  const left = headingErr < -0.05;
  const right = headingErr > 0.05;

  // AI drifts around strong corners when fast enough
  let drift = false;
  if (Math.abs(curv) > 0.0085 && racer.speed > 34 && !racer.airborne) {
    drift = true;
    racer.aiDriftLock = Math.max(racer.aiDriftLock, 0.75);
  } else if (racer.aiDriftLock > 0) {
    racer.aiDriftLock -= dt;
    drift = racer.aiDriftLock > 0;
  }

  // AI trick boost on ramp jumps
  if (racer.trickWindow > 0.15 && Math.random() < 0.7) {
    drift = true;
  }

  // AI smart item usage
  let useItem = false;
  if (racer.heldItem && !racer.finished) {
    racer.aiItemDelay -= dt;
    if (racer.aiItemDelay <= 0) {
      if (
        racer.heldItem === 'mushroom' ||
        racer.heldItem === 'triple_mushroom' ||
        racer.heldItem === 'star' ||
        racer.heldItem === 'blue_shell' ||
        racer.heldItem === 'red_shell'
      ) {
        useItem = true;
        racer.aiItemDelay = 1.6 + Math.random() * 1.4;
      } else if (racer.heldItem === 'banana' || racer.heldItem === 'green_shell') {
        useItem = true;
        racer.aiItemDelay = 1.8 + Math.random() * 1.5;
      }
    }
  } else {
    racer.aiItemDelay = 1.1 + Math.random() * 1.2;
  }

  return {
    gas: true,
    brake: false,
    left,
    right,
    drift,
    item: useItem,
    lookBack: false,
  };
}

export function stepPhysicsWorld(
  world: PhysicsWorldState,
  playerInput: InputState,
  dt: number
): RaceEvent[] {
  const events: RaceEvent[] = [];
  const track = world.track;
  const ccMult = SPEED_CLASS_MULTIPLIER[world.speedClass];
  const player = getPlayerRacer(world);

  // --- Countdown Phase ---
  if (!world.started) {
    world.countdownTimer -= dt;
    const step = Math.max(0, Math.ceil(world.countdownTimer));
    if (step < world.countdownLastStep && step >= 1 && step <= 3) {
      world.countdownLastStep = step;
      events.push({
        type: 'countdown_tick',
        racerId: player.profile.id,
        isPlayer: true,
        tier: step,
      });
    }

    // Track player revving for Rocket Start!
    if (playerInput.gas) {
      player.revCharge = Math.min(2.2, player.revCharge + dt * 1.0);
    } else {
      player.revCharge = Math.max(0, player.revCharge - dt * 1.4);
    }

    if (world.countdownTimer <= 0) {
      world.started = true;
      world.countdownTimer = 0;
      events.push({
        type: 'countdown_go',
        racerId: player.profile.id,
        isPlayer: true,
      });

      // Evaluate player's Rocket Start!
      if (player.revCharge >= 0.55 && player.revCharge <= 1.55) {
        applyBoost(player, 1.45, 0.44);
        player.speed = BASE_TOP_SPEED * ccMult * 0.95;
        events.push({
          type: 'rocket_start',
          racerId: player.profile.id,
          isPlayer: true,
          label: 'ROCKET START!',
          position: trackToWorldPosition(track, player.s, player.lateral, 1.0),
        });
      } else if (player.revCharge > 1.75) {
        player.spinOutTimer = 0.55;
        events.push({
          type: 'rocket_stall',
          racerId: player.profile.id,
          isPlayer: true,
          label: 'OVER-REVVING!',
          position: trackToWorldPosition(track, player.s, player.lateral, 1.0),
        });
      }
      player.revCharge = 0;

      // Occasional AI rocket start for realism
      for (const r of world.racers) {
        if (!r.profile.isPlayer && Math.random() < 0.25) {
          applyBoost(r, 0.85, 0.25);
        }
      }
    }

    return events;
  }

  world.raceTime += dt;

  // --- Respawn Item Boxes & Coins ---
  for (const box of world.itemBoxes) {
    if (!box.active) {
      box.respawnTimer -= dt;
      if (box.respawnTimer <= 0) box.active = true;
    }
  }
  for (const coin of world.coins) {
    if (!coin.active && !coin.dropped) {
      coin.respawnTimer -= dt;
      if (coin.respawnTimer <= 0) coin.active = true;
    }
  }

  // --- Update Racers ---
  for (const racer of world.racers) {
    const input =
      racer.profile.isPlayer && !racer.finished
        ? playerInput
        : computeAiInput(world, racer, dt);

    const sample = sampleTrackAtS(track, racer.s);
    const roadHalf = sample.halfWidth;
    const shoulder = track.config.shoulderWidth;
    const railLimit = roadHalf + shoulder - 0.85;

    // Timers
    if (racer.hopTimer > 0) racer.hopTimer = Math.max(0, racer.hopTimer - dt);
    if (racer.starTimer > 0) racer.starTimer = Math.max(0, racer.starTimer - dt);
    if (racer.boostTimer > 0) {
      racer.boostTimer = Math.max(0, racer.boostTimer - dt);
      if (racer.boostTimer <= 0) racer.boostStrength = 0;
    }
    if (racer.trickWindow > 0) racer.trickWindow = Math.max(0, racer.trickWindow - dt);
    if (racer.trickSpin > 0) {
      racer.trickSpin += dt * 2.4;
      if (racer.trickSpin >= 1) racer.trickSpin = 0;
    }

    // Item Roulette countdown
    if (racer.rouletteTimer > 0) {
      racer.rouletteTimer -= dt;
      if (racer.rouletteTimer <= 0 && racer.roulettePendingItem) {
        racer.heldItem = racer.roulettePendingItem;
        racer.heldItemCharges = racer.heldItem === 'triple_mushroom' ? 3 : 1;
        racer.roulettePendingItem = null;
        racer.rouletteTimer = 0;
        events.push({
          type: 'item_ready',
          racerId: racer.profile.id,
          isPlayer: racer.profile.isPlayer,
          item: racer.heldItem,
        });
      }
    }

    // Item activation
    if (input.item && racer.spinOutTimer <= 0) {
      useRacerItem(world, racer, events);
    }

    // Spin-out stun handling
    if (racer.spinOutTimer > 0) {
      racer.spinOutTimer = Math.max(0, racer.spinOutTimer - dt);
      racer.spinOutAngle += dt * 13.5;
      racer.speed = Math.max(0, racer.speed - 28 * dt);
      racer.steerVisual *= Math.pow(0.05, dt);
      if (racer.spinOutTimer <= 0) {
        racer.spinOutAngle = 0;
      }
    } else {
      const steerRaw = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      racer.steerVisual += (steerRaw - racer.steerVisual) * Math.min(1, dt * 14);

      // Compute effective top speed
      const coinBonus = 1 + Math.min(10, racer.coins) * 0.011; // up to +11% with 10 coins!
      let maxSpeed = BASE_TOP_SPEED * ccMult * racer.profile.topSpeedMod * coinBonus;

      // Gentle, fair AI skill + rubber-banding so every race is thrilling
      if (!racer.profile.isPlayer && !racer.finished) {
        const gapToPlayer = racer.totalS - player.totalS;
        let rubberBand = 1.0;
        if (gapToPlayer > 75) {
          rubberBand = Math.max(0.87, 1 - (gapToPlayer - 75) * 0.0009);
        } else if (gapToPlayer < -65) {
          rubberBand = Math.min(1.12, 1 + (-gapToPlayer - 65) * 0.0011);
        }
        maxSpeed *= racer.profile.aiSkill * rubberBand;
      }

      // Off-road drag (ignored when boosting or Star active!)
      racer.offRoad = Math.abs(racer.lateral) > roadHalf && !racer.airborne;
      if (racer.offRoad && racer.boostTimer <= 0 && racer.starTimer <= 0) {
        maxSpeed *= 0.72;
      }

      // Boost / Star top speed multiplier
      if (racer.starTimer > 0) {
        maxSpeed *= 1.32;
      } else if (racer.boostTimer > 0) {
        maxSpeed *= 1 + racer.boostStrength;
      }

      // Longitudinal acceleration / braking
      const accel = 32 * ccMult * racer.profile.accelMod;
      if (racer.boostTimer > 0 || racer.starTimer > 0) {
        racer.speed += (maxSpeed - racer.speed) * Math.min(1, dt * 7.5);
        racer.speed = Math.max(racer.speed, maxSpeed * 0.92);
      } else if (input.gas) {
        if (racer.speed < maxSpeed) {
          racer.speed = Math.min(maxSpeed, racer.speed + accel * dt);
        } else {
          // Smooth bleed-down after a boost ends
          racer.speed += (maxSpeed - racer.speed) * Math.min(1, dt * 2.4);
        }
      } else if (input.brake) {
        if (racer.speed > 0) {
          racer.speed = Math.max(0, racer.speed - 48 * dt);
        } else {
          racer.speed = Math.max(-14, racer.speed - 20 * dt);
        }
      } else {
        // Coasting friction
        if (racer.speed > 0) {
          racer.speed = Math.max(0, racer.speed - 14 * dt);
        } else {
          racer.speed = Math.min(0, racer.speed + 18 * dt);
        }
      }

      // Trick Boost on Ramp Takeoff!
      if (racer.trickWindow > 0 && input.drift && racer.trickSpin === 0) {
        racer.trickWindow = 0;
        racer.trickSpin = 0.01;
        applyBoost(racer, 1.15, 0.34);
        events.push({
          type: 'trick_boost',
          racerId: racer.profile.id,
          isPlayer: racer.profile.isPlayer,
          label: 'TRICK BOOST!',
          position: trackToWorldPosition(track, racer.s, racer.lateral, racer.yOffset + 1.5),
        });
      }

      // --- 3-Tier Drift & Mini-Turbo System ---
      if (!racer.airborne) {
        if (input.drift && racer.speed > 17) {
          if (racer.driftDir === 0 && steerRaw !== 0) {
            racer.driftDir = steerRaw > 0 ? 1 : -1;
            racer.driftCharge = 0;
            racer.driftTier = 0;
            racer.hopTimer = 0.18;
            events.push({
              type: 'hop',
              racerId: racer.profile.id,
              isPlayer: racer.profile.isPlayer,
            });
          } else if (racer.driftDir !== 0) {
            // Charge faster when leaning into drift direction
            const leaningIn = steerRaw === racer.driftDir ? 1.25 : steerRaw === 0 ? 0.92 : 0.62;
            racer.driftCharge += dt * leaningIn;
            const prevTier = racer.driftTier;
            if (racer.driftCharge >= 2.25) racer.driftTier = 3;
            else if (racer.driftCharge >= 1.32) racer.driftTier = 2;
            else if (racer.driftCharge >= 0.52) racer.driftTier = 1;

            if (racer.driftTier > prevTier) {
              events.push({
                type: 'drift_tier',
                racerId: racer.profile.id,
                isPlayer: racer.profile.isPlayer,
                tier: racer.driftTier,
              });
            }
          }
        } else if (racer.driftDir !== 0) {
          // Released drift -> unleash Mini / Super / Ultra Mini-Turbo!
          if (racer.driftTier === 3) {
            applyBoost(racer, 2.05, 0.46);
            events.push({
              type: 'boost',
              racerId: racer.profile.id,
              isPlayer: racer.profile.isPlayer,
              tier: 3,
              label: 'ULTRA MINI-TURBO!',
              position: trackToWorldPosition(track, racer.s, racer.lateral, 0.8),
            });
          } else if (racer.driftTier === 2) {
            applyBoost(racer, 1.35, 0.36);
            events.push({
              type: 'boost',
              racerId: racer.profile.id,
              isPlayer: racer.profile.isPlayer,
              tier: 2,
              label: 'SUPER MINI-TURBO!',
              position: trackToWorldPosition(track, racer.s, racer.lateral, 0.8),
            });
          } else if (racer.driftTier === 1) {
            applyBoost(racer, 0.78, 0.26);
            events.push({
              type: 'boost',
              racerId: racer.profile.id,
              isPlayer: racer.profile.isPlayer,
              tier: 1,
              label: 'MINI-TURBO!',
              position: trackToWorldPosition(track, racer.s, racer.lateral, 0.8),
            });
          }
          racer.driftDir = 0;
          racer.driftCharge = 0;
          racer.driftTier = 0;
        }
      }

      // --- Steering & Heading Update ---
      const speedFactor = Math.min(1, Math.abs(racer.speed) / 22);
      const handling = racer.profile.handlingMod;
      if (racer.driftDir !== 0) {
        // Drift steering: base arc in driftDir, adjustable by counter-steering
        const driftSteer =
          racer.driftDir * 0.72 +
          (steerRaw === racer.driftDir
            ? racer.driftDir * 0.52
            : steerRaw === -racer.driftDir
              ? -racer.driftDir * 0.52
              : 0);
        const targetDriftHeading = driftSteer * 0.54;
        racer.heading += (targetDriftHeading - racer.heading) * Math.min(1, dt * 6.8 * handling);
      } else {
        const steerSign = racer.speed >= -0.5 ? 1 : -1;
        if (steerRaw !== 0) {
          racer.heading += steerRaw * steerSign * 1.65 * handling * speedFactor * dt;
        } else {
          // Gentle natural alignment with track direction when not steering
          racer.heading *= Math.pow(0.06, dt);
        }
      }
    }

    // Clamp heading angle so karts stay racing smoothly
    racer.heading = Math.max(-0.98, Math.min(0.98, racer.heading));

    // Integrate Track-Relative Position
    const ds = racer.speed * Math.cos(racer.heading) * dt;
    const dLat = racer.speed * Math.sin(racer.heading) * dt;

    racer.totalS += ds;
    racer.s = wrapS(racer.totalS, track.length);
    racer.lateral += dLat;
    racer.wheelSpin += racer.speed * dt * 2.1;

    // Subtle curvature centrifugal push (makes cornering feel genuinely alive!)
    if (!racer.airborne && Math.abs(racer.speed) > 10) {
      racer.heading -= sample.curvature * ds * 0.38;
      racer.heading = Math.max(-0.98, Math.min(0.98, racer.heading));
    }

    // Guardrail Collision (elastic bounce, never sticks)
    if (racer.lateral > railLimit) {
      racer.lateral = railLimit;
      if (racer.heading > 0) racer.heading *= -0.3;
      racer.speed *= 0.94;
    } else if (racer.lateral < -railLimit) {
      racer.lateral = -railLimit;
      if (racer.heading < 0) racer.heading *= -0.3;
      racer.speed *= 0.94;
    }

    // --- Vertical Physics (Jump Ramps & Gravity) ---
    let rampSurfaceY = 0;
    for (const ramp of track.config.jumpRamps) {
      const rampS = ramp.u * track.length;
      const d = signedCyclicDeltaS(rampS, racer.s, track.length);
      const halfLen = ramp.length * 0.5;
      if (Math.abs(d) <= halfLen && Math.abs(racer.lateral - ramp.lateral) <= ramp.width * 0.54) {
        const progress = (d + halfLen) / ramp.length; // 0 at entry, 1 at lip
        rampSurfaceY = Math.max(rampSurfaceY, progress * 1.85);
        // Launch off ramp lip!
        if (progress > 0.72 && !racer.airborne && racer.speed > 18) {
          racer.airborne = true;
          racer.vy = ramp.launchSpeed * Math.min(1.2, racer.speed / 45);
          racer.trickWindow = 0.45;
          racer.yOffset = Math.max(racer.yOffset, rampSurfaceY + 0.15);
        }
      }
    }

    if (racer.airborne) {
      racer.vy -= GRAVITY * dt;
      racer.yOffset += racer.vy * dt;
      if (racer.yOffset <= rampSurfaceY) {
        racer.yOffset = rampSurfaceY;
        racer.vy = 0;
        racer.airborne = false;
        racer.trickWindow = 0;
      }
    } else {
      racer.yOffset += (rampSurfaceY - racer.yOffset) * Math.min(1, dt * 18);
    }

    // --- Boost Pads ---
    if (!racer.airborne) {
      for (const pad of track.config.boostPads) {
        const padS = pad.u * track.length;
        const d = Math.abs(signedCyclicDeltaS(racer.s, padS, track.length));
        if (d <= pad.length * 0.52 && Math.abs(racer.lateral - pad.lateral) <= pad.width * 0.58) {
          const alreadyBoostingHard = racer.boostTimer > 0.8 && racer.boostStrength >= 0.36;
          applyBoost(racer, 1.15, 0.38);
          if (!alreadyBoostingHard) {
            events.push({
              type: 'boost',
              racerId: racer.profile.id,
              isPlayer: racer.profile.isPlayer,
              tier: 2,
              position: trackToWorldPosition(track, racer.s, racer.lateral, 0.7),
            });
          }
        }
      }
    }

    // --- Item Box Pickups ---
    for (const box of world.itemBoxes) {
      if (!box.active) continue;
      const d = Math.abs(signedCyclicDeltaS(racer.s, box.s, track.length));
      if (d < 2.4 && Math.abs(racer.lateral - box.lateral) < 2.15 && racer.yOffset < 3.2) {
        box.active = false;
        box.respawnTimer = 4.2;
        events.push({
          type: 'item_box',
          racerId: racer.profile.id,
          isPlayer: racer.profile.isPlayer,
          position: trackToWorldPosition(track, box.s, box.lateral, 1.7),
        });
        if (!racer.heldItem && racer.rouletteTimer <= 0) {
          racer.roulettePendingItem = rollWeightedItem(racer.rank);
          racer.rouletteTimer = ROULETTE_DURATION;
        }
      }
    }

    // --- Gold Coin Pickups ---
    for (const coin of world.coins) {
      if (!coin.active) continue;
      const d = Math.abs(signedCyclicDeltaS(racer.s, coin.s, track.length));
      if (d < 2.2 && Math.abs(racer.lateral - coin.lateral) < 1.9 && racer.yOffset < 2.4) {
        coin.active = false;
        coin.respawnTimer = coin.dropped ? 9999 : 14;
        racer.coins = Math.min(10, racer.coins + 1);
        racer.totalCoinsCollected += 1;
        applyBoost(racer, Math.max(racer.boostTimer, 0.25), Math.max(racer.boostStrength, 0.12));
        events.push({
          type: 'coin',
          racerId: racer.profile.id,
          isPlayer: racer.profile.isPlayer,
          position: trackToWorldPosition(track, coin.s, coin.lateral, 1.1),
        });
      }
    }

    // --- Wrong-Way Detection (Player Only) ---
    if (racer.profile.isPlayer && !racer.finished) {
      if (racer.speed < -2 || Math.cos(racer.heading) < 0.2) {
        racer.wrongWayTimer += dt;
      } else {
        racer.wrongWayTimer = 0;
      }
    }

    // --- Checkpoint & Lap Completion ---
    if (!racer.finished && racer.totalS >= 0) {
      const lapFraction = (racer.totalS - (racer.lap - 1) * track.length) / track.length;
      if (racer.lapCheckpoint === 0 && lapFraction >= 0.2 && lapFraction < 0.5) {
        racer.lapCheckpoint = 1;
      } else if (racer.lapCheckpoint === 1 && lapFraction >= 0.5 && lapFraction < 0.8) {
        racer.lapCheckpoint = 2;
      } else if (racer.lapCheckpoint === 2 && lapFraction >= 0.8 && lapFraction < 1.05) {
        racer.lapCheckpoint = 3;
      }

      if (racer.totalS >= racer.lap * track.length && racer.lapCheckpoint >= 3) {
        const splitTime = world.raceTime - racer.lapStartTime;
        racer.lapTimes.push(splitTime);
        racer.lapStartTime = world.raceTime;
        racer.lapCheckpoint = 0;

        if (racer.lap >= track.config.laps) {
          racer.finished = true;
          racer.finishTime = world.raceTime;
          events.push({
            type: 'race_finish',
            racerId: racer.profile.id,
            isPlayer: racer.profile.isPlayer,
            position: trackToWorldPosition(track, racer.s, racer.lateral, 2.0),
          });
        } else {
          racer.lap += 1;
          if (racer.lap === track.config.laps) {
            events.push({
              type: 'final_lap',
              racerId: racer.profile.id,
              isPlayer: racer.profile.isPlayer,
              label: 'FINAL LAP!',
            });
          } else {
            events.push({
              type: 'lap_complete',
              racerId: racer.profile.id,
              isPlayer: racer.profile.isPlayer,
              label: `LAP ${racer.lap} / ${track.config.laps}`,
            });
          }
        }
      }
    }
  }

  // --- Kart-to-Kart Collisions & Slipstream Drafting ---
  for (let i = 0; i < world.racers.length; i++) {
    const a = world.racers[i];
    let draftingNow = false;

    for (let j = 0; j < world.racers.length; j++) {
      if (i === j) continue;
      const b = world.racers[j];
      const dS = signedCyclicDeltaS(a.s, b.s, track.length);
      const dLat = b.lateral - a.lateral;

      // Slipstream check: B is 4..18m ahead of A within +-1.7m lateral
      if (dS > 4.0 && dS < 18.0 && Math.abs(dLat) < 1.75 && a.speed > 26 && !a.airborne) {
        draftingNow = true;
      }

      // Collision (only evaluate once per pair j > i)
      if (j > i && Math.abs(dS) < 2.85 && Math.abs(dLat) < 1.95 && Math.abs(a.yOffset - b.yOffset) < 1.6) {
        // Super Star knocks out rival on touch!
        if (a.starTimer > 0 && b.starTimer <= 0) {
          triggerSpinOut(world, b, events, true);
        } else if (b.starTimer > 0 && a.starTimer <= 0) {
          triggerSpinOut(world, a, events, true);
        } else {
          const pushSign = dLat >= 0 ? -1 : 1;
          const overlap = (1.95 - Math.abs(dLat)) * 0.55;
          a.lateral += pushSign * overlap;
          b.lateral -= pushSign * overlap;
          const avgSpeed = (a.speed + b.speed) * 0.5;
          a.speed = a.speed * 0.8 + avgSpeed * 0.2;
          b.speed = b.speed * 0.8 + avgSpeed * 0.2;
        }
      }
    }

    if (draftingNow && !a.finished && a.spinOutTimer <= 0) {
      a.draftCharge += dt;
      if (a.draftCharge >= 1.35) {
        a.draftCharge = 0;
        applyBoost(a, 1.1, 0.3);
        events.push({
          type: 'draft_boost',
          racerId: a.profile.id,
          isPlayer: a.profile.isPlayer,
          label: 'SLIPSTREAM BOOST!',
          position: trackToWorldPosition(track, a.s, a.lateral, 0.9),
        });
      }
    } else {
      a.draftCharge = Math.max(0, a.draftCharge - dt * 1.2);
    }
  }

  // --- Update Hazards (Banana Peels) ---
  for (const hz of world.hazards) {
    if (!hz.active) continue;
    if (hz.graceTimer > 0) hz.graceTimer -= dt;
    for (const racer of world.racers) {
      if (hz.graceTimer > 0 && racer.profile.id === hz.ownerId) continue;
      const d = Math.abs(signedCyclicDeltaS(racer.s, hz.s, track.length));
      if (d < 2.1 && Math.abs(racer.lateral - hz.lateral) < 1.7 && racer.yOffset < 1.3) {
        hz.active = false;
        triggerSpinOut(world, racer, events, false);
        break;
      }
    }
  }

  // --- Update Projectiles (Green, Red, Blue Shells) ---
  const railBounceLimit = track.config.roadHalfWidth + track.config.shoulderWidth - 0.9;
  for (const proj of world.projectiles) {
    if (!proj.active) continue;
    proj.life -= dt;
    if (proj.graceTimer > 0) proj.graceTimer -= dt;
    if (proj.life <= 0) {
      proj.active = false;
      continue;
    }

    proj.s = wrapS(proj.s + proj.speed * dt, track.length);

    if (proj.type === 'green_shell') {
      proj.lateral += proj.lateralVel * dt;
      if (proj.lateral > railBounceLimit) {
        proj.lateral = railBounceLimit;
        proj.lateralVel = -Math.abs(proj.lateralVel);
        proj.bouncesLeft -= 1;
      } else if (proj.lateral < -railBounceLimit) {
        proj.lateral = -railBounceLimit;
        proj.lateralVel = Math.abs(proj.lateralVel);
        proj.bouncesLeft -= 1;
      }
      if (proj.bouncesLeft < 0) {
        proj.active = false;
        events.push({
          type: 'shell_explode',
          racerId: proj.ownerId,
          isPlayer: false,
          position: trackToWorldPosition(track, proj.s, proj.lateral, 0.9),
        });
        continue;
      }
    } else if (proj.type === 'red_shell') {
      // Home smoothly toward target racer
      const target = world.racers.find((r) => r.profile.id === proj.targetId);
      if (target) {
        const dS = signedCyclicDeltaS(proj.s, target.s, track.length);
        const steerTargetLat = dS > -5 && dS < 110 ? target.lateral : 0;
        proj.lateral += (steerTargetLat - proj.lateral) * Math.min(1, dt * 6.5);
      } else {
        proj.lateral *= Math.pow(0.25, dt);
      }
    } else if (proj.type === 'blue_shell') {
      // Update target dynamically to current 1st place
      const leader = world.racers.find((r) => r.rank === 1);
      if (leader) {
        proj.targetId = leader.profile.id;
        const dS = signedCyclicDeltaS(proj.s, leader.s, track.length);
        const aimLat = Math.abs(dS) < 55 ? leader.lateral : 0;
        proj.lateral += (aimLat - proj.lateral) * Math.min(1, dt * 7.5);
      }
    }

    // Check projectile collisions with racers
    for (const racer of world.racers) {
      if (proj.graceTimer > 0 && racer.profile.id === proj.ownerId) continue;
      if (proj.type === 'blue_shell' && racer.profile.id !== proj.targetId) {
        // Blue shell flies high above non-leaders unless right on top of them
        continue;
      }

      const dS = Math.abs(signedCyclicDeltaS(proj.s, racer.s, track.length));
      const dLat = Math.abs(proj.lateral - racer.lateral);
      const hitRadius = proj.type === 'blue_shell' ? 3.8 : 2.5;

      if (dS < hitRadius && dLat < 2.2) {
        proj.active = false;
        const blastPos = trackToWorldPosition(track, proj.s, proj.lateral, 1.3);
        events.push({
          type: 'shell_explode',
          racerId: racer.profile.id,
          isPlayer: racer.profile.isPlayer,
          position: blastPos,
          item: proj.type,
        });

        if (proj.type === 'blue_shell') {
          // Shockwave hits 1st place + any racer within 6.5m!
          for (const nearby of world.racers) {
            const ndS = Math.abs(signedCyclicDeltaS(proj.s, nearby.s, track.length));
            const ndLat = Math.abs(proj.lateral - nearby.lateral);
            if (ndS < 6.5 && ndLat < 5.5) {
              triggerSpinOut(world, nearby, events, true);
            }
          }
        } else {
          triggerSpinOut(world, racer, events, true);
        }
        break;
      }
    }
  }

  // Prune inactive transient hazards, projectiles, and dropped coins
  if (world.hazards.length > 24) {
    world.hazards = world.hazards.filter((h) => h.active);
  }
  if (world.projectiles.length > 16) {
    world.projectiles = world.projectiles.filter((p) => p.active);
  }
  if (world.coins.length > 60) {
    world.coins = world.coins.filter((c) => !c.dropped || c.active);
  }

  // --- Recompute Race Standings (1..8) ---
  const sorted = [...world.racers].sort((a, b) => {
    if (a.finished && b.finished) {
      return (a.finishTime ?? 9999) - (b.finishTime ?? 9999);
    }
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.totalS - a.totalS;
  });
  sorted.forEach((r, idx) => {
    r.rank = idx + 1;
  });

  return events;
}
