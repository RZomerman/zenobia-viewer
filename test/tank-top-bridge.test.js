import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createStudyAccommodation } from '../src/tank-top-accommodation.js';
import { BRIDGE_HOUSE as H, frameX } from '../src/tank-top-data.js';

function setup() {
  const house = createStudyAccommodation();
  house.root.visible = true; house.setLevel('all'); house.setFullHeight(true); house.root.updateMatrixWorld(true);
  return { house, bridge: house.forwardHouse.bridge,
    nav: house.levels.find(level => level.data.id === 'nav'), d: house.levels.find(level => level.data.id === 'd') };
}
function hits(root, start, direction, far = 0.8) {
  const ray = new THREE.Raycaster(new THREE.Vector3(...start), new THREE.Vector3(...direction), 0, far);
  return ray.intersectObject(root, true).filter(hit => {
    for (let node = hit.object; node; node = node.parent) if (!node.visible) return false;
    return true;
  });
}

test('bridge footprint uses original frame registration, five forward panes and physical forward rake', () => {
  const { house, bridge, nav } = setup();
  const base = nav.group.localToWorld(new THREE.Vector3(nav.data.fore, 0, 0));
  assert.ok(Math.abs(base.x - frameX(H.frontFrame)) < 1e-6);
  assert.ok(Math.abs(nav.group.localToWorld(new THREE.Vector3(nav.data.aft, 0, 0)).x - frameX(197)) < 1e-6);
  assert.equal(bridge.windows.filter(pane => pane.userData.face === 'forward').length, 5);
  assert.equal(bridge.windows.filter(pane => pane.userData.face.endsWith('corner')).length, 2);
  const points = [0.3, 2.3].map(y => {
    const hit = hits(bridge.frontWall, [base.x + 1.4, base.y + y, 0.81], [-1, 0, 0], 2)[0];
    assert.ok(hit, 'solid pier between panes continues through the whole inclined facade');
    return hit.point;
  });
  const rake = Math.atan2(points[1].x - points[0].x, points[1].y - points[0].y) * 180 / Math.PI;
  assert.ok(Math.abs(rake - 20) < 1e-4, 'front leans forward by 20 degrees in metres despite the study X scale');
  for (const wall of bridge.exterior.children.filter(node => /45-degree bridge corner/.test(node.name))) {
    const [a, b] = wall.userData.planEndpoints;
    assert.ok(Math.abs(Math.abs(b[0] - a[0]) * house.root.scale.x - Math.abs(b[1] - a[1])) < 1e-6);
  }
});

test('bridge windows are real separate framed openings on front, corners and both sides', () => {
  const { bridge, nav } = setup();
  assert.equal(bridge.windows.length, 13);
  for (const pane of bridge.windows) {
    const p = nav.group.localToWorld(new THREE.Vector3(...pane.userData.centre));
    const n = new THREE.Vector3(...pane.userData.normal);
    const start = p.clone().addScaledVector(n, 0.3), direction = n.clone().negate();
    const solid = hits(nav.group, start.toArray(), direction.toArray(), 0.65).filter(hit => hit.object !== pane);
    assert.equal(solid.length, 0, `${pane.userData.face} opening must not retain old opaque room walls or glass bands`);
  }
  assert.equal(bridge.exterior.getObjectByName('Wheelhouse side sill plating'), undefined);
});

test('glazed wing doors occupy the plan side walls and leave real unobstructed doorways when opened', () => {
  const { house, bridge, nav } = setup();
  for (const open of [false, true]) {
    bridge.setDoorsOpen(open); house.root.updateMatrixWorld(true);
    for (const { hinge, side } of bridge.doors) {
      const p = nav.group.localToWorld(new THREE.Vector3(hinge.position.x - 0.39 / house.root.scale.x, 0.7, side * H.halfWidth));
      const result = hits(nav.group, [p.x, p.y, p.z + side * 0.3], [0, 0, -side], 0.65);
      assert.equal(result.length > 0, !open, 'a leaf closes the side-facing aperture, with no solid wall behind it when swung out');
    }
  }
});

