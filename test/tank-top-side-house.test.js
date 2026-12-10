import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createStudyAccommodation } from '../src/tank-top-accommodation.js';
import { ACCOMMODATION_LEVELS } from '../src/accommodation.js';
import { frameX, FRAME_PITCH, SIDE_ACCESS as T, HOUSE_SIDES as S } from '../src/tank-top-data.js';

function setup() {
  const house = createStudyAccommodation();
  house.root.visible = true; house.setLevel('all'); house.setFullHeight(true); house.root.updateMatrixWorld(true);
  return { house, level: id => house.levels.find(item => item.data.id === id) };
}
function hits(root, x, y, z, direction, far = 0.6) {
  return new THREE.Raycaster(new THREE.Vector3(x, y, z), new THREE.Vector3(...direction), 0, far)
    .intersectObject(root, true).filter(hit => {
      for (let node = hit.object; node; node = node.parent) if (!node.visible) return false;
      return true;
    });
}

test('study side plans register crew, officers and services independently without changing the original viewer', () => {
  const { house, level } = setup(), b = level('b'), c = level('c');
  const frame = x => house.root.localToWorld(new THREE.Vector3(x, 0, 0)).x / FRAME_PITCH + 104;
  assert.ok(Math.abs(frame(b.data.aft) - 131) < 1e-6);
  assert.ok(Math.abs(frame(b.rooms.getObjectByName('Crew cabin 1 port').userData.boundsMetres.aft) - 155) < 1e-6);
  assert.ok(Math.abs(frame(b.rooms.getObjectByName('Chief steward').userData.boundsMetres.aft) - 185) < 1e-6);
  assert.ok(Math.abs(frame(c.rooms.getObjectByName('Emergency generator room').userData.boundsMetres.aft) - 170) < 1e-6);
  assert.ok(Math.abs(frame(c.data.fore) - 198) < 1e-6);
  assert.equal(ACCOMMODATION_LEVELS.find(item => item.id === 'c').y, 5.6);
  assert.equal(ACCOMMODATION_LEVELS.find(item => item.id === 'nav').y, 8.4);
  assert.ok(Math.abs(frame(house.forwardHouse.fronts.get('a')) - 217.66521739130434) < 1e-6);
  assert.ok(Math.abs(frame(house.forwardHouse.fronts.get('b')) - 211.44263171077898) < 1e-6);
  for (const boat of c.details.children.filter(node => node.userData.kind === 'lifeboat')) {
    assert.ok(Math.abs(boat.scale.x * 2 - boat.userData.lengthMetres) < 1e-6,
      'side-plan registration preserves the independently printed lifeboat lengths');
  }
});

test('aft sidewall silhouettes rake forward at their own stations without old square skins behind them', () => {
  const { level } = setup();
  for (const [id, baseFrame, headFrame, half] of [
    ['a', 131, 133, 11.1], ['b', 155, 156.5, 5.8],
    ['b', 185, 185, 11.1], ['c', 170, 171, 5.8],
  ]) {
    const item = level(id), height = item.group.userData.ceilingHeightEstimated;
    const y = item.group.getWorldPosition(new THREE.Vector3()).y;
    for (const side of [-1, 1]) for (const t of [0.2, 0.8]) {
      const edgeX = frameX(baseFrame + (headFrame - baseFrame) * t);
      assert.equal(hits(item.group, edgeX - 0.16, y + height * t, side * (half + 0.3), [0, 0, -side])
        .filter(hit => hit.object.userData.sideHouseWall || hit.object.userData.endpoints).length, 0,
        `${id}: former vertical exterior/partition does not fill the sloping aft cutout`);
      assert.ok(hits(item.exterior, edgeX + 0.16, y + height * t, side * (half + 0.3), [0, 0, -side]).length,
        `${id}: side plating begins just forward of the drawing-scaled inclined edge`);
    }
  }
});

