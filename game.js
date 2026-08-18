import * as THREE from './node_modules/three/build/three.module.js'

const canvas = document.querySelector('#game')
const menu = document.querySelector('#menu')
const result = document.querySelector('#result')
const hud = document.querySelector('#hud')
const countdownEl = document.querySelector('#countdown')
const ui = Object.fromEntries(['lap', 'coins', 'rank', 'speed'].map(id => [id, document.querySelector(`#${id}`)]))
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
renderer.shadowMap.enabled = true
renderer.outputColorSpace = THREE.SRGBColorSpace

const scene = new THREE.Scene()
scene.background = new THREE.Color('#09001d')
scene.fog = new THREE.FogExp2('#18002c', .006)
const camera = new THREE.PerspectiveCamera(66, innerWidth / innerHeight, .1, 500)
scene.add(new THREE.HemisphereLight('#bcecff', '#3b073b', 2.2))
const sun = new THREE.DirectionalLight('#fff4de', 3)
sun.position.set(-30, 45, 20)
sun.castShadow = true
scene.add(sun)

const up = new THREE.Vector3(0, 1, 0)
const roadWidth = 7
const laps = 3
const keys = {}
const points = Array.from({ length: 16 }, (_, i) => {
  const a = i / 16 * Math.PI * 2
  const r = 67 + Math.sin(a * 3) * 14 + Math.cos(a * 5) * 5
  return new THREE.Vector3(Math.cos(a) * r, Math.sin(a * 2) * 4 + 8, Math.sin(a) * r)
})
const curve = new THREE.CatmullRomCurve3(points, true, 'catmullrom', .35)
const trackLength = curve.getLength()

function frame(progress, lane = 0) {
  const u = ((progress % 1) + 1) % 1
  const p = curve.getPointAt(u)
  const tangent = curve.getTangentAt(u).normalize()
  const side = new THREE.Vector3().crossVectors(up, tangent).normalize()
  const normal = new THREE.Vector3().crossVectors(tangent, side).normalize()
  p.addScaledVector(side, lane)
  return { p, tangent, side, normal }
}

function addTrack() {
  const segments = 520
  const positions = [], indices = [], colors = []
  for (let i = 0; i <= segments; i++) {
    const f = frame(i / segments)
    for (const side of [-1, 1]) {
      positions.push(...f.p.clone().addScaledVector(f.side, side * roadWidth).toArray())
      const shade = i % 18 < 9 ? .19 : .14
      colors.push(shade + .05, shade, shade + .1)
    }
    if (i < segments) indices.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2)
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  const road = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6, metalness: .15, side: THREE.DoubleSide }))
  road.receiveShadow = true
  scene.add(road)

  const rainbow = ['#ff315f', '#ff9c2a', '#ffe845', '#46ed7b', '#3fe5ff', '#8458ff', '#ef4eff']
  const railGeo = new THREE.BoxGeometry(2.1, .35, .45)
  for (let i = 0; i < 250; i++) {
    const f = frame(i / 250)
    for (const side of [-1, 1]) {
      const color = rainbow[i % rainbow.length]
      const rail = new THREE.Mesh(railGeo, new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: .35 }))
      rail.position.copy(f.p).addScaledVector(f.side, side * (roadWidth + .35)).addScaledVector(f.normal, .25)
      rail.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(f.side, f.normal, f.tangent))
      scene.add(rail)
    }
  }

  const start = frame(0)
  for (let x = -6; x <= 6; x += 2) for (let z = -.7; z <= .7; z += 1.4) {
    const tile = new THREE.Mesh(new THREE.BoxGeometry(1.9, .08, 1.3), new THREE.MeshStandardMaterial({ color: (x + z * 10) % 4 ? '#fff' : '#111' }))
    tile.position.copy(start.p).addScaledVector(start.side, x).addScaledVector(start.tangent, z).addScaledVector(start.normal, .1)
    tile.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(start.side, start.normal, start.tangent))
    scene.add(tile)
  }
}

