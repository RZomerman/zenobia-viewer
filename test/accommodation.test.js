import test from 'node:test';
import assert from 'node:assert/strict';
import { ACCOMMODATION_LEVELS, createAccommodation } from '../src/accommodation.js';

const eps = 1e-7;
const bounds = room => room.userData.boundsMetres;
const named = (level, name) => {
  const found = level.rooms.children.find(room => room.name === name);
  assert.ok(found, `Missing ${name}`);
  return bounds(found);
};
const overlapping = (a, b) => Math.min(a.fore, b.fore) - Math.max(a.aft, b.aft) > eps
  && Math.min(a.starboard, b.starboard) - Math.max(a.port, b.port) > eps;

function inside(x, z, polygon) {
  let result = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, zi] = polygon[i], [xj, zj] = polygon[j];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) result = !result;
  }
  return result;
}

test('A-deck follows six cabin rows / three corridors, not a four-row count-fitting grid', () => {
  const { levels, group } = createAccommodation();
  const a = levels.find(level => level.data.id === 'a');
  const cabins = a.rooms.children.filter(room => room.name.startsWith('Passenger cabin'));
  const rowCabins = cabins.slice(0, 64);
  const rows = new Map();
  for (const cabin of rowCabins) {
    const b = bounds(cabin), key = `${b.port}:${b.starboard}`;
    rows.set(key, [...rows.get(key) || [], cabin]);
  }
  assert.deepEqual([...rows.values()].map(row => row.length), [12, 10, 10, 10, 10, 12]);
  assert.equal(cabins.length, 70);
  assert.deepEqual([...new Set(cabins.map(cabin => cabin.userData.drawnPassengerCapacity))].sort(), [2, 3]);
  assert.match(group.userData.cabinReconciliation, /do not establish a uniform two-berth/);
  const corridors = a.details.children.filter(mesh => mesh.userData.kind === 'corridor');
  assert.equal(corridors.length, 3);
  for (const cabin of rowCabins) {
    const door = cabin.userData.door;
    assert.ok(corridors.some(corridor => {
      const b = bounds(corridor);
      return door.x > b.aft && door.x < b.fore
        && Math.min(Math.abs(door.z - b.port), Math.abs(door.z - b.starboard)) < 0.07;
    }), `${cabin.name} must face a clear longitudinal corridor`);
  }
  const bar = named(a, 'Port bar'), restaurant = named(a, 'Forward restaurant'), galley = named(a, 'Galley');
  assert.ok(bar.starboard < 0, 'Bar is a port-side strip, not half the forward house');
  assert.ok(restaurant.port < 0 && restaurant.starboard > 0, 'Restaurant spans centreline into starboard');
  assert.ok(restaurant.starboard - restaurant.port > 3 * (bar.starboard - bar.port));
  assert.ok(restaurant.fore < a.data.fore - 3, 'Fore weather-deck margin is not filled with restaurant tables');
  assert.ok(galley.fore < restaurant.aft);
  assert.ok(named(a, 'Crew mess').port < galley.port);
  assert.ok(named(a, 'Hall / reception').fore < galley.aft);
});

test('B/C/navigation retain the original functional and stepped relationships', () => {
  const { levels } = createAccommodation();
  const byId = Object.fromEntries(levels.map(level => [level.data.id, level]));
  const b = byId.b, c = byId.c, nav = byId.nav;
  assert.ok(b.data.fore < byId.a.data.fore);
  assert.ok(c.data.fore < b.data.fore);
  assert.ok(nav.data.fore - nav.data.aft < nav.data.width / 2, 'Bridge must be shallow fore-and-aft with wide wings');
  assert.ok(named(b, 'Chief engineer').starboard < 0);
  assert.ok(named(b, 'Master’s suite').port > 0);
  assert.ok(named(b, 'Hospital / bathroom').fore < named(b, 'Chief engineer').fore);
  assert.ok(named(c, 'Emergency generator room').starboard < 0);
  assert.ok(named(c, 'Fan room').port > 0);
  assert.ok(named(c, 'Radio room').aft > named(c, 'Emergency generator room').fore);
  assert.ok(named(c, 'Radio room').starboard < 0);
  assert.ok(named(c, 'Second officer / bedroom').port > 0);
  assert.equal(nav.details.children.filter(mesh => mesh.userData.kind === 'bearing-compass').length, 2);
  assert.equal(c.details.children.filter(mesh => mesh.userData.kind === 'lifeboat').length, 4);
  assert.ok(nav.details.children.some(mesh => mesh.userData.kind === 'hatch'));
  assert.ok(byId.d.details.children.some(mesh => mesh.userData.kind === 'hatch'));
  assert.match(byId.d.details.children.find(mesh => mesh.name.startsWith('Folding mast ·')).name, /upright/);
  const machineryLanding = byId.a.details.children.find(mesh => mesh.userData.kind === 'access-landing');
  assert.ok(machineryLanding);
  assert.equal(bounds(machineryLanding).fore, -8.05);
  assert.match(machineryLanding.userData.evidence, /port depth.*inferred/);
  assert.ok(byId.a.rooms.children.every(room => !overlapping(bounds(room), bounds(machineryLanding))), 'Cargo-side stair landing must not emerge through a cabin');
});

