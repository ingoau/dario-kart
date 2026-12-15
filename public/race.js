import { clamp, frame, halfWidth, items, length, wrap } from './circuit.js'
import { paddock } from './paddock.js'

export const laps = 3
export const driftReady = 0.48
export const driftGold = 1.1
export const ordinal = (n) => n + (['', 'st', 'nd', 'rd'][n] || 'th')
export const clock = (t) => {
  const total = Math.floor(t * 100)
  return (
    Math.floor(total / 6000) +
    ':' +
    String(Math.floor(total / 100) % 60).padStart(2, '0') +
    '.' +
    String(total % 100).padStart(2, '0')
  )
}
export const gap = (a, b) => wrap(a - b + length / 2, length) - length / 2

export class Race {
  constructor(event = () => {}) {
    this.event = event
    this.paddock = paddock()
    this.player = {
      distance: 0,
      lane: 0,
      speed: 0,
      lateral: 0,
      boost: 0,
      charge: 0,
      skid: 0,
      impact: 0,
      coins: 0,
    }
    this.rivals = [-4, 4, -2, 2, 0].map((lane, i) => ({
      lane,
      distance: 6 + Math.floor(i / 2) * 7,
      speed: 0,
      top: 40.5 + 1.48 * i,
    }))
    this.countdown = 3
    this.elapsed = 0
    this.splits = []
    this.collected = new Set()
    this.notice = ''
    this.noticeTime = 0
  }

  get lap() {
    return Math.min(laps, this.splits.length + 1)
  }
  get place() {
    return 1 + this.rivals.filter((r) => r.distance > this.player.distance).length
  }
  get finished() {
    return this.splits.length === laps
  }

  announce(label, time, sound) {
    this.notice = label
    this.noticeTime = time
    this.event(sound)
  }

  turbo(seconds, label) {
    this.player.boost = Math.max(seconds, this.player.boost)
    this.announce(label, 0.7, 'turbo')
  }

  step(dt, input) {
    if (this.finished) return
    if (this.countdown > 0) {
      const before = Math.ceil(this.countdown)
      this.countdown = Math.max(0, this.countdown - dt)
      if (this.countdown === 0) this.event('go')
      else if (before !== Math.ceil(this.countdown)) this.event('tick')
      return
    }
    this.elapsed += dt
    this.noticeTime = Math.max(0, this.noticeTime - dt)
    const p = this.player
    const previous = p.distance
    this.drive(dt, input)
    this.moveRivals(dt)
    for (const item of items) {
      if (this.collected.has(item)) continue
      const ahead = gap(item.at, previous)
      if (ahead < 0 || ahead > p.distance - previous) continue
      if (Math.abs(p.lane - item.lane) > (item.type === 'pad' ? 2.2 : 1.45)) continue
      this.collected.add(item)
      if (item.type === 'coin') {
        p.coins++
        p.boost = Math.max(p.boost, 0.3)
        this.event('coin')
      } else if (item.type === 'pad') this.turbo(1.2, 'Boost!')
      else {
        p.charge = p.boost = 0
        p.speed *= 0.42
        p.skid = 0.68
        this.announce('Spin out!', 0.75, 'slip')
      }
    }
    if (p.distance >= this.lap * length) {
      this.splits.push(this.elapsed - this.splits.reduce((sum, t) => sum + t, 0))
      this.collected.clear()
      if (this.finished) this.event('finish')
      else this.announce(this.lap === laps ? 'Final lap!' : 'Lap ' + this.lap, 1.3, 'lap')
    }
  }

  drive(dt, input) {
    const p = this.player
    for (const key of ['impact', 'boost', 'skid']) p[key] = Math.max(0, p[key] - dt)
    const steer = p.skid ? 0 : input.turn
    if (input.drift && steer && p.speed > 15 && !input.brake) {
      p.charge = Math.min(driftGold, p.charge + dt)
    } else if (p.charge) {
      if (!input.brake && p.charge >= driftReady) {
        if (p.charge >= driftGold) this.turbo(1.65, 'Ultra drift!')
        else this.turbo(0.85, 'Drift boost!')
      }
      p.charge = 0
    }
    if (input.brake) p.boost = 0
    const top = p.boost ? 59 : 43 + Math.min(p.coins, 10) * 0.18
    const accel = input.brake ? -42 : p.boost ? 38 : input.gas ? 24 : -11
    p.speed = Math.max(0, p.speed + (p.speed > top ? Math.min(-20, accel) : accel) * dt)
    // Steering is relative to the road. Fast corners push the kart outwards.
    const pull = frame(p.distance).turn * 4.3 * (p.speed / 43) ** 2
    const lateral = steer * (p.charge ? 7.2 : 10.5) * Math.min(1, p.speed / 18) - pull
    p.lateral += (lateral - p.lateral) * (1 - Math.exp(-dt * (p.charge ? 6 : 12)))
    p.lane += p.lateral * dt
    const limit = halfWidth - 1.13
    if (Math.abs(p.lane) > limit) {
      p.lane = Math.sign(p.lane) * limit
      p.lateral = -Math.sign(p.lane) * 4
      if (!p.impact && p.speed > 12) {
        p.speed *= 0.7
        p.boost = p.charge = 0
        p.impact = 0.65
        this.event('bump')
      }
    }
    p.distance += p.speed * dt
  }

  moveRivals(dt) {
    const p = this.player
    this.rivals.forEach((r, i) => {
      const target =
        r.top + Math.sin(this.elapsed * 1.3 + i) * 1.7 + clamp((p.distance - r.distance) / 35, -2, 3)
      r.speed = Math.min(target, r.speed + dt * (16 + i))
      r.distance += r.speed * dt
      const lane = Math.sin(r.distance * 0.026 + i * 2.4) * 4.9
      r.lane += (lane - r.lane) * dt * 0.85
      if (
        p.impact ||
        p.skid ||
        Math.abs(gap(r.distance, p.distance)) > 2.35 ||
        Math.abs(r.lane - p.lane) > 1.95
      )
        return
      const side = p.lane > r.lane ? 1 : -1
      p.lateral = side * 9
      r.lane = clamp(r.lane - side * 1.6, -6, 6)
      if (p.boost) r.speed *= 0.75
      else p.speed *= 0.9
      p.impact = 0.48
      this.event('bump')
    })
  }
}
