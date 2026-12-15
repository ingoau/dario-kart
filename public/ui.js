const icons = {
  sound: '<path d="M3 9h4l5-5v16l-5-5H3z" fill="currentColor"/><path d="M16 8q4 4 0 8m3-11q7 7 0 14"/>',
  mute: '<path d="M3 9h4l5-5v16l-5-5H3z" fill="currentColor"/><path d="m16 9 6 6m0-6-6 6"/>',
  fullscreen: '<path d="M9 4H4v5m11-5h5v5M9 20H4v-5m11 5h5v-5"/>',
  exit: '<path d="M4 9h5V4m11 5h-5V4M4 15h5v5m11-5h-5v5"/>',
  pause: '<path d="M8 5v14m8-14v14" stroke-width="5"/>',
  trophy:
    '<path d="M6 3h12v4q0 8-6 8T6 7Z" fill="currentColor"/><path d="M6 5H2q0 6 5 6m11-6h4q0 6-5 6m-5 4v5m-4 1h8"/>',
  gamepad:
    '<path d="M8 6h8q4 0 5 6l1 5q0 4-4 1l-3-3H9l-3 3q-4 3-4-1l1-5q1-6 5-6Z"/><path d="M6 11h4m-2-2v4m7-1h.1M18 10h.1"/>',
  flag: '<path d="M3 22V3c6-4 12 4 18 0v12c-6 4-12-4-18 0"/><path stroke="none" fill="currentColor" d="M3 3q2-1 4.5-.8v4L12 7v4l-4.5-.8v4L3 15v-4l4.5-.8v-4L3 7Zm9 0 4.5.8v4l4.5-1v4l-4.5 1v4l-4.5-1v-4l4.5.8v-4L12 7Z"/>',
  arrows:
    '<path stroke-width="3.5" stroke-linejoin="miter" stroke-linecap="square" d="m4 5 6 7-6 7m10-14 6 7-6 7"/>',
  close: '<path d="m5 5 14 14M5 19 19 5"/>',
  left: '<path d="m15 5-7 7 7 7" stroke-width="4"/>',
  right: '<path d="m9 5 7 7-7 7" stroke-width="4"/>',
}

export function icon(name) {
  return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">${icons[name]}</svg>`
}

export function gameScreen(base) {
  return `
    <canvas id="game" aria-label="Rainbow Cup race" hidden></canvas>
    <div id="menu">
      <div class="cover"><img src="${base}dario-kart.png" alt="Dario Kart 8 Deluxe cover" fetchpriority="high"></div>
      <div class="title">
        <div class="cup">${icon('trophy')} Rainbow Cup</div>
        <h1><img src="${base}logo.svg" alt="Dario Kart"></h1>
        <button id="start" class="primary">${icon('flag')} Start Race ${icon('arrows')}</button>
        <button id="how" class="secondary">${icon('gamepad')} How to play</button>
      </div>
    </div>
    <div id="hud" hidden>
      <div class="stats">
        <b id="lap"></b><b class="coins"><i></i><span id="coins"></span></b>
        <time id="time"></time>
      </div>
      <div class="standing"><strong id="rank"></strong> / 6</div>
      <canvas id="map" width="320" height="280" aria-label="Circuit map"></canvas>
      <div id="speedometer"><b id="speed"></b> km/h<div><i id="meter"></i></div></div>
      <div id="alert" role="status"></div>
      <div id="callout"></div>
      <div id="touch" aria-label="Touch controls">
        <button data-key="ArrowLeft" aria-label="Steer left">${icon('left')}</button>
        <button data-key="ArrowRight" aria-label="Steer right">${icon('right')}</button>
        <button data-key="Space">Drift</button>
        <button data-key="ArrowDown">Brake</button>
        <button data-key="ArrowUp">Go</button>
      </div>
    </div>
    <nav aria-label="Game controls">
      <button id="sound" aria-label="Mute sound">${icon('sound')}</button>
      <button id="full" aria-label="Enter fullscreen">${icon('fullscreen')}</button>
      <button id="pause" aria-label="Pause race" hidden>${icon('pause')}</button>
    </nav>
    <dialog id="help" aria-labelledby="instructions">
      <button class="close" aria-label="Close instructions">${icon('close')}</button>
      <h2 id="instructions">How to play</h2>
      <p>Beat five rivals across three laps of Rainbow Cup.</p>
      <dl>
        <dt>Accelerate / brake</dt><dd>W / S &nbsp; or &nbsp; ↑ / ↓</dd>
        <dt>Steer</dt><dd>A / D &nbsp; or &nbsp; ← / →</dd>
        <dt>Drift</dt><dd>Space + steer</dd>
        <dt>Pause</dt><dd>Esc &nbsp; or &nbsp; P</dd>
      </dl>
      <p class="mobile-help">Hold GO and steer with the arrows. Use BRAKE to slow down.</p>
      <p>Steer while holding Drift or Space. Release when the sparks turn blue or gold for a turbo boost.</p>
      <p>Collect coins for speed, hit the chevron pads for a boost and dodge banana peels.</p>
      <button class="primary close-help">Got it ${icon('arrows')}</button>
    </dialog>
    <dialog id="break" aria-labelledby="break-title">
      <h2 id="break-title">Paused</h2>
      <button id="resume" class="primary">Resume ${icon('arrows')}</button>
      <button class="secondary retry">Restart race</button>
      <button class="text home">Main menu</button>
    </dialog>
    <dialog id="result" aria-labelledby="place">
      <div class="cup">${icon('trophy')} Race complete</div>
      <h2 id="place"></h2>
      <dl id="score"></dl>
      <p id="note"></p>
      <button class="primary retry" id="again">Race again ${icon('arrows')}</button>
      <button class="text home">Main menu</button>
    </dialog>`
}
