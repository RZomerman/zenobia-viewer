import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createTankTop } from '../src/tank-top-model.js';
import { createStudyAccommodation } from '../src/tank-top-accommodation.js';
import { ANCHOR_POCKET as A, BOW_FRONT as B, BOW_FORM, B_DECK_FRONT, COFFIN as C, frameX, upperDeckBL } from '../src/tank-top-data.js';
import { ACCOMMODATION_LEVELS } from '../src/accommodation.js';
import { hullHalfWidth } from '../src/tank-top-skin.js';

function ray(a, b, far = 2) {
  const cast = new THREE.Raycaster(new THREE.Vector3(...a), new THREE.Vector3(...b), 0, far);
  cast.params.Line.threshold = 0.005; return cast;
}
function visibleHits(cast, root) {
  return cast.intersectObject(root, true).filter(hit => {
    for (let node = hit.object; node; node = node.parent) if (!node.visible) return false;
    return true;
  });
}

test('front facade has seven real grille openings and seven open circular sleeves', () => {
  const model = createTankTop(), main = model.mainDeck; model.root.updateMatrixWorld(true);
  for (let i = 0; i < 7; i++) {
    const z = B.grilleCenterZ + (i - 3) * B.panelPitch;
    for (const y of [16.6, 18.5, B.grilleTopBL - 0.2]) {
      assert.equal(ray([frameX(224) + 0.6, y, z], [-1, 0, 0], 1.2).intersectObject(main.facade, true).length, 0);
    }
    assert.equal(ray([frameX(224) + 0.4, 16.6, z], [-1, 0, 0], 0.8).intersectObject(main.grilleBank, true).length, 0);
  }
  assert.ok(ray([frameX(224) + 0.4, 21.2, 0], [-1, 0, 0], 0.8).intersectObject(main.facade, true).length);
  const panels = main.grilleBank.children.filter(node => node.userData.ventilationPanel);
  assert.equal(panels.length, 7);
  const casing = main.facade.getObjectByName('Continuous fan-casing front - main and paired upper grille penetrations');
  const bounds = new THREE.Box3().setFromObject(casing), center = bounds.getCenter(new THREE.Vector3());
  assert.ok(bounds.max.z - bounds.min.z > 15 && bounds.max.z - bounds.min.z < 16.5,
    'casing width follows the roughly sixteen-metre span scaled from the drawings');
  assert.ok(center.z < -0.9 && center.z > -1.5, 'casing is offset to port, not centred on the ship');
  assert.ok(11.15 - bounds.max.z > 11.15 + bounds.min.z + 1.5,
    'starboard has the wider door/stair bay shown in the front elevation');
  assert.ok(ray([frameX(224) + 0.4, 16.6, 0], [-1, 0, 0], 0.8).intersectObject(casing).length,
    'ship centreline passes between round vents rather than through the middle vent');
  assert.ok(panels.every(panel => panel.children.some(node => node.name === 'Angled ventilation louvre' && node.rotation.z !== 0)));
  for (const support of main.catwalk.children.filter(node => node.name === 'Catwalk diagonal support')) {
    const foot = support.localToWorld(new THREE.Vector3(0, -support.geometry.parameters.height / 2, 0));
    for (const dz of [-0.04, 0, 0.04]) assert.ok(ray([foot.x + 0.3, foot.y, foot.z + dz], [-1, 0, 0], 0.7)
      .intersectObject(casing).length, 'walkway bracket seats on solid casing steel, not inside a grille aperture');
  }
  model.setDeckMode('upper'); assert.equal(model.upperDeck.front.visible, true);
  model.setDeckMode('all'); assert.equal(model.upperDeck.front.visible, false, 'detailed facade is not duplicated');
});

test('grille casing projects beyond the doors but outer side walls stop at the door plane', () => {
  const model = createTankTop(), main = model.mainDeck, frontX = frameX(B.grilleFrame);
  model.setDeckMode('all'); model.setFullHeight(true); model.root.updateMatrixWorld(true);
  const face = ray([frontX + 1, 21.2, 0], [-1, 0, 0], 3).intersectObject(main.facade, true)[0];
  assert.ok(face);
  const upperFace = ray([frontX + 1, 22.2, 3], [-1, 0, 0], 4).intersectObject(main.facade, true)[0];
  assert.ok(upperFace && Math.abs(upperFace.point.x - face.point.x) < 1e-5,
    'fan casing continues in the same plane above the cantilevered walkway');
  assert.equal(main.facade.children.filter(node => node.userData.upperFrontVentilationPanel).length, 2);
  const casing = main.facade.getObjectByName('Continuous fan-casing front - main and paired upper grille penetrations');
  for (const z of [-0.85, 0.85]) assert.equal(ray([frontX + 0.4, 22.1, z], [-1, 0, 0], 2.5).intersectObject(casing).length, 0);
  for (const y of [21.45, 21.5, 21.55, 22.2, 22.75]) {
    const hit = ray([frontX + 0.5, y, 3], [-1, 0, 0], 0.8).intersectObject(casing)[0];
    assert.ok(hit && Math.abs(hit.point.x - face.point.x) < 1e-5, 'no gap or setback above the main vents');
  }
  const a = model.accommodation.levels.find(level => level.data.id === 'a');
  const aEdge = a.group.localToWorld(new THREE.Vector3(a.data.fore, 0, 3));
  assert.ok(Math.abs(new THREE.Box3().setFromObject(casing).max.y - aEdge.y) < 1e-5,
    'casing reaches the next accommodation deck');
  assert.equal(ray([frontX - 0.5, B.walkwayBL + 0.3, 3], [0, -1, 0], 0.7).intersectObject(main.catwalk, true).length, 0,
    'there is no rear terrace or casing roof at walkway height');
  assert.ok(ray([frontX + 0.1, B.walkwayBL + 0.3, 3], [0, -1, 0], 0.7).intersectObject(main.catwalk, true).length,
    'cantilevered walkway joins the casing without a slot');
  for (const [side, door] of [[-1, main.exteriorDoor], [1, main.starboardDoor]]) {
    const bay = ray([frontX + 1, 20, side * 10.3], [-1, 0, 0], 4).intersectObject(door, true)[0];
    assert.ok(bay && bay.point.x < face.point.x - 1, 'side doors are in genuinely recessed transverse faces');
    let shell;
    model.upperDeck.root.traverse(node => {
      if (node.name === 'Forward upper cargo side shell - no inferred windows' && Math.sign(node.position.z) === side) shell = node;
    });
    const shellBounds = new THREE.Box3().setFromObject(shell);
    assert.ok(Math.abs(shellBounds.max.x - (frontX - (side < 0 ? B.sideSetback : B.starboardSetback))) < 1e-5,
      'tall outer side shell terminates at the recessed door plane');
    assert.ok(visibleHits(ray([shellBounds.max.x - 0.3, 20, side * 12], [0, 0, -side], 1.4), model.root).length,
      'outer skin behind the doors is retained');
    for (const x of [shellBounds.max.x + 0.25, frontX - 0.3, frontX + 0.3]) {
      for (const y of [20, 22.2]) {
        const skinHits = visibleHits(ray([x, y, side * 12], [0, 0, -side], 1.2), model.root)
          .filter(hit => !main.catwalk.getObjectById(hit.object.id));
        assert.equal(skinHits.length, 0,
          'no tall outer skin, stiffener or cap encloses the foredeck side of either door');
      }
    }
    const x = (bay.point.x + face.point.x) / 2;
    const edge = B.grilleCenterZ + side * B.grilleHalfWidth;
    assert.ok(ray([x, 20, edge - side * 0.4], [0, 0, side], 0.8).intersectObject(main.frontage, true).length,
      'longitudinal casing return closes the side of the projecting fan bank');
    assert.ok(ray([x, 22.2, edge - side * 0.4], [0, 0, side], 0.8).intersectObject(main.frontage, true).length,
      'casing side returns also continue up to the next deck');
    assert.equal(ray([frontX - 0.3, 17, side * 10.3], [1, 0, 0], 0.8).intersectObject(main.frontage, true).length, 0,
      'no new transverse plate seals the open front of the side well');
  }
  main.setCoffinDoorsOpen(true); model.root.updateMatrixWorld(true);
  assert.equal(ray([frameX(C.exitFrame) - 0.2, 17, C.exitZ], [1, 0, 0], 0.85)
    .intersectObject(main.root, true).length, 0, 'provisional exit still opens into the exterior side well');
  const approachX = frameX(C.exitFrame) + 0.3;
  assert.equal(ray([approachX, 17, C.exitZ], [0, 0, 1], 0.75).intersectObject(main.root, true).length, 0,
    'exit landing permits the inboard turn beside the photo-supported exterior stair');
  assert.equal(ray([approachX, 17, -9.55], [1, 0, 0], 1.7).intersectObject(main.root, true).length, 0,
    'turning past the lower stair reaches the open foredeck');
  model.setDeckMode('main'); model.setBowLevel('all'); model.root.updateMatrixWorld(true);
  for (const side of [-1, 1]) {
    assert.ok(ray([frontX - 0.8, 16.3, side * 10.3], [0, -1, 0], 0.6).intersectObject(main.weatherDeck, true).length,
      'recessed doorway has an exterior floor even when the full upper deck is hidden');
  }
  model.setDeckMode('upper');
  assert.ok(model.upperDeck.front.getObjectByName(main.frontage.name));
  model.setDeckMode('all'); assert.equal(model.upperDeck.front.visible, false);
});

