import { refreshGallery } from './gallery-live.js';
import './gallery.css';

// Add approved photos to src/gallery. Vite includes only their URLs in the page.
const localPhotos = Object.values(import.meta.glob('../gallery/**/*.{jpg,jpeg,png,webp,JPG,JPEG,PNG,WEBP}', {
  eager: true, query: '?url', import: 'default',
}));

export function setupGallery(onOpen) {
  const gallery = document.querySelector('#gallery');
  const wall = gallery.querySelector('#photo-wall');
  const viewer = gallery.querySelector('#photo-viewer');
  const image = viewer.querySelector('img');
  const empty = gallery.querySelector('#gallery-empty');
  const title = gallery.querySelector('#gallery-title');
  const controls = viewer.querySelectorAll('[data-step]');
  let photos = localPhotos;
  let current = 0;
  let pending;
  const cache = new Map();
  const endpoint = import.meta.env.VITE_GALLERY_ENDPOINT;
  const status = document.createElement('small');
  status.setAttribute('role', 'status');
  title.after(status);

  function show(index) {
    current = (index + photos.length) % photos.length;
    image.src = photos[current];
    image.alt = '晚會花絮照片 ' + (current + 1);
    if (!viewer.open) viewer.showModal();
  }

  function populate() {
    let strand;
    for (const [index, url] of photos.entries()) {
      if (index % 2 === 0) {
        strand = document.createElement('div');
        strand.className = 'photo-strand';
        const lights = document.createElement('div');
        lights.className = 'photo-lights';
        lights.setAttribute('aria-hidden', 'true');
        for (let i = 0; i < 7; i++) lights.append(document.createElement('span'));
        strand.append(lights);
        wall.append(strand);
      }
      const button = document.createElement('button');
      button.type = 'button';
      const thumb = document.createElement('img');
      thumb.alt = '放大晚會花絮照片 ' + (index + 1);
      thumb.loading = 'lazy';
      thumb.src = url;
      button.append(thumb);
      button.addEventListener('click', () => show(index));
      strand.append(button);
    }
  }

  function render(urls, state) {
    const next = [...localPhotos, ...urls];
    const changed = next.length !== photos.length || next.some((url, i) => photos[i] !== url);
    if (changed && viewer.open) {
      current = next.indexOf(photos[current]);
      if (current < 0) viewer.close();
      else image.alt = '晚會花絮照片 ' + (current + 1);
    }
    photos = next;
    title.textContent = '晚會花絮 · ' + photos.length + ' 張';
    gallery.dataset.sync = state;
    status.textContent = { loading: '更新中…', partial: '部分照片準備中', fallback: '上次發布版本' }[state] || '';
    status.hidden = !status.textContent;
    empty.hidden = photos.length > 0;
    empty.textContent = state === 'loading' ? '正在更新照片…' :
      state === 'fallback' ? '暫時無法更新，請稍後再試。' : '排練照片整理中，敬請期待。';
    wall.hidden = false;
    if (changed || !wall.childElementCount) {
      wall.replaceChildren();
      populate();
    }
    for (const button of controls) button.hidden = photos.length < 2;
  }

  async function openGallery() {
    onOpen();
    gallery.showModal();
    gallery.scrollTop = 0;
    pending?.abort();
    const controller = new AbortController();
    pending = controller;
    const timeout = setTimeout(() => controller.abort(), 12000);
    gallery.dataset.sync = 'loading';
    status.hidden = true;
    title.textContent = '晚會花絮';
    empty.hidden = false;
    empty.textContent = '正在更新照片…';
    wall.hidden = true;
    const published = new Map();
    try {
      const response = await fetch(import.meta.env.BASE_URL + 'gallery.json?t=' + Date.now(),
        { cache: 'no-store', signal: controller.signal });
      if (!response.ok) throw new Error('Gallery unavailable');
      const files = await response.json();
      if (!Array.isArray(files) || !files.every(name => typeof name === 'string' &&
          /^[\w-]{43}\.(jpg|png|webp)$/.test(name))) throw new Error('Invalid photo list');
      if (pending !== controller) return;
      for (const file of files) published.set(file.slice(0, 43), import.meta.env.BASE_URL + 'gallery/' + file);
      render([...published.values()], endpoint ? 'loading' : 'published');
    } catch {
      if (pending !== controller) return;
      render(photos.slice(localPhotos.length), 'fallback');
      return;
    } finally {
      clearTimeout(timeout);
    }
    if (!endpoint) return;
    try {
      await refreshGallery({ endpoint, published, cache, signal: controller.signal, update: render });
    } catch {
      if (pending === controller) render([...published.values()], 'fallback');
    }
  }

  gallery.addEventListener('close', () => {
    pending?.abort();
    pending = null;
  });
  document.querySelector('#gallery-open').addEventListener('click', openGallery);
  if (new URLSearchParams(location.search).has('photos')) queueMicrotask(openGallery);
  for (const button of controls) {
    button.addEventListener('click', () => show(current + Number(button.dataset.step)));
  }
  viewer.addEventListener('keydown', event => {
    if (event.key === 'ArrowRight') show(current + 1);
    if (event.key === 'ArrowLeft') show(current - 1);
  });
  let start;
  image.addEventListener('touchstart', event => {
    start = event.touches.length === 1 ? event.touches[0] : null;
  }, { passive: true });
  image.addEventListener('touchend', event => {
    if (!start) return;
    const end = event.changedTouches[0];
    const dx = end.clientX - start.clientX;
    if (Math.abs(dx) > Math.max(45, Math.abs(end.clientY - start.clientY))) {
      show(current + (dx < 0 ? 1 : -1));
    }
    start = null;
  });
}
