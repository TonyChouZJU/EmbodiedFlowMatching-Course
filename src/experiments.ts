import type { Point } from './math.ts'

export function schedule(t: number, vp: boolean) {
  const signal = vp ? Math.sin((t * Math.PI) / 2) : t
  const noise = vp ? Math.cos((t * Math.PI) / 2) : 1 - t
  return { signal, noise, power: signal ** 2 + noise ** 2 }
}
export const start: Point[] = [
  [0, 1.9],
  [0.4, 1.3],
  [0.75, 1.7],
  [0.3, 0.82],
  [0.9, 0.5],
  [0.15, 0.3],
  [0.8, 0.05],
  [0.58, 1],
]
export const end: Point[] = [
  [3, 0.36],
  [3.48, 0.5],
  [3.76, 1.2],
  [3.4, 1.1],
  [3.68, 0.28],
  [3.95, 1.9],
  [3, 1.82],
  [3.29, 1.52],
]
const dist = ([x, y]: Point, [u, v]: Point) => (x - u) ** 2 + (y - v) ** 2
export function cost(order: number[]) {
  return order.reduce((s, j, i) => s + dist(start[i], end[j]), 0) / order.length
}
// Exact assignment by subset DP, only for our eight equally weighted samples.
export function match() {
  const memo = new Map<number, { sum: number; order: number[] }>()
  function visit(i: number, mask: number): { sum: number; order: number[] } {
    if (i === start.length) return { sum: 0, order: [] }
    if (memo.has(mask)) return memo.get(mask)!
    let best = { sum: Infinity, order: [] as number[] }
    end.forEach((b, j) => {
      if (mask & (1 << j)) return
      const next = visit(i + 1, mask | (1 << j))
      const sum = next.sum + dist(start[i], b)
      if (sum < best.sum) best = { sum, order: [j, ...next.order] }
    })
    memo.set(mask, best)
    return best
  }
  return visit(0, 0).order
}
export function shortAngle(from: number, to: number) {
  const mod = (((to - from) % 360) + 360) % 360
  return mod > 180 ? mod - 360 : mod
}
export const profiles = [
  { name: '移动平台', parts: [97, 21, 11, 9.7] },
  { name: '固定平台', parts: [97, 6.9, 1.4, 3] },
]
export const sum = (xs: number[]) => xs.reduce((s, x) => s + x, 0)
export function quantiles(input: string) {
  const times = input
    .trim()
    .split(/[\s,，、;；]+/)
    .filter(Boolean)
    .map(Number)
  if (!times.length || times.some((t) => !Number.isFinite(t) || t < 0)) return null
  times.sort((a, b) => a - b)
  const n = times.length
  return { n, p50: times[Math.ceil(0.5 * n) - 1], p95: times[Math.ceil(0.95 * n) - 1], max: times[n - 1] }
}
export function cacheTime(n: number, r: number, seq: number) {
  return { repeat: n * 41, cached: 36 + n * (5 + r), mib: (2 * 18 * seq * 8 * 64 * 2) / 1024 ** 2 }
}
export function payoff(c: number, e: number, f: number) {
  return e <= f ? null : Math.floor(c / (e - f)) + 1
}
export function rtcWeights(delay: number, h: number, exp: boolean) {
  const d = Math.ceil(delay / 50)
  const weights = Array.from({ length: 16 }, (_, i) => {
    if (i >= h) return 0
    if (i < d) return 1
    const w = (h - i) / (h - d + 1)
    return exp ? (w * Math.expm1(w)) / (Math.E - 1) : w
  })
  return { d, weights, gap: Math.max(0, d - h) }
}
