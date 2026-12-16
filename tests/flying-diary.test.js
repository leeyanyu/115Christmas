import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createTree } from '../src/scene/tree.js';
import { createFlyingDiary } from '../src/scene/flying-diary.js';
import { FIGURE_HEIGHT } from '../src/scene/hidden-goodness.js';

function setup(t) {
  const tree = createTree();
  const labels = [];
  const context = {
    fillText(label) { labels.push(label); },
    fillRect() {}, strokeRect() {}, translate() {}, rotate() {}, beginPath() {}, arc() {}, fill() {},
  };
  globalThis.document = { createElement: () => ({ getContext: () => context }) };
  t.after(() => { delete globalThis.document; });
  const diary = createFlyingDiary(tree, { getBoundingClientRect: () => ({ width: 390, height: 760 }) });
  const root = tree.root.getObjectByName('flying-diary');
  const camera = new THREE.PerspectiveCamera(37, 390 / 760, .1, 60);
  camera.position.set(0, 2.31, 2.6);
  camera.lookAt(0, 2.05, 0);
  tree.root.rotation.y = -root.rotation.y;
  function tick(frames, zoom = 4, reduced = false) {
    for (let i = 0; i < frames; i++) diary.update(.05, camera, true, reduced, zoom);
  }
  return { tree, root, book: root.children[0], diary, tick, labels };
}

test('yellow diary opens after a close pause, flies away and stays gone', t => {
  const { tree, root, book, diary, tick, labels } = setup(t);
  tick(30, 1);
  assert.equal(book.scale.y, FIGURE_HEIGHT);
  assert.ok(root.visible && !diary.playing);
  tick(17);
  assert.ok(!diary.playing);
  tick(62);
  assert.ok(diary.playing && book.children[0].rotation.y < .2);
  assert.ok(book.scale.y > FIGURE_HEIGHT && book.scale.y <= 3 * FIGURE_HEIGHT);
  assert.ok(labels.includes('日記') && labels.includes('飛走了！'));
  tick(70);
  assert.ok(book.position.y > .8);
  tick(40);
  tree.root.rotation.y += Math.PI;
  tick(5);
  tree.root.rotation.y -= Math.PI;
  tick(40);
  assert.ok(!root.visible && !diary.playing);
  diary.dispose();
  assert.equal(root.parent, null);
});

test('reduced motion presents the open diary without a flight', t => {
  const { book, diary, tick } = setup(t);
  tick(20, 4, true);
  assert.ok(diary.playing && book.children[0].rotation.y < .2);
  assert.ok(book.scale.y > FIGURE_HEIGHT && book.scale.y <= 3 * FIGURE_HEIGHT);
  const start = book.position.clone();
  tick(30, 4, true);
  assert.deepEqual(book.position, start);
  diary.dispose();
});
