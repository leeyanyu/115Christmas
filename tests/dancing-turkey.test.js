import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createTree } from '../src/scene/tree.js';
import { createDancingTurkey } from '../src/scene/dancing-turkey.js';

function setup() {
  const tree = createTree();
  const effect = createDancingTurkey(tree);
  const bird = tree.root.getObjectByName('dancing-turkey');
  const camera = new THREE.PerspectiveCamera(37, 390 / 760, .1, 100);
  camera.position.set(0, 3.1, 11);
  camera.lookAt(0, 2.05, 0);
  camera.updateMatrixWorld();
  function tick(frames, ready = true, reduced = false) {
    for (let i = 0; i < frames; i++) effect.update(.05, camera, ready, reduced);
  }
  return { tree, bird, effect, tick };
}

test('chick waits for a front view, dances, flies up and re-arms only after turning away', () => {
  const { tree, bird, effect, tick } = setup();
  tick(30);
  assert.equal(bird.visible, false);
  tree.root.rotation.y = 1.59;
  tick(30, false);
  tick(3);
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
  const size = bird.scale.x;
  tick(30);
  const halfway = bird.scale.x;
  tick(14);
  assert.ok(size < halfway && halfway < bird.scale.x);
  assert.ok(effect.playing && bird.scale.x > size);
  const height = bird.position.y;
  tick(102);
  assert.ok(bird.position.y > height + .5);
  tick(100);
  assert.ok(!bird.visible && !effect.playing);
  tree.root.rotation.y = 0;
  tick(2);
  tree.root.rotation.y = 1.59;
  tick(10);
  assert.ok(effect.playing);
  effect.reset();
  assert.ok(!effect.playing && !bird.visible);
  effect.dispose();
  assert.equal(bird.parent, null);
});

test('reduced motion shows a stationary turkey with no flight', () => {
  const { tree, bird, tick } = setup();
  tree.root.rotation.y = 1.59;
  tick(10, true, true);
  const start = bird.position.clone();
  const pose = bird.instanceMatrix.array.slice();
  tick(30, true, true);
  assert.ok(bird.visible);
  assert.deepEqual(bird.position, start);
  assert.deepEqual(bird.instanceMatrix.array, pose);
});
