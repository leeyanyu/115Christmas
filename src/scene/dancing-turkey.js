import * as THREE from 'three';

import { FIGURE_HEIGHT } from './hidden-goodness.js';
import { createHiddenSurprise } from './hidden-surprise.js';

const perchAngle = -1.59;
const chickRadius = .6;
const chickScale = FIGURE_HEIGHT / (2 * chickRadius);
const growthTime = 3.2;
const ease = THREE.MathUtils.smoothstep;
const { sin, PI } = Math;

// All the moving parts share a single draw call, even with the tail fully open.
export function createDancingTurkey(tree, canvas) {
  const bird = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10),
    new THREE.MeshStandardMaterial({ flatShading: true, roughness: .78 }), 80);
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
  const featherCount = parts.length;
  const platter = joint(rig, 0, 0, 0);
  const dish = joint(platter, 0, -1.24, 0);
  oval(dish, 0xfff7ec, 0, -.09, 0, 1.74, .23, 1.38);
  oval(dish, 0xe9aa36, 0, .012, 0, 1.83, .12, 1.44);
  oval(dish, 0xfffdf4, 0, .055, 0, 1.8, .12, 1.43);
  const dinner = joint(platter, 0, 0, 0);
  oval(dinner, 0xc25719, 0, .2, 0, .86, .94, .8);
  const drumsticks = [], elbows = [];
  for (const side of [-1, 1]) {
    const leg = joint(dinner, side*.49, .06, .39);
    oval(leg, 0xd36a23, 0, -.22, 0, .405, .55, .428);
    oval(leg, 0xb44914, 0, -.56, 0, .235, .36, .254);
    oval(leg, 0xfff2cf, 0, -.97, 0, .078, .25, .078);
    for (const tip of [-1, 1]) oval(leg, 0xfff2cf, tip*.073, -1.155, 0, .11, .108, .11);
    drumsticks.push(leg);
    const wing = joint(dinner, side*.65, .56, -.12);
    oval(wing, 0xb74a14, side*.24, 0, 0, .39, .15, .175, side*.28);
    oval(wing, 0xcb5916, side*.52, .26, 0, .105, .278, .113, side*.46);
    elbows.push(wing);
    oval(dish, 0x268251, side*1.18, .19, .35, .33, .11, .2, side*.31);
    oval(dish, 0xc62b23, side*1.14, .26, .54, .142, .145, .142);
  }
  const dinnerCount = parts.length;
  const cloud = joint(rig, 0, 0, 0);
  const puffs = [], glints = [];
  for (let i = 0; i < 12; i++) {
    const puff = oval(cloud, i%2 ? 0xfffaee : 0xffeddb, 0, 0, 0, 1, 1, 1);
    puffs.push(puff);
    if (i % 2 === 0) {
      const glint = joint(cloud, 0, 0, 0);
      oval(glint, 0xffca32, 0, 0, 0, .055, .28, .05);
      oval(glint, 0xffe46d, 0, 0, 0, .21, .055, .05);
      glints.push(glint);
    }
  }

  function magic(t) {
    // Swap silhouettes only while the opaque middle of the puff covers both.
    const burst = ease(t, 3.8, 4.14);
    const spread = ease(t, 4.14, 4.82);
    puffs.forEach((puff, i) => {
      const a = i * PI / 6;
      const r = (i%3 ? 1.06 : .3) + spread * 1.52;
      puff.position.set(Math.cos(a)*r, .24 + sin(a)*r*.82 + spread*.65, 1.04 + i%3*.12);
      puff.scale.setScalar((.69 + i%4*.075) * burst * (1 - spread));
    });
    glints.forEach((glint, i) => {
      const a = i * PI / 3 + .34 + spread*.38;
      glint.position.set(2.05*Math.cos(a), .22 + 1.78*sin(a), 1.55);
      glint.scale.setScalar(burst * (1 - ease(t, 4.42, 5.05)));
      glint.rotation.z = a + spread;
    });
  }

  function boogie(t, flight) {
    const beat = (t - 4.4) * PI * 3.6;
    const sway = sin(beat);
    const bounce = Math.abs(sway);
    const arrival = ease(t, 6.48, 7.18);
    dish.scale.setScalar(arrival);
    dish.position.y = -1.37 - .73*(1 - arrival);
    platter.rotation.set(.12*arrival, 0, .12*flight*sin(t*5));
    dinner.position.set(.28*sway, .22*bounce, 0);
    dinner.rotation.set(.1*bounce, .51*sway + 2*PI*ease(t, 5.37, 6.22), -.24*sway);
    drumsticks.forEach((leg, i) => {
      const side = i ? 1 : -1;
      const kick = Math.max(0, side*sway);
      leg.rotation.set(-.15 - .6*kick, 0, side*(.08 + .95*kick));
      elbows[i].rotation.z = side*(.74*sin(beat*2) - .22) + .34*sway;
    });
  }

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
    const flight = ease(t, 7.18, 10.47);
    const beat = danceTime * PI * 3;
    const step = dance * sin(beat);
    const hop = dance * Math.abs(sin(beat));
    const blink = sin(PI * ease(t, .04, .34));
    const size = THREE.MathUtils.lerp(chickScale, .132, growth);
    bird.scale.setScalar(size * (1 - ease(t, 9.52, 10.47)));
    bird.position.set(.57*flight, 2.01 + 2.98*flight, .934 + .36*growth + .18*flight);
    bird.position.applyAxisAngle(tree.root.up, perchAngle);
    bird.rotation.y = perchAngle;
    const transformed = t >= 4.14;
    const bursting = t > 3.8 && t < 5.05;
    bird.count = bursting ? parts.length : transformed ? dinnerCount : featherCount;
    torso.scale.setScalar(transformed ? 0 : 1);
    platter.scale.setScalar(transformed ? 1 : 0);
    if (bursting) magic(t);
    if (transformed) boogie(t, flight);
    torso.position.set(.22*step, .23*hop + .035*sin(idle*3), 0);
    torso.rotation.set(.1*hop, .35*step, -.26*step);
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
    for (let i = 0; i < bird.count; i++) bird.setMatrixAt(i, parts[i].matrixWorld);
    bird.instanceMatrix.needsUpdate = true;
  }

  return createHiddenSurprise({
    tree, canvas, object: bird, perchAngle, duration: 10.95,
    pose(elapsed, idle, reduced) {
      pose(reduced ? (elapsed ? growthTime : 0) : Math.max(0, elapsed - .48), idle);
    },
    dispose() {
      bird.removeFromParent();
      bird.dispose();
      bird.geometry.dispose();
      bird.material.dispose();
    },
  });
}
