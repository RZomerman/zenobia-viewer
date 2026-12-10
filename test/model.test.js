import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { CONNECTIONS, DECKS, VESSEL, cargoPositions, deckElevation, deckOffset, planX, rampElevation } from '../src/data.js';
import { createVessel } from '../src/model.js';

test('all cargo decks stay empty without removing ship frames or access fittings', () => {
  const model = createVessel();
  for (const deck of DECKS) {
    assert.deepEqual(cargoPositions(deck), []);
    assert.equal(model.decks.find(item => item.data.id === deck.id).cargo.children.length, 0);
  }
  assert.ok(model.decks.every(deck => deck.frames.children.length > 0));
  assert.ok(model.portAccess.children.length > 0);
});

test('exploded arrangement preserves lower datum and separates upper decks', () => {
  const model = createVessel();
  model.setSeparation(12);
  model.decks.forEach((deck, index) => {
    assert.equal(deck.group.position.y, deck.data.y + deckOffset(index, 12));
    assert.equal(deck.ramps.visible, false);
  });
  assert.ok(Math.abs(model.accommodation.position.y - model.decks[0].group.position.y - 7.8) < 0.001);
  assert.equal(model.sternRamps.position.y, 12);
  assert.equal(model.liftGuides.visible, false);
  model.setSeparation(0);
  model.decks.forEach(deck => assert.equal(deck.ramps.visible, true));
});

test('port ramp fills its projected route and lift remains a separate main-to-lower opening', () => {
  const model = createVessel();
  model.root.updateMatrixWorld(true);
  const hitDecks = (x, z) => new THREE.Raycaster(new THREE.Vector3(x, 100, z), new THREE.Vector3(0, -1, 0))
    .intersectObjects(model.pickables, false).filter(hit => hit.object.isMesh).map(hit => hit.object.userData.deckId);
  for (const x of [-55, -40, -25, -12]) assert.ok(hitDecks(x, CONNECTIONS.ramp.z).includes('upper'), 'sloping transfer surface fills the former void');
  assert.ok(hitDecks(-65, CONNECTIONS.ramp.z).includes('upper'), 'unjustified aft rectangular cutout removed');
  const liftHits = hitDecks(CONNECTIONS.lift.x, CONNECTIONS.lift.z);
  assert.ok(!liftHits.includes('middle'));
  assert.ok(liftHits.includes('lower'));
  assert.ok(liftHits.includes('upper'), 'lift does not connect through the upper deck');
  assert.ok(hitDecks(-40, 7.3).includes('upper'), 'no phantom starboard ramp opening');
  assert.equal(model.decks[2].ramps.children.length, 0);
  assert.equal(model.decks[1].ramps.children.length, 1);
  assert.ok(!hitDecks(-55, 0).includes('lower'), 'aft engine-room area is not cargo floor');
});

test('hull uses adopted archive dimensions and port-side roll faces down', () => {
  const model = createVessel();
  const size = new THREE.Box3().setFromObject(model.hull).getSize(new THREE.Vector3());
  assert.ok(Math.abs(size.x - 165.2) < 0.01);
  assert.ok(Math.abs(size.z - 23.04) < 0.01);
  model.root.rotation.x = -Math.PI / 2;
  model.root.updateMatrixWorld(true);
  const port = model.root.localToWorld(new THREE.Vector3(0, 0, -14));
  assert.ok(port.y < 0, 'port side must face the seabed');
});

test('cargo lift travels between tank top and main deck, not to the upper deck', () => {
  const model = createVessel();
  model.root.updateMatrixWorld(true);
  const initial = new THREE.Box3().setFromObject(model.liftPlatform);
  model.setLift(1);
  const raised = new THREE.Box3().setFromObject(model.liftPlatform);
  assert.ok(Math.abs(raised.min.y - initial.min.y - 5.8) < 0.001);
  assert.ok(Math.abs(raised.min.y - VESSEL.main) < 0.1);
  model.setLift(2);
  assert.ok(Math.abs(new THREE.Box3().setFromObject(model.liftPlatform).min.y - raised.min.y) < 0.001);
  model.setLift(-1);
  assert.equal(model.liftPlatform.position.y, 0);
});

