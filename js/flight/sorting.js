// AlgoViz, at street level: a block of towers puts itself in order by selection sort.
import * as T from '../../vendor/three.js'
import { CELL, boxes, windowMaterial, rng } from './world.js'

export const ROW_Z = -1240
export function makeRow() {
  const n = 16, gap = 3.6, w = 3 * CELL.w, pitch = w + gap, R = rng(5)
  const h = Array.from({ length: n }, (_, i) => 4 + i * 1.75 + 0.5).map((v) => Math.round(v))
  const start = h.map((_, i) => i); for (let i = n - 1; i; i--) { const j = Math.floor(R() * (i + 1)); [start[i], start[j]] = [start[j], start[i]] }
  const swaps = [], a = [...start]
  for (let i = 0; i < n; i++) { let m = i; for (let j = i + 1; j < n; j++) if (h[a[j]] < h[a[m]]) m = j; if (m !== i) { swaps.push([i, m]); [a[i], a[m]] = [a[m], a[i]] } }

  const mesh = boxes(h.map((v, i) => ({ at: [0, 0, ROW_Z], size: [w, v * CELL.h, w], seed: i / n + 0.01, lit: 1 })), windowMaterial())
  const off = mesh.geometry.attributes.aOff, look = mesh.geometry.attributes.aLook
  off.setUsage(T.DynamicDrawUsage); look.setUsage(T.DynamicDrawUsage)
  const x = (slot) => (slot - (n - 1) / 2) * pitch
  let last = -1
  return {
    mesh, width: n * pitch,
    update(k) {
      if (k === last) return; last = k
      const p = Math.min(k * swaps.length, swaps.length), done = Math.min(Math.floor(p), swaps.length), f = p - done, slots = [...start]
      for (let s = 0; s < done; s++) { const [i, j] = swaps[s]; [slots[i], slots[j]] = [slots[j], slots[i]] }
      slots.forEach((b, i) => { off.setXYZ(b, x(i), 0, ROW_Z); look.setY(b, 0.55) })
      if (done < swaps.length && f > 0) {
        const [i, j] = swaps[done], e = f * f * (3 - 2 * f), lift = Math.sin(e * Math.PI) * 13, dx = (x(j) - x(i)) * e
        off.setXYZ(slots[i], x(i) + dx, 0, ROW_Z + lift); off.setXYZ(slots[j], x(j) - dx, 0, ROW_Z - lift)
        look.setY(slots[i], 3); look.setY(slots[j], 3)
      }
      off.needsUpdate = look.needsUpdate = true
    },
  }
}
