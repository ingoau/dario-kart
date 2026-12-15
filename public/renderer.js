import { clamp, frame, halfWidth, items, points, step, wrap } from './circuit.js'
import { driftGold, driftReady, gap } from './race.js'

const lanes = ['#ee367f', '#ff774c', '#ffc334', '#49db91', '#1dcbea', '#4574ff', '#a84cff', '#ed4cc7']
const hues = [0, 50, 112, 181, 272, 312]
const markers = ['#ff3f57', '#ffdb2d', '#72ff53', '#00efff', '#ae76ff', '#ff63f1']
const startText = 'RAINBOW CUP'
const tau = 2 * Math.PI
const roadSteps = 56

function bitmap(width, height, draw) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  draw(canvas.getContext('2d'))
  return canvas
}

async function picture(name) {
  const image = new Image()
  image.src = new URL(name, import.meta.url).href
  await image.decode()
  return image
}

function polygon(ctx, color, ...corners) {
  ctx.fillStyle = color
  ctx.beginPath()
  for (const { x, y } of corners) ctx.lineTo(x, y)
  ctx.closePath()
  ctx.fill()
}

function glow(ctx, x, y, r, color) {
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, r)
  gradient.addColorStop(0, color)
  gradient.addColorStop(1, 'transparent')
  ctx.fillStyle = gradient
  ctx.fillRect(x - r, y - r, r * 2, r * 2)
}

function oval(ctx, x, y, w, h, fill) {
  ctx.beginPath()
  ctx.ellipse(x, y, w, h, 0, 0, tau)
  ctx.fillStyle = fill
  ctx.fill()
}

function coin(ctx) {
  glow(ctx, 80, 80, 80, '#fff764e6')
  const gold = ctx.createLinearGradient(30, 30, 102, 124)
  for (const [at, color] of [
    [0, '#fff'],
    [0.35, '#fff457'],
    [0.56, '#ffda00'],
    [1, '#ff8c00'],
  ])
    gold.addColorStop(at, color)
  oval(ctx, 80, 84, 53, 57, '#ad4b05')
  oval(ctx, 80, 80, 53, 56, gold)
  ctx.strokeStyle = '#fff5b3'
  ctx.lineWidth = 4
  ctx.stroke()
  oval(ctx, 80, 80, 39, 43, '#cb6102')
  oval(ctx, 81, 84, 36, 40, gold)
  ctx.fillStyle = '#b25600'
  ctx.fillRect(71, 54, 17, 54)
  ctx.fillStyle = '#fff591'
  ctx.fillRect(75, 53, 15, 50)
}

function banana(ctx) {
  ctx.fillStyle = '#fff130'
  ctx.strokeStyle = '#6c3016'
  ctx.lineWidth = 6
  ctx.lineJoin = 'round'
  const peel = new Path2D(
    'M51 21L46 7L62 4L65 25Q78 43 85 75Q105 93 116 71Q108 111 69 96Q58 123 34 110L45 92Q12 105 4 72Q19 90 32 73Z',
  )
  ctx.stroke(peel)
  ctx.fill(peel)
  for (const x of [49, 70]) oval(ctx, x, 57, 5, 10, '#31142f')
  ctx.fillStyle = '#ffc200'
  ctx.fill(new Path2D('M65 27Q95 92 110 89Q76 105 65 27'))
}

function gateway(ctx) {
  ctx.fillStyle = '#101143'
  ctx.fillRect(0, 0, 900, 120)
  for (let j = 0; j < 4; j++)
    for (let i = 0; i < 30; i++) {
      ctx.fillStyle = (i + j) % 2 ? '#fafaff' : '#12132f'
      ctx.fillRect(i * 30, j * 30, 30, 30)
    }
  ctx.fillStyle = '#111045'
  ctx.fillRect(148, 0, 604, 120)
  ctx.fillStyle = '#a9feff'
  ctx.fillRect(0, 0, 900, 7)
  ctx.fillRect(0, 113, 900, 7)
  ctx.fillStyle = '#fff'
  ctx.font = 'italic 72px Russo, sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText(startText, 450, 86)
}