test('outer sidewalls share one plane with straight upper deck edges, not an inset promenade', () => {
  const { level } = setup(), b = level('b'), height = b.group.userData.ceilingHeightEstimated;
  const y = b.group.getWorldPosition(new THREE.Vector3()).y;
  for (const side of [-1, 1]) {
    for (const [id, frame, rise] of [['a', 190, 0.35], ['b', 190, 0.35], ['b', 205, 3.8]]) {
      const item = level(id), baseY = item.group.getWorldPosition(new THREE.Vector3()).y;
      const wall = hits(item.exterior, frameX(frame), baseY + rise, side * 12, [0, 0, -side], 2)[0];
      assert.ok(wall);
      assert.ok(Math.abs(Math.abs(wall.point.z) - 11.15) < 0.01,
        'A/B skin and the upper forward sidewall remain on the same longitudinal plane');
    }
    for (const t of [0.2, 0.8]) {
      const end = hits(b.exterior, frameX(185) - 0.25, y + height * t, side * 10, [1, 0, 0])[0];
      assert.ok(end?.object.userData.sideHouseReturn);
      assert.ok(Math.abs(end.point.x - frameX(185)) < 0.08,
        'the aft return is upright, not a false diagonal recess copied from the stair outline');
    }
  }
});

test('marked inner-side and wheelhouse stairs have supported feet, supported exits and real overhead clearance', () => {
  const { house, level } = setup(), { stairs } = house.forwardHouse.sideAccess;
  assert.equal(stairs.length, 6);
  for (const stair of stairs) {
    const data = stair.userData, lower = level(data.fromLevel), upper = level(data.toLevel);
    const start = lower.group.localToWorld(new THREE.Vector3(...data.from));
    const end = lower.group.localToWorld(new THREE.Vector3(...data.to));
    assert.ok(Math.abs(end.y - upper.group.getWorldPosition(new THREE.Vector3()).y) < 1e-6);
    assert.ok(hits(lower.group, start.x - 0.1, start.y + 0.1, start.z, [0, -1, 0]).length,
      'foot rests on its correct lower deck');
    const landing = hits(upper.group, end.x + 0.15, end.y + 0.1, end.z, [0, -1, 0])[0];
    assert.ok(landing && Math.abs(landing.point.y - end.y) < 0.01, 'exit steps onto the receiving deck or gallery');
    for (const t of [0.2, 0.5, 0.8]) {
      const p = start.clone().lerp(end, t);
      const blocked = hits(house.root, p.x, p.y + 0.2, p.z, [0, 1, 0], 1.65);
      assert.equal(blocked.length, 0, `${data.route}: no solid floor/roof skin blocks the flight overhead: ${blocked[0]?.object.name}`);
    }
    assert.equal(hits(upper.exterior, end.x - 0.1, end.y + 0.7, end.z, [1, 0, 0]).length, 0,
      'no perimeter guardrail runs across the upper stair exit');
  }
  assert.equal(level('c').details.children.some(node => node.userData.kind === 'stair'), false,
    'floating schematic side flights are replaced, not duplicated');
});

test('green upper galleries connect through the rear wing railing without an obstructed route', () => {
  const { house, level } = setup(), nav = level('nav'), c = level('c');
  const y = nav.group.getWorldPosition(new THREE.Vector3()).y;
  assert.equal(house.forwardHouse.sideAccess.galleries.length, 2);
  for (const side of [-1, 1]) {
    assert.ok(hits(nav.exterior, frameX(196), y + 0.1, side * T.innerZ, [0, -1, 0]).length);
    assert.equal(hits(nav.exterior, frameX(197.8), y + 0.7, side * T.innerZ, [1, 0, 0]).length, 0);
    assert.ok(hits(c.exterior, frameX(194.2), y - 0.8, side * 6.1, [0, 0, -side]).length,
      'estimated landing brackets attach to the inner C-deck casing, not empty air');
  }
});

test('real B-deck side windows stay unobstructed after aligning the crew wall', () => {
  const { level } = setup(), b = level('b'), panes = [];
  b.exterior.traverse(node => { if (node.userData.bDeckSideWindow) panes.push(node); });
  assert.ok(panes.length > 10);
  for (const pane of panes) {
    const side = pane.userData.side === 'port' ? -1 : 1, p = pane.getWorldPosition(new THREE.Vector3());
    assert.equal(hits(b.group, p.x, p.y, p.z + side * 0.25, [0, 0, -side], 0.5)
      .filter(hit => hit.object !== pane).length, 0, 'old internal/external room skins must not fill the glazing');
  }
});