test('bow hatch inspection removes lids but retains hollow coamings and real deck openings', () => {
  const model = createTankTop(), upper = model.upperDeck, main = model.mainDeck;
  model.setDeckMode('upper'); model.root.updateMatrixWorld(true);
  for (const z of [-5.2, 5.2]) {
    const cast = ray([frameX(226), 18, z], [0, -1, 0], 3);
    assert.equal(cast.intersectObject(upper.floor).length, 0);
    assert.ok(visibleHits(cast, upper.root).length);
  }
  upper.setBowHatchesInspection(true);
  for (const z of [-5.2, 5.2]) assert.equal(visibleHits(ray([frameX(226), 18, z], [0, -1, 0], 3), upper.root).length, 0);
  model.setDeckMode('main'); model.root.updateMatrixWorld(true);
  const storeCast = ray([frameX(225.5), 12.5, 0], [0, -1, 0], 4);
  assert.equal(storeCast.intersectObject(main.storeFloor).length, 0);
  assert.equal(visibleHits(storeCast, main.storeHatch).length > 0, true);
  main.setStoreHatchInspection(true);
  const hits = visibleHits(storeCast, main.root);
  assert.ok(hits.length && Math.abs(hits[0].point.y - 8.9) < 1e-5, 'open store hatch reaches main bow floor, not a solid coaming');
  upper.setBowHatchesInspection(false); main.setStoreHatchInspection(false);
  assert.equal(visibleHits(storeCast, main.storeHatch).length > 0, true);
});

test('interpreted chain pipes align with upper deck openings and contain visible chain storage below', () => {
  const model = createTankTop(), main = model.mainDeck; model.root.updateMatrixWorld(true);
  for (const side of [-1, 1]) {
    const cast = ray([frameX(231), 16.2, side * 1.8], [0, -1, 0], 3);
    assert.equal(cast.intersectObject(model.upperDeck.floor).length, 0);
    const pipe = main.chainTrunks.children.find(node => node.isMesh && Math.sign(node.position.z) === side);
    assert.equal(cast.intersectObject(pipe).length, 0, 'pipe is not capped');
    assert.ok(ray([frameX(231) + 0.5, 15, side * 1.8], [-1, 0, 0], 1).intersectObject(pipe).length);
  }
  const bins = main.chainTrunks.children.filter(node => node.userData.chainBinInterpreted);
  assert.equal(bins.length, 2);
  assert.ok(bins.every(bin => bin.children.some(node => node.name === 'Illustrative stored chain coil')));
  const fairleads = model.upperDeck.mooring.children.filter(node => node.userData.sourceCallout === 'CLOSED FAIRLEAD 400 x 250 R180');
  for (const fitting of fairleads) {
    const casting = fitting.children[0], p = casting.position;
    assert.equal(ray([p.x, p.y + 0.215, p.z + 0.3], [0, 0, -1], 0.6).intersectObject(model.upperDeck.root, true).length, 0,
      'closed fairlead rope eye is open and is not backed by a solid bulwark');
  }
});

test('wing access ladders meet real closed-hatch apertures without covering the pilot-side room entrance', () => {
  const model = createTankTop(), main = model.mainDeck; model.root.updateMatrixWorld(true);
  const ladders = main.wingServices.root.children.filter(node => node.userData.wingLadder);
  assert.equal(ladders.length, 2);
  for (const side of [-1, 1]) {
    const cast = ray([frameX(113), upperDeckBL(113) + 0.2, side * 10.55], [0, -1, 0], 0.5);
    assert.equal(cast.intersectObject(model.upperDeck.floor).length, 0);
    model.setDeckMode('upper');
    assert.ok(visibleHits(cast, model.upperDeck.root).length, 'access hatch remains closed by default');
  }
  assert.equal(ray([frameX(106.2), 10.4, -10.2], [0, 0, 1], 1.2).intersectObject(main.root, true).length, 0);
  main.wingServices.root.visible = false; main.setFullHeight(true);
  assert.equal(main.wingServices.root.visible, false, 'visibility choice survives full-height changes');
});

test('photographic anchor pockets are real shell recesses with closed backs', () => {
  const model = createTankTop(); model.root.updateMatrixWorld(true);
  const shells = model.skin.root.children.filter(node => /shell - actual open/.test(node.name));
  for (const side of [-1, 1]) {
    const width = hullHalfWidth(A.frame, A.bl);
    const cast = ray([frameX(A.frame), A.bl, side * (width + 0.5)], [0, 0, -side], 2);
    assert.equal(cast.intersectObjects(shells).length, 0, 'anchor is not painted onto uninterrupted outer plating');
    const hits = cast.intersectObject(model.skin.pockets, true);
    assert.ok(hits.length && hits[0].distance > 1 && hits[0].distance < 1.3, 'closed pocket back is recessed behind the shell');
  }
});