test('chamfered roof seats on the raked house and carries solid windbreak instead of front guardrails', () => {
  const { house, bridge, nav, d } = setup();
  const roofFloor = d.group.getObjectByName(`${d.data.name} floor`);
  const roofBL = d.group.getWorldPosition(new THREE.Vector3()).y;
  const height = roofBL - nav.group.getWorldPosition(new THREE.Vector3()).y - 0.16;
  const topFore = nav.group.localToWorld(new THREE.Vector3(nav.data.fore, height, 0)).x
    + Math.tan(THREE.MathUtils.degToRad(20)) * height;
  for (const z of [-3.6, 0, 3.6]) assert.ok(hits(roofFloor, [topFore, roofBL + 0.15, z], [0, -1, 0], 0.5).length,
    'sloping front is capped by the roof without a gap or a rectangular corner protrusion');
  const outline = d.group.userData.footprintMetres, maxX = Math.max(...outline.map(p => p[0]));
  const corner = outline.find(p => p[0] < maxX && p[1] === -H.roofHalfWidth && p[0] > maxX - 3);
  assert.ok(corner);
  assert.ok(Math.abs((maxX - corner[0]) * house.root.scale.x - (H.roofHalfWidth - H.roofFrontHalfWidth)) < 1e-6);
  const bounds = new THREE.Box3().setFromObject(bridge.windbreak);
  assert.ok(bounds.max.y > roofBL + 0.94 && bounds.max.y < roofBL + 1);
  const roofFront = d.group.localToWorld(new THREE.Vector3(maxX, 0, 0));
  assert.ok(hits(bridge.windbreak, [roofFront.x + 0.4, roofBL + 0.5, 0], [-1, 0, 0], 0.8).length,
    'the prominent roof band is continuous steel, not another row of railing');
  assert.equal(hits(bridge.roof, [roofFront.x + 0.4, roofBL + 0.45, 0], [-1, 0, 0], 0.8)
    .some(hit => /guardrail/.test(hit.object.name)), false);
});

test('extended solid screens reach near the perimeter railing and preserve door swings', () => {
  const { house, bridge, nav } = setup();
  const floor = nav.group.getObjectByName(`${nav.data.name} floor`);
  assert.equal(bridge.wingBarriers.length, 2);
  for (const screen of bridge.wingBarriers) {
    const side = screen.userData.side === 'port' ? -1 : 1;
    const bounds = new THREE.Box3().setFromObject(screen);
    const size = bounds.getSize(new THREE.Vector3());
    const base = nav.group.localToWorld(new THREE.Vector3(screen.userData.planEndpoints[0][0], 0, 0));
    const deckY = nav.group.getWorldPosition(new THREE.Vector3()).y;
    assert.ok(size.z > 5.1 && size.y > 1.3, 'the whole screen extends outboard, not just its small aperture');
    assert.ok((side < 0 ? -bounds.min.z : bounds.max.z) < 11.05, 'tip cap stays inside the perimeter railing');
    for (const z of [6.1, 8.2, 10.8]) {
      for (const y of [0.2, 0.65, 1.05]) assert.ok(hits(screen, [base.x + 2, deckY + y, side * z], [-1, 0, 0], 3).length,
        'steel continues across the full photographed wing span and height');
      assert.ok(hits(floor, [base.x, deckY + 0.1, side * z], [0, -1, 0], 0.3).length,
        'the complete screen rests on the actual wing deck');
    }
    for (const y of [0.4, 1]) assert.ok(hits(screen, [base.x + 2, deckY + y, side * 10.75], [-1, 0, 0], 3).length,
      'marked low panel extends through the previously open outer gap');
    const { hinge } = bridge.doors.find(door => door.side === side);
    for (const degrees of [0, 20, 45, 80]) {
      hinge.rotation.y = side * THREE.MathUtils.degToRad(degrees); house.root.updateMatrixWorld(true);
      assert.equal(bounds.intersectsBox(new THREE.Box3().setFromObject(hinge)), false,
        'the glazed leaf clears the screen throughout its outward swing');
    }
  }
});

