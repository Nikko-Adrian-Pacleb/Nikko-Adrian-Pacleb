const el = (tag, props) => Object.assign(document.createElement(tag), props)

// Looping samples play while on screen, unless paused or motion is reduced.
for (const box of document.querySelectorAll('.loop')) {
  const video = box.querySelector('video'), button = el('button', { type: 'button', textContent: 'Play' })
  let wanted = !matchMedia('(prefers-reduced-motion: reduce)').matches, seen = false
  const update = () => { if (wanted && seen) video.play().catch(() => {}); else video.pause() }
  video.controls = false; box.append(button)
  for (const type of ['play', 'pause']) video.addEventListener(type, () => { button.textContent = video.paused ? 'Play' : 'Pause' })
  button.addEventListener('click', () => { wanted = video.paused; seen = true; update() })
  new IntersectionObserver(([entry]) => { seen = entry.isIntersecting; update() }, { threshold: 0.35 }).observe(box)
}
