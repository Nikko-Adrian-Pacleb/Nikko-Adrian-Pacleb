// A photo rebuilt as Gaussian splats: soft oriented blobs that must be drawn back
// to front, which is the sorting problem behind the CS 184 project.
import * as T from '../../vendor/three.js'
const { attribute, uniform, Fn, vec2, vec4, float, ivec2, int, textureLoad, positionGeometry, cameraProjectionMatrix, cameraViewMatrix, mix, smoothstep, exp, dot, varying, cos, sin, clamp } = T.TSL

const TW = 192
const load = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src })

// Quadtree over the photo: flat areas become one big blob, detail becomes many small ones.
function fit(img, limit) {
  const W = 384, H = 512, c = Object.assign(document.createElement('canvas'), { width: W, height: H }), x = c.getContext('2d', { willReadFrequently: true })
  x.drawImage(img, 0, 0, W, H)
  const px = x.getImageData(0, 0, W, H).data, sat = [0, 1, 2, 3].map(() => new Float64Array((W + 1) * (H + 1)))
  const lum = new Float32Array(W * H)
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const p = (j * W + i) * 4, l = px[p] * 0.3 + px[p + 1] * 0.59 + px[p + 2] * 0.11; lum[j * W + i] = l
    const v = [px[p], px[p + 1], px[p + 2], l * l], q = (j + 1) * (W + 1) + i + 1
    sat.forEach((s, k) => { s[q] = v[k] + s[q - 1] + s[q - W - 1] - s[q - W - 2] })
  }
  const sum = (s, a, b, w, h) => s[(b + h) * (W + 1) + a + w] - s[b * (W + 1) + a + w] - s[(b + h) * (W + 1) + a] + s[b * (W + 1) + a]
  const out = []
  const visit = (a, b, s) => {
    const n = s * s, r = sum(sat[0], a, b, s, s) / n, g = sum(sat[1], a, b, s, s) / n, bl = sum(sat[2], a, b, s, s) / n
    const l = r * 0.3 + g * 0.59 + bl * 0.11, v = sum(sat[3], a, b, s, s) / n - l * l
    if (s > limit && (v > 46 || s > 32)) { const h = s / 2; visit(a, b, h); visit(a + h, b, h); visit(a, b + h, h); visit(a + h, b + h, h); return }
    const cx = Math.min(W - 2, Math.max(1, a + s / 2 | 0)), cy = Math.min(H - 2, Math.max(1, b + s / 2 | 0)), q = cy * W + cx
    const gx = lum[q + 1] - lum[q - 1], gy = lum[q + W] - lum[q - W], e = Math.hypot(gx, gy)
    out.push({ x: (a + s / 2) / W, y: (b + s / 2) / H, s: s / W, r, g, b: bl, turn: Math.atan2(-gx, gy) * -1, long: 1 + Math.min(1, e / 60) * 0.7 })
  }
  // the sky hidden by the tower and the trees, so that nothing shows through when the camera moves
  for (let j = 0; j < 13; j++) {
    const y = 0.02 + j * 0.048, q = (Math.floor(y * H) * W + Math.floor(W * 0.64)) * 4
    if (px[q + 2] > px[q] * 1.35) for (let i = 0; i < 21; i++) out.push({ x: 0.02 + i * 0.048, y, s: 0.062, r: px[q], g: px[q + 1], b: px[q + 2], turn: 0, long: 1, back: 1 })
  }
  for (let b = 0; b < H; b += 64) for (let a = 0; a < W; a += 64) visit(a, b, 64)
  return out
}

