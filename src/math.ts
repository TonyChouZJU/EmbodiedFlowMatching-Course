export type Point = [number, number]
export function gaussian(seed: number) {
  const uniform = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) | 0) >>> 0) / 4294967296
  return () => Math.sqrt(-2 * Math.log(1 - uniform())) * Math.cos(2 * Math.PI * uniform())
}

export function integrate(n: number, heun = false) {
  const h = 1 / n
  const values = [1]
  for (let i = 0; i < n; i++) {
    const x = values[i],
      k1 = x,
      k2 = x + h * k1
    values.push(x + h * (heun ? (k1 + k2) / 2 : k1))
  }
  return values
}

export function rotate(n: number) {
  const pts: Point[] = [[1, 0]]
  const h = Math.PI / (2 * n)
  for (let i = 0; i < n; i++) {
    const [x, y] = pts[i]
    pts.push([x - h * y, y + h * x])
  }
  return pts
}

export const STEPS = 20
export function blankModel() {
  return Array.from({ length: STEPS }, () => [0, 0, 0])
}

export function epoch(model: number[][], rand: () => number) {
  let loss = 0
  const batch = 64,
    rate = 0.12 / batch
  for (let k = 0; k < STEPS; k++) {
    const t = k / STEPS
    const [a, b, c] = model[k]
    let da = 0,
      db = 0,
      dc = 0
    for (let j = 0; j < batch; j++) {
      const x0 = rand(),
        y0 = rand(),
        x1 = 2 + rand() * 0.3,
        y1 = 1 + rand() * 0.3
      const x = (1 - t) * x0 + t * x1,
        y = (1 - t) * y0 + t * y1
      const ex = a * x + b - x1 + x0,
        ey = a * y + c - y1 + y0
      da += ex * x + ey * y
      db += ex
      dc += ey
      loss += (ex ** 2 + ey ** 2) / 2
    }
    model[k] = [a - da * rate, b - db * rate, c - dc * rate]
  }
  return loss / (STEPS * batch)
}

export function sample(model: number[][], noise: Point[]): Point[] {
  return noise.map(([x, y]) => {
    for (const [a, b, c] of model) {
      x += (a * x + b) / STEPS
      y += (a * y + c) / STEPS
    }
    return [x, y]
  })
}

export function stats(x: Point[]) {
  const mean = x.reduce(([a, b], [c, d]) => [a + c / x.length, b + d / x.length], [0, 0])
  const variance =
    x.reduce((s, [a, b]) => s + ((a - mean[0]) ** 2 + (b - mean[1]) ** 2), 0) / (2 * x.length)
  return { mean, sd: Math.sqrt(variance) }
}

// Planar links rotate together around the vertical axis. Return world coordinates in cm.
export function armPoints(yaw: number, shoulder: number, elbow: number) {
  const r = Math.PI / 180,
    theta = yaw * r
  let reach = 0,
    z = 12
  const pts: [number, number, number][] = [[0, 0, z]]
  for (const [length, angle] of [
    [35, shoulder],
    [29, shoulder - elbow],
  ]) {
    reach += length * Math.cos(angle * r)
    z += length * Math.sin(angle * r)
    pts.push([reach * Math.cos(theta), reach * Math.sin(theta), z])
  }
  return pts
}