test('compartments fit their actual stepped floor, without collisions or blocked cabin doors', () => {
  const { levels } = createAccommodation();
  for (const level of levels) {
    const polygon = level.group.userData.footprintMetres;
    const rooms = level.rooms.children;
    for (const room of rooms) {
      const b = bounds(room);
      assert.equal(room.userData.kind, 'compartment');
      assert.equal(room.userData.level, level.data.id);
      assert.ok(b.fore > b.aft && b.starboard > b.port, `${room.name} positive bounds`);
      assert.match(room.userData.evidence.geometry, /Approximate/);
      for (const x of [b.aft + eps, b.fore - eps]) for (const z of [b.port + eps, b.starboard - eps]) {
        assert.ok(inside(x, z, polygon), `${level.data.id}: ${room.name} outside floor at ${x}, ${z}`);
      }
      const door = room.userData.door;
      assert.ok(door.width >= 0.6 && door.height >= 2, `${room.name} has usable schematic opening`);
      for (const wall of level.walls.children) {
        if (wall.userData.bottom >= door.height) continue;
        const [[x1, z1], [x2, z2]] = wall.userData.endpoints;
        const onX = Math.abs(x1 - x2) < eps && Math.abs(door.x - x1) < eps && door.z > Math.min(z1, z2) + eps && door.z < Math.max(z1, z2) - eps;
        const onZ = Math.abs(z1 - z2) < eps && Math.abs(door.z - z1) < eps && door.x > Math.min(x1, x2) + eps && door.x < Math.max(x1, x2) - eps;
        assert.ok(!onX && !onZ, `${level.data.id}: another wall blocks ${room.name} doorway`);
      }
    }
    for (let i = 0; i < rooms.length; i++) for (let j = i + 1; j < rooms.length; j++) {
      assert.ok(!overlapping(bounds(rooms[i]), bounds(rooms[j])), `${level.data.id}: ${rooms[i].name} overlaps ${rooms[j].name}`);
    }
    for (const corridor of level.details.children.filter(mesh => mesh.userData.kind === 'corridor')) {
      for (const room of rooms) assert.ok(!overlapping(bounds(corridor), bounds(room)), `${level.data.id}: ${corridor.name} intersects ${room.name}`);
    }
  }
});

test('local elevations, selected-level isolation and cutaway restore independently', () => {
  const accommodation = createAccommodation();
  assert.ok(Object.isFrozen(ACCOMMODATION_LEVELS));
  for (const level of accommodation.levels) {
    assert.ok(Object.isFrozen(level.data));
    assert.equal(level.group.position.y, level.data.y, 'No double application of A-deck elevation');
    assert.equal(level.group.parent, accommodation.group);
  }
  accommodation.setLevel('c');
  accommodation.setCutaway(true);
  for (const level of accommodation.levels) {
    assert.equal(level.group.visible, level.data.id === 'c');
    assert.equal(level.exterior.visible, false);
    assert.equal(level.walls.scale.y, 0.35);
  }
  accommodation.setLevel('nav');
  assert.equal(accommodation.levels.find(level => level.data.id === 'nav').exterior.visible, false);
  accommodation.setCutaway(false);
  for (const level of accommodation.levels) {
    assert.equal(level.group.visible, level.data.id === 'nav');
    assert.equal(level.exterior.visible, true);
    assert.equal(level.walls.scale.y, 1);
  }
  accommodation.setLevel('all');
  assert.ok(accommodation.levels.every(level => level.group.visible));
});
