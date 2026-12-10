import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createTankTop } from '../src/tank-top-model.js';
import { SPARE_STORE as S, PILOT_DOOR as P, FRAME_PITCH, frameX, upperDeckBL, mainSurfaceBL } from '../src/tank-top-data.js';

const ray = (point, direction, far = 30) => new THREE.Raycaster(new THREE.Vector3(...point), new THREE.Vector3(...direction), 0, far);

test('upper cargo floor follows the printed slope and leaves only the ramp footprint open', () => {
  const model = createTankTop(), upper = model.upperDeck; model.root.updateMatrixWorld(true);
  for (const f of [44, 80, 104, 110, 125, 131, 175, 223, 235]) {
    const hits = ray([frameX(f), 20, 0], [0, -1, 0]).intersectObject(upper.floor, true);
    assert.ok(hits.length, `floor at ${f}`);
    assert.ok(Math.abs(hits[0].point.y - upperDeckBL(f)) < 1e-5);
  }
  const rampRay = ray([frameX(110), 20, -5], [0, -1, 0]);
  assert.equal(rampRay.intersectObject(upper.floor, true).length, 0);
  assert.ok(rampRay.intersectObject(upper.ramp, true).length, 'inclined ramp fills the projected transfer footprint below');
  for (const z of [-10.2, 0, 7]) assert.ok(ray([frameX(110), 20, z], [0, -1, 0]).intersectObject(upper.floor, true).length);
  model.setDeckMode('upper'); assert.equal(upper.ramp.visible, true);
  model.setDeckMode('all'); assert.equal(upper.ramp.visible, false, 'combined view does not duplicate the main-deck ramp');
  assert.equal(model.mainDeck.ramp.visible, true);
  assert.equal(model.mainDeck.weatherDeck.visible, false, 'combined view does not duplicate the upper forecastle');
  assert.equal(upper.front.visible, false, 'combined view uses the original front facade only once');
  assert.equal(upper.shelterRoof.visible, false, 'A-deck supplies the full structural floor above');
});

test('upper service rooms have real entry gaps and bow hatch sizes follow their own annotations', () => {
  const model = createTankTop(), upper = model.upperDeck; model.root.updateMatrixWorld(true);
  const room = upper.serviceRooms.getObjectByName('Port electrical apparatus room');
  const entryX = frameX(72), floorBL = upperDeckBL(72);
  assert.equal(ray([entryX, floorBL + 1, -9.2], [0, 0, -1], 0.8).intersectObject(room, true).length, 0);
  assert.ok(ray([frameX(69), floorBL + 1, -9.2], [0, 0, -1], 0.8).intersectObject(room, true).length);
  for (const [hatch, length, width, coaming] of [[upper.bowHatch, 1.8, 1.45, 0.1], [upper.bowHinged, 1, 1.5, 0.9]]) {
    const cover = new THREE.Box3().setFromObject(hatch.getObjectByName('Closed hatch cover'));
    assert.ok(Math.abs(cover.max.x - cover.min.x - length) < 1e-5);
    assert.ok(Math.abs(cover.max.z - cover.min.z - width) < 1e-5);
    assert.ok(Math.abs(cover.min.y - 16 - coaming) < 1e-5);
  }
  model.setFullHeight(true);
  assert.equal(room.children[0].material.clippingPlanes.length, 0);
  model.setFullHeight(false);
  assert.equal(room.children[0].material.clippingPlanes.length, 1);
});

test('paired loading ramps articulate without changing their printed deck width or deployed length', () => {
  const model = createTankTop(), upper = model.upperDeck;
  upper.setSternRampsDeployed(true); model.root.updateMatrixWorld(true);
  assert.equal(upper.loading.children.length, 2);
  for (const hinge of upper.loading.children) {
    const bounds = new THREE.Box3().setFromObject(hinge);
    assert.ok(Math.abs(bounds.max.x - frameX(43)) < 1e-5);
    assert.ok(Math.abs(bounds.min.x - (frameX(43) - 24.5)) < 1e-5);
    assert.ok(Math.abs(bounds.max.z - bounds.min.z - 7.32) < 1e-5, '7.20 m deck plus illustrative edge girders');
    assert.ok(Math.abs(bounds.max.y - mainSurfaceBL(43)) < 1e-5);
  }
  upper.setSternRampsDeployed(false); model.root.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(upper.loading);
  assert.ok(bounds.max.y > 21 && bounds.max.y < 23, 'folded ramps rise above upper stern deck, not full 24.5 m upright');
  assert.ok(bounds.max.x - bounds.min.x < 1.5);
});

