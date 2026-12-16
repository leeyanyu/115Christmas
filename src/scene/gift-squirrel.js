import * as THREE from 'three';
import { characterMaterial } from './holiday-character.js';

const { sin, PI } = Math;
const ease = THREE.MathUtils.smoothstep;

// Gift-local units: one unit is the width of the box.
export function createGiftSquirrel() {
  const root = new THREE.Group();
  root.name = 'gift-squirrel';
  const sphere = new THREE.SphereGeometry(1, 18, 12);
  const [fur, rust, cream, ink, pink, nut] = [0xc05b25, 0x80301a, 0xffe4b1, 0x241019, 0xec8e71, 0xd68a38]
    .map(color => characterMaterial({ color, roughness: .77 }));
  function oval(parent, material, x, y, z, w, h, d, tilt = 0) {
    const part = new THREE.Mesh(sphere, material);
    part.position.set(x, y, z);
    part.scale.set(w, h, d);
    part.rotation.z = tilt;
    parent.add(part);
    return part;
  }
  const tail = new THREE.Group(), head = new THREE.Group();
  root.add(tail, head);
  tail.position.set(.13, .12, -.22);
  oval(tail, rust, .22, .22, 0, .17, .38, .15, -.85);
  oval(tail, fur, .48, .56, 0, .26, .48, .24, -.22);
  oval(tail, fur, .41, .92, 0, .36, .29, .25, -.55);
  oval(tail, cream, .21, .98, .02, .18, .25, .19, -.77);
  oval(root, fur, 0, .36, 0, .29, .39, .26);
  oval(root, cream, 0, .32, .1, .24, .31, .2);
  head.position.set(0, .79, 0);
  oval(head, fur, 0, 0, 0, .39, .34, .33);
  const eyes = [];
  for (const side of [-1, 1]) {
    oval(head, rust, side*.245, .29, -.02, .093, .19, .08, -side*.23);
    oval(head, pink, side*.245, .29, .04, .051, .12, .03, -side*.23);
    oval(head, cream, side*.118, -.118, .185, .193, .14, .155);
    oval(head, pink, side*.26, -.082, .25, .057, .028, .022);
    const eye = oval(head, ink, side*.165, .036, .294, .056, .073, .039);
    oval(eye, cream, -.22, .34, .88, .28, .22, .21);
    eyes.push(eye);
    oval(root, rust, side*.18, .08, .08, .122, .08, .166);
    oval(root, fur, side*.157, .375, .286, .076, .15, .088, -side*.72);
  }
  oval(head, ink, 0, -.068, .349, .051, .038, .033);
  oval(root, nut, 0, .31, .37, .112, .137, .103);
  oval(root, rust, 0, .399, .37, .136, .061, .122);
  oval(root, rust, .012, .46, .37, .017, .05, .017, -.32);
  return {
    root,
    pose(t) {
      const emerge = ease(t, .55, .93) * (1 - ease(t, 3.42, 3.94));
      // A quick leap, a soft landing on the rim, then a curious double take.
      const jump = THREE.MathUtils.clamp((t - .66) / .73, 0, 1);
      const squash = .14 * sin(PI * ease(t, 1.34, 1.58));
      root.position.y = .34 + 2.2 * jump * (1 - jump);
      root.position.z = .27 * emerge;
      root.scale.set(1 + squash, 1 - squash, 1 + squash).multiplyScalar(emerge);
      head.rotation.z = -.28 * ease(t, 1.52, 1.9) + .46 * ease(t, 2.48, 2.84);
      head.rotation.y = .22 * sin(t * 3.6);
      tail.rotation.z = -.22 + .17 * sin(t * 5);
      for (const eye of eyes) eye.scale.y = .073 * (1 - .94 * sin(PI * ease(t, 2.18, 2.34)));
    },
    dispose() {
      sphere.dispose();
      for (const material of [fur, rust, cream, ink, pink, nut]) material.dispose();
    },
  };
}
