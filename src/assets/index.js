// Web-sized copies made by `npm run optimize-images` (originals stay in this folder).
// Re-run that script after adding or replacing photos.
import a from './optimized/a.jpg'
import b from './optimized/b.jpg'
import c from './optimized/c.jpg'
import d from './optimized/d.jpg'
import e from './optimized/e.jpg'
import f from './optimized/f.jpg'

const list=[
    { src: a, alt: 'Highlight A' },
    { src: b, alt: 'Highlight B' },
    { src: c, alt: 'Highlight C' },
    { src: d, alt: 'Highlight D' },
    { src: e, alt: 'Highlight E' },
    { src: f, alt: 'Highlight F' },
]
export{list}

// Everything else in optimized/ except the a–f highlights.
const HIGHLIGHT_NAMES = /^\.\/optimized\/[a-f]\.jpg$/i;
const catalogueModules = import.meta.glob('./optimized/*.jpg', {
  eager: true,
  import: 'default',
});
const catalogue = Object.entries(catalogueModules)
  .filter(([path]) => !HIGHLIGHT_NAMES.test(path))
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([path, src]) => ({ src, alt: path.replace(/^\.\/optimized\//, '').replace(/\.[^.]+$/, '') }));

export { catalogue };
