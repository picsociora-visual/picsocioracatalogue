const SESSION_COOKIE = 'picsociora_admin';
const SESSION_DURATION = 8 * 60 * 60;
const MAX_IMAGES = 10;
const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
const MAX_REQUEST_BYTES = 24 * 1024 * 1024;
const PORTFOLIO_PATH = 'src/assets/portfolio.json';
const VALID_CATEGORIES = new Set(['reg', 'group', 'closeup']);
const rateLimits = new Map();

class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function jsonResponse(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Cache-Control': 'no-store',
      'Content-Type': 'application/json; charset=utf-8',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      ...headers,
    },
  });
}

function requireSameOrigin(request) {
  const origin = request.headers.get('Origin');
  if (!origin || origin !== new URL(request.url).origin) {
    throw new ApiError(403, 'Please open the dashboard from your studio website and try again.');
  }
}

function rateLimit(request, action, limit, windowSeconds) {
  const now = Date.now();
  const address =
    request.headers.get('x-real-ip') ||
    request.headers.get('x-forwarded-for')?.split(',')[0].trim() ||
    'unknown';
  const key = `${action}:${address}`;
  const current = rateLimits.get(key);
  if (!current || current.resetAt <= now) {
    rateLimits.set(key, { count: 1, resetAt: now + windowSeconds * 1000 });
    if (rateLimits.size > 10000) {
      for (const [storedKey, entry] of rateLimits) {
        if (entry.resetAt <= now) rateLimits.delete(storedKey);
      }
    }
    return;
  }
  if (current.count >= limit) {
    throw new ApiError(429, 'Too many attempts. Please wait a moment and try again.');
  }
  current.count += 1;
}

function base64UrlEncode(bytes) {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}

function base64UrlDecode(value) {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
  return Uint8Array.from(atob(padded), character => character.charCodeAt(0));
}

async function hmac(secret, value) {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify']
  );
  return new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(value)));
}

function constantTimeEqual(left, right) {
  let difference = left.length ^ right.length;
  const length = Math.max(left.length, right.length);
  for (let index = 0; index < length; index += 1) {
    difference |= (left[index % Math.max(1, left.length)] || 0) ^ (right[index % Math.max(1, right.length)] || 0);
  }
  return difference === 0;
}

async function createSession(secret) {
  const expiresAt = Math.floor(Date.now() / 1000) + SESSION_DURATION;
  const signature = await hmac(secret, `admin:${expiresAt}`);
  return `${expiresAt}.${base64UrlEncode(signature)}`;
}

async function isValidSession(request, secret) {
  const cookie = request.headers.get('Cookie') || '';
  const value = cookie
    .split(';')
    .map(part => part.trim())
    .find(part => part.startsWith(`${SESSION_COOKIE}=`))
    ?.slice(SESSION_COOKIE.length + 1);
  if (!value) return false;

  const [expiresAtText, signatureText, ...extra] = value.split('.');
  const expiresAt = Number(expiresAtText);
  if (extra.length || !Number.isSafeInteger(expiresAt) || expiresAt <= Math.floor(Date.now() / 1000)) return false;
  try {
    const key = await crypto.subtle.importKey(
      'raw',
      new TextEncoder().encode(secret),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['verify']
    );
    return await crypto.subtle.verify(
      'HMAC',
      key,
      base64UrlDecode(signatureText),
      new TextEncoder().encode(`admin:${expiresAt}`)
    );
  } catch {
    return false;
  }
}

function cookieHeader(value, maxAge) {
  return `${SESSION_COOKIE}=${value}; Path=/api; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAge}`;
}

function requireConfiguration(env) {
  if (!env.ADMIN_PASSWORD || !env.SESSION_SECRET || env.SESSION_SECRET.length < 32) {
    throw new ApiError(503, 'The dashboard is not configured yet. Please contact your site administrator.');
  }
}

function requireGitHubConfiguration(env) {
  if (!env.GITHUB_TOKEN || !env.GITHUB_OWNER || !env.GITHUB_REPO) {
    throw new ApiError(503, 'Publishing is not configured yet. Please contact your site administrator.');
  }
}

