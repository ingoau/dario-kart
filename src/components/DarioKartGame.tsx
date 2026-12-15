'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  DarioKartEngine,
  loadBestTimes,
  type BestTimesMap,
} from '@/src/game/engine';
import { loadDarioPortraitDataUrl } from '@/src/game/kartBuilder';
import { TRACK_LIST } from '@/src/game/tracks';
import type {
  GameMode,
  HudSnapshot,
  ItemType,
  SpeedClass,
  TrackData,
  TrackId,
} from '@/src/game/types';

function formatTime(sec: number | null): string {
  if (sec === null || !Number.isFinite(sec)) return '--:--.--';
  const totalMs = Math.max(0, Math.floor(sec * 1000));
  const mins = Math.floor(totalMs / 60000);
  const secs = Math.floor((totalMs % 60000) / 1000);
  const hundredths = Math.floor((totalMs % 1000) / 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}`;
}

function ordinalParts(rank: number): { num: string; suffix: string } {
  const suffix = rank === 1 ? 'ST' : rank === 2 ? 'ND' : rank === 3 ? 'RD' : 'TH';
  return { num: String(rank), suffix };
}

const PIT_RADIO_QUOTES: string[] = [
  'Pit Radio — Dario: "We believe in scaling both compute and mini-turbos responsibly."',
  'Race Control: Circuit safety certified to ASL-3 (Arcade Safety Level 3).',
  'Telemetry: Kart fueled by 100% Constitutional Octane — Helpful, Harmless, Blazing Fast.',
  'Interp Lab: Every drift spark is fully interpretable via sparse autoencoders.',
  'Pit Radio: "A country of geniuses in a datacenter — and 8 of them are on the starting grid."',
  'Stewards’ Note: Machines of Loving Drift — hitting Space on ramp lips grants Constitutional Air.',
  'Engineering: Context window expanded to 3 full laps with zero catastrophic forgetting.',
  'Race Tip: Hold Gas on 2 → 1 for a Chinchilla-Optimal Rocket Start!',
  'Telemetry: Golden Gate Claude feature firing at 100% activation through Turn 1.',
  'Pit Wall: Zero reward hacking detected — pure apex alignment only.',
];

function itemLabel(item: ItemType): string {
  switch (item) {
    case 'mushroom':
      return 'COMPUTE MUSHROOM';
    case 'triple_mushroom':
      return '3× TOKEN BURST';
    case 'banana':
      return 'MISALIGNED BANANA';
    case 'green_shell':
      return 'PROMPT INJECTION';
    case 'red_shell':
      return 'RLHF HOMING SHELL';
    case 'star':
      return 'CONSTITUTIONAL STAR';
    case 'blue_shell':
      return 'ASL-4 SPINY SHELL';
  }
}

function ItemSvg({ item }: { item: ItemType }) {
  switch (item) {
    case 'mushroom':
    case 'triple_mushroom':
      return (
        <svg viewBox="0 0 64 64" className="dk-item-svg" aria-hidden="true">
          <path
            d="M12 34 C12 16 52 16 52 34 Z"
            fill={item === 'triple_mushroom' ? '#ff9100' : '#ff2a3c'}
            stroke="#fff"
            strokeWidth="3"
          />
          <circle cx="24" cy="25" r="5" fill="#fff" />
          <circle cx="40" cy="25" r="5" fill="#fff" />
          <circle cx="32" cy="18" r="4" fill="#fff" />
          <rect x="22" y="34" width="20" height="18" rx="6" fill="#ffe6c7" stroke="#fff" strokeWidth="2.5" />
          <circle cx="28" cy="42" r="2.2" fill="#18122b" />
          <circle cx="36" cy="42" r="2.2" fill="#18122b" />
        </svg>
      );
    case 'banana':
      return (
        <svg viewBox="0 0 64 64" className="dk-item-svg" aria-hidden="true">
          <path
            d="M32 10 C36 22 48 34 54 46 C44 46 38 40 32 32 C26 40 20 46 10 46 C16 34 28 22 32 10 Z"
            fill="#ffe62b"
            stroke="#8a5a00"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          <path d="M29 12 L35 12 L34 18 L30 18 Z" fill="#6b3e00" />
          <circle cx="28" cy="30" r="2" fill="#1b1426" />
          <circle cx="36" cy="30" r="2" fill="#1b1426" />
        </svg>
      );
    case 'green_shell':
    case 'red_shell':
      return (
        <svg viewBox="0 0 64 64" className="dk-item-svg" aria-hidden="true">
          <ellipse
            cx="32"
            cy="35"
            rx="22"
            ry="18"
            fill={item === 'green_shell' ? '#22e058' : '#ff2942'}
            stroke="#fff"
            strokeWidth="3"
          />
          <path
            d="M14 40 Q32 48 50 40"
            fill="none"
            stroke="#f5f7fb"
            strokeWidth="6"
            strokeLinecap="round"
          />
          <polygon points="32,20 41,28 38,37 26,37 23,28" fill="rgba(255,255,255,0.28)" />
        </svg>
      );
    case 'blue_shell':
      return (
        <svg viewBox="0 0 64 64" className="dk-item-svg" aria-hidden="true">
          <path d="M6 26 L18 32 L14 40 Z" fill="#ffffff" />
          <path d="M58 26 L46 32 L50 40 Z" fill="#ffffff" />
          <ellipse cx="32" cy="36" rx="19" ry="16" fill="#1f8cff" stroke="#fff" strokeWidth="3" />
          <polygon points="32,12 37,24 27,24" fill="#fff" />
          <polygon points="18,18 26,27 17,29" fill="#fff" />
          <polygon points="46,18 47,29 38,27" fill="#fff" />
          <path d="M16 42 Q32 49 48 42" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
        </svg>
      );
    case 'star':
      return (
        <svg viewBox="0 0 64 64" className="dk-item-svg" aria-hidden="true">
          <polygon
            points="32,6 39,23 58,24 43,36 48,55 32,44 16,55 21,36 6,24 25,23"
            fill="#ffe733"
            stroke="#ffffff"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          <rect x="26" y="26" width="3.5" height="9" rx="1.5" fill="#1a1030" />
          <rect x="34.5" y="26" width="3.5" height="9" rx="1.5" fill="#1a1030" />
        </svg>
      );
  }
}

function TrackMinimap({
  trackData,
  racers,
}: {
  trackData: TrackData | null;
  racers: HudSnapshot['racers'];
}) {
  const pathD = useMemo(() => {
    if (!trackData || trackData.minimapPoints.length === 0) return '';
    return (
      trackData.minimapPoints
        .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${(p.x * 160).toFixed(1)} ${(p.y * 160).toFixed(1)}`)
        .join(' ') + ' Z'
    );
  }, [trackData]);

  const startPt = trackData?.minimapPoints[0];

  return (
    <div className="dk-minimap" aria-label="Track minimap">
      <svg viewBox="0 0 160 160" className="dk-minimap-svg">
        {pathD && (
          <>
            <path d={pathD} fill="none" stroke="rgba(0,0,0,0.65)" strokeWidth="11" strokeLinejoin="round" />
            <path d={pathD} fill="none" stroke="rgba(255,255,255,0.75)" strokeWidth="6" strokeLinejoin="round" />
            <path
              d={pathD}
              fill="none"
              stroke={trackData?.config.badgeColor ?? '#38e8ff'}
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
          </>
        )}
        {startPt && (
          <circle
            cx={startPt.x * 160}
            cy={startPt.y * 160}
            r="4.5"
            fill="#ffffff"
            stroke="#111"
            strokeWidth="2"
          />
        )}
        {racers
          .filter((r) => !r.isPlayer)
          .map((r) => (
            <circle
              key={r.id}
              cx={r.minimapX * 160}
              cy={r.minimapY * 160}
              r="4.5"
              fill={r.primaryColor}
              stroke="#0a0618"
              strokeWidth="1.5"
            />
          ))}
        {racers
          .filter((r) => r.isPlayer)
          .map((r) => (
            <g key={r.id}>
              <circle
                cx={r.minimapX * 160}
                cy={r.minimapY * 160}
                r="9.5"
                fill="rgba(56, 232, 255, 0.35)"
              />
              <circle
                cx={r.minimapX * 160}
                cy={r.minimapY * 160}
                r="6"
                fill="#ff2438"
                stroke="#ffffff"
                strokeWidth="2.2"
              />
            </g>
          ))}
      </svg>
    </div>
  );
}

