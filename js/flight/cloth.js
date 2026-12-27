// The CS 184 cloth simulator, rebuilt small enough to run beside the text: a grid of
// point masses, three kinds of springs, Verlet steps, and a sphere to land on.
import * as T from '../../vendor/three.js'
import { skin } from './drone.js'
const { dot, normalize, normalWorld, float, mix, step, uniform } = T.TSL

export function makeCloth(small) {
  const N = small ? 34 : 46, SIZE = 58, gap = SIZE / (N - 1), R = 13.5, top = R + 9
  const p = new Float32Array(N * N * 3), q = new Float32Array(N * N * 3), springs = []
  const at = (i, j) => j * N + i
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) for (const [di, dj, s] of [[1, 0, 1], [0, 1, 1], [1, 1, 0.55], [1, -1, 0.55], [2, 0, 0.3], [0, 2, 0.3]]) {
    const a = i + di, b = j + dj
    if (a < N && b < N && b >= 0) springs.push([at(i, j), at(a, b), Math.hypot(di, dj) * gap, s])
  }
  const A = Uint32Array.from(springs, (s) => s[0] * 3), B = Uint32Array.from(springs, (s) => s[1] * 3), L = Float32Array.from(springs, (s) => s[2]), K = Float32Array.from(springs, (s) => s[3])
  const corners = [at(0, 0), at(N - 1, 0), at(0, N - 1), at(N - 1, N - 1)].map((n) => n * 3)
  const reset = () => {
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const n = at(i, j) * 3; p[n] = (i - (N - 1) / 2) * gap; p[n + 1] = top + Math.sin(i * 0.5) * Math.cos(j * 0.4) * 0.5; p[n + 2] = (j - (N - 1) / 2) * gap }
    q.set(p)
  }
  reset()

  const geo = new T.PlaneGeometry(1, 1, N - 1, N - 1)       // borrowed for its triangles
  const attr = new T.BufferAttribute(p, 3); attr.setUsage(T.DynamicDrawUsage); geo.setAttribute('position', attr); geo.computeVertexNormals()
  const tone = (base, dark, mid) => { const d = dot(normalize(normalWorld), skin.sun); return base.mul(mix(float(dark), mix(float(mid), float(1), step(0.45, d)), step(0.0, d))) }
  const red = uniform(new T.Color('#c41f1f')), ink = uniform(new T.Color('#3a2a2b')), fade = uniform(1)
  const cm = new T.MeshBasicNodeMaterial({ side: T.DoubleSide, transparent: true }); cm.colorNode = tone(red, 0.45, 0.72); cm.opacityNode = fade
  const bm = new T.MeshBasicNodeMaterial({ transparent: true }); bm.colorNode = tone(ink, 0.35, 0.6); bm.opacityNode = fade
  const cloth = new T.Mesh(geo, cm); cloth.frustumCulled = false
  const group = new T.Group(); group.add(cloth, new T.Mesh(new T.SphereGeometry(R - 0.45, 64, 40), bm))

  let held = true, fresh = true, debt = 0
  const hit = new T.Vector3()
  function step1(time, ray, origin) {
    const wx = Math.sin(time * 0.9) * 2.2, wz = Math.cos(time * 0.7) * 2.2
    // where the pointer's ray passes closest to the sphere's centre
    const near = ray ? hit.copy(origin).addScaledVector(ray, -origin.dot(ray)) : null, push = near && near.length() < 34
    for (let n = 0; n < p.length; n += 3) {
      const vx = (p[n] - q[n]) * 0.988, vy = (p[n + 1] - q[n + 1]) * 0.988, vz = (p[n + 2] - q[n + 2]) * 0.988
      q[n] = p[n]; q[n + 1] = p[n + 1]; q[n + 2] = p[n + 2]
      let ax = wx, ay = -62, az = wz
      if (push) { // distance from this mass to the ray
        const ox = p[n] - origin.x, oy = p[n + 1] - origin.y, oz = p[n + 2] - origin.z, k = ox * ray.x + oy * ray.y + oz * ray.z
        const dx = ox - ray.x * k, dy = oy - ray.y * k, dz = oz - ray.z * k, d2 = dx * dx + dy * dy + dz * dz
        if (d2 < 60) { const f = (1 - d2 / 60) * 190; ax += ray.x * f; ay += ray.y * f + f * 0.25; az += ray.z * f }
      }
      p[n] += vx + ax / 14400; p[n + 1] += vy + ay / 14400; p[n + 2] += vz + az / 14400
    }
    for (let it = 0; it < 5; it++) {
      for (let s = 0; s < A.length; s++) {
        const a = A[s], b = B[s], dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], dz = p[b + 2] - p[a + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, f = (d - L[s]) / d * 0.5 * K[s]
        p[a] += dx * f; p[a + 1] += dy * f; p[a + 2] += dz * f; p[b] -= dx * f; p[b + 1] -= dy * f; p[b + 2] -= dz * f
      }
      if (held) corners.forEach((c, i) => { const s = 0.4 * SIZE; p[c] = i % 2 ? s : -s; p[c + 1] = top + 5; p[c + 2] = i > 1 ? s : -s })
    }
    for (let n = 0; n < p.length; n += 3) {
      const d = Math.hypot(p[n], p[n + 1], p[n + 2])
      if (d < R) { const k = R / d; p[n] *= k; p[n + 1] *= k; p[n + 2] *= k; for (let m = 0; m < 3; m++) q[n + m] += (p[n + m] - q[n + m]) * 0.72 } // friction
    }
  }
  const o = new T.Vector3()
  return {
    group,
    update(hold, opacity, time, dt, cam, ray) {
      group.visible = opacity > 0.002; fade.value = opacity
      if (!group.visible) { if (!fresh) { reset(); fresh = true } return }
      fresh = false
      if (hold && !held) reset()
      held = hold
      debt = Math.min(debt + dt, 1 / 24)
      o.copy(cam).sub(group.position)
      while (debt >= 1 / 120) { step1(time, ray, o); debt -= 1 / 120 }
      attr.needsUpdate = true; geo.computeVertexNormals()
    },
  }
}
