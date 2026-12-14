// Runs after `vite build`. GitHub Pages has no SPA rewrites, so every route needs its own
// HTML file or Pages answers with 404.html and an HTTP 404. This writes one file per route
// (flat, e.g. profile.html, so Pages serves /profile with a 200 and no trailing-slash redirect),
// each with its own title, description, canonical and Open Graph/Twitter tags, plus a real
// 404.html, robots.txt and sitemap.xml. The body stays client-rendered.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.join(root, "dist");
const { SITE, ROUTES, NOT_FOUND } = await import(pathToFileURL(path.join(root, "src/data/seo.js")).href);

const template = fs.readFileSync(path.join(dist, "index.html"), "utf8");
const SEO_BLOCK = /<!-- seo:start -->[\s\S]*<!-- seo:end -->/;
if (!SEO_BLOCK.test(template)) throw new Error("index.html is missing the <!-- seo:start --> … <!-- seo:end --> markers");

const escape = (value) =>
  String(value).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const absolute = (urlPath) => SITE.url + urlPath;

const headFor = (route) => {
  const url = route.path ? absolute(route.path === "/" ? "/" : route.path) : null;
  const image = absolute(SITE.image);
  const tags = [
    `<title>${escape(route.title)}</title>`,
    `<meta name="description" content="${escape(route.description)}" />`,
    route.noindex && `<meta name="robots" content="noindex" />`,
    url && `<link rel="canonical" href="${url}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="${escape(SITE.name)}" />`,
    `<meta property="og:title" content="${escape(route.title)}" />`,
    `<meta property="og:description" content="${escape(route.description)}" />`,
    url && `<meta property="og:url" content="${url}" />`,
    `<meta property="og:image" content="${image}" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta property="og:image:alt" content="${escape(SITE.imageAlt)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escape(route.title)}" />`,
    `<meta name="twitter:description" content="${escape(route.description)}" />`,
    `<meta name="twitter:image" content="${image}" />`,
  ];
  return tags.filter(Boolean).join("\n    ");
};

const render = (route) => template.replace(/<title>[\s\S]*?<\/title>\s*/, "").replace(SEO_BLOCK, headFor(route));

for (const route of [...ROUTES, NOT_FOUND]) {
  const target = path.join(dist, route.file);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, render(route));
}

const today = new Date().toISOString().slice(0, 10);
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${ROUTES.map((route) => `  <url><loc>${absolute(route.path)}</loc><lastmod>${today}</lastmod></url>`).join("\n")}
</urlset>
`;
fs.writeFileSync(path.join(dist, "sitemap.xml"), sitemap);
fs.writeFileSync(path.join(dist, "robots.txt"), `User-agent: *\nAllow: /\n\nSitemap: ${absolute("/sitemap.xml")}\n`);

console.log(`prerender: wrote ${[...ROUTES, NOT_FOUND].map((r) => r.file).join(", ")}, sitemap.xml, robots.txt`);
