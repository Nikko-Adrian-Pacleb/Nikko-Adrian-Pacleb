// Scroll drives everything. Each <section data-stop> is a stop on the flight: while its
// text is pinned the camera holds (with a slow move), and the last screen of scrolling
// before the next section carries it to the next stop.
import * as T from '../../vendor/three.js'
import { gallery, work, showEmpty } from '../photos.js'
import { U, makeSky, makeGround, makeCity } from './world.js'
import { mark, makeMonogram } from './monogram.js'
import { makeFacade, FACADE_Z } from './facade.js'
import { makeDrone, makeTrail, skin } from './drone.js'
import { makePlates } from './plates.js'
import { makeCloth } from './cloth.js'
import { makeSplats } from './splats.js'
import { makeRow, ROW_Z } from './sorting.js'
import { makeGallery, GALLERY } from './gallery.js'
import { makeMotes } from './motes.js'

const root = document.documentElement
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const lerp = (a, b, k) => a + (b - a) * k
const ramp = (a, b, v) => { const k = clamp((v - a) / (b - a)); return k * k * (3 - 2 * k) }
const deg = Math.PI / 180

// ---------- photo slots in the text ----------
for (const box of document.querySelectorAll('[data-work]')) {
  const p = work[box.dataset.work]?.[0]
  if (p?.src) box.append(Object.assign(new Image(), { src: p.src, alt: p.alt ?? p.caption, loading: 'lazy' }))
  else if (p && showEmpty) box.append(Object.assign(document.createElement('span'), { className: 'empty', textContent: p.caption }))
  else box.remove()
}

// ---------- colour of each stop ----------
const base = { horizon: '#c42020', zenith: '#7f1010', building: '#0d0707', on: '#ffffff', off: '#2b1111', moon: '#d42c2c', haze: 0.0019, lit: 0.42, torch: 1, face: '#ffffff', side: '#0a0505', mote: '#ffffff', motes: 0.75 }
const night = { ...base, horizon: '#3d0a0a', zenith: '#140404', building: '#070303', off: '#170909', moon: '#3d0a0a', haze: 0.0042, lit: 0.045, torch: 0.8, motes: 0.4 }
const paper = { ...base, horizon: '#f7f3ee', zenith: '#ffffff', building: '#1a1011', on: '#ffffff', off: '#3a2224', moon: '#fbdcd6', haze: 0.0031, lit: 0.5, torch: 1, face: '#9e1818', side: '#140b0b', mote: '#b51d1d', motes: 0.8 }
const looks = {
  hero: base, about: night, emcore: night, coupang: night, slb: night, sailboat: night, jpl: night,
  orama: { ...base, haze: 0.0021, lit: 0.3 },
  sandevistan: { ...base, horizon: '#1fae3c', zenith: '#0c6a22', building: '#062b10', off: '#0a3a17', on: '#b8ffc4', moon: '#27c049', haze: 0.0034, lit: 0.3, mote: '#d8ffe0', motes: 0.5 },
  plates: { ...base, horizon: '#050303', zenith: '#000000', building: '#000000', off: '#000000', moon: '#050303', haze: 0.012, lit: 0, motes: 0.25 },
  cloth: { ...paper, moon: '#f7f3ee', haze: 0.012, lit: 0, motes: 0 },
  splats: { ...paper, moon: '#f7f3ee', haze: 0.012, lit: 0, motes: 0 },
  algoviz: { ...base, haze: 0.0008, lit: 0.42, motes: 0.6 },
  life: { ...paper, haze: 0.004, motes: 0.7 }, end: { ...paper, haze: 0.0013 },
}
const light = new Set(['cloth', 'splats', 'life', 'end'])
const linear = Object.fromEntries(Object.entries(looks).map(([k, v]) => [k, Object.fromEntries(Object.entries(v).map(([n, c]) => [n, typeof c === 'string' ? new T.Color(c) : c]))]))
const colourTargets = { horizon: U.horizon, zenith: U.zenith, building: U.building, on: U.on, off: U.off, moon: U.moon, face: mark.face, side: mark.side }

