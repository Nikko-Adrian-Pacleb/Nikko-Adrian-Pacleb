// Lit windows that have come loose and drift through the city. On WebGPU a compute
// shader moves tens of thousands; the WebGL 2 fallback runs a small number.
import * as T from '../../vendor/three.js'
import { U } from './world.js'
const { instancedArray, instanceIndex, Fn, uniform, vec2, vec3, vec4, float, hash, sin, cos, floor, length, normalize, cross, dot, exp, max, mix, smoothstep, positionGeometry, cameraProjectionMatrix, cameraViewMatrix, cameraPosition, varying } = T.TSL

export function makeMotes(renderer, count) {
  const BOX = 260
  const pos = instancedArray(count, 'vec3'), vel = instancedArray(count, 'vec3')
  const u = { dt: uniform(0.016), eye: uniform(new T.Vector3()), wash: uniform(new T.Vector3()), washOn: uniform(0), fade: uniform(1), push: uniform(0), tint: uniform(new T.Color('#fff')) }
  const init = Fn(() => {
    const i = instanceIndex
    pos.element(i).assign(vec3(hash(i), hash(i.add(7919)), hash(i.add(104729))).sub(0.5).mul(BOX))
    vel.element(i).assign(vec3(0))
  })().compute(count)
  const step = Fn(() => {
    const p = pos.element(instanceIndex).toVar(), v = vel.element(instanceIndex).toVar()
    const s = p.mul(0.021), t = U.time.mul(0.13)
    const flow = vec3(sin(s.y.add(t)).add(cos(s.z.mul(1.7).sub(t))), sin(s.z.add(t.mul(1.3))).add(cos(s.x.mul(1.3))).mul(0.6).add(0.35), sin(s.x.sub(t)).add(cos(s.y.mul(1.9).add(t)))).mul(5)
    const w = p.sub(u.wash), d = length(w)                 // rotor wash
    const swirl = vec3(w.z.negate(), 0, w.x).div(max(d, 4)).mul(38).add(vec3(0, -26, 0)).mul(exp(d.div(-26))).mul(u.washOn)
    const q = p.sub(u.eye), along = dot(q, U.ray), off = q.sub(U.ray.mul(along)), r = length(off) // the pointer's beam
    const part = off.div(max(r, 0.5)).mul(exp(r.div(max(along, 1).mul(0.06)).negate())).mul(60).mul(u.push)
    v.addAssign(flow.add(swirl).add(part).sub(v).mul(u.dt.mul(1.8)))
    p.addAssign(v.mul(u.dt))
    const rel = p.sub(u.eye).div(BOX)
    p.subAssign(floor(rel.add(0.5)).mul(BOX))
    pos.element(instanceIndex).assign(p); vel.element(instanceIndex).assign(v)
  })().compute(count)

  const g = new T.InstancedBufferGeometry(), quad = new T.PlaneGeometry(1, 0.7)
  g.index = quad.index; g.setAttribute('position', quad.attributes.position); g.instanceCount = count
  const m = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false })
  const p = pos.toAttribute(), turn = hash(instanceIndex.add(31)).mul(6.28).add(U.time.mul(hash(instanceIndex.add(5)).sub(0.5).mul(2)))
  const view = cameraViewMatrix.mul(vec4(p, 1)), size = hash(instanceIndex.add(99)).mul(0.3).add(0.12)
  const c = positionGeometry.xy.mul(size).mul(vec2(cos(turn), 1))
  m.vertexNode = cameraProjectionMatrix.mul(view.add(vec4(c.x.mul(0.9).sub(c.y.mul(0.4)), c.y.mul(0.9).add(c.x.mul(0.4)), 0, 0)))
  const dist = view.z.negate()
  m.colorNode = u.tint
  m.opacityNode = varying(smoothstep(6, 22, dist).mul(float(1).sub(smoothstep(70, 128, dist)))).mul(u.fade)
  const mesh = new T.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 4
  let ready = false
  return {
    mesh, u,
    update(cam, dt) {
      mesh.visible = u.fade.value > 0.01
      if (!ready) { renderer.compute(init); ready = true }
      if (!mesh.visible) return
      u.dt.value = Math.min(dt, 0.05); u.eye.value.copy(cam.position)
      renderer.compute(step)
    },
  }
}
