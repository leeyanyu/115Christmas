import { validForestImage } from './service.js';
import { isTreeOnlyThumbnail } from './thumbnail.js';

export function createCommunityForest({ dialog, service, onOpen = () => {}, onClose = () => {} }) {
  const $ = selector => dialog.querySelector(selector), scroll = $('[data-forest-scroll]'), grove = $('[data-forest-grove]');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let controller, generation = 0, nextCursor = null, previousCursor = null, returnFocus, open = false, closing = false, closeTimer, pushed = false;
  let spacing = 1;
  const status = text => { $('[data-forest-status]').textContent = text; };
  const buttons = busy => { dialog.querySelectorAll('[data-forest-refresh], [data-forest-next], [data-forest-previous]').forEach(button => { button.disabled = busy; }); };
  const landscape = $('.forest-landscape'), wish = $('[data-forest-wish]');
  const wishHint = $('[data-forest-wish-hint]'), randomButton = $('[data-forest-random]');
  const wishContent = $('.forest-wish-content');
  const spotlight = $('.forest-spotlight'), back = $('[data-forest-back]');
  let trees = [], activeTree = null, zoomAnimation, focusOrigin;

  // Each clearing runs from the distant ridge down to the near bank.
  const clearing = [
    { x: 0, ground: 11, size: 210 }, { x: 155, ground: 47, size: 95 },
    { x: 265, ground: 32, size: 143 }, { x: 390, ground: 5, size: 260 },
    { x: 495, ground: 49, size: 84 }, { x: 605, ground: 37, size: 122 },
    { x: 735, ground: 19, size: 182 },
  ];

  function treeX(index) {
    const group = Math.floor(index / clearing.length);
    return (group * 875 + clearing[index % clearing.length].x) * spacing;
  }

  function extendOnScroll() {
    if (!open || nextCursor == null || dialog.getAttribute('aria-busy') === 'true') return;
    if (scroll.scrollWidth - scroll.scrollLeft - scroll.clientWidth < scroll.clientWidth / 2) {
      load(nextCursor, undefined, undefined, 'append');
    }
  }
  scroll.addEventListener('scroll', extendOnScroll, { passive: true });

  function selectTree(tree, trigger = tree?.button) {
    if (activeTree === tree) return;
    zoomAnimation?.cancel();
    // Move the original image so late loads and failures update both views.
    if (activeTree) {
      activeTree.button.prepend(activeTree.imageFrame);
      activeTree.button.setAttribute('aria-expanded', 'false');
    }
    if (!activeTree && tree) focusOrigin = trigger;
    const origin = tree?.imageFrame.getBoundingClientRect();
    activeTree = tree;
    wish.hidden = !tree;
    wishHint.hidden = Boolean(tree) || !trees.length;
    scroll.inert = Boolean(tree);
    dialog.classList.toggle('is-focused', Boolean(tree));
    back.setAttribute('aria-label', tree ? '返回森林' : '返回聖誕樹');
    if (!tree) { focusOrigin = null; return; }

    tree.button.setAttribute('aria-expanded', 'true');
    tree.picture.loading = 'eager';
    spotlight.append(tree.imageFrame);
    $('[data-forest-wish-title]').textContent = tree.title;
    $('[data-forest-wish-author]').textContent = tree.credit;
    const blessing = String(tree.item.blessing ?? '');
    $('[data-forest-wish-text]').textContent = blessing.trim() ? blessing : '這棵樹還沒有附上祝福。';
    wishContent.scrollTop = 0;
    wishContent.focus({ preventScroll: true });
    if (motion.matches) return;
    const target = tree.imageFrame.getBoundingClientRect();
    const bounds = landscape.getBoundingClientRect();
    const x = origin.left + origin.width / 2 - target.left - target.width / 2;
    const y = origin.top + origin.height / 2 - target.top - target.height / 2;
    const visible = origin.right > bounds.left && origin.left < bounds.right;
    const scale = Math.min(origin.height / target.height, origin.width / target.width);
    zoomAnimation = tree.imageFrame.animate([
      { transform: visible ? `translate(${x}px, ${y}px) scale(${scale})` : 'scale(.83)', opacity: visible ? 1 : 0 },
      { transform: 'none', opacity: 1 },
    ], { duration: 480, easing: 'cubic-bezier(.2,.75,.2,1)' });
  }

  function dismissWish() {
    const returnTo = wish.contains(document.activeElement) ? focusOrigin : null;
    selectTree(null);
    returnTo?.focus({ preventScroll: true });
  }

  function revealTree(tree, { center = false } = {}) {
    tree.button.scrollIntoView({
      block: center ? 'center' : 'nearest', inline: 'center',
      behavior: center && !motion.matches ? 'smooth' : 'instant',
    });
  }

  function makeTree(item, index) {
    const title = item.title || '我的聖誕樹';
    const mine = item.id === service.ownId;
    const credit = [item.author || '未署名', mine ? '我的樹' : ''].filter(Boolean).join(' · ');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'forest-tree' + (mine ? ' is-mine' : '');
    button.setAttribute('aria-expanded', 'false');
    button.setAttribute('aria-controls', wish.id);
    const slot = clearing[index % clearing.length];
    button.style.left = 'calc(var(--forest-edge) + ' + treeX(index) + 'px)';
    button.style.bottom = slot.ground + '%';
    button.style.setProperty('--size', slot.size + 'px');
    button.style.setProperty('--mist', (slot.ground / 160).toFixed(2));
    button.style.zIndex = String(60 - slot.ground);

    const picture = document.createElement('img');
    picture.alt = '';
    picture.loading = 'lazy'; picture.decoding = 'async'; picture.width = 420; picture.height = 540;
    const unavailable = document.createElement('span');
    unavailable.className = 'forest-image-unavailable';
    unavailable.textContent = '圖片暫未載入';
    unavailable.hidden = true;
    function showMissingImage() {
      picture.hidden = true;
      unavailable.hidden = false;
    }
    picture.addEventListener('error', showMissingImage);
    const imageFrame = document.createElement('span');
    imageFrame.className = 'forest-tree-image';
    imageFrame.append(picture, unavailable);

    const label = document.createElement('span');
    label.className = 'forest-tree-label';
    label.textContent = title;
    const note = document.createElement('span');
    note.className = 'forest-tree-note';
    note.textContent = credit;
    button.append(imageFrame, label, note);

    const tree = { item, title, credit, button, picture, imageFrame, showMissingImage };
    button.addEventListener('click', () => selectTree(tree));
    return tree;
  }
  async function load(cursor = 0, focusId, message, mode = 'replace') {
    controller?.abort(); controller = new AbortController(); const signal = controller.signal, current = ++generation;
    buttons(true); dialog.setAttribute('aria-busy', 'true'); status(service.configured ? '正在走進大家的森林…' : '本機預覽：尚未連接 Google 收件服務。');
    try {
      const result = await service.list(cursor, signal, focusId); if (current !== generation || !open) return;
      const pageCursor = result.cursor ?? cursor;
      nextCursor = result.nextCursor > pageCursor ? result.nextCursor : null;
      if (mode === 'replace') previousCursor = result.previousCursor ?? (pageCursor > 0 ? Math.max(0, pageCursor - 24) : null);
      $('[data-forest-count]').textContent = service.configured ? `${result.total} 棵心意，在這裡相遇` : `本機預覽 · ${result.items.length} 棵樹`;
      $('[data-forest-local]').hidden = service.configured;
      $('[data-forest-next]').hidden = nextCursor == null; $('[data-forest-previous]').hidden = previousCursor == null;
      if (mode === 'replace') {
        selectTree(null);
        trees = [];
        grove.replaceChildren();
        scroll.scrollLeft = 0;
        // More trees fill the same clearing before the forest extends sideways.
        spacing = Math.max(.55, Math.min(1, 1.18 - result.total / 90));
      }
      const seen = new Set(trees.map(tree => tree.item.id));
      const added = [];
      for (const item of result.items) {
        if (seen.has(item.id)) continue;
        const tree = makeTree(item, trees.length);
        trees.push(tree);
        added.push(tree);
        seen.add(item.id);
      }
      grove.append(...added.map(tree => tree.button));
      wishHint.hidden = !trees.length || Boolean(activeTree);
      randomButton.hidden = !trees.length;
      const span = trees.length ? treeX(trees.length - 1) : 0;
      grove.style.width = 'max(100%, calc(2 * var(--forest-edge) + ' + span + 'px))';
      $('[data-forest-empty]').hidden = trees.length > 0;
      const target = mode === 'advance' ? added[0] : trees.find(tree => tree.item.id === focusId);
      if (target) revealTree(target, { center: true });
      let images = new Map();
      try {
        if (added.length) images = await service.loadImages(added.map(tree => tree.item), signal);
      } catch (error) {
        if (error.name === 'AbortError') return;
      }
      if (current !== generation || !open) return;
      let loaded = 0;
      added.forEach(({ item, button, picture, showMissingImage }) => {
        const imageData = images.get(item.id);
        if (validForestImage(imageData)) {
          button.classList.toggle('has-pedestal-image', !isTreeOnlyThumbnail(imageData));
          picture.src = imageData;
          loaded++;
        } else showMissingImage();
      });
      status(!service.configured ? '目前只有這台裝置的作品；連接 Google 收件服務後，才會看見大家的樹。' : [
        message || (result.total ? '' : '森林正等著第一棵聖誕樹。'),
        loaded < added.length ? '有些作品圖片暫時未載入，可以按「更新」重試。' : '',
      ].filter(Boolean).join(' '));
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
    selectTree(null);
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
    // The selected image moves out of its button during this same click.
    const button = event.composedPath().find(node => node.tagName === 'BUTTON');
    if (!button) {
      if (activeTree && landscape.contains(event.target) && !wishContent.contains(event.target)) dismissWish();
      return;
    }
    if (button.hasAttribute('data-forest-wish-close')) dismissWish();
    if (button === randomButton && trees.length) {
      const choices = trees.length > 1 ? trees.filter(tree => tree !== activeTree) : trees;
      const tree = choices[Math.floor(Math.random() * choices.length)];
      selectTree(tree, randomButton);
    }
    if (button === back) dismissOrClose();
    if (button.hasAttribute('data-forest-refresh')) load(0, service.ownId);
    if (button.hasAttribute('data-forest-next') && nextCursor != null) load(nextCursor, undefined, undefined, 'advance');
    if (button.hasAttribute('data-forest-previous') && previousCursor != null) load(previousCursor);
  }
  function dismissOrClose() {
    if (activeTree) dismissWish();
    else hide();
  }
  const keydown = event => {
    if (event.key !== 'Escape' || event.defaultPrevented) return;
    event.preventDefault();
    if (!event.repeat) dismissOrClose();
  };
  const cancel = event => {
    event.preventDefault();
    dismissOrClose();
  };
  const pop = () => { if (location.hash === '#forest') show({ updateHistory: false }); else hide(false); };
  dialog.addEventListener('click', click); dialog.addEventListener('keydown', keydown); dialog.addEventListener('cancel', cancel); window.addEventListener('popstate', pop);
  return { open: show, close: hide, openFromURL() { if (location.hash === '#forest') show({ updateHistory: false }); },
    dispose() { scroll.removeEventListener('scroll', extendOnScroll); selectTree(null); controller?.abort(); clearTimeout(closeTimer); if (dialog.open) dialog.close(); document.body.classList.remove('forest-open'); dialog.removeEventListener('click', click); dialog.removeEventListener('keydown', keydown); dialog.removeEventListener('cancel', cancel); window.removeEventListener('popstate', pop); } };
}
