// Two renders of one scene, rebuilt as Gaussian splats: soft oriented blobs drawn back to front.
// Both pictures come from the CS 184 final. `before` is standard 3D Gaussian Splatting and `after`
// is the same renderer once the splats were retrained to match StopThePop.
import * as T from '../../vendor/three.js'
const { attribute, uniform, Fn, vec2, vec4, float, ivec2, int, textureLoad, positionGeometry, cameraProjectionMatrix, cameraViewMatrix, mix, smoothstep, exp, dot, varying, cos, sin, clamp } = T.TSL

const TW = 192
const load = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src })
const ease = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }

// Quadtree over the pictures: flat areas become one big blob, detail becomes many small ones.
// The sharper picture decides the blobs, and each blob keeps its colour from both.
function fit(before, after, limit) {
  const W = 576, H = 320, c = Object.assign(document.createElement('canvas'), { width: W, height: H }), x = c.getContext('2d', { willReadFrequently: true })
  const pixels = (img) => { x.drawImage(img, 0, 0, W, H); return x.getImageData(0, 0, W, H).data }
  const old = pixels(before), px = pixels(after), sat = Array.from({ length: 7 }, () => new Float64Array((W + 1) * (H + 1)))
  const lum = new Float32Array(W * H)
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const p = (j * W + i) * 4, l = px[p] * 0.3 + px[p + 1] * 0.59 + px[p + 2] * 0.11; lum[j * W + i] = l
    const v = [px[p], px[p + 1], px[p + 2], l * l, old[p], old[p + 1], old[p + 2]], q = (j + 1) * (W + 1) + i + 1
    sat.forEach((s, k) => { s[q] = v[k] + s[q - 1] + s[q - W - 1] - s[q - W - 2] })
  }
  const mean = (s, a, b, n) => (s[(b + n) * (W + 1) + a + n] - s[b * (W + 1) + a + n] - s[(b + n) * (W + 1) + a] + s[b * (W + 1) + a]) / (n * n)
  const out = []
  const visit = (a, b, s) => {
    const [r, g, bl, sq, r0, g0, b0] = sat.map((t) => mean(t, a, b, s)), l = r * 0.3 + g * 0.59 + bl * 0.11
    if (s > limit && (sq - l * l > 70 || s > 16)) { const h = s / 2; visit(a, b, h); visit(a + h, b, h); visit(a, b + h, h); visit(a + h, b + h, h); return }
    const cx = Math.min(W - 2, Math.max(1, a + s / 2 | 0)), cy = Math.min(H - 2, Math.max(1, b + s / 2 | 0)), q = cy * W + cx
    const gx = lum[q + 1] - lum[q - 1], gy = lum[q + W] - lum[q - W], e = Math.hypot(gx, gy)
    out.push({ x: (a + s / 2) / W, y: (b + s / 2) / H, s: s / W, now: [r, g, bl], was: [r0, g0, b0], turn: Math.atan2(-gx, gy) * -1, long: 1 + Math.min(1, e / 60) * 0.7 })
  }
  for (let b = 0; b < H; b += 64) for (let a = 0; a < W; a += 64) visit(a, b, 64)
  return out
}

