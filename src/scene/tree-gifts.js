import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { characterMaterial } from './holiday-character.js';
import { createGiftSquirrel } from './gift-squirrel.js';

export function createTreeGifts(tree) {
  const root = new THREE.Group(); root.name = 'tree-gifts'; root.visible = false;
  tree.root.add(root);
  const box = new RoundedBoxGeometry(1, 1, 1, 2, .07);
  const bow = new THREE.TorusGeometry(.13, .025, 6, 16);
  const gold = characterMaterial({ color: 0xe0c28a, metalness: .45, roughness: .42 });
  const materials = [0xb98294, 0x91a897, 0xb9a1bd].map(color => characterMaterial({ color, roughness: .62, metalness: .08 }));
  const point = new THREE.Vector3(), roll = new THREE.Quaternion();
  const squirrel = createGiftSquirrel();
  const lining = characterMaterial({ color: 0x532e26 });
  const starShape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? .44 : 1;
    const x = r * Math.sin(i * Math.PI / 5), y = r * Math.cos(i * Math.PI / 5);
    if (i === 0) starShape.moveTo(x, y);
    else starShape.lineTo(x, y);
  }
  const star = new THREE.ShapeGeometry(starShape);
  const light = new THREE.MeshBasicMaterial({ color: 0xffdf79, side: THREE.DoubleSide, toneMapped: false });
  const gifts = [
    { angle: -.58, size: .24, delay: .5, surprise: true },
    { angle: .72, size: .22, delay: 1.25 },
    { angle: -1.02, size: .20, delay: 2 },
  ].map((settings, index) => {
    const group = new THREE.Group(); group.name = `small-gift-${index + 1}`; root.add(group);
    group.userData.holidayGift = true;
    function piece(geometry, material, x, y, z, sx, sy, sz) {
      const mesh = new THREE.Mesh(geometry, material); mesh.position.set(x, y, z); mesh.scale.set(sx, sy, sz); group.add(mesh); return mesh;
    }
    piece(box, materials[index], 0, -.08, 0, 1, .84, 1);
    piece(box, gold, 0, -.08, 0, .095, .85, 1.02);
    piece(box, gold, 0, -.08, 0, 1.02, .85, .095);
    piece(box, lining, 0, .34, 0, .9, .014, .9);
    for (const side of [-1, 1]) {
      piece(box, materials[index], side * .47, .35, 0, .06, .08, 1);
      piece(box, materials[index], 0, .35, side * .47, .9, .08, .06);
    }
    const lid = new THREE.Group();
    lid.name = 'gift-lid';
    group.add(lid);
    lid.add(piece(box, materials[index], 0, .395, 0, 1.06, .17, 1.06));
    lid.add(piece(box, gold, 0, .395, 0, .095, .195, 1.085));
    lid.add(piece(box, gold, 0, .395, 0, 1.085, .195, .095));
    for (const side of [-1, 1]) {
      const loop = piece(bow, gold, side * .105, .58, 0, 1, .8, 1);
      loop.rotation.z = side * -.5;
      lid.add(loop);
    }
    const reveal = new THREE.Group();
    if (settings.surprise) reveal.add(squirrel.root);
    const stars = Array.from({ length: 9 }, () => {
      const spark = new THREE.Mesh(star, light);
      reveal.add(spark);
      return spark;
    });
    // Precompute support points so tumbling boxes and bows cannot sink into
    // the pedestal. This storage, geometry, and materials are reused on replay.
    const support = []; group.updateMatrixWorld(true);
    group.traverse(mesh => {
      if (!mesh.geometry) return;
      mesh.geometry.computeBoundingBox();
      const { min, max } = mesh.geometry.boundingBox;
      for (const x of [min.x, max.x]) for (const y of [min.y, max.y]) for (const z of [min.z, max.z]) support.push(new THREE.Vector3(x, y, z).applyMatrix4(mesh.matrix));
    });
    return { ...settings, group, lid, reveal, stars, support, phase: 'entering', exitTime: 0, exitSteps: 0, exitCamera: null,
      exitFrom: new THREE.Vector3(), exitTo: new THREE.Vector3(), exitAxis: new THREE.Vector3(), exitRotation: new THREE.Quaternion(),
      axis: new THREE.Vector3(Math.cos(settings.angle), 0, -Math.sin(settings.angle)),
      resting: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), index % 2 ? -.22 : .18),
    };
  });
  let elapsed = 0;
  function close(gift) {
    gift.reveal.removeFromParent();
    gift.lid.position.set(0, 0, 0);
    gift.lid.rotation.set(0, 0, 0);
    gift.reveal.rotation.y = 0;
  }
  function unwrap(gift, delta, reduced) {
    const { lid, reveal, surprise, stars, exitCamera } = gift;
    gift.openTime += delta;
    const end = surprise ? 4.48 : 2.18;
    const t = reduced ? (surprise ? 1.98 : 1.02) : gift.openTime;
    const ease = THREE.MathUtils.smoothstep;
    const lift = ease(t, .32, .78) * (1 - ease(t, end - .48, end));
    const wobble = t < .32 ? .085 * Math.sin(t * 4 * Math.PI / .32) : 0;
    // Slide toward the rim so the low branches don't hide the tail.
    const radius = 1.50 + .12 * lift;
    gift.group.position.x = Math.sin(gift.angle) * radius;
    gift.group.position.z = Math.cos(gift.angle) * radius;
    // Rotate about the back edge, keeping the bow attached to the lid.
    lid.rotation.set(-2.04 * lift, 0, wobble);
    lid.position.set(0, -.39, .52).applyQuaternion(lid.quaternion);
    lid.position.y += .39 + .055 * lift;
    lid.position.z -= .52;
    if (exitCamera) {
      gift.group.worldToLocal(point.copy(exitCamera.position));
      reveal.rotation.y = Math.atan2(point.x, point.z);
    }
    if (surprise) squirrel.pose(t);
    stars.forEach((spark, i) => {
      const p = THREE.MathUtils.clamp((t - .48 - i * .035) / 1.25, 0, 1);
      spark.position.set((i - 4) * .37 * p, .35 + (3.8 + i % 3) * p - 3.3 * p * p, -.1);
      spark.rotation.z = p * (i % 2 ? 3 : -3);
      spark.scale.setScalar((surprise ? .11 : .18) * Math.sin(Math.PI * p));
    });
    if (gift.openTime < (reduced ? (surprise ? 2.6 : 1.25) : end)) return;
    close(gift);
    if (reduced) { gift.phase = 'gone'; gift.group.visible = false; return; }
    planExit(gift, exitCamera);
    gift.phase = 'exiting';
  }
  function ground(gift) {
    let bottom = Infinity;
    for (const sample of gift.support) bottom = Math.min(bottom, point.copy(sample).multiply(gift.group.scale).applyQuaternion(gift.group.quaternion).y);
    gift.group.position.y = .08 - bottom;
  }
  function place(gift, progress) {
    // Travel from the far side through the lower foliage, then emerge beneath
    // the tree. The foliage itself supplies the occlusion during this surprise.
    const t = 1 - (1 - progress) ** 3, radius = THREE.MathUtils.lerp(-2.6, 1.50, t);
    roll.setFromAxisAngle(gift.axis, -(radius - 1.50) / (gift.size * .55));
    gift.group.quaternion.copy(roll).multiply(gift.resting);
    gift.group.position.set(Math.sin(gift.angle) * radius, 0, Math.cos(gift.angle) * radius);
    gift.group.scale.setScalar(gift.size);
    ground(gift);
  }
  function planExit(gift, camera) {
    gift.exitFrom.copy(gift.group.position); gift.exitRotation.copy(gift.group.quaternion);
    if (camera) {
      camera.updateMatrixWorld(); tree.root.updateWorldMatrix(true, true);
      point.copy(gift.group.position); tree.root.localToWorld(point); point.project(camera);
      // Preserve depth, so every short roll stays clear of a rush toward the lens.
      point.x = point.x < 0 ? -1.2 : 1.2; point.unproject(camera); tree.root.worldToLocal(point);
      gift.exitTo.copy(point);
    } else gift.exitTo.copy(gift.exitFrom).multiplyScalar(4);
    gift.exitTo.y = gift.exitFrom.y;
    gift.exitAxis.subVectors(gift.exitTo, gift.exitFrom); gift.exitAxis.y = 0;
    gift.exitAxis.set(-gift.exitAxis.z, 0, gift.exitAxis.x).normalize();
    gift.exitSteps = Math.max(1, Math.ceil(gift.exitFrom.distanceTo(gift.exitTo) / (gift.size * 1.3)));
    gift.exitTime = 0; gift.exitCamera = camera;
  }
  return {
    get isOpening() { return root.visible && gifts.some(gift => gift.phase === 'opening'); },
    get isMoving() { return root.visible && gifts.some(gift => gift.phase === 'entering' || gift.phase === 'opening' || gift.phase === 'exiting'); },
    get targets() { return root.visible ? gifts.filter(gift => gift.phase === 'resting' && gift.group.visible).map(gift => gift.group) : []; },
    // Moving gifts still block rays, so a second tap cannot click the tree
    // through a present that is already on its way out.
    get hitTargets() { return root.visible ? gifts.filter(gift => gift.group.visible).map(gift => gift.group) : []; },
    tap(object, camera) {
      while (object && !object.userData.holidayGift) object = object.parent;
      const gift = gifts.find(item => item.group === object);
      if (!root.visible || !gift || gift.phase !== 'resting') return false;
      gift.group.add(gift.reveal);
      gift.phase = 'opening';
      gift.openTime = 0;
      gift.exitCamera = camera;
      unwrap(gift, 0, false);
      return true;
    },
    update(delta, ready, reducedMotion) {
      root.visible = ready; if (!ready) return;

      elapsed = reducedMotion ? 5.2 : elapsed + delta;
      for (const gift of gifts) {
        if (gift.phase === 'gone') { gift.group.visible = false; continue; }
        if (gift.phase === 'opening') { unwrap(gift, delta, reducedMotion); continue; }
        if (gift.phase === 'exiting') {
          gift.exitTime += delta;
          // Ease into a continuous roll. A small speed variation supplies the
          // rhythm without stopping between turns; wider views add more turns.
          const travelTime = gift.exitTime - .14 * (1 - Math.exp(-gift.exitTime / .14));
          const beat = reducedMotion ? gift.exitSteps : Math.min(gift.exitSteps, travelTime / .58);
          const phase = beat * Math.PI * 2;
          const advance = (beat - .18 * Math.sin(phase) / (Math.PI * 2)) / gift.exitSteps;
          gift.group.position.lerpVectors(gift.exitFrom, gift.exitTo, advance);
          roll.setFromAxisAngle(gift.exitAxis, gift.exitSteps * Math.PI / 2 * advance);
          gift.group.quaternion.copy(roll).multiply(gift.exitRotation);
          const spring = reducedMotion ? 0 : 1 - Math.exp(-gift.exitTime / .12);
          const stretch = 1 - .055 * Math.cos(phase) * spring;
          gift.group.scale.set(gift.size / Math.sqrt(stretch), gift.size * stretch, gift.size / Math.sqrt(stretch));
          ground(gift);
          // Short, soft hops stay close to the pedestal. Scaling is included in
          // ground support so the elastic shape never cuts through the floor.
          gift.group.position.y += gift.size * .16 * Math.sin(phase / 2) ** 2 * spring;
          if (beat >= gift.exitSteps) {
            const camera = gift.exitCamera;
            if (camera && !reducedMotion) {
              camera.updateMatrixWorld(); tree.root.updateWorldMatrix(true, true);
              point.copy(gift.group.position); tree.root.localToWorld(point); point.project(camera);
              if (Math.abs(point.x) < 1.1 && Math.abs(point.y) < 1.1 && Math.abs(point.z) < 1) { planExit(gift, camera); continue; }
            }
            gift.phase = 'gone'; gift.group.visible = false;
          }
          continue;
        }
        gift.group.visible = reducedMotion || elapsed >= gift.delay;
        const progress = reducedMotion ? 1 : THREE.MathUtils.clamp((elapsed - gift.delay) / 3.2, 0, 1);
        place(gift, progress);
        if (progress === 1) gift.phase = 'resting';
      }
    },
    reset() { elapsed = 0; root.visible = false; gifts.forEach(gift => { close(gift); gift.phase = 'entering'; gift.exitTime = 0; gift.exitCamera = null; gift.group.visible = false; }); },
    dispose() { root.removeFromParent(); squirrel.dispose(); star.dispose(); light.dispose(); lining.dispose(); box.dispose(); bow.dispose(); gold.dispose(); materials.forEach(material => material.dispose()); },
  };
}
