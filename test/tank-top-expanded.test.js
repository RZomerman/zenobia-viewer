import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createTankTop } from '../src/tank-top-model.js';
import { frameX, mainSurfaceBL, COFFIN as C, UNDERWATER as U } from '../src/tank-top-data.js';

const ray = (origin, direction, far = 1) => new THREE.Raycaster(new THREE.Vector3(...origin), new THREE.Vector3(...direction), 0, far);

test('one continuous engine/cargo bulkhead remains solid through the cutaway', () => {
  const model = createTankTop(); model.root.updateMatrixWorld(true);
  for (const full of [false, true]) {
    model.setFullHeight(full);
    for (const [y, z] of [[0.5, 0], [1.7, -9], [4, 8], [6.5, -4], [9.1, 0]]) {
      const hits = ray([frameX(103.5), y, z], [1, 0, 0]).intersectObject(model.separation, true);
      assert.ok(hits.length > 0, `boundary exists at BL ${y}, Z ${z}`);
      assert.equal(hits[0].object.material.clippingPlanes, null);
    }
  }
  model.engine.setLevel('hidden'); assert.equal(model.separation.visible, true);
});

test('the bow-thruster bore is clear through shell, chamber walls and equipment', () => {
  const model = createTankTop(); model.root.updateMatrixWorld(true);
  for (const dx of [-0.6, 0, 0.6]) for (const dy of [-0.55, 0, 0.55]) {
    assert.equal(ray([frameX(U.thrusterFrame) + dx, U.thrusterBL + dy, -20], [0, 0, 1], 40)
      .intersectObject(model.root, true).length, 0, 'no concealed floor, wall or end-cap blocks the wet bore');
  }
  assert.ok(ray([frameX(U.thrusterFrame), U.thrusterBL + U.thrusterRadius + 0.15, -20], [0, 0, 1], 40)
    .intersectObject(model.skin.root, true).length > 0, 'shell remains solid above the aperture');
});

test('underside and raised counter are closed while blades and rudders remain exposed', () => {
  const model = createTankTop(); model.root.updateMatrixWorld(true);
  for (const [f, bottom] of [[120, 0], [50, 5.45]]) {
    const hits = ray([frameX(f), -2, 0], [0, 1, 0], 20).intersectObject(model.skin.root, true);
    assert.ok(hits.length > 0); assert.ok(Math.abs(hits[0].point.y - bottom) < 0.01);
  }
  assert.ok(ray([frameX(42), 8, 0], [1, 0, 0], 2).intersectObject(model.skin.root, true).length > 0);
  for (const prop of model.underwater.propellers) {
    for (const blade of prop.children.filter(node => node.name.startsWith('Pitched'))) {
      const bounds = new THREE.Box3().setFromObject(blade);
      const upper = ray([bounds.getCenter(new THREE.Vector3()).x, bounds.max.y + 0.01, prop.position.z], [0, 1, 0], 0.05);
      assert.equal(upper.intersectObject(model.skin.root, true).length, 0, 'counter clears the upper propeller tip');
    }
  }
  const rudderBounds = new THREE.Box3().setFromObject(model.underwater.rudders[0]);
  const propBounds = new THREE.Box3().setFromObject(model.underwater.propellers[0]);
  assert.ok(rudderBounds.max.x < propBounds.min.x, 'rudder is aft of its propeller');
});

test('main floor follows all profile breaks and normally closes the lift opening', () => {
  const { mainDeck: main } = createTankTop(); main.root.updateMatrixWorld(true);
  for (const f of [70, 103, 105, 110, 115, 117, 180, 200, 215, 223]) {
    const hits = ray([frameX(f), 11, 0], [0, -1, 0], 4).intersectObject(main.deckFloor, true);
    assert.ok(hits.length); assert.ok(Math.abs(hits[0].point.y - mainSurfaceBL(f)) < 0.00003, `profile at ${f}`);
  }
  const liftRay = ray([frameX(155), 8.9, -3.7], [0, -1, 0], 0.6);
  assert.equal(liftRay.intersectObject(main.deckFloor, true).length, 0, 'floor has a real lift well');
  assert.ok(liftRay.intersectObject(main.liftCovers, true).length);
  main.setLiftOpen(true); main.root.updateMatrixWorld(true);
  assert.equal(liftRay.intersectObject(main.liftCovers, true).length, 0);
  main.setLiftOpen(false); main.root.updateMatrixWorld(true);
  assert.ok(liftRay.intersectObject(main.liftCovers, true).length);
  assert.equal(ray([frameX(225.4), 12.1, -4], [0, -1, 0], 0.2).intersectObject(main.store, true).length, 0,
    'store-floor opening clears the stair headroom');
  assert.ok(ray([frameX(225.4), 12.1, -1], [0, -1, 0], 0.2).intersectObject(main.store, true).length);
  assert.equal(ray([frameX(223.5), 9.9, -5.5], [1, 0, 0], 1.6).intersectObject(main.mainBow, true).length, 0,
    'personnel entry reaches the bow-store stair approach');
});

