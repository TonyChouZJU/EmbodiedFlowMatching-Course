import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  models,
  pointers,
  sampleRows,
  unpack,
  positions,
  inverseAngles,
  workshop,
} from '../src/workshop.ts'
import { armPoints } from '../src/math.ts'

const data = JSON.parse(readFileSync(new URL('../public/trace.json', import.meta.url), 'utf8'))
const near = (a, b, tol = 1e-4) => assert(Math.abs(a - b) < tol, a + ' vs ' + b)

test('Source permalinks and checkpoint-specific shape arithmetic', () => {
  for (const [m, a] of Object.entries(models)) {
    for (const [i, lesson] of workshop.entries()) {
      assert.equal(lesson.id, '9.' + (i + 1))
      for (const [label, url] of pointers(m, i)) {
        assert(label)
        assert.match(url, /\/blob\/[0-9a-f]{40}\//)
      }
    }
    assert.equal(a.prefix, (m === 'smolvla' ? 129 : 768) + a.text)
    assert.equal(a.suffix, a.rows + Number(m === 'pi0'))
  }
})
for (const [m, a] of Object.entries(models)) {
  for (const task of ['mint', 'purple']) {
    test(m + ' · ' + task + ' · NumPy trace, Euler, physical columns and fingertip path', () => {
      const d = data[m][task]
      assert.equal(d.frames.length, a.rows)
      assert.equal(d.state.length, a.state)
      assert.equal(d.commands.length, a.rows)
      positions(d.commands, m).forEach((p, i) => p.forEach((v, j) => near(v, d.frames[i][j])))
      assert(d.decoded.every((row) => row.length === a.dim))
      assert(d.loss.at(-1) < 1e-12)
      assert.deepEqual(sampleRows(d, 10, 0), d.noise)
      for (const n of [1, 5, 10, 20]) {
        const z = sampleRows(d, n, n),
          decoded = unpack(z, d, m)
        const pts = positions(decoded, m)
        decoded.forEach((row, i) =>
          row.forEach((v, j) => {
            near(v, d.decoded[i][j])
            near(z[i][j], d.target[i][j])
          }),
        )
        pts.forEach((p, i) => {
          p.forEach((v, j) => near(v, d.frames[i][j]))
          armPoints(...inverseAngles(p))
            .at(-1)
            .forEach((v, j) => near(v, p[j] + (j === 2 ? 10 : 0)))
        })
        const end = pts.at(-1)
        near(end[0], 44)
        near(end[1], task === 'mint' ? -19 : 19)
        near(end[2], 24)
        near(end[3], 0)
      }
    })
  }
}
