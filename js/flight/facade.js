// A tower whose 80 x 90 windows are a screen. Each window is one pixel.
import * as T from '../../vendor/three.js'
import { U, boxes, windowMaterial, hash21 } from './world.js'
const { texture, uv, vec2, vec3, float, floor, fract, min, mix, max, smoothstep, fwidth, cameraPosition, normalize, dot, uniform } = T.TSL

const W = 80, H = 90, CW = 1.2, CH = 1
export const FACADE_Z = -260
const RED = '#f00', WHITE = '#fff'

const lerp = (a, b, k) => a + (b - a) * k
const ease = (k) => k * k * (3 - 2 * k)

function rect(c, x, y, w, h, fill = WHITE) { c.fillStyle = fill; c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)) }
function frame(c, x, y, w, h, col = WHITE) { rect(c, x, y, w, 1, col); rect(c, x, y + h - 1, w, 1, col); rect(c, x, y, 1, h, col); rect(c, x + w - 1, y, 1, h, col) }

const pictures = {
  portrait(c, t, img) { if (img) c.drawImage(img, 0, 0) },

  // Three nested gimbals: what is inside an inertial sensor test, more or less.
  gyro(c, t) {
    c.lineWidth = 2.4
    const ring = (r, a, b, col) => {
      c.beginPath()
      for (let i = 0; i <= 64; i++) {
        const k = i / 64 * Math.PI * 2, x = Math.cos(k) * r, y = Math.sin(k) * r
        const y1 = y * Math.cos(a), z1 = y * Math.sin(a), x1 = x * Math.cos(b) + z1 * Math.sin(b)
        c.lineTo(40 + x1 / CW, 45 + y1)
      }
      c.strokeStyle = col; c.stroke()
    }
    ring(42, 0, t * 0.5, WHITE); ring(33, t * 0.8, 0.6, WHITE); ring(24, 1.1 + t * 0.35, t * 1.1, RED)
    c.fillStyle = WHITE; c.beginPath(); c.ellipse(40, 45, 8 / CW, 8, 0, 0, 7); c.fill()
    c.save(); c.translate(40, 45); c.rotate(Math.sin(t * 0.7) * 0.5); rect(c, -1, -56, 2, 112); c.restore()
  },

  // Parcels pass a red scan line and come out labelled.
  parcels(c, t) {
    for (let row = 0; row < 3; row++) {
      const y = 8 + row * 28, dir = row % 2 ? -1 : 1
      rect(c, 0, y + 21, W, 1)
      for (let k = -1; k < 5; k++) {
        const x = ((k * 22 + dir * t * 9) % 110 + 110) % 110 - 18
        const done = dir > 0 ? x + 8 > 40 : x + 8 < 40
        const w = 16, h = 15 + ((k + row + 9) % 3) * 2, top = y + 21 - h
        if (done) { rect(c, x, top, w, h); rect(c, x + 3, top + 4, 7, 1, '#000'); rect(c, x + 3, top + 6, 10, 1, '#000'); rect(c, x + 3, top + 8, 5, 1, '#000') }
        else { frame(c, x, top, w, h); rect(c, x + w / 2 - 1, top, 2, 5) }
      }
    }
    rect(c, 39, 0, 2, H, RED)
  },

  // An app window whose blocks keep rearranging themselves.
  layout(c, t) {
    frame(c, 4, 8, 72, 74); rect(c, 4, 8, 72, 6); [8, 12, 16].forEach((x) => rect(c, x, 10, 2, 2, '#000'))
    const L = [
      [[8, 18, 20, 60], [32, 18, 40, 26], [32, 48, 18, 30], [54, 48, 18, 30]],
      [[8, 18, 64, 18], [8, 40, 30, 38], [42, 40, 30, 17], [42, 61, 30, 17]],
      [[8, 18, 30, 28], [42, 18, 30, 28], [8, 50, 46, 28], [58, 50, 14, 28]],
    ]
    const p = t * 0.38, i = Math.floor(p) % 3, k = ease(Math.min(1, (p % 1) * 2.2))
    L[i].forEach((a, n) => {
      const b = L[(i + 1) % 3][n], r = a.map((v, j) => lerp(v, b[j], k))
      if (n === 1) { rect(c, ...r, RED) } else frame(c, ...r)
      if (n === 0) for (let y = 4; y < r[3] - 3; y += 4) rect(c, r[0] + 3, r[1] + y, (r[2] - 6) * (0.55 + 0.45 * Math.sin(y * 3)), 1)
      if (n === 2) for (let x = 3; x < r[2] - 3; x += 4) { const h = (r[3] - 6) * (0.35 + 0.6 * Math.abs(Math.sin(x + t * 0.8))); rect(c, r[0] + x, r[1] + r[3] - 3 - h, 2, h) }
    })
  },

  // The research boat, reaching across the bay.
  sailboat(c, t) {
    c.save(); c.translate(40, 56 + Math.sin(t * 1.3) * 1.6); c.rotate(Math.sin(t * 0.9) * 0.07 - 0.05); c.scale(1 / CW, 1)
    c.fillStyle = WHITE; c.beginPath(); c.moveTo(2, -50); c.quadraticCurveTo(34, -24, 30, -5); c.lineTo(2, -5); c.fill()
    c.fillStyle = RED; c.beginPath(); c.moveTo(-2, -42); c.quadraticCurveTo(-18, -20, -28, -5); c.lineTo(-2, -5); c.fill()
    c.fillStyle = WHITE; c.fillRect(-1, -54, 2, 54); c.beginPath(); c.moveTo(-34, 0); c.lineTo(36, 0); c.lineTo(26, 11); c.lineTo(-26, 11); c.fill()
    c.fillRect(-27, -8, 1.5, 8); c.strokeStyle = WHITE; c.lineWidth = 1.2
    const p = (t * 0.6) % 1; for (let i = 0; i < 3; i++) { c.globalAlpha = 1 - (p + i) / 3; c.beginPath(); c.arc(-26, -8, 4 + (p + i) * 5, -2.4, -0.7); c.stroke() }
    c.restore()
    for (let r = 0; r < 4; r++) for (let x = 0; x < W; x++) {
      const y = 66 + r * 6 + Math.sin(x * 0.22 + t * (1.6 - r * 0.2) + r * 1.7) * 2
      if ((x + r * 7) % 11 < 8) rect(c, x, y, 1, r ? 1 : 2)
    }
  },

  // A rover on red ground.
  rover(c, t) {
    const g = (x) => 68 + Math.sin(x * 0.07 + 1) * 3 + Math.sin(x * 0.19) * 1.6, s = t * 6
    for (let i = 0; i < 26; i++) { const x = (i * 37.7) % 80, y = (i * 23.3) % 36; if ((i + Math.floor(t * 1.5)) % 7) rect(c, x, y, 1, 1) }
    for (let x = 0; x < W; x++) { const y = g(x + s); rect(c, x, y, 1, H - y, RED) }
    for (let i = 0; i < 7; i++) { const x = ((i * 29 - s) % 116 + 116) % 116 - 10; rect(c, x, g(x + s) + 6 + (i % 3) * 4, 5 + (i % 3) * 2, 2, '#000') }
    const wx = [22, 36, 52], wy = wx.map((x) => g(x + s) - 5), mid = (wy[0] + wy[2]) / 2, tilt = Math.atan2(wy[2] - wy[0], 30)
    c.strokeStyle = WHITE; c.lineWidth = 1.6; c.beginPath(); c.moveTo(wx[0], wy[0]); c.lineTo(30, mid - 7); c.lineTo(wx[1], wy[1]); c.moveTo(30, mid - 7); c.lineTo(43, mid - 10); c.lineTo(wx[2], wy[2]); c.stroke()
    wx.forEach((x, i) => { c.fillStyle = WHITE; c.beginPath(); c.ellipse(x, wy[i], 5 / CW, 5, 0, 0, 7); c.fill(); c.fillStyle = '#000'; c.beginPath(); c.ellipse(x, wy[i], 1.6, 1.8, 0, 0, 7); c.fill() })
    c.save(); c.translate(38, mid - 12); c.rotate(tilt)
    rect(c, -18, -9, 36, 9); rect(c, -21, -11, 40, 2); rect(c, 12, -30, 2, 20); rect(c, 7, -36, 13, 6); rect(c, 16, -34, 2, 2, RED); rect(c, -17, -20, 1, 9)
    c.strokeStyle = WHITE; c.lineWidth = 1.5; c.beginPath(); c.moveTo(17, -6); c.lineTo(27, -11 + Math.sin(t) * 2); c.lineTo(32, -2 + Math.sin(t) * 3); c.stroke()
    c.restore()
  },
}
export const pictureNames = ['portrait', 'gyro', 'parcels', 'layout', 'sailboat', 'rover']

