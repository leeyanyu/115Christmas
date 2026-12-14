import { createHash } from 'node:crypto';
import { appendFile, mkdir, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

export async function syncGallery(endpoint, folder, request = fetch, previous = '') {
  if (!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(endpoint)) {
    throw new Error('Invalid gallery endpoint');
  }
  async function read(url) {
    for (let attempt = 0; ; attempt++) {
      try {
        const response = await request(url, { signal: AbortSignal.timeout(45000) });
        if (!response.ok) throw new Error('HTTP ' + response.status);
        const value = await response.json();
        if (value === null && attempt < 2) throw new Error('Missing preview');
        return value;
      } catch (error) {
        if (attempt === 2) {
          console.error('::error::Gallery request failed after 3 attempts (' + error.name + ')');
          throw error;
        }
        await new Promise(resolve => setTimeout(resolve, 1500 * (attempt + 1)));
      }
    }
  }
  const { service, photos } = await read(endpoint);
  if (service !== 'gj-gallery-v1' || !Array.isArray(photos) ||
      !photos.every(key => typeof key === 'string' && /^[\w-]{43}$/.test(key))) {
    throw new Error('Invalid gallery manifest');
  }
  console.log('Gallery manifest count:', photos.length);
  const digest = createHash('sha256').update(JSON.stringify(photos)).digest('hex');
  if (digest === previous) return { unchanged: true };
  const files = [];
  await mkdir(folder, { recursive: true });
  const extensions = new Map([['image/jpeg', 'jpg'], ['image/png', 'png'], ['image/webp', 'webp']]);
  for (let i = 0; i < photos.length; i += 3) {
    await Promise.all(photos.slice(i, i + 3).map(async (key, offset) => {
      const photo = await read(endpoint + '?photo=' + key);
      if (!photo) {
        console.warn('Preview unavailable at position ' + (i + offset + 1));
        return;
      }
      const ext = extensions.get(photo.type);
      if (!ext || !photo.data) throw new Error('Invalid gallery photo');
      const name = key + '.' + ext;
      await writeFile(folder + '/' + name, Buffer.from(photo.data, 'base64'));
      files[i + offset] = name;
    }));
  }
  const published = files.filter(Boolean);
  const imported = published.length;
  console.log('Gallery previews imported:', imported);
  if (photos.length && !imported) throw new Error('No previews available');
  return { published, imported, total: photos.length, digest: imported === photos.length ? digest : 'retry' };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  let previous = '';
  if (process.env.GITHUB_EVENT_NAME === 'schedule') {
    const response = await fetch('https://leeyanyu.github.io/115Christmas/gallery-version.txt',
      { signal: AbortSignal.timeout(15000) }).catch(() => null);
    if (response?.ok) previous = (await response.text()).trim();
  }
  const result = await syncGallery(process.env.GALLERY_ENDPOINT, 'public/gallery', fetch, previous);
  if (result.unchanged) {
    await appendFile(process.env.GITHUB_OUTPUT, 'unchanged=true\n');
  } else {
    await writeFile('public/gallery.json', JSON.stringify(result.published));
    await writeFile('public/gallery-version.txt', result.digest);
    if (process.env.GITHUB_OUTPUT) {
      await appendFile(process.env.GITHUB_OUTPUT, 'imported=' + result.imported + '\ntotal=' + result.total + '\n');
    }
  }
}