function addWorld() {
  const starGeo = new THREE.BufferGeometry()
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: 4500 }, () => (Math.random() - .5) * 350), 3))
  scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: '#ffffff', size: .32, transparent: true, opacity: .8 })))
  const island = new THREE.Mesh(new THREE.CylinderGeometry(115, 140, 3, 64), new THREE.MeshStandardMaterial({ color: '#150b35', metalness: .25, roughness: .8 }))
  island.position.y = -2
  scene.add(island)
  for (let i = 0; i < 55; i++) {
    const a = i * 2.4, r = 25 + i % 5 * 7, height = 5 + i % 8 * 2
    const building = new THREE.Mesh(new THREE.BoxGeometry(3 + i % 3, height, 3 + i % 4), new THREE.MeshStandardMaterial({ color: i % 2 ? '#281154' : '#102f54', emissive: i % 2 ? '#4a1680' : '#086d8d', emissiveIntensity: .22 }))
    building.position.set(Math.cos(a) * r, height / 2, Math.sin(a) * r)
    scene.add(building)
  }
}

function box(w, h, d, color) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color, metalness: .2, roughness: .35 }))
  mesh.castShadow = true
  return mesh
}

const darioTexture = new THREE.TextureLoader().load('assets/dario-kart.png')
darioTexture.colorSpace = THREE.SRGBColorSpace
darioTexture.repeat.set(.3, .22)
darioTexture.offset.set(.245, .36)

function makeKart(color, isDario = false) {
  const kart = new THREE.Group()
  const body = box(2.2, .55, 3.1, color)
  body.position.y = .55
  kart.add(body)
  const nose = box(1.65, .45, 1.1, color)
  nose.position.set(0, .5, 1.75)
  kart.add(nose)
  const seat = box(1.25, .85, 1.2, '#171421')
  seat.position.set(0, 1.05, -.35)
  kart.add(seat)
  const head = new THREE.Mesh(new THREE.SphereGeometry(.47, 18, 12), new THREE.MeshStandardMaterial({ color: '#e6ad88' }))
  head.position.set(0, 1.75, -.25)
  head.castShadow = true
  if (!isDario) kart.add(head)
  if (isDario) {
    const face = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), new THREE.MeshBasicMaterial({ map: darioTexture, side: THREE.DoubleSide, depthTest: false }))
    face.position.set(0, 1.72, -1.1)
    face.rotation.y = Math.PI
    face.renderOrder = 10
    kart.add(face)
  }
  const cap = new THREE.Mesh(new THREE.SphereGeometry(.5, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color }))
  cap.position.set(0, 1.88, -.25)
  if (!isDario) kart.add(cap)
  const wheelGeo = new THREE.CylinderGeometry(.42, .42, .42, 16)
  const wheelMat = new THREE.MeshStandardMaterial({ color: '#111', roughness: .8 })
  for (const x of [-1.22, 1.22]) for (const z of [-.95, 1.05]) {
    const wheel = new THREE.Mesh(wheelGeo, wheelMat)
    wheel.rotation.z = Math.PI / 2
    wheel.position.set(x, .42, z)
    wheel.castShadow = true
    kart.add(wheel)
  }
  const badge = new THREE.Mesh(new THREE.CircleGeometry(.35, 20), new THREE.MeshBasicMaterial({ color: '#fff' }))
  badge.position.set(0, .82, 2.31)
  kart.add(badge)
  scene.add(kart)
  return kart
}

function placeKart(kart, progress, lane) {
  const f = frame(progress, lane)
  kart.position.copy(f.p).addScaledVector(f.normal, .18)
  kart.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(f.side, f.normal, f.tangent))
}

