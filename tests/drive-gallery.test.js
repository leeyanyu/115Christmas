import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import vm from 'node:vm';
import { syncGallery } from '../scripts/sync-gallery.js';

const endpoint = 'https://script.google.com/macros/s/test/exec';

test('gallery only publishes eligible files from the configured folder', async () => {
  const file = (id, mime, trashed = false) => ({
    getId: () => id, getMimeType: () => mime, isTrashed: () => trashed,
    getDateCreated: () => new Date(id.length), getLastUpdated: () => new Date(1),
  });
  const context = vm.createContext({
    DriveApp: { getFolderById() { return { getFiles() {
      const queue = [file('old', 'image/jpeg'), file('newest', 'image/png'),
        file('private', 'application/pdf'), file('gone', 'image/jpeg', true)];
      return { hasNext: () => queue.length, next: () => queue.shift() };
    } }; } },
    Utilities: { DigestAlgorithm: {}, computeDigest: (_, value) => value,
      base64EncodeWebSafe: value => (value.startsWith('old') ? 'a' : 'b').repeat(43) },
    ContentService: { MimeType: {}, createTextOutput: data => ({ setMimeType: () => JSON.parse(data) }) },
  });
  vm.runInContext(await readFile('backend/gallery/Code.gs', 'utf8'), context);
  assert.equal(context.doGet({ parameter: { photo: 'private' } }), null);
  const manifest = context.doGet();
  assert.deepEqual(manifest.photos, ['b'.repeat(43), 'a'.repeat(43)]);
  const dir = await mkdtemp(tmpdir() + '/gallery-');
  try {
    const result = await syncGallery(endpoint, dir, async url => Response.json(url === endpoint ? manifest :
      { type: url.includes('photo=b') ? 'image/png' : 'image/jpeg', data: 'YWJj' }));
    assert.equal(result.imported, 2);
    assert.equal(result.total, 2);
    const skipped = await syncGallery(endpoint, dir, async url => {
      assert.equal(url, endpoint);
      return Response.json(manifest);
    }, result.digest);
    assert.equal(skipped.unchanged, true);
    assert.deepEqual(result.published, ['b'.repeat(43) + '.png', 'a'.repeat(43) + '.jpg']);
    assert.deepEqual((await readdir(dir)).sort(), [...result.published].sort());
    await assert.rejects(syncGallery(endpoint, dir, async () => Response.json(
      { ...manifest, photos: ['../invalid'] })), /manifest/);
  } finally {
    await rm(dir, { recursive: true });
  }
});

import { refreshGallery } from '../src/integrations/gallery-live.js';

test('live gallery adds only missing previews, respects removals and reuses cached photos', async () => {
  const [newest, kept, removed] = ['a', 'b', 'c'].map(c => c.repeat(43));
  const cache = new Map();
  const updates = [];
  let downloads = 0;
  const options = { endpoint, cache, published: new Map([[kept, 'kept.jpg'], [removed, 'removed.jpg']]),
    signal: new AbortController().signal, update: (list, state) => updates.push([list, state]),
    request: async url => {
      if (url.includes('?t=')) return Response.json({ service: 'gj-gallery-v1', photos: [newest, kept] });
      downloads++;
      assert.equal(url, endpoint + '?photo=' + newest);
      return Response.json({ type: 'image/jpeg', data: 'YWJj' });
    } };
  await refreshGallery(options);
  await refreshGallery(options);
  assert.equal(downloads, 1);
  assert.deepEqual(updates[0], [['kept.jpg'], 'loading']);
  assert.deepEqual(updates.at(-1), [['data:image/jpeg;base64,YWJj', 'kept.jpg'], 'live']);
  await refreshGallery({ ...options, request: async () => Response.json({ service: 'gj-gallery-v1', photos: [] }) });
  assert.deepEqual(updates.at(-1), [[], 'live']);
  assert.equal(cache.size, 0);
});
