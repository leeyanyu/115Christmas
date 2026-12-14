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

  async function openGallery() {
    onOpen();
    gallery.showModal();
    gallery.scrollTop = 0;
    pending?.abort();
    const controller = new AbortController();
    pending = controller;
    const timeout = setTimeout(() => controller.abort(), 12000);
    title.textContent = '晚會花絮';
    empty.hidden = false;
    empty.textContent = '正在更新照片…';
    wall.hidden = true;
    try {
      const response = await fetch(import.meta.env.BASE_URL + 'gallery.json?t=' + Date.now(),
        { cache: 'no-store', signal: controller.signal });
      if (!response.ok) throw new Error('Gallery unavailable');
      const files = await response.json();
      if (!Array.isArray(files) || !files.every(name => typeof name === 'string' &&
          /^[\w-]{43}\.(jpg|png|webp)$/.test(name))) throw new Error('Invalid photo list');
      if (pending !== controller) return;
      photos = [...localPhotos, ...files.map(name => import.meta.env.BASE_URL + 'gallery/' + name)];
      empty.textContent = '排練照片整理中，敬請期待。';
    } catch {
      if (pending !== controller) return;
      empty.textContent = '照片暫時無法載入，請關閉後再試。';
      if (photos.length) title.textContent += '（離線）';
    } finally {
      clearTimeout(timeout);
    }
    title.textContent += ' · ' + photos.length + ' 張';
    empty.hidden = photos.length > 0;
    wall.replaceChildren();
    wall.hidden = false;
    populate();
    for (const button of controls) button.hidden = photos.length < 2;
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