test('coffin has two personnel doors, a vertical ladder aperture and a clear upper connection beside seven grilles', () => {
  const { mainDeck: main } = createTankTop(); main.root.updateMatrixWorld(true);
  const base = main.coffin.userData.lowerBL;
  const ladderFrame = (C.aftFrame + C.foreFrame) / 2, doorZ = (C.portZ + C.innerZ) / 2;
  const entry = ray([frameX(C.aftFrame) - 0.3, base + 1, doorZ], [1, 0, 0], 0.7);
  const exit = ray([frameX(C.exitFrame) - 0.35, 17, C.exitZ], [1, 0, 0], 0.9);
  assert.ok(entry.intersectObject(main.lowerDoor, true).length);
  assert.ok(exit.intersectObject(main.exteriorDoor, true).length);
  main.setCoffinDoorsOpen(true); main.root.updateMatrixWorld(true);
  assert.equal(entry.intersectObject(main.coffin, true).length, 0);
  assert.equal(exit.intersectObject(main.root, true).length, 0);
  assert.ok(ray([frameX(C.aftFrame) - 0.3, base + 1, doorZ], [1, 0, 0], 2.5)
    .intersectObject(main.coffin, true).length > 0, 'door opens into an enclosed chamber');
  const aperture = ray([frameX(ladderFrame), 16.3, -7.15], [0, -1, 0], 0.6);
  assert.equal(aperture.intersectObject(main.coffin, true).length, 0, 'upper landing does not block the ladder');
  assert.ok(ray([frameX(ladderFrame), 16.3, -6.7], [0, -1, 0], 0.6).intersectObject(main.coffin, true).length);
  assert.equal(ray([frameX(ladderFrame), 17, -7.15], [0, 0, -1], 3.15).intersectObject(main.coffin, true).length, 0);
  assert.equal(ray([frameX(ladderFrame), 17, -10.3], [1, 0, 0], frameX(C.exitFrame) - frameX(ladderFrame) + 0.55)
    .intersectObject(main.root, true).length, 0);
  assert.equal(main.grilleBank.children.filter(node => node.userData.ventilationPanel).length, 7);
  assert.equal(main.lowerDoor.userData.clearWidth, 0.8);
  assert.equal(main.exteriorDoor.userData.clearHeight, 1.9);
  assert.equal(main.coffin.userData.exactAlignmentUnverified, true);
});

test('raised coffin entrance is flush with the forward bulkhead and reached by cargo-side stairs', () => {
  const { mainDeck: main } = createTankTop(); main.root.updateMatrixWorld(true);
  const x = frameX(C.aftFrame), z = (C.portZ + C.innerZ) / 2;
  const sill = main.lowerDoor.userData.sillBL, floor = mainSurfaceBL(C.aftFrame);
  assert.ok(Math.abs(sill - floor - C.entryRise) < 1e-8);
  assert.equal(main.lowerDoor.position.x, x, 'door is in the transverse bow bulkhead, not the side of a protruding tube');
  main.setCoffinDoorsOpen(true); main.root.updateMatrixWorld(true);
  for (const fullHeight of [false, true]) {
    main.setFullHeight(fullHeight);
    assert.equal(ray([x - 0.25, sill + 0.95, z], [1, 0, 0], 0.7).intersectObject(main.root, true).length, 0);
    for (const [y, dz] of [[floor + 0.8, 0], [sill + C.doorHeight + 0.1, 0], [sill + 1, 0.5]]) {
      assert.ok(ray([x - 0.2, y, z + dz], [1, 0, 0], 0.4).intersectObject(main.lowerDoor, true).length,
        'wall stays solid below, above and beside the raised doorway');
    }
  }
  const treads = main.approach.children.filter(node => node.name === 'Raised coffin approach stair tread');
  assert.equal(treads.length, 8);
  for (let i = 0; i < treads.length; i++) {
    const bounds = new THREE.Box3().setFromObject(treads[i]);
    assert.ok(bounds.max.x < x, 'approach stair stays on the cargo side of the bulkhead');
    assert.ok(bounds.min.y >= floor - 1e-5);
    if (i) {
      assert.ok(treads[i].position.y > treads[i - 1].position.y);
      assert.ok(treads[i].position.z < treads[i - 1].position.z, 'stair rises along, not through, the wall');
    }
  }
  assert.ok(Math.abs(new THREE.Box3().setFromObject(treads.at(-1)).max.y - sill) < 1e-5);
  const landing = main.approach.getObjectByName('Raised coffin doorway landing');
  assert.ok(Math.abs(new THREE.Box3().setFromObject(landing).max.y - sill) < 1e-5);
  const shaftFloor = new THREE.Box3().setFromObject(main.coffin.getObjectByName('Ladder-chamber floor'));
  assert.ok(shaftFloor.min.x >= x - 1e-5, 'enclosed chamber is recessed forward of the bulkhead');
  assert.equal(ray([frameX(222), 12.2, z], [0, -1, 0], 0.4).intersectObject(main.store, true).length, 0,
    'intermediate store floor and bays do not block the recessed ladder');
});

test('deck isolation leaves underwater fittings independent of skin opacity', () => {
  const model = createTankTop();
  for (const [mode, lower, main] of [['lower', true, false], ['main', false, true], ['both', true, true], ['hull', false, false]]) {
    model.setDeckMode(mode); assert.equal(model.lowerDeck.visible, lower); assert.equal(model.mainDeck.root.visible, main);
  }
  model.skin.setOpacity(0); assert.equal(model.underwater.root.visible, true);
  model.mainDeck.setBowLevel('store');
  assert.equal(model.mainDeck.store.parent.visible, true);
  assert.equal(model.mainDeck.weatherDeck.visible, false, 'store floor is not hidden under the weather deck');
  model.mainDeck.setBowLevel('all'); assert.equal(model.mainDeck.weatherDeck.visible, true);
  model.mainDeck.setBowLevel('main'); assert.equal(model.mainDeck.bowLevels.visible, false);
  model.mainDeck.setFullHeight(true);
  assert.equal(model.mainDeck.coffin.getObjectByName('Coffin outboard shaft wall').children[0].material.opacity, 1);
});