test('sideflaps have the marked rising shoulder, lowered outer tip and a real aperture', () => {
  const { bridge, nav } = setup();
  for (const screen of bridge.wingBarriers) {
    const side = screen.userData.side === 'port' ? -1 : 1;
    const base = nav.group.localToWorld(new THREE.Vector3(screen.userData.planEndpoints[0][0], 0, 0));
    const probe = (z, y) => hits(screen, [base.x + 2, base.y + y, side * z], [-1, 0, 0], 3);
    for (const [z, y] of [[8.1, 1.5], [8, 1.75], [7.5, 2.2], [7.2, 2.6]]) {
      assert.ok(probe(z, y).length, 'solid shoulder rises progressively from the low panel into the roof');
    }
    for (const [z, y] of [[8.2, 2.2], [7.8, 2.6], [9.5, 1.5]]) {
      assert.equal(probe(z, y).length, 0, 'outer silhouette follows the swept curve, not a tall rectangular extension');
    }
    assert.ok(probe(9.5, 1.25).length);
    assert.ok(probe(10.4, 1.25).length, 'long low cap extends farther outboard with the whole wing');
    assert.equal(probe(10.8, 1.25).length, 0, 'short outer tip is lower than the long main cap');
    for (const z of [6.75, 6.96, 7.17]) {
      for (const y of [1.62, 1.9, 2.18]) assert.equal(probe(z, y).length, 0,
        'the complete opening moves farther outboard without clipping its upper outside corner');
    }
    assert.ok(probe(6.5, 1.9).length, 'inboard portion of the previous aperture is now solid steel');
    for (const z of [6.75, 6.96, 7.17]) assert.ok(probe(z, 2.35).length,
      'opening retains a solid header across its width within the rising flap');
  }
});

test('only the blue middle of each wing has the pronounced forward rake, with real continuous bends', () => {
  const { bridge, nav, d } = setup();
  const roofY = d.group.getWorldPosition(new THREE.Vector3()).y;
  for (const screen of bridge.wingBarriers) {
    const side = screen.userData.side === 'port' ? -1 : 1;
    const base = nav.group.localToWorld(new THREE.Vector3(screen.userData.planEndpoints[0][0], 0, 0));
    for (const z of [6.1, 6.45]) {
      const point = y => {
        const hit = hits(screen, [base.x + 2, base.y + y, side * z], [-1, 0, 0], 3)[0];
        assert.ok(hit, 'plating remains continuous at both section bends');
        return hit.point;
      };
      assert.ok(Math.abs(point(1.1).x - point(0.2).x) < 1e-5, 'low barrier stays upright');
      const lower = point(1.5), upper = point(2.6);
      const rake = Math.atan2(upper.x - lower.x, upper.y - lower.y) * 180 / Math.PI;
      assert.ok(Math.abs(rake - 20) < 1e-4, 'middle shoulder inclines forward in physical metres');
      const capLower = point(roofY - base.y + 0.1), capUpper = point(roofY - base.y + 0.8);
      assert.ok((capUpper.x - capLower.x) / 0.7 < 0.11, 'upper upstand has only the shallow roof-screen batter');
      for (const y of [H.wingBarrierHeight, roofY - base.y]) {
        assert.ok(Math.abs(point(y + 0.001).x - point(y - 0.001).x) < 0.001,
          'distinct planes meet without an offset or a gap');
      }
    }
  }
});

test('broad upper side-wings have upright outer edges and remain joined to the roof-screen top', () => {
  const { bridge, nav, d } = setup(), y = d.group.getWorldPosition(new THREE.Vector3()).y;
  const floor = d.group.getObjectByName(`${d.data.name} floor`);
  for (const screen of bridge.wingBarriers) {
    const side = screen.userData.side === 'port' ? -1 : 1;
    const base = nav.group.localToWorld(new THREE.Vector3(screen.userData.planEndpoints[0][0], 0, 0));
    for (const z of [5.9, 6.1, 6.3]) {
      const lower = hits(screen, [base.x + 2, y - 0.01, side * z], [-1, 0, 0], 3)[0];
      assert.ok(lower, 'continuous rising flap reaches the roof underside');
      assert.ok(hits(floor, [lower.point.x - 0.03, y + 0.1, side * z], [0, -1, 0], 0.3).length,
        'inner shoulder sits beneath the visor instead of leaving an open gap or twisting the plate');
    }
    const wingBounds = new THREE.Box3().setFromObject(screen);
    const roofBounds = new THREE.Box3().setFromObject(bridge.windbreak);
    assert.ok(Math.abs(wingBounds.max.y - roofBounds.max.y) < 0.01,
      'wing itself reaches the cap height, not just the roof underside');
    for (const height of [y - 0.05, y + 0.1, y + 0.5, y + 0.85]) {
      assert.ok(hits(screen, [base.x + 2, height, side * 7.2], [-1, 0, 0], 3).length,
        'broad upper stem stays outboard through its full height, not tapered back to the roof corner');
      assert.equal(hits(screen, [base.x + 2, height, side * 7.4], [-1, 0, 0], 3).length, 0,
        'outer edge rises upright above the curved shoulder');
    }
    for (const fraction of [0.1, 0.5, 0.9]) {
      const height = y + H.windbreakHeight * fraction;
      const wing = hits(screen, [base.x + 2, height, side * 6], [-1, 0, 0], 3)[0];
      assert.ok(wing, 'upper stem remains continuous through the full roof-screen height');
      const joint = hits(bridge.windbreak, [wing.point.x - 0.045, height, side * 6.7], [0, 0, -side], 0.8)[0];
      assert.ok(joint, 'full-height wing crosses the solid roof-side return, rather than floating beside it');
      assert.ok(hits(screen, [base.x + 2, height, joint.point.z], [-1, 0, 0], 3).length);
    }
  }
});