test('floor frames do not obstruct the ramp or cargo-lift openings', () => {
  const model = createVessel();
  model.root.updateMatrixWorld(true);
  for (const [deckIndex, x, z] of [[0, -39.6, -7.3], [1, 11.1, -3.4]]) {
    const deck = model.decks[deckIndex];
    const ray = new THREE.Raycaster(new THREE.Vector3(x, deck.group.position.y + 1, z), new THREE.Vector3(0, -1, 0), 0, 2);
    assert.equal(ray.intersectObject(deck.frames, true).length, 0);
  }
});

test('paired stern ramps deploy aft and slew separately while elevations follow plan annotations', () => {
  const model = createVessel();
  assert.equal(model.sternRamps.children.length, 2);
  const stowed = new THREE.Box3().setFromObject(model.sternRamps);
  model.setSternRamps('deployed');
  const deployed = new THREE.Box3().setFromObject(model.sternRamps);
  assert.ok(deployed.min.x < stowed.min.x - 15);
  assert.ok(deployed.max.y < deckElevation('middle', -82.6) + 1);
  model.setSternRamps('slewed');
  const slewed = new THREE.Box3().setFromObject(model.sternRamps);
  assert.ok(slewed.max.z > deployed.max.z + 5);
  assert.ok(slewed.min.z < deployed.min.z - 5);
  assert.ok(Math.abs(model.decks[0].group.position.y - model.decks[1].group.position.y - 6.4) < 0.001);
  assert.ok(Math.abs(model.accommodation.position.y - model.decks[0].group.position.y - 7.8) < 0.001);
  assert.ok(model.root.userData.evidence.some(item => item.feature === 'Lower cargo hold' && item.confidence.includes('estimated')));
});

test('side-profile floors descend forward into the shelter rather than staying flat', () => {
  const model = createVessel();
  model.root.updateMatrixWorld(true);
  for (const id of ['upper', 'middle']) {
    const floor = model.pickables.find(mesh => mesh.userData.deckId === id && !mesh.userData.feature);
    for (const pixel of [150, 275, 330, 400, 610]) {
      const x = planX(pixel);
      const hits = new THREE.Raycaster(new THREE.Vector3(x, 30, 7.5), new THREE.Vector3(0, -1, 0)).intersectObject(floor, false);
      assert.ok(hits.length, `${id} floor at source x=${pixel}`);
      assert.ok(Math.abs(hits[0].point.y - deckElevation(id, x)) < 0.001);
      assert.ok(Math.abs(model.floorOffsetAt(id, x, 7.5) + DECKS.find(deck => deck.id === id).y - hits[0].point.y) < 0.001);
    }
    assert.ok(deckElevation(id, planX(150)) > deckElevation(id, planX(377)) + 1);
  }
  assert.equal(deckElevation('upper', planX(400)), 6.4);
  assert.equal(deckElevation('middle', planX(400)), 0);
});

test('ramp connects both local floors with clear headroom and no hidden crossing frame', () => {
  const model = createVessel();
  model.root.updateMatrixWorld(true);
  const { aft, fore, z } = CONNECTIONS.ramp;
  assert.equal(rampElevation(aft), deckElevation('middle', aft));
  assert.equal(rampElevation(fore), deckElevation('upper', fore));
  const surface = model.pickables.find(mesh => mesh.userData.feature === 'internalRamp');
  for (const t of [0.01, 0.25, 0.5, 0.75, 0.99]) {
    const x = aft + t * (fore - aft);
    const hit = new THREE.Raycaster(new THREE.Vector3(x, 30, z), new THREE.Vector3(0, -1, 0)).intersectObject(surface, false)[0];
    assert.ok(hit);
    assert.ok(Math.abs(hit.point.y - rampElevation(x)) < 0.002);
    const clearance = new THREE.Raycaster(new THREE.Vector3(x, hit.point.y + 0.25, z), new THREE.Vector3(0, 1, 0), 0, 4);
    for (const deck of model.decks) assert.equal(clearance.intersectObject(deck.frames, true).filter(result => result.object.isMesh).length, 0);
    assert.equal(clearance.intersectObjects(model.pickables, false).length, 0, 'no concealed flat upper floor over the route');
  }
});

