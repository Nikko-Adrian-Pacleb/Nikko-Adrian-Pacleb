// Shared look of the 3D world: colours, sky, haze, and the window material that
// every building uses. Flat colours only, like the 2022 skyline drawing.
import * as T from '../../vendor/three.js'
const {
  uniform, attribute, Fn, vec2, vec3, vec4, float, positionGeometry, normalGeometry, positionWorld,
  cameraPosition, normalize, length, dot, mix, smoothstep, step, abs, max, min, floor, fract, sin,
  varying, exp, fwidth, pow, sign, screenUV,
} = T.TSL

const col = (hex) => uniform(new T.Color(hex))
export const U = {
  horizon: col('#b51d1d'), zenith: col('#7c1010'), building: col('#0e0a0a'), on: col('#ffffff'), off: col('#2a1414'),
  moon: col('#c72626'), moonDir: uniform(new T.Vector3(-0.62, 0.2, -0.75).normalize()), moonSize: uniform(0.985),
  haze: uniform(0.0026), lit: uniform(0.4),
  ray: uniform(new T.Vector3(0, 0, -1)), torch: uniform(1), torchSize: uniform(0.07),
  rise: uniform(0), time: uniform(0),
  hush: uniform(new T.Vector4(1, 0, 0, 0)),   // switches windows off behind the text: direction (x, y), edge, strength
  scanC: uniform(new T.Vector3(0, 0, -282)), scanR: uniform(0), scan: uniform(0), scanColor: col('#ff5a4a'),
}

export const hash21 = Fn(([p]) => {
  const q = fract(vec3(p.x, p.y, p.x).mul(0.1031)).toVar()
  q.addAssign(dot(q, q.yzx.add(33.33)))
  return fract(q.x.add(q.y).mul(q.z))
})

const skyBase = Fn(([dir]) => mix(U.horizon, U.zenith, smoothstep(0.0, 0.62, dir.y)))

export const sky = Fn(([dir]) => {
  const d = dot(dir, U.moonDir)
  const aa = fwidth(d)
  return mix(skyBase(dir), U.moon, smoothstep(U.moonSize.sub(aa), U.moonSize.add(aa), d))
})

// Far things sink into the sky colour, which is what separates the layers.
export const aerial = Fn(([c, p]) => {
  const v = p.sub(cameraPosition)
  const d = length(v)
  const f = float(1).sub(exp(pow(d.mul(U.haze), 2).negate()))
  return mix(c, skyBase(vec3(0, max(v.y.div(d), 0), 0)), f)
})

export const quiet = Fn(() => mix(float(1), smoothstep(U.hush.z.sub(0.14), U.hush.z.add(0.06), dot(screenUV, U.hush.xy)), U.hush.w))

const scanLight = Fn(([p]) => {
  const d = length(p.xz.sub(U.scanC.xz))
  const behind = U.scanR.sub(d)
  const ring = exp(pow(behind.div(3.5), 2).negate())
  const trail = step(0, behind).mul(exp(behind.div(-90)))
  const lines = smoothstep(0.75, 0.95, abs(fract(p.y.mul(0.5).add(d.mul(0.02))).sub(0.5).mul(2)))
  return ring.add(trail.mul(lines).mul(0.8)).mul(U.scan)
})

export function makeSky() {
  const m = new T.MeshBasicNodeMaterial({ side: T.BackSide, depthWrite: false, depthTest: false })
  m.colorNode = sky(normalize(positionWorld.sub(cameraPosition)))
  const s = new T.Mesh(new T.SphereGeometry(500, 48, 32), m)
  s.renderOrder = -10
  s.frustumCulled = false
  return s
}

export function makeGround() {
  const m = new T.MeshBasicNodeMaterial()
  const p = positionWorld
  m.colorNode = aerial(U.building.mul(0.8).add(U.scanColor.mul(scanLight(p))), p)
  const g = new T.Mesh(new T.PlaneGeometry(6000, 6000).rotateX(-Math.PI / 2), m)
  return g
}

export const CELL = { w: 2.6, h: 2.1 }

