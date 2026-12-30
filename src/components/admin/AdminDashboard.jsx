import { useCallback, useEffect, useRef, useState } from 'react';

const MAX_FILE_BYTES = 15 * 1024 * 1024;
const MAX_IMAGES = 10;
const API_BASE = '/api';

const categories = [
  { value: 'reg', label: 'Regular' },
  { value: 'group', label: 'Group' },
  { value: 'closeup', label: 'Close-up' },
];

const uploadSections = [
  { value: 'highlight', label: 'Highlights', description: 'Featured photos shown in the highlights gallery.', category: 'reg', featured: true },
  { value: 'closeup', label: 'Close-ups', description: 'Detail and close-up photographs.', category: 'closeup', featured: false },
  { value: 'group', label: 'Group photos', description: 'Photos featuring a group of people.', category: 'group', featured: false },
  { value: 'reg', label: 'Regular photos', description: 'Portraits and other catalogue photographs.', category: 'reg', featured: false },
];

const today = () =>
  new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);

const slugify = value =>
  value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80);

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    credentials: 'same-origin',
    ...options,
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 405) {
      throw new Error('This site does not provide the dashboard API. Open https://studio.picsociora.my.id; GitHub Pages only serves the public catalogue.');
    }
    throw new Error(result.error || 'Something went wrong. Please try again.');
  }
  return result;
}

function makeDraft(file, usedSlugs, section) {
  const baseSlug = slugify(file.name.replace(/\.[^.]+$/, '')) || 'photograph';
  let slug = baseSlug;
  let suffix = 2;
  while (usedSlugs.has(slug)) {
    slug = `${baseSlug}-${suffix}`;
    suffix += 1;
  }
  usedSlugs.add(slug);

  return {
    id: crypto.randomUUID(),
    file,
    preview: URL.createObjectURL(file),
    title: file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '),
    description: '',
    category: section.category,
    date: today(),
    location: '',
    slug,
    featured: section.featured,
  };
}

function validateSourceFile(file) {
  const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
  const allowedExtensions = /\.(jpe?g|png|webp)$/i;
  if (!allowedExtensions.test(file.name) || (file.type && !allowedTypes.includes(file.type))) {
    return 'Choose a JPG, PNG, or WebP image.';
  }
  if (file.size > MAX_FILE_BYTES) {
    return 'Each photo must be smaller than 15 MB.';
  }
  return null;
}

