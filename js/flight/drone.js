// Project Orama. The four arms are the team's generative-design part, converted
// from the STEP file in the project repository. Everything else is modelled here.
import * as T from '../../vendor/three.js'
import { U } from './world.js'
const { uniform, attribute, normalWorld, positionWorld, vec3, float, dot, mix, step, smoothstep, varying, normalize, cameraPosition, instanceIndex, fract, floor, abs, max } = T.TSL

export const skin = {
  light: uniform(new T.Color('#fbf6f2')), dark: uniform(new T.Color('#1a1112')), accent: uniform(new T.Color('#d11f1f')),
  sun: uniform(new T.Vector3(0.45, 0.8, 0.4).normalize()),
}

// Three flat tones, no smooth shading.
function cel(base, back = 0.42) {
  const m = new T.MeshBasicNodeMaterial({ side: T.DoubleSide })
  const d = dot(normalize(normalWorld), skin.sun)
  const tone = mix(float(back), mix(float(0.72), float(1), step(0.42, d)), step(-0.05, d))
  m.colorNode = base.mul(tone)
  return m
}

const cyl = (r, h, n = 28, r2 = r) => new T.CylinderGeometry(r2, r, h, n)
const box = (w, h, d) => new T.BoxGeometry(w, h, d)
const at = (g, x, y, z, ry = 0) => (g.index ? g.toNonIndexed() : g).rotateY(ry).translate(x, y, z)
function plate(half, cut, h) {                           // octagonal deck with four corner holes
  const s = new T.Shape(), a = half, b = half - cut
  ;[[a, b], [b, a], [-b, a], [-a, b], [-a, -b], [-b, -a], [b, -a], [a, -b]].forEach(([x, y], i) => s[i ? 'lineTo' : 'moveTo'](x, y))
  for (const [x, y] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) { const p = new T.Path(); p.absarc(x * (b - 1), y * (b - 1), 1.7, 0, 7); s.holes.push(p) }
  const slot = new T.Path(); slot.absellipse(0, 0, half * 0.34, half * 0.16, 0, 7); s.holes.push(slot)
  return new T.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 10 }).rotateX(-Math.PI / 2)
}
const merge = (list) => T.mergeGeometries(list.map((g) => { g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); return g }))