test('roof-side solid returns extend aft on both sides while preserving the port ladder notch', () => {
  const { bridge, d } = setup(), y = d.group.getWorldPosition(new THREE.Vector3()).y;
  for (const side of [-1, 1]) {
    assert.ok(hits(bridge.windbreak, [frameX(200), y + 0.7, side * 6.7], [0, 0, -side], 0.8).length,
      'solid side return extends farther aft than the former frame 200.8 tip');
    assert.ok(hits(bridge.windbreak, [frameX(199.5), y + 0.25, side * 6.7], [0, 0, -side], 0.8).length,
      'longer side return has a solid tapered aft end, not a disconnected extension');
  }
  const bounds = new THREE.Box3().setFromObject(bridge.windbreak);
  assert.ok(bounds.min.x > frameX(198.9), 'the roof barrier stops forward of the real ladder notch');
});

test('walls aft of the side-wings are closed steel throughout, not open stanchions', () => {
  const { bridge, d } = setup(), y = d.group.getWorldPosition(new THREE.Vector3()).y;
  const wall = bridge.roof.getObjectByName('Continuous solid sidewall immediately behind each bridge wing');
  for (const side of [-1, 1]) for (const frame of [192, 195, 197.5, 199.05]) {
    for (const rise of [0.18, 0.65, 0.88]) {
      assert.ok(hits(wall, [frameX(frame), y + rise, side * 6.8], [0, 0, -side], 2).length,
        'steel fills the spaces between the former railing bars');
      assert.equal(hits(bridge.roof, [frameX(frame), y + rise, side * 6.8], [0, 0, -side], 2)
        .some(hit => /guardrail|stanchion/i.test(hit.object.name)), false);
    }
  }
});

test('annotated bridge hatch and working-roof hatch penetrate their decks without shrinking their clear openings', () => {
  const { house, bridge, nav, d } = setup();
  for (const [hatch, level] of [[bridge.navHatch, nav], [bridge.roofHatch, d]]) {
    const cover = hatch.result.getObjectByName('Closed hinged hatch cover');
    const [a, , c] = hatch.hole, centre = level.group.localToWorld(new THREE.Vector3((a[0] + c[0]) / 2, 0, (a[1] + c[1]) / 2));
    assert.ok(hits(level.group, [centre.x, centre.y + 0.4, centre.z], [0, -1, 0], 0.7).length);
    cover.visible = false; house.root.updateMatrixWorld(true);
    for (const [tx, tz] of [[0, 0], [-0.46, 0.46], [0.46, -0.46]]) {
      const p = level.group.localToWorld(new THREE.Vector3((a[0] + c[0]) / 2 + (c[0] - a[0]) * tx, 0,
        (a[1] + c[1]) / 2 + (c[1] - a[1]) * tz));
      assert.equal(hits(level.group, [p.x, p.y + 0.3, p.z], [0, -1, 0], 0.65).length, 0,
        'removing cover exposes the real full-size hole, not a solid deck beneath a decorative coaming');
    }
  }
});

