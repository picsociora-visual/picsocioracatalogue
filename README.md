# PicSociora Catalogue

## Photography dashboard

The public catalogue stays on GitHub Pages at <https://picsociora.my.id/>. The private dashboard and its API run on Vercel at <https://studio.picsociora.my.id/>. The dashboard requires a password; a separate URL is not an access-control mechanism.

### Set up Vercel

1. The Vercel project `picsocioracatalogue` is already created and deployed. Its build command is `npm run build`, output directory is `dist`, and `vercel.json` configures Vite and API routing.
2. Configure these Vercel environment variables for Preview and Production:
   - `GITHUB_OWNER`: `picsociora-visual`
   - `GITHUB_REPO`: `picsocioracatalogue`
   - `GITHUB_BRANCH`: `main`
3. Add these as encrypted Vercel environment variables, never as `VITE_*` variables:
   - `GITHUB_TOKEN`: a fine-grained GitHub token limited to this repository, with **Contents: read and write** permission.
   - `ADMIN_PASSWORD`: a unique, strong password for the photographer.
   - `SESSION_SECRET`: a random secret of at least 32 characters. Generate one with `node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"`.
4. Redeploy after setting the variables and verify sign-in, upload, and publishing on the protected Vercel preview.
5. Once the variables are configured, finish connecting `studio.picsociora.my.id`: add a CNAME at your DNS provider with host `studio` and target `28aa44f0fc828959.vercel-dns-017.com`. Keep the apex `picsociora.my.id` pointed at GitHub Pages; do not change its nameservers. Verify that the GitHub Pages catalogue updates after a photo publication.

The current Vercel deployment was uploaded directly from the CLI. For automatic Vercel deployments after code changes, install Vercel's GitHub App and connect this repository in the Vercel project settings. Photo publishing does not depend on that integration; it commits to GitHub and triggers the existing Pages workflow.

The Vercel Function keeps the GitHub token server-side and uses an HTTP-only, secure session cookie. Do not expose the token in frontend build variables or commit secrets to the repository.

The dashboard accepts JPG, JPEG, PNG, and WebP source images up to 15 MB each, optimizes them to WebP in the browser, and publishes up to 10 photos sequentially. Each optimized photo is sent in its own request to stay within Vercel's default request-body limit. Admins can drop photos into Highlights, Close-ups, Group photos, and Regular photos sections. New photo details are stored in `src/assets/portfolio.json`; optimized images are added under `src/assets/optimized/`. The dashboard history displays optimized WebP photos grouped by those sections, where admins can update photo details or remove a photo from the catalogue. Removing a photo keeps any original JPEG source in the repository. GitHub Pages publishes photo changes on the next site build.

### Test locally

```sh
npm ci
npm run lint
npm run build
```

`npm run dev` starts the Vite frontend only; it does not run the admin API. To test the API locally, use `npx vercel dev` after configuring the required environment variables with Vercel. Never place production secrets in frontend variables.

## GitHub Pages

The public site is deployed from the `main` branch with GitHub Actions. In the repository settings, open **Pages** and set **Build and deployment → Source** to **GitHub Actions**. Each push to `main` then builds and deploys the catalogue.