function githubHeaders(env) {
  return {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${env.GITHUB_TOKEN}`,
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'PicSociora-Photography-Dashboard',
  };
}

async function githubRequest(env, path, options = {}) {
  const response = await fetch(`https://api.github.com${path}`, {
    ...options,
    headers: { ...githubHeaders(env), ...options.headers },
  });
  if (options.allowNotFound && response.status === 404) return null;
  if (!response.ok) {
    if (
      response.status === 429 ||
      (response.status === 403 &&
        (response.headers.get('X-RateLimit-Remaining') === '0' || response.headers.has('Retry-After')))
    ) {
      const retryAfter = response.headers.get('Retry-After');
      throw new ApiError(429, retryAfter ? `Publishing is busy. Please try again in ${retryAfter} seconds.` : 'Publishing is busy. Please try again later.');
    }
    if (response.status === 409 || response.status === 422) {
      throw new ApiError(409, 'Your catalogue changed while these photos were publishing. Refresh and try again.');
    }
    if (response.status === 401 || response.status === 403) {
      throw new ApiError(502, 'The publishing service needs attention. Please contact your site administrator.');
    }
    throw new ApiError(502, 'Could not reach the publishing service. Please try again in a moment.');
  }
  return response.status === 204 ? null : response.json();
}

function repositoryPath(env, path) {
  return `/repos/${encodeURIComponent(env.GITHUB_OWNER)}/${encodeURIComponent(env.GITHUB_REPO)}${path}`;
}

async function getPortfolio(env, branch) {
  const encodedPath = PORTFOLIO_PATH.split('/').map(encodeURIComponent).join('/');
  const result = await githubRequest(
    env,
    `${repositoryPath(env, `/contents/${encodedPath}`)}?ref=${encodeURIComponent(branch)}`,
    { allowNotFound: true }
  );
  if (!result) return [];
  try {
    const bytes = Uint8Array.from(atob(result.content.replace(/\s/g, '')), character => character.charCodeAt(0));
    const portfolio = JSON.parse(new TextDecoder().decode(bytes));
    if (!Array.isArray(portfolio)) throw new Error('Invalid photography manifest');
    return portfolio;
  } catch (error) {
    console.error('Could not read the photography manifest', error);
    throw new ApiError(502, 'Your catalogue could not be read. Please contact your site administrator.');
  }
}

async function getRepositoryState(env) {
  const branch = env.GITHUB_BRANCH || 'main';
  const referencePath = `/git/ref/heads/${encodeURIComponent(branch)}`;
  const reference = await githubRequest(env, repositoryPath(env, referencePath));
  const headSha = reference.object.sha;
  const [headCommit, portfolio] = await Promise.all([
    githubRequest(env, repositoryPath(env, `/git/commits/${encodeURIComponent(headSha)}`)),
    getPortfolio(env, branch),
  ]);
  const tree = await githubRequest(
    env,
    repositoryPath(env, `/git/trees/${encodeURIComponent(headCommit.tree.sha)}?recursive=1`)
  );
  if (tree.truncated) {
    throw new ApiError(502, 'Your catalogue is too large to update safely. Please contact your site administrator.');
  }
  return { branch, headSha, baseTreeSha: headCommit.tree.sha, tree: tree.tree, portfolio };
}

async function commitRepositoryChanges(env, state, treeEntries, message) {
  const tree = await githubRequest(env, repositoryPath(env, '/git/trees'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ base_tree: state.baseTreeSha, tree: treeEntries }),
  });
  const commit = await githubRequest(env, repositoryPath(env, '/git/commits'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message,
      tree: tree.sha,
      parents: [state.headSha],
    }),
  });
  await githubRequest(env, repositoryPath(env, `/git/refs/heads/${encodeURIComponent(state.branch)}`), {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sha: commit.sha, force: false }),
  });
}