test('port roof ladder has supported feet, solid-wall brackets, a real slab notch and an unbarred top exit', () => {
  const { house, bridge, nav, d } = setup();
  const [x, y, z] = bridge.ladder.userData.from, topY = bridge.ladder.userData.to[1];
  for (const dx of [-0.27, 0.27]) {
    const p = nav.group.localToWorld(new THREE.Vector3(x + dx / house.root.scale.x, y + 0.1, z));
    assert.ok(hits(nav.group.getObjectByName(`${nav.data.name} floor`), p.toArray(), [0, -1, 0], 0.3).length,
      'both stiles land on the navigation wing, not beyond its aft edge');
  }
  const top = nav.group.localToWorld(new THREE.Vector3(x, topY, z));
  assert.equal(hits(d.group.getObjectByName(`${d.data.name} floor`), [top.x, top.y - 0.3, top.z], [0, 1, 0], 0.6).length, 0);
  assert.ok(hits(d.group.getObjectByName(`${d.data.name} floor`), [top.x, top.y + 0.1, -5.2], [0, -1, 0], 0.3).length);
  assert.equal(hits(house.root, [top.x, top.y + 0.6, top.z - 0.1], [0, 0, 1], 0.9).length, 0);
  for (const bracket of bridge.ladder.children.filter(node => node.name === 'Roof ladder wall bracket')) {
    const p = bracket.localToWorld(new THREE.Vector3(0, -bracket.geometry.parameters.height / 2, 0));
    const plating = hits(bridge.exterior, [p.x, p.y, p.z - 0.3], [0, 0, 1], 0.6)
      .filter(hit => hit.object.name === 'Bridge steel plating with actual apertures');
    assert.ok(plating.length, 'ladder brackets attach to steel, never inside a side-window opening');
  }
});

test('mast and long crane use distinct drawing stations and their bases and boom rest stand on the working roof', () => {
  const { bridge, d } = setup(), floor = d.group.getObjectByName(`${d.data.name} floor`);
  const mast = bridge.roof.getObjectByName('Tapered mast shaft with flared foot');
  const crane = bridge.roof.getObjectByName('Deck crane slewing pedestal');
  const mastP = mast.getWorldPosition(new THREE.Vector3()), craneP = crane.getWorldPosition(new THREE.Vector3());
  assert.ok(Math.abs(mastP.x - frameX(194)) < 1e-6);
  assert.ok(Math.abs(craneP.x - frameX(171.5)) < 1e-6);
  for (const p of [mastP, craneP]) {
    const y = d.group.getWorldPosition(new THREE.Vector3()).y;
    assert.ok(hits(floor, [p.x, y + 0.1, p.z], [0, -1, 0], 0.3).length);
  }
  const boom = bridge.roof.getObjectByName('Long stowed crane boom - profile-scaled');
  const size = new THREE.Box3().setFromObject(boom).getSize(new THREE.Vector3());
  assert.ok(size.x > 12 && size.x < 12.5, 'original long reach replaces the previous five-metre toy-sized boom');
  for (const rest of bridge.roof.getObjectsByProperty('name', 'Stowed boom A-frame support')) {
    const p = rest.localToWorld(new THREE.Vector3(0, -rest.geometry.parameters.height / 2, 0));
    assert.ok(hits(floor, [p.x, p.y + 0.1, p.z], [0, -1, 0], 0.3).length);
  }
  const platforms = bridge.roof.getObjectsByProperty('name', 'Radar maintenance platform');
  const casingProbe = new THREE.Vector3(frameX(194), d.group.getWorldPosition(new THREE.Vector3()).y - 1.3, 6);
  assert.ok(hits(bridge.support, casingProbe.toArray(), [0, 0, -1], 0.8).length,
    'the aft working roof is carried by the photographed casing, not left hovering over the C roof');
  for (const platform of platforms) {
    const p = platform.getWorldPosition(new THREE.Vector3()), ladderX = mastP.x - 1;
    assert.equal(hits(platform, [ladderX, p.y - 0.2, 0], [0, 1, 0], 0.4).length, 0,
      'access ladder must not climb through the radar platform steel');
    assert.equal(hits(bridge.roof, [ladderX - 0.1, p.y + 0.61, 0], [1, 0, 0], 0.55).length, 0,
      'each platform has a gap in its aft railing for the ladder step-off');
  }
  for (const pedestal of bridge.roof.getObjectsByProperty('name', 'Radar scanner pedestal - photo-scaled')) {
    const p = pedestal.getWorldPosition(new THREE.Vector3());
    assert.ok(platforms.some(platform => Math.abs(platform.getWorldPosition(new THREE.Vector3()).y
      - (p.y - pedestal.geometry.parameters.height / 2)) < 1e-6), 'scanner pedestal actually reaches its maintenance platform');
  }
});
