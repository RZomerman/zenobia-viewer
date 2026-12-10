import * as THREE from 'three';
import { A_DECK_FRONT, B_DECK_FRONT, HOUSE_SIDES as S, SIDE_ACCESS as T } from './tank-top-data.js';
import { detailBridgeHouse } from './tank-top-bridge.js';
import { detailSideAccess } from './tank-top-side-access.js';

export function detailForwardHouse(accommodation, sideSetback, { grilleHalfWidth, grilleCenterZ, balconyStairZ, starboardSetback, longitudinalScale, frameToLocal }) {
  const portEdge = grilleCenterZ - grilleHalfWidth, starboardEdge = grilleCenterZ + grilleHalfWidth;
  const paint = (color, options = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, metalness: 0.15, ...options });
  const m = { white: paint('#dce1d4'), steel: paint('#79958c'), deck: paint('#789487'),
    glass: paint('#244747', { transparent: true, opacity: 0.65, roughness: 0.2, side: THREE.DoubleSide }),
    door: paint('#b6c8bc'), dark: paint('#344c49') };
  const source = 'Original DECKHOUSE FRONT elevation and supplied Alvin records 705735 and 704517 photographs';
  const aSlope = Math.tan(THREE.MathUtils.degToRad(A_DECK_FRONT.rakeDegrees)) / longitudinalScale;
  const bSlope = Math.tan(THREE.MathUtils.degToRad(B_DECK_FRONT.rakeDegrees)) / longitudinalScale;
  const fronts = new Map(), stairs = [];
  function group(parent, name) {
    const result = new THREE.Group(); result.name = name; parent.add(result); return result;
  }
  function box(parent, name, size, point, material = m.white) {
    const result = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
    result.name = name; result.position.set(...point); parent.add(result); return result;
  }
  function rake(mesh, slope = aSlope) {
    mesh.updateMatrix();
    const geometry = mesh.geometry.clone().applyMatrix4(mesh.matrix), positions = geometry.attributes.position;
    for (let i = 0; i < positions.count; i++) positions.setX(i, positions.getX(i) - slope * positions.getY(i));
    geometry.computeVertexNormals();
    if (!mesh.userData.endpoints) mesh.geometry.dispose();
    mesh.geometry = geometry;
    mesh.position.set(0, 0, 0); mesh.quaternion.identity(); mesh.scale.set(1, 1, 1);
    return mesh;
  }
  function profile(parent, name, points, z, thickness, openings = []) {
    const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
    for (const { x, width, bottom, top } of openings) shape.holes.push(new THREE.Path([
      new THREE.Vector2(x - width / 2, bottom), new THREE.Vector2(x + width / 2, bottom),
      new THREE.Vector2(x + width / 2, top), new THREE.Vector2(x - width / 2, top),
    ]));
    const geometry = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false });
    geometry.translate(0, 0, z - thickness / 2);
    const mesh = new THREE.Mesh(geometry, m.white); mesh.name = name; parent.add(mesh); return mesh;
  }
  function slab(parent, name, points, top, depth = 0.16, material = m.deck) {
    const shape = new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, -z)));
    const geometry = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
    geometry.rotateX(-Math.PI / 2); geometry.translate(0, top - depth, 0);
    const result = new THREE.Mesh(geometry, material); result.name = name; parent.add(result); return result;
  }
  function windowFrame(parent, name, x, z, width, bottom, top, forward, slope = aSlope) {
    const frame = group(parent, name), strip = 0.05, height = top - bottom;
    frame.userData = { windowFrame: true, source, dimensionsEstimated: true };
    const panel = (size, point) => {
      const mesh = box(frame, 'Raised window-frame member', size, point);
      if (forward) rake(mesh, slope);
    };
    for (const y of [bottom, top]) panel(forward ? [0.065, strip, width + strip] : [width + strip, strip, 0.065],
      forward ? [x + 0.045, y, z] : [x, y, z + Math.sign(z) * 0.045]);
    for (const d of [-width / 2, width / 2]) panel(forward ? [0.065, height, strip] : [strip, height, 0.065],
      forward ? [x + 0.045, (top + bottom) / 2, z + d] : [x + d, (top + bottom) / 2, z + Math.sign(z) * 0.045]);
  }
  function recessedDoor(parent, level, x, opening) {
    const isA = level.data.id === 'a', config = isA ? A_DECK_FRONT : B_DECK_FRONT, slope = isA ? aSlope : bSlope;
    const { z, width, top } = opening, depth = config.doorRecess / longitudinalScale, label = isA ? 'A' : 'B';
    const plane = x - depth, niche = group(parent, `${isA ? z < 0 ? 'Port' : 'Starboard' : 'Central'} vertical recessed ${label}-deck doorway`);
    niche.userData = { aDeckDoorNiche: isA, bDeckDoorNiche: !isA, side: isA ? z < 0 ? 'port' : 'starboard' : 'centre',
      doorPlaneX: plane, facadeBaseX: x, width, height: top, recessMetres: config.doorRecess,
      source: isA ? 'Original A-deck plan door jogs and supplied front/oblique photographs'
        : 'Original front elevation central B-deck doorway; recess depth photo-estimated', dimensionsEstimated: true };
    for (const side of [-1, 1]) {
      profile(niche, 'Tapered niche cheek beside vertical door',
        [[plane, 0], [x + 0.05, 0], [x + 0.05 - slope * top, top], [plane, top]],
        z + side * (width / 2 + 0.025), 0.05);
      box(niche, 'Vertical recessed door jamb', [0.09, top, 0.055], [plane + 0.01, top / 2, z + side * (width / 2 - 0.0275)]);
    }
    box(niche, 'Vertical door lintel', [0.09, 0.055, width], [plane + 0.01, top - 0.0275, z]);
    const headX = x - slope * top;
    box(niche, 'Horizontal niche soffit', [headX - plane, 0.05, width], [(headX + plane) / 2, top + 0.025, z]);
    box(niche, 'Recessed doorway threshold', [depth, 0.025, width], [(x + plane) / 2, 0.0125, z], m.steel);
    const leaf = box(niche, `Closed vertical ${label}-deck balcony door`, [0.045, top - 0.1, width - 0.12],
      [plane, (top - 0.1) / 2 + 0.025, z], m.door);
    leaf.userData = { balconyDoor: true, verticalRecessedDoor: true, source, dimensionsEstimated: true };
    rod(niche, 'Balcony door handle', [plane + 0.065, 1.02, z + 0.27], [plane + 0.065, 1.17, z + 0.27], 0.018);
    if (!isA) {
      niche.userData.opensTo = 'B-deck central corridor';
      return;
    }
    const restaurant = level.rooms.getObjectByName('Forward restaurant');
    restaurant.userData.exteriorDoors ??= [];
    restaurant.userData.exteriorDoors.push({ side: 'fore', x: plane, z, width: width - 0.12,
      height: top - 0.1, recessMetres: A_DECK_FRONT.doorRecess, geometry: 'Vertical door in a recessed opening in the raked front' });
    for (const mesh of [...restaurant.children]) {
      if (!/^Schematic (table|seating)$/.test(mesh.name)) continue;
      if (mesh.position.x + mesh.scale.x / 2 > plane - 1.5
        && Math.abs(mesh.position.z - z) < width / 2 + mesh.scale.z / 2 + 0.15) mesh.removeFromParent();
    }
  }
  function aSideWindows(parent, level, aft, fore, half) {
    for (const wall of [...level.walls.children]) {
      const e = wall.userData.endpoints;
      if (e && Math.abs(e[0][1] - e[1][1]) < 1e-6 && Math.abs(e[0][1]) > half - 0.2) wall.removeFromParent();
    }
    for (const side of [-1, 1]) {
      const detail = group(parent, `${side < 0 ? 'Port' : 'Starboard'} A-deck individual side windows`);
      const openings = [];
      for (const room of level.rooms.children) {
        const bounds = room.userData.boundsMetres;
        if (Math.abs(bounds[side < 0 ? 'port' : 'starboard'] - side * half) > 0.2) continue;
        if (['Port bar', 'Forward restaurant'].includes(room.name)) {
          for (let i = 0; i < 5; i++) openings.push({ x: fore - 1.35 - i * 2.3, width: 1.15, bottom: 1, top: 2.1, publicRoom: true });
        } else {
          for (const dx of [-0.34, 0.34]) openings.push({ x: (bounds.aft + bounds.fore) / 2 + dx,
            width: 0.42, bottom: 1.1, top: 1.78, publicRoom: false });
        }
      }
      const head = frameToLocal(S.aAftHeadFrame), height = 2.5;
      const plating = profile(detail, 'A-deck side plating with inclined aft edge and actual windows',
        [[aft, 0], [fore, 0], [fore - aSlope * height, height], [head, height]], side * half, 0.1, openings);
      plating.userData = { sideHouseWall: true, level: 'a', side, aftBaseFrame: S.aAftBaseFrame,
        aftHeadFrame: S.aAftHeadFrame, source: S.evidence, dimensionsEstimated: true };
      for (const opening of openings) {
        const { x, width, bottom, top, publicRoom } = opening;
        const pane = box(detail, 'A-deck side window - real individual opening',
          [width - 0.05, top - bottom - 0.05, 0.035], [x, (bottom + top) / 2, side * (half + 0.01)], m.glass);
        pane.userData = { aDeckSideWindow: true, publicRoom, side: side < 0 ? 'port' : 'starboard',
          source: 'Original side elevation: five broad forward public-room windows, smaller paired cabin windows aft',
          dimensionsEstimated: true };
        windowFrame(detail, 'Small raised side window frame', x, side * half, width, bottom, top, false);
      }
    }
  }
  function aForedeckCasings(parent, x) {
    for (const side of [-1, 1]) {
      const casing = group(parent, `${side < 0 ? 'Port' : 'Starboard'} photographed A-deck foredeck casing`);
      casing.userData = { aDeckForedeckCasing: true, side: side < 0 ? 'port' : 'starboard',
        source: 'Supplied original front and oblique bow photographs', dimensionsEstimated: true,
        functionUnverified: true };
      casing.position.set(x + 0.6, 0, side * 10.45);
      box(casing, 'Outboard upright deck casing', [1.1, 1.65, 0.85], [0, 0.825, 0]);
      box(casing, 'Thin casing top cap', [1.16, 0.05, 0.91], [0, 1.675, 0]);
      if (side < 0) {
        box(casing, 'Photographed small dark casing face', [0.025, 0.42, 0.5], [0.56, 1.18, 0], m.dark);
        for (let y = 1.02; y < 1.38; y += 0.065) box(casing, 'Small casing face slat', [0.04, 0.025, 0.46], [0.58, y, 0], m.steel);
      }
    }
  }
  function bSideWindows(parent, level, ceiling) {
    const ranges = new Map();
    for (const wall of [...level.exterior.children]) {
      const e = wall.userData.endpoints;
      if (!e || Math.abs(e[0][1] - e[1][1]) > 1e-6) continue;
      const z = e[0][1];
      if (![S.innerSideHalfWidth, S.outerHalfWidth].some(half => Math.abs(Math.abs(z) - half) < 1e-6)) continue;
      const range = ranges.get(z) ?? { aft: Infinity, fore: -Infinity };
      range.aft = Math.min(range.aft, ...e.map(p => p[0])); range.fore = Math.max(range.fore, ...e.map(p => p[0]));
      ranges.set(z, range); wall.removeFromParent();
    }
    for (const [z, { aft, fore }] of ranges) {
      const side = Math.sign(z), half = Math.abs(z), detail = group(parent, `${side < 0 ? 'Port' : 'Starboard'} B-deck individual side windows`);
      for (const wall of [...level.walls.children]) {
        const e = wall.userData.endpoints;
        if (!e || Math.abs(e[0][1] - e[1][1]) > 1e-6 || Math.abs(e[0][1] - (z - side * 0.1)) > 0.16) continue;
        const lo = Math.min(...e.map(p => p[0])), hi = Math.max(...e.map(p => p[0]));
        if (hi <= aft || lo >= fore) continue;
        if (hi <= fore + 0.01) wall.removeFromParent();
        else {
          wall.position.x = (hi + fore) / 2; wall.scale.x = hi - fore;
          wall.userData.endpoints = [[fore, e[0][1]], [hi, e[0][1]]];
        }
      }
      const openings = [];
      for (const room of level.rooms.children) {
        const bounds = room.userData.boundsMetres;
        if (Math.abs(bounds[side < 0 ? 'port' : 'starboard'] - z) > 0.25) continue;
        const lo = Math.max(aft, bounds.aft), hi = Math.min(fore, bounds.fore);
        if (hi - lo < 1.2) continue;
        for (const dx of hi - lo > 2.5 ? [-0.32, 0.32] : [0]) openings.push((lo + hi) / 2 + dx);
      }
      const width = 0.4, bottom = 1.08, top = 1.7;
      const wide = half > 10, aftHead = frameToLocal(wide ? S.bWideAftHeadFrame : S.bCrewAftHeadFrame);
      const foreHead = wide ? fore - bSlope * ceiling : frameToLocal(S.bWideAftHeadFrame);
      const fits = openings.sort((u, v) => u - v).filter(x =>
        x - width / 2 > THREE.MathUtils.lerp(aft, aftHead, top / ceiling) + 0.08
        && x + width / 2 < Math.min(fore, foreHead) - 0.08);
      const plating = profile(detail, 'B-deck side plating with drawing-registered sloping ends',
        [[aft, 0], [fore, 0], [foreHead, ceiling], [aftHead, ceiling]], z, 0.1,
        fits.map(x => ({ x, width, bottom, top })));
      plating.userData = { sideHouseWall: true, level: 'b', side, block: wide ? 'officers' : 'crew',
        aftBaseFrame: wide ? S.bWideAftFrame : S.bCrewAftFrame,
        aftHeadFrame: wide ? S.bWideAftHeadFrame : S.bCrewAftHeadFrame,
        source: S.evidence, dimensionsEstimated: true };
      for (const x of fits) {
        const pane = box(detail, 'B-deck small individual side window', [width - 0.05, top - bottom - 0.05, 0.035],
          [x, (bottom + top) / 2, z + side * 0.01], m.glass);
        pane.userData = { bDeckSideWindow: true, side: side < 0 ? 'port' : 'starboard', source, dimensionsEstimated: true };
        windowFrame(detail, 'Small raised B-deck side window frame', x, z, width, bottom, top, false);
      }
    }
  }
  function bFrontAccess(parent, x, top, half) {
    const grab = group(parent, 'B-deck continuous wall grab rail interrupted at central door');
    grab.userData = { bDeckGrabRail: true, source, dimensionsEstimated: true };
    const y = 0.97, wallX = x - bSlope * y, offset = 0.11 / longitudinalScale;
    for (const [lo, hi] of [[-half + 0.1, -0.57], [0.57, half - 0.1]]) {
      rod(grab, 'Thin B-deck wall grab rail', [wallX + offset, y, lo], [wallX + offset, y, hi], 0.018);
      const count = Math.ceil((hi - lo) / 1.3);
      for (let i = 0; i <= count; i++) {
        const z = THREE.MathUtils.lerp(lo, hi, i / count);
        rod(grab, 'Grab rail wall bracket', [wallX + 0.05, y, z], [wallX + offset, y, z], 0.012);
      }
    }
    const ladder = group(parent, 'Port B-to-forward-upper-deck rung ladder');
    const z = B_DECK_FRONT.ladderZ, offsetX = 0.24 / longitudinalScale, headX = x - bSlope * top + offsetX;
    ladder.userData = { bToUpperDeckLadder: true, side: 'port', from: [x + offsetX, 0, z], to: [headX, top, z],
      source: 'Original DECKHOUSE FRONT: single ladder image-right of centre, beside the outer window group',
      geometryEstimated: true, destination: 'Forward upper/bridge terrace; not the lower aft C boat floor',
      clearWidthEstimated: 0.52, rakeDegrees: B_DECK_FRONT.rakeDegrees };
    for (const dz of [-0.28, 0.28]) {
      rod(ladder, 'Steep access ladder stile', [x + offsetX, 0, z + dz], [headX, top, z + dz], 0.025);
      rod(ladder, 'Ladder top grip above terrace', [headX, top, z + dz], [headX, top + 0.98, z + dz], 0.025);
      rod(ladder, 'Ladder grip return over landing', [headX, top + 0.98, z + dz],
        [headX - 0.34 / longitudinalScale, top + 0.98, z + dz], 0.025);
    }
    const count = Math.ceil(top / 0.28);
    for (let i = 1; i <= count; i++) {
      const y = top * i / count, rx = x - bSlope * y + offsetX;
      const rung = box(ladder, 'B-to-upper-deck ladder rung', [0.045, 0.035, 0.56], [rx, y, z], m.steel);
      rung.userData.ladderRung = true;
    }
    for (const y of [0.22, top / 2, top - 0.22]) for (const dz of [-0.28, 0.28]) {
      const wallX = x - bSlope * y;
      rod(ladder, 'Ladder stand-off fixed to solid front pier',
        [wallX + 0.05, y, z + dz], [wallX + offsetX, y, z + dz], 0.02);
    }
  }
  function reshapeFloor(level, points, holes = []) {
    const floor = level.group.getObjectByName(`${level.data.name} floor`);
    const shape = new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, -z)));
    for (const hole of holes) shape.holes.push(new THREE.Path(hole.map(([x, z]) => new THREE.Vector2(x, -z))));
    const geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.16, bevelEnabled: false });
    geometry.rotateX(-Math.PI / 2); geometry.translate(0, -0.16, 0);
    floor.geometry.dispose(); floor.geometry = geometry;
    level.group.userData.footprintMetres = points;
  }
  function rod(parent, name, a, b, radius = 0.025, material = m.white) {
    const p = new THREE.Vector3(...a), q = new THREE.Vector3(...b), delta = q.clone().sub(p);
    const result = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, delta.length(), 8), material);
    result.name = name; result.position.copy(p.add(q).multiplyScalar(0.5));
    result.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize()); parent.add(result);
  }
  function rail(parent, a, b, gaps = []) {
    const length = Math.hypot(b[0] - a[0], b[2] - a[2]), count = Math.ceil(length / 1.4);
    const point = t => a.map((v, i) => THREE.MathUtils.lerp(v, b[i], t));
    const blocked = t => gaps.some(([lo, hi]) => t > lo && t < hi);
    const breaks = [...new Set([0, 1, ...gaps.flat()])].sort((a, b) => a - b);
    for (let i = 1; i < breaks.length; i++) {
      if (blocked((breaks[i - 1] + breaks[i]) / 2)) continue;
      const p = point(breaks[i - 1]), q = point(breaks[i]);
      for (const dy of [0.45, 0.75, 1.05]) rod(parent, 'Balcony horizontal guardrail',
        [p[0], p[1] + dy, p[2]], [q[0], q[1] + dy, q[2]]);
    }
    for (const t of new Set([...Array.from({ length: count + 1 }, (_, i) => i / count), ...breaks])) {
      if (blocked(t)) continue;
      const p = point(t); rod(parent, 'Balcony stanchion', p, [p[0], p[1] + 1.05, p[2]]);
    }
  }
  function bowBalustrade(parent, fore, sideFore, starboardFore, lo, hi) {
    const result = group(parent, 'Photographic A-deck bow balustrade with open framed sections');
    result.userData = { photoBowBalustrade: true, steppedDoorRailings: true, source,
      bayPositionsEstimated: true, permanentInfillUnverified: true };
    const lowerGap = balconyStairZ - 0.5, upperGap = balconyStairZ + 0.5;
    const posts = [[sideFore, lo], [sideFore, -9.6], [sideFore, portEdge], [fore, portEdge],
      ...[-7.6, -6.2, -4.1, -2.7, -1.9, -0.4, 1.1, 2.6, 4.1, lowerGap, upperGap].map(z => [fore, z]),
      [fore, starboardEdge], [starboardFore, starboardEdge], [starboardFore, 8.3], [starboardFore, 9.9], [starboardFore, hi]];
    for (const [x, z] of posts) {
      const height = z === -2.7 || z === -1.9 ? 1.16 : 1.05;
      rod(result, 'Bow balustrade stanchion', [x, 0, z], [x, height, z], 0.03);
      box(result, 'Bow stanchion foot plate', [0.16, 0.025, 0.13], [x - 0.04, 0.0125, z]);
    }
    for (let i = 1; i < posts.length; i++) {
      const [x, a] = posts[i - 1], [xx, b] = posts[i];
      if (a === lowerGap && b === upperGap) continue;
      for (const y of [0.45, 0.75, 1.05]) rod(result, 'Thin bow balcony horizontal member',
        [x, y, a], [xx, y, b], 0.009, m.steel);
      box(result, 'Bow balcony toe board', x === xx ? [0.045, 0.08, b - a] : [Math.abs(xx - x), 0.08, 0.045],
        [(x + xx) / 2, 0.04, (a + b) / 2]);
      if (x !== xx || !(a < portEdge || a >= starboardEdge || a === -4.1)) continue;
      const frame = group(result, 'Open rectangular bow railing frame');
      frame.userData = { photographicRailingFrame: true, positionEstimated: true, infillUnverified: true };
      for (const y of [0.14, 0.84]) rod(frame, 'Open railing-frame horizontal', [x, y, a + 0.08], [x, y, b - 0.08], 0.018);
      for (const z of [a + 0.08, b - 0.08]) rod(frame, 'Open railing-frame upright', [x, 0.14, z], [x, 0.84, z], 0.018);
    }
    rod(result, 'Narrow raised railing frame - closure unverified', [fore, 1.16, -2.7], [fore, 1.16, -1.9]);
    for (const z of [-7.6, -4.1, -1.9, 2.6, 4.1, 9.9]) {
      const x = z < portEdge ? sideFore : z > starboardEdge ? starboardFore : fore;
      rod(result, 'Bow balustrade raking stay', [x - 0.32, 0.03, z], [x, 0.95, z], 0.022);
      box(result, 'Raking stay deck foot', [0.13, 0.025, 0.1], [x - 0.32, 0.0125, z]);
    }
  }
  function flight(parent, name, x0, x1, z, y0, y1) {
    const result = group(parent, name), count = Math.ceil((y1 - y0) / 0.2);
    result.userData = { exteriorBalconyStair: true, source, geometryEstimated: true, lowerY: y0, upperY: y1,
      from: [x0, y0, z], to: [x1, y1, z] };
    for (let i = 0; i < count; i++) {
      box(result, 'Open-riser balcony stair tread', [Math.abs(x1 - x0) / count, 0.055, 0.9],
        [THREE.MathUtils.lerp(x0, x1, (i + 0.5) / count), THREE.MathUtils.lerp(y0, y1, (i + 1) / count) - 0.0275, z], m.steel);
    }
    for (const side of [-1, 1]) {
      rod(result, 'Balcony stair stringer', [x0, y0 - 0.05, z + side * 0.45], [x1, y1 - 0.05, z + side * 0.45], 0.045);
      for (const dy of [0.55, 1.05]) rod(result, 'Balcony stair handrail',
        [x0, y0 + dy, z + side * 0.45], [x1, y1 + dy, z + side * 0.45]);
      const posts = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 1.1);
      for (let i = 0; i <= posts; i++) {
        const t = i / posts;
        const x = THREE.MathUtils.lerp(x0, x1, t), y = THREE.MathUtils.lerp(y0, y1, t);
        rod(result, 'Balcony stair rail post', [x, y, z + side * 0.45], [x, y + 1.05, z + side * 0.45]);
      }
      rod(result, 'Balcony stair handrail to landing-post return',
        [x1, y1 + 1.05, z + side * 0.45], [x1, y1 + 1.05, z + side * 0.55]);
    }
    stairs.push(result);
  }
  const a = accommodation.levels.find(level => level.data.id === 'a');
  const b = accommodation.levels.find(level => level.data.id === 'b');
  const c = accommodation.levels.find(level => level.data.id === 'c');
  const nav = accommodation.levels.find(level => level.data.id === 'nav');
  const stairInner = T.innerZ - T.clearance / 2, stairOuter = T.innerZ + T.clearance / 2;
  reshapeFloor(c, [
    [frameToLocal(S.cStarboardAftFrame), 0], [frameToLocal(S.cPortAftFrame), 0],
    [frameToLocal(S.cPortAftFrame), -S.cAftDeckHalfWidth], [frameToLocal(S.cDeckStepFrame), -S.cAftDeckHalfWidth],
    [frameToLocal(S.cDeckStepFrame), -S.cSideDeckHalfWidth], [frameToLocal(S.cWideStepFrame - 1), -stairInner],
    [frameToLocal(T.lowerHeadFrame), -stairInner],
    [frameToLocal(T.lowerHeadFrame), -stairOuter], [frameToLocal(S.cWideStepFrame), -stairOuter],
    [frameToLocal(S.cWideStepFrame), -11.1],
    [c.data.fore, -11.1], [c.data.fore, 11.1],
    [frameToLocal(S.cWideStepFrame), 11.1], [frameToLocal(S.cWideStepFrame), stairOuter],
    [frameToLocal(T.lowerHeadFrame), stairOuter], [frameToLocal(T.lowerHeadFrame), stairInner],
    [frameToLocal(S.cWideStepFrame - 1), stairInner], [frameToLocal(S.cDeckStepFrame), S.cSideDeckHalfWidth],
    [frameToLocal(S.cDeckStepFrame), S.cAftDeckHalfWidth], [frameToLocal(S.cStarboardAftFrame), S.cAftDeckHalfWidth],
  ]);
  c.group.userData.sideDeckEdgeEvidence = S.evidence;
  let bBalconyFore = b.data.fore;
  for (const level of accommodation.levels) {
    if (['nav', 'd'].includes(level.data.id)) continue;
    const detail = group(level.exterior, `${level.data.name} - photo-informed forward exterior`);
    detail.userData = { forwardHouseDetail: true, source, geometryEstimated: true };
    const transverse = level.exterior.children.filter(node => {
      const e = node.userData.endpoints;
      return e && Math.abs(e[0][0] - e[1][0]) < 1e-6 && e[0][1] < -5 && e[1][1] > 5;
    });
    const front = transverse.sort((u, v) => v.position.x - u.position.x)[0];
    if (front && ['a', 'b'].includes(level.data.id)) {
      const x = front.position.x, half = Math.abs(front.userData.endpoints[0][1]);
      const isA = level.data.id === 'a', slope = isA ? aSlope : bSlope;
      const ceiling = level.group.userData.ceilingHeightEstimated;
      if (level.data.id === 'a') {
        const { aft, fore, width } = level.data, edge = width / 2, sideFore = fore - sideSetback;
        const starboardFore = fore - starboardSetback;
        reshapeFloor(level, [[aft, -edge], [sideFore, -edge], [sideFore, portEdge], [fore, portEdge],
          [fore, starboardEdge], [starboardFore, starboardEdge], [starboardFore, edge], [aft, edge]]);
        level.group.userData.recessedDoorBalconies = true;
        bBalconyFore = x + 0.25;
        reshapeFloor(b, b.group.userData.footprintMetres.map(([px, z]) => [px === b.data.fore ? bBalconyFore : px, z]));
        b.group.userData.exteriorStairLandingFore = bBalconyFore;
      }
      front.removeFromParent(); fronts.set(level.data.id, x);
      for (const wall of [...level.walls.children]) {
        const e = wall.userData.endpoints;
        if (e && Math.abs(e[0][0] - x) < 0.2 && Math.abs(e[1][0] - x) < 0.2) wall.removeFromParent();
      }
      const openings = [];
      if (level.data.id === 'a') {
        detail.userData.aDeckFront = { ...A_DECK_FRONT };
        for (const z of [-9.7, -8.15, -6.6, -3, -1.5, 0, 1.5, 3, 6.6, 8.15, 9.7]) openings.push({ z, width: 1.18, bottom: 0.95, top: 2.05 });
        for (const z of [-A_DECK_FRONT.doorZ, A_DECK_FRONT.doorZ]) openings.push({ z, width: 1, bottom: 0, top: 2.18, door: true });
      } else if (level.data.id === 'b') {
        detail.userData.bDeckFront = { ...B_DECK_FRONT };
        for (const z of [-9.2, -8.5, -7.8, -4.3, -3.6, -2.9, 2.9, 3.6, 4.3, 7.8, 8.5, 9.2]) openings.push({ z, width: 0.46, bottom: 1.05, top: 1.73 });
        openings.push({ z: 0, width: 0.86, bottom: 0, top: 2.1, door: true });
      }
      openings.sort((u, v) => u.z - v.z);
      const facade = group(detail, 'Forward house plated window facade');
      const plate = (name, size, point) => {
        const mesh = box(facade, name, size, point);
        return rake(mesh, slope);
      };
      let end = -half;
      for (const opening of openings) {
        const lo = opening.z - opening.width / 2, hi = opening.z + opening.width / 2;
        if (lo > end) plate('Forward house pier', [0.1, ceiling, lo - end], [x, ceiling / 2, (lo + end) / 2]);
        if (opening.bottom) plate('Forward window sill plating', [0.1, opening.bottom, opening.width], [x, opening.bottom / 2, opening.z]);
        if (opening.top < ceiling) plate('Forward opening header', [0.1, ceiling - opening.top, opening.width], [x, (ceiling + opening.top) / 2, opening.z]);
        if (!opening.stair) {
          if (opening.door) recessedDoor(detail, level, x, opening);
          else {
            const pane = box(facade, 'Forward house window - true plated opening',
              [0.04, opening.top - opening.bottom, opening.width], [x + 0.01, (opening.top + opening.bottom) / 2, opening.z], m.glass);
            pane.userData = { forwardWindow: true, source, dimensionsEstimated: true };
            rake(pane, slope);
            windowFrame(detail, 'Small raised forward window frame', x, opening.z, opening.width, opening.bottom, opening.top, true, slope);
          }
        }
        end = hi;
      }
      if (end < half) plate('Forward house outer pier', [0.1, ceiling, half - end], [x, ceiling / 2, (half + end) / 2]);
      const sideWalls = level.exterior.children.filter(node => {
        const e = node.userData.endpoints;
        return e && Math.abs(e[0][1] - e[1][1]) < 1e-6 && Math.abs(Math.abs(e[0][1]) - half) < 1e-6;
      });
      const aft = Math.min(...sideWalls.flatMap(node => node.userData.endpoints.map(p => p[0])));
      if (level.data.id === 'a') {
        for (const wall of sideWalls) wall.removeFromParent();
        aSideWindows(detail, level, aft, x, half);
        aForedeckCasings(detail, x);
      } else {
        bSideWindows(detail, level, ceiling);
      }
      {
        for (const wall of level.walls.children) {
          if (!wall.userData.endpoints?.some(([px]) => px > x - 0.2)) continue;
          wall.updateMatrix();
          const geometry = wall.geometry.clone().applyMatrix4(wall.matrix), positions = geometry.attributes.position;
          for (let i = 0; i < positions.count; i++) {
            positions.setX(i, Math.min(positions.getX(i), x - slope * positions.getY(i) - 0.06));
          }
          geometry.computeVertexNormals(); wall.geometry = geometry;
          wall.position.set(0, 0, 0); wall.quaternion.identity(); wall.scale.set(1, 1, 1);
        }
      }
      const roofAft = frameToLocal(level.data.id === 'a' ? S.aAftHeadFrame : S.bWideAftHeadFrame);
      const roofFore = x - slope * ceiling;
      if (isA) {
        box(detail, 'House roof plate - exterior stairs remain forward of facade',
          [roofFore - roofAft, 0.1, half * 2], [(roofAft + roofFore) / 2, ceiling + 0.05, 0], m.white);
      } else {
        const head = frameToLocal(T.lowerHeadFrame);
        slab(detail, 'House roof plate - inner stair notches, straight outer side',
          [[roofAft, -half], [roofFore, -half], [roofFore, half], [roofAft, half],
            [roofAft, stairOuter], [head, stairOuter], [head, stairInner], [roofAft, stairInner],
            [roofAft, -stairInner], [head, -stairInner], [head, -stairOuter], [roofAft, -stairOuter]],
          ceiling + 0.1, 0.1, m.white);
      }
      if (level.data.id === 'b') {
        const crewHead = frameToLocal(S.bCrewAftHeadFrame);
        box(detail, 'Narrow crew-block roof - open side decks retained', [roofAft - crewHead, 0.16, S.innerSideHalfWidth * 2],
          [(crewHead + roofAft) / 2, ceiling + 0.08, 0]);
        const top = nav.data.y - level.data.y, bottom = ceiling;
        const screen = group(detail, 'Tall forward upper-house screening shell');
        screen.userData = { forwardHouseUpperScreen: true, source, internalVolumeUntraced: true, geometryEstimated: true };
        rake(box(screen, 'Photograph-supported tall blank upper front', [0.1, top - bottom, half * 2], [x, (top + bottom) / 2, 0]), bSlope);
        for (const side of [-1, 1]) profile(screen, 'Upper-front screening side return',
          [[c.data.fore, bottom], [x - bSlope * bottom, bottom], [x - bSlope * top, top], [c.data.fore, top]], side * half, 0.1);
        bFrontAccess(detail, x, top, half);
      }
    }
    if (front && level.data.id === 'c') {
      const x = front.position.x;
      const aft = frameToLocal(S.cServiceAftFrame), head = frameToLocal(S.cServiceAftHeadFrame);
      const ceiling = level.group.userData.ceilingHeightEstimated;
      for (const wall of [...level.exterior.children]) {
        const e = wall.userData.endpoints;
        if (!e) continue;
        if (Math.abs(e[0][1] - e[1][1]) < 1e-6) wall.removeFromParent();
        else {
          const half = S.innerSideHalfWidth;
          wall.scale.x *= half / 5.6;
          wall.userData.endpoints = e.map(([x, z]) => [x, Math.sign(z) * half]);
        }
      }
      for (const side of [-1, 1]) {
        const plating = profile(detail, 'Continuous C-deck sidewall aligned with crew body and wheelhouse',
          [[aft, 0], [x, 0], [x, ceiling], [head, ceiling]], side * S.innerSideHalfWidth, 0.1);
        plating.userData = { sideHouseWall: true, unifiedInnerSideWall: true, level: 'c', side,
          aftBaseFrame: S.cServiceAftFrame, aftHeadFrame: S.cServiceAftHeadFrame,
          source: S.evidence, dimensionsEstimated: true };
      }
      const roofOutline = [[head, -S.innerSideHalfWidth], [x, -S.innerSideHalfWidth],
        [x, S.innerSideHalfWidth], [head, S.innerSideHalfWidth]];
      const roofGeometry = new THREE.ExtrudeGeometry(
        new THREE.Shape(roofOutline.map(([x, z]) => new THREE.Vector2(x, -z))),
        { depth: 0.1, bevelEnabled: false });
      roofGeometry.rotateX(-Math.PI / 2); roofGeometry.translate(0, ceiling, 0);
      const roof = new THREE.Mesh(roofGeometry, m.white); roof.name = 'Service-house roof plate'; detail.add(roof);
      level.group.userData.serviceHouseRoofFootprint = roofOutline;
    }
    const footprint = level.group.userData.footprintMetres;
    if (level.data.id === 'a') bowBalustrade(detail, level.data.fore, level.data.fore - sideSetback,
      level.data.fore - starboardSetback, -11.1, 11.1);
    for (let i = 0; i < footprint.length; i++) {
      if (level.data.id === 'nav' && i >= 1 && i <= 5) continue;
      if (level.data.id === 'a' && i >= 1 && i <= 5) continue;
      const p = footprint[i], q = footprint[(i + 1) % footprint.length];
      const gaps = [];
      if (level === c && Math.abs(p[0] - frameToLocal(T.lowerHeadFrame)) < 1e-6
        && Math.abs(q[0] - p[0]) < 1e-6) continue;
      if (level === b && Math.abs(p[1] - q[1]) < 1e-6 && Math.abs(p[1]) === S.outerHalfWidth) {
        gaps.push([frameToLocal(S.bWideAftFrame), fronts.get('b')].map(x => (x - p[0]) / (q[0] - p[0])).sort((u, v) => u - v));
      }
      if (level.data.id === 'b' && Math.abs(p[0] - bBalconyFore) < 1e-6 && Math.abs(q[0] - bBalconyFore) < 1e-6) {
        for (const z of [-balconyStairZ, balconyStairZ]) gaps.push([(z - 0.55 - p[1]) / (q[1] - p[1]), (z + 0.55 - p[1]) / (q[1] - p[1])].sort((u, v) => u - v));
      }
      rail(detail, [p[0], 0, p[1]], [q[0], 0, q[1]], gaps);
    }
    if (level.data.id === 'a') {
      for (const z of [-balconyStairZ, balconyStairZ]) flight(detail, `${z < 0 ? 'Port' : 'Starboard'} A-to-B exterior balcony stair`,
        level.data.fore - 1.6, bBalconyFore, z, 0, b.data.y);
    }
  }
  for (const level of [a, b, c]) {
    const height = level.group.userData.ceilingHeightEstimated;
    const baseFrame = level === a ? S.aAftBaseFrame : level === b ? S.bCrewAftFrame : S.cServiceAftFrame;
    const headFrame = level === a ? S.aAftHeadFrame : level === b ? S.bCrewAftHeadFrame : S.cServiceAftHeadFrame;
    const base = frameToLocal(baseFrame), head = frameToLocal(headFrame);
    for (const wall of [...level.exterior.children]) {
      const e = wall.userData.endpoints;
      if (!e || Math.abs(e[0][0] - e[1][0]) > 1e-6) continue;
      if (level === b && Math.abs(e[0][0] - frameToLocal(S.bWideAftFrame)) < 1e-6) {
        wall.removeFromParent();
        if (Math.abs(e[0][1]) < 10) continue;
        for (const side of [-1, 1]) for (const [lo, hi] of [[S.innerSideHalfWidth, stairInner], [stairOuter, S.outerHalfWidth]]) {
          const end = box(level.exterior, 'Vertical officers-block aft return beside inner stair bay',
            [0.1, height, hi - lo], [frameToLocal(S.bWideAftFrame), height / 2, side * (lo + hi) / 2]);
          end.userData = { sideHouseReturn: true, level: 'b', side,
            aftBaseFrame: S.bWideAftFrame, aftHeadFrame: S.bWideAftFrame,
            source: S.evidence, dimensionsEstimated: true };
        }
      } else if (Math.abs(e[0][0] - base) < 1e-6) {
        rake(wall, -(head - base) / height);
        wall.userData = { ...wall.userData, sideHouseReturn: true, level: level.data.id,
          aftBaseFrame: baseFrame, aftHeadFrame: headFrame, source: S.evidence, dimensionsEstimated: true };
      }
    }
    for (const wall of level.walls.children) {
      const endpoints = wall.userData.endpoints;
      if (!endpoints) continue;
      const wide = level === b && endpoints.some(([, z]) => Math.abs(z) > S.innerSideHalfWidth + 0.05);
      const lo = wide ? frameToLocal(S.bWideAftFrame) : base;
      const hi = wide ? lo : head;
      if (endpoints.every(([x]) => x >= hi)) continue;
      wall.updateMatrix();
      const geometry = wall.geometry.clone().applyMatrix4(wall.matrix), positions = geometry.attributes.position;
      for (let i = 0; i < positions.count; i++) {
        positions.setX(i, Math.max(positions.getX(i), lo + (hi - lo) * positions.getY(i) / height));
      }
      geometry.computeVertexNormals(); wall.geometry = geometry;
      wall.position.set(0, 0, 0); wall.quaternion.identity(); wall.scale.set(1, 1, 1);
    }
  }
  const bridge = detailBridgeHouse(accommodation, {
    frameToLocal, longitudinalScale, terraceFore: fronts.get('b') - bSlope * (nav.data.y - b.data.y) + 0.05,
    helpers: { group, box, rod, rail, profile, reshapeFloor, m },
  });
  const sideAccess = detailSideAccess(accommodation, { frameToLocal, longitudinalScale, group, box, rod, rail, slab, m });
  return { fronts, stairs, source, bridge, sideAccess };
}
