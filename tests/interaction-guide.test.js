import test from 'node:test';
import assert from 'node:assert/strict';
import { createInteractionGuide } from '../src/integrations/interaction-guide.js';

function setup({ autoShow = true, blocked = false } = {}) {
  const button = new EventTarget(), dialog = new EventTarget();
  const more = {}, sing = {};
  let permissionRequests = 0;
  dialog.ownerDocument = { querySelector: () => blocked };
  dialog.querySelector = selector => selector === '.guide-more' ? more : sing;
  dialog.showModal = () => { dialog.open = true; };
  dialog.close = () => { dialog.open = false; };
  const guide = createInteractionGuide({ button, dialog, autoShow,
    voiceButton: { click() { permissionRequests++; }, focus() {} } });
  return { button, dialog, more, guide, requests: () => permissionRequests };
}

test('welcome waits for stage completion, skips replay and remains available through help', () => {
  const { guide, dialog, button, more, requests } = setup();
  assert.ok(!dialog.open);
  guide.welcome();
  assert.ok(dialog.open);
  more.open = true;
  dialog.close();
  guide.welcome();
  assert.ok(!dialog.open);
  button.dispatchEvent(new Event('click'));
  assert.ok(dialog.open && !more.open);
  assert.equal(requests(), 0);
  guide.dispose();
  button.dispatchEvent(new Event('click'));
  assert.ok(!dialog.open);
});

test('opening a shared destination or another dialog never triggers the welcome over it', () => {
  for (const options of [{ autoShow: false }, { blocked: true }]) {
    const { guide, dialog, requests } = setup(options);
    guide.welcome();
    dialog.ownerDocument.querySelector = () => null;
    guide.welcome();
    assert.ok(!dialog.open);
    assert.equal(requests(), 0);
    guide.dispose();
  }
});
