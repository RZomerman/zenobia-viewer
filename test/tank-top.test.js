import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createTankTop } from '../src/tank-top-model.js';
import {
  LENGTH, LIFT, HATCHES, TANK_TOP_BL, MAIN_PROFILE, FORWARD_DOOR, PARTITION_FRAME,
  frameX, xFrame, halfWidth, onLift, roofBL, FORWARD_BL,
} from '../src/tank-top-data.js';

test('new drawing uses its own frame calibration, flat tank top and independently sloped ceiling', () => {
  const model = createTankTop();
  assert.ok(Math.abs(frameX(107) - 2.464) < 1e-10);
  assert.ok(Math.abs(LENGTH - 81.312) < 1e-10);
  assert.equal(xFrame(frameX(170)), 170);
  assert.equal(model.floor.position.y, 1.5);
  assert.notEqual(model.floor.geometry, model.roof.geometry);
  assert.ok([...model.floor.geometry.attributes.position.array].every(Number.isFinite));
  const roof = model.roof.geometry.attributes.position;
  for (const [frame] of MAIN_PROFILE) {
    let found = false;
    for (let i = 0; i < roof.count; i++) {
      if (Math.abs(roof.getX(i) - frameX(frame)) < 1e-4) {
        assert.ok(Math.abs(roof.getY(i) - roofBL(frame)) < 1e-5);
        found = true;
      }
    }
    assert.ok(found, `ceiling contains profile break at frame ${frame}`);
  }
  assert.ok(halfWidth(203) < halfWidth(170) / 1.9);
});

test('port lift and flush hatches stay on the floor, without cargo or inferred pillars', () => {
  const model = createTankTop();
  assert.ok(LIFT.starboardZ < 0);
  assert.equal(model.lift.children[0].position.y + 0.08, TANK_TOP_BL);
  for (const { frame, z, depth } of HATCHES) {
    assert.ok(Math.abs(z) + depth / 2 < halfWidth(frame));
    assert.equal(onLift(frame, z), false);
  }
  assert.equal(model.hatches.children[1].count, HATCHES.length);
  const rimBounds = new THREE.Box3().setFromObject(model.hatches.children[0]);
  const coverBounds = new THREE.Box3().setFromObject(model.hatches.children[1]);
  assert.ok(coverBounds.max.y > rimBounds.max.y + 0.001, 'flush covers do not z-fight with their solid rims');
  assert.ok(coverBounds.max.y - TANK_TOP_BL < 0.01, 'covers remain essentially flush');
  const names = [];
  model.root.traverse(node => names.push(node.name));
  assert.equal(names.some(name => /truck|trailer|freight vehicle|cargo column/i.test(name)), false);
});

test('frame 169 doors start closed and fold wholly aft into the larger cargo hold', () => {
  const model = createTankTop();
  model.root.updateMatrixWorld(true);
  assert.equal(model.partition.userData.open, false);
  assert.equal(model.partition.userData.closedAtSinking, true);
  const closedBounds = new THREE.Box3().setFromObject(model.partition);
  assert.ok(Math.abs((closedBounds.min.x + closedBounds.max.x) / 2 - frameX(169)) < 1e-5);
  const ray = new THREE.Raycaster(new THREE.Vector3(frameX(PARTITION_FRAME - 1), 2.4, 0), new THREE.Vector3(1, 0, 0), 0, 3);
  assert.ok(ray.intersectObject(model.partition, true).length > 0);
  model.setPartitionOpen(true); model.root.updateMatrixWorld(true);
  assert.equal(ray.intersectObject(model.partition, true).length, 0);
  for (const leaf of model.partition.children) {
    const bounds = new THREE.Box3().setFromObject(leaf);
    assert.ok(bounds.max.x < frameX(169), 'every folded leaf remains on the aft / larger-hold side');
  }
  model.setPartitionOpen(false); model.root.updateMatrixWorld(true);
  assert.ok(ray.intersectObject(model.partition, true).length > 0);
});

