import { gallery, work, showEmpty } from './photos.js'
import { lightSkyline } from './skyline.js'

// ---------- photos ----------
const el = (tag, props, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e }
const slot = (p) => p.src ? el('img', { src: p.src, alt: p.alt ?? p.caption, loading: 'lazy' }) : el('span', { className: 'empty', textContent: p.caption })
for (const box of document.querySelectorAll('[data-work]')) {
  const list = (work[box.dataset.work] ?? []).filter((p) => p.src || showEmpty)
  if (!list.length) { box.remove(); continue }
  box.append(...list.map((p) => {
    const pic = slot(p), r = p.width / p.height || 1.5
    pic.style.aspectRatio = r
    const f = el('figure', {}, pic); if (p.src) f.append(el('figcaption', { textContent: p.caption }))
    f.style.setProperty('--r', r)
    return f
  }))
}
document.getElementById('gallery').append(...gallery.filter((p) => p.src || showEmpty).map((p) => {
  const pic = slot(p)
  pic.style.aspectRatio = `${p.width} / ${p.height}`
  const f = el('figure', {}, pic); if (p.src) f.append(el('figcaption', { textContent: p.caption }))
  if (p.src && p.link) f.lastChild.append(el('a', { href: p.link, textContent: p.linkText }))
  f.style.setProperty('--r', p.width / p.height)
  return f
}))

// ---------- before and after ----------
for (const box of document.querySelectorAll('.compare')) {
  const range = box.querySelector('input'), set = () => box.style.setProperty('--n', range.value)
  range.addEventListener('input', set); set()
}

// ---------- looping samples: play while on screen, unless paused or motion is reduced ----------
for (const box of document.querySelectorAll('.loop')) {
  const video = box.querySelector('video'), button = el('button', { type: 'button', textContent: 'Play' })
  let wanted = !matchMedia('(prefers-reduced-motion: reduce)').matches, seen = false
  const update = () => { if (wanted && seen) video.play().catch(() => {}); else video.pause() }
  video.controls = false; box.append(button)
  for (const type of ['play', 'pause']) video.addEventListener(type, () => { button.textContent = video.paused ? 'Play' : 'Pause' })
  button.addEventListener('click', () => { wanted = video.paused; seen = true; update() })
  new IntersectionObserver(([entry]) => { seen = entry.isIntersecting; update() }, { threshold: 0.35 }).observe(box)
}

lightSkyline(document.getElementById('city'), document.getElementById('contact'))
