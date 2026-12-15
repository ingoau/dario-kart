// Control points are in metres, x right, y up, z forward.
const nodes = [
  [0, 0, 0],
  [0, 2, 72],
  [30, 10, 130],
  [99, 14, 159],
  [160, 7, 129],
  [228, 2, 137],
  [280, 0, 108],
  [295, 8, 52],
  [257, 17, 9],
  [188, 19, -6],
  [161, 13, -49],
  [184, 6, -111],
  [155, 1, -155],
  [100, 3, -158],
  [24, 7, -124],
  [-2, 3, -68],
]
export const wrap = (n, size) => ((n % size) + size) % size
export const clamp = (n, min, max) => Math.max(min, Math.min(n, max))
const mix = (a, b, t) => a + (b - a) * t

function curve(u) {
  const i = Math.floor(u),
    t = u - i
  const at = (k) => nodes[wrap(i + k, nodes.length)]
  return at(0).map((b, j) => {
    const a = at(-1)[j],
      c = at(1)[j],
      d = at(2)[j]
    return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))
  })
}

// Resample by arc length so race distance, item positions and map agree.
function buildCircuit() {
  const samples = [{ point: curve(0), at: 0 }]
  for (let i = 1; i <= nodes.length * 80; i++) {
    const point = curve(i / 80),
      last = samples.at(-1)
    const distance = Math.hypot(...point.map((v, j) => v - last.point[j]))
    samples.push({ point, at: last.at + distance })
  }
  const length = samples.at(-1).at
  const count = Math.round(length / 3.5 / 4) * 4
  let index = 1
  const points = Array.from({ length: count }, (_, i) => {
    const at = (i * length) / count
    while (samples[index].at < at) index++
    const a = samples[index - 1],
      b = samples[index]
    const [x, y, z] = a.point.map((v, j) => mix(v, b.point[j], (at - a.at) / (b.at - a.at)))
    return { x, y, z }
  })
  const get = (i) => points[wrap(i, count)]
  points.forEach((p, i) => {
    const a = get(i - 1),
      b = get(i + 1)
    const span = Math.hypot(b.x - a.x, b.z - a.z)
    p.dx = (b.x - a.x) / span
    p.dz = (b.z - a.z) / span
    p.slope = (b.y - a.y) / span
  })
  points.forEach((p, i) => {
    const a = get(i - 3),
      b = get(i + 3)
    p.turn = a.dz * b.dx - a.dx * b.dz
    p.bank = -p.turn * 0.18
  })
  return { points, length, step: length / count }
}

export const { points, length, step } = buildCircuit()
export const halfWidth = 8
export function frame(distance) {
  const u = wrap(distance, length) / step
  const i = Math.floor(u)
  const a = points[i % points.length],
    b = points[(i + 1) % points.length]
  const p = {}
  for (const key in a) p[key] = mix(a[key], b[key], u - i)
  return p
}

// Each stretch leads into a coin line, followed by a hazard or a turbo pad.
export const items = []
const lines = [0, 4, -3, 3, -4, 1, -4, 4, 3, -3]
lines.forEach((lane, i) => {
  const at = length * (0.052 + i * 0.095)
  for (let j = 0; j < 3; j++) items.push({ type: 'coin', lane, at: at + j * 9 })
  if ([0, 3, 5, 8].includes(i)) items.push({ type: 'pad', lane: i === 0 ? 3 : lane, at: at + 45 })
  else items.push({ type: 'banana', lane: [1, 6, 9].includes(i) ? 0 : -lane, at: at + 47 })
})
