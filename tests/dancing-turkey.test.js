import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createTree } from '../src/scene/tree.js';
import { createDancingTurkey } from '../src/scene/dancing-turkey.js';

function setup() {
  const tree = createTree();
  const effect = createDancingTurkey(tree, { getBoundingClientRect: () => ({ width: 390, height: 760 }) });
  const bird = tree.root.getObjectByName('dancing-turkey');
  const camera = new THREE.PerspectiveCamera(37, 390 / 760, .1, 100);
  camera.position.set(0, 3.1, 11);
  camera.lookAt(0, 2.05, 0);
  camera.updateMatrixWorld();
  function zoom(distance) {
    camera.position.set(0, 2.05 + distance * .1, distance);
    camera.lookAt(0, 2.05, 0);
    camera.updateMatrixWorld();
  }
  function tick(frames, ready = true, reduced = false) {
    for (let i = 0; i < frames; i++) effect.update(.05, camera, ready, reduced, 11 / camera.position.z);
  }
  return { tree, bird, effect, tick, zoom };
}

test('chick waits for a front view, dances, flies up and never returns after turning away', () => {
  const { tree, bird, effect, tick, zoom } = setup();
  tick(30);
  assert.equal(bird.visible, false);
  tree.root.rotation.y = 1.59;
  tick(30, false);
  tick(30);
  assert.ok(bird.visible && !effect.playing);
  // Rotating a bounding box exaggerates the height of the round chick.
  const bounds = new THREE.Box3();
  const vertex = new THREE.Vector3();
  const matrix = new THREE.Matrix4();
  const positions = bird.geometry.attributes.position;
  for (let i = 0; i < bird.count; i++) {
    bird.getMatrixAt(i, matrix);
    for (let j = 0; j < positions.count; j++) {
      bounds.expandByPoint(vertex.fromBufferAttribute(positions, j).applyMatrix4(matrix));
    }
  }
  const heightAtRest = bounds.getSize(vertex).y * bird.scale.y;
  assert.ok(Math.abs(heightAtRest - .06) < .001);
  zoom(3);
  tick(16);
  assert.ok(!effect.playing);
  const size = bird.scale.x;
  tick(30);
  const halfway = bird.scale.x;
  tick(14);
  assert.ok(size < halfway && halfway < bird.scale.x);
  assert.ok(effect.playing && bird.scale.x > size);
  const height = bird.position.y;
  tick(132);
  assert.ok(bird.position.y > height + .5);
  tick(80);
  assert.ok(!bird.visible && !effect.playing);
  tree.root.rotation.y = 0;
  tick(2);
  tree.root.rotation.y = 1.59;
  tick(40);
  assert.ok(!effect.playing && !bird.visible);
  effect.dispose();
  assert.equal(bird.parent, null);
});

test('reduced motion shows a stationary turkey with no flight', () => {
  const { tree, bird, tick, zoom } = setup();
  tree.root.rotation.y = 1.59;
  zoom(3);
  tick(20, true, true);
  const start = bird.position.clone();
  const pose = bird.instanceMatrix.array.slice();
  tick(30, true, true);
  assert.ok(bird.visible);
  assert.deepEqual(bird.position, start);
  assert.deepEqual(bird.instanceMatrix.array, pose);
});

test('distant, moving and interrupted views do not count toward the pause', () => {
  const { tree, effect, tick, zoom } = setup();
  tree.root.rotation.y = 1.59;
  zoom(5.5); // Twice zoomed, but still too small to read.
  tick(40);
  assert.ok(!effect.playing);
  zoom(3);
  for (let i = 0; i < 30; i++) {
    tree.root.rotation.y = 1.59 + .02 * (i % 2);
    tick(1);
  }
  assert.ok(!effect.playing);
  tick(12);
  zoom(11);
  tick(1);
  zoom(3);
  tick(12);
  tick(1, false);
  tick(17);
  assert.ok(!effect.playing);
  tick(1);
  assert.ok(effect.playing);
});

test('a puff hides the change, then the plate appears before takeoff', () => {
  const { tree, bird, tick, zoom, effect } = setup();
  tree.root.rotation.y = 1.59;
  zoom(3);
  tick(18);
  const feathers = bird.count;
  tick(91);
  const puff = bird.count;
  assert.ok(puff > feathers && puff <= bird.instanceMatrix.count);
  tick(24);
  assert.ok(bird.count < puff && bird.count > feathers);
  function scale(index) {
    bird.getMatrixAt(index, matrix);
    return new THREE.Vector3().setFromMatrixScale(matrix);
  }
  const matrix = new THREE.Matrix4();
  assert.equal(scale(0).x, 0, 'original turkey is hidden');
  assert.equal(scale(feathers).x, 0, 'plate waits for the dance');
  tick(42);
  assert.ok(scale(feathers).x > 1);
  effect.dispose();
});