function drawDario(ctx, cover) {
  // Trace the original photo in the 794 × 1330 cover's pixel coordinates.
  const head = new Path2D(
    'M198 760 Q170 746 163 714 L155 702 Q140 677 155 656 ' +
      'Q149 633 172 620 L190 614 Q194 594 217 589 ' +
      'Q232 567 253 575 Q270 560 281 579 Q303 566 316 580 ' +
      'Q333 580 337 605 Q353 615 355 628 Q376 644 372 673 ' +
      'Q380 690 377 706 Q388 710 384 730 Q393 745 394 773 ' +
      'Q397 818 370 841 Q330 879 281 847 Q240 822 218 786 Q202 783 198 760 Z',
  )
  ctx.clearRect(110, 0, 280, 200)
  ctx.translate(244, 77)
  ctx.rotate(0.18)
  ctx.scale(1.08, 1.08)
  ctx.translate(-274, -715)
  ctx.lineJoin = 'round'
  ctx.strokeStyle = '#191444'
  ctx.lineWidth = 18
  ctx.stroke(head)
  ctx.strokeStyle = '#fff'
  ctx.lineWidth = 11
  ctx.stroke(head)
  ctx.clip(head)
  ctx.drawImage(cover, 0, 0)
}

function kartTexture(image, index, cover) {
  const headroom = index === 0 ? 96 : 0
  return bitmap(500, 490 + headroom, (ctx) => {
    ctx.translate(0, headroom)
    if (index) ctx.filter = 'hue-rotate(' + hues[index] + 'deg)'
    ctx.drawImage(image, 0, 0, 500, 490)
    if (index === 0) {
      drawDario(ctx, cover)
    } else {
      ctx.filter = 'none'
      oval(ctx, 250, 107, 60, 60, '#141242')
      ctx.fillStyle = markers[index]
      ctx.font = 'italic 90px Russo, sans-serif'
      ctx.textAlign = 'center'
      ctx.fillText(index, 247, 139)
    }
  })
}

function billboard(ctx, [title, subtitle], i) {
  const accent = ['#ffac79', '#66faff', '#ff88ec'][i % 3]
  ctx.fillStyle = accent
  ctx.fillRect(0, 0, 720, 202)
  ctx.fillStyle = '#0e0c34'
  ctx.fillRect(7, 7, 706, 188)
  ctx.textAlign = 'center'
  ctx.fillStyle = '#fff'
  ctx.font = 'italic 80px Russo, sans-serif'
  ctx.fillText(title, 355, 99, 664)
  ctx.fillStyle = accent
  ctx.font = '40px Russo, sans-serif'
  ctx.fillText(subtitle, 360, 162, 658)
}

export class Renderer {
  constructor(canvas, map) {
    this.canvas = canvas
    this.ctx = canvas.getContext('2d', { alpha: false })
    this.map = map.getContext('2d')
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    this.resize()
  }

  async load() {
    const [sky, driver, cover] = await Promise.all([
      picture('orbit.png'),
      picture('kart.png'),
      picture('dario-kart.png'),
      document.fonts.load('24px Russo'),
    ])
    this.sky = sky
    this.karts = hues.map((_, i) => kartTexture(driver, i, cover))
    this.coin = bitmap(160, 160, coin)
    this.banana = bitmap(120, 120, banana)
    this.gate = bitmap(900, 120, gateway)
  }

  resize() {
    const dpr = Math.min(devicePixelRatio, 1.75, 1920 / innerWidth)
    this.width = this.canvas.width = Math.round(innerWidth * dpr)
    this.height = this.canvas.height = Math.round(innerHeight * dpr)
    const w = this.width,
      h = this.height
    this.stars = bitmap(w, h, (ctx) => {
      for (let i = 0; i < 540; i++) {
        const radius = (1 + (i % 17 === 0 ? 1 : 0)) * dpr
        ctx.fillStyle = i % 5 ? '#abbaff96' : '#b294ff'
        ctx.fillRect(Math.random() * w, Math.random() * h, radius, radius)
      }
    })
  }

