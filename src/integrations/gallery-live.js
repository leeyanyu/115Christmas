// Only request previews from the approved public feed. Drive stays private.
export async function refreshGallery({ endpoint, published, cache, signal, update, request = fetch }) {
  async function read(query) {
    const controller = new AbortController();
    const cancel = () => controller.abort();
    signal.addEventListener('abort', cancel, { once: true });
    const timeout = setTimeout(cancel, 20000);
    try {
      const response = await request(endpoint + query, {
        signal: controller.signal, credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store',
      });
      if (!response.ok) throw new Error('Gallery service unavailable');
      return await response.json();
    } finally {
      clearTimeout(timeout);
      signal.removeEventListener('abort', cancel);
    }
  }

  const manifest = await read('?t=' + Date.now());
  if (signal.aborted) return;
  if (manifest?.service !== 'gj-gallery-v1' || !Array.isArray(manifest.photos) ||
      !manifest.photos.every(key => typeof key === 'string' && /^[\w-]{43}$/.test(key))) {
    throw new Error('Invalid live gallery');
  }
  const keys = [...new Set(manifest.photos)];
  for (const key of cache.keys()) {
    if (!keys.includes(key) || published.has(key)) cache.delete(key);
  }
  const url = key => published.get(key) || cache.get(key);
  const missing = keys.filter(key => !url(key));
  update(keys.map(url).filter(Boolean), missing.length ? 'loading' : 'live');
  for (let i = 0; i < missing.length && !signal.aborted; i += 3) {
    await Promise.allSettled(missing.slice(i, i + 3).map(async key => {
      const photo = await read('?photo=' + key);
      if (signal.aborted || !/^image\/(jpeg|png|webp)$/.test(photo?.type) ||
          typeof photo.data !== 'string' || !/^[A-Za-z0-9+/]+={0,2}$/.test(photo.data)) return;
      cache.set(key, 'data:' + photo.type + ';base64,' + photo.data);
    }));
    if (signal.aborted) return;
    const available = keys.map(url).filter(Boolean);
    update(available, i + 3 < missing.length ? 'loading' : available.length === keys.length ? 'live' : 'partial');
  }
}
