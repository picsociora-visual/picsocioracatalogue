// Web-sized WebP copies for the site; source photos stay untouched.
import uploadedPhotos from "./portfolio.json";

const fileId = (index) => `PCS${String(index + 1).padStart(4, "0")}`;
const uploadedPaths = new Set(uploadedPhotos.map(photo => photo.path));

const highlightModules = import.meta.glob("./optimized/reg/highlight/*.webp", {
  eager: true,
  import: "default",
});
const baseHighlights = Object.entries(highlightModules)
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([path, src], index) => ({
    path,
    src,
    alt: fileId(index),
    category: "reg",
  }))
  .filter(photo => !uploadedPaths.has(photo.path))
  .map(({ src, alt, category }) => ({ src, alt, category }));

// Include images in each category folder, excluding the separate highlights.
const catalogueModules = import.meta.glob("./optimized/**/*.webp", {
  eager: true,
  import: "default",
});
const uploadedImages = uploadedPhotos.map(photo => ({
  ...photo,
  src: catalogueModules[photo.path],
  alt: photo.title,
}));
const highlights = [
  ...baseHighlights,
  ...uploadedImages.filter(photo => photo.featured),
];
const catalogue = Object.entries(catalogueModules)
  .filter(([path]) => !path.includes("/highlight/") && !uploadedPaths.has(path))
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([path, src], index) => ({
    src,
    alt: fileId(baseHighlights.length + index),
    category: path.split("/")[2],
  }))
  .concat(uploadedImages.filter(photo => !photo.featured));

export { highlights };
export { catalogue };