function bytesToBase64(bytes) {
  let binary = '';
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
  }
  return btoa(binary);
}

function safeSlug(value) {
  return typeof value === 'string' && value.length <= 80 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
}

function uniqueSlug(filename, usedSlugs) {
  const base = filename
    .replace(/\.webp$/i, '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80)
    .replace(/-+$/g, '') || 'photo';
  let slug = base;
  let suffix = 2;
  while (usedSlugs.has(slug)) {
    const tail = `-${suffix}`;
    slug = `${base.slice(0, 80 - tail.length).replace(/-+$/g, '')}${tail}`;
    suffix += 1;
  }
  return slug;
}

function isOptimizedPhotoPath(path) {
  const match = typeof path === 'string'
    ? path.match(/^src\/assets\/optimized\/(reg|group|closeup)\/(.+\.webp)$/i)
    : null;
  return Boolean(match && match[2].split('/').every(segment => segment && segment !== '.' && segment !== '..'));
}

function stripControlCharacters(value, preserveLineBreaks = false) {
  let sanitized = '';
  for (const character of value) {
    const code = character.charCodeAt(0);
    if (code <= 31 || (code >= 127 && code <= 159)) {
      if (preserveLineBreaks && code === 10) sanitized += '\n';
      else if (!preserveLineBreaks) sanitized += ' ';
      continue;
    }
    sanitized += character;
  }
  return sanitized;
}

function cleanText(value) {
  return stripControlCharacters(value).replace(/\s+/g, ' ').trim();
}

function validateEntry(entry, allowMissingDate = false) {
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
    throw new ApiError(400, 'A photo has missing details. Review the selected photos and try again.');
  }
  const title = typeof entry.title === 'string' ? cleanText(entry.title) : '';
  const description = typeof entry.description === 'string'
    ? stripControlCharacters(entry.description, true).trim()
    : '';
  const location = typeof entry.location === 'string' ? cleanText(entry.location) : '';
  if (!title || title.length > 120) {
    throw new ApiError(400, 'Photo titles must be between 1 and 120 characters.');
  }
  if (typeof entry.description !== 'string' || description.length > 500) {
    throw new ApiError(400, 'Photo descriptions can be up to 500 characters.');
  }
  if (!VALID_CATEGORIES.has(entry.category)) {
    throw new ApiError(400, 'Choose a valid photo category.');
  }
  const date = allowMissingDate && entry.date === ''
    ? ''
    : typeof entry.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(entry.date)
    ? new Date(`${entry.date}T00:00:00.000Z`)
    : null;
  if (
    date === null ||
    (date !== '' && (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== entry.date))
  ) {
    throw new ApiError(400, 'Add a valid photography date.');
  }
  if (typeof entry.location !== 'string' || location.length > 100) {
    throw new ApiError(400, 'Locations can be up to 100 characters.');
  }
  if (!safeSlug(entry.slug)) {
    throw new ApiError(400, 'Photo links can use lowercase letters, numbers, and hyphens.');
  }
  if (typeof entry.featured !== 'boolean') {
    throw new ApiError(400, 'Choose whether a photo should be featured.');
  }
  return {
    title,
    description,
    category: entry.category,
    date: entry.date,
    location,
    slug: entry.slug,
    featured: entry.featured,
  };
}

function ensureWebP(bytes) {
  if (
    bytes.length < 16 ||
    new TextDecoder().decode(bytes.subarray(0, 4)) !== 'RIFF' ||
    new TextDecoder().decode(bytes.subarray(8, 12)) !== 'WEBP'
  ) {
    throw new ApiError(400, 'A photo could not be prepared. Please choose a JPG, PNG, or WebP image and try again.');
  }
}

