// The live 3D half of the start page: the city and the NP logo from the opening of the 3D site.
// The camera circles the logo as the pointer moves, so the N turns into the P, and windows light up under it.
import * as T from '../vendor/three.js'
import { U, makeSky, makeGround, makeCity } from './flight/world.js'
import { mark, makeMonogram } from './flight/monogram.js'

const deg = Math.PI / 180, lerp = (a, b, k) => a + (b - a) * k

export async function startScene(canvas, options = {}) {
  const renderer = new T.WebGPURenderer({ canvas, antialias: true, forceWebGL: !!options.forceWebGL })
  await renderer.init()
  renderer.toneMapping = T.NoToneMapping
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(30, 1, 1, 4000), dome = makeSky(), ground = makeGround()
  scene.add(dome, ground, makeCity(Math.min(screen.width, screen.height) < 700), makeMonogram())
  const colours = { horizon: '#c42020', zenith: '#7f1010', building: '#0d0707', on: '#ffffff', off: '#2b1111', moon: '#d42c2c' }
  for (const k in colours) U[k].value.set(colours[k])
  mark.face.value.set('#ffffff'); mark.side.value.set('#0a0505')
  U.haze.value = 0.0019; U.lit.value = 0.42; U.torch.value = 1; U.rise.value = 1; U.hush.value.set(1, 0, 0, 0)

  const target = new T.Vector3(-16, 41, -16), pointer = new T.Vector2(-0.4, 0.1), view = { az: 44, up: 20, out: 0 }
  let W = 1, H = 1, ratio = Math.min(devicePixelRatio || 1, 1.5), aimed = -1e9, leaving = false
  const resize = () => { W = canvas.clientWidth; H = canvas.clientHeight; renderer.setPixelRatio(ratio); renderer.setSize(W, H, false); camera.aspect = W / H }
  addEventListener('resize', resize); resize()

  const aim = new T.Vector2(-0.4, 0.1)
  function frame(time, dt) {
    const idle = performance.now() - aimed > 2500, k = 1 - Math.exp(-dt * 3.2), wide = W > H * 1.05
    // left and right turn the logo from N to P, up and down raise the camera
    const az = leaving ? 51 : idle ? 44 + Math.sin(time * 0.35) * 15 : lerp(20, 70, Math.min(1, Math.max(0, (aim.x + 1) / (wide ? 1.15 : 2))))
    const up = leaving ? 15 : idle ? 20 + Math.sin(time * 0.23) * 5 : lerp(12, 34, (aim.y + 1) / 2)
    view.az += (az - view.az) * k; view.up += (up - view.up) * k; view.out += ((leaving ? 1 : 0) - view.out) * k * 1.6
    camera.position.set(-14 + Math.sin(view.az * deg) * 215, view.up, -14 + Math.cos(view.az * deg) * 215); camera.lookAt(target)
    const d = camera.position.distanceTo(target), fit = wide ? [0.4, 0.68] : [0.6, 0.46]
    camera.fov = 2 * Math.atan(Math.max(98 / fit[1], 84 / fit[0] / (W / H)) / 2 / d) / deg
    const sx = wide ? lerp(-0.26, 0.2, view.out) : 0.17, sy = wide ? lerp(-0.05, -0.13, view.out) : 0.06
    camera.setViewOffset(W, H, -sx * W, sy * H, W, H); camera.updateMatrixWorld()
    dome.position.copy(camera.position); ground.position.set(camera.position.x, 0, camera.position.z)
    if (idle) pointer.lerp(aim.set(-0.5 + Math.sin(time * 0.5) * 0.4, -0.1 + Math.sin(time * 0.77) * 0.3), k); else pointer.lerp(aim, 1 - Math.exp(-dt * 9))
    U.ray.value.set(pointer.x, pointer.y, 0.5).unproject(camera).sub(camera.position).normalize()
    U.torchSize.value = camera.fov * deg * 0.2; U.time.value = time
    renderer.render(scene, camera)
  }

  return {
    frame, renderer,
    point(x, y) { const r = canvas.getBoundingClientRect(); aim.set((x - r.left) / r.width * 2 - 1, 1 - (y - r.top) / r.height * 2); aimed = performance.now() },
    leave() { leaving = true },
    back() { leaving = false },
    run() {
      let before = performance.now(), slow = 0, n = 0
      renderer.setAnimationLoop((now) => {
        const dt = Math.min(0.1, (now - before) / 1000); before = now
        frame(now / 1000, dt)
        slow += dt; if (++n === 50) { if (slow / 50 > 1 / 38 && ratio > 0.8) { ratio = Math.max(0.8, ratio - 0.25); resize() } slow = n = 0 }
      })
    },
  }
}