const playerKart = makeKart('#e92335', true)
const aiColors = ['#ffd92f', '#59ed72', '#54d9ff', '#f25be8', '#f67b2e']
const rivals = aiColors.map((color, i) => ({ mesh: makeKart(color), total: -.006 - i * .006, speed: 29 + i * 1.25, lane: (i - 2) * 1.45 }))
const coinGeo = new THREE.TorusGeometry(.48, .14, 10, 24)
const coinMat = new THREE.MeshStandardMaterial({ color: '#ffe338', emissive: '#ff991f', emissiveIntensity: .75, metalness: .7 })
const bananaMat = new THREE.MeshStandardMaterial({ color: '#ffe62e', emissive: '#b97a00', emissiveIntensity: .3 })
const items = Array.from({ length: 36 }, (_, i) => {
  const type = i % 6 ? 'coin' : 'banana'
  const mesh = new THREE.Group()
  if (type === 'coin') mesh.add(new THREE.Mesh(coinGeo, coinMat))
  else for (let j = -1; j <= 1; j++) {
    const peel = new THREE.Mesh(new THREE.ConeGeometry(.18, 1.25, 10), bananaMat)
    peel.position.x = j * .24
    peel.rotation.z = j * .3 + Math.PI
    mesh.add(peel)
  }
  scene.add(mesh)
  return { type, mesh, u: (i + 1) / 38, lane: Math.sin(i * 4.8) * 4.4, lap: -1 }
})

addTrack()
addWorld()
let state = 'menu', last = 0, countdown = 0, goFlash = 0, player

function reset() {
  player = { total: 0, lane: 0, speed: 0, drift: 0, boost: 0, coins: 0 }
  rivals.forEach((r, i) => { r.total = -.006 - i * .006; r.speed = 29 + i * 1.25 })
  items.forEach(item => { item.lap = -1; item.mesh.visible = true })
  countdown = 3
  goFlash = 0
  state = 'countdown'
  hud.classList.remove('hidden')
  countdownEl.textContent = '3'
}

function rank() { return 1 + rivals.filter(r => r.total > player.total).length }
function ordinal(n) { return n + ({ 1: 'ST', 2: 'ND', 3: 'RD' }[n] || 'TH') }
function cyclicDistance(a, b) { return Math.abs((((a - b + .5) % 1) + 1) % 1 - .5) }

