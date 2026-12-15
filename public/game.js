import { icon, gameScreen } from './ui.js'
import { Race, clock, laps, ordinal, driftGold, driftReady } from './race.js'
import { Renderer } from './renderer.js'
import { Audio } from './audio.js'

const main = document.querySelector('main')
if (!main.querySelector('#menu')) main.innerHTML = gameScreen(new URL('.', import.meta.url).href)
const get = (id) => document.getElementById(id)
const renderer = new Renderer(get('game'), get('map'))
const sound = new Audio()
const keys = new Set()
const touches = new Map()
const controls = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space']
const down = (key) => keys.has(key) || [...touches.values()].includes(key)
const fixed = 1 / 120
let race,
  state = 'menu',
  last,
  accumulator,
  animation
let loading = renderer.load().catch(() => false)
const startLabel = get('start').innerHTML

function show(id, visible) {
  get(id).hidden = !visible
}

function clearInput() {
  touches.clear()
  keys.clear()
  document.querySelectorAll('#touch button').forEach((button) => button.classList.remove('active'))
}

function stop() {
  cancelAnimationFrame(animation)
  clearInput()
  sound.engine(0)
}

function run() {
  state = 'racing'
  last = performance.now()
  accumulator = 0
  animation = requestAnimationFrame(loop)
}

function home() {
  stop()
  get('result').close()
  get('break').close()
  state = 'menu'
  for (const id of ['game', 'hud', 'pause']) show(id, false)
  show('menu', true)
  get('start').focus({ preventScroll: true })
}

async function start() {
  if (state === 'loading') return
  sound.unlock()
  state = 'loading'
  get('result').close()
  get('break').close()
  const button = get('start')
  button.textContent = 'Loading…'
  get('how').disabled = true
  loading ??= renderer.load().catch(() => false)
  const ready = await loading
  get('how').disabled = false
  if (ready === false) {
    button.textContent = 'Retry loading'
    loading = null
    clearInput()
    state = 'menu'
    return
  }
  button.innerHTML = startLabel
  document.activeElement.blur()
  show('menu', false)
  for (const id of ['game', 'hud', 'pause']) show(id, true)
  race = new Race((cue) => sound.play(cue))
  renderer.prepare(race.paddock)
  sound.play('tick')
  run()
}

function pause() {
  if (state === 'racing') {
    state = 'paused'
    stop()
    get('break').showModal()
  } else if (state === 'paused') {
    get('break').close()
    sound.unlock()
    run()
  }
}

function finish() {
  state = 'finished'
  stop()
  show('pause', false)
  show('hud', false)
  const time = race.elapsed
  let best = Infinity
  try {
    best = Number(localStorage.getItem('rainbowCup.best.v1')) || Infinity
    if (time < best) localStorage.setItem('rainbowCup.best.v1', String(time))
  } catch {
    /* Private browsing can disable storage. */
  }
  get('place').textContent = ordinal(race.place) + ' place!'
  get('note').textContent = race.paddock.note
  const rows = race.splits.map((s, i) => ['Lap ' + (i + 1), clock(s)])
  rows.push(
    ['Race time', clock(time)],
    [time < best ? 'New best!' : 'Personal best', clock(Math.min(best, time))],
    ['Coins', race.player.coins],
  )
  get('score').innerHTML = rows.map(([label, value]) => `<dt>${label}</dt><dd>${value}</dd>`).join('')
  get('result').showModal()
}

function hud() {
  const p = race.player
  get('lap').textContent = 'Lap ' + race.lap + ' / ' + laps
  get('rank').textContent = ordinal(race.place)
  get('coins').textContent = String(p.coins).padStart(2, '0')
  get('time').textContent = clock(race.elapsed)
  get('speed').textContent = Math.round(p.speed * 3.6)
  get('meter').style.transform = 'scaleX(' + Math.min(1, p.speed / 59) + ')'
  get('alert').textContent = race.countdown > 0 ? Math.ceil(race.countdown) : race.elapsed < 0.72 ? 'Go!' : ''
  get('callout').textContent =
    p.charge >= driftGold
      ? 'Ultra ready!'
      : p.charge >= driftReady
        ? 'Boost ready!'
        : race.noticeTime
          ? race.notice
          : ''
}

function loop(now) {
  if (state !== 'racing') return
  accumulator += Math.min(0.2, Math.max(0, (now - last) / 1000))
  last = now
  const input = {
    turn: Number(down('ArrowRight') || down('KeyD')) - Number(down('ArrowLeft') || down('KeyA')),
    gas: down('ArrowUp') || down('KeyW'),
    brake: down('ArrowDown') || down('KeyS'),
    drift: down('Space'),
  }
  while (accumulator >= fixed && !race.finished) {
    race.step(fixed, input)
    accumulator -= fixed
  }
  renderer.draw(race)
  hud()
  if (race.finished) return finish()
  sound.engine(race.player.speed)
  animation = requestAnimationFrame(loop)
}

get('start').onclick = start
get('how').onclick = () => get('help').showModal()
for (const btn of document.querySelectorAll('#help button')) btn.onclick = () => get('help').close()
for (const btn of document.querySelectorAll('.retry')) btn.onclick = start
for (const btn of document.querySelectorAll('.home')) btn.onclick = home
get('pause').onclick = get('resume').onclick = pause
get('break').oncancel = (e) => {
  e.preventDefault()
  pause()
}
get('result').oncancel = (e) => {
  e.preventDefault()
  home()
}
get('sound').onclick = (e) => {
  sound.toggle()
  e.currentTarget.innerHTML = icon(sound.enabled ? 'sound' : 'mute')
  e.currentTarget.setAttribute('aria-label', sound.enabled ? 'Mute sound' : 'Enable sound')
}
show('full', document.fullscreenEnabled)
get('full').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  } catch {
    show('full', false)
  }
}
document.onfullscreenchange = () => {
  get('full').innerHTML = icon(document.fullscreenElement ? 'exit' : 'fullscreen')
  get('full').setAttribute('aria-label', document.fullscreenElement ? 'Exit fullscreen' : 'Enter fullscreen')
}

addEventListener('keydown', (e) => {
  if (e.metaKey || e.altKey || e.ctrlKey) return
  if (
    state === 'menu' &&
    !get('help').open &&
    e.code === 'Enter' &&
    document.activeElement === document.body &&
    !e.repeat
  )
    start()
  if (
    (state === 'racing' && e.code === 'Escape') ||
    (['racing', 'paused'].includes(state) && e.code === 'KeyP')
  ) {
    e.preventDefault()
    if (!e.repeat) pause()
    return
  }
  if (!['loading', 'racing'].includes(state) || !controls.includes(e.code)) return
  e.preventDefault()
  keys.add(e.code)
})
addEventListener('keyup', (e) => keys.delete(e.code))
for (const button of document.querySelectorAll('#touch button')) {
  button.onpointerdown = (e) => {
    e.preventDefault()
    button.setPointerCapture(e.pointerId)
    touches.set(e.pointerId, button.dataset.key)
    button.classList.add('active')
  }
  button.onpointerup =
    button.onpointercancel =
    button.onlostpointercapture =
      (e) => {
        touches.delete(e.pointerId)
        if (!down(button.dataset.key)) button.classList.remove('active')
      }
  button.oncontextmenu = (e) => e.preventDefault()
}

function leave() {
  clearInput()
  if (state === 'racing') pause()
}
addEventListener('blur', leave)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) leave()
})
addEventListener('resize', () => {
  renderer.resize()
  if (race && state !== 'menu') renderer.draw(race)
})