// ---------- camera at each stop ----------
// need: how much of the world, in units, must fit in the free part of the screen.
const DRONE = new T.Vector3(0, 152, FACADE_Z - 20), SPLATS = new T.Vector3(0, 450, -282), PLATES = new T.Vector3(0, 450, -500), CLOTH = new T.Vector3(0, 450, -720)
const orbit = (c, r, az, y) => [c.x + Math.sin(az * deg) * r, c.y + y, c.z + Math.cos(az * deg) * r]
const wall = (x, y, z) => ({ p: [x, y, z], q: [0, 51, FACADE_Z], need: [106, 100] })
let galleryLength = 240
const poses = {
  hero: (t) => ({ p: orbit({ x: -14, y: 0, z: -14 }, 215, lerp(51, 22, t), lerp(15, 30, t)), q: [-16, 41, -16], need: [84, 98], free: 'title' }),
  about: (t) => wall(lerp(-22, 12, t), lerp(66, 50, t), -72),
  emcore: (t) => wall(lerp(18, 2, t), lerp(62, 44, t), -80),
  coupang: (t) => wall(lerp(-30, -8, t), 38, -86),
  slb: (t) => wall(lerp(26, 6, t), lerp(76, 54, t), -76),
  sailboat: (t) => wall(lerp(-34, -14, t), lerp(24, 36, t), -84),
  jpl: (t) => wall(lerp(20, 0, t), lerp(20, 46, t), lerp(-96, -74, t)),
  orama: (t) => ({ p: orbit(DRONE, 100, lerp(42, -46, t), lerp(46, 20, t)), q: [DRONE.x, DRONE.y + 1.5, DRONE.z], need: [50, 60] }),
  sandevistan: (t) => ({ p: [lerp(26, 6, t), 140, -118], q: [0, 152, -282], need: [168, 92], narrow: [104, 92], free: 'all' }),
  plates: (t) => ({ p: orbit(PLATES, 122, lerp(66, 0, ramp(0, 0.72, t)), lerp(16, 0, t)), q: PLATES.toArray(), need: [lerp(92, 50, ramp(0.1, 0.8, t)), 46] }),
  cloth: (t) => ({ p: orbit(CLOTH, 130, lerp(36, -30, t), lerp(34, 12, t)), q: [CLOTH.x, CLOTH.y + lerp(9, -7, ramp(0.16, 0.5, t)), CLOTH.z], need: [lerp(92, 60, ramp(0.1, 0.5, t)), 62] }),
  splats: (t) => ({ p: orbit(SPLATS, 118, lerp(26, -7, t), lerp(9, 2, t)), q: [SPLATS.x, SPLATS.y - (W > H ? 0 : 6), SPLATS.z], need: [110, 64], narrow: [98, 62] }),
  algoviz: (t) => ({ p: [lerp(-46, 40, t), lerp(20, 46, t), -1000], q: [0, 32, ROW_Z], need: [196, 72], free: 'bottom' }),
  life: (t) => { const x = lerp(-44, galleryLength - 6, ramp(0, 1, t) * 0.35 + t * 0.65); return { p: [x, GALLERY.y, GALLERY.z + 64], q: [x + 1, GALLERY.y, GALLERY.z], need: [40, 41], narrow: [29, 41], free: 'all' } },
  end: () => ({ p: orbit({ x: -14, y: 0, z: -14 }, 215, 40, 17), q: [-16, 41, -16], need: [84, 98], free: 'title' }),
}
const arcs = { hero: [74, 36, 0], end: [0, 0, 0] }                        // extra curve when leaving a stop

let W = 1, H = 1
function solve(name, t) {                                                 // pose -> position, target, fov, screen shift
  const s = poses[name](t), wide = W / H > 1 && W > 560
  if (!wide && s.narrow) s.need = s.narrow
  let fw, fh, sx = 0, sy = 0
  if (s.free === 'all') { fw = 1; fh = 1 }
  else if (s.free === 'bottom') { fw = 1; fh = wide ? 0.5 : 0.46; sy = wide ? -0.17 : -0.2 }
  else if (wide) { fw = 0.54; fh = 0.96; sx = 0.2; if (s.free === 'title') sy = name === 'end' ? -0.17 : -0.13 }
  else if (s.free === 'title') { fw = 1; fh = 0.62; sy = -0.17 }
  else { fw = 0.98; fh = 0.47; sy = 0.215 }
  const d = Math.hypot(s.p[0] - s.q[0], s.p[1] - s.q[1], s.p[2] - s.q[2])
  const high = Math.max(s.need[1] / fh, s.need[0] / fw / (W / H))
  return { p: s.p, q: s.q, fov: 2 * Math.atan(high / 2 / d) / deg, sx, sy }
}

