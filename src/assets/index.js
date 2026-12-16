// Web-sized WebP copies for the site; source photos stay untouched.

const fileId = (index) => `PCS${String(index + 1).padStart(4, "0")}`;

const highlightModules = import.meta.glob("./optimized/reg/highlight/*.webp", {
  eager: true,
  import: "default",
});
const highlights = Object.entries(highlightModules)
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([, src], index) => ({
    src,
    alt: fileId(index),
    category: "reg",
  }));
export { highlights };

// Include images in each category folder, excluding the separate highlights.
const catalogueModules = import.meta.glob("./optimized/**/*.webp", {
  eager: true,
  import: "default",
});
const catalogue = Object.entries(catalogueModules)
  .filter(([path]) => !path.includes("/highlight/"))
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([path, src], index) => ({
    src,
    alt: fileId(highlights.length + index),
    category: path.split("/")[2],
  }));

export { catalogue };
