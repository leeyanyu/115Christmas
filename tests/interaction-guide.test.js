import test from 'node:test';
import assert from 'node:assert/strict';
import { createInteractionGuide } from '../src/integrations/interaction-guide.js';

function setup({ autoShow = true, blocked = false } = {}) {
  const button = new EventTarget(), dialog = new EventTarget();
  const nodes = new Map();
  function get(key) {
    if (!nodes.has(key)) nodes.set(key, {
      dataset: {}, style: {}, classList: { toggle() {} },
      contains: () => false, toggleAttribute() {}, removeAttribute() {},
      getClientRects: () => [{}],
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 44, height: 44 }),
      click() { throw new Error('Tour must never activate controls'); },
      closest() { return this; }, matches() { return false; }, hasAttribute() { return false; },
      focus() {},
    });
    return nodes.get(key);
  }
  const view = Object.assign(new EventTarget(), { innerHeight: 760, getComputedStyle: () => ({ opacity: '1' }) });
  dialog.ownerDocument = Object.assign(new EventTarget(), {
    defaultView: view, getElementById: get, querySelector: () => blocked,
  });
  dialog.querySelector = get;
  dialog.showModal = () => { dialog.open = true; };
  dialog.close = () => { dialog.open = false; dialog.dispatchEvent(new Event('close')); };
  const guide = createInteractionGuide({ button, dialog, autoShow });
  return { button, dialog, get, guide };
}

test('welcome waits for stage completion, skips replay and remains available through help', () => {
  const { guide, dialog, button, get } = setup();
  assert.ok(!dialog.open);
  guide.welcome();
  assert.ok(dialog.open);
  get('.guide-more').hidden = false;
  dialog.close();
  guide.welcome();
  assert.ok(!dialog.open);
  button.dispatchEvent(new Event('click'));
  assert.ok(dialog.open && get('.guide-more').hidden);
  guide.dispose();
  button.dispatchEvent(new Event('click'));
  assert.ok(!dialog.open);
});

test('opening a shared destination or another dialog never triggers the welcome over it', () => {
  for (const options of [{ autoShow: false }, { blocked: true }]) {
    const { guide, dialog } = setup(options);
    guide.welcome();
    dialog.ownerDocument.querySelector = () => null;
    guide.welcome();
    assert.ok(!dialog.open);
    guide.dispose();
  }
});

test('tour advances without activating controls, pauses, skips hidden tools and stops at the end', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { guide, dialog, get } = setup();
  get('hand-toggle').getClientRects = () => [];
  const tap = selector => {
    const event = new Event('click');
    Object.defineProperty(event, 'target', { value: get(selector) });
    dialog.dispatchEvent(event);
  };
  guide.welcome();
  const title = () => get('#guide-title').textContent;
  assert.match(title(), /麥克風/);
  t.mock.timers.tick(3000);
  assert.equal(get('.guide-ring').dataset.gesture, 'turn');
  tap('[data-pause]');
  t.mock.timers.tick(12000);
  assert.equal(get('.guide-ring').dataset.gesture, 'turn');
  tap('[data-next]');
  assert.equal(get('.guide-ring').dataset.gesture, 'zoom');
  tap('[data-pause]');
  for (let i = 0; i < 10; i++) t.mock.timers.tick(3000);
  assert.match(title(), /問號/);
  t.mock.timers.tick(3000);
  assert.ok(!dialog.open);
  guide.dispose();
});