test('accommodation maps to the independent frame datum and isolates original plan-traced levels', () => {
  const model = createTankTop(), accommodation = model.accommodation; model.root.updateMatrixWorld(true);
  const a = accommodation.levels.find(level => level.data.id === 'a');
  const aFloor = a.group.children.find(node => node.isMesh);
  const bounds = new THREE.Box3().setFromObject(aFloor);
  assert.ok(Math.abs(bounds.min.x - frameX(131)) < 1e-4);
  assert.ok(Math.abs(bounds.max.x - frameX(224)) < 1e-4);
  assert.ok(Math.abs(bounds.max.y - 22.8) < 1e-6);
  model.setDeckMode('accommodation'); accommodation.setLevel('c');
  assert.equal(model.upperDeck.root.visible, false); assert.equal(model.mainDeck.root.visible, false);
  for (const level of accommodation.levels) {
    assert.equal(level.group.visible, level.data.id === 'c');
    const origin = new THREE.Vector3().setFromMatrixPosition(level.group.matrixWorld);
    assert.ok(Math.abs(origin.y - (22.8 + level.data.y)) < 1e-6, 'A-deck BL applied exactly once');
  }
  const c = accommodation.levels.find(level => level.data.id === 'c');
  assert.ok(c.rooms.getObjectByName('Emergency generator room'));
  assert.ok(c.rooms.getObjectByName('Radio room'));
  model.setFullHeight(true); assert.equal(c.exterior.visible, true);
  model.setFullHeight(false); assert.equal(c.exterior.visible, false);
});

test('bow store detail leaves the coffin shaft and approach intact', () => {
  const model = createTankTop(); model.root.updateMatrixWorld(true);
  assert.equal(model.mainDeck.chainTrunks.children.filter(node => node.isMesh).length, 2);
  const cover = new THREE.Box3().setFromObject(model.mainDeck.storeHatch.getObjectByName('Closed store hatch cover'));
  assert.ok(Math.abs(cover.max.x - cover.min.x - 1.6) < 1e-5);
  assert.ok(Math.abs(cover.min.y - 12.1) < 1e-5);
  assert.equal(ray([frameX(222), 12.2, -7.2], [0, -1, 0], 0.4).intersectObject(model.mainDeck.store, true).length, 0);
});

test('under-ramp room contains only illustrative spare equipment and its hatch really opens to the lower ladder recess', () => {
  const model = createTankTop(), main = model.mainDeck;
  assert.equal(main.spareBlades.children.filter(node => node.userData.storedEquipment).length, 2);
  assert.equal(model.access.getObjectByName('Aft port escape upper hatch - cross-plan inferred'), undefined,
    'superseded cap must not seal the escape below the new deck hatch');
  const x = frameX(S.hatchFrame) + 0.32, z = S.hatchZ - 0.15, y = mainSurfaceBL(S.hatchFrame + 0.32 / FRAME_PITCH);
  main.setSpareHatchOpen(false); model.root.updateMatrixWorld(true);
  assert.ok(ray([x, y + 0.2, z], [0, -1, 0], 0.4).intersectObject(main.spareStoreHatch, true).length);
  assert.equal(ray([x, y + 0.2, z], [0, -1, 0], 0.4).intersectObject(main.deckFloor).length, 0);
  main.setSpareHatchOpen(true); model.root.updateMatrixWorld(true);
  const hits = ray([x, y + 0.2, z], [0, -1, 0], 10).intersectObject(model.root, true);
  assert.ok(hits.length);
  assert.ok(Math.abs(hits[0].point.y - 1.5) < 1e-5, `open hatch must reach the lower recess, hit ${hits[0].object.name} at ${hits[0].point.y}`);
  const inboard = main.spareStore.getObjectByName('Spare store inboard wall - closed');
  const outboard = main.spareStore.getObjectByName('Spare store outboard wall - pilot-side entrance recess');
  const entryY = mainSurfaceBL(110) + 1;
  assert.ok(ray([frameX(110), entryY, -2], [0, 0, -1], 0.6).intersectObject(inboard).length, 'old cargo-facing entrance is closed');
  assert.equal(ray([frameX(106), entryY, -10], [0, 0, 1], 0.6).intersectObject(outboard).length, 0);
  assert.ok(ray([frameX(110), entryY, -10], [0, 0, 1], 0.6).intersectObject(outboard).length);
  assert.equal(ray([frameX(106.8), entryY, -9], [1, 0, 0], 0.6).intersectObject(main.spareStore, true).length, 0,
    'from the pilot-side recess, enter the door toward the bow');
  assert.ok(ray([frameX(106.8), entryY, -8.45], [1, 0, 0], 0.6).intersectObject(main.spareStoreDoor, true).length);
  main.setSpareHatchOpen(false); model.root.updateMatrixWorld(true);
  assert.ok(ray([x, y + 0.2, z], [0, -1, 0], 0.4).intersectObject(main.spareStoreHatch, true).length);
});

