import { lightSkyline } from './skyline.js'
import './loops.js'

// Palette and dot size pick one of the frames the app's engine rendered.
const lab = document.querySelector('.lab')
if (lab) {
  const picture = lab.querySelector('img'), size = lab.querySelector('input[type=range]'), out = lab.querySelector('output')
  const sizes = size.dataset.values.split(' ')
  const name = (palette, step) => `../img/creaitivity/ink-${palette}-${step}.webp`
  let latest = 0
  const show = async () => {
    const palette = lab.querySelector('input[type=radio]:checked'), turn = ++latest, next = new Image()
    out.textContent = size.ariaValueText = `${sizes[size.value]}%`
    next.src = name(palette.value, size.value)
    await next.decode().catch(() => {})
    if (turn !== latest || !next.naturalWidth) return
    picture.src = next.src
    picture.alt = `The street printed in ${palette.dataset.colors}, in dots of ${sizes[size.value]} percent.`
  }
  lab.addEventListener('input', show)
  lab.querySelector('.knobs').hidden = false
}

lightSkyline(document.getElementById('city'), document.getElementById('contact'), '../img/skyline.svg')
