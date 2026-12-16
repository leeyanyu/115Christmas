import * as THREE from 'three';

import { FIGURE_HEIGHT, DISCOVERY_DWELL, DISCOVERY_ZOOM, steadyOnScreen, readableHeight } from './hidden-goodness.js';

// One discovery per page, with the same close-up and dwell thresholds as the angels.
export function createHiddenSurprise({ tree, canvas, object, perchAngle, duration, pose, dispose }) {
  const { sin, cos } = Math;
  const outward = new THREE.Vector3(sin(perchAngle), 0, cos(perchAngle));
  const view = new THREE.Vector3(), screen = new THREE.Vector3();
  const top = new THREE.Vector3(), bottom = new THREE.Vector3();
  const focus = { previous: new THREE.Vector2(), sampled: false };
  let elapsed = 0, dwell = 0, idle = 0, phase = 'perched';
  object.visible = false;
  pose(0, 0, false);

  function clearFocus() {
    focus.sampled = false;
    dwell = 0;
  }

  return {
    get playing() { return phase === 'show'; },
    update(dt, camera, ready, reducedMotion, zoomRatio) {
      object.visible = false;
      if (phase === 'gone') return;
      if (!ready) { clearFocus(); return; }
      if (phase === 'perched') {
        view.copy(camera.position);
        tree.root.worldToLocal(view);
        const facing = view.setY(0).normalize().dot(outward);
        if (zoomRatio >= DISCOVERY_ZOOM && facing > .90) {
          camera.updateMatrixWorld();
          const rect = canvas.getBoundingClientRect();
          screen.copy(object.position).applyMatrix4(tree.root.matrixWorld).project(camera);
          top.copy(object.position).y += FIGURE_HEIGHT / 2;
          bottom.copy(object.position).y -= FIGURE_HEIGHT / 2;
          top.applyMatrix4(tree.root.matrixWorld).project(camera);
          bottom.applyMatrix4(tree.root.matrixWorld).project(camera);
          const focused = steadyOnScreen(focus, screen, rect, dt) && readableHeight(top, bottom, rect);
          dwell = focused ? dwell + Math.min(dt, .1) : 0;
          if (dwell >= DISCOVERY_DWELL) phase = 'show';
        } else {
          clearFocus();
          if (facing < .3) return;
        }
      }
      if (phase === 'show') elapsed += dt;
      if (elapsed >= (reducedMotion ? 2.5 : duration)) { phase = 'gone'; return; }
      object.visible = true;
      if (!reducedMotion) idle += dt;
      pose(elapsed, idle, reducedMotion);
    },
    dispose,
  };
}