  prepare({ signs, drivers }) {
    this.boards = new Map()
    signs.forEach((text, i) => {
      const at = Math.round((points.length * (i + 0.36)) / signs.length)
      this.boards.set(
        at,
        bitmap(720, 202, (ctx) => billboard(ctx, text, i)),
      )
    })
    this.drivers = drivers
  }

  camera(p) {
    const pos = frame(p.distance),
      ahead = frame(p.distance + 4)
    const zoom = p.boost && !this.reduced ? 0.94 : 1
    const focal = Math.min(0.93 * this.height, this.width * 1.48) * zoom
    const back = Math.min(10.2, focal / (this.height * 0.071))
    const side = p.lane * 0.84
    this.eye = {
      x: pos.x + pos.dz * side - ahead.dx * back,
      z: pos.z - pos.dx * side - ahead.dz * back,
      y: pos.y + pos.bank * side - pos.slope * back + ((0.49 * this.height * back) / focal) * zoom,
      dx: ahead.dx,
      dz: ahead.dz,
      focal,
      horizon: this.height * 0.33 + pos.slope * focal,
    }
  }

  project(p, lane = 0, up = 0) {
    const e = this.eye
    const x = p.x + p.dz * lane - e.x,
      z = p.z - p.dx * lane - e.z
    const depth = x * e.dx + z * e.dz
    const scale = e.focal / Math.max(1, depth)
    return {
      x: this.width * 0.5 + (x * e.dz - z * e.dx) * scale,
      y: e.horizon - (p.y + up + p.bank * lane - e.y) * scale,
      depth,
      scale,
    }
  }

  background() {
    const ctx = this.ctx,
      w = this.width,
      h = this.height
    const horizon = this.eye.horizon
    const skyW = Math.max(w * 1.12, h * 1.5),
      skyH = Math.max(h * 0.74, skyW * 0.36)
    const offset = (skyW - w) * (0.5 + 0.48 * this.eye.dx)
    const bottom = horizon + 0.21 * h
    ctx.drawImage(this.sky, -offset, bottom - skyH, skyW, skyH)
    const haze = ctx.createLinearGradient(0, bottom - 0.19 * h, 0, bottom + 0.25 * h)
    haze.addColorStop(0, '#4c28e000')
    haze.addColorStop(0.43, '#391490')
    haze.addColorStop(1, '#07042b')
    ctx.fillStyle = haze
    ctx.fillRect(0, bottom - 0.19 * h, w, h)
    const shift = w * 0.25 * this.eye.dx
    ctx.drawImage(this.stars, shift, bottom - 0.03 * h)
    ctx.drawImage(this.stars, shift + (shift < 0 ? w : -w), bottom - 0.03 * h)
  }

