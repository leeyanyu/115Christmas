import * as THREE from 'three';
import { FIGURE_HEIGHT } from './hidden-goodness.js';
import { createHiddenSurprise } from './hidden-surprise.js';

const { PI, sin, cos } = Math;
const ease = THREE.MathUtils.smoothstep;
const perchAngle = 2.45;

function watchFace() {
  const surface = document.createElement('canvas');
  surface.width = surface.height = 256;
  const c = surface.getContext('2d');
  c.translate(128, 128);
  c.fillStyle = '#fff1bb';
  c.beginPath();
  c.arc(0, 0, 128, 0, 2 * PI);
  c.fill();
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = 'bold 38px serif';
  c.fillStyle = '#51264a';
  for (const number of ['XII', 'III', 'VI', 'IX']) {
    c.fillText(number, 0, -89);
    for (let i = 0; i < 3; i++) {
      c.rotate(PI / 6);
      if (i < 2) c.fillRect(-4, -110, 8, 16);
    }
  }
  const map = new THREE.CanvasTexture(surface);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

function illustration(kind) {
  const surface = document.createElement('canvas');
  surface.width = 384;
  surface.height = 512;
  const c = surface.getContext('2d');
  const cover = kind === 'cover';
  c.fillStyle = cover ? '#ffdb27' : '#fff7da';
  c.fillRect(0, 0, 384, 512);
  c.textAlign = 'center';
  function text(label, x, y, size, color) {
    c.fillStyle = color;
    c.font = 'bold ' + size + 'px serif';
    c.fillText(label, x, y);
  }
  if (cover) {
    c.fillStyle = '#dd8813';
    c.fillRect(0, 0, 26, 512);
    c.strokeStyle = '#91500e';
    c.lineWidth = 5;
    c.strokeRect(44, 24, 319, 464);
    c.strokeRect(53, 33, 301, 446);
    text('✦  G J  ✦', 204, 134, 44, '#733417');
    text('日記', 204, 290, 115, '#42231a');
    text('D I A R Y', 204, 365, 38, '#733417');
    text('✧', 204, 451, 54, '#733417');
  } else {
    const left = kind === 'left';
    c.fillStyle = '#dacfb2';
    for (let y = 115; y < 480; y += 55) c.fillRect(24, y, 336, 2);
    text(left ? '12 . 18' : '✧  Friday  ✧', 192, 88, 38, '#aa482e');
    c.translate(192, 260);
    c.rotate(left ? -.07 : .05);
    text(left ? '老師，' : '是日記', 0, -5, 86, '#223d56');
    text(left ? '我有寫！' : '飛走了！', 0, 106, 78, left ? '#223d56' : '#ab3822');
    text(left ? '✎' : '✦  ✧  ✦', 0, 196, 53, '#bc8326');
  }
  const map = new THREE.CanvasTexture(surface);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

export function createFlyingDiary(tree, canvas) {
  const root = new THREE.Group();
  root.name = 'flying-diary';
  root.position.set(.78 * sin(perchAngle), 2.04, .78 * cos(perchAngle));
  root.rotation.y = perchAngle;
  tree.root.add(root);
  const book = new THREE.Group();
  root.add(book);
  const box = new THREE.BoxGeometry();
  const plane = new THREE.PlaneGeometry();
  const yellow = new THREE.MeshStandardMaterial({ color: 0xffbd0a });
  const paper = new THREE.MeshStandardMaterial({ color: 0xffedc1 });
  const ribbon = new THREE.MeshStandardMaterial({ color: 0xb22832 });
  const materials = [yellow, paper, ribbon];
  function part(parent, geometry, material, x, y, z, w, h, d = 1) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    parent.add(mesh);
    return mesh;
  }
  function print(parent, kind, x, z, width, height) {
    const ink = new THREE.MeshBasicMaterial({ map: illustration(kind), toneMapped: false });
    materials.push(ink);
    return part(parent, plane, ink, x, 0, z, width, height);
  }
  const halves = [-1, 1].map(side => {
    const hinge = new THREE.Group();
    book.add(hinge);
    part(hinge, box, yellow, side * .375, 0, -.059, .75, 1, .025);
    part(hinge, box, paper, side * .36, 0, -.025, .72, .95, .048);
    print(hinge, side < 0 ? 'left' : 'right', side * .36, 0, .72, .95);
    return hinge;
  });
  print(halves[0], 'cover', -.375, -.073, .75, 1).rotation.y = PI;
  part(halves[1], box, ribbon, .54, -.525, -.045, .066, .21, .012);
  // Separate leaves turn in succession before the two covers take flight.
  const leaves = Array.from({ length: 3 }, () => {
    const leaf = new THREE.Group();
    book.add(leaf);
    part(leaf, box, paper, .352, 0, 0, .704, .93, .005);
    return leaf;
  });

  const shape = new THREE.Shape();
  shape.moveTo(0, 1);
  for (let i = 1; i <= 8; i++) {
    const radius = i % 2 ? .24 : 1;
    shape.lineTo(sin(i * PI / 4) * radius, cos(i * PI / 4) * radius);
  }
  const star = new THREE.ShapeGeometry(shape);
  const gold = new THREE.MeshBasicMaterial({ color: 0xffe586, side: THREE.DoubleSide, toneMapped: false });
  const watch = new THREE.Group();
  root.add(watch);
  const dial = new THREE.CircleGeometry(1, 36);
  const rim = new THREE.TorusGeometry(1, .105, 8, 36);
  const face = new THREE.MeshBasicMaterial({ map: watchFace(), toneMapped: false });
  const plum = new THREE.MeshBasicMaterial({ color: 0x59294f });
  materials.push(face, plum);
  watch.add(new THREE.Mesh(dial, face), new THREE.Mesh(rim, gold));
  part(watch, rim, gold, 0, 1.31, 0, .26, .26, .55);
  part(watch, box, yellow, 0, 1.1, 0, .34, .2, .19);
  const hands = [plum, ribbon].map((material, i) => {
    const pivot = new THREE.Group();
    watch.add(pivot);
    const length = i ? .75 : .48;
    part(pivot, box, material, 0, length / 2, .04 + i * .035, .085, length, .03);
    return pivot;
  });
  const dust = new THREE.InstancedMesh(star, gold, 44);
  dust.frustumCulled = false;
  root.add(dust);
  const spark = new THREE.Object3D();
  function trail(t) {
    dust.visible = t > 1 && t < 8;
    if (!dust.visible) return;
    for (let i = 0; i < dust.count; i++) {
      const age = (t * .63 + i / dust.count) % 1;
      const angle = t * 2.7 + age * 5 + i % 2 * PI;
      const radius = .155 + age * .12;
      spark.position.set(radius * cos(angle), age * .55 - .16 + 1.2 * ease(t - age, 4.6, 8), .21 + .13 * sin(angle));
      spark.rotation.z = angle * .6;
      spark.scale.setScalar(.024 * sin(PI * age) * ease(t, 1, 2) * (1 - ease(t, 6, 8)) * (i % 4 ? .45 : 1));
      spark.updateMatrix();
      dust.setMatrixAt(i, spark.matrix);
    }
    dust.instanceMatrix.needsUpdate = true;
  }

  return createHiddenSurprise({
    tree, canvas, object: root, perchAngle, duration: 8,
    pose(time, _idle, reduced) {
      const t = reduced && time ? 3 : time;
      const lift = ease(t, 0, 1.15);
      const open = ease(t, 1, 2.3);
      const flight = ease(t, 4.6, 8);
      const beat = reduced ? 0 : ease(t, 4.15, 5) * sin((t - 4.15) * 10);
      const size = FIGURE_HEIGHT * (1 + 1.8 * lift) * (1 - ease(t, 7, 8));
      book.scale.setScalar(size);
      book.position.set(-.375 * size * (1 - open) + .36 * flight * sin(t * 3),
        .05 * lift + 1.55 * flight + .028 * beat, .36 * lift + .22 * flight);
      book.rotation.set(-.11 * open - .52 * flight, .45 * flight * cos(t * 4), -.15 * (1 - lift) + .24 * beat);
      const fold = open * (.15 + .48 * ease(t, 4.15, 5) + .45 * beat);
      halves[0].rotation.y = PI * (1 - open) + fold;
      halves[1].rotation.y = -fold;
      leaves.forEach((leaf, i) => {
        const turn = ease(t, 1.55 + i * .22, 2.18 + i * .22);
        leaf.visible = turn > 0 && turn < 1;
        leaf.rotation.y = -fold - turn * (PI - halves[0].rotation.y - fold);
      });
      watch.visible = t > 1.25 && t < 7;
      watch.position.set(-.18 + .33 * ease(t, 2, 6), .225 + .025 * sin(t * 3) + flight, .31);
      watch.scale.setScalar(.042 * ease(t, 1.25, 2.5) * (1 - ease(t, 5.7, 7)));
      watch.rotation.z = .33 * sin(t * 2);
      hands[0].rotation.z = t * .6;
      hands[1].rotation.z = t * 7;
      trail(reduced ? 0 : t);
    },
    dispose() {
      root.removeFromParent();
      dust.dispose();
      for (const geometry of [box, plane, star, dial, rim]) geometry.dispose();
      for (const material of [...materials, gold]) {
        material.map?.dispose();
        material.dispose();
      }
    },
  });
}