test('starboard-only stairs turn inboard, forward and inboard with stepped landings and clear headroom', () => {
  const model = createTankTop(), main = model.mainDeck;
  model.setDeckMode('all'); model.accommodation.setLevel('all'); model.setFullHeight(true); model.root.updateMatrixWorld(true);
  const treads = [];
  main.catwalk.traverse(node => { if (/stair tread/.test(node.name)) treads.push(node); });
  assert.ok(treads.length > 0);
  for (const tread of treads) {
    for (const z of [-0.28, 0, 0.28]) {
      const p = tread.localToWorld(new THREE.Vector3(0, 0.13, z));
      assert.equal(visibleHits(ray(p.toArray(), [0, 1, 0], 1.85), model.root).length, 0,
        'usable stair width has headroom through the complete casing and accommodation model');
    }
  }
  const flights = main.catwalk.children.filter(node => node.userData.bowExteriorStair);
  const port = flights.filter(node => node.userData.side === 'port');
  const starboard = flights.filter(node => node.userData.side === 'starboard');
  assert.equal(port.length, 0); assert.equal(starboard.length, 3);
  assert.equal(main.catwalk.getObjectByName('Port box beneath intermediate stair landing'), undefined);
  for (const flight of flights) {
    const [a, b] = [flight.userData.from, flight.userData.to];
    assert.ok(Math.atan2(b[1] - a[1], Math.hypot(b[0] - a[0], b[2] - a[2])) * 180 / Math.PI > 60,
      'each reconstructed lower flight has the steep pitch of the photograph');
    for (const point of [flight.userData.from, flight.userData.to]) {
      assert.ok(visibleHits(ray([point[0], point[1] + 0.03, point[2]], [0, -1, 0], 0.3), model.root).length,
        'both ends of each exterior flight meet a supporting deck, landing or tread');
    }
  }
  const frontX = frameX(B.grilleFrame);
  {
    const label = 'Starboard', edge = B.grilleCenterZ + B.grilleHalfWidth;
    const route = ['lower exterior bow', 'upper exterior bow', 'catwalk to A-deck exterior'].map(part =>
      main.catwalk.getObjectByName(`${label} ${part} stair flight`).children.filter(node => /stair tread/.test(node.name)));
    const directions = route.map(treads => treads.at(-1).position.clone().sub(treads[0].position));
    assert.ok(Math.abs(directions[0].x) < 1e-8 && directions[0].z < 0,
      'first flight climbs across the recessed door wall toward the corner');
    assert.ok(directions[1].x > 0 && Math.abs(directions[1].z) < 1e-8,
      'second flight faces the bow along the side of the vent casing');
    assert.ok(Math.abs(directions[2].x) < 1e-8 && directions[2].z < 0,
      'third flight turns toward the centreline to the projecting upper landing');
    const enclosure = main.catwalk.getObjectByName(`${label} box beneath intermediate stair landing`);
    const bounds = new THREE.Box3().setFromObject(enclosure), center = bounds.getCenter(new THREE.Vector3());
    assert.ok(ray([center.x, B.stairLandingBL + 0.1, center.z], [0, -1, 0], 0.2).intersectObject(enclosure, true).length,
      'the photographed enclosure supports the intermediate landing');
    const outerWall = enclosure.getObjectByName('Stair enclosure side with real rounded-corner exit opening');
    const wallBounds = new THREE.Box3().setFromObject(outerWall);
    assert.ok(ray([center.x, 17, wallBounds.max.z + 0.2], [0, 0, -1], 0.5).intersectObject(enclosure, true).length,
      'the box has a real plated face below the landing rather than an unsupported roof');
    assert.ok(bounds.max.z - bounds.min.z > 1.5, 'halfway turn has a standing zone between the two flights');
    for (const dx of [-0.25, 0, 0.25]) assert.equal(visibleHits(ray(
      [frontX - B.starboardSetback + 0.38 + dx, B.stairLandingBL + 0.85, 8.8], [0, 0, -1], 8.8 - edge - 0.45), model.root).length, 0,
    'halfway standing zone clears the first flight and passes behind the forward-flight rail posts');
    assert.ok(bounds.max.z - wallBounds.max.z > 0.5,
      'red-marked top step projects beyond the green-marked wall instead of roofing a full-width box');
    assert.ok(Math.abs(wallBounds.max.x - frontX) < 1e-5,
      'green-marked lower casing wall extends forward to the vent-bank face');
    assert.ok(enclosure.getObjectByName('Lower stair casing cover extending forward to vent face'));
    assert.equal(enclosure.children.filter(node => node.userData.triangularLandingBracket).length, 2);
    assert.equal(ray([bounds.max.x + 0.15, 16.8, (bounds.max.z + wallBounds.max.z) / 2], [-1, 0, 0], 0.3)
      .intersectObject(enclosure, true).length, 0, 'space below the supported overhang stays open');
    const pad = main.catwalk.getObjectByName('A-deck access landing above starboard catwalk stair');
    const next = model.accommodation.forwardHouse.stairs.find(node => node.userData.from[2] > 0);
    assert.ok(Math.abs(pad.getWorldPosition(new THREE.Vector3()).z -
      next.localToWorld(new THREE.Vector3(...next.userData.from)).z) < 1e-8,
    'projecting upper pad aligns athwartships with the next balcony stair');
    const landing = main.catwalk.getObjectByName(`${label} compact stair-head landing beside casing`);
    const mainWalkway = main.catwalk.getObjectByName('Grille maintenance walkway');
    assert.ok(Math.abs(new THREE.Box3().setFromObject(landing).max.x -
      new THREE.Box3().setFromObject(mainWalkway).max.x) < 1e-5,
    'side-view correction: stair head and main walkway have exactly the same forward edge');
    assert.equal(ray([frontX + 1.35, B.walkwayBL + 0.3, edge + 0.45], [0, -1, 0], 0.6)
      .intersectObject(landing).length, 0, 'there is no extra forward platform beside the stairs');
    for (const [a, direction, length] of [
      [[frontX - 0.175, B.walkwayBL + 0.85, edge + 0.45], [0, 0, 1], 0.75],
      [[frontX - 0.175, B.walkwayBL + 0.85, edge + 1.2], [1, 0, 0], 0.775],
    ]) assert.equal(visibleHits(ray(a, direction, length), model.root).length, 0,
      'turning zone passes outside both flights without crossing an end post or rail');
  }
  assert.equal(ray([frameX(C.exitFrame) + 0.2, 17, C.exitZ], [1, 0, 0], 0.35).intersectObject(main.catwalk, true).length, 0);
  model.setDeckMode('upper');
  assert.ok(model.upperDeck.front.getObjectByName(main.catwalk.name));
  model.setDeckMode('all'); assert.equal(model.upperDeck.front.visible, false);
});