async function handleLogin(request, env) {
  requireConfiguration(env);
  requireSameOrigin(request);
  rateLimit(request, 'login', 8, 300);
  const contentLength = Number(request.headers.get('Content-Length') || 0);
  if (contentLength > 4096) throw new ApiError(413, 'The sign-in request is too large.');
  let body;
  try {
    body = await request.json();
  } catch {
    throw new ApiError(400, 'Enter your password and try again.');
  }
  if (
    !body ||
    typeof body !== 'object' ||
    Array.isArray(body) ||
    typeof body.password !== 'string' ||
    body.password.length > 1024
  ) {
    throw new ApiError(400, 'Enter your password and try again.');
  }

  const supplied = new TextEncoder().encode(body.password);
  const expected = new TextEncoder().encode(env.ADMIN_PASSWORD);
  if (!constantTimeEqual(supplied, expected)) {
    throw new ApiError(401, 'That password did not match. Please try again.');
  }
  return jsonResponse(
    { authenticated: true },
    200,
    { 'Set-Cookie': cookieHeader(await createSession(env.SESSION_SECRET), SESSION_DURATION) }
  );
}

async function readJsonObject(request, sizeMessage, bodyMessage) {
  const contentLength = Number(request.headers.get('Content-Length') || 0);
  if (contentLength > 16 * 1024) throw new ApiError(413, sizeMessage);
  let body;
  try {
    body = await request.json();
  } catch {
    throw new ApiError(400, bodyMessage);
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new ApiError(400, bodyMessage);
  }
  return body;
}

async function handleOverview(env) {
  requireGitHubConfiguration(env);
  const state = await getRepositoryState(env);
  const totalPhotographs = state.tree.filter(
    item => item.type === 'blob' && /^src\/assets\/optimized\/.+\.webp$/i.test(item.path)
  ).length;
  const uploadedPhotos = new Map(state.portfolio.map(photo => [photo.path, photo]));
  const branchPath = state.branch.split('/').map(encodeURIComponent).join('/');
  const assetPhotos = state.tree
    .filter(item => item.type === 'blob' && /^src\/assets\/optimized\/(reg|group|closeup)\/.+\.webp$/i.test(item.path))
    .sort((left, right) => left.path.localeCompare(right.path))
    .map(item => {
      const match = item.path.match(/^src\/assets\/optimized\/(reg|group|closeup)\/(.+\.webp)$/i);
      const category = match[1].toLowerCase();
      const relativePath = match[2];
      const assetPath = `./optimized/${category}/${relativePath}`;
      const photo = uploadedPhotos.get(assetPath);
      const filename = relativePath.split('/').pop();
      const featured = photo?.featured || (category === 'reg' && relativePath.toLowerCase().startsWith('highlight/'));
      const section = featured
        ? 'highlight'
        : category;
      const rawPath = item.path.split('/').map(encodeURIComponent).join('/');

      return {
        path: item.path,
        category,
        section,
        title: photo?.title || filename.replace(/\.webp$/i, '').replace(/[-_]+/g, ' '),
        description: photo?.description || '',
        date: photo?.date || '',
        location: photo?.location || '',
        slug: photo?.slug || '',
        featured: Boolean(featured),
        publishedAt: photo?.publishedAt || null,
        src: `https://raw.githubusercontent.com/${encodeURIComponent(env.GITHUB_OWNER)}/${encodeURIComponent(env.GITHUB_REPO)}/${branchPath}/${rawPath}`,
      };
    });
  const recentUploads = [...state.portfolio]
    .filter(item => typeof item.publishedAt === 'string')
    .sort((left, right) => right.publishedAt.localeCompare(left.publishedAt))
    .slice(0, 6)
    .map(({ title, category, location, slug, publishedAt }) => ({ title, category, location, slug, publishedAt }));
  const totalUploads = state.portfolio.filter(item => typeof item.publishedAt === 'string').length;
  return jsonResponse({ totalPhotographs, totalUploads, recentUploads, assetPhotos });
}