// ---------- where are we ----------
const sections = [...document.querySelectorAll('[data-stop]')].map((el) => ({ el, name: el.dataset.stop, copy: el.querySelector('.panel') }))
const names = sections.map((s) => s.name)
function measure() { sections.forEach((s) => { s.top = s.el.offsetTop; s.height = s.el.offsetHeight; s.view = s.copy.offsetHeight }) }
function locate(y) {                                                      // -> stop i, hold t, and k on the way to i + 1
  let i = sections.length - 1
  while (i && y < sections[i].top) i--
  const s = sections[i], hold = Math.max(0, s.height - s.view), d = y - s.top
  if (d <= hold || i === sections.length - 1) return { i, t: hold ? clamp(d / hold) : 0, k: 0 }
  return { i, t: 1, k: clamp((d - hold) / s.view) }
}

export async function start(canvas, options = {}) {
  const still = matchMedia('(prefers-reduced-motion: reduce)')
  const small = Math.min(screen.width, screen.height) < 700
  const renderer = new T.WebGPURenderer({ canvas, antialias: true, forceWebGL: options.forceWebGL ?? new URLSearchParams(location.search).has('webgl') })
  await renderer.init()
  const gpu = !!renderer.backend.isWebGPUBackend
  renderer.toneMapping = T.NoToneMapping
  let ratio = Math.min(devicePixelRatio || 1, small ? 1.75 : 2)
  renderer.setPixelRatio(ratio)

  const scene = new T.Scene(), camera = new T.PerspectiveCamera(30, 1, 1, 4000)
  const skyDome = makeSky(), ground = makeGround(), city = makeCity(small), logo = makeMonogram(), facade = makeFacade('img/portrait-windows.png')
  const motes = makeMotes(renderer, options.motes ?? (gpu ? (small ? 9000 : 36000) : 2500))
  scene.add(skyDome, ground, city, logo, facade.group, motes.mesh)

  // Heavier pieces arrive after the first view is up.
  let drone, trail, plates, cloth, splats, row, prints
  const labels = document.getElementById('labels')
  const tag = (text, cls) => labels.appendChild(Object.assign(document.createElement('span'), { textContent: text, className: cls }))
  const partTags = [['lidar', 'LiDAR'], ['pi', 'Raspberry Pi 5'], ['control', 'Flight controller'], ['arm0', 'Generative-design arm'], ['tof', 'Time-of-flight sensors'], ['power', 'Battery']].map(([k, text]) => ({ k, el: tag(text, 'part' + (k === 'control' || k === 'power' ? ' left' : '')) }))
  const sides = [tag('Retrained splats', ''), tag('Standard splatting', '')]
  let printTags = []
  const extras = (async () => {
    plates = makePlates('img/plates-icon.jpg'); plates.group.position.copy(PLATES)
    cloth = makeCloth(small); cloth.group.position.copy(CLOTH)
    row = makeRow()
    prints = makeGallery(gallery.filter((p) => p.src || showEmpty)); galleryLength = prints.length
    printTags = gallery.filter((p) => p.src || showEmpty).map((p) => tag(p.caption, 'print'))
    scene.add(plates.group, cloth.group, row.mesh, prints.group)
    ;[drone, splats] = await Promise.all([makeDrone('models/drone-arm.json'), makeSplats('img/projects/train-3dgs.jpg', 'img/projects/train-distilled.jpg', small)])
    drone.root.position.copy(DRONE); splats.mesh.position.copy(SPLATS)
    trail = makeTrail(drone.ghostGeo, small ? 16 : 26)
    scene.add(drone.root, trail, splats.mesh)
    document.getElementById('splat-count').textContent = splats.count.toLocaleString('en-US')
    for (const o of [plates.group, cloth.group, row.mesh, prints.group, drone.root, trail, splats.mesh]) o.visible = false
  })()

  const v = new T.Vector3(), v2 = new T.Vector3(), eye = new T.Vector3(), target = new T.Vector3(), pointer = new T.Vector2(0.45, 0.1), aim = new T.Vector2(0.45, 0.1)
  let touched = -1e9, tone = ''
  const point = (e) => { aim.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); touched = performance.now() }
  addEventListener('pointermove', point, { passive: true }); addEventListener('pointerdown', point, { passive: true })

  function resize() {
    W = innerWidth; H = canvas.clientHeight || innerHeight
    renderer.setPixelRatio(ratio); renderer.setSize(W, H, false); camera.aspect = W / H; measure()
  }
  addEventListener('resize', resize); new ResizeObserver(measure).observe(document.body); resize()

  // The path the drone takes through the afterimage stop.
  const flight = (s, out) => out.set(lerp(-185, 92, s), lerp(222, 146, s) + Math.sin(s * 5.6 + 0.4) * 20, lerp(-480, -205, s))
  const pose = new T.Object3D(), ahead = new T.Vector3()
  const place = (o, s) => { flight(s, o.position); flight(s + 0.02, ahead); const dx = ahead.x - o.position.x, dy = ahead.y - o.position.y; o.rotation.set(0.28, Math.atan2(-(ahead.z - o.position.z), dx) * 0.4, clamp(-0.32 + dy * 0.05, -0.8, 0.4)) }

  function setLabel(el, world, show, dx, dy, keep) {
    v.copy(world).project(camera)
    const on = show > 0.01 && v.z < 1 && Math.abs(v.x) < 1.3
    const x = (v.x + 1) / 2 * W + dx
    el.style.opacity = on ? show.toFixed(3) : 0
    if (on) el.style.transform = `translate(${(keep ? clamp(x, 8, W - (el.wide ??= el.offsetWidth) - 8) : x).toFixed(1)}px,${((1 - v.y) / 2 * H + dy).toFixed(1)}px)`
  }

  // Draw the whole page for scroll position y and clock time t.
  function frame(y, time, dt) {
    let { i, t, k } = locate(y)
    if (still.matches) { if (k > 0.5) { i++; t = 0 } t = names[i] === 'life' ? Math.round(t * 6) / 6 : i ? 0.5 : 0; k = 0 }
    const here = names[i], next = names[i + 1] ?? here, T01 = i + k
    const w = (name) => (here === name ? 1 - k : 0) + (k && next === name ? k : 0)
    const e = k * k * k * (k * (k * 6 - 15) + 10)

    // text
    sections.forEach((s, n) => {
      let o = n === i ? 1 - ramp(0, 0.36, k) : n === i + 1 ? ramp(0.62, 1, k) : 0
      if (s.name === 'life') o *= n === i ? 1 - ramp(0.1, 0.2, t) : 1
      if (still.matches && s.name !== 'life') o = 1
      if (s.o !== o) { s.o = o; s.copy.style.setProperty('--o', o.toFixed(3)); s.copy.style.setProperty('--from', n === i ? -1 : 1); s.copy.style.visibility = o < 0.01 ? 'hidden' : '' }
    })
    if (here === 'hero') sections[0].copy.style.setProperty('--open', (1 - ramp(0, 1, t) * 0.75).toFixed(3))
    const want = light.has(k > 0.5 ? next : here) ? 'tone-light' : 'tone-dark'
    if (want !== tone) { root.classList.remove(tone || 'x'); root.classList.add(tone = want) }

    // colour
    const A = linear[here], B = linear[next], m = ramp(0.22, 0.78, k)
    for (const n in colourTargets) colourTargets[n].value.copy(A[n]).lerp(B[n], m)
    motes.u.tint.value.copy(A.mote).lerp(B.mote, m)
    U.haze.value = lerp(A.haze, B.haze, m) + (here === 'life' ? Math.sin(Math.PI * k) * 0.004 : 0)
    U.lit.value = lerp(A.lit, B.lit, m); U.torch.value = lerp(A.torch, B.torch, m); motes.u.fade.value = lerp(A.motes, B.motes, m)
    U.time.value = time

    // camera
    const a = solve(here, t), b = k ? solve(next, 0) : a, arc = arcs[here] ?? [0, 0, 0], bow = Math.sin(Math.PI * e)
    eye.set(...a.p.map((c, n) => lerp(c, b.p[n], e) + arc[n] * bow)); target.set(...a.q.map((c, n) => lerp(c, b.q[n], e)))
    if (!still.matches) { eye.x += Math.sin(time * 0.31) * 0.9; eye.y += Math.sin(time * 0.43) * 0.5 }
    camera.position.copy(eye); camera.lookAt(target)
    camera.fov = lerp(a.fov, b.fov, e)
    const sx = lerp(a.sx, b.sx, e), sy = lerp(a.sy, b.sy, e)
    camera.setViewOffset(W, H, -sx * W, sy * H, W, H)
    camera.updateMatrixWorld()
    skyDome.position.copy(eye); ground.position.set(eye.x, 0, eye.z)

    // pointer beam; wanders on its own when nobody is pointing
    const idle = performance.now() - touched > 4000
    facade.aimed.value += ((idle ? 0 : 1) - facade.aimed.value) * Math.min(1, dt * 4)
    if (idle) aim.set(0.42 + Math.sin(time * 0.5) * 0.42, 0.02 + Math.sin(time * 0.77) * 0.3)
    pointer.lerp(aim, 1 - Math.exp(-dt * 7))
    U.ray.value.set(pointer.x, pointer.y, 0.5).unproject(camera).sub(eye).normalize()
    U.torchSize.value = camera.fov * deg * 0.21

    // windows go dark behind the text
    const wide = W / H > 1 && W > 560, textual = names.indexOf('life') > T01 && here !== 'algoviz' ? 1 : 0.0
    const heroish = 1 - ramp(0.4, 1, T01)
    if (wide) U.hush.value.set(1, 0, 0.5, textual * lerp(1, 0.85, heroish)); else U.hush.value.set(0, heroish > 0.5 ? 1 : -1, heroish > 0.5 ? 0.5 : -0.44, textual)

    const cityOn = T01 < names.indexOf('splats') - 0.25 || T01 > names.indexOf('life') + 0.3
    city.visible = logo.visible = cityOn
    ground.visible = cityOn || w('algoviz') > 0
    facade.group.visible = cityOn
    const first = names.indexOf('about'), last = names.indexOf('jpl'), f = clamp(T01, first, last)
    facade.update(first + (f - first) - first, ramp(first - 0.55, first - 0.02, T01) * (1 - ramp(last + 0.3, last + 0.8, T01)), time)
    motes.u.push.value = 1

    if (drone) {
      const io = names.indexOf('orama'), is = names.indexOf('sandevistan'), dash = ramp(io + 0.15, is, T01), out = ramp(is, is + 0.7, T01)
      drone.root.visible = T01 > io - 0.75 && T01 < is + 0.7
      const open = w('orama') * (here === 'orama' ? ramp(0.16, 0.42, t) * (1 - ramp(0.82, 1, t)) : 0)
      if (drone.root.visible) {
        drone.update(open, time * lerp(26, 5, open))
        const s = here === 'sandevistan' ? lerp(0.64, 0.86, t) + out * 0.5 : 0.64
        place(pose, s)
        drone.root.position.set(DRONE.x, DRONE.y + Math.sin(time * 1.1) * 0.7, DRONE.z).lerp(pose.position, dash)
        drone.root.rotation.set(lerp(Math.sin(time * 0.9) * 0.03, pose.rotation.x, dash), lerp(0.4, pose.rotation.y, dash), lerp(Math.cos(time * 0.7) * 0.03, pose.rotation.z, dash))
        drone.root.updateMatrixWorld()
        const engaged = ramp(is - 0.3, is, T01)
        trail.visible = engaged > 0.01
        if (trail.visible) {
          for (let n = 0; n < trail.count; n++) { place(pose, s - (n + 1) * 0.021 * engaged); pose.position.lerp(drone.root.position, 1 - engaged); pose.scale.copy(drone.root.scale).multiplyScalar(0.985); pose.updateMatrix(); trail.setMatrixAt(n, pose.matrix) }
          trail.instanceMatrix.needsUpdate = true
        }
      }
      motes.u.wash.value.copy(drone.root.position); motes.u.washOn.value = drone.root.visible ? 1 : 0
      if (!drone.root.visible) trail.visible = false
      const near = here === 'orama' || next === 'orama' ? w('orama') : 0
      U.scan.value = near * 0.9 * (1 - open * 0.35); U.scanR.value = (time * 46) % 420
      U.scan.value *= 1 - ramp(300, 420, U.scanR.value)
      for (const p of partTags) {
        const show = ramp(0.75, 1, open)
        if (show > 0 || p.on) { drone.parts[p.k].localToWorld(v2.set(...drone.anchors[p.k])); setLabel(p.el, v2, show, p.el.classList.contains('left') ? -36 - (p.el.wide ??= p.el.offsetWidth) : 36, -12, true); p.on = show > 0 }
      }
    }
    if (plates) {
      const ip = names.indexOf('plates')
      plates.update(here === 'plates' ? ramp(0.3, 0.86, t) : 0, ramp(ip - 0.5, ip - 0.05, T01) * (1 - ramp(ip + 0.25, ip + 0.62, T01)), time)
    }
    if (cloth) {
      const ip = names.indexOf('cloth')
      cloth.update(T01 < ip || (here === 'cloth' && t < 0.16 && !still.matches), ramp(ip - 0.62, ip - 0.25, T01) * (1 - ramp(ip + 0.25, ip + 0.62, T01)), time, still.matches ? 1 / 24 : dt, eye, touched > performance.now() - 4000 ? U.ray.value : null)
    }
    if (splats) {
      const ip = names.indexOf('splats')
      const on = ramp(ip - 0.62, ip - 0.2, T01) * (1 - ramp(ip + 0.14, ip + 0.5, T01)), formed = here === 'splats' ? lerp(0.12, 1, ramp(0, 0.4, t)) : T01 < ip ? 0.12 * ramp(ip - 0.6, ip, T01) : 1
      const tuned = T01 < ip ? 0 : here !== 'splats' ? 1 : still.matches ? 0.5 : ramp(0.46, 0.88, t)
      splats.update(camera, formed, on, tuned)
      const [cx, cy, cz] = splats.corner, seen = on * ramp(0.94, 1, formed)
      if (seen > 0 || sides.on) {
        setLabel(sides[0], v2.set(-cx, cy, cz).add(SPLATS), seen * ramp(0.12, 0.3, tuned), 0, 8, true)
        setLabel(sides[1], v2.set(cx, cy, cz).add(SPLATS), seen * (1 - ramp(0.7, 0.88, tuned)), -(sides[1].wide ??= sides[1].offsetWidth), 8, true)
        sides.on = seen > 0
      }
    }
    if (row) {
      const ip = names.indexOf('algoviz')
      row.mesh.visible = T01 > ip - 0.7 && T01 < ip + 0.7
      if (row.mesh.visible) row.update(here === 'algoviz' ? clamp((t - 0.06) / 0.86) : T01 < ip ? 0 : 1)
    }
    if (prints) {
      const ip = names.indexOf('life'), on = ramp(ip - 0.4, ip - 0.05, T01) * (1 - ramp(ip + 0.1, ip + 0.4, T01))
      prints.update(time, on, pointer.x, pointer.y)
      if (on > 0 || printTags.on) {
        prints.group.updateMatrixWorld()
        prints.prints.forEach((p, n) => setLabel(printTags[n], p.hang.localToWorld(v2.set(-p.w / 2 - 0.8, -p.h / 2 - 1.4, 0)), on, 0, 4))
        printTags.on = on > 0
      }
    }
    if (still.matches) motes.mesh.visible = false; else motes.update(camera, dt)
    renderer.render(scene, camera)
  }

  document.getElementById('engine').textContent = gpu ? 'Drawn with WebGPU.' : 'Drawn with WebGL 2, because this browser has no WebGPU.'
  return {
    renderer, scene, camera, frame, extras, gpu,
    run() {
      let y = scrollY, before = performance.now(), born = before, slow = 0, count = 0
      renderer.setAnimationLoop((now) => {
        const dt = Math.min(0.1, (now - before) / 1000); before = now
        y = still.matches ? scrollY : y + (scrollY - y) * (1 - Math.exp(-dt * 8))
        if (Math.abs(scrollY - y) > innerHeight * 6) y = scrollY           // jumped through the menu
        U.rise.value = still.matches ? 1 : ramp(0, 1, (now - born) / 2600)
        frame(y, still.matches ? 8 : now / 1000, dt)
        slow += dt; if (++count === 50) { if (slow / 50 > 1 / 38 && ratio > 0.8 && now - born > 5000) { ratio = Math.max(0.8, ratio - 0.25); resize() } slow = count = 0 }
      })
    },
  }
}

if (!root.hasAttribute('data-manual')) {
  try {
    const page = await start(document.getElementById('view'))
    page.run(); root.classList.add('ready')
    await page.extras
  } catch (err) {
    console.warn('3D view unavailable:', err)
    root.classList.add('flat')
    const prints = Object.assign(document.createElement('div'), { className: 'prints' })
    prints.append(...gallery.filter((p) => p.src).map((p) => Object.assign(new Image(), { src: p.src, alt: p.alt ?? p.caption })))
    document.querySelector('[data-stop=life] .panel').append(prints)
  }
}