test('Door 201 is the only rounded personnel entrance to a solid stair enclosure', () => {
  const model = createTankTop();
  model.root.updateMatrixWorld(true);
  const d = FORWARD_DOOR;
  const direction = new THREE.Vector3(0, 0, 1).transformDirection(model.door.matrixWorld);
  function throughEntrance(x, y) {
    const origin = new THREE.Vector3(x, y, -0.4).applyMatrix4(model.door.matrixWorld);
    return new THREE.Raycaster(origin, direction, 0, 0.7).intersectObject(model.door, true);
  }
  assert.ok(throughEntrance(0, d.coaming + 0.9).length > 0);
  model.setDoorOpen(true); model.root.updateMatrixWorld(true);
  assert.equal(throughEntrance(0, d.coaming + 0.9).length, 0, 'only the person-sized doorway opens');
  for (const [x, y] of [[-d.width / 2 - 0.12, 0.8], [d.width / 2 + 0.12, 0.8], [0, d.coaming + d.height + 0.2]]) {
    assert.ok(throughEntrance(x, y).length > 0, 'wall beside and above the doorway remains solid');
  }
  assert.ok(throughEntrance(d.width / 2 - 0.01, d.coaming + d.height - 0.01).length > 0, 'rounded corner is filled, not a square cargo opening');
  const entrance = model.door.getObjectByName('Solid stair entrance bulkhead - single rounded personnel aperture');
  assert.ok(entrance.material.clippingPlanes[0].constant > d.sillBL + d.coaming + d.height,
    'inspection cutaway preserves the doorway header');
  assert.equal(model.door.userData.photoMark, '201');
});

test('side access recesses have actual wall openings, not stairs through solid bulkheads', () => {
  const model = createTankTop();
  model.root.updateMatrixWorld(true);
  const walls = model.root.getObjectByName('Cargo boundary bulkheads');
  for (const [frame, sign] of [[104.5, -1], [176, -1], [155.5, 1]]) {
    const ray = new THREE.Raycaster(new THREE.Vector3(frameX(frame), 1.8, 0), new THREE.Vector3(0, 0, sign), 0, halfWidth(frame) + 0.2);
    assert.equal(ray.intersectObject(walls, true).length, 0, `access at frame ${frame} is clear`);
  }
});

test('forward plan spaces and equipment are enclosed by the new outer skin', () => {
  const model = createTankTop();
  model.root.updateMatrixWorld(true);
  assert.equal(model.forward.getObjectByName('Forward engine-room floor - 2400 above BL').position.y, FORWARD_BL);
  assert.ok(model.forward.getObjectByName('Bow-thruster equipment chamber'));
  assert.ok(model.forward.getObjectByName('Port sewage tank - closed, height inferred'));
  const point = new THREE.Vector3(), origin = new THREE.Vector3(), direction = new THREE.Vector3();
  for (const mesh of model.forward.children.filter(node => node.isMesh && !node.name.includes('context'))) {
    const positions = mesh.geometry.attributes.position;
    for (let i = 0; i < positions.count; i++) {
      point.fromBufferAttribute(positions, i).applyMatrix4(mesh.matrixWorld);
      if (Math.abs(point.z) < 0.001) continue;
      origin.set(point.x, point.y, 0); direction.set(0, 0, Math.sign(point.z));
      const hits = new THREE.Raycaster(origin, direction).intersectObject(model.skin.root, true);
      assert.ok(hits.length && Math.abs(point.z) <= hits[0].distance + 0.02, `${mesh.name} stays inside hull at ${point.toArray()}`);
    }
  }
});

test('outer-skin slider hides the skin or restores fully opaque depth occlusion', () => {
  const model = createTankTop();
  model.skin.setOpacity(0);
  assert.equal(model.skin.root.visible, false);
  model.skin.setOpacity(35);
  assert.equal(model.skin.root.visible, true);
  assert.equal(model.skin.material.opacity, 0.35);
  assert.equal(model.skin.material.transparent, true);
  assert.equal(model.skin.material.depthWrite, false);
  model.skin.setOpacity(100);
  assert.equal(model.skin.material.transparent, false);
  assert.equal(model.skin.material.depthWrite, true);
  model.skin.setOpacity(0);
  assert.equal(model.skin.root.visible, false);
});
