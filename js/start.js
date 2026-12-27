import { lightSkyline } from './skyline.js'

const start = document.getElementById('start'), deep = start.querySelector('.deep'), canvas = document.getElementById('live')
const still = matchMedia('(prefers-reduced-motion: reduce)')
lightSkyline(document.getElementById('city'), start)

// ---------- the 3D half goes live once the page has settled; until then, and without 3D, a picture stands in ----------
let scene
async function wake() {
  if (still.matches || navigator.connection?.saveData) return
  try {
    const { startScene } = await import('./start-scene.js')
    scene = await startScene(canvas); scene.run()
    deep.classList.add('live')
    const point = (e) => { if (deep.contains(e.target)) scene.point(e.clientX, e.clientY) }
    start.addEventListener('pointermove', point, { passive: true }); start.addEventListener('pointerdown', point, { passive: true })
  } catch (err) { console.warn('3D view unavailable:', err) }
}
if (!document.documentElement.hasAttribute('data-manual')) document.readyState === 'complete' ? wake() : addEventListener('load', wake)

// ---------- the chosen side opens across the screen, then its page loads ----------
for (const side of start.querySelectorAll('.side')) side.addEventListener('click', (e) => {
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || still.matches) return
  e.preventDefault()
  start.classList.add(side === deep ? 'to-deep' : 'to-flat')
  if (side === deep) scene?.leave()
  setTimeout(() => { location.href = side.href }, side === deep ? 750 : 480)
})
addEventListener('pageshow', () => { start.classList.remove('to-deep', 'to-flat'); scene?.back() })   // coming back with the Back button
