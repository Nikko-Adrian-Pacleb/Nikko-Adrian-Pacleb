import { gallery, work, showEmpty } from './photos.js'
import { lightSkyline } from './skyline.js'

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

// ---------- before and after ----------
for (const box of document.querySelectorAll('.compare')) box.querySelector('input').addEventListener('input', (e) => box.style.setProperty('--x', e.target.value + '%'))

lightSkyline(document.getElementById('city'), document.getElementById('contact'))