test('wing-tank and pilot-door side labels agree with the port-negative-Z coordinate system', () => {
  const model = createVessel();
  model.root.updateMatrixWorld(true);
  const wingTanks = model.machinery.children.filter(mesh => mesh.userData.tankNumber);
  assert.equal(wingTanks.length, 12);
  for (const tank of wingTanks) {
    const center = new THREE.Box3().setFromObject(tank).getCenter(new THREE.Vector3());
    assert.equal(center.z < 0, tank.userData.side === 'port');
  }
  for (const door of model.hull.children.filter(mesh => mesh.name.includes('pilot door'))) {
    assert.equal(door.position.z < 0, door.name.startsWith('Port'));
    assert.ok(Math.abs(door.position.z) + door.scale.z / 2 <= VESSEL.beam / 2);
  }
});

test('bow thruster is an open transverse bore and original bow / stern fittings are paired', () => {
  const model = createVessel();
  model.root.updateMatrixWorld(true);
  const tunnel = model.hull.children.find(mesh => mesh.name.includes('bow-thruster tunnel'));
  assert.ok(tunnel);
  assert.equal(tunnel.userData.axis, 'Z');
  const boreRay = new THREE.Raycaster(new THREE.Vector3(tunnel.position.x, tunnel.position.y, -30), new THREE.Vector3(0, 0, 1));
  assert.equal(boreRay.intersectObject(model.hull, true).filter(hit => hit.object.isMesh).length, 0, 'shell must not seal the tunnel mouths');
  for (const name of ['bow anchor', 'Twin propeller', 'Twin rudder']) assert.equal(model.hull.children.filter(mesh => mesh.name.includes(name)).length, 2);
  assert.equal(model.shellMaterials.length, 3);
});

test('underwater bow is closed front-on and opaque paint occludes transparent context', () => {
  const model = createVessel();
  model.root.updateMatrixWorld(true);
  const shell = model.hull.children.filter(mesh => mesh.isMesh && (mesh.name.startsWith('Original hull shell') || mesh.name.includes('underwater shell') || mesh.name.startsWith('Closed raked stem')));
  for (const y of [-1.4, -3, -5, -6.3]) {
    for (const z of [-9, -6, -3, 0, 3, 6, 9]) {
      const hit = new THREE.Raycaster(new THREE.Vector3(100, y, z), new THREE.Vector3(-1, 0, 0)).intersectObjects(shell, false)[0];
      assert.ok(hit && hit.point.x > 60, `closed underwater bow at y=${y}, z=${z}`);
    }
  }
  const paintMesh = shell[0], paint = model.shellMaterial;
  paint.opacity = 1;
  paintMesh.onBeforeRender(null, null, null, null, paint);
  assert.equal(paint.depthWrite, true, 'opaque hull writes depth before transparent context is drawn');
  paint.opacity = 0.3;
  paintMesh.onBeforeRender(null, null, null, null, paint);
  assert.equal(paint.depthWrite, false, 'faded hull retains transparent cutaway behaviour');
});

test('machinery and tank context stays within the fine underwater hull', () => {
  const model = createVessel();
  model.root.updateMatrixWorld(true);
  const shell = model.hull.children.filter(mesh => mesh.isMesh && (mesh.name.startsWith('Original hull shell') || mesh.name.includes('underwater shell')));
  for (const mesh of model.machinery.children.filter(child => child.isMesh)) {
    const vertices = mesh.geometry.getAttribute('position');
    for (let i = 0; i < vertices.count; i++) {
      const point = new THREE.Vector3().fromBufferAttribute(vertices, i).applyMatrix4(mesh.matrixWorld);
      const hit = new THREE.Raycaster(new THREE.Vector3(point.x, point.y, 30), new THREE.Vector3(0, 0, -1)).intersectObjects(shell, false)[0];
      assert.ok(hit && Math.abs(point.z) + 0.05 < hit.point.z, `${mesh.name} stays inboard of the actual shell`);
    }
  }
});