test('C-deck floor preserves asymmetric aft starts and the intermediate and forward width steps', () => {
  const { level } = setup(), c = level('c'), y = c.group.getWorldPosition(new THREE.Vector3()).y;
  const floor = c.group.getObjectByName(`${c.data.name} floor`);
  const probe = (frame, z) => hits(floor, frameX(frame), y + 0.15, z, [0, -1, 0]);
  assert.ok(probe(152, 3).length);
  assert.equal(probe(152, -3).length, 0);
  for (const side of [-1, 1]) {
    assert.ok(probe(160, side * 4.5).length);
    assert.ok(probe(160, side * 5.8).length, 'crew roof is covered without shrinking the aligned wall');
    assert.equal(probe(160, side * 6.1).length, 0);
    assert.ok(probe(175, side * 6.1).length);
    assert.equal(probe(175, side * 10).length, 0);
    assert.ok(probe(186, side * 10).length);
    assert.ok(probe(197, side * 10).length);
    assert.equal(probe(199, side * 10).length, 0);
  }
});

test('green-marked crew, service and upper walls are one plane into the wheelhouse, without invented indents', () => {
  const { house, level } = setup(), c = level('c'), d = level('d');
  const roof = c.exterior.getObjectByName('Service-house roof plate'), y = c.group.getWorldPosition(new THREE.Vector3()).y;
  for (const side of [-1, 1]) {
    for (const [id, frames] of [['b', [158, 170, 182]], ['c', [172, 180, 186, 193]],
      ['nav', [176, 184, 190, 195, 199, 202]]]) {
      const item = level(id), baseY = item.group.getWorldPosition(new THREE.Vector3()).y;
      for (const frame of frames) {
        const wall = hits(item.exterior, frameX(frame), baseY + 0.35, side * 6.2, [0, 0, -side])[0];
        assert.ok(wall);
        assert.ok(Math.abs(Math.abs(wall.point.z) - 5.85) < 0.01,
          `${id} at frame ${frame}: wall shares the wheelhouse plane, not the stepped deck/roof edge`);
      }
    }
    for (const frame of [180, 186, 193]) {
      assert.ok(hits(roof, frameX(frame), y + 2.3, side * 5.65, [0, -1, 0]).length);
      assert.equal(hits(roof, frameX(frame), y + 2.3, side * 5.95, [0, -1, 0]).length, 0);
    }
    const top = d.group.getWorldPosition(new THREE.Vector3()).y;
    for (const frame of [176, 184, 190, 195]) {
      const wall = hits(house.forwardHouse.bridge.support, frameX(frame), top - 0.4, side * 6.2, [0, 0, -side])[0];
      assert.ok(wall);
      assert.ok(hits(d.group.getObjectByName(`${d.data.name} floor`),
        frameX(frame), top + 0.1, side * (S.innerSideHalfWidth - 0.03), [0, -1, 0]).length,
      'working roof covers the aligned upper casing instead of leaving it outside the slab');
    }
  }
  assert.equal(c.exterior.getObjectsByProperty('name', 'C-deck angled sidewall widening beside radio block').length, 0);
});

test('upper aft support retains the inclined end without an inset sidewall', () => {
  const { house, level } = setup(), nav = level('nav'), d = level('d');
  const support = house.forwardHouse.bridge.support;
  const y = nav.group.getWorldPosition(new THREE.Vector3()).y, height = d.data.y - nav.data.y - 0.16;
  for (const side of [-1, 1]) for (const t of [0.2, 0.8]) {
    const edgeX = frameX(173.5 + 1.5 * t);
    assert.equal(hits(support, edgeX - 0.15, y + height * t, side * 6.1, [0, 0, -side]).length, 0);
    assert.ok(hits(support, edgeX + 0.15, y + height * t, side * 6.1, [0, 0, -side]).length);
  }
});
