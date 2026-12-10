import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createTankTop } from '../src/tank-top-model.js';
import { frameX, FORWARD_ACCESS } from '../src/tank-top-data.js';
import { insideHullUnion } from './hull-containment.js';

test('aft machinery joins the cargo datum without covering the engines with a platform', () => {
  const model = createTankTop(), { engine } = model;
  model.root.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(engine.root);
  assert.ok(bounds.min.x < frameX(44));
  assert.ok(bounds.max.x <= frameX(104) + 0.06, 'aft machinery does not spill into empty cargo');
  assert.equal(engine.mainEngines.length, 2);
  for (const main of engine.mainEngines) {
    const heads = main.children.filter(node => node.name === 'Plan-read cylinder head');
    assert.equal(heads.length, 7);
    for (const head of heads) {
      const { x, z } = head.position;
      const throughWell = new THREE.Raycaster(new THREE.Vector3(x, 5.7, z), new THREE.Vector3(0, -1, 0), 0, 0.4);
      assert.equal(throughWell.intersectObject(engine.platformFloors, true).length, 0, 'engine well is actually open');
    }
  }
  const walkway = new THREE.Raycaster(new THREE.Vector3(frameX(94), 5.7, 0), new THREE.Vector3(0, -1, 0), 0, 0.4);
  assert.ok(walkway.intersectObject(engine.platformFloors, true).length > 0, 'centre access floor remains');
});

test('machinery WT doors have clear personnel openings, with independent layer and cutaway controls', () => {
  const { engine } = createTankTop();
  engine.root.updateMatrixWorld(true);
  assert.equal(engine.wtDoors.length, 2);
  for (const door of engine.wtDoors) {
    const direction = new THREE.Vector3(0, 0, 1).transformDirection(door.root.matrixWorld);
    const origin = new THREE.Vector3(door.center, door.sill + 1, -0.5).applyMatrix4(door.root.matrixWorld);
    const ray = new THREE.Raycaster(origin, direction, 0, 1);
    assert.ok(ray.intersectObject(door.root, true).length > 0);
    engine.setDoorsOpen(true); engine.root.updateMatrixWorld(true);
    assert.equal(ray.intersectObject(door.root, true).length, 0);
    engine.setDoorsOpen(false); engine.root.updateMatrixWorld(true);
  }
  engine.setLevel('lower');
  assert.equal(engine.platform.visible, false);
  assert.equal(engine.lower.visible, true);
  assert.equal(engine.machinery.visible, true, 'engines and vertical stairs span both levels');
  engine.setLevel('platform');
  assert.equal(engine.platform.visible, true);
  assert.equal(engine.lower.visible, false);
  engine.setLevel('hidden'); assert.equal(engine.root.visible, false);
  engine.setLevel('all'); assert.equal(engine.root.visible, true);
  engine.setFullHeight(true);
  const wall = engine.platform.getObjectByName('Steel bulkhead');
  assert.equal(wall.material.clippingPlanes.length, 0);
  engine.setFullHeight(false);
  assert.equal(wall.material.clippingPlanes.length, 1);
});

test('aft tank and machinery envelopes stay inside the section skin', () => {
  const model = createTankTop();
  model.root.updateMatrixWorld(true);
  const point = new THREE.Vector3();
  for (const group of [model.engine.lower, model.engine.platform, model.engine.machinery]) {
    group.traverse(mesh => {
      if (!mesh.isMesh || !/tank|foundation|Crankcase|cylinder head|Steering-gear mounting/i.test(mesh.name)) return;
      const positions = mesh.geometry.attributes.position;
      for (let i = 0; i < positions.count; i++) {
        point.fromBufferAttribute(positions, i).applyMatrix4(mesh.matrixWorld);
        if (Math.abs(point.z) < 0.01) continue;
        assert.ok(insideHullUnion(point, model.skin), `${mesh.name} stays inside body or shaft fairing at ${point.toArray()}`);
      }
    });
  }
});

test('forward stair endpoint is explicitly an unfinished route, not a raised machinery floor', () => {
  const model = createTankTop();
  assert.ok(Math.abs(FORWARD_ACCESS.machineryBL - FORWARD_ACCESS.cargoBL - 0.9) < 1e-8);
  const continuation = model.door.children.find(node => node.userData.schematicMarker);
  assert.ok(continuation?.isLine);
  assert.ok(continuation.material.isLineDashedMaterial);
  assert.equal(model.door.userData.accessLevels.upperFlightsReconstructed, false);
  const landing = model.door.getObjectByName('Enclosed engine-room landing');
  assert.ok(Math.abs(landing.position.y + 0.05 + model.door.position.y - FORWARD_ACCESS.machineryBL) < 1e-8);
  assert.ok(FORWARD_ACCESS.upperBL > FORWARD_ACCESS.mainBL);
});

test('forward machinery compartments have clear doors, closed boundaries and separate lift/tank bays', () => {
  const model = createTankTop(), { engine } = model;
  model.root.updateMatrixWorld(true);
  const through = (x, y, z, direction, distance = 1) => new THREE.Raycaster(
    new THREE.Vector3(x, y, z), new THREE.Vector3(...direction), 0, distance,
  ).intersectObject(engine.platform, true);
  assert.equal(through(frameX(100) - 0.4, 6.5, -8.9, [1, 0, 0]).length, 0, 'F.O. port entry stays clear of the service tank and stairwell');
  assert.ok(through(frameX(100) - 0.4, 6.5, -6.5, [1, 0, 0]).length > 0, 'wall next to the F.O. doorway is solid');
  assert.equal(through(frameX(101.2), 6.5, 2.6, [0, 0, 1]).length, 0, 'adjoining compartment has a personnel doorway');
  assert.ok(through(frameX(102.8), 6.5, 2.6, [0, 0, 1]).length > 0, 'dividing wall is not a broad opening');
  assert.ok(new THREE.Raycaster(new THREE.Vector3(frameX(103), 6.5, -4), new THREE.Vector3(1, 0, 0), 0, 2)
    .intersectObject(model.separation, true).length > 0, 'upper F.O. room is closed against the shared cargo boundary');
  assert.equal(through(frameX(93.5), 6.5, -9.2, [0, 0, -1], 0.6).length, 0, 'lift has a clear inboard doorway');
  assert.ok(through(frameX(92.2), 6.5, -9.2, [0, 0, -1], 0.6).length > 0, 'lift bay wall surrounds its doorway');
  for (const [frame, z] of [[99.4, -8.9], [102, -4], [102, 7]]) {
    assert.ok(through(frameX(frame), 5.7, z, [0, -1, 0], 0.4).length > 0, 'entries and compartments have platform floor, not a stair hole');
  }
  const tankBounds = new THREE.Box3().setFromObject(engine.dieselTank);
  const liftBounds = new THREE.Box3().setFromObject(engine.serviceLift);
  assert.ok(tankBounds.min.x > liftBounds.max.x, 'lift is aft of the diesel-service tank, not inside it');
  const recess = engine.foUpper.getObjectByName('F.O. upper recess return');
  assert.equal(tankBounds.intersectsBox(new THREE.Box3().setFromObject(recess)), false, 'tank does not cut through the F.O. enclosure');
  assert.equal(engine.adjoiningRoom.userData.functionUnknown, true);
});
