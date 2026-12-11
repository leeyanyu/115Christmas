import { validForestImage } from './service.js';
import { isTreeOnlyThumbnail } from './thumbnail.js';

export function forestPlacement(index, id, { count = 24, width = 0 } = {}) {
  let seed = 0; for (const character of id) seed = (seed * 31 + character.charCodeAt(0)) >>> 0;
  const row = [1, 2, 0, 1, 0, 2, 1][index % 7];
  const smallSet = count > 1 && count <= 4;
  const step = smallSet ? Math.max(190, (width - 180) / (count - 1)) : 175;
  const drift = Math.sin(index * 1.75 + (seed % 31) / 31) * 29;
  const x = count === 1 && width > 0 ? width / 2 : 140 + index * step + drift;
  return { x, row, scale: [1.02, .83, .68][row], width: 275,
    bottom: [3, 17, 31][row] + seed % 5 };
}

export function createCommunityForest({ dialog, service, onOpen = () => {}, onClose = () => {} }) {
  const $ = selector => dialog.querySelector(selector), scroll = $('[data-forest-scroll]'), grove = $('[data-forest-grove]');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const landscape = $('.forest-landscape');
  let sceneryFrame = 0;
  function syncScenery() {
    sceneryFrame = 0; const distance = motion.matches ? 0 : scroll.scrollLeft;
    landscape.style.setProperty('--forest-pan-far', `${-distance * .08}px`);
    landscape.style.setProperty('--forest-pan-middle', `${-distance * .18}px`);
    landscape.style.setProperty('--forest-pan-near', `${-distance * .32}px`);
  }
  function scrollScenery() { if (!sceneryFrame) sceneryFrame = requestAnimationFrame(syncScenery); }
  let controller, generation = 0, nextCursor = null, previousCursor = null, returnFocus, open = false, closing = false, closeTimer, pushed = false;
  let pageCursor = 0, visibleItems = [], figures = [], positions = [], selectedId = null;
  const card = document.createElement('aside');
  card.className = 'forest-wish-card'; card.hidden = true; card.setAttribute('aria-label', '選取作品的祝福');
  const cardLabel = document.createElement('p'); cardLabel.className = 'forest-wish-eyebrow'; cardLabel.textContent = 'A WISH FROM THE FOREST';
  const cardTitle = document.createElement('h3'); const cardMessage = document.createElement('blockquote');
  const cardAuthor = document.createElement('p'); cardAuthor.className = 'forest-wish-author';
  const cardControls = document.createElement('div'); cardControls.className = 'forest-wish-controls';
  const previousWish = document.createElement('button'); previousWish.type = 'button'; previousWish.dataset.forestWishPrevious = ''; previousWish.textContent = '上一棵';
  const randomWish = document.createElement('button'); randomWish.type = 'button'; randomWish.dataset.forestWishRandom = ''; randomWish.textContent = '隨機探索';
  const nextWish = document.createElement('button'); nextWish.type = 'button'; nextWish.dataset.forestWishNext = ''; nextWish.textContent = '下一棵';
  const closeWish = document.createElement('button'); closeWish.type = 'button'; closeWish.dataset.forestWishClose = ''; closeWish.textContent = '關閉'; closeWish.setAttribute('aria-label', '關閉祝福卡');
  cardControls.append(previousWish, randomWish, nextWish, closeWish);
  card.append(cardLabel, cardTitle, cardMessage, cardAuthor, cardControls);
  landscape.append(card);
  function selectTree(id, { center = true } = {}) {
    const index = visibleItems.findIndex(item => item.id === id);
    if (index < 0) return;
    selectedId = id; const item = visibleItems[index];
    figures.forEach((figure, i) => {
      const active = i === index;
      figure.classList.toggle('is-selected', active);
      figure.setAttribute('aria-pressed', String(active));
    });
    cardTitle.textContent = item.title || '我的聖誕樹';
    cardMessage.textContent = item.blessing?.trim() || '這棵樹還沒有留下文字。';
    cardAuthor.textContent = item.author ? '— ' + item.author : '— 一份冬夜的心意';
    card.hidden = false;
    if (center) scroll.scrollTo({ left: Math.max(0, positions[index].x - scroll.clientWidth / 2), behavior: motion.matches ? 'auto' : 'smooth' });
  }
  function clearSelection() {
    selectedId = null; card.hidden = true;
    figures.forEach(figure => { figure.classList.remove('is-selected'); figure.setAttribute('aria-pressed', 'false'); });
  }
  function moveSelection(delta) {
    if (!visibleItems.length) return;
    const current = visibleItems.findIndex(item => item.id === selectedId);
    selectTree(visibleItems[(current < 0 ? 0 : current + delta + visibleItems.length) % visibleItems.length].id);
  }
  const status = text => { $('[data-forest-status]').textContent = text; };
  const buttons = busy => { dialog.querySelectorAll('[data-forest-refresh], [data-forest-next], [data-forest-previous]').forEach(button => { button.disabled = busy; }); };
  function makeFigure(item, position) {
    const figure = document.createElement('figure');
    figure.className = 'forest-tree' + (item.id === service.ownId ? ' is-mine' : ''); figure.dataset.treeId = item.id;
    figure.tabIndex = 0; figure.setAttribute('role', 'button'); figure.setAttribute('aria-pressed', 'false');
    figure.setAttribute('aria-label', [item.title || '我的聖誕樹', item.author || '', '查看這棵樹的祝福'].filter(Boolean).join('，'));
    figure.style.setProperty('--tree-x', position.x + 'px'); figure.style.setProperty('--tree-bottom', position.bottom + '%');
    figure.style.setProperty('--tree-size', position.width * position.scale + 'px'); figure.style.zIndex = String(3 - position.row);
    const picture = document.createElement('img'); picture.alt = [item.title, item.author, item.blessing].filter(Boolean).join(' · ');
    picture.loading = 'lazy'; picture.decoding = 'async'; picture.width = 420; picture.height = 540;
    picture.addEventListener('error', () => { picture.hidden = true; figure.classList.add('image-missing'); });
    const caption = document.createElement('figcaption'); caption.textContent = item.title || '我的聖誕樹';
    const note = document.createElement('span'); note.className = 'forest-tree-note'; note.textContent = item.id === service.ownId ? '我的樹' : item.author || '一份冬夜的心意';
    const imageFrame = document.createElement('div'); imageFrame.className = 'forest-tree-image'; imageFrame.append(picture);
    figure.title = item.blessing || item.title; figure.append(imageFrame, caption, note); return figure;
  }
  async function load(cursor = 0, focusId, message) {
    controller?.abort(); controller = new AbortController(); const signal = controller.signal, current = ++generation;
    buttons(true); dialog.setAttribute('aria-busy', 'true'); status(service.configured ? '正在走進大家的森林…' : '本機預覽：尚未連接 Google 收件服務。');
    try {
      const result = await service.list(cursor, signal, focusId); if (current !== generation || !open) return;
      pageCursor = result.cursor ?? cursor;
      nextCursor = result.nextCursor; previousCursor = result.previousCursor ?? (pageCursor > 0 ? Math.max(0, pageCursor - 24) : null);
      $('[data-forest-count]').textContent = service.configured ? `${result.total} 棵心意，在這裡相遇` : `本機預覽 · ${result.items.length} 棵樹`;
      $('[data-forest-local]').hidden = service.configured;
      $('[data-forest-next]').hidden = nextCursor == null; $('[data-forest-previous]').hidden = previousCursor == null;
      clearSelection(); visibleItems = result.items; grove.replaceChildren(); scroll.scrollLeft = 0; scrollScenery();
      positions = result.items.map((item, index) => forestPlacement(index, item.id, { count: result.items.length, width: scroll.clientWidth }));
      figures = result.items.map((item, index) => { const figure = makeFigure(item, positions[index]); grove.append(figure); return figure; });
      const rightEdge = Math.max(0, ...positions.map(position => position.x + position.width * position.scale / 2));
      grove.style.width = Math.ceil(Math.max(scroll.clientWidth, rightEdge + (rightEdge > scroll.clientWidth ? 70 : 0))) + 'px';
      $('[data-forest-empty]').hidden = result.items.length > 0;
      const images = result.items.length ? await service.loadImages(result.items, signal) : new Map();
      if (current !== generation || !open) return;
      let loaded = 0;
      result.items.forEach((item, index) => {
        const imageData = images.get(item.id), figure = figures[index];
        if (validForestImage(imageData)) { figure.classList.toggle('has-pedestal-image', !isTreeOnlyThumbnail(imageData)); figure.querySelector('img').src = imageData; loaded++; }
        else { figure.querySelector('img').hidden = true; figure.classList.add('image-missing'); }
      });
      if (focusId) {
        const index = result.items.findIndex(item => item.id === focusId);
        if (index >= 0) selectTree(focusId);
      }
      status(!service.configured ? '目前只有這台裝置的作品；連接 Google 收件服務後，才會看見大家的樹。' : message || (loaded < result.items.length ? '有些作品圖片暫時未載入，可以按「更新森林」重試。' : result.total ? '左右滑動，看看每一棵不同的心意。' : '森林正等著第一棵聖誕樹。'));
    } catch (error) {
      if (error.name !== 'AbortError' && current === generation) status(error.message || '森林暫時無法載入，請重新整理。');
    } finally { if (current === generation) { buttons(false); dialog.setAttribute('aria-busy', 'false'); } }
  }
  function finishClose() {
    closing = false; clearTimeout(closeTimer); dialog.classList.remove('is-leaving'); dialog.close(); document.body.classList.remove('forest-open');
    onClose(); returnFocus?.focus();
  }
  function hide(updateHistory = true) {
    if (!open || closing) return;
    open = false; closing = true; controller?.abort(); generation++; dialog.classList.add('is-leaving');
    if (updateHistory) {
      if (pushed && location.hash === '#forest') history.back();
      else if (location.hash === '#forest') history.replaceState(null, '', location.pathname + location.search);
    }
    pushed = false;
    if (motion.matches) finishClose(); else closeTimer = setTimeout(finishClose, 420);
  }
  function show({ focusId, message, updateHistory = true } = {}) {
    if (closing) finishClose();
    if (!open) {
      returnFocus = document.activeElement; open = true; onOpen(); document.body.classList.add('forest-open'); dialog.showModal();
      $('[data-forest-back]').focus();
      if (updateHistory && location.hash !== '#forest') { history.pushState({ forest: true }, '', '#forest'); pushed = true; }
    }
    if (message) status(message);
    load(0, focusId, message);
  }
  function click(event) {
    const tree = event.target.closest('.forest-tree');
    if (tree && grove.contains(tree)) { selectTree(tree.dataset.treeId); return; }
    const button = event.target.closest('button'); if (!button) return;
    if (button.hasAttribute('data-forest-wish-close')) { clearSelection(); return; }
    if (button.hasAttribute('data-forest-wish-previous')) { moveSelection(-1); return; }
    if (button.hasAttribute('data-forest-wish-next')) { moveSelection(1); return; }
    if (button.hasAttribute('data-forest-wish-random')) {
      if (!visibleItems.length) return;
      const choices = visibleItems.filter(item => item.id !== selectedId);
      selectTree((choices.length ? choices : visibleItems)[Math.floor(Math.random() * (choices.length || visibleItems.length))].id);
      return;
    }
    if (button.hasAttribute('data-forest-back')) hide();
    if (button.hasAttribute('data-forest-refresh')) load(0, service.ownId);
    if (button.hasAttribute('data-forest-next') && nextCursor != null) load(nextCursor);
    if (button.hasAttribute('data-forest-previous') && previousCursor != null) load(previousCursor);
  }
  const cancel = event => { event.preventDefault(); hide(); };
  function key(event) {
    if (event.target.closest('.forest-tree') && ['Enter', ' '].includes(event.key)) { event.preventDefault(); selectTree(event.target.dataset.treeId); return; }
    if (event.key === 'Escape' && !card.hidden) { event.preventDefault(); event.stopPropagation(); clearSelection(); return; }
    if (!event.altKey && !event.ctrlKey && !event.metaKey && ['ArrowLeft', 'ArrowRight'].includes(event.key) && !event.target.closest('.forest-wish-card')) {
      event.preventDefault(); scroll.scrollBy({ left: event.key === 'ArrowRight' ? 240 : -240, behavior: motion.matches ? 'auto' : 'smooth' });
    }
  }
  const pop = () => { if (location.hash === '#forest') show({ updateHistory: false }); else hide(false); };
  dialog.addEventListener('click', click); dialog.addEventListener('cancel', cancel); dialog.addEventListener('keydown', key); window.addEventListener('popstate', pop);
  scroll.addEventListener('scroll', scrollScenery, { passive: true }); motion.addEventListener('change', scrollScenery);
  return { open: show, close: hide, openFromURL() { if (location.hash === '#forest') show({ updateHistory: false }); },
    dispose() { controller?.abort(); clearTimeout(closeTimer); cancelAnimationFrame(sceneryFrame); scroll.removeEventListener('scroll', scrollScenery); motion.removeEventListener('change', scrollScenery); if (dialog.open) dialog.close(); document.body.classList.remove('forest-open'); dialog.removeEventListener('click', click); dialog.removeEventListener('cancel', cancel); dialog.removeEventListener('keydown', key); window.removeEventListener('popstate', pop); card.remove(); } };
}
