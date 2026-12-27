import { gallery, work, showEmpty } from './photos.js'

// ---------- photos ----------
const el = (tag, props, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e }
const slot = (p) => p.src ? el('img', { src: p.src, alt: p.alt ?? p.caption, loading: 'lazy' }) : el('span', { className: 'empty', textContent: p.caption })
for (const box of document.querySelectorAll('[data-work]')) {
  const list = (work[box.dataset.work] ?? []).filter((p) => p.src || showEmpty)
  list.length ? box.append(...list.map(slot)) : box.remove()
}
document.getElementById('gallery').append(...gallery.filter((p) => p.src || showEmpty).map((p) => {
  const pic = slot(p)
  pic.style.aspectRatio = `${p.width} / ${p.height}`
  const f = el('figure', {}, pic); if (p.src) f.append(el('figcaption', { textContent: p.caption }))
  f.style.setProperty('--r', p.width / p.height)
  return f
}))

// ---------- the 2022 skyline: windows light up near the cursor ----------
const city = document.getElementById('city'), still = matchMedia('(prefers-reduced-motion: reduce)')
const res = await fetch('img/skyline.svg')
if (res.ok) {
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
  const top = document.getElementById('top')
  top.addEventListener('pointermove', (e) => { mouse = new DOMPoint(e.clientX, e.clientY).matrixTransform(art.getScreenCTM().inverse()); ask() })
  top.addEventListener('pointerleave', () => { mouse = null; ask() })
  draw()
  let seen = true
  new IntersectionObserver(([e]) => { seen = e.isIntersecting }).observe(top)
  setInterval(() => { if (!seen || document.hidden || still.matches) return; for (let i = 0; i < 5; i++) { const w = panes[Math.random() * panes.length | 0]; w.on = Math.random() < 0.45 } ask() }, 700)
}
