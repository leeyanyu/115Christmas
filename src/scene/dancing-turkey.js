import * as THREE from 'three';

import { FIGURE_HEIGHT, DISCOVERY_DWELL, DISCOVERY_ZOOM, steadyOnScreen, readableHeight } from './hidden-goodness.js';

const perchAngle = -1.59;
const chickRadius = .6;
const chickScale = FIGURE_HEIGHT / (2 * chickRadius);
const growthTime = 3.2;
const ease = THREE.MathUtils.smoothstep;
const { sin, cos, PI } = Math;

// All the moving parts share a single draw call, even with the tail fully open.
export function createDancingTurkey(tree, canvas) {
  const bird = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10),
    new THREE.MeshStandardMaterial({ flatShading: true, roughness: .78 }), 32);
  bird.name = 'dancing-turkey';
  bird.frustumCulled = false;
  bird.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  tree.root.add(bird);
  const rig = new THREE.Group();
  const parts = [];
  function joint(parent, x, y, z) {
    const node = new THREE.Object3D();
    node.position.set(x, y, z);
    parent.add(node);
    return node;
  }
  function oval(parent, color, x, y, z, w, h, d, roll = 0) {
    const node = joint(parent, x, y, z);
    node.scale.set(w, h, d);
    node.rotation.z = roll;
    bird.setColorAt(parts.length, new THREE.Color(color));
    node.userData.index = parts.length;
    parts.push(node);
    return node;
  }
  const torso = joint(rig, 0, 0, 0);
  const belly = oval(torso, 0xffcf2f, 0, 0, 0, .68, .63, .58);
  const head = joint(torso, 0, .55, .14);
  const face = oval(head, 0xffdc38, 0, 0, 0, .65, .58, .57);
  const crest = joint(head, 0, .5, 0);
  const legs = [], wings = [], eyes = [];
  for (const side of [-1, 1]) {
    const eye = oval(head, 0x211226, side*.235, .06, .532, .096, .12, .064);
    eyes.push(eye);
    oval(eye, 0xffffff, -.23, .35, .86, .29, .23, .23);
    const leg = joint(torso, side*.23, -.43, 0);
    oval(leg, 0xf37a11, 0, -.16, 0, .052, .225, .052);
    oval(leg, 0xff8816, 0, -.37, .09, .175, .084, .23);
    legs.push(leg);
    const wing = joint(torso, side*.52, .19, 0);
    oval(wing, 0xffb514, 0, -.32, 0, .225, .435, .185);
    wings.push(wing);
  }
  oval(crest, 0xff4820, 0, .15, .04, .092, .215, .115);
  oval(head, 0xff8000, 0, -.075, .59, .15, .079, .118);

  const wattle = oval(head, 0xd71f19, .11, -.29, .54, .11, .225, .105, .28);
  const tail = joint(torso, 0, -.18, -.38);
  const plumes = [];
  for (let i = -2; i <= 2; i++) {
    const feather = joint(tail, 0, 0, -.025*Math.abs(i));
    oval(feather, i%2 ? 0xc13916 : 0x872433, 0, 1, 0, .47, .965, .105);
    oval(feather, i%2 ? 0xffb336 : 0xff7321, 0, 1.68, .04, .37, .3, .094);
    plumes.push(feather);
  }
  bird.count = parts.length;
  const down = new THREE.Color(0xffcf2f), roast = new THREE.Color(0x8d3820);
  const cheek = new THREE.Color(0xffdc38), red = new THREE.Color(0xed3f29);
  const tint = new THREE.Color();
  function pose(t, idle) {
    // The round chick becomes the head. The body grows out below it.
    const growth = ease(t, 0, growthTime);
    const body = ease(t, .2, 2.35);
    const feet = ease(t, 1.05, 2.35);
    const fan = ease(t, 1.4, growthTime);
    const danceTime = Math.max(0, t - growthTime);
    const dance = ease(danceTime, 0, .38);
    const flight = ease(danceTime, 1.55, 6.6);
    const beat = danceTime * PI * 3;
    const step = dance * sin(beat);
    const hop = dance * Math.abs(sin(beat));
    const blink = sin(PI * ease(t, .04, .34));
    const size = THREE.MathUtils.lerp(chickScale, .132, growth);
    bird.scale.setScalar(size * (1 - ease(danceTime, 5.25, 6.4)));
    bird.position.set(.57*flight, 2.01 + 2.98*flight, .934 + .36*growth + .18*flight);
    bird.position.applyAxisAngle(tree.root.up, perchAngle);
    bird.rotation.y = perchAngle;
    torso.position.set(.22*step + flight*.52*sin(t*4), .23*hop + .035*sin(idle*3), 0);
    torso.rotation.set(.1*hop, .35*step + 2*PI*ease(danceTime, 2.38, 3.22), -.26*step);
    head.position.set(0, .69*body + .055*hop, .14*body);
    head.rotation.z = .18*sin(idle*2) + .38*sin(PI*ease(t, 0, .7)) + .16*step;
    head.scale.setScalar(1 - .21*body);
    face.scale.setScalar(chickRadius);
    for (const eye of eyes) eye.scale.y = .12*(1 - .93*blink);
    crest.scale.setScalar(1.2*fan);
    wattle.scale.set(.11, .225, .105).multiplyScalar(fan);
    belly.scale.set(.765, .63, .58).multiplyScalar(body);
    bird.setColorAt(belly.userData.index, tint.copy(down).lerp(roast, growth));
    bird.setColorAt(face.userData.index, tint.copy(cheek).lerp(red, fan));
    bird.instanceColor.needsUpdate = true;
    tail.scale.setScalar(fan);
    plumes.forEach((feather, i) => {
      feather.rotation.z = (i-2)*.668*ease(t, 1.78, growthTime) + .105*step;
    });
    wings.forEach((wing, i) => {
      const sign = i ? 1 : -1;
      wing.scale.setScalar(.58 + .42*body);
      wing.rotation.z = sign*(.61 - .22*body + 1.25*dance + .66*hop) + .58*step;
      legs[i].scale.setScalar(feet);
      legs[i].rotation.x = -.24 - 1.05*Math.max(0, sign*step);
      legs[i].rotation.z = sign*(.08 + .36*hop);
    });
    rig.updateMatrixWorld();
    parts.forEach((part, i) => bird.setMatrixAt(i, part.matrixWorld));
    bird.instanceMatrix.needsUpdate = true;
  }

  const outward = new THREE.Vector3(sin(perchAngle), 0, cos(perchAngle));
  const view = new THREE.Vector3(), screen = new THREE.Vector3();
  const top = new THREE.Vector3(), bottom = new THREE.Vector3();
  const focus = { previous: new THREE.Vector2(), sampled: false };
  let elapsed = 0, dwell = 0, idle = 0, phase = 'perched';
  bird.visible = false;
  pose(0, 0);

  function clearFocus() {
    focus.sampled = false;
    dwell = 0;
  }

  return {
    get playing() { return phase === 'show'; },
    update(dt, camera, ready, reducedMotion, zoomRatio) {
      bird.visible = false;
      if (phase === 'gone') return;
      if (!ready) { clearFocus(); return; }
      if (phase === 'perched') {
        view.copy(camera.position);
        tree.root.worldToLocal(view);
        const facing = view.setY(0).normalize().dot(outward);
        if (zoomRatio >= DISCOVERY_ZOOM && facing > .90) {
          camera.updateMatrixWorld();
          const rect = canvas.getBoundingClientRect();
          screen.copy(bird.position).applyMatrix4(tree.root.matrixWorld).project(camera);
          top.copy(bird.position).y += FIGURE_HEIGHT / 2;
          bottom.copy(bird.position).y -= FIGURE_HEIGHT / 2;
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
      if (elapsed >= (reducedMotion ? 2.5 : growthTime + 6.88)) { phase = 'gone'; return; }
      bird.visible = true;
      if (!reducedMotion) idle += dt;
      pose(reducedMotion ? (elapsed ? growthTime : 0) : Math.max(0, elapsed - .48), idle);
    },
    dispose() {
      bird.removeFromParent();
      bird.dispose();
      bird.geometry.dispose();
      bird.material.dispose();
    },
  };
}