const C = 88                                            // motor offset from the centre, mm
export async function makeDrone(url) {
  const raw = await (await fetch(url)).json()
  const arm = new T.BufferGeometry()
  arm.setAttribute('position', new T.Float32BufferAttribute(raw.p.map((v) => v * raw.unit), 3)); arm.setIndex(raw.i)
  arm.computeVertexNormals(); arm.rotateX(-Math.PI / 2)  // CAD z is up, and y becomes -z
  // after the turn the arm points to (+x, -z), motor pad at about (103, 0, -80)

  const root = new T.Group(), parts = {}
  const add = (name, mesh, open) => { const g = parts[name] ??= Object.assign(new T.Group(), { userData: { open } }); g.add(mesh); if (!g.parent) root.add(g); return g }
  const white = cel(skin.light), black = cel(skin.dark, 0.6), red = cel(skin.accent)
  const M = (mat, ...g) => new T.Mesh(merge(g), mat)

  const props = []
  const blade = () => { const s = new T.Shape(); s.moveTo(0, -2.2); s.quadraticCurveTo(26, -8.5, 62, -2); s.quadraticCurveTo(64, 0, 62, 2); s.quadraticCurveTo(28, 6, 0, 2.2); return new T.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }).rotateX(-Math.PI / 2 + 0.16) }
  const discMat = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide })
  discMat.colorNode = skin.light; discMat.opacityNode = float(0.16)
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2, name = 'arm' + i, open = new T.Vector3(1, 0, -0.8).applyAxisAngle(new T.Vector3(0, 1, 0), a).multiplyScalar(46)
    const holder = new T.Group(); holder.rotation.y = a
    holder.add(new T.Mesh(arm, white))
    const motor = M(black, at(cyl(13.5, 3, 32), 103, 1.4, -80), at(cyl(12, 13, 32), 103, 10, -80), at(cyl(3, 8, 12), 103, 20, -80))
    const bell = M(red, at(cyl(13.6, 4, 32), 103, 9, -80))
    const prop = new T.Group(); prop.position.set(103, 22, -80)
    prop.add(M(black, at(blade(), 0, 0, 0), at(blade(), 0, 0, 0, Math.PI), at(cyl(4.5, 4, 16), 0, 1, 0)))
    const disc = new T.Mesh(new T.CircleGeometry(63, 48).rotateX(-Math.PI / 2), discMat); disc.position.y = 1.2; prop.add(disc)
    props.push(prop); holder.add(motor, bell, prop)
    add(name, holder, open)
  }
  add('main', M(black, at(plate(52, 16, 3), 0, 0, 0)), new T.Vector3(0, 6, 0))
  add('main', M(black, at(plate(52, 16, 3), 0, -33, 0)), null)
  const legs = [[1, 1], [-1, 1], [-1, -1], [1, -1]]
  add('main', M(white, ...legs.map(([x, z]) => at(cyl(2, 30, 6), x * 35, -15, z * 35))), null)

  add('power', M(red, at(box(74, 20, 36), 0, -46, 0)), new T.Vector3(0, -54, 0))
  add('power', M(black, at(box(8, 21, 37), -20, -46, 0), at(box(8, 21, 37), 20, -46, 0), at(cyl(2.4, 22, 8), 40, -44, 8), at(cyl(2.4, 22, 8), 40, -44, -8)), null)

  add('control', M(black, at(plate(44, 14, 2.4), 0, 24, 0), ...legs.map(([x, z]) => at(cyl(1.8, 22, 6), x * 28, 13, z * 28))), new T.Vector3(0, 30, 0))
  add('control', M(red, at(box(45, 2, 18), 0, 29, 14)), null)
  add('control', M(white, at(box(8, 2, 8), 4, 31, 14), at(box(7, 3, 8), -20, 31, 14), at(box(16, 1.6, 21), 6, 28.4, -16)), null)

  add('pi', M(red, at(box(85, 2, 56), 0, 42, 0)), new T.Vector3(0, 60, 0))
  add('pi', M(white, at(box(16, 13, 21), 36, 50, 14), at(box(16, 13, 13), 36, 50, -4), at(box(16, 13, 13), 36, 50, -20), at(box(15, 2, 15), -8, 44, 0)), null)
  add('pi', M(black, at(box(11, 2, 11), 14, 44, 12), at(box(50, 5, 5), -12, 45, -24), at(cyl(1.8, 16, 6), 38, 34, 24), at(cyl(1.8, 16, 6), -38, 34, 24), at(cyl(1.8, 16, 6), 38, 34, -24), at(cyl(1.8, 16, 6), -38, 34, -24)), null)

  add('lidar', M(black, at(plate(34, 10, 2.4), 0, 64, 0), at(cyl(19, 12, 40), 0, 72, 0)), new T.Vector3(0, 92, 0))
  const puck = new T.Group(); puck.add(M(white, at(cyl(18, 11, 40), 0, 85, 0)), M(red, at(box(3, 7, 14), 17.4, 85, 0)))
  add('lidar', puck, null)

  add('tof', M(white, ...legs.map(([x, z], i) => at(box(18, 11, 3), 0, -20, 54, i * Math.PI / 2))), new T.Vector3(0, -22, 0))
  add('tof', M(red, ...legs.map((_, i) => at(box(5, 4, 1.4), 0, -20, 56, i * Math.PI / 2))), null)

  root.scale.setScalar(0.105)
  const anchors = { arm0: [70, 0, -52], pi: [42, 44, 28], control: [-22, 30, 23], lidar: [18, 85, 0], tof: [0, -20, 56], power: [-37, -46, 18] }

  // one light mesh for the afterimages
  const keep = []
  root.updateMatrixWorld(true)
  const inv = new T.Matrix4().copy(root.matrixWorld).invert()
  root.traverse((o) => { if (o.isMesh && o.material !== discMat) { const g = o.geometry.clone(); g.applyMatrix4(new T.Matrix4().multiplyMatrices(inv, o.matrixWorld)); keep.push(g) } })
  const ghostGeo = merge(keep)

  return {
    root, parts, anchors, ghostGeo,
    update(open, spin) {
      for (const g of Object.values(parts)) if (g.userData.open) g.position.copy(g.userData.open).multiplyScalar(open)
      props.forEach((p, i) => { p.rotation.y = spin * (i % 2 ? 1 : -1) + i })
      puck.rotation.y = spin * 0.4
    },
  }
}

// Afterimages, with the same seven neon stops as the CS 180 project's palette.py.
const STOPS = [[255, 40, 170], [255, 70, 60], [255, 190, 40], [190, 255, 60], [40, 255, 170], [40, 200, 255], [120, 90, 255]]
export function makeTrail(geo, count) {
  const mesh = new T.InstancedMesh(geo, null, count)
  const shade = new Float32Array(count * 3), c = new T.Color()
  for (let i = 0; i < count; i++) {
    const x = (i / count * 1.5 % 1) * 7, a = STOPS[Math.floor(x) % 7], b = STOPS[(Math.floor(x) + 1) % 7], f = x % 1, k = f * f * (3 - 2 * f)
    c.setRGB(...a.map((v, j) => (v + (b[j] - v) * k) / 255), T.SRGBColorSpace); shade.set([c.r, c.g, c.b], i * 3)
  }
  geo.setAttribute('aTint', new T.InstancedBufferAttribute(shade, 3))
  const m = new T.MeshBasicNodeMaterial()
  const age = float(instanceIndex).div(count)
  const d = dot(normalize(normalWorld), skin.sun)
  m.colorNode = mix(varying(attribute('aTint', 'vec3')).mul(mix(float(0.72), float(1), step(0.1, d))), U.horizon, varying(smoothstep(0.55, 1, age)).mul(0.85))
  mesh.material = m
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.frustumCulled = false
  return mesh
}