async function optimizePhoto(file) {
  const bitmap = await createImageBitmap(file);
  if (bitmap.width > 12000 || bitmap.height > 12000 || bitmap.width * bitmap.height > 60000000) {
    bitmap.close();
    throw new Error(`${file.name} is too large to prepare. Choose a smaller image.`);
  }

  const scale = Math.min(1, 1800 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext('2d');
  if (!context) {
    bitmap.close();
    throw new Error(`Could not prepare ${file.name}. Please try another image.`);
  }
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  const optimized = await new Promise(resolve => canvas.toBlob(resolve, 'image/webp', 0.84));
  if (!optimized || optimized.type !== 'image/webp') {
    throw new Error(`Could not prepare ${file.name} as a WebP image.`);
  }
  if (optimized.size > 4 * 1024 * 1024) {
    throw new Error(`${file.name} is still too large after optimization. Choose a smaller image.`);
  }
  return optimized;
}

function publishPhotos(formData, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${API_BASE}/admin/publish`);
    xhr.withCredentials = true;
    xhr.upload.addEventListener('progress', event => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100));
    });
    xhr.addEventListener('load', () => {
      let result;
      try {
        result = JSON.parse(xhr.responseText);
      } catch {
        reject(new Error('The upload could not be completed. Please try again.'));
        return;
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(result);
      } else {
        reject(new Error(result.error || 'The upload could not be completed. Please try again.'));
      }
    });
    xhr.addEventListener('error', () => reject(new Error('Connection lost. Check your internet and try again.')));
    xhr.addEventListener('abort', () => reject(new Error('The upload was cancelled.')));
    xhr.send(formData);
  });
}

function Field({ label, hint, children }) {
  return (
    <label className="grid gap-1.5 text-sm text-neutral-700">
      <span className="font-medium">{label}</span>
      {children}
      {hint && <span className="text-xs leading-relaxed text-neutral-500">{hint}</span>}
    </label>
  );
}

function AdminDashboard() {
  const [session, setSession] = useState('checking');
  const [dashboardLoading, setDashboardLoading] = useState(false);
  const [overview, setOverview] = useState(null);
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [drafts, setDrafts] = useState([]);
  const [selectionError, setSelectionError] = useState('');
  const [draggingSection, setDraggingSection] = useState('');
  const [publishing, setPublishing] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadMessage, setUploadMessage] = useState('');
  const [publishError, setPublishError] = useState('');
  const [notice, setNotice] = useState('');
  const [editingPhoto, setEditingPhoto] = useState(null);
  const [photoActionPath, setPhotoActionPath] = useState('');
  const [photoActionError, setPhotoActionError] = useState('');
  const [photoActionNotice, setPhotoActionNotice] = useState('');
  const fileInput = useRef(null);
  const editImageInput = useRef(null);
  const fileInputSection = useRef(uploadSections[3]);
  const objectUrls = useRef(new Set());

  const refreshOverview = useCallback(async () => {
    setDashboardLoading(true);
    try {
      const data = await request('/admin/overview');
      setOverview(data);
      setPublishError('');
    } catch (error) {
      setPublishError(error.message);
    } finally {
      setDashboardLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const urls = objectUrls.current;
    request('/auth/session')
      .then(data => {
        if (!active) return;
        if (data.authenticated) {
          setSession('authenticated');
          refreshOverview();
        } else {
          setSession('signed-out');
        }
      })
      .catch(error => {
        if (active) {
          setLoginError(error.message);
          setSession('unavailable');
        }
      });

    return () => {
      active = false;
      urls.forEach(url => URL.revokeObjectURL(url));
      urls.clear();
    };
  }, [refreshOverview]);

  const addFiles = (fileList, section) => {
    const usedSlugs = new Set(drafts.map(draft => draft.slug));
    const next = [];
    const messages = [];

    for (const file of Array.from(fileList)) {
      const problem = validateSourceFile(file);
      if (problem) {
        messages.push(`${file.name}: ${problem}`);
      } else if (drafts.length + next.length >= MAX_IMAGES) {
        messages.push(`You can publish up to ${MAX_IMAGES} photos at a time.`);
        break;
      } else {
        const draft = makeDraft(file, usedSlugs, section);
        objectUrls.current.add(draft.preview);
        next.push(draft);
      }
    }

    if (next.length) {
      setDrafts(current => [...current, ...next]);
      setPublishError('');
      setNotice('');
    }
    setSelectionError(messages.join(' '));
  };

  const updateDraft = (id, field, value) => {
    setDrafts(current => current.map(draft => (draft.id === id ? { ...draft, [field]: value } : draft)));
    setPublishError('');
  };

  const removeDraft = id => {
    const draft = drafts.find(item => item.id === id);
    if (draft) {
      URL.revokeObjectURL(draft.preview);
      objectUrls.current.delete(draft.preview);
    }
    setDrafts(current => current.filter(item => item.id !== id));
  };

  const handleLogin = async event => {
    event.preventDefault();
    setLoginError('');
    try {
      await request('/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      setPassword('');
      setSession('authenticated');
      await refreshOverview();
    } catch (error) {
      setLoginError(error.message);
    }
  };

  const handleLogout = async () => {
    try {
      await request('/auth/logout', { method: 'POST' });
      drafts.forEach(draft => URL.revokeObjectURL(draft.preview));
      objectUrls.current.clear();
      setSession('signed-out');
      setOverview(null);
      setDrafts([]);
    } catch (error) {
      setPublishError(error.message);
    }
  };

  const handlePublish = async event => {
    event.preventDefault();
    setPublishError('');
    setNotice('');
    setPublishing(true);
    setUploadProgress(0);

    const publishedDrafts = [];
    try {
      for (let index = 0; index < drafts.length; index += 1) {
        const draft = drafts[index];
        setUploadMessage(`Preparing photo ${index + 1} of ${drafts.length}`);
        const photo = await optimizePhoto(draft.file);
        const formData = new FormData();
        formData.append('photos', photo, `${draft.slug}.webp`);
        formData.append('entries', JSON.stringify([{
          title: draft.title.trim(),
          description: draft.description.trim(),
          category: draft.category,
          date: draft.date,
          location: draft.location.trim(),
          slug: draft.slug.trim(),
          featured: draft.featured,
        }]));
        setUploadMessage(`Publishing photo ${index + 1} of ${drafts.length}`);
        await publishPhotos(formData, progress => {
          setUploadProgress(Math.round(((index + progress / 100) / drafts.length) * 100));
        });
        publishedDrafts.push(draft);
      }
      publishedDrafts.forEach(draft => {
        URL.revokeObjectURL(draft.preview);
        objectUrls.current.delete(draft.preview);
      });
      setDrafts([]);
      setNotice(`${publishedDrafts.length} ${publishedDrafts.length === 1 ? 'photo is' : 'photos are'} published.`);
      setUploadMessage('');
      await refreshOverview();
    } catch (error) {
      if (publishedDrafts.length) {
        const publishedIds = new Set(publishedDrafts.map(draft => draft.id));
        publishedDrafts.forEach(draft => {
          URL.revokeObjectURL(draft.preview);
          objectUrls.current.delete(draft.preview);
        });
        setDrafts(current => current.filter(draft => !publishedIds.has(draft.id)));
        setNotice(`${publishedDrafts.length} ${publishedDrafts.length === 1 ? 'photo was' : 'photos were'} published. The remaining photos are still selected.`);
        await refreshOverview();
      }
      setPublishError(error.message);
      setUploadMessage('');
    } finally {
      setPublishing(false);
    }
  };

  const handleUpdatePhoto = async event => {
    event.preventDefault();
    const section = uploadSections.find(item => item.value === editingPhoto.section);
    if (!section) {
      setPhotoActionError('Choose a valid photo section and try again.');
      return;
    }

    setPhotoActionPath(editingPhoto.path);
    setPhotoActionError('');
    setPhotoActionNotice('');
    try {
      const details = {
        path: editingPhoto.path,
        title: editingPhoto.title.trim(),
        description: editingPhoto.description.trim(),
        category: section.category,
        date: editingPhoto.date,
        location: editingPhoto.location.trim(),
        featured: section.featured,
      };
      let options;
      if (editingPhoto.replacementFile) {
        const replacement = await optimizePhoto(editingPhoto.replacementFile);
        const formData = new FormData();
        formData.append('details', JSON.stringify(details));
        formData.append('photo', replacement, 'replacement.webp');
        options = { method: 'POST', body: formData };
      } else {
        options = {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(details),
        };
      }
      const result = await request('/admin/update', options);
      if (editingPhoto.replacementPreview) {
        URL.revokeObjectURL(editingPhoto.replacementPreview);
        objectUrls.current.delete(editingPhoto.replacementPreview);
      }
      setEditingPhoto(null);
      setPhotoActionNotice(result.message || 'Photo updated.');
      await refreshOverview();
    } catch (error) {
      setPhotoActionError(error.message);
    } finally {
      setPhotoActionPath('');
    }
  };

  const handleDeletePhoto = async photo => {
    if (!window.confirm(`Remove "${photo.title}" from the catalogue?`)) return;

    setPhotoActionPath(photo.path);
    setPhotoActionError('');
    setPhotoActionNotice('');
    try {
      const result = await request('/admin/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path: photo.path }),
      });
      setPhotoActionNotice(result.message || 'Photo deleted from the catalogue.');
      await refreshOverview();
    } catch (error) {
      setPhotoActionError(error.message);
    } finally {
      setPhotoActionPath('');
    }
  };

  const closePhotoEditor = () => {
    if (editingPhoto?.replacementPreview) {
      URL.revokeObjectURL(editingPhoto.replacementPreview);
      objectUrls.current.delete(editingPhoto.replacementPreview);
    }
    setEditingPhoto(null);
    setPhotoActionError('');
  };

  const canPublish =
    drafts.length > 0 &&
    drafts.every(draft => draft.title.trim() && draft.date && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(draft.slug.trim()));

  if (session === 'checking') {
    return (
      <main className="grid min-h-svh place-items-center bg-paper px-5">
        <p className="text-sm text-neutral-600" role="status">Opening your studio…</p>
      </main>
    );
  }

  if (session !== 'authenticated') {
    return (
      <main className="grid min-h-svh place-items-center bg-paper px-5 py-12 text-neutral-950">
        <section className="w-full max-w-sm">
          <a href="/" className="font-sans text-xl font-semibold tracking-tight">PicSociora</a>
          <p className="mt-2 text-sm text-neutral-600">Photography studio</p>
          <div className="mt-10 border-t border-neutral-300 pt-7">
            <h1 className="text-2xl font-medium tracking-tight">Welcome back</h1>
            <p className="mt-2 text-sm leading-6 text-neutral-600">Sign in to add photographs to your catalogue.</p>
            <form className="mt-7 grid gap-5" onSubmit={handleLogin}>
              <Field label="Password">
                <input
                  autoComplete="current-password"
                  autoFocus
                  className="min-h-12 rounded-md border border-neutral-300 bg-white px-3 text-base text-neutral-950 outline-none transition-colors focus:border-neutral-800 focus:ring-2 focus:ring-neutral-800/15"
                  onChange={event => setPassword(event.target.value)}
                  required
                  type="password"
                  value={password}
                />
              </Field>
              {loginError && (
                <p className="text-sm leading-6 text-red-800" role="alert">{loginError}</p>
              )}
              <button
                className="min-h-12 rounded-md bg-neutral-950 px-5 text-sm font-medium text-white transition-transform hover:bg-neutral-800 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
                disabled={!password || session === 'unavailable'}
                type="submit"
              >
                {session === 'unavailable' ? 'Dashboard unavailable' : 'Sign in'}
              </button>
            </form>
            <a className="mt-7 inline-block text-sm text-neutral-600 underline decoration-neutral-400 underline-offset-4 hover:text-neutral-950" href="/">
              Back to the catalogue
            </a>
          </div>
        </section>
      </main>
    );
  }

  const assetPhotos = overview?.assetPhotos ?? [];
  const photosBySection = uploadSections.map(section => ({
    ...section,
    photos: assetPhotos.filter(photo => photo.section === section.value),
  }));

  return (
    <div className="min-h-svh bg-paper text-neutral-950">
      <header className="border-b border-neutral-200 bg-white/70">
        <div className="mx-auto flex min-h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-8">
          <a href="/" className="font-sans text-lg font-semibold tracking-tight">PicSociora</a>
          <div className="flex items-center gap-4 text-sm">
            <span className="hidden text-neutral-500 sm:inline">Photography studio</span>
            <button className="rounded-md px-2 py-2 text-neutral-600 underline decoration-neutral-400 underline-offset-4 hover:text-neutral-950" onClick={handleLogout} type="button">
              Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 pb-16 pt-9 sm:px-8 sm:pt-14">
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
          <div>
            <p className="text-sm text-neutral-600">Your photography</p>
            <h1 className="mt-2 text-3xl font-medium tracking-tight sm:text-4xl">Catalogue studio</h1>
          </div>
          <button
            className="min-h-11 rounded-md bg-neutral-950 px-5 text-sm font-medium text-white transition-colors hover:bg-neutral-800 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
            onClick={() => {
              fileInputSection.current = uploadSections[3];
              fileInput.current?.click();
            }}
            type="button"
          >
            Add regular photos
          </button>
          <input
            accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
            className="sr-only"
            multiple
            onChange={event => {
              addFiles(event.target.files, fileInputSection.current);
              event.target.value = '';
            }}
            ref={fileInput}
            type="file"
          />
        </div>

        <section aria-label="Catalogue overview" className="mt-8 grid gap-3 sm:grid-cols-2">
          <div className="border-y border-neutral-300 py-4">
            <p className="text-sm text-neutral-600">Published photographs</p>
            <p className="mt-1 text-3xl font-medium tracking-tight">
              {dashboardLoading && !overview ? '…' : overview?.totalPhotographs ?? 'Unavailable'}
            </p>
          </div>
          <div className="border-y border-neutral-300 py-4">
            <p className="text-sm text-neutral-600">Recent uploads</p>
            <p className="mt-1 text-3xl font-medium tracking-tight">
              {dashboardLoading && !overview ? '…' : overview?.totalUploads ?? 'Unavailable'}
            </p>
          </div>
        </section>

        <div className="mt-10 grid items-start gap-12 lg:grid-cols-[minmax(0,1.8fr)_minmax(260px,0.8fr)] lg:gap-16">
          <section aria-labelledby="upload-heading">
            <div className="flex items-end justify-between gap-4">
              <div>
                <h2 className="text-xl font-medium tracking-tight" id="upload-heading">Upload photographs</h2>
                <p className="mt-1 text-sm leading-6 text-neutral-600">Drop photos into the matching section. Choose up to {MAX_IMAGES} photos total; they publish one at a time.</p>
              </div>
              {drafts.length > 0 && <span className="shrink-0 text-sm text-neutral-500">{drafts.length} selected</span>}
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              {uploadSections.map(section => {
                const count = drafts.filter(draft => (
                  section.value === 'highlight' ? draft.featured : !draft.featured && draft.category === section.category
                )).length;
                return (
                  <button
                    className={`grid min-h-36 content-center justify-items-start rounded-lg border border-dashed px-5 py-5 text-left transition-colors ${draggingSection === section.value ? 'border-neutral-900 bg-white' : 'border-neutral-400 bg-white/50 hover:border-neutral-700 hover:bg-white'}`}
                    key={section.value}
                    onClick={() => {
                      fileInputSection.current = section;
                      fileInput.current?.click();
                    }}
                    onDragEnter={event => {
                      event.preventDefault();
                      setDraggingSection(section.value);
                    }}
                    onDragOver={event => event.preventDefault()}
                    onDragLeave={event => {
                      if (!event.currentTarget.contains(event.relatedTarget)) setDraggingSection('');
                    }}
                    onDrop={event => {
                      event.preventDefault();
                      setDraggingSection('');
                      addFiles(event.dataTransfer.files, section);
                    }}
                    type="button"
                  >
                    <span className="text-base font-medium">{section.label}</span>
                    <span className="mt-1 text-sm leading-5 text-neutral-600">{section.description}</span>
                    <span className="mt-3 text-xs text-neutral-500">
                      {count ? `${count} selected · add more` : 'Drop photos or browse'} · JPG, PNG, or WebP
                    </span>
                  </button>
                );
              })}
            </div>

            {drafts.length > 0 && (
              <form className="mt-5" onSubmit={handlePublish}>
                <ul className="grid gap-5">
                  {drafts.map((draft, index) => (
                    <li className="grid gap-4 border-t border-neutral-300 pt-5 sm:grid-cols-[112px_minmax(0,1fr)]" key={draft.id}>
                      <div className="relative">
                        <img alt="" className="aspect-[4/5] w-full rounded-md bg-neutral-200 object-cover" src={draft.preview} />
                        <button
                          aria-label={`Remove ${draft.title || 'photo'}`}
                          className="absolute right-2 top-2 rounded bg-white/95 px-2 py-1 text-xs text-neutral-800 hover:bg-white"
                          onClick={() => removeDraft(draft.id)}
                          type="button"
                        >
                          Remove
                        </button>
                      </div>
                      <div className="grid gap-4 sm:grid-cols-2">
                        <Field label={`Title for photo ${index + 1}`}>
                          <input className="min-h-11 rounded-md border border-neutral-300 bg-white px-3 text-sm text-neutral-950 outline-none focus:border-neutral-800 focus:ring-2 focus:ring-neutral-800/15" maxLength="120" onChange={event => updateDraft(draft.id, 'title', event.target.value)} required value={draft.title} />
                        </Field>
                        <Field label="Category">
                          <select className="min-h-11 rounded-md border border-neutral-300 bg-white px-3 text-sm text-neutral-950 outline-none focus:border-neutral-800 focus:ring-2 focus:ring-neutral-800/15" onChange={event => updateDraft(draft.id, 'category', event.target.value)} value={draft.category}>
                            {categories.map(category => <option key={category.value} value={category.value}>{category.label}</option>)}
                          </select>
                        </Field>
                        <Field label="Photography date">
                          <input className="min-h-11 rounded-md border border-neutral-300 bg-white px-3 text-sm text-neutral-950 outline-none focus:border-neutral-800 focus:ring-2 focus:ring-neutral-800/15" onChange={event => updateDraft(draft.id, 'date', event.target.value)} required type="date" value={draft.date} />
                        </Field>
                        <Field label="Location" hint="Optional">
                          <input className="min-h-11 rounded-md border border-neutral-300 bg-white px-3 text-sm text-neutral-950 outline-none focus:border-neutral-800 focus:ring-2 focus:ring-neutral-800/15" maxLength="100" onChange={event => updateDraft(draft.id, 'location', event.target.value)} value={draft.location} />
                        </Field>
                        <Field label="Photo description" hint="Optional">
                          <textarea className="min-h-11 resize-y rounded-md border border-neutral-300 bg-white px-3 py-2.5 text-sm text-neutral-950 outline-none focus:border-neutral-800 focus:ring-2 focus:ring-neutral-800/15 sm:col-span-2" maxLength="500" onChange={event => updateDraft(draft.id, 'description', event.target.value)} rows="2" value={draft.description} />
                        </Field>
                        <Field label="Photo slug" hint="A unique lowercase name saved with this photo">
                          <input className="min-h-11 rounded-md border border-neutral-300 bg-white px-3 text-sm text-neutral-950 outline-none focus:border-neutral-800 focus:ring-2 focus:ring-neutral-800/15" maxLength="80" onChange={event => updateDraft(draft.id, 'slug', slugify(event.target.value))} required value={draft.slug} />
                        </Field>
                        <label className="flex min-h-11 items-center gap-2 self-end text-sm text-neutral-700">
                          <input checked={draft.featured} className="size-4 accent-neutral-900" onChange={event => updateDraft(draft.id, 'featured', event.target.checked)} type="checkbox" />
                          Show in highlights
                        </label>
                      </div>
                    </li>
                  ))}
                </ul>

                {drafts.length < MAX_IMAGES && (
                  <button className="mt-5 rounded-md border border-neutral-300 bg-white px-4 py-2.5 text-sm font-medium text-neutral-800 transition-colors hover:border-neutral-500" onClick={() => fileInput.current?.click()} type="button">
                    Add another photo
                  </button>
                )}

                {selectionError && <p className="mt-4 text-sm leading-6 text-red-800" role="alert">{selectionError}</p>}
                {publishError && <p className="mt-4 text-sm leading-6 text-red-800" role="alert">{publishError}</p>}
                {notice && <p className="mt-4 text-sm leading-6 text-green-900" role="status">{notice}</p>}
                {publishing && (
                  <div className="mt-5" role="status" aria-live="polite">
                    <div className="flex justify-between gap-4 text-sm text-neutral-700">
                      <span>{uploadMessage}</span>
                      <span>{uploadProgress}%</span>
                    </div>
                    <progress className="mt-2 h-1.5 w-full accent-neutral-900" max="100" value={uploadProgress} />
                  </div>
                )}
                <div className="mt-6 flex flex-col gap-3 border-t border-neutral-300 pt-5 sm:flex-row sm:items-center sm:justify-between">
                  <p className="max-w-md text-xs leading-5 text-neutral-600">Photos are resized and optimized before they are added to your catalogue.</p>
                  <button className="min-h-12 shrink-0 rounded-md bg-neutral-950 px-6 text-sm font-medium text-white transition-colors hover:bg-neutral-800 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50" disabled={!canPublish || publishing || Boolean(photoActionPath)} type="submit">
                    {publishing ? 'Publishing…' : publishError ? 'Try again' : `Publish${drafts.length > 1 ? ` ${drafts.length} photos` : ''}`}
                  </button>
                </div>
              </form>
            )}

            {selectionError && drafts.length === 0 && <p className="mt-4 text-sm leading-6 text-red-800" role="alert">{selectionError}</p>}
            {publishError && drafts.length === 0 && <p className="mt-4 text-sm leading-6 text-red-800" role="alert">{publishError}</p>}
            {notice && drafts.length === 0 && <p className="mt-4 text-sm leading-6 text-green-900" role="status">{notice}</p>}
          </section>

          <aside aria-labelledby="history-heading">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-xl font-medium tracking-tight" id="history-heading">Upload history</h2>
              <button aria-label="Refresh upload history" className="text-sm text-neutral-600 underline decoration-neutral-400 underline-offset-4 hover:text-neutral-950" disabled={dashboardLoading || publishing || Boolean(photoActionPath)} onClick={refreshOverview} type="button">
                Refresh
              </button>
            </div>
            {photoActionError && !editingPhoto && <p className="mt-4 text-sm leading-6 text-red-800" role="alert">{photoActionError}</p>}
            {photoActionNotice && <p className="mt-4 text-sm leading-6 text-green-900" role="status">{photoActionNotice}</p>}
            {dashboardLoading && !overview ? (
              <p className="mt-5 text-sm text-neutral-600" role="status">Loading your catalogue…</p>
            ) : assetPhotos.length ? (
              <div className="mt-5 max-h-[70svh] space-y-6 overflow-y-auto pr-1">
                {photosBySection.filter(section => section.photos.length > 0).map(section => (
                  <section aria-label={`${section.label} photos`} key={section.value}>
                    <div className="flex items-center justify-between gap-3 border-t border-neutral-300 pt-3">
                      <h3 className="text-sm font-medium">{section.label}</h3>
                      <span className="text-xs text-neutral-500">{section.photos.length}</span>
                    </div>
                    <ul className="mt-3 grid grid-cols-2 gap-3">
                      {section.photos.map(photo => (
                        <li className="min-w-0" key={photo.path}>
                          <img
                            alt={photo.title}
                            className="aspect-[4/3] w-full rounded-md bg-neutral-200 object-cover"
                            loading="lazy"
                            src={photo.src}
                          />
                          <p className="mt-1 truncate text-xs font-medium">{photo.title}</p>
                          {photo.location && <p className="truncate text-xs text-neutral-500">{photo.location}</p>}
                          {photo.publishedAt && (
                            <p className="mt-1 text-xs text-neutral-500">
                              Published {new Date(photo.publishedAt).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })}
                            </p>
                          )}
                          <div className="mt-2 flex gap-3">
                            <button
                              aria-label={`Edit ${photo.title}`}
                              className="text-xs text-neutral-600 underline decoration-neutral-400 underline-offset-4 hover:text-neutral-950 disabled:opacity-50"
                              disabled={publishing || Boolean(photoActionPath)}
                              onClick={() => {
                                setPhotoActionError('');
                                setPhotoActionNotice('');
                                setEditingPhoto({ ...photo, replacementFile: null, replacementPreview: '' });
                              }}
                              type="button"
                            >
                              Edit
                            </button>
                            <button
                              aria-label={`Delete ${photo.title}`}
                              className="text-xs text-red-800 underline decoration-red-300 underline-offset-4 hover:text-red-950 disabled:opacity-50"
                              disabled={publishing || Boolean(photoActionPath)}
                              onClick={() => handleDeletePhoto(photo)}
                              type="button"
                            >
                              {photoActionPath === photo.path ? 'Deleting…' : 'Delete'}
                            </button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </section>
                ))}
              </div>
            ) : (
              <p className="mt-5 border-t border-neutral-300 pt-4 text-sm leading-6 text-neutral-600">
                Your published photos will appear here.
              </p>
            )}
          </aside>
        </div>
        {editingPhoto && (
          <div className="fixed inset-0 z-50 grid place-items-center bg-neutral-950/50 p-4">
            <section
              aria-labelledby="edit-photo-heading"
              aria-modal="true"
              className="max-h-[90svh] w-full max-w-xl overflow-y-auto rounded-lg bg-paper p-5 shadow-xl sm:p-7"
              role="dialog"
            >
              <h2 className="text-xl font-medium tracking-tight" id="edit-photo-heading">Update photo</h2>
              <p className="mt-1 truncate text-sm text-neutral-600">{editingPhoto.title}</p>
              <form className="mt-5 grid gap-4 sm:grid-cols-2" onSubmit={handleUpdatePhoto}>
                <div className="grid gap-3 sm:col-span-2 sm:grid-cols-[112px_minmax(0,1fr)] sm:items-center">
                  <img
                    alt={`Preview of ${editingPhoto.title}`}
                    className="aspect-[4/5] w-28 rounded-md bg-neutral-200 object-cover"
                    src={editingPhoto.replacementPreview || editingPhoto.src}
                  />
                  <div className="grid justify-items-start gap-2">
                    <p className="text-sm font-medium text-neutral-700">Photo image</p>
                    <button
                      className="min-h-10 rounded-md border border-neutral-300 bg-white px-4 text-sm text-neutral-800 hover:border-neutral-500 disabled:opacity-50"
                      disabled={Boolean(photoActionPath)}
                      onClick={() => editImageInput.current?.click()}
                      type="button"
                    >
                      {editingPhoto.replacementFile ? 'Choose a different image' : 'Change image'}
                    </button>
                    <input
                      accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
                      className="sr-only"
                      onChange={event => {
                        const [file] = event.target.files || [];
                        event.target.value = '';
                        if (!file) return;
                        const problem = validateSourceFile(file);
                        if (problem) {
                          setPhotoActionError(problem);
                          return;
                        }
                        if (editingPhoto.replacementPreview) {
                          URL.revokeObjectURL(editingPhoto.replacementPreview);
                          objectUrls.current.delete(editingPhoto.replacementPreview);
                        }
                        const replacementPreview = URL.createObjectURL(file);
                        objectUrls.current.add(replacementPreview);
                        setEditingPhoto(current => ({
                          ...current,
                          replacementFile: file,
                          replacementPreview,
                        }));
                        setPhotoActionError('');
                      }}
                      ref={editImageInput}
                      type="file"
                    />
                    <p className="text-xs leading-relaxed text-neutral-500">Choose a JPG, PNG, or WebP image under 15 MB. It will be optimized before saving.</p>
                  </div>
                </div>
                <Field label="Title">
                  <input
                    className="min-h-11 rounded-md border border-neutral-300 bg-white px-3 text-sm text-neutral-950 outline-none focus:border-neutral-800 focus:ring-2 focus:ring-neutral-800/15"
                    maxLength="120"
                    onChange={event => setEditingPhoto(current => ({ ...current, title: event.target.value }))}
                    required
                    value={editingPhoto.title}
                  />
                </Field>
                <Field label="Section">
                  <select
                    className="min-h-11 rounded-md border border-neutral-300 bg-white px-3 text-sm text-neutral-950 outline-none focus:border-neutral-800 focus:ring-2 focus:ring-neutral-800/15"
                    onChange={event => setEditingPhoto(current => ({ ...current, section: event.target.value }))}
                    value={editingPhoto.section}
                  >
                    {uploadSections.map(section => <option key={section.value} value={section.value}>{section.label}</option>)}
                  </select>
                </Field>
                <Field label="Photography date" hint="Leave blank if unknown">
                  <input
                    className="min-h-11 rounded-md border border-neutral-300 bg-white px-3 text-sm text-neutral-950 outline-none focus:border-neutral-800 focus:ring-2 focus:ring-neutral-800/15"
                    onChange={event => setEditingPhoto(current => ({ ...current, date: event.target.value }))}
                    type="date"
                    value={editingPhoto.date}
                  />
                </Field>
                <Field label="Location" hint="Optional">
                  <input
                    className="min-h-11 rounded-md border border-neutral-300 bg-white px-3 text-sm text-neutral-950 outline-none focus:border-neutral-800 focus:ring-2 focus:ring-neutral-800/15"
                    maxLength="100"
                    onChange={event => setEditingPhoto(current => ({ ...current, location: event.target.value }))}
                    value={editingPhoto.location}
                  />
                </Field>
                <Field label="Photo description" hint="Optional">
                  <textarea
                    className="min-h-20 resize-y rounded-md border border-neutral-300 bg-white px-3 py-2.5 text-sm text-neutral-950 outline-none focus:border-neutral-800 focus:ring-2 focus:ring-neutral-800/15 sm:col-span-2"
                    maxLength="500"
                    onChange={event => setEditingPhoto(current => ({ ...current, description: event.target.value }))}
                    rows="3"
                    value={editingPhoto.description}
                  />
                </Field>
                {photoActionError && <p className="text-sm leading-6 text-red-800 sm:col-span-2" role="alert">{photoActionError}</p>}
                <div className="flex justify-end gap-3 border-t border-neutral-300 pt-4 sm:col-span-2">
                  <button
                    className="min-h-11 rounded-md border border-neutral-300 px-4 text-sm text-neutral-700 hover:bg-white disabled:opacity-50"
                    disabled={Boolean(photoActionPath)}
                    onClick={closePhotoEditor}
                    type="button"
                  >
                    Cancel
                  </button>
                  <button
                    className="min-h-11 rounded-md bg-neutral-950 px-5 text-sm font-medium text-white hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-50"
                    disabled={Boolean(photoActionPath)}
                    type="submit"
                  >
                    {photoActionPath === editingPhoto.path ? 'Saving…' : 'Save changes'}
                  </button>
                </div>
              </form>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}

export default AdminDashboard;