export function makeFacade(portraitUrl) {
  const data = new Uint8Array(W * H * 4), tex = new T.DataTexture(data, W, H, T.RGBAFormat, T.UnsignedByteType)
  tex.magFilter = tex.minFilter = T.NearestFilter; tex.flipY = false
  const power = uniform(0), aimed = uniform(0)
  const m = new T.MeshBasicNodeMaterial()
  const st = uv().mul(vec2(W, H)), id = floor(st), f = fract(st), fw = max(fwidth(st), vec2(0.0001))
  const px = texture(tex, vec2(id.x.add(0.5).div(W), float(1).sub(id.y.add(0.5).div(H))))
  const e = min(f, float(1).sub(f)), r = smoothstep(vec2(0.13, 0.17).sub(fw.mul(0.6)), vec2(0.13, 0.17).add(fw.mul(0.6)), e)
  const pane = mix(r.x.mul(r.y), float(0.5), smoothstep(0.35, 0.9, max(fw.x, fw.y)))
  const centre = vec3(id.x.add(0.5).mul(CW).sub(W * CW / 2), id.y.add(0.5).mul(CH).add(6), float(FACADE_Z))
  const reach = U.torchSize.mul(U.torchSize).mul(0.5)
  const away = float(1).sub(dot(normalize(centre.sub(cameraPosition)), U.ray)).add(hash21(id).mul(reach).mul(0.6))
  const torch = smoothstep(reach, reach.mul(0.3), away).mul(aimed).mul(0.2)
  const crimson = vec3(0.86, 0.02, 0.02)
  const glass = mix(U.off, U.on, max(px.r.mul(power), torch)).add(crimson.mul(px.g).mul(power))
  m.colorNode = mix(U.building, glass, pane)                 // no haze: this one has to stay crisp
  const face = new T.Mesh(new T.PlaneGeometry(W * CW, H * CH), m)
  face.position.set(0, 6 + H * CH / 2, FACADE_Z + 0.06)

  const body = boxes([{ at: [0, 0, FACADE_Z - 20], size: [100.2, 100, 40], seed: 0.3, lit: 0 }], windowMaterial())
  const group = new T.Group(); group.add(body, face)

  const cv = Object.assign(document.createElement('canvas'), { width: W, height: H })
  const c = cv.getContext('2d', { willReadFrequently: true })
  const order = Float32Array.from({ length: W * H }, (_, i) => { const n = Math.sin(i * 12.9898) * 43758.5453; return 0.55 * (n - Math.floor(n)) + 0.45 * (1 - (i / W | 0) / H) })
  let portrait = null
  const img = new Image(); img.onload = () => { portrait = img }; img.src = portraitUrl

  const read = (i, t) => {
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.fillStyle = '#000'; c.fillRect(0, 0, W, H)
    if (pictures[pictureNames[i]]) pictures[pictureNames[i]](c, t, portrait)
    return c.getImageData(0, 0, W, H).data
  }
  let last = -1, lastPos = -1
  return {
    group, aimed,
    // pos: 0 portrait, 1 gyro ... fractions flip windows one by one. on: overall brightness
    update(pos, on, t) {
      power.value = on
      group.visible = true
      if (on <= 0.001 || t - last < 1 / 24 && t >= last && Math.abs(pos - lastPos) < 0.3) return
      last = t; lastPos = pos
      const i = Math.floor(pos), k = pos - i, a = read(i, t), b = k > 0.001 ? read(Math.min(i + 1, pictureNames.length - 1), t) : a
      for (let n = 0; n < W * H; n++) {
        const s = k * 1.25 > order[n] ? b : a, q = n * 4, red = s[q] - s[q + 1]
        const flick = Math.abs(k * 1.25 - order[n]) < 0.05 && k > 0.001 ? 255 : 0
        data[q] = Math.max(s[q + 1], flick); data[q + 1] = red > 0 ? red : 0; data[q + 3] = 255
      }
      tex.needsUpdate = true
    },
  }
}