function update(dt) {
  if (state === 'countdown') {
    countdown -= dt
    countdownEl.textContent = Math.max(1, Math.ceil(countdown))
    if (countdown <= 0) {
      state = 'race'
      goFlash = .7
      countdownEl.textContent = 'GO!'
    }
  } else if (state === 'race') {
    const gas = keys.ArrowUp || keys.w
    const brake = keys.ArrowDown || keys.s
    const steer = (keys.ArrowRight || keys.d ? 1 : 0) - (keys.ArrowLeft || keys.a ? 1 : 0)
    player.speed += (gas ? 25 : -9) * dt
    if (brake) player.speed -= 31 * dt
    if (player.boost > 0) { player.boost -= dt; player.speed += 29 * dt }
    player.speed = THREE.MathUtils.clamp(player.speed, 0, player.boost > 0 ? 57 : 43)
    const drifting = keys[' '] && steer && player.speed > 14
    player.lane += steer * dt * (drifting ? 8.5 : 6) * (.35 + player.speed / 43)
    if (drifting) player.drift = Math.min(1.5, player.drift + dt)
    else if (player.drift) {
      if (player.drift > .42) player.boost = .65 + player.drift * .45
      player.drift = 0
    }
    if (Math.abs(player.lane) > roadWidth - 1) player.speed = Math.max(0, player.speed - 24 * dt)
    player.lane = THREE.MathUtils.clamp(player.lane, -roadWidth - 3, roadWidth + 3)
    player.total += player.speed * dt / trackLength

    rivals.forEach((r, i) => {
      r.total += (r.speed + Math.sin(performance.now() / 800 + i) * 1.8) * dt / trackLength
      r.lane = Math.sin(r.total * 38 + i * 1.7) * 4.7
      if (cyclicDistance(r.total, player.total) < .006 && Math.abs(r.lane - player.lane) < 1.4) {
        player.speed *= .72
        player.lane += player.lane > r.lane ? .8 : -.8
      }
    })

    const lap = Math.floor(player.total)
    items.forEach(item => {
      if (item.lap === lap || cyclicDistance(player.total, item.u) > .007 || Math.abs(item.lane - player.lane) > 1.25) return
      item.lap = lap
      item.mesh.visible = false
      if (item.type === 'coin') { player.coins++; player.boost = Math.max(player.boost, .3) }
      else player.speed *= .35
    })
    if (player.total >= laps) finish()
  }
  if (goFlash > 0) {
    goFlash -= dt
    if (goFlash <= 0) countdownEl.textContent = ''
  }

  placeKart(playerKart, player.total, player.lane)
  rivals.forEach(r => placeKart(r.mesh, r.total, r.lane))
  const currentLap = Math.floor(player.total)
  items.forEach(item => {
    if (item.lap < currentLap) item.mesh.visible = true
    const f = frame(item.u, item.lane)
    item.mesh.position.copy(f.p).addScaledVector(f.normal, item.type === 'coin' ? 1.3 : .75)
    item.mesh.rotation.y += dt * (item.type === 'coin' ? 3 : .4)
    if (item.type === 'coin') item.mesh.children[0].rotation.z = Math.PI / 2
  })

  const target = frame(player.total, player.lane)
  const camPos = target.p.clone().addScaledVector(target.tangent, -9).addScaledVector(target.normal, 5.4).addScaledVector(target.side, -player.lane * .12)
  camera.position.lerp(camPos, 1 - Math.pow(.001, dt))
  camera.lookAt(target.p.clone().addScaledVector(target.tangent, 11).addScaledVector(target.normal, 1.2))
  ui.lap.textContent = `LAP ${Math.min(laps, currentLap + 1)} / ${laps}`
  ui.coins.textContent = `◉ ${player.coins}`
  ui.rank.textContent = ordinal(rank())
  ui.speed.textContent = `${Math.round(player.speed * 5.4)} KM/H`
}

function finish() {
  state = 'finished'
  hud.classList.add('hidden')
  const place = rank()
  document.querySelector('#place').textContent = `${ordinal(place)} PLACE!`
  document.querySelector('#score').textContent = `${player.coins} COINS COLLECTED`
  result.classList.remove('hidden')
}

function start() {
  menu.classList.add('hidden')
  result.classList.add('hidden')
  reset()
}

document.querySelector('#start').onclick = start
document.querySelector('#again').onclick = start
addEventListener('keydown', e => {
  keys[e.key] = true
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault()
})
addEventListener('keyup', e => keys[e.key] = false)
document.querySelectorAll('#touch button').forEach(button => {
  const set = value => keys[button.dataset.key] = value
  button.onpointerdown = e => { e.preventDefault(); set(true) }
  button.onpointerup = button.onpointercancel = () => set(false)
})
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight
  camera.updateProjectionMatrix()
  renderer.setSize(innerWidth, innerHeight, false)
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
})

function loop(now) {
  const dt = Math.min(.04, (now - last) / 1000 || 0)
  last = now
  if (state !== 'menu' && state !== 'finished') update(dt)
  else {
    placeKart(playerKart, player?.total || 0, player?.lane || 0)
    const f = frame((player?.total || 0) + .01)
    camera.position.lerp(f.p.clone().addScaledVector(f.normal, 10).addScaledVector(f.side, 13), .02)
    camera.lookAt(playerKart.position)
  }
  renderer.render(scene, camera)
  requestAnimationFrame(loop)
}

renderer.setSize(innerWidth, innerHeight, false)
reset()
state = 'menu'
hud.classList.add('hidden')
countdownEl.textContent = ''
requestAnimationFrame(loop)