async function handleUpdatePhoto(request, env) {
  requireSameOrigin(request);
  rateLimit(request, 'update', 20, 60);
  requireGitHubConfiguration(env);
  let body;
  let replacementBytes = null;
  if (request.headers.get('Content-Type')?.toLowerCase().startsWith('multipart/form-data')) {
    const contentLength = Number(request.headers.get('Content-Length') || 0);
    if (contentLength > MAX_REQUEST_BYTES) {
      throw new ApiError(413, 'The replacement photo is too large.');
    }

    let formData;
    try {
      formData = await request.formData();
    } catch {
      throw new ApiError(400, 'The replacement photo could not be read. Choose it again and retry.');
    }
    try {
      body = JSON.parse(formData.get('details'));
    } catch {
      throw new ApiError(400, 'Photo details could not be read.');
    }
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      throw new ApiError(400, 'Photo details could not be read.');
    }

    const file = formData.get('photo');
    if (!file || typeof file.arrayBuffer !== 'function' || file.size > MAX_IMAGE_BYTES || file.size < 16) {
      throw new ApiError(413, 'The replacement photo must be smaller than 4 MB.');
    }
    replacementBytes = new Uint8Array(await file.arrayBuffer());
    ensureWebP(replacementBytes);
  } else {
    body = await readJsonObject(request, 'The photo details are too large.', 'Photo details could not be read.');
  }
  if (!isOptimizedPhotoPath(body.path)) {
    throw new ApiError(400, 'Choose a photo from the catalogue to update.');
  }

  const state = await getRepositoryState(env);
  const photoFile = state.tree.find(item => item.type === 'blob' && item.path === body.path);
  if (!photoFile) throw new ApiError(404, 'That photo is no longer in the catalogue. Refresh and try again.');

  const currentManifestPath = `./${body.path.slice('src/assets/'.length)}`;
  const currentPhoto = state.portfolio.find(photo => photo.path === currentManifestPath);
  const usedSlugs = new Set(
    state.portfolio
      .filter(photo => photo.path !== currentManifestPath)
      .map(photo => photo.slug)
  );
  const filename = body.path.split('/').pop();
  const entry = validateEntry({
    ...body,
    slug: currentPhoto?.slug || uniqueSlug(filename, usedSlugs),
  }, true);
  if (entry.featured && entry.category !== 'reg') {
    throw new ApiError(400, 'Highlights must use the Regular photo category.');
  }
  if (usedSlugs.has(entry.slug)) {
    throw new ApiError(409, 'Another photo already uses that photo link. Refresh and try again.');
  }

  const currentCategory = body.path.split('/')[3].toLowerCase();
  const isNestedHighlight = currentCategory === 'reg' && body.path.toLowerCase().includes('/highlight/');
  const shouldMoveToCategoryRoot =
    currentCategory !== entry.category || (isNestedHighlight && !entry.featured);
  let nextPath = body.path;
  if (shouldMoveToCategoryRoot) {
    const extension = '.webp';
    const basename = filename.slice(0, -extension.length);
    let targetFilename = filename;
    let suffix = 2;
    nextPath = `src/assets/optimized/${entry.category}/${targetFilename}`;
    while (state.tree.some(item => item.path === nextPath)) {
      targetFilename = `${basename}-${suffix}${extension}`;
      nextPath = `src/assets/optimized/${entry.category}/${targetFilename}`;
      suffix += 1;
    }
  }

  const nextManifestPath = `./${nextPath.slice('src/assets/'.length)}`;
  const updatedPhoto = {
    ...(currentPhoto || {}),
    ...entry,
    path: nextManifestPath,
  };
  const portfolio = currentPhoto
    ? state.portfolio.map(photo => photo.path === currentManifestPath ? updatedPhoto : photo)
    : [...state.portfolio, updatedPhoto];
  const treeEntries = [];
  let replacementSha;
  if (replacementBytes) {
    const blob = await githubRequest(env, repositoryPath(env, '/git/blobs'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: bytesToBase64(replacementBytes), encoding: 'base64' }),
    });
    replacementSha = blob.sha;
  }
  if (nextPath !== body.path || replacementSha) {
    treeEntries.push({ path: nextPath, mode: '100644', type: 'blob', sha: replacementSha || photoFile.sha });
  }
  if (nextPath !== body.path) {
    treeEntries.push({ path: body.path, mode: '100644', type: 'blob', sha: null });
  }
  const portfolioBlob = await githubRequest(env, repositoryPath(env, '/git/blobs'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ content: `${JSON.stringify(portfolio, null, 2)}\n`, encoding: 'utf-8' }),
  });
  treeEntries.push({ path: PORTFOLIO_PATH, mode: '100644', type: 'blob', sha: portfolioBlob.sha });

  await commitRepositoryChanges(env, state, treeEntries, `Update photography: ${entry.title}`);
  return jsonResponse({ updated: true, message: 'Photo updated.' });
}

