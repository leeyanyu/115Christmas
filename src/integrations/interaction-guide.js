const stops = [
  ['voice-toggle', '開麥克風，哼歌點亮樹'],
  ['scene', '左右拖曳，轉轉看', 'turn'],
  ['scene', '放大停一停，找找彩蛋', 'zoom'],
  ['music-toggle', '開關聖誕音樂'],
  ['awaken', '重播聖誕樹登場'],
  ['stage-tools-toggle', '展開活動選單'],
  ['event-open', '看今晚的節目'],
  ['gallery-open', '看排練花絮'],
  ['forest-direct', '點一棵樹，讀祝福'],
  ['diy-entrance', '裝飾自己的樹'],
  ['ar-entry', '跟聖誕樹合照'],
  ['hand-toggle', '揮揮手，轉動樹'],
  ['fullscreen', '切換全螢幕'],
  ['interaction-help', '點問號，再看一次'],
];

export function createInteractionGuide({ button, dialog, autoShow, onTheme, onOpen = () => {} }) {
  const doc = dialog.ownerDocument;
  const view = doc.defaultView;
  const tools = doc.getElementById('stage-tools');
  const items = doc.getElementById('stage-tools-items');
  const find = selector => dialog.querySelector(selector);
  const more = find('.guide-more'), card = find('.guide-card'), ring = find('.guide-ring');
  const pause = find('[data-pause]'), next = find('[data-next]');
  let steps, index, paused, timer;

  function schedule() {
    clearTimeout(timer);
    pause.textContent = paused ? '繼續' : '暫停';
    if (!paused && more.hidden && !doc.hidden) {
      timer = setTimeout(advance, index < 3 ? 3000 : 1600);
    }
  }

  function render() {
    if (!dialog.open || !more.hidden) return;
    const [id, text, gesture] = steps[index];
    const target = doc.getElementById(id);
    const menu = items.contains(target);
    tools.toggleAttribute('data-tour', menu);
    card.classList.toggle('is-menu', menu);
    card.classList.toggle('is-tree', !!gesture);
    if (menu) {
      const area = items.getBoundingClientRect(), box = target.getBoundingClientRect();
      if (box.bottom > area.bottom || box.top < area.top) items.scrollTop += box.top - area.top - 4;
    }
    const rect = target.getBoundingClientRect();
    const size = Math.min(248, view.innerHeight * .55, rect.height * .58, rect.width * .65);
    const width = gesture ? size : rect.width + 10;
    const height = gesture ? size : rect.height + 10;
    const x = rect.left + rect.width / 2;
    let y = rect.top + rect.height * .5;
    if (gesture) y = Math.min(y, view.innerHeight - size / 2 - 86);
    if (gesture && view.innerHeight > 520) {
      y = Math.min(y, card.getBoundingClientRect().top - size / 2 - 14);
    }
    if (gesture) ring.dataset.gesture = gesture;
    else delete ring.dataset.gesture;
    Object.assign(ring.style, {
      left: (x - width / 2) + 'px', top: (y - height / 2) + 'px',
      width: width + 'px', height: height + 'px',
      borderRadius: gesture || width === height ? '50%' : '16px',
    });
    find('#guide-title').textContent = text;
    find('.guide-count').textContent = (index + 1) + ' / ' + steps.length;
    find('.guide-progress').style.width = (index + 1) / steps.length * 100 + '%';
    next.textContent = index === steps.length - 1 ? '開始玩 ✦' : '下一步 →';
    schedule();
  }

  function advance() {
    if (!dialog.open || !more.hidden) return;
    if (++index >= steps.length) dialog.close();
    else render();
  }

  function refresh() {
    if (!dialog.open) return;
    const current = steps?.[index];
    steps = stops.filter(([id]) => {
      const target = doc.getElementById(id);
      return target && !target.disabled && target.getClientRects().length && view.getComputedStyle(target).opacity !== '0';
    });
    index = Math.max(0, steps.indexOf(current));
    if (steps.length) render();
    else dialog.close();
  }

  function open() {
    if (dialog.open) return;
    onOpen();
    steps = null;
    paused = false;
    more.hidden = true;
    card.hidden = ring.hidden = false;
    dialog.showModal();
    refresh();
  }

  function welcome() {
    if (!autoShow) return;
    autoShow = false;
    if (!doc.querySelector('dialog[open]')) open();
  }

  function cleanup() {
    clearTimeout(timer);
    tools.removeAttribute('data-tour');
  }

  function choose(event) {
    if (event.target === dialog) return dialog.close();
    const option = event.target.closest('button');
    if (!option) return;
    if (option.matches('[data-close-guide]')) return dialog.close();
    if (option === next) return advance();
    if (option === pause) {
      paused = !paused;
      schedule();
    }
    if (option.matches('[data-options], [data-resume]')) {
      const settings = more.hidden;
      more.hidden = !settings;
      card.hidden = ring.hidden = settings;
      if (settings) cleanup();
      else render();
      find(settings ? '[data-resume]' : '[data-options]').focus();
    }
    if (!option.hasAttribute('data-tree-theme')) return;
    onTheme(option.dataset.treeTheme);
    dialog.querySelectorAll('[data-tree-theme]').forEach(b => b.setAttribute('aria-pressed', String(b === option)));
  }

  button.addEventListener('click', open);
  dialog.addEventListener('click', choose);
  dialog.addEventListener('close', cleanup);
  view.addEventListener('resize', refresh);
  doc.addEventListener('visibilitychange', refresh);
  return {
    welcome,
    dispose() {
      if (dialog.open) dialog.close();
      cleanup();
      button.removeEventListener('click', open);
      dialog.removeEventListener('click', choose);
      dialog.removeEventListener('close', cleanup);
      view.removeEventListener('resize', refresh);
      doc.removeEventListener('visibilitychange', refresh);
    },
  };
}
