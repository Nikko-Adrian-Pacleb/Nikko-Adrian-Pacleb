// Prokudin-Gorskii's three exposures as three sheets of coloured light.
// Each plane adds only its own channel, so they make a colour photo when they meet.
import * as T from '../../vendor/three.js'
const { texture, uv, vec3, float, uniform, min, smoothstep, max } = T.TSL

export function makePlates(url) {
  const tex = new T.TextureLoader().load(url); tex.colorSpace = T.SRGBColorSpace
  const group = new T.Group(), fade = uniform(1), geo = new T.PlaneGeometry(44, 39.3)
  const sheets = [vec3(1, 0, 0), vec3(0, 1, 0), vec3(0, 0, 1)].map((ch, i) => {
    const m = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending, side: T.DoubleSide })
    const t = texture(tex, uv()), e = min(min(uv().x, float(1).sub(uv().x)).mul(44), min(uv().y, float(1).sub(uv().y)).mul(39.3))
    const rim = float(1).sub(smoothstep(0.12, 0.3, e))
    m.colorNode = ch.mul(max(t.rgb, vec3(rim.mul(0.8)))).mul(fade)
    m.opacityNode = float(1)
    const mesh = new T.Mesh(geo, m); mesh.renderOrder = 5 + i; group.add(mesh)
    return mesh
  })
  return {
    group,
    update(k, opacity, t) {                            // k: 0 apart, 1 registered
      const o = 1 - k
      fade.value = opacity; group.visible = opacity > 0.002
      sheets.forEach((s, i) => {
        const n = i - 1
        s.position.set(n * 7 * o + Math.sin(t * 0.5 + i * 2) * 0.7 * o, Math.sin(t * 0.7 + i) * 1.4 * o - n * 2.4 * o, -n * 30 * o)
        s.rotation.set(0.05 * n * o, 0, 0.05 * n * o)
      })
    },
  }
}