async function handleDeletePhoto(request, env) {
  requireSameOrigin(request);
  rateLimit(request, 'delete', 20, 60);
  requireGitHubConfiguration(env);
  const body = await readJsonObject(request, 'The photo request is too large.', 'Photo request could not be read.');
  if (!isOptimizedPhotoPath(body.path)) {
    throw new ApiError(400, 'Choose a photo from the catalogue to delete.');
  }

  const state = await getRepositoryState(env);
  const photoFile = state.tree.find(item => item.type === 'blob' && item.path === body.path);
  if (!photoFile) throw new ApiError(404, 'That photo is no longer in the catalogue. Refresh and try again.');

  const manifestPath = `./${body.path.slice('src/assets/'.length)}`;
  const portfolio = state.portfolio.filter(photo => photo.path !== manifestPath);
  const treeEntries = [{ path: body.path, mode: '100644', type: 'blob', sha: null }];
  if (portfolio.length !== state.portfolio.length) {
    const portfolioBlob = await githubRequest(env, repositoryPath(env, '/git/blobs'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: `${JSON.stringify(portfolio, null, 2)}\n`, encoding: 'utf-8' }),
    });
    treeEntries.push({ path: PORTFOLIO_PATH, mode: '100644', type: 'blob', sha: portfolioBlob.sha });
  }

  const filename = body.path.split('/').pop().replace(/\.webp$/i, '');
  await commitRepositoryChanges(env, state, treeEntries, `Delete photography: ${filename}`);
  return jsonResponse({ deleted: true, message: 'Photo deleted from the catalogue.' });
}