  // Paint cross sections back to front. Each edge is independently projected
  // so the surface can bank, crest and turn away from the camera.
  road(index, a, b) {
    const ctx = this.ctx
    const near = this.project(a),
      far = this.project(b)
    if (near.depth <= 0 || far.depth <= 0) return
    const stripe = (l, r, color, lift = 0) =>
      polygon(
        ctx,
        color,
        this.project(a, l, lift),
        this.project(b, l, lift),
        this.project(b, r, lift),
        this.project(a, r, lift),
      )
    stripe(-8.3, 8.3, '#2a1a67')
    for (let j = 0; j < lanes.length; j++) {
      const x = -halfWidth + 2 * j
      stripe(x + 0.025, x + 1.975, lanes[j])
    }
    if (near.depth < 68) {
      // A glint along the leading edge of each glass tile.
      const edge = this.project(a, 8)
      const tilt = Math.atan2(edge.y - near.y, edge.x - near.x)
      const nx = Math.sin(tilt),
        ny = -Math.cos(tilt)
      const span = (far.x - near.x) * nx + (far.y - near.y) * ny
      const sheen = ctx.createLinearGradient(near.x, near.y, near.x + nx * span, near.y + ny * span)
      sheen.addColorStop(0, '#11064f59')
      sheen.addColorStop(0.18, '#34086a29')
      sheen.addColorStop(0.92, index % 2 ? '#ffeaff10' : '#fff4ff36')
      sheen.addColorStop(1, '#dbf2ff99')
      stripe(-8, 8, sheen)
    } else stripe(-8, 8, index % 2 ? '#330b8145' : '#10085230')
    if (near.depth < 80) {
      polygon(
        ctx,
        '#ffffff49',
        this.project(a, -8),
        this.project(a, 8),
        this.project(a, 8, 0.055),
        this.project(a, -8, 0.055),
      )
      for (const x of [-4, 4]) stripe(x - 0.045, x + 0.045, '#fff9')
    }
    if (index === 0) {
      const middle = frame(step / 2)
      for (let j = 0; j < 12; j++) {
        const x = (j * 4) / 3 - 8,
          end = x + 4 / 3
        for (const [from, to, parity] of [
          [a, middle, 0],
          [middle, b, 1],
        ]) {
          polygon(
            ctx,
            j % 2 === parity ? '#fff' : '#141335',
            this.project(from, x),
            this.project(from, end),
            this.project(to, end),
            this.project(to, x),
          )
        }
      }
    }
    for (const side of [-1, 1]) {
      const rail = (h1, h2, color) =>
        polygon(
          ctx,
          color,
          this.project(a, side * 8.12, h1),
          this.project(b, side * 8.12, h1),
          this.project(b, side * 8.12, h2),
          this.project(a, side * 8.12, h2),
        )
      stripe(side * 7.78, side * 8.1, '#fff')
      rail(0, 0.64, index % 2 ? '#492aab' : '#231d72')
      rail(0.27, 0.43, side > 0 ? '#ff77fc' : '#45faff')
      rail(0.57, 0.68, '#fff')
      if (index % 3 === 0) {
        const post = this.project(a, side * 8.12, 0.98)
        const s = post.scale
        ctx.fillStyle = '#f8faff'
        ctx.fillRect(post.x - s * 0.09, post.y, s * 0.18, s * 0.9)
        glow(ctx, post.x, post.y, s * 0.75, side > 0 ? '#ff87ff' : '#6cffff')
      }
      if (index % 4 === 0 && a.turn * side < -0.24) this.sign(a, side)
    }
    if (index === 0) this.arch(a)
    if (this.boards.has(index)) {
      const side = a.turn > 0 ? -1 : 1
      const p = this.project(a, side * 15.6, 4.5)
      const s = p.scale
      if (p.depth > 3) {
        ctx.fillStyle = '#171341'
        ctx.fillRect(p.x - 0.24 * s, p.y, 0.48 * s, 7 * s)
        ctx.drawImage(this.boards.get(index), p.x - 6 * s, p.y - 1.7 * s, 12 * s, 3.4 * s)
      }
    }
  }

  sign(a, side) {
    const ctx = this.ctx,
      p = this.project(a, side * 8.55, 1.8)
    ctx.save()
    ctx.translate(p.x, p.y)
    ctx.scale(-side * p.scale, p.scale)
    ctx.fillStyle = '#141445'
    ctx.fillRect(-1.6, -0.75, 3.2, 1.5)
    ctx.strokeStyle = '#ffed42'
    ctx.lineWidth = 0.3
    for (const x of [-1.3, -0.4, 0.5]) {
      ctx.beginPath()
      ctx.moveTo(x, -0.5)
      ctx.lineTo(x + 0.65, 0)
      ctx.lineTo(x, 0.5)
      ctx.stroke()
    }
    ctx.restore()
  }

