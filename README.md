# PicSociora Catalogue

## Photography dashboard

The private dashboard is available at `/admin` on the Cloudflare Pages deployment. It lets an administrator prepare photos and publish them to the `main` branch. GitHub Pages only serves the public static catalogue; its `/admin` route cannot sign in or publish photos. Publishing on Cloudflare Pages updates the source branch, which triggers the site build.

### Set up Cloudflare Pages

1. In Cloudflare, create a Pages project connected to this GitHub repository and the `main` branch.
2. Set the build command to `npm run build` and the output directory to `dist`. Keep the repository root as the project root so Cloudflare discovers `functions/api/[[path]].js`.
3. In the Pages project settings, add these production variables:
   - `GITHUB_OWNER`: `picsociora-visual`
   - `GITHUB_REPO`: `picsocioracatalogue`
   - `GITHUB_BRANCH`: `main`
4. Add these as encrypted secrets, not frontend build variables:
   - `GITHUB_TOKEN`: a fine-grained GitHub token limited to this repository, with **Contents: read and write** permission.
   - `ADMIN_PASSWORD`: a unique, strong password for the photographer.
   - `SESSION_SECRET`: a random secret of at least 32 characters. Generate one with `node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"`.
5. Redeploy the Pages project, then open its URL followed by `/admin`. Add a custom domain to the Pages project if you want a stable dashboard address.

Cloudflare Pages Functions serves the API on the same origin as the dashboard. The GitHub token stays in Cloudflare, and the dashboard uses an HTTP-only, secure session cookie. Do not set `VITE_*` variables for credentials or expose the GitHub token in the frontend.

The dashboard resizes photos to WebP in the browser before sending them. It accepts JPG, JPEG, PNG, and WebP files up to 15 MB each, and publishes up to 10 photos together. Admins can drop photos into separate Highlights, Close-ups, Group photos, and Regular photos sections; highlight uploads can include multiple photos. New photo details are stored in `src/assets/portfolio.json`; optimized images are added under `src/assets/optimized/`. The public catalogue reads those files on its next build.

For production, also configure a Cloudflare rate-limiting rule for `/api/auth/login`. The function applies a basic per-isolate request limit; an edge rule provides a shared limit across isolates.

### Test locally

```sh
npm ci
npm run lint
npm run build
```

The admin API requires Cloudflare Pages environment variables and secrets, so its publishing workflow can only be exercised on a configured Pages deployment. Use the Cloudflare deployment's `/admin` URL to verify sign-in, upload, publish, and the updated public catalogue.

## Local development

```sh
npm ci
npm run dev
```

Create a production build with `npm run build`.

## GitHub Pages

The site is deployed from the `main` branch with GitHub Actions. In the repository settings, open **Pages** and set **Build and deployment → Source** to **GitHub Actions**. Each push to `main` then builds and deploys the site.

The published site is available at <https://picsociora-visual.github.io/picsocioracatalogue/>.