export async function makeSplats(before, after, small) {
  const list = fit(...await Promise.all([load(before), load(after)]), small ? 4 : 3), n = list.length, rows = Math.ceil(n / TW)
  const mk = () => new Float32Array(TW * rows * 4), A = mk(), B = mk(), C = mk(), D = mk()
  const width = 96, high = 53.4, eye = 118, color = new T.Color(), linear = (c) => color.setRGB(c[0] / 255, c[1] / 255, c[2] / 255, T.SRGBColorSpace)
  let s = 7; const R = () => (s = (s * 16807) % 2147483647) / 2147483647
  const centre = new Float32Array(n * 3), start = new Float32Array(n * 3)
  list.forEach((p, i) => {
    // Rough depth, smooth so that no gaps open: gravel comes toward the camera, the trees sit far back.
    const depth = 24 * ease(0.6, 1, p.y) - 34 * ease(0.34, 0.04, p.x) * ease(0.62, 0.3, p.y) + (R() - 0.5) * 1.2
    const k = (eye - depth) / eye                        // scale so that it lines up from the home view
    const x = (p.x - 0.5) * width * k, y = (0.5 - p.y) * high * k
    centre.set([x, y, depth], i * 3)
    const th = R() * 6.283, rad = 14 + R() * 52, yy = (R() - 0.5) * 92
    start.set([Math.cos(th) * rad, yy, Math.sin(th) * rad * 0.8 - 10], i * 3)
    A.set([x, y, depth, p.s * width * k * 0.74], i * 4)
    B.set([start[i * 3], start[i * 3 + 1], start[i * 3 + 2], (1 - p.y) * 0.55 + R() * 0.45], i * 4)
    linear(p.now); C.set([Math.round(color.r * 1023) + color.g * 0.999, color.b, p.turn, p.long], i * 4)
    linear(p.was); D.set([color.r, color.g, color.b, p.x], i * 4)
  })
  const tex = (d) => { const t = new T.DataTexture(d, TW, rows, T.RGBAFormat, T.FloatType); t.needsUpdate = true; return t }
  const tA = tex(A), tB = tex(B), tC = tex(C), tD = tex(D)

  const g = new T.InstancedBufferGeometry(), quad = new T.PlaneGeometry(2, 2)
  g.index = quad.index; g.setAttribute('position', quad.attributes.position)
  const order = new Float32Array(n).map((_, i) => i), attr = new T.InstancedBufferAttribute(order, 1); attr.setUsage(T.DynamicDrawUsage)
  g.setAttribute('aIdx', attr); g.instanceCount = n

  const form = uniform(0), tuned = uniform(0), fade = uniform(1), origin = uniform(new T.Vector3())
  const m = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, depthTest: false })
  const i = int(attribute('aIdx', 'float').add(0.5)), at = ivec2(i.mod(TW), i.div(TW))
  const a = textureLoad(tA, at), b = textureLoad(tB, at), c = textureLoad(tC, at), was = textureLoad(tD, at)
  const k = smoothstep(0, 1, clamp(form.mul(1.6).sub(b.w.mul(0.6)), 0, 1))
  // the retraining front, which crosses the picture from left to right
  const front = tuned.mul(1.2).sub(0.1), learned = smoothstep(front.add(0.05), front.sub(0.05), was.w), off = was.w.sub(front).div(0.045), wave = exp(off.mul(off).negate())
  m.vertexNode = Fn(() => {
    const p = mix(b.xyz, a.xyz, k).add(origin)
    const v = cameraViewMatrix.mul(vec4(p, 1)).toVar()
    v.z.addAssign(wave.mul(5)); v.y.addAssign(wave.mul(1.1))
    const q = positionGeometry.xy.mul(2.75).mul(vec2(c.w, float(1).div(c.w))).mul(a.w).mul(mix(float(0.5), float(1), k)).mul(wave.mul(0.35).add(1))
    const co = cos(c.z), si = sin(c.z)
    v.x.addAssign(q.x.mul(co).sub(q.y.mul(si))); v.y.addAssign(q.x.mul(si).add(q.y.mul(co)))
    return cameraProjectionMatrix.mul(v)
  })()
  const st = varying(positionGeometry.xy)
  const tint = varying(mix(vec4(was.xyz, 1), vec4(c.x.floor().div(1023), c.x.fract().div(0.999), c.y, 1), learned))
  m.colorNode = tint.rgb
  m.opacityNode = exp(dot(st, st).mul(-4.4)).sub(0.0122).max(0).mul(1.25).min(1).mul(fade)
  const mesh = new T.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 6

  const key = new Uint16Array(n), count = new Uint32Array(65537), lastEye = new T.Vector3(1e9, 0, 0); let lastForm = -1
  return {
    mesh, count: n, corner: [width / 2 * (eye - 24) / eye, -high / 2 * (eye - 24) / eye, 24],
    update(cam, f, opacity, retrained) {
      mesh.visible = opacity > 0.002; if (!mesh.visible) return
      form.value = f; tuned.value = retrained; fade.value = opacity; origin.value.copy(mesh.position)
      if (lastEye.distanceToSquared(cam.position) < 0.02 && Math.abs(f - lastForm) < 0.002) return
      lastEye.copy(cam.position); lastForm = f
      const e = cam.matrixWorldInverse.elements, o = mesh.position, zx = e[2], zy = e[6], zz = e[10], z0 = e[14] + zx * o.x + zy * o.y + zz * o.z
      count.fill(0)
      for (let j = 0; j < n; j++) {
        let q = Math.min(1, Math.max(0, f * 1.6 - B[j * 4 + 3] * 0.6)); q = q * q * (3 - 2 * q)
        const x = start[j * 3] + (centre[j * 3] - start[j * 3]) * q, y = start[j * 3 + 1] + (centre[j * 3 + 1] - start[j * 3 + 1]) * q, z = start[j * 3 + 2] + (centre[j * 3 + 2] - start[j * 3 + 2]) * q
        const d = zx * x + zy * y + zz * z + z0             // view-space z, more negative is farther
        count[(key[j] = Math.min(65535, Math.max(0, (d + 420) * 150 | 0))) + 1]++
      }
      for (let j = 0; j < 65536; j++) count[j + 1] += count[j]
      for (let j = 0; j < n; j++) order[count[key[j]]++] = j
      attr.needsUpdate = true
    },
  }
}
