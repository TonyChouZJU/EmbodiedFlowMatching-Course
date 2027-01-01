import test from 'node:test'
import assert from 'node:assert/strict'
import katex from 'katex'
import { chapters, chapterOf, lessons } from '../src/course.ts'
import { sources, kinds, credits } from '../src/sources.ts'
import {
  match,
  cost,
  shortAngle,
  schedule,
  rtcWeights,
  profiles,
  sum,
  quantiles,
  payoff,
  cacheTime,
} from '../src/experiments.ts'
import { armPoints, epoch, blankModel, gaussian, rotate, integrate, sample, stats } from '../src/math.ts'

test('Lesson order, unique deep links, quizzes and annotated formulas', () => {
  const ids = new Set()
  let last = -1
  for (const [i, lesson] of lessons.entries()) {
    const c = chapterOf(i)
    assert(c >= 0 && c < chapters.length && c >= last && c <= last + 1)
    last = c
    assert(!ids.has(lesson.id))
    ids.add(lesson.id)
    assert(lesson.quiz[1][lesson.quiz[2]])
    assert(lesson.quiz[3])
    for (const [, body, formula, definition] of lesson.sections) {
      if (formula) {
        assert(definition)
        katex.renderToString(formula, { displayMode: true, strict: 'error' })
      }
      for (const text of [body, definition ?? '']) {
        assert.equal((text.match(/\$/g) ?? []).length % 2, 0)
        for (const m of text.matchAll(/\$([^$]+)\$/g)) katex.renderToString(m[1], { strict: 'error' })
      }
    }
  }
  assert.equal(last, chapters.length - 1)
})

test('Arm forward kinematics respects segment lengths and units', () => {
  const pts = armPoints(0, 0, 0)
  assert.deepEqual(pts, [
    [0, 0, 12],
    [35, 0, 12],
    [64, 0, 12],
  ])
  for (const q of [
    [-90, 38, 115],
    [22, 62, 88],
    [90, 85, 20],
  ]) {
    const arm = armPoints(...q)
    for (const [i, length] of [35, 29].entries()) {
      const d = arm[i].map((x, k) => x - arm[i + 1][k])
      assert(Math.abs(Math.hypot(...d) - length) < 1e-10)
    }
  }
})

test('Numerical trajectories converge and the methods use distinct updates', () => {
  assert.deepEqual(integrate(1), [1, 2])
  assert.deepEqual(integrate(1, true), [1, 2.5])
  const error = (n, h) => Math.abs(integrate(n, h).at(-1) - Math.E)
  assert(error(16, true) < error(16, false))
  assert(error(16, false) < error(8, false))
  const d = (n) => {
    const [x, y] = rotate(n).at(-1)
    return Math.hypot(x, y - 1)
  }
  assert(d(32) < d(4))
})

test('Training moves held-out noise to the target mean and scale', () => {
  const model = blankModel()
  const rand = gaussian(4242),
    noise = gaussian(251)
  const heldout = Array.from({ length: 450 }, () => [noise(), noise()])
  assert.deepEqual(sample(model, heldout), heldout)
  const loss = epoch(model, rand)
  for (let i = 0; i < 298; i++) epoch(model, rand)
  assert(epoch(model, rand) < loss)
  const result = stats(sample(model, heldout))
  assert(Math.abs(result.mean[0] - 2) < 0.05)
  assert(Math.abs(result.mean[1] - 1) < 0.05)
  assert(Math.abs(result.sd - 0.3) < 0.05)
})

test('Every research entry and diagram credit has a valid destination', () => {
  const ids = new Set(lessons.map((l) => l.id))
  const urls = new Set()
  for (const source of Object.values(sources)) {
    assert.equal(new URL(source.url).protocol, 'https:')
    assert(!urls.has(source.url))
    urls.add(source.url)
    assert(ids.has(source.lesson))
    assert(kinds.includes(source.kind))
    assert(source.focus && source.title && source.author)
  }
  for (const [id, [note, ...refs]] of Object.entries(credits)) {
    assert(ids.has(id))
    assert(note && refs.length)
    for (const ref of refs) assert(Object.hasOwn(sources, ref))
  }
})

test('Noise schedules and shortest rotation behave at their endpoints and seams', () => {
  for (const vp of [true, false]) {
    assert.equal(schedule(0, vp).noise, 1)
    assert.equal(schedule(1, vp).signal, 1)
  }
  assert.equal(schedule(0.5, false).power, 0.5)
  for (const t of [0.1, 0.3, 0.7, 0.95]) assert(Math.abs(schedule(t, true).power - 1) < 1e-12)
  assert.equal(shortAngle(170, -170), 20)
  assert.equal(shortAngle(-170, 170), -20)
  assert.equal(shortAngle(180, -180), 0)
  assert.equal(shortAngle(90, -90), 180)
})

test('The optimal transport example minimizes cost across all 8! assignments', () => {
  const order = match()
  assert.deepEqual([...order].sort(), [0, 1, 2, 3, 4, 5, 6, 7])
  const minimum = cost(order)
  let count = 0
  function enumerate(k) {
    if (k === order.length) {
      assert(cost(order) >= minimum - 1e-12)
      count++
      return
    }
    for (let j = k; j < order.length; j++) {
      ;[order[j], order[k]] = [order[k], order[j]]
      enumerate(k + 1)
      ;[order[j], order[k]] = [order[k], order[j]]
    }
  }
  enumerate(0)
  assert.equal(count, 40320)
})

test('Latency examples use nearest ranks, include cold costs and account for KV bytes', () => {
  assert.deepEqual(
    profiles.map((p) => sum(p.parts).toFixed(1)),
    ['138.7', '108.3'],
  )
  assert.deepEqual(quantiles('40,30，10  20, '), { n: 4, p50: 20, p95: 40, max: 40 })
  const a = quantiles(Array.from({ length: 20 }, (_, i) => 20 - i).join(' '))
  assert.deepEqual(a, { n: 20, p50: 10, p95: 19, max: 20 })
  for (const bad of [' ', ',，', '10, -3', '12, nope', 'Infinity']) assert.equal(quantiles(bad), null)
  assert.deepEqual(cacheTime(8, 1, 512), { repeat: 328, cached: 84, mib: 18 })
  assert.equal(payoff(600, 40, 34), 101)
  assert.equal(payoff(0, 40, 39), 1)
  assert.equal(payoff(600, 40, 40), null)
})

test('Real-time chunking keeps committed steps, softens overlap and reports gaps', () => {
  const { weights, d, gap } = rtcWeights(120, 10, false)
  assert.equal(d, 3)
  assert.equal(gap, 0)
  assert.deepEqual(weights.slice(0, 4), [1, 1, 1, 7 / 8])
  assert.equal(weights[9], 1 / 8)
  assert.equal(weights[10], 0)
  const exp = rtcWeights(120, 10, true).weights
  for (let i = 0; i < weights.length; i++) {
    assert(exp[i] >= 0 && exp[i] <= weights[i])
    if (i) assert(exp[i] <= exp[i - 1])
  }
  assert(exp[4] < weights[4])
  const late = rtcWeights(300, 4, true)
  assert.equal(late.gap, 2)
  assert.deepEqual(late.weights.slice(0, 6), [1, 1, 1, 1, 0, 0])
})