  arch(a) {
    const ctx = this.ctx,
      p = this.project(a, 0, 8.45)
    const s = p.scale
    for (const x of [-8, 8]) {
      ctx.fillStyle = '#24205e'
      ctx.fillRect(p.x + (x - 0.28) * s, p.y, s * 0.56, s * 8.45)
      ctx.fillStyle = '#70faff'
      ctx.fillRect(p.x + (x - 0.09) * s, p.y, s * 0.18, s * 8.45)
    }
    ctx.drawImage(this.gate, p.x - 8.5 * s, p.y, 17 * s, 1.86 * s)
  }

  pickup(item, t) {
    const ctx = this.ctx,
      a = frame(item.at)
    const coin = item.type === 'coin'
    const p = this.project(a, item.lane, coin ? 1.23 + Math.sin(t * 4 + item.at) * 0.12 : 0.7)
    if (p.depth < 1) return
    const s = p.scale
    if (item.type === 'pad') {
      const point = (x, z) => this.project(frame(item.at + z), item.lane + x, 0.03)
      polygon(ctx, '#163378', point(-2, -2), point(2, -2), point(2, 2), point(-2, 2))
      for (const z of [-1.75, -0.5, 0.75])
        polygon(
          ctx,
          '#77ffff',
          point(-1.9, z),
          point(0, z + 0.75),
          point(1.9, z),
          point(1.9, z + 0.6),
          point(0, z + 1.35),
          point(-1.9, z + 0.6),
        )
    } else {
      oval(ctx, p.x, this.project(a, item.lane).y, 0.68 * s, 0.18 * s, '#19105275')
      const w = coin ? s * (0.72 + 1.45 * Math.abs(Math.sin(t * 3 + item.at))) : s * 1.65
      const h = s * (coin ? 2.22 : 1.6)
      ctx.drawImage(coin ? this.coin : this.banana, p.x - w / 2, p.y - h / 2, w, h)
    }
  }

  kart(r, index, time, distance = 0) {
    const ctx = this.ctx,
      a = frame(r.distance),
      p = this.project(a, r.lane)
    if (p.depth < 1) return
    const player = index === 0
    const w = p.scale * (player ? 2.64 : 2.52)
    const h = w * 0.88 * (this.karts[index].height / 490)
    ctx.save()
    if (!player) ctx.globalAlpha = clamp(1 + distance / 4, 0, 1)
    ctx.translate(p.x, p.y)
    ctx.rotate(-Math.atan(a.bank))
    oval(ctx, 0, -h * 0.04, w * 0.57, h * 0.12, '#17052aa8')
    oval(ctx, 0, -h * 0.045, w * 0.5, h * 0.06, '#221240')
    if (player) {
      const lean = r.lateral * 0.009
      if (r.skid && !this.reduced) ctx.scale(Math.cos((r.skid / 0.68) * tau), 1)
      ctx.transform(1, lean * 0.45, -lean * (r.charge ? 2.5 : 1), 1, 0, 0)
      if (r.impact > 0.36 && !this.reduced) ctx.translate(0, -w * 0.05)
    }
    ctx.drawImage(this.karts[index], -w / 2, -h, w, h)
    if (!player && p.depth > 13 && p.depth < 42 && (time >= 0 || index !== 5)) {
      ctx.fillStyle = '#0e0d39cd'
      ctx.fillRect(-w * 0.56, -h * 1.38, w * 1.12, w * 0.28)
      ctx.fillStyle = '#fff'
      ctx.font = w * 0.2 + 'px Russo, sans-serif'
      ctx.textAlign = 'center'
      ctx.fillText(this.drivers[index - 1], 0, -h * 1.14, w * 1.02)
    }
    if (player && r.boost) {
      for (const side of [-1, 1]) {
        const x = side * w * 0.077,
          y = -w * 0.064
        glow(ctx, x, y, w * 0.2, '#50ffff')
        const end = y + w * (0.34 + 0.05 * Math.sin(time * 68))
        polygon(ctx, '#23caffbc', { x: x - 0.052 * w, y }, { x: x + 0.052 * w, y }, { x: x * 1.45, y: end })
        polygon(ctx, 'white', { x: x - 0.032 * w, y }, { x: x + 0.032 * w, y }, { x: x * 1.3, y: end * 0.8 })
      }
    }
    if (player && r.charge) {
      const color = r.charge >= driftGold ? '#ffb400' : r.charge >= driftReady ? '#00edff' : '#fff'
      for (const side of [-1, 1]) {
        glow(ctx, side * w * 0.4, 0, w * 0.27, color)
        for (let i = 0; i < 14; i++) {
          const d = (i * 0.157 + time * 3) % 1
          const x = side * (0.4 + d * (0.1 + 0.3 * Math.cos(i * 12))) * w,
            y = d * w * 0.32
          ctx.fillStyle = i % 2 ? color : 'white'
          ctx.fillRect(x, y, w * 0.018, w * 0.06)
        }
      }
    }
    ctx.restore()
  }

