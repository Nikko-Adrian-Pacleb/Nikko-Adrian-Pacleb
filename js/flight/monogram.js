// The NP logo as the solid object it always was: N on one face, P on the other,
// sharing the corner pillar. Outlines were traced from Logo.png and un-projected.
import * as T from '../../vendor/three.js'
import { aerial } from './world.js'
const { uniform, attribute, positionWorld, normalGeometry, mix, step, float, varying } = T.TSL

export const mark = { face: uniform(new T.Color('#ffffff')), side: uniform(new T.Color('#0b0707')) }

const S = 1 / 4.5, H = 285
const shape = (pts) => { const s = new T.Shape(); pts.forEach(([u, v], i) => s[i ? 'lineTo' : 'moveTo'](u * S, (H - v) * S)); return s }
const extrude = (s, depth) => new T.ExtrudeGeometry(s, { depth: depth * S, bevelEnabled: false, curveSegments: 24 })

function tag(g, faces) {               // faces: which local normals carry the light colour
  g = g.index ? g.toNonIndexed() : g
  const n = g.attributes.normal, a = new Float32Array(n.count)
  for (let i = 0; i < n.count; i++) a[i] = (faces.z && n.getZ(i) > 0.9) || (faces.x && n.getX(i) > 0.9) ? 1 : 0
  g.setAttribute('aFace', new T.BufferAttribute(a, 1)); g.deleteAttribute('uv')
  return g
}

export function makeMonogram() {
  const D = 50, parts = []
  const N = (pts) => tag(extrude(shape(pts), D).translate(-228 * S, 0, -D * S), { z: 1 })
  parts.push(N([[0, 22], [50, 22], [50, 285], [0, 285]]))
  parts.push(N([[62, 24], [76, 24], [110, 78], [167, 78], [167, 121], [139, 121], [166, 167], [166, 285], [152, 285], [119, 231], [50, 231], [50, 187], [91, 187], [62, 141]]))
  parts.push(tag(new T.BoxGeometry(D * S, 262 * S, D * S).translate(-D * S / 2, 131 * S, -D * S / 2), { z: 1, x: 1 }))
  // P bowl: drawn facing +z, then turned to face +x
  const b = new T.Shape(), x0 = 62, x1 = 200, top = 136, bot = 313, y = (v) => (399 - v) * S
  b.moveTo(x0 * S, y(bot)); b.lineTo(x0 * S, y(top)); b.lineTo(112 * S, y(top))
  b.bezierCurveTo(172 * S, y(top), x1 * S, y(178), x1 * S, y(222)); b.bezierCurveTo(x1 * S, y(268), 165 * S, y(bot), 112 * S, y(bot)); b.lineTo(x0 * S, y(bot))
  parts.push(tag(extrude(b, D).rotateY(Math.PI / 2).translate(-D * S, 0, 0), { x: 1 }))

  const g = T.mergeGeometries(parts)
  const m = new T.MeshBasicNodeMaterial()
  const face = varying(attribute('aFace', 'float')), n = varying(normalGeometry)
  const shade = mix(float(1), float(0.86), step(0.5, n.x))      // the P face sits a touch in shadow
  const flat = mix(mark.side.mul(n.y.max(0).mul(3).add(1)), mark.face.mul(shade), face)
  m.colorNode = mix(flat, aerial(flat, positionWorld), 0.3)           // nearer the eye than the haze would have it
  const mesh = new T.Mesh(g, m)
  mesh.position.y = 6 * 2.1
  mesh.scale.setScalar(1.06)
  return mesh
}