test('exactly two spare blades hang upright beside the hull-side door without floor cradles', () => {
  const model = createTankTop(), main = model.mainDeck; model.root.updateMatrixWorld(true);
  const blades = main.spareBlades.children.filter(node => node.userData.storedEquipment);
  assert.equal(blades.length, 2);
  for (const blade of blades) {
    const bounds = new THREE.Box3().setFromObject(blade);
    assert.ok(bounds.max.y - bounds.min.y > 1.8 && bounds.max.z - bounds.min.z < 0.15);
    assert.ok(bounds.min.y > mainSurfaceBL(110) + 0.4);
    assert.ok(bounds.min.z > S.portZ && bounds.max.z < S.portZ + 0.4);
    assert.ok(bounds.min.x > main.spareStoreDoor.position.x + 0.2, 'blades hang beyond, not across, the forward-entered door');
  }
  assert.equal(main.spareBlades.getObjectByName('Spare blade support cradle'), undefined);
  const a = new THREE.Box3().setFromObject(blades[0]), b = new THREE.Box3().setFromObject(blades[1]);
  assert.equal(a.intersectsBox(b), false);
});

test('floor-hatch guardrails protect three sides while clearing the open cover and ladder approach', () => {
  const model = createTankTop(), main = model.mainDeck; model.root.updateMatrixWorld(true);
  const x = frameX(S.hatchFrame), y = mainSurfaceBL(S.hatchFrame), z = S.hatchZ;
  assert.equal(ray([x + 1.2, y + 0.6, z], [-1, 0, 0], 1).intersectObject(main.hatchGuard, true).length, 0);
  assert.ok(ray([x, y + 1.05, z], [0, 0, 1], 1).intersectObject(main.hatchGuard, true).length);
  assert.ok(ray([x, y + 1.05, z], [0, 0, -1], 1).intersectObject(main.hatchGuard, true).length);
  const cover = main.spareStoreHatch.getObjectByName('Under-ramp hinged hatch cover');
  for (const open of [false, true]) {
    main.setSpareHatchOpen(open); model.root.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(cover);
    for (const rail of main.hatchGuard.children) assert.equal(bounds.intersectsBox(new THREE.Box3().setFromObject(rail)), false);
  }
});

test('paired pilot doors have recessed turning vestibules and adjacent stairs, not straight-through cargo access', () => {
  const model = createTankTop(), main = model.mainDeck; model.root.updateMatrixWorld(true);
  assert.equal(main.pilotDoors.children.length, 2);
  for (const door of main.pilotDoors.children) {
    const leaf = door.getObjectByName('Closed watertight pilot door leaf');
    const size = new THREE.Box3().setFromObject(leaf).getSize(new THREE.Vector3());
    assert.ok(Math.abs(size.x - P.width) < 1e-5 && Math.abs(size.y - P.height) < 1e-5);
    const side = door.userData.side === 'port' ? -1 : 1, x = frameX(P.frame), y = mainSurfaceBL(P.frame) + 1;
    const facing = ray([x, y, side * 11], [0, 0, -side], 3).intersectObject(main.root, true)[0];
    assert.equal(facing.object.parent.name, 'Pilot vestibule facing bulkhead - no straight-through cargo entry');
    const vestibule = main.pilotVestibules.children.find(node => node.userData.side === door.userData.side);
    for (const direction of [-1, 1]) {
      assert.equal(ray([x, y, side * 10.55], [direction, 0, 0], 1.5).intersectObject(vestibule, true).length, 0,
        'side exit must remain a clear passage');
    }
    const stairs = vestibule.children.find(node => node.userData.nearbyPilotStairs);
    assert.equal(stairs.children.filter(node => node.name === 'Pilot-side stair tread').length, 6);
    assert.ok(new THREE.Box3().setFromObject(stairs).min.x > x + 1.2, 'stairs remain beyond the vestibule exit');
  }
});
