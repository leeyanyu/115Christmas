import './gallery.css';

// Add approved photos to src/gallery. Vite includes only their URLs in the page.
const photos = Object.values(import.meta.glob('../gallery/**/*.{jpg,jpeg,png,webp,JPG,JPEG,PNG,WEBP}', {
  eager: true, query: '?url', import: 'default',
}));

export function setupGallery(onOpen) {
  const gallery = document.querySelector('#gallery');
  const wall = gallery.querySelector('#photo-wall');
  const viewer = gallery.querySelector('#photo-viewer');
  const image = viewer.querySelector('img');
  let current = 0;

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

  gallery.querySelector('#gallery-empty').hidden = photos.length > 0;
  document.querySelector('#gallery-open').addEventListener('click', () => {
    onOpen();
    if (!wall.childElementCount) populate();
    gallery.showModal();
  });
  for (const button of viewer.querySelectorAll('[data-step]')) {
    button.hidden = photos.length < 2;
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
