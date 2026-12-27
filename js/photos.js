// Every photo on both pages is listed here.
// To add one: put the file in img/photos/ (about 1600 px on the long side is plenty),
// then add a line with its path, size in pixels, a caption, and alt text.
// A line with `src: null` holds a place for a photo that hasn't arrived yet.
// `link` and `linkText` are optional and point at the project behind the photo (classic page only).

// Set this to true to see the empty places as marked boxes on both pages.
export const showEmpty = false

export const gallery = [
  { src: 'img/photos/yosemite-falls.jpg', width: 1024, height: 768, caption: 'Top of the falls, Yosemite', alt: 'A river running over pale granite toward a valley of pine trees under a bright cloudy sky.' },
  { src: 'img/photos/campanile-night.jpg', width: 768, height: 1024, caption: 'The Campanile after dark', alt: 'The Campanile clock tower at UC Berkeley lit up against a dark blue night sky.' },
  { src: null, width: 1024, height: 768, caption: 'Photo to come: travel', alt: '' },
  { src: 'img/photos/yosemite-cliff.jpg', width: 768, height: 1024, caption: 'Granite and pines, Yosemite', alt: 'A tall granite dome rising behind dark pine trees.' },
  { src: 'img/photos/pink-street.jpg', width: 1134, height: 1142, caption: 'Pink sky, stitched from two shots', link: '#panoramas', linkText: 'How it was stitched', alt: 'A street crossing under a pink and violet evening sky.' },
  { src: null, width: 768, height: 1024, caption: 'Photo to come: friends or family', alt: '' },
  { src: 'img/photos/campanile-blend.jpg', width: 768, height: 1024, caption: 'Day blended into night', link: '#blending', linkText: 'How it was blended', alt: 'The Campanile with a daytime sky on the left fading into night on the right.' },
  { src: 'img/photos/atrium-panorama.jpg', width: 1357, height: 340, caption: 'Three photos, one atrium', link: '#panoramas', linkText: 'How it was stitched', alt: 'A wide panorama of a round, brightly lit atrium.' },
]

// One list per place. The first photo is the one the 3D page shows.
export const work = {
  emcore: [{ src: null, caption: 'Photo to come: EMCORE' }],
  coupang: [{ src: null, caption: 'Photo to come: Coupang' }],
  slb: [{ src: null, caption: 'Photo to come: SLB' }],
  jpl: [{ src: null, caption: 'Photo to come: NASA JPL' }],
  sailboat: [{ src: null, caption: 'Photo to come: the ocean drone' }],
  orama: [{ src: null, caption: 'Photo to come: the autonomous drone' }],
}
