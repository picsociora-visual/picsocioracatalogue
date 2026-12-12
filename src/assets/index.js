// Web-sized copies made by `npm run optimize-images` (originals stay in this folder).
// Re-run that script after adding or replacing photos.
import a from "./optimized/a.jpg";
import b from "./optimized/b.jpg";
import c from "./optimized/c.jpg";
import d from "./optimized/d.jpg";
import e from "./optimized/e.jpg";
import f from "./optimized/f.jpg";

const fileId = (index) => `PCS${String(index + 1).padStart(4, "0")}`;

const list = [a, b, c, d, e, f].map((src, index) => ({
  src,
  alt: fileId(index),
}));
export { list };

// Everything else in optimized/ except the a–f highlights.
const HIGHLIGHT_NAMES = /^\.\/optimized\/[a-f]\.jpg$/i;
const catalogueModules = import.meta.glob("./optimized/*.jpg", {
  eager: true,
  import: "default",
});
const catalogue = Object.entries(catalogueModules)
  .filter(([path]) => !HIGHLIGHT_NAMES.test(path))
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([, src], index) => ({ src, alt: fileId(list.length + index) }));

export { catalogue };