  streaks(time) {
    const ctx = this.ctx,
      w = this.width,
      h = this.height
    ctx.save()
    ctx.translate(w / 2, h * 0.43)
    ctx.lineWidth = 2
    ctx.strokeStyle = '#e7ffff90'
    for (let i = 0; i < 36; i++) {
      const a = i * 2.4,
        d = 0.36 + ((time * 1.7 + i * 0.344) % 0.22)
      const x = Math.sin(a) * w,
        y = Math.cos(a) * h
      ctx.beginPath()
      ctx.moveTo(x * d, y * d)
      ctx.lineTo(x * (d + 0.125), y * (d + 0.125))
      ctx.stroke()
    }
    ctx.restore()
  }

  drawMap(race) {
    const ctx = this.map
    ctx.clearRect(0, 0, 320, 280)
    const xy = (p) => [160 + (p.x - 145) * 0.76, 140 - p.z * 0.76]
    ctx.beginPath()
    for (const p of points) ctx.lineTo(...xy(p))
    ctx.closePath()
    ctx.lineWidth = 19
    ctx.strokeStyle = '#0e0b3aab'
    ctx.stroke()
    ctx.lineWidth = 8
    ctx.strokeStyle = '#d4e6ff'
    ctx.stroke()
    ctx.fillStyle = '#ffda19'
    const [x, y] = xy(points[0])
    ctx.fillRect(x - 14, y - 4, 28, 8)
    const dot = (r, i) => {
      const [x, y] = xy(frame(r.distance))
      oval(ctx, x, y, i ? 10 : 15, i ? 10 : 15, i ? '#121034' : '#fff')
      oval(ctx, x, y, i ? 7 : 11, i ? 7 : 11, markers[i])
    }
    race.rivals.forEach((r, i) => dot(r, i + 1))
    dot(race.player, 0)
  }

  draw(race) {
    const p = race.player,
      t = race.elapsed - race.countdown
    this.camera(p)
    this.background()
    const first = Math.floor(p.distance / step)
    const sprites = []
    const enqueue = (r, distance, index) => {
      if (distance > -5 && distance < (roadSteps - 1) * step) {
        sprites.push({ r, distance, index, section: Math.floor((p.distance + distance) / step) })
      }
    }
    for (const item of items) {
      const distance = gap(item.at, p.distance)
      if (distance > 0 || !race.collected.has(item)) enqueue(item, distance, -1)
    }
    race.rivals.forEach((r, i) => enqueue(r, gap(r.distance, p.distance), i + 1))
    sprites.sort((a, b) => a.distance - b.distance)
    for (let i = first + roadSteps; i >= first - 3; i--) {
      const j = wrap(i, points.length)
      this.road(j, points[j], points[(j + 1) % points.length])
      while (sprites.length && sprites.at(-1).section === i) {
        const { r, index, distance } = sprites.pop()
        if (index < 0) this.pickup(r, t)
        else this.kart(r, index, t, distance)
      }
    }
    this.kart(p, 0, t)
    if (p.boost && !this.reduced) this.streaks(t)
    this.drawMap(race)
  }
}