test('raised stern run and tapered skegs leave propellers and rudders exposed in side elevation', () => {
  const model = createVessel();
  model.root.updateMatrixWorld(true);
  const hullMeshes = [];
  model.hull.traverse(object => { if (object.isMesh) hullMeshes.push(object); });
  for (const [x, y, expected] of [[-78.4, -5.8, 'Twin propeller'], [-81, -6, 'Twin rudder']]) {
    for (const side of [-1, 1]) {
      const ray = new THREE.Raycaster(new THREE.Vector3(x, y, side * 30), new THREE.Vector3(0, 0, -side));
      const hit = ray.intersectObjects(hullMeshes, false)[0];
      assert.ok(hit, `${expected} visible from ${side < 0 ? 'port' : 'starboard'}`);
      let part = hit.object;
      while (part !== model.hull && !part.name.startsWith(expected)) part = part.parent;
      assert.ok(part.name.startsWith(expected), `side ray must reach ${expected}, not an opaque hull / keel / skeg face`);
    }
  }
  const shell = model.hull.children.find(mesh => mesh.name.startsWith('Original hull shell'));
  const undersideAt = x => new THREE.Raycaster(new THREE.Vector3(x, -20, 0), new THREE.Vector3(0, 1, 0)).intersectObject(shell, false)[0].point.y;
  assert.ok(undersideAt(-81) > undersideAt(0) + 5, 'underwater transom rises well above the midbody keel');
  const keel = model.hull.children.find(mesh => mesh.name.startsWith('Flat midbody keel plate'));
  assert.ok(new THREE.Box3().setFromObject(keel).min.x >= -55, 'flat keel cannot bridge the propeller recess');
});

test('traced floor edges remain inside the original narrow hull rather than widening its bow', () => {
  const model = createVessel();
  model.root.updateMatrixWorld(true);
  const shells = model.hull.children.filter(mesh => mesh.isMesh && (mesh.name.startsWith('Original hull shell') || mesh.name.includes('underwater shell')));
  for (const deck of model.decks.slice(0, 2)) {
    const floor = model.pickables.find(mesh => mesh.userData.deckId === deck.data.id && !mesh.userData.feature);
    const vertices = floor.geometry.getAttribute('position');
    const checked = new Set();
    for (let i = 0; i < vertices.count; i++) {
      const x = vertices.getX(i), y = vertices.getY(i) + deck.data.y, z = vertices.getZ(i);
      if (Math.abs(y - deckElevation(deck.data.id, x)) > 0.001 || Math.abs(z) < 0.1) continue;
      const key = `${x},${y},${z}`;
      if (checked.has(key)) continue;
      checked.add(key);
      const shell = new THREE.Raycaster(new THREE.Vector3(x, y - 0.005, 30), new THREE.Vector3(0, 0, -1)).intersectObjects(shells, false)[0];
      assert.ok(shell, `shell contains ${deck.data.id} floor station ${x}`);
      assert.ok(Math.abs(z) <= shell.point.z + 0.04, 'floor cannot protrude through the hull');
    }
  }
});

test('internal port machinery passage survives main-deck isolation and reaches A-deck', () => {
  const model = createVessel();
  assert.equal(model.portAccess.parent, model.decks[1].group);
  const flights = model.portAccess.children.filter(child => child.userData.start);
  assert.equal(flights.length, 6);
  assert.ok(flights.every(flight => flight.userData.start.z < 0 && flight.userData.end.z < 0));
  assert.equal(flights.at(-1).userData.end.y, VESSEL.passenger);
  assert.ok(Math.abs(flights.at(-1).userData.end.x + 8.5) < 0.001);
  assert.equal(model.portAccess.children.filter(child => child.userData.type === 'internalDoor').length, 3);
  assert.ok(model.portAccess.children.some(child => child.material?.transparent && child.material.opacity <= 0.2));
  model.hull.visible = false;
  model.decks[0].group.visible = false;
  model.decks[2].group.visible = false;
  assert.ok(model.portAccess.visible && model.portAccess.parent.visible);
});
