import * as THREE from 'three';
import { BRIDGE_HOUSE as H, B_DECK_FRONT, HOUSE_SIDES as S, SIDE_ACCESS as T } from './tank-top-data.js';

export function detailBridgeHouse(accommodation, { frameToLocal: at, longitudinalScale: scale, terraceFore, helpers }) {
  const { group, box, rod, rail, reshapeFloor, m } = helpers;
  const nav = accommodation.levels.find(level => level.data.id === 'nav');
  const d = accommodation.levels.find(level => level.data.id === 'd');
  const aft = at(H.aftFrame), fore = at(H.frontFrame), corner = H.cornerRun / scale;
  const roofY = d.data.y - nav.data.y, height = roofY - 0.16;
  const slope = Math.tan(THREE.MathUtils.degToRad(H.forwardRakeDegrees));
  const roofFore = fore + (slope * height + H.visor) / scale;
  const roofCorner = roofFore - (H.roofHalfWidth - H.roofFrontHalfWidth) / scale;
  const ladderX = at(198.4), ladderZ = -H.halfWidth - 0.24, doors = [], windows = [];
  const wingBarriers = [];
  nav.data = Object.freeze({ ...nav.data, aft, fore });
  d.data = Object.freeze({ ...d.data, aft: at(169), fore: roofFore });
  nav.exterior.clear(); nav.walls.clear(); d.exterior.clear(); d.details.clear();
  const exterior = group(nav.exterior, 'Navigation deck - drawing-traced bridge house');
  const roof = group(d.exterior, 'D-deck - stepped working roof and solid forward windbreak');
  for (const detail of [exterior, roof]) detail.userData = { forwardHouseDetail: true, source: H.evidence, geometryEstimated: true };
  exterior.userData.bridgeHouse = { ...H, floorToRoof: roofY, wallHeight: height };

  function rectangle(x, y, width, tall) {
    return new THREE.Shape([new THREE.Vector2(x, y), new THREE.Vector2(x + width, y),
      new THREE.Vector2(x + width, y + tall), new THREE.Vector2(x, y + tall)]);
  }
  function surface(parent, name, a, b, tilt, outline, openings = [], deform = null, creases = []) {
    const dx = (b[0] - a[0]) * scale, dz = b[1] - a[1], length = Math.hypot(dx, dz);
    const ux = dx / length, uz = dz / length, wall = group(parent, name);
    wall.userData = { bridgeWall: true, planEndpoints: [a, b], normal: [-uz, 0, ux], source: H.evidence };
    const point = (s, y, depth = 0) => {
      const p = [a[0] + (ux * s - uz * depth + tilt * y) / scale, y, a[1] + uz * s + ux * depth];
      return deform ? deform(p) : p;
    };
    function mesh(name, shape, depth, offset, material) {
      let geometry = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
      if (creases.length) {
        // Split faces before bending so triangles cannot bridge different wing planes.
        const source = geometry.attributes.position, vertices = [];
        const clip = (polygon, y, lower) => {
          const result = [], inside = p => lower ? p.y <= y : p.y >= y;
          for (let i = 0; i < polygon.length; i++) {
            const a = polygon[i], b = polygon[(i + 1) % polygon.length];
            if (inside(a)) result.push(a);
            if (inside(a) !== inside(b)) result.push(a.clone().lerp(b, (y - a.y) / (b.y - a.y)));
          }
          return result;
        };
        for (let i = 0; i < source.count; i += 3) {
          let polygons = [[0, 1, 2].map(j => new THREE.Vector3().fromBufferAttribute(source, i + j))];
          for (const y of creases) polygons = polygons.flatMap(polygon => {
            const heights = polygon.map(p => p.y);
            return Math.min(...heights) < y - 1e-6 && Math.max(...heights) > y + 1e-6
              ? [clip(polygon, y, true), clip(polygon, y, false)] : [polygon];
          });
          for (const polygon of polygons) for (let j = 1; j < polygon.length - 1; j++) {
            for (const point of [polygon[0], polygon[j], polygon[j + 1]]) vertices.push(point.x, point.y, point.z);
          }
        }
        geometry.dispose();
        geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
      }
      const p = geometry.attributes.position;
      for (let i = 0; i < p.count; i++) p.setXYZ(i, ...point(p.getX(i), p.getY(i), p.getZ(i) - depth / 2 + offset));
      geometry.computeVertexNormals();
      const result = new THREE.Mesh(geometry, material); result.name = name; wall.add(result); return result;
    }
    const shape = new THREE.Shape(outline ?? [new THREE.Vector2(0, 0), new THREE.Vector2(length, 0),
      new THREE.Vector2(length, height), new THREE.Vector2(0, height)]);
    for (const opening of openings) {
      shape.holes.push(new THREE.Path(rectangle(opening.s - opening.width / 2, opening.bottom,
        opening.width, opening.top - opening.bottom).getPoints()));
    }
    mesh('Bridge steel plating with actual apertures', shape, 0.09, 0, m.white);
    for (const opening of openings) {
      const { s, width, bottom, top, face, door } = opening, lo = s - width / 2;
      const strip = 0.045;
      for (const y of [bottom, top]) mesh('Raised bridge opening frame',
        rectangle(lo - strip / 2, y - strip / 2, width + strip, strip), 0.06, 0.045, m.white);
      for (const s of [lo, lo + width]) mesh('Raised bridge opening jamb',
        rectangle(s - strip / 2, bottom, strip, top - bottom), 0.06, 0.045, m.white);
      if (door) continue;
      const pane = mesh('Individual bridge window', rectangle(lo + 0.018, bottom + 0.018, width - 0.036, top - bottom - 0.036),
        0.025, 0, m.glass);
      pane.userData = { bridgeWindow: true, face, source: H.evidence, dimensionsEstimated: true,
        centre: point(s, (bottom + top) / 2), normal: [-uz, 0, ux] };
      windows.push(pane);
      if (face === 'forward') {
        rod(wall, 'Bridge windscreen wiper - follows inclined pane', point(s + 0.35, bottom + 0.06, 0.07),
          point(s + 0.1, top - 0.1, 0.07), 0.012, m.dark);
      }
    }
    return wall;
  }
  const frontOpenings = Array.from({ length: 5 }, (_, i) => ({
    s: H.frontHalfWidth + (i - 2) * 1.62, width: 1.36, bottom: H.sill, top: H.windowHead, face: 'forward',
  }));
  const frontWall = surface(exterior, 'Five-window forward bridge face',
    [fore, H.frontHalfWidth], [fore, -H.frontHalfWidth], slope, null, frontOpenings);
  for (const side of [-1, 1]) {
    const screenX = fore - corner, topY = roofY + H.windbreakHeight;
    const a = [screenX, side < 0 ? -H.halfWidth : H.wingBarrierOuterZ];
    const b = [screenX, side < 0 ? -H.wingBarrierOuterZ : H.halfWidth];
    const edge = new THREE.Path();
    edge.moveTo(H.wingBarrierOuterZ, H.wingBarrierHeight - H.wingFlapTipDrop);
    edge.lineTo(H.wingBarrierOuterZ - H.wingFlapTipRun, H.wingBarrierHeight - H.wingFlapTipDrop);
    edge.lineTo(H.wingBarrierOuterZ - H.wingFlapTipRun, H.wingBarrierHeight);
    edge.lineTo(H.wingFlapShoulderZ, H.wingBarrierHeight);
    edge.bezierCurveTo(8.3, H.wingBarrierHeight, 8.2, 1.75, 7.9, 2.12);
    edge.bezierCurveTo(7.6, 2.5, H.wingFlapUpperOuterZ, 2.45, H.wingFlapUpperOuterZ, roofY);
    edge.lineTo(H.wingFlapUpperOuterZ, topY);
    edge.lineTo(H.halfWidth - 0.15, topY);
    const capPoints = edge.getPoints(24);
    const outline = [new THREE.Vector2(H.halfWidth, 0), new THREE.Vector2(H.wingBarrierOuterZ, 0),
      ...capPoints, new THREE.Vector2(H.halfWidth, roofY)];
    const sAt = z => side < 0 ? z - H.halfWidth : H.wingBarrierOuterZ - z;
    const middleSlope = Math.tan(THREE.MathUtils.degToRad(H.wingMiddleRakeDegrees)) / scale;
    const lowerX = roofCorner - middleSlope * (roofY - H.wingBarrierHeight);
    const deform = ([x, y, z]) => {
      const planeX = y <= H.wingBarrierHeight ? lowerX
        : y <= roofY ? lowerX + middleSlope * (y - H.wingBarrierHeight)
          : roofCorner + 0.1 * (y - roofY) / H.windbreakHeight / scale;
      return [x + planeX - screenX, y, z];
    };
    const screen = surface(exterior, `${side < 0 ? 'Port' : 'Starboard'} long solid bridge-wing windscreen`, a, b, 0,
      outline.map(p => new THREE.Vector2(sAt(p.x), p.y)),
      [{ s: sAt(H.wingFlapOpeningZ), width: 0.58, bottom: H.wingOpeningBottom, top: H.wingOpeningHead, door: true }],
      deform, [H.wingBarrierHeight, roofY]);
    screen.userData = { ...screen.userData, bridgeWingWindbreak: true, side: side < 0 ? 'port' : 'starboard',
      curvedSideFlap: true, photoSupportedAperture: true, fullHeightSideWing: true,
      segmentedWingRake: true, middleRakeDegreesEstimated: H.wingMiddleRakeDegrees,
      openingOutboardZEstimated: H.wingFlapOpeningZ, dimensionsEstimated: true, source: H.barrierEvidence };
    for (let i = 1; i < capPoints.length; i++) {
      const p = capPoints[i - 1], q = capPoints[i];
      rod(screen, 'Continuous curved sideflap edge cap', deform([screenX, p.y, side * p.x]),
        deform([screenX, q.y, side * q.x]), 0.028);
    }
    wingBarriers.push(screen);
  }
  const support = group(exterior, 'Photograph-supported upper aft casing - interior untraced');
  support.userData = { bridgeRoofSupportShell: true, interiorUntraced: true, dimensionsEstimated: true,
    aftBaseFrame: S.upperCasingAftFrame, aftHeadFrame: S.upperCasingAftHeadFrame,
    source: 'User green-marked photograph: the inner accommodation side is one continuous plane into the wheelhouse. The separate D-DECK roof-edge steps are not copied into the supporting wall. Blank shell only; interior and unseen openings remain untraced.' };
  const supportAft = at(S.upperCasingAftFrame), supportHead = at(S.upperCasingAftHeadFrame);
  const supportOutline = [[supportAft, S.innerSideHalfWidth], [aft, S.innerSideHalfWidth],
    [aft, -S.innerSideHalfWidth], [supportAft, -S.innerSideHalfWidth]];
  for (let i = 0; i < supportOutline.length; i++) {
    if (i === 1) continue;
    surface(support, 'Estimated upper aft casing wall', supportOutline[i], supportOutline[(i + 1) % supportOutline.length], 0,
      null, [], ([x, y, z]) => [x + Math.max(0, supportHead - x) * y / height, y, z]);
  }
  const baseGeometry = new THREE.ExtrudeGeometry(new THREE.Shape(supportOutline.map(([x, z]) => new THREE.Vector2(x, -z))),
    { depth: 0.16, bevelEnabled: false });
  baseGeometry.rotateX(-Math.PI / 2); baseGeometry.translate(0, -0.16, 0);
  const supportBase = new THREE.Mesh(baseGeometry, m.deck);
  supportBase.name = 'Upper aft casing base on service-house roof'; support.add(supportBase);
  for (const side of [-1, 1]) {
    const a = side < 0 ? [fore, -H.frontHalfWidth] : [fore - corner, H.halfWidth];
    const b = side < 0 ? [fore - corner, -H.halfWidth] : [fore, H.frontHalfWidth];
    const length = Math.hypot((b[0] - a[0]) * scale, b[1] - a[1]);
    surface(exterior, `${side < 0 ? 'Port' : 'Starboard'} 45-degree bridge corner`, a, b, slope, null,
      [{ s: length / 2, width: 1.16, bottom: H.sill, top: H.windowHead, face: side < 0 ? 'port-corner' : 'starboard-corner' }]);
    const sideA = side < 0 ? [fore - corner, -H.halfWidth] : [aft, H.halfWidth];
    const sideB = side < 0 ? [aft, -H.halfWidth] : [fore - corner, H.halfWidth];
    const sideLength = (fore - corner - aft) * scale, doorX = fore - corner - 0.55 / scale;
    const sAt = x => side < 0 ? (sideA[0] - x) * scale : (x - sideA[0]) * scale;
    const openings = [1.95, 3, 4.05].map(distance => ({
      s: sAt(aft + distance / scale), width: 0.78, bottom: H.sill, top: H.windowHead, face: side < 0 ? 'port-side' : 'starboard-side',
    }));
    openings.push({ s: sAt(doorX), width: 0.78, bottom: 0, top: 2.12, door: true });
    const topStart = side < 0 ? -slope * height : 0, topEnd = side < 0 ? sideLength : sideLength + slope * height;
    surface(exterior, `${side < 0 ? 'Port' : 'Starboard'} bridge side with wing doorway`, sideA, sideB, 0,
      [new THREE.Vector2(0, 0), new THREE.Vector2(sideLength, 0), new THREE.Vector2(topEnd, height), new THREE.Vector2(topStart, height)], openings);
    const hinge = group(exterior, `${side < 0 ? 'Port' : 'Starboard'} glazed bridge-wing door`);
    hinge.position.set(doorX + 0.39 / scale, 0, side * (H.halfWidth + 0.065));
    hinge.userData = { bridgeWingDoor: true, side: side < 0 ? 'port' : 'starboard', faces: 'Outboard, in longitudinal wall',
      clearWidth: 0.78, clearHeight: 2.12, source: 'NAV. DECK side-wall door arcs; photograph shows glazed leaves', dimensionsEstimated: true };
    const leafShape = rectangle(-0.78 / scale, 0.025, 0.78 / scale, 2.07);
    leafShape.holes.push(new THREE.Path(rectangle(-0.68 / scale, 1.23, 0.58 / scale, 0.7).getPoints()));
    const geometry = new THREE.ExtrudeGeometry(leafShape, { depth: 0.045, bevelEnabled: false }); geometry.translate(0, 0, -0.0225);
    const leaf = new THREE.Mesh(geometry, m.door); leaf.name = 'Bridge-wing door leaf with real glazed opening'; hinge.add(leaf);
    const pane = box(hinge, 'Bridge-wing door light', [0.58 / scale, 0.7, 0.025], [-0.39 / scale, 1.58, 0], m.glass);
    pane.userData = { bridgeDoorLight: true, side: hinge.userData.side };
    rod(hinge, 'Wing door handle', [-0.66 / scale, 0.95, side * 0.055], [-0.66 / scale, 1.1, side * 0.055], 0.018, m.steel);
    doors.push({ hinge, side });
  }
  const rearWidth = H.halfWidth * 2;
  surface(exterior, 'Bridge aft wall with preserved doorway', [aft, -H.halfWidth], [aft, H.halfWidth], 0, null,
    [{ s: rearWidth / 2, width: 0.85, bottom: 0, top: 2.12, door: true }]);
  box(exterior, 'Closed aft bridge door - onward route unverified', [0.045 / scale, 2.08, 0.8], [aft - 0.02 / scale, 1.065, 0], m.door);

  const footprint = [[aft, -H.halfWidth], [fore - corner, -H.halfWidth], [fore, -H.frontHalfWidth],
    [fore, H.frontHalfWidth], [fore - corner, H.halfWidth], [aft, H.halfWidth]];
  const room = nav.rooms.getObjectByName('Wheelhouse'), zone = room.getObjectByName('Wheelhouse floor zone');
  const zoneShape = new THREE.Shape(footprint.map(([x, z]) => new THREE.Vector2(x, -z)));
  zone.geometry = new THREE.ShapeGeometry(zoneShape); zone.geometry.rotateX(-Math.PI / 2); zone.geometry.translate(0, 0.045, 0);
  zone.position.set(0, 0, 0); zone.scale.set(1, 1, 1);
  room.userData.boundsMetres = { aft, fore, port: -H.halfWidth, starboard: H.halfWidth };
  room.userData.footprintMetres = footprint; room.userData.exteriorDoorFaces = ['port', 'starboard', 'aft'];
  room.userData.evidence.geometry = H.evidence;
  nav.details.getObjectByName('Schematic navigation console').position.x = fore - 1.1 / scale;
  box(nav.details, 'Fire-station indication - NAV. DECK aft starboard label', [0.6 / scale, 1.6, 0.7],
    [aft + 0.7 / scale, 0.8, H.halfWidth - 0.65], m.steel);
  for (const compass of nav.details.children.filter(node => node.userData.kind === 'bearing-compass')) {
    compass.position.x = at(202.5); compass.position.z = Math.sign(compass.position.z) * 9.2;
  }
  nav.details.getObjectByName('Navigation-deck hinged hatch · 630 × 990 annotation')?.removeFromParent();
  nav.details.getObjectByName('Schematic hatch hinge')?.removeFromParent();

  function hatch(parent, name, x, z, width, depth, printed = false) {
    const result = group(parent, name);
    result.userData = { bridgeHatch: true, printedDimensions: printed, widthMetres: width, depthMetres: depth,
      source: printed ? 'NAV. DECK: HINGED HATCH 630 x 990' : 'D-DECK hatch outline; dimensions drawing-scaled, not a printed reading' };
    for (const dz of [-depth / 2 - 0.03, depth / 2 + 0.03]) box(result, 'Hatch coaming side', [(width + 0.12) / scale, 0.14, 0.06],
      [x, 0.07, z + dz], m.steel);
    for (const dx of [-width / 2 - 0.03, width / 2 + 0.03]) box(result, 'Hatch coaming end', [0.06 / scale, 0.14, depth],
      [x + dx / scale, 0.07, z], m.steel);
    const leaf = box(result, 'Closed hinged hatch cover', [(width + 0.14) / scale, 0.045, depth + 0.14], [x, 0.165, z], m.white);
    leaf.userData.bridgeHatchCover = true;
    rod(result, 'Hatch hinge spindle', [x - width / 2 / scale, 0.17, z - depth * 0.35],
      [x - width / 2 / scale, 0.17, z + depth * 0.35], 0.025, m.steel);
    return { result, hole: [[x - width / 2 / scale, z - depth / 2], [x + width / 2 / scale, z - depth / 2],
      [x + width / 2 / scale, z + depth / 2], [x - width / 2 / scale, z + depth / 2]] };
  }
  const navHatch = hatch(exterior, 'Plan-annotated bridge-wing hinged hatch', at(204.8), 8.6, 0.63, 0.99, true);
  const navFore = at(207.7);
  const stairInner = T.wheelhouseZ - T.clearance / 2, stairOuter = T.wheelhouseZ + T.clearance / 2;
  const stairHead = at(T.wheelhouseHeadFrame), wingAft = at(T.wingAftFrame);
  const navOutline = [[aft, -H.halfWidth], [wingAft, -H.halfWidth],
    [wingAft, -stairInner], [stairHead, -stairInner], [stairHead, -stairOuter], [wingAft, -stairOuter],
    [wingAft, -11.1], [navFore, -11.1], [navFore, 11.1], [wingAft, 11.1],
    [wingAft, stairOuter], [stairHead, stairOuter], [stairHead, stairInner], [wingAft, stairInner],
    [wingAft, H.halfWidth], [aft, H.halfWidth]];
  reshapeFloor(nav, navOutline, [navHatch.hole]);
  const apron = [[navFore - 0.05, -11.1], [terraceFore, -11.1], [terraceFore, 11.1], [navFore - 0.05, 11.1]];
  const apronGeometry = new THREE.ExtrudeGeometry(new THREE.Shape(apron.map(([x, z]) => new THREE.Vector2(x, -z))),
    { depth: 0.16, bevelEnabled: false });
  apronGeometry.rotateX(-Math.PI / 2); apronGeometry.translate(0, -0.16, 0);
  const terrace = new THREE.Mesh(apronGeometry, m.deck); terrace.name = 'Forward bridge-wing terrace above tall house front';
  terrace.userData = { photographSupportedBridgeTerrace: true, footprintEstimated: true,
    source: 'Retained estimated apron joining the B-front head; wheelhouse itself independently frame-registered' }; exterior.add(terrace);
  for (let i = 0; i < navOutline.length; i++) {
    const p = navOutline[i], q = navOutline[(i + 1) % navOutline.length];
    if (p[0] === navFore && q[0] === navFore) continue;
    if (p[0] <= at(198) && q[0] <= at(198) && Math.abs(p[1]) <= H.halfWidth && Math.abs(q[1]) <= H.halfWidth) continue;
    if (p[0] === stairHead && q[0] === stairHead) continue;
    const gaps = [];
    if (p[0] === wingAft && q[0] === wingAft) for (const side of [-1, 1]) {
      const interval = [side * (T.innerZ - 0.7), side * (T.innerZ + 0.7)]
        .map(z => (z - p[1]) / (q[1] - p[1])).sort((a, b) => a - b);
      if (interval[1] > 0 && interval[0] < 1) gaps.push(interval.map(t => THREE.MathUtils.clamp(t, 0, 1)));
    }
    rail(exterior, [p[0], 0, p[1]], [q[0], 0, q[1]], gaps);
  }
  rail(exterior, [terraceFore, 0, -11.1], [terraceFore, 0, 11.1],
    [[(B_DECK_FRONT.ladderZ - 0.39 + 11.1) / 22.2, (B_DECK_FRONT.ladderZ + 0.39 + 11.1) / 22.2]]);
  for (const side of [-1, 1]) rail(exterior, [navFore, 0, side * 11.1], [terraceFore, 0, side * 11.1]);

  const notchHalf = 0.4 / scale, notchInner = -H.halfWidth + 0.25;
  const roofAftHalf = S.innerSideHalfWidth + 0.15;
  const roofOutline = [[at(169), -2.8], [at(175), -2.8], [at(175), -roofAftHalf], [at(190), -roofAftHalf],
    [at(191), -roofAftHalf - 0.1], [at(196), -H.roofHalfWidth], [ladderX - notchHalf, -H.roofHalfWidth],
    [ladderX - notchHalf, notchInner], [ladderX + notchHalf, notchInner], [ladderX + notchHalf, -H.roofHalfWidth],
    [roofCorner, -H.roofHalfWidth], [roofFore, -H.roofFrontHalfWidth], [roofFore, H.roofFrontHalfWidth],
    [roofCorner, H.roofHalfWidth], [at(196), H.roofHalfWidth], [at(191), roofAftHalf + 0.1], [at(190), roofAftHalf],
    [at(175), roofAftHalf], [at(175), 2.8], [at(169), 2.8]];
  const roofHatch = hatch(roof, 'Drawing-scaled working-roof hatch', at(184), 2.8, 3.4, 1.1);
  reshapeFloor(d, roofOutline, [roofHatch.hole]);
  const craneBrackets = group(roof, 'Crane platform cantilever support - estimated profile fit');
  craneBrackets.userData = { bridgeCranePlatformBracing: true, dimensionsEstimated: true,
    source: 'Aft crane-platform overhang in D-DECK/profile; support form estimated, not a legible scantling' };
  for (const z of [-2.3, 2.3]) rod(craneBrackets, 'Crane platform diagonal knee',
    [at(175), -2.1, z], [at(169), -0.16, z], 0.075, m.steel);
  d.group.userData.bridgeRoofOutline = true;
  const windbreak = group(roof, 'Solid forward roof windbreak with canted returns');
  windbreak.userData = { bridgeRoofWindbreak: true, heightEstimated: H.windbreakHeight,
    sideReturnAftFrameEstimated: H.roofBarrierAftFrame, source: `${H.evidence} ${H.barrierEvidence}` };
  const windbreakStart = at(H.roofBarrierAftFrame), windbreakFull = at(H.roofBarrierFullFrame);
  const parapet = [[windbreakStart, -H.roofHalfWidth, H.windbreakHeight], [windbreakFull, -H.roofHalfWidth, H.windbreakHeight],
    [roofCorner, -H.roofHalfWidth, H.windbreakHeight], [roofFore, -H.roofFrontHalfWidth, H.windbreakHeight],
    [roofFore, H.roofFrontHalfWidth, H.windbreakHeight], [roofCorner, H.roofHalfWidth, H.windbreakHeight],
    [windbreakFull, H.roofHalfWidth, H.windbreakHeight], [windbreakStart, H.roofHalfWidth, H.windbreakHeight]];
  function roofPlate(parent, a, b) {
    const dx = (b[0] - a[0]) * scale, dz = b[1] - a[1], length = Math.hypot(dx, dz);
    const geometry = new THREE.ExtrudeGeometry(rectangle(0, 0, length, 1), { depth: 0.07, bevelEnabled: false });
    const p = geometry.attributes.position;
    for (let j = 0; j < p.count; j++) {
      const t = p.getX(j) / length, v = p.getY(j), depth = p.getZ(j) - 0.035;
      const y = THREE.MathUtils.lerp(a[2], b[2], t) * v;
      const z = THREE.MathUtils.lerp(a[1], b[1], t);
      p.setXYZ(j, a[0] + (dx * t - dz / length * depth + 0.1 * y / H.windbreakHeight) / scale, y,
        z + dx / length * depth - Math.sign(z) * 0.15 * y / H.windbreakHeight);
    }
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, m.white); mesh.name = 'Shaped solid roof windbreak plate'; parent.add(mesh);
    const cap = p => [p[0] + 0.1 * p[2] / H.windbreakHeight / scale, p[2],
      p[1] - Math.sign(p[1]) * 0.15 * p[2] / H.windbreakHeight];
    rod(parent, 'Roof windbreak top cap', cap(a), cap(b), 0.025);
  }
  for (let i = 1; i < parapet.length; i++) roofPlate(windbreak, parapet[i - 1], parapet[i]);
  const closedWall = group(roof, 'Continuous solid sidewall immediately behind each bridge wing');
  closedWall.userData = { bridgeClosedSideWall: true, aftFrameEstimated: H.closedSideWallAftFrame,
    source: 'User confirms the wall behind the wing is closed plating, not open stanchions; original D-DECK edge follows the stepped roof. Port ladder access notch retained.',
    dimensionsEstimated: true };
  for (let i = 0; i < roofOutline.length; i++) {
    const p = roofOutline[i], q = roofOutline[(i + 1) % roofOutline.length];
    if (p[0] >= windbreakStart && q[0] >= windbreakStart) continue;
    if (p[1] === notchInner && q[1] === notchInner) continue;
    if (Math.min(p[0], q[0]) >= at(H.closedSideWallAftFrame)) {
      const end = point => [Math.min(point[0], windbreakStart), point[1], H.windbreakHeight];
      roofPlate(closedWall, end(p), end(q));
      continue;
    }
    if (Math.max(p[0], q[0]) > windbreakStart && p[1] === q[1]) {
      rail(roof, [Math.min(p[0], q[0]), 0, p[1]], [windbreakStart, 0, p[1]]);
    } else rail(roof, [p[0], 0, p[1]], [q[0], 0, q[1]]);
  }
  const ladder = group(exterior, 'Port bridge-wing to roof rung ladder through edge notch');
  ladder.userData = { bridgeRoofLadder: true, source: 'TOP OF WHEELHOUSE port aft ladder indication; fittings estimated',
    from: [ladderX, 0, ladderZ], to: [ladderX, roofY, ladderZ] };
  for (const dx of [-0.27, 0.27]) {
    rod(ladder, 'Roof ladder stile and raised grip', [ladderX + dx / scale, 0, ladderZ],
      [ladderX + dx / scale, roofY + 1, ladderZ], 0.025);
    rod(ladder, 'Roof ladder grip return', [ladderX + dx / scale, roofY + 1, ladderZ],
      [ladderX + dx / scale, roofY + 1, notchInner + 0.15], 0.025);
  }
  const rungCount = Math.ceil(roofY / 0.28);
  for (let i = 1; i <= rungCount; i++) rod(ladder, 'Bridge roof ladder rung',
    [ladderX - 0.27 / scale, roofY * i / rungCount, ladderZ],
    [ladderX + 0.27 / scale, roofY * i / rungCount, ladderZ], 0.018, m.steel);
  for (const y of [0.25, 2.1]) for (const dx of [-0.27, 0.27]) rod(ladder, 'Roof ladder wall bracket',
    [ladderX + dx / scale, y, -H.halfWidth], [ladderX + dx / scale, y, ladderZ], 0.02);

  const mastX = at(H.mastFrame), mast = group(roof, 'Frame-registered folding mast and radar platforms');
  mast.userData = { bridgeMast: true, frameEstimated: H.mastFrame, source: H.evidence };
  for (const [bottom, tall, lo, hi] of [[0, 1.25, 0.7, 0.37], [1.25, 7.35, 0.37, 0.15]]) {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(hi, lo, tall, 20), m.white);
    mesh.name = 'Tapered mast shaft with flared foot'; mesh.position.set(mastX, bottom + tall / 2, 0); mast.add(mesh);
  }
  box(mast, 'Folding-mast hinge foundation', [1.35 / scale, 0.25, 1.2], [mastX - 0.25 / scale, 0.125, 0], m.steel);
  for (const [y, width] of [[3.1, 2.8], [5.65, 2.3]]) {
    box(mast, 'Radar maintenance platform', [1.6 / scale, 0.08, width], [mastX, y, 0], m.steel);
    for (const z of [-width / 2, width / 2]) rail(mast, [mastX - 0.8 / scale, y, z], [mastX + 0.8 / scale, y, z]);
    rail(mast, [mastX + 0.8 / scale, y, -width / 2], [mastX + 0.8 / scale, y, width / 2]);
    rail(mast, [mastX - 0.8 / scale, y, -width / 2], [mastX - 0.8 / scale, y, width / 2],
      [[(width / 2 - 0.4) / width, (width / 2 + 0.4) / width]]);
    box(mast, 'Radar scanner pedestal - photo-scaled', [0.25 / scale, 1.52, 0.25], [mastX + 0.45 / scale, y + 0.76, 0], m.steel);
    box(mast, 'Horizontal radar scanner - photo-scaled', [0.25 / scale, 0.18, width + 0.7], [mastX + 0.45 / scale, y + 1.6, 0]);
    for (const z of [-width / 2, width / 2]) rod(mast, 'Mast platform diagonal brace',
      [mastX, y - 1, 0], [mastX + 0.7 / scale, y, z], 0.035);
  }
  for (const z of [-0.27, 0.27]) rod(mast, 'Mast access ladder stile', [mastX - 1 / scale, 0, z],
    [mastX - 1 / scale, 6.7, z], 0.025);
  for (let y = 0.28; y < 6.7; y += 0.28) rod(mast, 'Mast access ladder rung',
    [mastX - 1 / scale, y, -0.27], [mastX - 1 / scale, y, 0.27], 0.018);
  for (const y of [0.5, 2.4, 4.8, 6.5]) for (const z of [-0.27, 0.27]) {
    const radius = y < 1.25 ? THREE.MathUtils.lerp(0.7, 0.37, y / 1.25)
      : THREE.MathUtils.lerp(0.37, 0.15, (y - 1.25) / 7.35);
    rod(mast, 'Mast ladder support bracket', [mastX - radius / scale, y, 0], [mastX - 1 / scale, y, z], 0.02);
  }
  rod(mast, 'Masthead aerial', [mastX, 8.6, 0], [mastX, 11.2, 0], 0.018);

  const craneX = at(H.craneFrame), boomLength = H.craneBoomLength / scale, crane = group(roof, 'Drawing-scaled deck crane with long stowed boom');
  crane.userData = { bridgeCrane: true, frameEstimated: H.craneFrame, boomLengthEstimated: H.craneBoomLength, source: H.evidence };
  const column = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.43, 2.5, 16), m.white);
  column.name = 'Deck crane slewing pedestal'; column.position.set(craneX, 1.25, 0); crane.add(column);
  const boomRise = 0.25;
  const boom = box(crane, 'Long stowed crane boom - profile-scaled',
    [Math.hypot(boomLength, boomRise), 0.48, 0.42], [craneX + boomLength / 2, 2.65 + boomRise / 2, 0]);
  boom.rotation.z = Math.atan2(boomRise, boomLength);
  rod(crane, 'Crane hydraulic ram', [craneX + 0.2 / scale, 1.7, 0], [craneX + 2.5 / scale, 2.7, 0], 0.09, m.steel);
  const restX = craneX + boomLength - 0.7 / scale;
  for (const z of [-0.6, 0.6]) rod(crane, 'Stowed boom A-frame support', [restX, 0, z], [restX, 2.65, 0], 0.055);
  rod(crane, 'Stowed crane hook cable', [craneX + boomLength, 2.65 + boomRise, 0],
    [craneX + boomLength, 0.7, 0], 0.014, m.dark);
  for (const z of [-0.25, 0.25]) rod(crane, 'Crane pedestal access ladder stile', [craneX - 0.46 / scale, 0, z],
    [craneX - 0.46 / scale, 2.6, z], 0.02);
  for (let y = 0.25; y < 2.6; y += 0.25) rod(crane, 'Crane pedestal access ladder rung',
    [craneX - 0.46 / scale, y, -0.25], [craneX - 0.46 / scale, y, 0.25], 0.016);
  for (const z of [-4.3, 4.3]) rod(roof, 'Bridge-roof slender aerial', [at(204), 0, z], [at(204), 4.5, z], 0.014);

  function setDoorsOpen(value) {
    for (const { hinge, side } of doors) { hinge.rotation.y = value ? side * THREE.MathUtils.degToRad(80) : 0; hinge.userData.open = value; }
  }
  setDoorsOpen(true);
  nav.labels = [{ text: 'Wheelhouse', x: (aft + fore) / 2, z: 0 }];
  d.labels = [{ text: 'Folding mast', x: mastX, z: 0 }, { text: 'Deck crane', x: craneX, z: 0 }];
  return { exterior, roof, frontWall, windows, doors, windbreak, wingBarriers, ladder, navHatch, roofHatch, support, setDoorsOpen };
}
