// Web-sized copies made by `npm run optimize-images` (originals stay in this folder).
// Re-run that script after adding or replacing photos.
import a from "./optimized/reg/a.jpg";
import b from "./optimized/reg/b.jpg";
import c from "./optimized/reg/c.jpg";
import d from "./optimized/reg/d.jpg";
import e from "./optimized/reg/e.jpg";
import f from "./optimized/reg/f.jpg";

const fileId = (index) => `PCS${String(index + 1).padStart(4, "0")}`;

const list = [a, b, c, d, e, f].map((src, index) => ({
  src,
  alt: fileId(index),
  category: "reg",
}));
export { list };

// Include images in each category folder, excluding the a–f highlights above.
const HIGHLIGHT_NAMES = /^\.\/optimized\/reg\/[a-f]\.jpg$/i;
const catalogueModules = import.meta.glob("./optimized/**/*.jpg", {
  eager: true,
  import: "default",
});
const catalogue = Object.entries(catalogueModules)
  .filter(([path]) => !HIGHLIGHT_NAMES.test(path))
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([path, src], index) => ({
    src,
    alt: fileId(list.length + index),
    category: path.split("/")[2],
  }));

export { catalogue };