test('coffin exit is a real side-facing opening under the starboard stairs, not a bow-facing door', () => {
  const model = createTankTop(), main = model.mainDeck, exit = main.coffinExit;
  model.setDeckMode('all'); model.setFullHeight(true); model.root.updateMatrixWorld(true);
  const origin = exit.getWorldPosition(new THREE.Vector3()), frontX = frameX(B.grilleFrame);
  const normal = new THREE.Vector3(1, 0, 0).transformDirection(exit.matrixWorld);
  assert.ok(normal.distanceTo(new THREE.Vector3(0, 0, 1)) < 1e-6, 'door faces starboard, parallel to the marked enclosure side');
  assert.ok(origin.x < frontX - 1.5 && origin.x > frontX - B.starboardSetback,
    'exit sits back under the landing between its triangular supports');
  assert.ok(ray([origin.x, 17, origin.z + 0.3], [0, 0, -1], 0.6).intersectObject(exit, true).length,
    'closed leaf occupies the side-wall opening');
  const bowWall = main.catwalk.getObjectByName('Starboard box beneath intermediate stair landing')
    .children.filter(node => node.name === 'Under-landing enclosure end').at(-1);
  assert.ok(ray([frontX + 0.3, 17, origin.z - 0.5], [-1, 0, 0], 0.6).intersectObject(bowWall).length,
    'the mistakenly pierced bow-facing wall is restored to continuous steel');
  main.setCoffinDoorsOpen(true); model.root.updateMatrixWorld(true);
  for (const dx of [-0.24, 0, 0.24]) for (const y of [16.25, 17, 17.6]) {
    assert.equal(ray([origin.x + dx, y, origin.z + 0.3], [0, 0, -1], 0.65)
      .intersectObject(main.catwalk, true).length, 0, 'opening is not backed by the old side wall, stair or bracket');
  }
  assert.equal(visibleHits(ray([origin.x, 16.15, origin.z + 0.3], [0, 1, 0], 1.85), model.root).length, 0,
    'standing area outside the exit has headroom beneath the overhang');
  assert.ok(visibleHits(ray([origin.x, 16.1, origin.z + 0.3], [0, -1, 0], 0.2), model.root).length,
    'exit meets the foredeck rather than an unsupported step');
  main.setCoffinDoorsOpen(false); model.root.updateMatrixWorld(true);
  assert.ok(ray([origin.x, 17, origin.z + 0.3], [0, 0, -1], 0.6).intersectObject(exit, true).length);
});

test('B and C study elevations shorten both upper spans without changing shared original levels or burying ceilings', () => {
  const house = createStudyAccommodation(), levels = Object.fromEntries(house.levels.map(level => [level.data.id, level]));
  house.root.updateMatrixWorld(true);
  const floorY = level => level.group.getWorldPosition(new THREE.Vector3()).y;
  assert.ok(Math.abs(floorY(levels.c) - floorY(levels.b) - 2.5) < 1e-6);
  assert.ok(Math.abs(floorY(levels.nav) - floorY(levels.b) - 4.7) < 1e-6);
  assert.deepEqual(ACCOMMODATION_LEVELS.map(data => data.y), [0, 2.8, 5.6, 8.4, 11.2],
    'the independent study must not mutate frozen original-viewer elevations');
  house.setFullHeight(true); house.root.updateMatrixWorld(true);
  for (const [level, above] of [[levels.b, levels.c], [levels.c, levels.nav]]) {
    const ceiling = floorY(above) - 0.16;
    for (const wall of level.walls.children) assert.ok(new THREE.Box3().setFromObject(wall).max.y <= ceiling + 1e-5,
      'partitions and lintels terminate at or below the underside of the lowered upper slab');
    assert.ok(level.rooms.children.every(room => !room.userData.door || room.userData.door.height >= 2),
      'lowering the model does not crush doors into implausibly short apertures');
  }
});

test('B front follows its physical rake with small framed openings and a vertical central doorway', () => {
  const house = createStudyAccommodation(), b = house.levels.find(level => level.data.id === 'b');
  house.setLevel('all'); house.setFullHeight(true); house.root.updateMatrixWorld(true);
  const x = house.forwardHouse.fronts.get('b'), base = b.group.localToWorld(new THREE.Vector3(x, 0, 0));
  const slope = Math.tan(THREE.MathUtils.degToRad(B_DECK_FRONT.rakeDegrees));
  for (const y of [0.4, 1.8, 3.8, 4.6]) {
    const surface = y < 2.34 ? b.exterior.getObjectByName('Forward house plated window facade')
      : b.exterior.getObjectByName('Tall forward upper-house screening shell');
    const hit = ray([base.x + 0.5, base.y + y, 1.8], [-1, 0, 0], 2).intersectObject(surface, true)[0];
    assert.ok(hit && Math.abs(hit.point.x - (base.x - slope * y + 0.05 * house.root.scale.x)) < 1e-5,
      'the lower window wall and tall blank screen share the same corrected world-space aft rake');
  }
  const panes = [], sidePanes = [];
  b.exterior.traverse(node => { if (node.userData.forwardWindow) panes.push(node); if (node.userData.bDeckSideWindow) sidePanes.push(node); });
  assert.equal(panes.length, 12); assert.ok(sidePanes.length > 10);
  assert.ok(panes.every(pane => new THREE.Box3().setFromObject(pane).getSize(new THREE.Vector3()).y < 0.75));
  for (const pane of sidePanes) {
    const p = pane.getWorldPosition(new THREE.Vector3()), side = Math.sign(p.z);
    const hits = ray([p.x, p.y, p.z + side * 0.3], [0, 0, -side], 0.8).intersectObject(b.group, true)
      .filter(hit => !hit.object.userData.bDeckSideWindow);
    assert.equal(hits.length, 0, 'small side panes are real openings, not backed by opaque room skins');
  }
  const niche = b.exterior.getObjectByName('Central vertical recessed B-deck doorway');
  const leaf = niche.getObjectByName('Closed vertical B-deck balcony door'), bounds = new THREE.Box3().setFromObject(leaf);
  assert.ok(bounds.max.x - bounds.min.x < 0.05, 'door leaf remains vertical while the facade leans aft');
  const p = b.group.localToWorld(new THREE.Vector3(niche.userData.doorPlaneX - 0.2, 1.2, 0));
  assert.equal(ray(p.toArray(), [-1, 0, 0], 1).intersectObject(b.walls, true).length, 0,
    'central exterior doorway opens into the B corridor, not an intact transverse partition');
});

test('B-front grab rail clears the door and the source-positioned port ladder has a supported open upper landing', () => {
  const model = createTankTop(), house = model.accommodation, b = house.levels.find(level => level.data.id === 'b');
  const nav = house.levels.find(level => level.data.id === 'nav');
  model.setDeckMode('all'); house.setLevel('all'); model.setFullHeight(true); model.root.updateMatrixWorld(true);
  const grab = b.exterior.getObjectByName('B-deck continuous wall grab rail interrupted at central door');
  const x = house.forwardHouse.fronts.get('b') - Math.tan(THREE.MathUtils.degToRad(14)) / house.root.scale.x * 0.97;
  for (const z of [-9.8, -4.8, 4.8, 9.8]) {
    const p = b.group.localToWorld(new THREE.Vector3(x + 0.4, 0.97, z));
    assert.ok(ray(p.toArray(), [-1, 0, 0], 0.6).intersectObject(grab, true).length);
  }
  const centre = b.group.localToWorld(new THREE.Vector3(x + 0.4, 0.97, 0));
  assert.equal(ray(centre.toArray(), [-1, 0, 0], 1).intersectObject(grab, true).length, 0);
  const ladder = b.exterior.getObjectByName('Port B-to-forward-upper-deck rung ladder');
  assert.equal(ladder.userData.side, 'port');
  const foot = b.group.localToWorld(new THREE.Vector3(...ladder.userData.from));
  assert.ok(visibleHits(ray([foot.x, foot.y + 0.1, foot.z], [0, -1, 0], 0.25), model.root).length);
  const top = b.group.localToWorld(new THREE.Vector3(...ladder.userData.to));
  assert.ok(Math.abs(top.y - nav.group.getWorldPosition(new THREE.Vector3()).y) < 1e-6);
  assert.ok(visibleHits(ray([top.x - 0.4, top.y + 0.1, top.z], [0, -1, 0], 0.3), model.root).length,
    'ladder top steps back onto the real upper terrace');
  assert.equal(visibleHits(ray([top.x + 0.2, top.y + 0.6, top.z], [-1, 0, 0], 0.9), model.root).length, 0,
    'upper railing has a genuine gap for the ladder rather than bars across the exit');
  for (const rung of ladder.children.filter(node => node.userData.ladderRung)) {
    const p = rung.getWorldPosition(new THREE.Vector3());
    assert.equal(visibleHits(ray([p.x + 0.36, p.y + 0.1, p.z], [0, 1, 0], 1.85), model.root).length, 0,
      'climbing space in front of the nearly vertical rungs is unobstructed');
  }
});

