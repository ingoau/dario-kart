import test from 'node:test'
import assert from 'node:assert/strict'
import { Race, clock, gap, laps } from '../public/race.js'
import { frame, halfWidth, items, length } from '../public/circuit.js'

const dt = 1 / 120
const drive = (r, seconds, controls = {}) => {
  for (let i = 0; i < Math.round(seconds / dt); i++) r.step(dt, { gas: true, turn: 0, ...controls })
}

test('track wraps continuously and race starts from a stopped grid', () => {
  assert.deepEqual(frame(0), frame(length))
  assert.ok(Math.abs(gap(1, length - 1) - 2) < 1e-6)
  const r = new Race()
  drive(r, 2.9)
  assert.equal(r.elapsed, 0)
  assert.equal(r.player.distance, 0)
  assert.equal(r.place, 6)
  drive(r, 1)
  assert.ok(r.player.speed > 15)
  drive(r, 1, { brake: true })
  assert.equal(r.player.speed, 0)
})

test('a held drift gives a boost on release, tapping does not', () => {
  const r = new Race()
  r.countdown = 0
  r.rivals = []
  r.player.speed = 30
  drive(r, 0.2, { drift: true, turn: 1 })
  drive(r, dt)
  assert.equal(r.player.boost, 0)
  drive(r, 0.55, { drift: true, turn: -1 })
  assert.equal(r.player.boost, 0)
  drive(r, dt)
  assert.ok(r.player.boost > 0.7)
  drive(r, dt, { brake: true })
  assert.equal(r.player.boost, 0)
})

test('pickup effects are applied on crossing, once per lap', () => {
  const r = new Race()
  r.countdown = 0
  r.rivals = []
  const hit = (type) => {
    const item = items.find((i) => i.type === type)
    Object.assign(r.player, { distance: item.at - 0.1, lane: item.lane, speed: 40 })
    drive(r, dt)
  }
  hit('coin')
  hit('coin')
  assert.equal(r.player.coins, 1)
  hit('pad')
  assert.ok(r.player.boost > 1)
  hit('banana')
  assert.ok(r.player.skid > 0)
  assert.ok(r.player.speed < 20)
  assert.equal(r.player.boost, 0)
  r.player.distance = length - 0.01
  drive(r, dt)
  assert.equal(r.lap, 2)
  assert.equal(r.collected.size, 0)
})

test('rails keep the driver on track and reduce speed', () => {
  const r = new Race()
  r.countdown = 0
  r.player.speed = 40
  r.player.lane = halfWidth - 1.13
  drive(r, 0.1, { turn: 1 })
  assert.ok(r.player.lane <= halfWidth - 1.13)
  assert.ok(r.player.speed < 35)
})

test('three laps, fair ranking, frozen results and a fresh restart', () => {
  for (const steer of [false, true]) {
    const events = []
    const r = new Race((cue) => events.push(cue))
    for (let i = 0; i < 120 * 110 && !r.finished; i++) {
      const p = r.player
      const next = items.find((item) => gap(item.at, p.distance) > 1 && gap(item.at, p.distance) < 70)
      const target = next?.type === 'banana' ? (next.lane === 0 ? 3 : 0) : next?.lane || 0
      const delta = target - p.lane - p.lateral * 0.092
      const turn = steer && Math.abs(delta) > 0.25 ? Math.sign(delta) : 0
      r.step(dt, { gas: true, turn, drift: steer })
    }
    assert.equal(r.finished, true)
    assert.equal(events.filter((e) => e === 'finish').length, 1)
    assert.equal(r.splits.length, laps)
    assert.equal(r.lap, laps)
    assert.ok(steer ? r.place === 1 : r.place > 1)
    const end = r.elapsed
    drive(r, 1)
    assert.equal(r.elapsed, end)
    assert.equal(clock(61.257), '1:01.25')
  }
  const fresh = new Race()
  assert.equal(fresh.lap, 1)
  assert.equal(fresh.player.coins, 0)
  assert.equal(fresh.finished, false)
  assert.ok(fresh.paddock.signs.some(([name]) => name === 'DARIO AMODEI'))
  assert.ok(fresh.paddock.signs.some(([name]) => name === 'ANTHROPIC'))
})