// One material for every building. Windows are drawn in the shader, so a window
// costs nothing, and each one knows how far it is from the pointer.
export function windowMaterial({ growFrom = null } = {}) {
  const size = attribute('aSize', 'vec3'), off = attribute('aOff', 'vec3'), look = attribute('aLook', 'vec3') // seed, lit, delay
  const m = new T.MeshBasicNodeMaterial()
  const local = positionGeometry.mul(size)
  const grow = growFrom ? smoothstep(0, 1, U.rise.mul(1.7).sub(look.z.mul(0.7))) : float(1)
  m.positionNode = local.mul(vec3(1, grow, 1)).add(off)

  m.colorNode = Fn(() => {
    const lp = varying(local), n = varying(normalGeometry), sz = varying(size), of = varying(off), lk = varying(look)
    const isX = step(0.5, abs(n.x)), isTop = step(0.5, abs(n.y))
    const halfU = mix(sz.x, sz.z, isX).mul(0.5)
    const u = mix(lp.x, lp.z, isX).add(halfU)
    const st = vec2(u.div(CELL.w), lp.y.div(CELL.h))
    const fw = max(fwidth(st), vec2(0.0001))
    const id = floor(st), f = fract(st)
    const e = min(f, float(1).sub(f))
    const r = smoothstep(vec2(0.15, 0.24).sub(fw.mul(0.6)), vec2(0.15, 0.24).add(fw.mul(0.6)), e)
    const pane = mix(r.x.mul(r.y), float(0.364), smoothstep(0.35, 0.9, max(fw.x, fw.y))).mul(float(1).sub(isTop))

    const h = hash21(id.add(vec2(lk.x.mul(91.7).add(isX.mul(17)).add(sign(n.x.add(n.z)).mul(5)), lk.x.mul(37.3))))
    const slow = hash21(id.add(vec2(floor(U.time.mul(0.12).add(h.mul(9))), lk.x.mul(53))))
    const calm = quiet()
    const lit = step(slow, U.lit.mul(lk.y)).mul(step(h.mul(0.97).add(0.02), calm))

    const cu = id.x.add(0.5).mul(CELL.w).sub(halfU), cy = id.y.add(0.5).mul(CELL.h)
    const centre = vec3(mix(cu, lp.x, isX), cy, mix(lp.z, cu, isX)).add(of)
    const away = float(1).sub(dot(normalize(centre.sub(cameraPosition)), U.ray))
    const reach = U.torchSize.mul(U.torchSize).mul(0.5)
    const torch = smoothstep(reach, reach.mul(0.35), away.add(h.mul(reach).mul(0.5))).mul(U.torch).mul(calm)

    const wall = U.building.mul(mix(float(1), float(1.9), isX)).add(U.building.mul(isTop).mul(1.6))
    const glass = mix(U.off, U.on, max(lit, torch))
    const c = mix(wall, glass, pane).add(U.scanColor.mul(scanLight(positionWorld)))
    return aerial(c, positionWorld)
  })()
  return m
}

export function boxes(list, material) {
  const base = new T.BoxGeometry(1, 1, 1).translate(0, 0.5, 0)
  const g = new T.InstancedBufferGeometry()
  g.index = base.index
  g.setAttribute('position', base.attributes.position)
  g.setAttribute('normal', base.attributes.normal)
  const put = (name, fn) => g.setAttribute(name, new T.InstancedBufferAttribute(new Float32Array(list.flatMap(fn)), 3))
  put('aSize', (b) => b.size); put('aOff', (b) => b.at); put('aLook', (b) => [b.seed, b.lit ?? 1, b.delay ?? 0])
  g.instanceCount = list.length
  const mesh = new T.Mesh(g, material)
  mesh.frustumCulled = false
  return mesh
}

export function rng(seed) {
  let a = seed >>> 0
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}

// The city: a loose grid with clearings for the monogram, the big facade and the camera.
export function makeCity(small) {
  const R = rng(2022), list = []
  const step = 27, reach = small ? 9 : 14
  for (let gx = -reach; gx <= reach; gx++) for (let gz = -22; gz <= (small ? 6 : 8); gz++) {
    const x = gx * step + (R() - 0.5) * 5, z = gz * step - 12 + (R() - 0.5) * 5
    const nx = 5 + Math.floor(R() * 4), nz = 5 + Math.floor(R() * 4)
    let ny = 6 + Math.floor(38 * Math.pow(R(), 2.6))
    const toMark = Math.hypot(x + 25, z + 25)
    if (toMark < 60) continue                                              // plaza
    const az = Math.atan2(x + 14, z + 14)
    if (z > -20 && x > -40 && az > 0.02 && az < 1.45) { if (toMark > 150) continue; ny = 2 + Math.floor(R() * 4) } // hero view
    if (Math.abs(x) < 66 && z < -40 && z > -330) { if (z < -236) continue; ny = 2 + Math.floor(R() * 5) } // facade view
    if (toMark > 60 && toMark < 130) ny = Math.min(ny, 20)
    list.push({ at: [x, 0, z], size: [nx * CELL.w, ny * CELL.h, nz * CELL.w], seed: R(), lit: 0.4 + R() * 1.1, delay: Math.min(1, toMark / 480) })
  }
  list.push({ at: [-25, 0, -25], size: [26 * CELL.w, 6 * CELL.h, 26 * CELL.w], seed: 0.42, lit: 1, delay: 0 }) // under the monogram
  return boxes(list, windowMaterial({ growFrom: true }))
}