async function handlePublish(request, env) {
  requireSameOrigin(request);
  rateLimit(request, 'publish', 20, 60);
  requireGitHubConfiguration(env);
  const contentLength = Number(request.headers.get('Content-Length') || 0);
  if (contentLength > MAX_REQUEST_BYTES) {
    throw new ApiError(413, 'This upload is too large. Publish fewer photos at a time.');
  }

  let formData;
  try {
    formData = await request.formData();
  } catch {
    throw new ApiError(400, 'The selected photos could not be read. Choose them again and retry.');
  }
  const files = formData.getAll('photos');
  let entries;
  try {
    entries = JSON.parse(formData.get('entries'));
  } catch {
    throw new ApiError(400, 'Photo details could not be read. Review them and try again.');
  }
  if (!Array.isArray(entries) || !files.length || files.length !== entries.length || files.length > MAX_IMAGES) {
    throw new ApiError(400, `Choose between 1 and ${MAX_IMAGES} photos and add details for each one.`);
  }

  const validatedEntries = entries.map(validateEntry);
  const totalBytes = files.reduce((total, file) => total + (typeof file.size === 'number' ? file.size : 0), 0);
  if (totalBytes > MAX_REQUEST_BYTES) {
    throw new ApiError(413, 'This upload is too large. Publish fewer photos at a time.');
  }
  if (files.some(file => !file || typeof file.arrayBuffer !== 'function' || file.size > MAX_IMAGE_BYTES || file.size < 16)) {
    throw new ApiError(413, 'Each prepared photo must be smaller than 4 MB. Remove large photos and try again.');
  }
  const preparedFiles = [];
  for (const file of files) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    ensureWebP(bytes);
    preparedFiles.push(bytes);
  }
  const slugs = new Set();
  for (const entry of validatedEntries) {
    if (slugs.has(entry.slug)) throw new ApiError(409, 'Each photo needs a different photo link.');
    slugs.add(entry.slug);
  }
  const state = await getRepositoryState(env);
  const existingSlugs = new Set(state.portfolio.map(item => item.slug));
  if (validatedEntries.some(entry => existingSlugs.has(entry.slug))) {
    throw new ApiError(409, 'A photo with that link is already published. Change the photo link and try again.');
  }

  const existingPaths = new Set(state.tree.map(item => item.path));
  const now = new Date().toISOString();
  const newEntries = [];
  const treeEntries = [];

  for (let index = 0; index < files.length; index += 1) {
    const entry = validatedEntries[index];
    const bytes = preparedFiles[index];
    const directory = `src/assets/optimized/${entry.category}`;
    let filename = `${entry.slug}.webp`;
    let suffix = 2;
    while (existingPaths.has(`${directory}/${filename}`)) {
      filename = `${entry.slug}-${suffix}.webp`;
      suffix += 1;
    }
    const path = `${directory}/${filename}`;
    existingPaths.add(path);
    const blob = await githubRequest(env, repositoryPath(env, '/git/blobs'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: bytesToBase64(bytes), encoding: 'base64' }),
    });
    treeEntries.push({ path, mode: '100644', type: 'blob', sha: blob.sha });
    newEntries.push({ ...entry, path: `./optimized/${entry.category}/${filename}`, publishedAt: now });
  }

  const portfolioBlob = await githubRequest(env, repositoryPath(env, '/git/blobs'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      content: `${JSON.stringify([...state.portfolio, ...newEntries], null, 2)}\n`,
      encoding: 'utf-8',
    }),
  });
  treeEntries.push({ path: PORTFOLIO_PATH, mode: '100644', type: 'blob', sha: portfolioBlob.sha });

  await commitRepositoryChanges(
    env,
    state,
    treeEntries,
    `Publish photography: ${validatedEntries.map(entry => entry.title).slice(0, 3).join(', ')}`
  );

  return jsonResponse({ published: newEntries.length, message: `${newEntries.length} ${newEntries.length === 1 ? 'photo is' : 'photos are'} published.` });
}

async function handleRequest(request, env) {
  const url = new URL(request.url);
  const method = request.method.toUpperCase();
  if (url.pathname === '/api/auth/session' && method === 'GET') {
    requireConfiguration(env);
    return jsonResponse({ authenticated: await isValidSession(request, env.SESSION_SECRET) });
  }
  if (url.pathname === '/api/auth/login' && method === 'POST') return handleLogin(request, env);
  if (url.pathname === '/api/auth/logout' && method === 'POST') {
    requireSameOrigin(request);
    return jsonResponse({ authenticated: false }, 200, { 'Set-Cookie': cookieHeader('', 0) });
  }

  if (!url.pathname.startsWith('/api/admin/')) {
    throw new ApiError(404, 'That page could not be found.');
  }
  requireConfiguration(env);
  if (!(await isValidSession(request, env.SESSION_SECRET))) {
    throw new ApiError(401, 'Your session has ended. Sign in again to continue.');
  }
  if (url.pathname === '/api/admin/overview' && method === 'GET') {
    rateLimit(request, 'overview', 60, 60);
    return handleOverview(env);
  }
  if (url.pathname === '/api/admin/publish' && method === 'POST') return handlePublish(request, env);
  if (url.pathname === '/api/admin/update' && method === 'POST') return handleUpdatePhoto(request, env);
  if (url.pathname === '/api/admin/delete' && method === 'POST') return handleDeletePhoto(request, env);
  throw new ApiError(404, 'That page could not be found.');
}

export async function handleAdminApi(request, env) {
  try {
    return await handleRequest(request, env);
  } catch (error) {
    if (error instanceof ApiError) return jsonResponse({ error: error.message }, error.status);
    console.error('Photography dashboard request failed', error);
    return jsonResponse({ error: 'Something went wrong. Please try again or contact your site administrator.' }, 500);
  }
}