test('both sidewalls continue forward at bow height and return immediately inward into the narrower rounded bow', () => {
  const model = createTankTop(), sides = [], frontX = frameX(B.grilleFrame);
  model.setDeckMode('all'); model.setFullHeight(true); model.root.updateMatrixWorld(true);
  model.upperDeck.root.traverse(node => { if (node.userData.bowSideReturn) sides.push(node); });
  assert.equal(sides.length, 2);
  for (const wall of sides) {
    const side = wall.userData.side, bounds = new THREE.Box3().setFromObject(wall);
    const cornerX = frontX - (side < 0 ? B.sideSetback : B.starboardSetback);
    assert.ok(Math.max(Math.abs(bounds.min.z), Math.abs(bounds.max.z)) < 11.52, 'no invented outboard attachment increases the beam');
    const hit = ray([frontX - 0.2, 16.5, side * 12], [0, 0, -side], 3).intersectObject(wall, true)[0];
    assert.ok(hit && Math.abs(Math.abs(hit.point.z) - B.sideHalfWidth) < 0.06,
      'sidewall continues forward in the same straight plane, not as a sloping or bulging shoulder');
    const midZ = (B.sideHalfWidth + Math.abs(wall.userData.innerZ)) / 2;
    const face = ray([frontX + 0.3, 16.5, side * midZ], [-1, 0, 0], 0.6).intersectObject(wall, true)[0];
    assert.ok(face && Math.abs(face.point.x - frontX) < 0.06,
      'wall turns transversely inward at one sharp plan corner');
    assert.equal(ray([frontX + 0.2, 16.5, side * midZ], [1, 0, 0], 0.5).intersectObject(wall, true).length, 0,
      'outside strip is immediately open ahead of the inward return');
    assert.ok(ray([cornerX + 0.2, 16.5, side * 12], [0, 0, -side], 3).intersectObject(wall, true).length);
    assert.equal(ray([frontX - 0.3, 18, side * 12], [0, 0, -side], 3).intersectObject(wall, true).length, 0,
      'only the bow-height wall continues, not a tall fin');
    const ledge = model.upperDeck.root.getObjectByName('Outboard shell ledges beside forward door wells')
      .children.find(node => node.userData.side === side);
    assert.ok(ray([frontX - 0.05, 16.1, side * B.sideHalfWidth], [0, -1, 0], 0.3).intersectObject(ledge).length,
      'a real ledge supports the continuous wall where the hull turns inward beneath it');
  }
});

test('both photographic angles retain open rail runs and separate frames without closing the stairs', () => {
  const model = createTankTop(), main = model.mainDeck, house = model.accommodation;
  model.setDeckMode('all'); house.setLevel('all'); model.setFullHeight(true); model.root.updateMatrixWorld(true);
  const frontX = frameX(B.grilleFrame);
  for (const y of [B.walkwayBL + 0.2, B.walkwayBL + 0.6, B.walkwayBL + 1.05]) {
    assert.ok(ray([frontX + 1.5, y, 0.3], [-1, 0, 0], 0.6).intersectObject(main.catwalk, true).length,
      'maintenance railing has its lower, middle and top bars');
  }
  assert.equal(ray([frontX + 1.5, B.walkwayBL + 0.4, 0.3], [-1, 0, 0], 0.6).intersectObject(main.catwalk, true).length, 0,
    'catwalk guard is open rather than filled with balcony panels');
  const portEdge = B.grilleCenterZ - B.grilleHalfWidth, starboardEdge = B.grilleCenterZ + B.grilleHalfWidth;
  assert.ok(ray([frontX + 0.15, B.walkwayBL + 0.6, portEdge - 0.4], [0, 0, 1], 0.8).intersectObject(main.catwalk, true).length,
    'port end remains fully guarded without a nonexistent stair entrance');
  assert.ok(ray([frontX + 1.5, B.walkwayBL + 0.6, starboardEdge - 0.3], [-1, 0, 0], 0.6).intersectObject(main.catwalk, true).length,
    'straight front guard continues past the starboard stairs without a projecting dogleg');
  const a = house.levels.find(level => level.data.id === 'a');
  const guard = a.exterior.getObjectByName('Photographic A-deck bow balustrade with open framed sections');
  const acrossGuard = (z, y) => ray(a.group.localToWorld(new THREE.Vector3(
    a.data.fore - (z < portEdge ? B.sideSetback : z > starboardEdge ? B.starboardSetback : 0) / house.root.scale.x + 0.3, y, z)).toArray(), [-1, 0, 0], 0.6)
    .intersectObject(guard, true);
  for (const z of [-10.35, -9.3, -3.4, 9.45, 10.5]) {
    assert.ok(acrossGuard(z, 0.14).length, 'separate rectangular sections have real lower frames');
    assert.equal(acrossGuard(z, 0.35).length, 0, 'framed sections are not assumed to be opaque plates');
  }
  for (const z of [0.35, 3.4]) {
    assert.equal(acrossGuard(z, 0.35).length, 0, 'the alternate angle does not support fixed opaque infill across the front');
    assert.ok(acrossGuard(z, 0.75).length, 'thin horizontal members remain between the white stanchions');
  }
  assert.equal(acrossGuard(-10, 0.35).length, 0, 'outboard balcony bay remains open');
  assert.equal(acrossGuard(B.balconyStairZ, 0.6).length, 0, 'starboard catwalk stair has a full-width balcony rail opening');
  for (const z of [B.balconyStairZ + 0.5, B.balconyStairZ - 0.5]) assert.ok(acrossGuard(z, 0.95).length, 'both opening ends have posts');
  assert.ok(acrossGuard(-B.balconyStairZ, 0.75).length, 'port balcony rail remains closed across the absent lower stair');
  const bracePoint = a.group.localToWorld(new THREE.Vector3(a.data.fore - 0.32 + 0.32 * (0.45 - 0.03) / 0.92, 0.45, -2.1));
  assert.ok(ray(bracePoint.toArray(), [0, 0, 1], 0.4).intersectObject(guard, true).length,
    'raking stays brace selected balcony posts back to the deck');
});