export default function DarioKartGame() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<DarioKartEngine | null>(null);

  const [selectedTrack, setSelectedTrack] = useState<TrackId>('rainbow');
  const [selectedClass, setSelectedClass] = useState<SpeedClass>('100cc');
  const [selectedMode, setSelectedMode] = useState<GameMode>('grandprix');
  const [bestTimes, setBestTimes] = useState<BestTimesMap>({});
  const [darioAvatar, setDarioAvatar] = useState<string>('');
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [trackData, setTrackData] = useState<TrackData | null>(null);
  const [quoteIdx, setQuoteIdx] = useState<number>(0);

  useEffect(() => {
    setBestTimes(loadBestTimes());
    setQuoteIdx(Math.floor(Math.random() * PIT_RADIO_QUOTES.length));
    void loadDarioPortraitDataUrl().then((url) => {
      if (url) setDarioAvatar(url);
    });
    const timer = window.setInterval(() => {
      setQuoteIdx((prev) => (prev + 1) % PIT_RADIO_QUOTES.length);
    }, 6200);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new DarioKartEngine(
      canvas,
      (snapshot, nextTrackData) => {
        setHud(snapshot);
        setTrackData((prev) => (prev === nextTrackData ? prev : nextTrackData));
      },
      (updatedTimes) => setBestTimes(updatedTimes)
    );
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleSelectTrack = (id: TrackId) => {
    setSelectedTrack(id);
    engineRef.current?.previewTrack(id);
  };

  const handleSelectClass = (sc: SpeedClass) => {
    setSelectedClass(sc);
    engineRef.current?.setSpeedClass(sc);
  };

  const handleSelectMode = (mode: GameMode) => {
    setSelectedMode(mode);
    engineRef.current?.setGameMode(mode);
  };

  const handleStart = () => {
    engineRef.current?.startRace({
      trackId: selectedTrack,
      speedClass: selectedClass,
      mode: selectedMode,
      continueGrandPrix: false,
    });
  };

  const phase = hud?.phase ?? 'menu';
  const showHud = phase === 'countdown' || phase === 'racing';
  const rankParts = ordinalParts(hud?.rank ?? 1);
  const rankTone =
    (hud?.rank ?? 1) === 1
      ? 'gold'
      : (hud?.rank ?? 1) === 2
        ? 'silver'
        : (hud?.rank ?? 1) === 3
          ? 'bronze'
          : 'pack';

  const grandPrixStandings = useMemo(() => {
    if (!hud) return [];
    return [...hud.racers].sort((a, b) => {
      if (b.grandPrixPoints !== a.grandPrixPoints) return b.grandPrixPoints - a.grandPrixPoints;
      return a.rank - b.rank;
    });
  }, [hud]);

  const bindTouch = (field: 'left' | 'right' | 'gas' | 'drift' | 'item') => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      engineRef.current?.setTouchInput(field, true);
    },
    onPointerUp: (e: React.PointerEvent) => {
      e.preventDefault();
      engineRef.current?.setTouchInput(field, false);
    },
    onPointerCancel: () => engineRef.current?.setTouchInput(field, false),
    onPointerLeave: () => engineRef.current?.setTouchInput(field, false),
  });

  return (
    <main className="dk-root">
      <canvas
        ref={canvasRef}
        id="game"
        className="dk-canvas"
        aria-label="Dario Kart 8 Deluxe 3D racing game"
      />

      {/* Dynamic radial speed lines overlay during boosts or Super Star */}
      {showHud && (hud?.boosting || hud?.starActive) && (
        <div
          className={`dk-speedlines ${hud?.starActive ? 'is-star' : ''}`}
          aria-hidden="true"
        />
      )}

      {/* ==================== TITLE / MAIN MENU ==================== */}
      {phase === 'menu' && (
        <section className="dk-menu-overlay" aria-label="Main Menu">
          <div className="dk-menu-shell">
            {/* Iconic Cover Art Card (preserved exact cover art!) */}
            <div className="dk-cover-column">
              <div className="dk-cover-frame">
                <img
                  src="/dario-kart.png"
                  alt="Dario Kart 8 Deluxe cover art"
                  className="dk-cover-img"
                />
                <div className="dk-cover-sheen" aria-hidden="true" />
              </div>
            </div>

            {/* Setup & Launch Column */}
            <div className="dk-setup-column">
              <div className="dk-brand-header">
                <span className="dk-cup-pill">ANTHROPIC RAINBOW CUP · ASL-3 CERTIFIED</span>
                <h1 className="dk-title">
                  DARIO <span>KART</span> <em>8</em>
                </h1>
                <p className="dk-subtitle">
                  3-tier constitutional drifts · RLHF homing shells · ramp tricks · 8-racer 3D grand prix
                </p>
              </div>

              {/* Mode & Speed Class Selectors */}
              <div className="dk-controls-row">
                <div className="dk-seg-group" role="group" aria-label="Game Mode">
                  <button
                    type="button"
                    className={`dk-seg-btn ${selectedMode === 'grandprix' ? 'is-active' : ''}`}
                    onClick={() => handleSelectMode('grandprix')}
                  >
                    GRAND PRIX (3 RACES)
                  </button>
                  <button
                    type="button"
                    className={`dk-seg-btn ${selectedMode === 'single' ? 'is-active' : ''}`}
                    onClick={() => handleSelectMode('single')}
                  >
                    SINGLE RACE
                  </button>
                </div>

                <div className="dk-seg-group dk-cc-group" role="group" aria-label="Engine Class">
                  {(['50cc', '100cc', '150cc'] as SpeedClass[]).map((sc) => (
                    <button
                      key={sc}
                      type="button"
                      className={`dk-seg-btn ${selectedClass === sc ? 'is-active' : ''}`}
                      onClick={() => handleSelectClass(sc)}
                    >
                      {sc.toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>

              {/* 3 Interactive Track Cards (preview live 3D circuit on click/hover!) */}
              <div className="dk-track-grid" role="group" aria-label="Course Selection">
                {TRACK_LIST.map((track, i) => {
                  const active = selectedTrack === track.id;
                  const bestKey = `${track.id}_${selectedClass}`;
                  const best = bestTimes[bestKey];
                  return (
                    <button
                      key={track.id}
                      type="button"
                      className={`dk-track-card ${active ? 'is-selected' : ''}`}
                      style={{ '--track-accent': track.badgeColor } as React.CSSProperties}
                      onClick={() => handleSelectTrack(track.id)}
                    >
                      <div className="dk-track-top">
                        <span className="dk-track-num">0{i + 1}</span>
                        <span className="dk-track-diff">{track.difficulty}</span>
                      </div>
                      <strong className="dk-track-name">{track.name}</strong>
                      <span className="dk-track-desc">{track.subtitle}</span>
                      <span className="dk-track-best">
                        BEST ({selectedClass}): {best !== undefined ? formatTime(best) : '--:--.--'}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="dk-launch-row">
                <button type="button" className="dk-start-btn" onClick={handleStart}>
                  {selectedMode === 'grandprix' ? 'START GRAND PRIX' : 'START RACE'}
                </button>
                <button
                  type="button"
                  className="dk-icon-btn"
                  onClick={() => engineRef.current?.toggleMute()}
                  title="Toggle Audio (M)"
                >
                  {hud?.muted ? '🔇' : '🔊'}
                </button>
              </div>

              <div className="dk-key-legend">
                <span><b>WASD / ARROWS</b> Drive</span>
                <span><b>SPACE</b> Drift &amp; Ramp Trick</span>
                <span><b>E / ENTER</b> Use Item</span>
                <span><b>C</b> Look Back</span>
                <span><b>P / ESC</b> Pause</span>
              </div>

              <div className="dk-pit-ticker" role="status" aria-live="polite">
                <span className="dk-pit-dot" aria-hidden="true" />
                <span>{PIT_RADIO_QUOTES[quoteIdx]}</span>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ==================== LIVE RACE HUD ==================== */}
      {showHud && hud && (
        <div className="dk-hud" aria-live="polite">
          {/* Top-Left: Item Box Roulette */}
          <div className="dk-hud-tl">
            <button
              type="button"
              className={`dk-item-slot ${hud.rouletteActive ? 'is-rolling' : ''} ${hud.heldItem ? 'has-item' : ''}`}
              onClick={() => engineRef.current?.triggerItemUse()}
              title="Use Item (E / Enter)"
            >
              {hud.rouletteDisplayItem ? (
                <ItemSvg item={hud.rouletteDisplayItem} />
              ) : (
                <span className="dk-item-empty">?</span>
              )}
              {hud.heldItemCharges > 1 && (
                <span className="dk-item-charges">×{hud.heldItemCharges}</span>
              )}
              <span className="dk-item-key">E</span>
            </button>
            <div className="dk-item-caption">
              {hud.rouletteActive
                ? 'ROLLING...'
                : hud.heldItem
                  ? itemLabel(hud.heldItem)
                  : 'HIT ? BOXES'}
            </div>
          </div>

          {/* Top-Right: Lap, Timer, Coins, Quick Controls */}
          <div className="dk-hud-tr">
            <div className="dk-stat-pill">
              <div className="dk-stat-main">
                <span className="dk-lap-label">
                  LAP <b>{hud.lap}</b>/{hud.totalLaps}
                </span>
                <span className="dk-timer">{formatTime(hud.raceTime)}</span>
              </div>
              <div className="dk-stat-sub">
                <span className="dk-coins">◉ {hud.coins}/10</span>
                <span className="dk-course-chip">
                  {hud.trackName} · {hud.speedClass.toUpperCase()}
                </span>
              </div>
            </div>
            <div className="dk-hud-actions">
              <button
                type="button"
                className="dk-mini-btn"
                onClick={() => engineRef.current?.toggleMute()}
                aria-label="Toggle Mute"
              >
                {hud.muted ? '🔇' : '🔊'}
              </button>
              <button
                type="button"
                className="dk-mini-btn"
                onClick={() => engineRef.current?.togglePause()}
                aria-label="Pause Race"
              >
                ⏸
              </button>
            </div>
          </div>

          {/* Center Countdown, Rocket Start Meter & Callouts */}
          <div className="dk-hud-center">
            {hud.countdownLabel && (
              <div
                className={`dk-countdown ${hud.countdownLabel === 'GO!' ? 'is-go' : ''}`}
              >
                {hud.countdownLabel}
              </div>
            )}

            {phase === 'countdown' && (
              <div className="dk-rocket-box">
                <div className="dk-rocket-label">
                  HOLD GAS ON 2 → 1 FOR ROCKET START!
                </div>
                <div className="dk-rocket-track">
                  <div className="dk-rocket-sweet" />
                  <div
                    className="dk-rocket-fill"
                    style={{ width: `${Math.round(hud.rocketMeter * 100)}%` }}
                  />
                </div>
              </div>
            )}

            {hud.callout && (
              <div
                key={hud.callout.id}
                className="dk-callout"
                style={{ color: hud.callout.color }}
              >
                {hud.callout.text}
              </div>
            )}

            {hud.wrongWay && (
              <div className="dk-warning-banner">⚠ WRONG WAY! TURN AROUND</div>
            )}

            {hud.incomingWarning && (
              <div className="dk-shell-warning">
                ⚠ INCOMING {hud.incomingWarning === 'blue_shell' ? 'BLUE SPINY SHELL!' : 'RED SHELL!'}
              </div>
            )}
          </div>

          {/* Bottom-Left: Position Badge + Speedometer & Drift Tier */}
          <div className="dk-hud-bl">
            <div className={`dk-rank-badge is-${rankTone}`}>
              <span className="dk-rank-num">{rankParts.num}</span>
              <span className="dk-rank-suffix">{rankParts.suffix}</span>
              <span className="dk-rank-of">/{hud.totalRacers}</span>
            </div>

            <div className="dk-speed-panel">
              <div className="dk-speed-readout">
                <strong>{hud.speedKmh}</strong>
                <span>KM/H</span>
              </div>
              <div className="dk-speed-bar">
                <div
                  className={`dk-speed-fill ${hud.boosting ? 'is-boost' : ''}`}
                  style={{
                    width: `${Math.min(100, Math.round((hud.speedKmh / (hud.maxSpeedKmh * 1.35)) * 100))}%`,
                  }}
                />
              </div>
              <div className="dk-drift-row">
                <span className={`dk-drift-tag tier-${hud.driftTier}`}>
                  {hud.driftTier === 3
                    ? 'ULTRA TURBO'
                    : hud.driftTier === 2
                      ? 'SUPER TURBO'
                      : hud.driftTier === 1
                        ? 'MINI-TURBO'
                        : 'DRIFT'}
                </span>
                <div className="dk-drift-bar">
                  <div
                    className={`dk-drift-fill tier-${hud.driftTier}`}
                    style={{ width: `${Math.round(hud.driftChargeNorm * 100)}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Bottom-Right: Live 2D Track Minimap */}
          <div className="dk-hud-br">
            <TrackMinimap trackData={trackData} racers={hud.racers} />
          </div>

          {/* Mobile / Coarse-Pointer Touch Controls */}
          <div className="dk-touch" aria-label="Touch controls">
            <div className="dk-touch-left">
              <button type="button" className="dk-touch-btn" {...bindTouch('left')}>
                ◀
              </button>
              <button type="button" className="dk-touch-btn" {...bindTouch('right')}>
                ▶
              </button>
            </div>
            <div className="dk-touch-right">
              <button type="button" className="dk-touch-btn is-item" {...bindTouch('item')}>
                ITEM
              </button>
              <button type="button" className="dk-touch-btn is-drift" {...bindTouch('drift')}>
                DRIFT
              </button>
              <button type="button" className="dk-touch-btn is-gas" {...bindTouch('gas')}>
                GO
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== PAUSE MODAL ==================== */}
      {phase === 'paused' && hud && (
        <section className="dk-modal-backdrop" aria-label="Paused">
          <div className="dk-modal-card">
            <span className="dk-cup-pill">RACE PAUSED</span>
            <h2 className="dk-modal-title">{hud.trackName}</h2>
            <div className="dk-modal-buttons">
              <button
                type="button"
                className="dk-start-btn"
                onClick={() => engineRef.current?.togglePause()}
              >
                RESUME RACE
              </button>
              <button
                type="button"
                className="dk-secondary-btn"
                onClick={() => engineRef.current?.restartCurrentRace()}
              >
                RESTART RACE
              </button>
              <button
                type="button"
                className="dk-secondary-btn"
                onClick={() => engineRef.current?.toggleMute()}
              >
                AUDIO: {hud.muted ? 'OFF' : 'ON'}
              </button>
              <button
                type="button"
                className="dk-secondary-btn"
                onClick={() => engineRef.current?.returnToMenu()}
              >
                MAIN MENU
              </button>
            </div>
          </div>
        </section>
      )}

      {/* ==================== RACE RESULTS OVERLAY ==================== */}
      {phase === 'finished' && hud && (
        <section className="dk-modal-backdrop" aria-label="Race Results">
          <div className="dk-results-card">
            <div className="dk-results-header">
              <div>
                <span className="dk-cup-pill">
                  {hud.mode === 'grandprix'
                    ? `GRAND PRIX · RACE ${hud.grandPrixRaceIndex + 1} / ${hud.grandPrixTotalRaces}`
                    : `${hud.trackName.toUpperCase()} · ${hud.speedClass.toUpperCase()}`}
                </span>
                <h2 className="dk-results-place">
                  {rankParts.num}
                  {rankParts.suffix} PLACE!
                </h2>
              </div>
              <div className="dk-results-stats">
                {hud.isNewRecord && <span className="dk-record-badge">★ NEW RECORD!</span>}
                <div>
                  <small>FINISH TIME</small>
                  <strong>{formatTime(hud.playerFinishTime)}</strong>
                </div>
                <div>
                  <small>BEST LAP</small>
                  <strong>{formatTime(hud.playerBestLap)}</strong>
                </div>
                <div>
                  <small>COINS</small>
                  <strong>◉ {hud.coins}</strong>
                </div>
              </div>
            </div>

            <div className="dk-standings-list">
              {hud.racers.map((r) => (
                <div
                  key={r.id}
                  className={`dk-standing-row ${r.isPlayer ? 'is-player' : ''}`}
                >
                  <span className="dk-st-rank">{r.rank}</span>
                  {r.isPlayer && darioAvatar ? (
                    <img src={darioAvatar} alt="Dario" className="dk-st-avatar" />
                  ) : (
                    <span
                      className="dk-st-dot"
                      style={{ background: r.primaryColor }}
                    />
                  )}
                  <span className="dk-st-name">
                    {r.name}
                    {r.isPlayer ? ' (YOU)' : ''}
                  </span>
                  <span className="dk-st-time">
                    {r.finished ? formatTime(r.finishTime) : 'RACING...'}
                  </span>
                  {hud.mode === 'grandprix' && (
                    <span className="dk-st-pts">{r.grandPrixPoints} PTS</span>
                  )}
                </div>
              ))}
            </div>

            <div className="dk-pit-ticker dk-pit-ticker-modal">
              <span className="dk-pit-dot" aria-hidden="true" />
              <span>{PIT_RADIO_QUOTES[quoteIdx]}</span>
            </div>

            <div className="dk-results-actions">
              {hud.mode === 'grandprix' ? (
                <button
                  type="button"
                  className="dk-start-btn"
                  onClick={() => engineRef.current?.nextGrandPrixRace()}
                >
                  {hud.grandPrixRaceIndex + 1 >= hud.grandPrixTotalRaces
                    ? 'VIEW TROPHY PODIUM'
                    : 'NEXT CIRCUIT →'}
                </button>
              ) : (
                <button
                  type="button"
                  className="dk-start-btn"
                  onClick={() => engineRef.current?.restartCurrentRace()}
                >
                  RACE AGAIN
                </button>
              )}
              <button
                type="button"
                className="dk-secondary-btn"
                onClick={() => engineRef.current?.returnToMenu()}
              >
                MAIN MENU
              </button>
            </div>
          </div>
        </section>
      )}

      {/* ==================== GRAND PRIX PODIUM ==================== */}
      {phase === 'podium' && hud && (
        <section className="dk-modal-backdrop" aria-label="Grand Prix Podium">
          <div className="dk-results-card">
            <div className="dk-podium-header">
              <span className="dk-cup-pill">RAINBOW CUP CHAMPIONSHIP COMPLETE</span>
              <h2 className="dk-results-place">
                {grandPrixStandings[0]?.isPlayer
                  ? '🏆 GRAND PRIX CHAMPION!'
                  : `${grandPrixStandings[0]?.name.toUpperCase()} WINS!`}
              </h2>
            </div>

            <div className="dk-podium-stage">
              {[1, 0, 2].map((idx) => {
                const r = grandPrixStandings[idx];
                if (!r) return null;
                const medal = idx === 0 ? '🥇' : idx === 1 ? '🥈' : '🥉';
                return (
                  <div
                    key={r.id}
                    className={`dk-podium-slot place-${idx + 1} ${r.isPlayer ? 'is-player' : ''}`}
                  >
                    <div className="dk-podium-medal">{medal}</div>
                    {r.isPlayer && darioAvatar ? (
                      <img src={darioAvatar} alt="Dario" className="dk-podium-avatar" />
                    ) : (
                      <div
                        className="dk-podium-circle"
                        style={{ background: r.primaryColor }}
                      >
                        {r.name.charAt(0)}
                      </div>
                    )}
                    <strong>{r.name}</strong>
                    <span>{r.grandPrixPoints} PTS</span>
                  </div>
                );
              })}
            </div>

            <div className="dk-pit-ticker dk-pit-ticker-modal">
              <span className="dk-pit-dot" aria-hidden="true" />
              <span>{PIT_RADIO_QUOTES[quoteIdx]}</span>
            </div>

            <div className="dk-results-actions">
              <button
                type="button"
                className="dk-start-btn"
                onClick={handleStart}
              >
                PLAY GRAND PRIX AGAIN
              </button>
              <button
                type="button"
                className="dk-secondary-btn"
                onClick={() => engineRef.current?.returnToMenu()}
              >
                MAIN MENU
              </button>
            </div>
          </div>
        </section>
      )}
    </main>
  );
}