export async function makeSplats(url, small) {
  const list = fit(await load(url), small ? 4 : 3), n = list.length, rows = Math.ceil(n / TW)
  const mk = () => new Float32Array(TW * rows * 4), A = mk(), B = mk(), C = mk()
  const width = 60, high = 80, eye = 118, color = new T.Color()
  let s = 7; const R = () => (s = (s * 16807) % 2147483647) / 2147483647
  const centre = new Float32Array(n * 3), start = new Float32Array(n * 3)
  list.forEach((p, i) => {
    // Rough depth: sky far back, the tower in the middle, trees nearer at the edges and the bottom.
    const blue = p.b > p.r * 1.35 && p.y < 0.75, tower = Math.abs(p.x - 0.5) < 0.085 && p.y > 0.07 && p.y < 0.9 && !blue
    const depth = p.back ? -54 : blue ? -46 : tower ? 0 : (p.y > 0.86 ? 26 * (p.y - 0.8) * 5 : Math.abs(p.x - 0.5) * 34 - 8) + (R() - 0.5) * 5
    const k = (eye - depth) / eye                        // scale so that it lines up from the home view
    const x = (p.x - 0.5) * width * k, y = (0.5 - p.y) * high * k
    centre.set([x, y, depth], i * 3)
    const th = R() * 6.283, rad = 14 + R() * 52, yy = (R() - 0.5) * 92
    start.set([Math.cos(th) * rad, yy, Math.sin(th) * rad * 0.8 - 10], i * 3)
    A.set([x, y, depth, p.s * width * k * 0.62], i * 4)
    B.set([start[i * 3], start[i * 3 + 1], start[i * 3 + 2], (1 - p.y) * 0.55 + R() * 0.45], i * 4)
    color.setRGB(p.r / 255, p.g / 255, p.b / 255, T.SRGBColorSpace)
    C.set([Math.round(color.r * 1023) + color.g * 0.999, color.b, p.turn, p.long], i * 4)
  })
  const tex = (d) => { const t = new T.DataTexture(d, TW, rows, T.RGBAFormat, T.FloatType); t.needsUpdate = true; return t }
  const tA = tex(A), tB = tex(B), tC = tex(C)

  const g = new T.InstancedBufferGeometry(), quad = new T.PlaneGeometry(2, 2)
  g.index = quad.index; g.setAttribute('position', quad.attributes.position)
  const order = new Float32Array(n).map((_, i) => i), attr = new T.InstancedBufferAttribute(order, 1); attr.setUsage(T.DynamicDrawUsage)
  g.setAttribute('aIdx', attr); g.instanceCount = n

  const form = uniform(0), fade = uniform(1), origin = uniform(new T.Vector3())
  const m = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, depthTest: false })
  const i = int(attribute('aIdx', 'float').add(0.5)), at = ivec2(i.mod(TW), i.div(TW))
  const a = textureLoad(tA, at), b = textureLoad(tB, at), c = textureLoad(tC, at)
  const k = smoothstep(0, 1, clamp(form.mul(1.6).sub(b.w.mul(0.6)), 0, 1))
  m.vertexNode = Fn(() => {
    const p = mix(b.xyz, a.xyz, k).add(origin)
    const v = cameraViewMatrix.mul(vec4(p, 1)).toVar()
    const q = positionGeometry.xy.mul(2.75).mul(vec2(c.w, float(1).div(c.w))).mul(a.w).mul(mix(float(0.5), float(1), k))
    const co = cos(c.z), si = sin(c.z)
    v.x.addAssign(q.x.mul(co).sub(q.y.mul(si))); v.y.addAssign(q.x.mul(si).add(q.y.mul(co)))
    return cameraProjectionMatrix.mul(v)
  })()
  const st = varying(positionGeometry.xy)
  const tint = varying(vec4(c.x.floor().div(1023), c.x.fract().div(0.999), c.y, 1))
  m.colorNode = tint.rgb
  m.opacityNode = exp(dot(st, st).mul(-4.4)).sub(0.0122).max(0).mul(1.25).min(1).mul(fade)
  const mesh = new T.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 6

  const key = new Uint16Array(n), count = new Uint32Array(65537), lastEye = new T.Vector3(1e9, 0, 0); let lastForm = -1
  return {
    mesh, count: n,
    update(cam, f, opacity) {
      mesh.visible = opacity > 0.002; if (!mesh.visible) return
      form.value = f; fade.value = opacity; origin.value.copy(mesh.position)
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