test('balcony floors and guards above both doors step back to the door plane with guarded returns', () => {
  const model = createTankTop(), house = model.accommodation;
  model.setDeckMode('all'); house.setLevel('all'); model.setFullHeight(true); model.root.updateMatrixWorld(true);
  const a = house.levels.find(level => level.data.id === 'a');
  const floor = a.group.getObjectByName(`${a.data.name} floor`);
  const guard = a.exterior.getObjectByName('Photographic A-deck bow balustrade with open framed sections');
  const frontX = frameX(B.grilleFrame), sideX = frontX - B.sideSetback;
  for (const side of [-1, 1]) {
    const bayX = side < 0 ? sideX : frontX - B.starboardSetback;
    const rail = ray([frontX + 0.4, 23.55, side * 10.3], [-1, 0, 0], 3).intersectObject(guard, true)[0];
    assert.ok(rail && Math.abs(rail.point.x - bayX) < 0.04, 'railing sits above the recessed door, not forward at the fan face');
    assert.ok(ray([frontX - 0.75, 23.55, B.grilleCenterZ + side * (B.grilleHalfWidth + 0.4)], [0, 0, -side], 0.8).intersectObject(guard, true).length,
      'dogleg guard connects the recessed railing to the central balcony edge');
    assert.equal(ray([frontX - 0.5, 23, side * 10.3], [0, -1, 0], 0.5).intersectObject(floor).length, 0,
      'no unsupported deck shelf remains ahead of the recessed outer railing');
    assert.ok(ray([bayX - 0.2, 23, side * 10.3], [0, -1, 0], 0.5).intersectObject(floor).length,
      'balcony still supports the recessed guard');
  }
  assert.ok(ray([frontX - 0.2, 23, 0], [0, -1, 0], 0.5).intersectObject(floor).length,
    'central A-deck edge still meets the full-height fan casing');
});

test('paired balcony stairs remain outside the intact facade and meet clear supported B-deck landings', () => {
  const model = createTankTop(), house = model.accommodation;
  model.setDeckMode('all'); house.setLevel('all'); model.setFullHeight(true); model.root.updateMatrixWorld(true);
  const a = house.levels.find(level => level.data.id === 'a');
  const b = house.levels.find(level => level.data.id === 'b');
  for (const [level, count] of [[a, 11], [b, 12]]) {
    const panes = [];
    level.exterior.traverse(node => { if (node.userData.forwardWindow) panes.push(node); });
    assert.equal(panes.length, count);
  }
  assert.equal(house.forwardHouse.stairs.length, 2);
  for (const stair of house.forwardHouse.stairs) {
    for (const tread of stair.children.filter(node => node.name === 'Open-riser balcony stair tread')) {
      assert.ok(new THREE.Box3().setFromObject(tread).min.x > a.group.localToWorld(
        new THREE.Vector3(house.forwardHouse.fronts.get('a'), 0, 0)).x, 'flight stays forward of the lower front wall');
      for (const z of [-0.28, 0, 0.28]) {
        const p = tread.localToWorld(new THREE.Vector3(0, 0.13, z));
        assert.equal(visibleHits(ray(p.toArray(), [0, 1, 0], 1.85), model.root).length, 0,
          'balcony stair width is not blocked by a facade, roof, overhang or guard');
      }
    }
    const [x, y, z] = stair.userData.to;
    const landing = a.group.localToWorld(new THREE.Vector3(x - 0.2, y + 0.1, z));
    assert.ok(ray(landing.toArray(), [0, -1, 0], 0.4).intersectObject(b.group.getObjectByName(`${b.data.name} floor`)).length,
      'upper stair end leads onto the B-deck floor');
    const passage = a.group.localToWorld(new THREE.Vector3(x + 0.2, y + 0.8, z));
    assert.equal(visibleHits(ray(passage.toArray(), [-1, 0, 0], 0.6), model.root).length, 0,
      'upper landing is not crossed by a balcony rail');
    const wall = a.group.localToWorld(new THREE.Vector3(house.forwardHouse.fronts.get('a') + 0.1, 1.3, z));
    assert.ok(ray(wall.toArray(), [-1, 0, 0], 0.3).intersectObject(a.exterior, true).length,
      'there is no invented full-height slot through the front wall behind the exterior stair');
  }
  const screen = b.exterior.getObjectByName('Photograph-supported tall blank upper front');
  const point = b.group.localToWorld(new THREE.Vector3(house.forwardHouse.fronts.get('b') + 1, 4, 0));
  assert.ok(ray(point.toArray(), [-1, 0, 0], 2).intersectObject(screen).length,
    'the high-resolution photograph calls for a blank upper front, not another exposed window row');
  const nav = house.levels.find(level => level.data.id === 'nav');
  const terrace = nav.exterior.getObjectByName('Forward bridge-wing terrace above tall house front');
  for (const z of [0, 9]) {
    const p = nav.group.localToWorld(new THREE.Vector3((nav.data.fore + house.forwardHouse.fronts.get('b')) / 2, 0.5, z));
    assert.ok(ray(p.toArray(), [0, -1, 0], 1).intersectObject(terrace).length, 'bridge terrace closes the top of the photographic upper front');
  }
  model.setFullHeight(false); assert.equal(a.exterior.visible, false);
  model.setFullHeight(true); assert.equal(a.exterior.visible, true);
});

test('A-deck facade rakes aft in world metres and its side and roof closures meet the inclined front', () => {
  const house = createStudyAccommodation(), a = house.levels.find(level => level.data.id === 'a');
  house.root.visible = true; house.setFullHeight(true); house.root.updateMatrixWorld(true);
  const x = house.forwardHouse.fronts.get('a'), facade = a.exterior.getObjectByName('Forward house plated window facade');
  const hits = [0.3, 2.35].map(y => {
    const p = a.group.localToWorld(new THREE.Vector3(x + 1, y, 5.8));
    const hit = ray(p.toArray(), [-1, 0, 0], 2).intersectObject(facade, true)[0];
    assert.ok(hit, 'the inclined plating remains intact behind each stair');
    return hit.point;
  });
  const angle = THREE.MathUtils.radToDeg(Math.atan2(hits[0].x - hits[1].x, hits[1].y - hits[0].y));
  assert.ok(Math.abs(angle - 10) < 0.005, 'affine frame calibration must not distort the physical rake');
  const slope = Math.tan(THREE.MathUtils.degToRad(angle)) / house.root.scale.x;
  const frontWorldX = a.group.localToWorld(new THREE.Vector3(x, 0, 0)).x;
  for (const wall of a.walls.children.filter(node => node.userData.endpoints?.some(([px]) => px > x - 0.2))) {
    const positions = wall.geometry.attributes.position;
    for (let i = 0; i < positions.count; i++) {
      const p = wall.localToWorld(new THREE.Vector3().fromBufferAttribute(positions, i));
      assert.ok(p.x < frontWorldX - slope * house.root.scale.x * (p.y - 22.8),
        'vertical room partitions end behind the inclined facade instead of protruding through its windows');
    }
  }
  for (const side of [-1, 1]) for (const dx of [-0.15, 0.15]) {
    const p = a.group.localToWorld(new THREE.Vector3(x - slope * 2.3 + dx, 2.3, side * 12));
    assert.equal(ray(p.toArray(), [0, 0, -side], 2).intersectObject(a.exterior, true).length > 0, dx < 0,
      'side plating closes behind the raked corner but does not stick forward of it');
  }
  const roof = a.exterior.getObjectByName('House roof plate - exterior stairs remain forward of facade');
  for (const dx of [-0.15, 0.15]) {
    const p = a.group.localToWorld(new THREE.Vector3(x - slope * 2.5 + dx, 2.7, 0));
    assert.equal(ray(p.toArray(), [0, -1, 0], 0.3).intersectObject(roof).length > 0, dx < 0,
      'the roof ends at the raked wall head rather than the old vertical facade');
  }
});

