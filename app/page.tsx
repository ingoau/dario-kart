export default function Page() {
  return <main>
    <canvas id="game" aria-label="Dario Kart racing game" />

    <div id="hud" className="hidden">
      <div><b id="lap">LAP 1 / 3</b><span id="coins">◉ 0</span></div>
      <div><b id="rank">1ST</b><span id="speed">0 KM/H</span></div>
    </div>
    <div id="countdown" />

    <section id="menu" className="panel">
      <img src="/dario-kart.png" alt="Dario Kart 8 Deluxe" />
      <div>
        <p>RAINBOW CUP</p>
        <h1>DARIO<br /><span>KART</span></h1>
        <button id="start">START RACE</button>
        <small>WASD / ARROWS · SPACE TO DRIFT</small>
      </div>
    </section>

    <section id="result" className="panel hidden">
      <div>
        <p>RACE COMPLETE</p>
        <h2 id="place">1ST PLACE!</h2>
        <p id="score" />
        <button id="again">RACE AGAIN</button>
      </div>
    </section>

    <div id="touch" aria-label="Touch controls">
      <button data-key="ArrowLeft">◀</button>
      <button data-key="ArrowRight">▶</button>
      <button className="drift" data-key=" ">DRIFT</button>
      <button className="gas" data-key="ArrowUp">GO</button>
    </div>
    <script type="module" src="/game.js" />
  </main>
}
