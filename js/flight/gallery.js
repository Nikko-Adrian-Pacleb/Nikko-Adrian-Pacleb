// Prints hung in the air. Photos come from js/photos.js; a missing file becomes a marked empty print.
import * as T from '../../vendor/three.js'
const { texture, uv, vec2, vec3, float, mix, uniform, varying } = T.TSL

export const GALLERY = new T.Vector3(0, 640, -1000)
export function makeGallery(photos) {
  const group = new T.Group(), loader = new T.TextureLoader(), fade = uniform(1), prints = []
  let x = 0
  photos.forEach((p, i) => {
    const ratio = p.width / p.height, h = ratio > 2 ? 13 : ratio > 1 ? 21 : 29, w = h * ratio
    const mat = new T.MeshBasicNodeMaterial({ transparent: true })
    if (p.src) { const t = loader.load(p.src); t.colorSpace = T.SRGBColorSpace; mat.colorNode = texture(t, uv()).rgb } else mat.colorNode = vec3(0.62, 0.012, 0.012)
    mat.opacityNode = fade
    const print = new T.Mesh(new T.PlaneGeometry(w, h), mat)
    const paper = new T.MeshBasicNodeMaterial({ transparent: true }); paper.colorNode = vec3(1); paper.opacityNode = fade
    const back = new T.Mesh(new T.PlaneGeometry(w + 1.6, h + 1.6), paper); back.position.z = -0.06
    const dark = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false }); dark.colorNode = vec3(0.1, 0.02, 0.02); dark.opacityNode = fade.mul(0.16)
    const cast = new T.Mesh(new T.PlaneGeometry(w + 1.6, h + 1.6), dark); cast.position.set(1.3, -1.5, -1.2)
    const hang = new T.Group(); hang.add(cast, back, print)
    const depth = [0, -16, 5, -9, 2, -20][i % 6]
    x += i ? prints[i - 1].w / 2 + w / 2 + 9 : 0
    hang.position.set(x, [2, -5, 4, -2, 6, -6][i % 6], depth)
    group.add(hang); prints.push({ hang, w, h, x })
  })
  group.position.copy(GALLERY)
  return {
    group, prints, length: x,
    update(t, opacity, px, py) {
      group.visible = opacity > 0.002; fade.value = opacity
      prints.forEach(({ hang }, i) => { hang.rotation.set(Math.sin(t * 0.4 + i) * 0.025 - py * 0.07, Math.sin(t * 0.33 + i * 1.7) * 0.06 + px * 0.16, Math.sin(t * 0.27 + i * 2.1) * 0.012) })
    },
  }
}