test('A-deck doors stay vertical in real niches and have unblocked restaurant approaches inboard of the stairs', () => {
  const house = createStudyAccommodation(), a = house.levels.find(level => level.data.id === 'a');
  house.root.visible = true; house.setFullHeight(true); house.root.updateMatrixWorld(true);
  const niches = [];
  a.exterior.traverse(node => { if (node.userData.aDeckDoorNiche) niches.push(node); });
  assert.equal(niches.length, 2);
  const restaurant = a.rooms.getObjectByName('Forward restaurant');
  assert.equal(restaurant.userData.exteriorDoors.length, 2);
  for (const niche of niches) {
    const door = niche.children.find(node => node.userData.verticalRecessedDoor);
    const z = door.position.z, x = door.position.x;
    const stair = house.forwardHouse.stairs.find(node => Math.sign(node.userData.from[2]) === Math.sign(z));
    assert.ok(Math.abs(z) + niche.userData.width / 2 + 0.2 < Math.abs(stair.userData.from[2]) - 0.45,
      'the complete doorway is inboard of the stair, not concealed beneath it');
    const bounds = new THREE.Box3().setFromObject(door);
    assert.ok(bounds.max.x - bounds.min.x < 0.05, 'door leaf has no facade rake');
    assert.ok((niche.userData.facadeBaseX - x) * house.root.scale.x > 0.5, 'door is recessed, not painted onto the sloping wall');
    for (const y of [0.4, 1.3, 1.9]) for (const dz of [-0.25, 0, 0.25]) {
      const p = a.group.localToWorld(new THREE.Vector3(x + 1.5, y, z + dz));
      const hits = ray(p.toArray(), [-1, 0, 0], 3).intersectObject(a.group, true);
      assert.ok(hits.length && hits.every(hit => hit.object === door),
        'only the closed door crosses the usable doorway: no duplicate partition, furniture or facade');
      assert.ok(Math.abs(hits[0].point.x - bounds.max.x) < 1e-5, 'upper and lower door surfaces remain in one vertical plane');
    }
    const cheek = niche.children.find(node => node.name === 'Tapered niche cheek beside vertical door');
    assert.ok(new THREE.Box3().setFromObject(cheek).max.x > bounds.max.x + 0.5,
      'the recess has physical side walls extending to the facade');
  }
});

test('A-deck has individually framed front and side openings with two supported outboard deck casings', () => {
  const house = createStudyAccommodation(), a = house.levels.find(level => level.data.id === 'a');
  house.root.visible = true; house.setFullHeight(true); house.root.updateMatrixWorld(true);
  const front = [], sides = [], frames = [], casings = [];
  a.exterior.traverse(node => {
    if (node.userData.forwardWindow) front.push(node);
    if (node.userData.aDeckSideWindow) sides.push(node);
    if (node.userData.windowFrame) frames.push(node);
    if (node.userData.aDeckForedeckCasing) casings.push(node);
  });
  assert.equal(front.length, 11);
  assert.equal(frames.length, front.length + sides.length);
  for (const side of ['port', 'starboard']) {
    const windows = sides.filter(node => node.userData.side === side && node.userData.publicRoom);
    assert.equal(windows.length, 5);
    for (const window of windows) {
      const bounds = new THREE.Box3().setFromObject(window), size = bounds.getSize(new THREE.Vector3());
      assert.ok(size.x > 1 && size.x < 1.25 && size.y > 1 && size.y < 1.2,
        'public-room glazing is roughly square, not a long continuous glass band');
      const p = bounds.getCenter(new THREE.Vector3()), sign = side === 'port' ? -1 : 1;
      p.z += sign * 0.4;
      const cast = ray(p.toArray(), [0, 0, -sign], 0.8);
      assert.ok(cast.intersectObject(a.exterior, true).every(hit => hit.object === window),
        'individual panes occupy genuine openings in the exterior plating');
      assert.equal(cast.intersectObject(a.walls, true).length, 0, 'interior room skins do not blank the side windows');
    }
    const small = sides.filter(node => node.userData.side === side && !node.userData.publicRoom);
    assert.ok(small.length > 10 && small.every(node => node.geometry.parameters.width < 0.5),
      'the cabin windows retain the smaller paired-window scale seen in the elevation');
  }
  assert.equal(casings.length, 2);
  const floor = a.group.getObjectByName(`${a.data.name} floor`);
  for (const casing of casings) {
    const bounds = new THREE.Box3().setFromObject(casing);
    assert.ok(Math.abs(bounds.min.y - 22.8) < 1e-6 && bounds.max.y < 24.7);
    for (const x of [bounds.min.x + 0.03, bounds.max.x - 0.03]) for (const z of [bounds.min.z + 0.03, bounds.max.z - 0.03]) {
      assert.ok(ray([x, 22.9, z], [0, -1, 0], 0.3).intersectObject(floor).length,
        'the complete casing footprint stays on the outboard A-deck rather than floating over its edge');
    }
  }
});

test('forecastle bulwark apertures pass through plating instead of being dark surface markings', () => {
  const model = createTankTop(); model.root.updateMatrixWorld(true);
  const walls = [];
  model.upperDeck.root.traverse(node => { if (node.userData.photographSupportedBulwark && node.userData.apertureCount) walls.push(node); });
  assert.ok(walls.length);
  for (const wall of walls) {
    for (const aperture of wall.userData.apertures) {
      const direction = new THREE.Vector3(...aperture.normal).negate();
      for (const [dy, open] of [[0, true], [-0.36, false]]) {
        const p = new THREE.Vector3(...aperture.center).addScaledVector(direction, -0.3); p.y += dy;
        const hits = ray(p.toArray(), direction.toArray(), 0.6).intersectObject(wall);
        assert.equal(hits.length === 0, open);
      }
    }
  }
});

test('rounded bow deck, shell and pierced bulwark follow the same full plan outline without rounding the aft shoulders', () => {
  const model = createTankTop(), upper = model.upperDeck;
  const guardrails = upper.root.getObjectByName('Upper deck edge rails and forecastle bulwarks');
  model.setDeckMode('all'); model.setFullHeight(true); model.skin.setOpacity(100); model.root.updateMatrixWorld(true);
  assert.ok(hullHalfWidth(240, 16) > 4 && hullHalfWidth(242, 16) > 3, 'native bow plan remains rounded ahead of the machinery');
  assert.ok((frameX(244) - frameX(243.9)) / hullHalfWidth(243.9, 16) < 0.15,
    'near-stem plan tangent turns across the vessel instead of ending in a pointed V');
  for (const side of [-1, 1]) {
    assert.ok(ray([frameX(242), 16.2, side * 3], [0, -1, 0], 0.4).intersectObject(upper.floor).length,
      'rounded deck fills the formerly pointed bow');
    const f = 242, z = side * hullHalfWidth(f, 16);
    const shell = ray([frameX(f), 15.9, z + side], [0, 0, -side], 3).intersectObject(model.skin.root, true)[0];
    assert.ok(shell && Math.abs(shell.point.z - z) < 0.3, 'upper shell follows the fuller deck');
    assert.ok(ray([frameX(f), 16.35, z + side], [0, 0, -side], 3).intersectObject(guardrails, true).length,
      'solid lower bulwark band follows the same bow curve');
    const shoulder = guardrails.children.find(node => node.userData.bowSideReturn && node.userData.side === side);
    assert.ok(Math.abs(shoulder.userData.outerZ) - Math.abs(shoulder.userData.innerZ) > 1,
      'rounded bow joins substantially inboard of the straight sidewall, as drawn');
  }
  for (const y of [16.1, 16.35, 17.1]) for (const z of [-0.01, 0, 0.01]) {
    const stem = ray([frameX(244) + 1, y, z], [-1, 0, 0], 2).intersectObject(guardrails, true)[0];
    const expectedX = frameX(244) + BOW_FORM.rimFlare * (y - 16) / BOW_FORM.stemHeight + 0.045;
    assert.ok(stem && Math.abs(stem.point.x - expectedX) < 0.003,
      'both halves close seamlessly at the outward-raked stem, not at the old vertical rim');
  }
});

