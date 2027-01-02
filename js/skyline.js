// The skyline from the 2022 site. Its windows light up near the cursor and flicker now and then.
const still = matchMedia('(prefers-reduced-motion: reduce)')
export async function lightSkyline(city, area, src = 'img/skyline.svg') {
  const res = await fetch(src)
  if (!res.ok) return
  const svg = new DOMParser().parseFromString(await res.text(), 'image/svg+xml').documentElement
  city.replaceChildren(document.importNode(svg, true))
  const art = city.firstChild, panes = [...art.querySelectorAll('g path')].map((p) => {
    const b = p.getBBox(), on = !p.hasAttribute('opacity'); p.removeAttribute('opacity')
    return { p, x: b.x + b.width / 2, y: b.y + b.height / 2, on, now: '' }
  })
  let mouse = null, queued = false
  const draw = () => {
    queued = false
    for (const w of panes) {
      const d = mouse ? Math.hypot(w.x - mouse.x, w.y - mouse.y) : 1e9
      const v = String(Math.max(w.on ? 1 : 0.13, d < 230 ? 1 - Math.max(0, d - 90) / 160 : 0).toFixed(2))
      if (v !== w.now) w.p.style.opacity = w.now = v
    }
  }
  const ask = () => { if (!queued) { queued = true; requestAnimationFrame(draw) } }
  area.addEventListener('pointermove', (e) => { mouse = new DOMPoint(e.clientX, e.clientY).matrixTransform(art.getScreenCTM().inverse()); ask() })
  area.addEventListener('pointerleave', () => { mouse = null; ask() })
  draw()
  let seen = true
  new IntersectionObserver(([e]) => { seen = e.isIntersecting }).observe(area)
  setInterval(() => { if (!seen || document.hidden || still.matches) return; for (let i = 0; i < 5; i++) { const w = panes[Math.random() * panes.length | 0]; w.on = Math.random() < 0.45 } ask() }, 700)
}