test('the bow blooms outward to a raised rim with small grouped holes and a mostly solid rounded front', () => {
  const model = createTankTop(), upper = model.upperDeck;
  model.root.updateMatrixWorld(true);
  const walls = [];
  upper.root.traverse(node => { if (node.userData.flaredBowBulwark) walls.push(node); });
  assert.equal(walls.length, 2);
  for (const wall of walls) {
    const side = wall.userData.side;
    const hits = [16.15, 17].map(y => ray([frameX(232), y, side * 12], [0, 0, -side], 12).intersectObject(wall)[0]);
    assert.ok(hits.every(Boolean));
    assert.ok(side * (hits[1].point.z - hits[0].point.z) > 0.25,
      'the upper bulwark leans outboard instead of remaining vertical');
    for (let frame = 238; frame <= 241.5; frame += 0.25) {
      assert.ok(ray([frameX(frame), 16.66, side * 12], [0, 0, -side], 12).intersectObject(wall).length,
        'the rounded forepart is closed plating, not a row of regularly spaced windows');
    }
    const bounds = new THREE.Box3().setFromObject(wall);
    assert.ok(bounds.max.y > 17.4 && bounds.max.y < 17.5, 'the top rises toward the stem rather than staying level');
    assert.ok(wall.userData.apertures.every(hole => hole.width < 0.5 && hole.height < 0.3),
      'the remaining rectangular and oval penetrations are small fairlead-sized openings');
  }
  const ribs = [];
  upper.root.traverse(node => { if (node.userData.bowBulwarkStiffener) ribs.push(node); });
  assert.ok(ribs.length > 10);
  for (const rib of ribs) {
    const [x, y, z] = rib.userData.deckFoot;
    assert.ok(ray([x, y + 0.1, z], [0, -1, 0], 0.3).intersectObject(upper.floor).length,
      'triangular inner stiffeners seat on the real deck, not outside the flared rim');
  }
  const fairleads = upper.mooring.children.filter(node => node.userData.seatedOnFlaredRim);
  assert.equal(fairleads.length, 2);
  for (const fairlead of fairleads) {
    const casting = fairlead.children[0];
    assert.ok(casting.position.y > 17.25, 'the closed fairleads rise with the rim rather than being buried in the taller wall');
  }
});

test('bow windlasses have opposed longitudinal drum banks with on-deck foundations and aligned hawse openings', () => {
  const model = createTankTop(), upper = model.upperDeck; model.root.updateMatrixWorld(true);
  const winches = upper.mooring.children.filter(node => node.userData.bowWindlass);
  assert.equal(winches.length, 2);
  for (const winch of winches) {
    const side = Math.sign(winch.position.z), shaft = winch.getObjectByName('Winch shaft');
    const axis = new THREE.Vector3(0, 1, 0).transformDirection(shaft.matrixWorld);
    assert.ok(Math.abs(axis.x) > 0.999 && Math.abs(axis.z) < 0.001, 'shaft runs fore-and-aft, not across the ship');
    const drums = winch.children.filter(node => node.name === 'Mooring drum / chain wheel - schematic');
    for (const drum of drums) {
      const p = drum.getWorldPosition(new THREE.Vector3());
      assert.ok((p.x - winch.position.x) * -side > 1, 'port drums extend forward and starboard drums aft of the drive heads');
    }
    const foundation = winch.getObjectByName('Winch foundation');
    for (const sole of foundation.children) {
      const bounds = new THREE.Box3().setFromObject(sole);
      for (const x of [bounds.min.x, bounds.max.x]) for (const z of [bounds.min.z, bounds.max.z]) {
        assert.ok(ray([x, 16.1, z], [0, -1, 0], 0.2).intersectObject(upper.floor).length, 'foundation corners rest on real deck');
      }
    }
  }
  for (const mouth of upper.mooring.children.filter(node => node.name === 'Deck hawse mouth')) {
    assert.ok(Math.abs(mouth.position.z) > 6, 'longitudinal gypsies lead outboard, not along the shaft towards the stem');
    assert.equal(ray([mouth.position.x, 16.2, mouth.position.z], [0, -1, 0], 0.5).intersectObject(upper.floor).length, 0,
      'relocated hawse mouth has a real opening rather than solid deck underneath');
  }
});

test('vent-side upper stair replaces the invented central ladder and reaches a bracket-supported balcony landing', () => {
  const model = createTankTop(), catwalk = model.mainDeck.catwalk; model.root.updateMatrixWorld(true);
  assert.equal(catwalk.children.some(node => node.userData.shortGrilleLadder), false);
  const flight = catwalk.children.find(node => node.userData.ventSideUpperStair);
  assert.ok(flight);
  const [a, b] = [flight.userData.from, flight.userData.to], frontX = frameX(B.grilleFrame);
  assert.ok(a[2] > B.grilleCenterZ + B.grilleHalfWidth && b[2] < B.grilleCenterZ + B.grilleHalfWidth,
    'stair crosses inboard from the starboard catwalk head, not between the two upper vents');
  assert.ok(Math.atan2(b[1] - a[1], a[2] - b[2]) * 180 / Math.PI > 67, 'upper flight has the steep photographic pitch');
  assert.ok(a[0] + flight.userData.clearWidthEstimated / 2 <= frontX + 1.2);
  const braces = catwalk.children.filter(node => node.userData.upperStairLandingBracket);
  assert.equal(braces.length, 2);
  for (const brace of braces) {
    const bounds = new THREE.Box3().setFromObject(brace);
    assert.ok(bounds.min.y > B.grilleTopBL, 'landing support attaches above the main grille apertures');
    assert.ok(Math.abs(bounds.max.y - 22.72) < 1e-4);
  }
  assert.equal(ray([frontX + 0.9, B.walkwayBL + 0.4, -0.7], [0, 0, 1], 1.4).intersectObject(catwalk, true).length, 0,
    'no speculative ladder is left in the centre of the walkway');
});

test('continuous bow returns stay above deck and cast shadows without separate boxes or triangular hull extensions', () => {
  const model = createTankTop(); model.root.updateMatrixWorld(true);
  assert.equal(model.upperDeck.root.getObjectByName('Starboard projecting forecastle wall-end box'), undefined);
  const returns = [];
  model.upperDeck.root.traverse(node => { if (node.userData.bowSideReturn) returns.push(node); });
  for (const wall of returns) {
    const bounds = new THREE.Box3().setFromObject(wall);
    assert.ok(Math.abs(bounds.min.y - 16) < 1e-5 && Math.abs(bounds.max.y - 17) < 1e-5,
      'thin bulwark remains at working-deck height; no hanging block extends below it');
    assert.equal(ray([frameX(B.grilleFrame) - 0.2, 15.5, wall.userData.outerZ + 0.2 * wall.userData.side],
      [0, 0, -wall.userData.side], 2).intersectObject(wall, true).length, 0);
    assert.ok(wall.children.every(node => node.castShadow));
  }
  const shell = model.skin.root.children.filter(node => /shell - actual open thruster aperture/.test(node.name));
  assert.equal(shell.length, 2); assert.ok(shell.every(node => node.receiveShadow));
});
