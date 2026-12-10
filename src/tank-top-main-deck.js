import * as THREE from 'three';
import { MAIN_OUTLINE, BOW_FRONT as B, COFFIN as C, SPARE_STORE as S, PILOT_DOOR as P, FRAME_PITCH, frameX, xFrame, mainSurfaceBL, upperDeckBL } from './tank-top-data.js';
import { hullHalfWidth } from './tank-top-skin.js';
import { createWingServices } from './tank-top-wing-services.js';

export function createMainDeck() {
  const root = new THREE.Group(); root.name = 'Main cargo deck - 2nd deck and bow levels';
  root.userData = { source: 'TopView.HEIC / 2ND DECK, STORE DECK and original front view', cargoEmpty: true };
  const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, metalness: 0.22, ...extra });
  const cuts = [new THREE.Plane(new THREE.Vector3(0, -1, 0), 11.9),
    new THREE.Plane(new THREE.Vector3(0, -1, 0), 11.1), new THREE.Plane(new THREE.Vector3(0, -1, 0), 14.2)];
  const walls = cuts.map(plane => mat('#b2bdb2', { clippingPlanes: [plane] }));
  const m = { floor: mat('#768a80', { side: THREE.DoubleSide }), wall: walls[1], dark: mat('#263f41'),
    access: mat('#6fa4aa'), hatch: mat('#8b9b8e'), ramp: mat('#638780'), door: mat('#c4b47e'),
    tank: mat('#536f70'), exterior: mat('#c1c6b6'), rail: mat('#c0c6ae'),
    ghost: mat('#a8b8b2', { transparent: true, opacity: 0.23, depthWrite: false, side: THREE.DoubleSide }),
    cover: mat('#9eafa5', { transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide }) };
  function group(name, parent = root) {
    const result = new THREE.Group(); result.name = name; parent.add(result); return result;
  }
  const covers = group('Main-deck room inspection covers'); covers.visible = false;
  const wingServices = createWingServices(); root.add(wingServices.root);
  const bowLevels = group('Bow store and forward upper-deck platforms');
  const coffinDoors = [], hatchLeaves = [];
  let coffinExit;
  function box(name, size, position, material, parent = root) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material); mesh.name = name;
    mesh.position.set(...position); parent.add(mesh); return mesh;
  }
  function rod(name, a, b, radius, parent, material = m.access) {
    const start = new THREE.Vector3(...a), end = new THREE.Vector3(...b), delta = end.clone().sub(start);
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, delta.length(), 8), material);
    mesh.name = name; mesh.position.copy(start.add(end).multiplyScalar(0.5));
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize()); parent.add(mesh); return mesh;
  }
  const rectangle = (a, b, z0, z1) => [[frameX(a), z0], [frameX(b), z0], [frameX(b), z1], [frameX(a), z1]];
  function plate(name, points, elevation, parent, holes = [], material = m.floor) {
    const shape = new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, -z)));
    for (const hole of holes) shape.holes.push(new THREE.Path(hole.map(([x, z]) => new THREE.Vector2(x, -z))));
    let geometry = new THREE.ShapeGeometry(shape); geometry.rotateX(-Math.PI / 2);
    if (typeof elevation === 'function') {
      const source = geometry.toNonIndexed(), positions = source.attributes.position, vertices = [];
      function clip(points, boundary, sign) {
        const result = [];
        for (let i = 0; i < points.length; i++) {
          const a = points[i], b = points[(i + 1) % points.length];
          const da = (a.x - boundary) * sign, db = (b.x - boundary) * sign;
          if (da >= 0) result.push(a);
          if ((da < 0 && db > 0) || (da > 0 && db < 0)) result.push(a.clone().lerp(b, da / (da - db)));
        }
        return result;
      }
      const breaks = [43, 104, 116, 194, 203, 224, 244];
      for (let i = 0; i < positions.count; i += 3) {
        const triangle = [0, 1, 2].map(j => new THREE.Vector3().fromBufferAttribute(positions, i + j));
        for (let j = 1; j < breaks.length; j++) {
          const polygon = clip(clip(triangle, frameX(breaks[j - 1]), 1), frameX(breaks[j]), -1);
          for (let k = 1; k + 1 < polygon.length; k++) {
            for (const point of [polygon[0], polygon[k], polygon[k + 1]]) vertices.push(point.x, 0, point.z);
          }
        }
      }
      geometry.dispose(); source.dispose();
      geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    }
    const p = geometry.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, typeof elevation === 'function' ? elevation(xFrame(p.getX(i))) : elevation);
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, material); mesh.name = name; parent.add(mesh); return mesh;
  }
  function wall(name, a, b, base, top, parent, entry, material) {
    const result = group(name, parent);
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]), height = top - base;
    result.position.set((a[0] + b[0]) / 2, base, (a[1] + b[1]) / 2);
    result.rotation.y = -Math.atan2(b[1] - a[1], b[0] - a[0]);
    const paint = material ?? (base > 11 ? walls[2] : base > 9.2 ? walls[0] : walls[1]);
    if (!entry) {
      box('Enclosed steel wall', [length, height, 0.1], [0, height / 2, 0], paint, result);
      return result;
    }
    const { center = 0, width = 0.8, doorHeight = 1.9, sill = 0 } = entry;
    const low = center - width / 2, high = center + width / 2;
    for (const [left, right] of [[-length / 2, low], [high, length / 2]]) {
      box('Personnel-entry jamb', [right - left, height, 0.1], [(left + right) / 2, height / 2, 0], paint, result);
    }
    if (sill > 0) box('Solid bulkhead below raised personnel entry', [width, sill, 0.1], [center, sill / 2, 0], paint, result);
    box('Personnel-entry header', [width, height - sill - doorHeight, 0.1],
      [center, (height + sill + doorHeight) / 2, 0], paint, result);
    const hinge = group('Hinged personnel door', result); hinge.position.set(low, sill, -0.1);
    box('Personnel door leaf', [width, doorHeight, 0.07], [width / 2, doorHeight / 2, 0], m.door, hinge);
    const setOpen = value => { hinge.rotation.y = value ? -Math.PI * 0.48 : 0; result.userData.open = value; };
    result.userData = { clearWidth: width, clearHeight: doorHeight, sillBL: base + sill, dimensionsEstimated: true };
    setOpen(entry.open ?? true);
    if (entry.coffin) coffinDoors.push({ root: result, setOpen });
    return result;
  }
  const widthAt = frame => Math.max(0.02, Math.min(
    hullHalfWidth(frame, mainSurfaceBL(frame)) - 0.16,
    (() => {
      for (let i = 1; i < MAIN_OUTLINE.length; i++) {
        const [a, aw] = MAIN_OUTLINE[i - 1], [b, bw] = MAIN_OUTLINE[i];
        if (frame <= b) return THREE.MathUtils.lerp(aw, bw, (frame - a) / (b - a));
      }
      return MAIN_OUTLINE.at(-1)[1];
    })(),
  ));
  const pilotAft = P.frame - P.width / 2 / FRAME_PITCH, pilotFore = P.frame + P.width / 2 / FRAME_PITCH;
  const frames = [...new Set([...MAIN_OUTLINE.map(([f]) => f), pilotAft, pilotFore,
    131, 140, 170, 175.2, 176.8, 217.8, 220.8, 224])].sort((a, b) => a - b);
  const outline = [...frames.map(f => [frameX(f), -widthAt(f)]), ...frames.toReversed().map(f => [frameX(f), widthAt(f)])];
  const hatchAft = S.hatchFrame - S.hatchLength / 2 / FRAME_PITCH, hatchFore = S.hatchFrame + S.hatchLength / 2 / FRAME_PITCH;
  const spareHatchOpening = rectangle(hatchAft, hatchFore, S.hatchZ - S.hatchWidth / 2, S.hatchZ + S.hatchWidth / 2);
  const deckFloor = plate('Main cargo floor - 9600 / 8600 / 8900 BL', outline, mainSurfaceBL, root,
    [rectangle(140, 170, -7, -0.35), spareHatchOpening]);
  const liftCovers = group('Normally closed main-deck folding lift hatches');
  for (let i = 0; i < 6; i++) {
    const a = 140 + i * 5, b = a + 5;
    const leaf = box('Main-deck lift hatch leaf', [frameX(b) - frameX(a), 0.075, 6.65],
      [(frameX(a) + frameX(b)) / 2, mainSurfaceBL(150) - 0.0375, -3.675], m.hatch, liftCovers);
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(leaf.geometry),
      new THREE.LineBasicMaterial({ color: '#596c62' }));
    edges.name = 'Flush-cover panel joints'; leaf.add(edges); hatchLeaves.push(leaf);
  }
  function setLiftOpen(open) {
    for (let i = 0; i < hatchLeaves.length; i++) {
      const leaf = hatchLeaves[i];
      leaf.rotation.x = open ? Math.PI / 2 : 0;
      leaf.position.z = open ? -7.18 - i * 0.09 : -3.675;
      leaf.position.y = open ? mainSurfaceBL(150) + 3.325 : mainSurfaceBL(150) - 0.0375;
    }
    liftCovers.userData.open = open;
  }
  setLiftOpen(false);
  for (const side of [-1, 1]) {
    for (let i = 1; i < frames.length; i++) {
      const a = frames[i - 1], b = frames[i];
      if (a >= 224) continue;
      const ax = frameX(a), bx = frameX(b), az = side * widthAt(a), bz = side * widthAt(b);
      const length = Math.hypot(bx - ax, bz - az);
      const pilotOpening = a >= pilotAft - 1e-6 && b <= pilotFore + 1e-6;
      for (const [bottom, top] of pilotOpening ? [[0, P.sill], [P.sill + P.height, null]] : [[0, null]]) {
        const shape = new THREE.Shape([new THREE.Vector2(-length / 2, mainSurfaceBL(a) + bottom),
          new THREE.Vector2(length / 2, mainSurfaceBL(b) + bottom),
          new THREE.Vector2(length / 2, top === null ? upperDeckBL(b) - 0.3 : mainSurfaceBL(b) + top),
          new THREE.Vector2(-length / 2, top === null ? upperDeckBL(a) - 0.3 : mainSurfaceBL(a) + top)]);
        const geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.1, bevelEnabled: false }); geometry.translate(0, 0, -0.05);
        const mesh = new THREE.Mesh(geometry, a < 104 ? walls[0] : walls[1]);
        mesh.name = 'Main cargo side boundary - matching floor and ceiling profiles';
        mesh.position.set((ax + bx) / 2, 0, (az + bz) / 2); mesh.rotation.y = -Math.atan2(bz - az, bx - ax); root.add(mesh);
      }
    }
  }
  const pilotDoors = group('Paired closed WT pilot doors - 2nd deck');
  const pilotVestibules = group('Recessed pilot-door vestibules and adjacent stairs');
  for (const side of [-1, 1]) {
    const door = group(`${side < 0 ? 'Port' : 'Starboard'} WT pilot door`, pilotDoors);
    const floor = mainSurfaceBL(P.frame), outer = hullHalfWidth(P.frame, floor + P.sill + P.height / 2) + 0.04;
    const inner = widthAt(P.frame), depth = outer - inner;
    door.position.set(frameX(P.frame), floor + P.sill, side * outer);
    door.rotation.y = side < 0 ? Math.PI : 0;
    door.userData = { pilotDoor: true, side: side < 0 ? 'port' : 'starboard', closed: true,
      printedCallout: 'WT PILOT DOOR 1650 x 810 P&S', height: P.height, width: P.width,
      orientationInferred: true, frameScaled: true };
    box('Closed watertight pilot door leaf', [P.width, P.height, 0.06], [0, P.height / 2, 0], m.door, door);
    for (const x of [-P.width / 2 - 0.04, P.width / 2 + 0.04]) {
      box('Pilot door reveal jamb', [0.08, P.height + 0.16, depth],
        [x, P.height / 2, -depth / 2], m.exterior, door);
      for (const y of [0.25, P.height / 2, P.height - 0.25]) {
        box('Pilot door securing dog', [0.15, 0.04, 0.06], [x, y, 0.065], m.dark, door);
      }
    }
    for (const y of [-0.04, P.height + 0.04]) box('Pilot door reveal header / sill',
      [P.width, 0.08, depth], [0, y, -depth / 2], m.exterior, door);
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.016, 6, 16), m.rail);
    wheel.name = 'Pilot door handwheel'; wheel.position.set(0.16, 0.9, 0.07); door.add(wheel);
    rod('Pilot door handwheel spoke', [0.05, 0.9, 0.07], [0.27, 0.9, 0.07], 0.012, door, m.rail);
    rod('Pilot door handwheel spoke', [0.16, 0.79, 0.07], [0.16, 1.01, 0.07], 0.012, door, m.rail);
    const vestibule = group(`${side < 0 ? 'Port' : 'Starboard'} pilot-door vestibule`, pilotVestibules);
    vestibule.userData = { pilotVestibule: true, side: door.userData.side, entryRequiresTurn: true,
      layoutUserSpecified: true, dimensionsEstimated: true };
    const center = frameX(P.frame), aft = center - 1.2, fore = center + 1.2;
    const innerZ = side * (inner - 1.1), outerZ = side * inner;
    const aftBL = mainSurfaceBL(xFrame(aft)), foreBL = mainSurfaceBL(xFrame(fore));
    wall('Pilot vestibule facing bulkhead - no straight-through cargo entry', [aft, innerZ], [fore, innerZ],
      foreBL, aftBL + 2.3, vestibule, null, m.exterior);
    for (const x of [aft, fore]) {
      const base = mainSurfaceBL(xFrame(x));
      const exit = wall('Pilot vestibule open side passage', [x, Math.min(innerZ, outerZ)],
        [x, Math.max(innerZ, outerZ)], base, base + 2.3, vestibule, { width: 0.8, doorHeight: 1.95 }, m.exterior);
      exit.getObjectByName('Hinged personnel door').removeFromParent();
    }
    plate('Pilot vestibule inspection cover', [[aft, innerZ], [fore, innerZ], [fore, outerZ], [aft, outerZ]],
      f => mainSurfaceBL(f) + 2.3, covers, [], m.cover);
    const stairs = group(`${side < 0 ? 'Port' : 'Starboard'} stairs beside pilot-door vestibule`, vestibule);
    stairs.userData = { nearbyPilotStairs: true, positionScaled: true, flightIllustrative: true,
      destinationUnverified: true, source: '2ND DECK nearby stair symbols; flight height and termination not established' };
    const startX = fore + 0.4, run = 1.25, rise = 0.9, stairZ = side * (inner - 0.43);
    const stairBL = mainSurfaceBL(xFrame(startX)), endX = startX + run;
    for (let i = 0; i < 6; i++) box('Pilot-side stair tread', [run / 6, 0.055, 0.72],
      [startX + run * (i + 0.5) / 6, stairBL + rise * (i + 1) / 6, stairZ], m.access, stairs);
    for (const z of [stairZ - 0.34, stairZ + 0.34]) {
      rod('Pilot-side stair stringer', [startX, stairBL, z], [endX, stairBL + rise, z], 0.035, stairs, m.access);
      rod('Pilot-side stair handrail', [startX, stairBL + 1, z], [endX, stairBL + rise + 1, z], 0.022, stairs, m.rail);
      for (const [x, y] of [[startX, stairBL], [endX, stairBL + rise]]) {
        rod('Pilot-side stair rail post', [x, y, z], [x, y + 1, z], 0.022, stairs, m.rail);
      }
    }
    box('Pilot-side stair landing - termination unverified', [0.6, 0.07, 0.72],
      [endX + 0.3, stairBL + rise - 0.035, stairZ], m.access, stairs);
  }

  const ramp = group('Port vehicle ramp from main deck toward upper deck');
  ramp.userData = { aftFrame: 65, foreFrame: 131, source: 'Main and upper deck ramp footprints', structureInferred: true };
  const rampBL = f => THREE.MathUtils.lerp(mainSurfaceBL(65), upperDeckBL(131), (f - 65) / 66);
  plate('Inclined vehicle ramp surface', rectangle(65, 131, -9.6, -2.3), rampBL, ramp, [], m.ramp);
  for (const z of [-9.6, -2.3]) rod('Ramp edge rail', [frameX(65), rampBL(65) + 0.75, z],
    [frameX(131), rampBL(131) + 0.75, z], 0.04, ramp, m.rail);
  const casings = group('Port machinery casings below the inclined ramp');
  for (const [a, b, name] of [[74, 83, 'Machinery casing aft'], [83, 86, 'Plan-labelled small tanks casing'],
    [86, 99, 'Machinery casing forward'], [99, 104, 'Incinerator enclosure']]) {
    const points = [new THREE.Vector2(frameX(a), 9.6), new THREE.Vector2(frameX(b), 9.6),
      new THREE.Vector2(frameX(b), rampBL(b) - 0.28), new THREE.Vector2(frameX(a), rampBL(a) - 0.28)];
    const geometry = new THREE.ExtrudeGeometry(new THREE.Shape(points), { depth: 6.2, bevelEnabled: false });
    const mesh = new THREE.Mesh(geometry, walls[0]); mesh.position.z = -9.3; mesh.name = name;
    mesh.userData = { source: '2ND DECK port-side casing outlines', heightInferredToClearRamp: true }; casings.add(mesh);
  }
  const spareStore = group('Under-ramp spare propeller-blade store - user identified');
  spareStore.userData = { userIdentified: true, exactBoundaryUnverified: true, doorPositionUnverified: true, spareBladeCountUnverified: true,
    userSpecifiedBladeCount: 2, entrySide: 'outboard passage', hatchEvidence: '2ND DECK EM. ESCAPE FROM AFT PART OF LOWER CARGO SPACE, beside incinerator near frame 104' };
  const spareWall = mat('#9eafa5', { transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide });
  const storeTop = f => rampBL(f) - 0.22, entryFrame = 107, entryX = frameX(entryFrame);
  const storeXA = frameX(S.aftFrame), storeXB = frameX(S.foreFrame);
  function storeSide(z, entrance = false) {
    const shape = new THREE.Shape([new THREE.Vector2(storeXA, mainSurfaceBL(S.aftFrame)),
      new THREE.Vector2(storeXB, mainSurfaceBL(S.foreFrame)), new THREE.Vector2(storeXB, storeTop(S.foreFrame)),
      new THREE.Vector2(storeXA, storeTop(S.aftFrame))]);
    if (entrance) {
      const aftSill = mainSurfaceBL(105.1) + 0.08, foreSill = mainSurfaceBL(entryFrame) + 0.08;
      shape.holes.push(new THREE.Path([new THREE.Vector2(frameX(105.1), aftSill), new THREE.Vector2(entryX, foreSill),
        new THREE.Vector2(entryX, foreSill + 2.1), new THREE.Vector2(frameX(105.1), aftSill + 2.1)]));
    }
    const geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.09, bevelEnabled: false }); geometry.translate(0, 0, z - 0.045);
    const mesh = new THREE.Mesh(geometry, spareWall);
    mesh.name = entrance ? 'Spare store outboard wall - pilot-side entrance recess' : 'Spare store inboard wall - closed';
    spareStore.add(mesh);
  }
  storeSide(S.portZ, true); storeSide(S.innerZ);
  const spareStoreDoor = wall('Spare-blade room forward-entered door beside pilot recess',
    [entryX, S.portZ], [entryX, S.portZ + 1.2], mainSurfaceBL(entryFrame), storeTop(entryFrame),
    spareStore, { width: 0.8, doorHeight: 1.9, sill: 0.12 }, spareWall);
  spareStoreDoor.userData.entryDirection = 'forward';
  spareStoreDoor.userData.positionUserSpecified = true;
  const spareDoorHinge = spareStoreDoor.getObjectByName('Hinged personnel door');
  spareDoorHinge.position.x = 0.4;
  spareDoorHinge.getObjectByName('Personnel door leaf').position.x = -0.4;
  for (const f of [S.aftFrame, S.foreFrame]) wall('Spare store transverse boundary', [frameX(f), S.portZ],
    [frameX(f), S.innerZ], mainSurfaceBL(f), storeTop(f), spareStore, null, spareWall);
  plate('Spare store overhead follows ramp underside', rectangle(S.aftFrame, S.foreFrame, S.portZ, S.innerZ),
    storeTop, covers, [], m.cover);
  const spareBlades = group('Two upright wall-mounted spare blades - user specified', spareStore);
  const bronze = mat('#a69c72', { metalness: 0.65 });
  for (const f of [108, 110]) {
    const x = frameX(f), base = mainSurfaceBL(f), z = S.portZ + 0.18;
    const blade = new THREE.Shape();
    blade.moveTo(0, -0.22); blade.bezierCurveTo(0.65, -0.28, 1.25, -0.95, 1.85, -0.6);
    blade.bezierCurveTo(2.15, -0.2, 1.65, 0.48, 1.1, 0.48); blade.lineTo(0, 0.22); blade.closePath();
    const geometry = new THREE.ExtrudeGeometry(blade, { depth: 0.12, bevelEnabled: false }); geometry.rotateZ(Math.PI / 2);
    const mesh = new THREE.Mesh(geometry, bronze); mesh.name = 'Spare propeller blade - illustrative, not surveyed';
    mesh.position.set(x, base + 0.5, z);
    mesh.userData = { storedEquipment: true, notCargo: true, geometryEstimated: true, uprightWallMounted: true }; spareBlades.add(mesh);
    for (const dy of [0.65, 1.8]) {
      box('Spare blade wall bracket', [0.75, 0.08, 0.32], [x + 0.12, base + dy, S.portZ + 0.16], m.tank, spareBlades);
      box('Spare blade retaining strap', [0.55, 0.055, 0.035], [x + 0.12, base + dy + 0.08, S.portZ + 0.34], m.rail, spareBlades);
    }
  }
  const spareStoreHatch = group('Under-ramp hatch to aft lower cargo - dimensions inferred', spareStore);
  spareStoreHatch.userData = { lowerCargoConnection: true, frame: S.hatchFrame, lengthEstimated: S.hatchLength,
    widthEstimated: S.hatchWidth, open: false };
  const hatchHinge = group('Under-ramp hatch hinge', spareStoreHatch);
  hatchHinge.position.set(frameX(hatchAft), mainSurfaceBL(hatchAft), S.hatchZ);
  const hatchCover = plate('Under-ramp hinged hatch cover', spareHatchOpening, mainSurfaceBL, hatchHinge, [], m.hatch);
  hatchCover.geometry.translate(-hatchHinge.position.x, -hatchHinge.position.y, -S.hatchZ);
  function setSpareHatchOpen(value) {
    hatchHinge.rotation.z = value ? Math.PI / 2 : 0;
    spareStoreHatch.userData.open = value;
  }
  setSpareHatchOpen(false);
  const hatchGuard = group('Three-sided lower-cargo hatch guardrail', spareStore);
  hatchGuard.userData = { illustrative: true, ladderEntrySide: 'forward', height: 1.05 };
  const guardAft = frameX(hatchAft) - 0.04, guardFore = frameX(hatchFore) + 0.18;
  const guardPort = S.hatchZ - S.hatchWidth / 2 - 0.18, guardInner = S.hatchZ + S.hatchWidth / 2 + 0.18;
  for (const x of [guardAft, guardFore]) for (const z of [guardPort, guardInner]) {
    const base = mainSurfaceBL(xFrame(x));
    rod('Hatch guardrail stanchion', [x, base, z], [x, base + 1.05, z], 0.025, hatchGuard, m.rail);
  }
  for (const height of [0.52, 1.05]) {
    for (const z of [guardPort, guardInner]) rod('Hatch longitudinal guardrail',
      [guardAft, mainSurfaceBL(xFrame(guardAft)) + height, z],
      [guardFore, mainSurfaceBL(xFrame(guardFore)) + height, z], 0.022, hatchGuard, m.rail);
    rod('Hatch aft guardrail', [guardAft, mainSurfaceBL(xFrame(guardAft)) + height, guardPort],
      [guardAft, mainSurfaceBL(xFrame(guardAft)) + height, guardInner], 0.022, hatchGuard, m.rail);
  }
  const accessX = frameX(104.5), ladderBottom = mainSurfaceBL(104.5) - 0.4;
  for (const dx of [-0.24, 0.24]) rod('Under-ramp ladder continuation stile',
    [accessX + dx, ladderBottom, S.hatchZ], [accessX + dx, mainSurfaceBL(S.hatchFrame) + 1, S.hatchZ], 0.032, spareStore);
  for (let y = ladderBottom + 0.15; y < mainSurfaceBL(S.hatchFrame); y += 0.28) rod('Under-ramp ladder continuation rung',
    [accessX - 0.24, y, S.hatchZ], [accessX + 0.24, y, S.hatchZ], 0.022, spareStore);
  for (const [a, b, z0, z1, label] of [[45, 50, -10.3, -8.5, 'Aft office'],
    [50, 54, -10.3, -8.5, 'Ballast-control station'], [45, 54, 8.5, 10.3, 'Aft hydraulic compartment']]) {
    const level = mainSurfaceBL(a), top = level + 2.5;
    wall(`${label} inner wall`, [frameX(a), z0 < 0 ? z1 : z0], [frameX(b), z0 < 0 ? z1 : z0], level, top, root, {});
    for (const f of [a, b]) wall(`${label} end`, [frameX(f), z0], [frameX(f), z1], level, top, root);
  }
  for (const side of [-1, 1]) {
    for (const f of [56, 59, 62, 66, 69, 72, 78, 84, 90, 96, 110, 131, 175, 194, 215]) {
      const z = side * (widthAt(f) - 0.55), y = mainSurfaceBL(f) + 0.012;
      const hatch = box('Closed WT access cover - size/position scaled', [1.1, 0.025, 0.7],
        [frameX(f), y, z], m.hatch);
      hatch.userData = { closed: true, dimensionsEstimated: true };
    }
  }
  const engineHatch = box('Closed WT engine access hatch 7120 × 3480', [7.12, 0.04, 3.48],
    [frameX(92), mainSurfaceBL(92) + 0.022, 5.2], m.hatch);
  engineHatch.userData = { widthPrinted: 7.12, depthPrinted: 3.48, closed: true };
  box('Closed WT engine access hatch 1730 x 1990', [1.73, 0.04, 1.99],
    [frameX(87), mainSurfaceBL(87) + 0.022, 5.2], m.hatch).userData = {
    lengthPrinted: 1.73, widthPrinted: 1.99, closed: true, positionScaled: true,
  };

  const mainBow = group('Main-deck bow chambers');
  const hydraulic = group('Hydraulic power-pack room', mainBow);
  hydraulic.userData = { functionPrinted: true, floorBL: 8.9 };
  wall('Hydraulic-room aft entry', [frameX(221), -2.2], [frameX(221), 2.2], 8.9, 11.7, hydraulic, { center: 0.8 });
  for (const z of [-2.2, 2.2]) wall('Hydraulic-room side', [frameX(221), z], [frameX(224), z], 8.9, 11.7, hydraulic);
  wall('Hydraulic-room forward boundary', [frameX(224), -2.2], [frameX(224), 2.2], 8.9, 11.7, hydraulic);
  plate('Hydraulic-room cover', rectangle(221, 224, -2.2, 2.2), 11.7, covers, [], m.cover);
  box('Hydraulic power-pack equipment envelope - schematic', [1, 0.9, 1.2], [frameX(222.5), 9.35, -0.7], m.tank, hydraulic);
  for (const side of [-1, 1]) {
    const a = side < 0 ? -6.6 : 2.2, b = side < 0 ? -2.2 : 6.6;
    wall('Bow side-bay aft personnel entry', [frameX(221), a], [frameX(221), b], 8.9, 11.7, mainBow,
      { center: side < 0 ? 1.1 : 0 });
    wall('Bow side-bay forward personnel entry', [frameX(224), a], [frameX(224), b], 8.9, 11.7, mainBow,
      { center: side < 0 ? -1.1 : 1.1 });
    wall('Bow side-bay outer boundary', [frameX(221), side * 6.6], [frameX(224), side * 6.6], 8.9, 11.7, mainBow);
  }
  const store = group('Bow store deck - 12000 above BL', bowLevels);
  store.userData = { source: 'STORE DECK inset', floorBL: 12 };
  const storeFrames = [221, 224, 230, 236, 240];
  const storeWidths = storeFrames.map(f => Math.max(0.03, hullHalfWidth(f, 12) - 0.18));
  const storeOutline = [...storeFrames.map((f, i) => [frameX(f), -storeWidths[i]]),
    ...storeFrames.toReversed().map(f => [frameX(f), storeWidths[storeFrames.indexOf(f)]])];
  const stairHole = rectangle(224.8, 226, -5, -1.3);
  const storeFloor = plate('Bow intermediate store floor - not an extra cargo deck', storeOutline, 12, store,
    [stairHole, rectangle(C.aftFrame + 0.08, C.foreFrame - 0.08, C.portZ + 0.08, C.innerZ - 0.08),
      rectangle(225.5 - 0.8 / FRAME_PITCH, 225.5 + 0.8 / FRAME_PITCH, -0.725, 0.725)]);
  const paint = group('Starboard paint room', store);
  paint.userData = { functionPrinted: true, floorBL: 12 };
  wall('Paint-room entry', [frameX(224), 2.6], [frameX(224), 6.1], 12, 15, paint, {});
  for (const z of [2.6, 6.1]) wall('Paint-room side', [frameX(224), z], [frameX(228), z], 12, 15, paint);
  wall('Paint-room forward end', [frameX(228), 2.6], [frameX(228), 6.1], 12, 15, paint);
  const chainTrunks = group('Bow chain-pipe / locker trunks - interpreted circular plan features', store);
  chainTrunks.userData = { source: 'Paired circular features on STORE DECK', functionInterpreted: true, heightEstimated: true };
  for (const side of [-1, 1]) {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 2.7, 24, 1, true),
      mat('#536f70', { side: THREE.DoubleSide }));
    trunk.name = 'Open interpreted chain pipe from upper working deck';
    trunk.position.set(frameX(231), 14.65, side * 1.8); chainTrunks.add(trunk);
    const bin = group('Interpreted chain-storage bin - function unverified', chainTrunks);
    bin.userData = { chainBinInterpreted: true, notPrintedLockerIdentification: true, dimensionsEstimated: true };
    const x = frameX(231), z = side * 1.8;
    box('Chain-bin bottom', [2.1, 0.1, 2], [x, 12.05, z], m.tank, bin);
    for (const dx of [-1.05, 1.05]) box('Chain-bin end wall', [0.07, 1.2, 2], [x + dx, 12.6, z], m.ghost, bin);
    for (const dz of [-1, 1]) box('Chain-bin side wall', [2.1, 1.2, 0.07], [x, 12.6, z + dz], m.ghost, bin);
    const chainPaint = mat('#454f47', { metalness: 0.45 });
    for (let i = 0; i < 21; i++) {
      const link = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.02, 5, 8), chainPaint);
      link.name = 'Illustrative chain descending into storage'; link.position.set(x, 13.3 + i * 0.13, z);
      if (i % 2) link.rotation.y = Math.PI / 2; bin.add(link);
    }
    for (let i = 0; i < 54; i++) {
      const angle = i * Math.PI / 9, radius = 0.3 + 0.09 * Math.floor(i / 18);
      const link = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.02, 5, 8), chainPaint);
      link.name = 'Illustrative stored chain coil';
      link.position.set(x + Math.cos(angle) * radius, 12.2 + i * 0.015, z + Math.sin(angle) * radius);
      link.rotation.x = i % 2 ? Math.PI / 2 : 0; link.rotation.y = -angle; bin.add(link);
    }
  }
  const storeHatch = group('Store-deck bolted access hatch - 1600 x 1450, coaming 100', store);
  storeHatch.userData = { dimensionsPrinted: true, length: 1.6, width: 1.45, coaming: 0.1, closed: true };
  for (const side of [-1, 1]) {
    box('Store hatch coaming side', [1.7, 0.1, 0.05], [frameX(225.5), 12.05, side * 0.75], m.dark, storeHatch);
    box('Store hatch coaming end', [0.05, 0.1, 1.45], [frameX(225.5) + side * 0.825, 12.05, 0], m.dark, storeHatch);
  }
  const storeHatchLid = group('Store hatch lid - inspection removal only', storeHatch);
  box('Closed store hatch cover', [1.6, 0.045, 1.45], [frameX(225.5), 12.1225, 0], m.hatch, storeHatchLid);
  for (const dx of [-0.65, 0, 0.65]) for (const dz of [-0.6, 0.6]) {
    box('Store hatch securing dog', [0.09, 0.04, 0.06], [frameX(225.5) + dx, 12.165, dz], m.rail, storeHatchLid);
  }
  for (const z of [-4.7, -2.4, 2.4, 4.7, 7]) {
    box('Unlabelled enclosed aft store-deck bay', [1.8, 1.5, 1.9],
      [frameX(222.3), 12.75, z], m.tank, store).userData = { functionUnknown: true, heightEstimated: true };
  }
  const stairX = frameX(225.4), steps = 15;
  for (let i = 0; i < steps; i++) {
    box('Main-to-store steel stair tread - inferred', [0.8, 0.055, 3.7 / steps + 0.02],
      [stairX, 8.9 + 3.1 * (i + 1) / steps, -5 + 3.7 * (i + 0.5) / steps], m.access, mainBow);
  }
  for (const dx of [-0.4, 0.4]) {
    rod('Bow-store stair handrail', [stairX + dx, 9.8, -5], [stairX + dx, 12.9, -1.3], 0.025, mainBow, m.rail);
    rod('Bow-store stair stringer', [stairX + dx, 8.86, -5], [stairX + dx, 11.96, -1.3], 0.055, mainBow);
  }
  const storeStairGuard = group('Bow-store stair aperture guardrails', store);
  for (const dx of [-0.6, 0.6]) {
    for (const z of [-5, -3.2, -1.3]) rod('Store stair aperture guard stanchion',
      [stairX + dx, 12, z], [stairX + dx, 12.95, z], 0.022, storeStairGuard, m.rail);
    for (const y of [12.5, 12.95]) rod('Store stair aperture longitudinal guard',
      [stairX + dx, y, -5], [stairX + dx, y, -1.3], 0.022, storeStairGuard, m.rail);
  }
  for (const y of [12.5, 12.95]) rod('Store stair aperture far-end guard',
    [stairX - 0.6, y, -5], [stairX + 0.6, y, -5], 0.022, storeStairGuard, m.rail);
  const searchlight = group('Possible Suez searchlight at forepeak - partly clipped callout', store);
  searchlight.userData = { calloutPartlyClipped: true, identificationTentative: true, detailAndPositionEstimated: true };
  box('Forepeak hinged flush hatch - closed', [0.9, 0.045, 0.8], [frameX(238), 12.0225, 0], m.hatch, searchlight);
  box('Searchlight pedestal', [0.3, 0.55, 0.3], [frameX(238), 12.32, 0], m.tank, searchlight);
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.2, 0.35, 20), m.tank);
  lamp.name = 'Tentative Suez searchlight housing'; lamp.rotation.z = -Math.PI / 2;
  lamp.position.set(frameX(238), 12.8, 0); searchlight.add(lamp);
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.215, 20), mat('#a8c0b9', { metalness: 0.4 }));
  lens.name = 'Searchlight lens'; lens.rotation.y = Math.PI / 2; lens.position.set(frameX(238) + 0.18, 12.8, 0); searchlight.add(lens);

  const coffin = group('Port bow coffin - provisional enclosed ladder chamber');
  coffin.userData = { structuralChamber: true, userDescribed: true, exactAlignmentUnverified: true,
    lowerBL: mainSurfaceBL(C.aftFrame) + C.entryRise, cargoFloorBL: mainSurfaceBL(C.aftFrame),
    entryRiseEstimated: C.entryRise, recessedBehindBulkhead: true,
    upperBL: C.topBL, exteriorExitAdjacentToGrilles: true };
  const base = coffin.userData.lowerBL, xa = frameX(C.aftFrame), xb = frameX(C.foreFrame);
  const ladderFrame = (C.aftFrame + C.foreFrame) / 2, ladderX = frameX(ladderFrame);
  plate('Ladder-chamber floor', rectangle(C.aftFrame, C.foreFrame, C.portZ, C.innerZ), base, coffin);
  wall('Coffin shaft forward end - ghosted inspection wall', [xb, C.portZ], [xb, C.innerZ], base, 16, coffin, null, m.ghost);
  wall('Coffin outboard shaft wall', [xa, C.portZ], [xb, C.portZ], base, 16, coffin, null, m.ghost);
  wall('Coffin inboard shaft wall', [xa, C.innerZ], [xb, C.innerZ], base, 16, coffin, null, m.ghost);
  const doorZ = (C.portZ + C.innerZ) / 2, cargoBL = coffin.userData.cargoFloorBL;
  const lowerDoor = wall('Coffin main-deck personnel entrance', [xa, C.portZ], [xa, C.innerZ], cargoBL, 16, coffin,
    { width: C.doorWidth, doorHeight: C.doorHeight, sill: C.entryRise, coffin: true, open: false }, m.exterior);
  lowerDoor.userData.bulkheadFrame = C.aftFrame;
  for (const side of [-1, 1]) {
    if (side > 0) wall('Starboard forward cargo bulkhead wing', [xa, 6.6], [xa, widthAt(C.aftFrame)], cargoBL, 16, mainBow);
    else if (widthAt(C.aftFrame) > -C.portZ) {
      wall('Port forward cargo bulkhead return', [xa, -widthAt(C.aftFrame)], [xa, C.portZ], cargoBL, 16, mainBow);
    }
  }
  const approach = group('Middle cargo approach stair along forward bulkhead', coffin);
  approach.userData = { estimatedRise: C.entryRise, alongBulkhead: true, treads: 8, clearWidth: 0.85 };
  const approachX = xa - 0.6, stairStartZ = doorZ + 3.3, stairEndZ = doorZ + 0.9;
  for (let i = 0; i < 8; i++) {
    box('Raised coffin approach stair tread', [0.85, 0.06, 0.3],
      [approachX, cargoBL + C.entryRise * (i + 1) / 8 - 0.03, stairStartZ - 0.3 * (i + 0.5)], m.access, approach);
  }
  for (const dx of [-0.425, 0.425]) {
    rod('Coffin approach stair stringer', [approachX + dx, cargoBL - 0.03, stairStartZ],
      [approachX + dx, base - 0.03, stairEndZ], 0.055, approach);
    rod('Coffin approach stair handrail', [approachX + dx, cargoBL + 0.95, stairStartZ],
      [approachX + dx, base + 0.95, stairEndZ], 0.025, approach, m.rail);
    for (const t of [0, 0.5, 1]) {
      const z = THREE.MathUtils.lerp(stairStartZ, stairEndZ, t), y = cargoBL + C.entryRise * t;
      rod('Coffin approach handrail post', [approachX + dx, y, z], [approachX + dx, y + 0.95, z], 0.025, approach, m.rail);
    }
  }
  box('Raised coffin doorway landing', [1.1, 0.08, 1.5], [xa - 0.55, base - 0.04, doorZ + 0.15], m.access, approach);
  rod('Raised landing outer handrail', [xa - 1.075, base + 0.95, doorZ - 0.6],
    [xa - 1.075, base + 0.95, stairEndZ], 0.025, approach, m.rail);
  rod('Raised landing end handrail', [xa - 1.075, base + 0.95, doorZ - 0.6],
    [xa - 0.1, base + 0.95, doorZ - 0.6], 0.025, approach, m.rail);
  const ladderZ = C.portZ + 0.23;
  for (const dx of [-0.25, 0.25]) rod('Vertical coffin ladder stile', [ladderX + dx, base + 0.08, ladderZ],
    [ladderX + dx, 16.9, ladderZ], 0.03, coffin);
  for (let y = base + 0.28; y < 16; y += 0.28) rod('Vertical coffin ladder rung',
    [ladderX - 0.25, y, ladderZ], [ladderX + 0.25, y, ladderZ], 0.022, coffin);
  const frontX = frameX(B.grilleFrame), sideX = frontX - B.sideSetback;
  const starboardSideX = frontX - B.starboardSetback;
  const portEdge = B.grilleCenterZ - B.grilleHalfWidth, starboardEdge = B.grilleCenterZ + B.grilleHalfWidth;
  const walkBL = B.walkwayBL, panelTop = B.grilleTopBL, landingBL = B.stairLandingBL;
  const landingOutline = [[xa, -11.1], [sideX, -11.1], [sideX, portEdge],
    [xb, portEdge], [xb, C.innerZ], [xa, C.innerZ]];
  plate('Coffin upper landing with ladder aperture', landingOutline, 16, coffin,
    [rectangle(ladderFrame - 0.5, ladderFrame + 0.5, C.portZ + 0.05, C.innerZ - 0.2)]);
  plate('Coffin upper inspection cover', landingOutline, 18.2, covers, [], m.cover);
  for (const [a, b] of [
    [[xa, -11.1], [xa, C.innerZ]], [[xa, C.innerZ], [xb, C.innerZ]],
    [[xb, C.innerZ], [xb, portEdge]], [[xb, portEdge], [sideX, portEdge]],
    [[xa, -11.1], [sideX, -11.1]],
  ]) wall('Provisional enclosed upper landing', a, b, 16, 18.2, coffin, null, m.ghost);
  const exteriorDoor = wall('Port exterior exit beside grille bank', [sideX, -11.1], [sideX, portEdge],
    16, 22.8, coffin, { center: C.exitZ - (portEdge - 11.1) / 2,
      width: C.doorWidth, doorHeight: C.doorHeight, coffin: true, open: false }, m.exterior);
  exteriorDoor.userData.recessedSideBay = true;
  const forecastleFrames = [224, 227, 232, 236, 240, 244];
  const foreOutline = [...forecastleFrames.map(f => [frameX(f), -Math.max(0, hullHalfWidth(f, 16) - 0.15)]),
    ...forecastleFrames.toReversed().map(f => [frameX(f), Math.max(0, hullHalfWidth(f, 16) - 0.15)])];
  const weatherDeck = plate('Forward upper-deck exterior landing - context only', foreOutline, 16, bowLevels);
  for (const side of [-1, 1]) {
    const edge = side < 0 ? portEdge : starboardEdge;
    const bayX = side < 0 ? sideX : starboardSideX;
    plate('Recessed side-door well floor - context only',
      [[bayX, edge], [frontX, edge],
        [frontX, side * 11.1], [bayX, side * 11.1]], 16, weatherDeck);
  }
  const frontage = group('Recessed bow door faces and projecting grille-casing returns', bowLevels);
  frontage.userData = { steppedBowFront: true, source: 'Alvin record 705735 and UPPER DECK bow inset',
    grillePlaneX: frontX, sideBayPlaneX: sideX, outerSideShellEndX: sideX,
    dimensionsEstimated: true, sideSetback: B.sideSetback, grilleCenterZ: B.grilleCenterZ,
    portCasingEdgeZ: portEdge, starboardCasingEdgeZ: starboardEdge, starboardSideBayPlaneX: starboardSideX };
  for (const side of [-1, 1]) {
    const label = side < 0 ? 'Port' : 'Starboard';
    const edge = side < 0 ? portEdge : starboardEdge;
    wall(`${label} grille-casing side return`, [side < 0 ? sideX : starboardSideX, edge], [frontX, edge],
      16, 22.8, frontage, null, m.exterior);
  }
  const facade = group('Forward grille-bank backing', bowLevels);
  const ventScale = B.panelWidth / 2.25;
  const facadeShape = new THREE.Shape([new THREE.Vector2(-starboardEdge, 16), new THREE.Vector2(-portEdge, 16),
    new THREE.Vector2(-portEdge, 22.8), new THREE.Vector2(-starboardEdge, 22.8)]);
  for (let i = 0; i < 7; i++) {
    const z = B.grilleCenterZ + (i - 3) * B.panelPitch, halfPanel = B.panelWidth / 2;
    facadeShape.holes.push(new THREE.Path([new THREE.Vector2(-z - halfPanel, 17.2), new THREE.Vector2(-z + halfPanel, 17.2),
      new THREE.Vector2(-z + halfPanel, panelTop), new THREE.Vector2(-z - halfPanel, panelTop)]));
    const round = new THREE.Path(); round.absarc(-z, 16.6, 0.35, 0, Math.PI * 2, true);
    facadeShape.holes.push(round);
  }
  for (const z of [-0.85, 0.85]) facadeShape.holes.push(new THREE.Path([
    new THREE.Vector2(-z - 0.8, 21.65), new THREE.Vector2(-z + 0.8, 21.65),
    new THREE.Vector2(-z + 0.8, 22.65), new THREE.Vector2(-z - 0.8, 22.65)]));
  const facadeGeometry = new THREE.ExtrudeGeometry(facadeShape, { depth: 0.12, bevelEnabled: false });
  facadeGeometry.rotateY(Math.PI / 2); facadeGeometry.translate(frontX - 0.06, 0, 0);
  const facadePlate = new THREE.Mesh(facadeGeometry, m.exterior);
  facadePlate.name = 'Continuous fan-casing front - main and paired upper grille penetrations';
  facadePlate.userData = { continuousBowCasing: true, upperBL: 22.8,
    source: 'Alvin record 705735 and user clarification: casing continues to A-deck', dimensionsEstimated: true };
  facade.add(facadePlate);
  for (const z of [-0.85, 0.85]) {
    const vent = group('Paired upper-front louvred panel', facade);
    vent.userData = { upperFrontVentilationPanel: true, source: 'Photograph-confirmed separate upper pair', dimensionsEstimated: true };
    for (const dz of [-0.8, 0.8]) box('Upper ventilation grille jamb', [0.2, 1.08, 0.055], [frontX + 0.03, 22.15, z + dz], m.exterior, vent);
    for (const y of [21.65, 22.65]) box('Upper ventilation grille header', [0.2, 0.055, 1.65], [frontX + 0.03, y, z], m.exterior, vent);
    for (let i = 0; i < 10; i++) {
      const slat = box('Upper ventilation louvre', [0.18, 0.035, 1.5], [frontX + 0.06, 21.7 + i * 0.1, z], m.exterior, vent);
      slat.rotation.z = -0.35;
    }
  }
  const starboardDoor = wall('Starboard exterior front personnel door', [starboardSideX, starboardEdge], [starboardSideX, 11.1], 16, 22.8, bowLevels,
    { center: -C.exitZ - (starboardEdge + 11.1) / 2, open: false }, m.exterior);
  starboardDoor.userData.recessedSideBay = true;
  const grilleBank = group('Seven-panel forward ventilation grille bank', bowLevels);
  grilleBank.userData = { source: 'Original front elevation', rectangularPanels: 7, lowerRoundOpenings: 7,
    widthEstimated: B.grilleHalfWidth * 2, frameDepthAndGuardMeshEstimated: true, airflowFunctionUnverified: true };
  const guardVertices = [];
  for (let i = 0; i < 7; i++) {
    const z = B.grilleCenterZ + (i - 3) * B.panelPitch;
    const panel = group('Forward louvred ventilation panel - open recess', grilleBank);
    panel.userData = { ventilationPanel: true, planIndex: i + 1, detailedConstructionEstimated: true };
    for (const dz of [-1.125 * ventScale, 1.125 * ventScale]) box('Ventilation panel vertical frame', [0.38, panelTop - 17.2 + 0.14, 0.08],
      [frontX, (17.2 + panelTop) / 2, z + dz], m.exterior, panel);
    for (const y of [17.2, panelTop]) box('Ventilation panel horizontal frame', [0.38, 0.08, 2.25 * ventScale],
      [frameX(224), y, z], m.exterior, panel);
    for (let j = 0; j < 12; j++) {
      const slat = box('Angled ventilation louvre', [0.34, 0.055, 2.12 * ventScale],
        [frameX(224) + 0.1, 17.35 + j * 0.25, z], m.exterior, panel);
      slat.rotation.z = -0.35;
    }
    for (let j = 1; j < 10; j++) guardVertices.push(frameX(224) + 0.3, 17.25, z + (-1.1 + j * 0.22) * ventScale,
      frameX(224) + 0.3, panelTop - 0.05, z + (-1.1 + j * 0.22) * ventScale);
    for (let j = 1; j < 14; j++) guardVertices.push(frameX(224) + 0.3, 17.2 + j * 0.22, z - 1.08 * ventScale,
      frameX(224) + 0.3, 17.2 + j * 0.22, z + 1.08 * ventScale);
    const vent = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.4, 24, 1, true),
      mat('#354e4c', { side: THREE.DoubleSide }));
    vent.name = 'Open round ventilation sleeve below grille'; vent.rotation.z = -Math.PI / 2;
    vent.position.set(frameX(224), 16.6, z); grilleBank.add(vent);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.37, 0.035, 6, 24), m.exterior);
    rim.name = 'Round ventilation opening flange'; rim.rotation.y = Math.PI / 2;
    rim.position.set(frameX(224) + 0.22, 16.6, z); grilleBank.add(rim);
  }
  const guardGeometry = new THREE.BufferGeometry();
  guardGeometry.setAttribute('position', new THREE.Float32BufferAttribute(guardVertices, 3));
  const guards = new THREE.LineSegments(guardGeometry, new THREE.LineBasicMaterial({ color: '#728b80', transparent: true, opacity: 0.5 }));
  guards.name = 'Illustrative protective mesh in front of louvres'; grilleBank.add(guards);
  const catwalk = group('Forward maintenance catwalk and exterior stairs', bowLevels);
  catwalk.userData = { exteriorBowAccess: true, source: 'DECKHOUSE FRONT / Alvin photographs: starboard lower access only',
    geometryEstimated: true, lowerBL: 16, platformBL: walkBL, cantileveredWalkway: true, coffinConnectionVerified: false };
  const accessZ = B.balconyStairZ;
  box('Grille maintenance walkway', [1.2, 0.08, B.grilleHalfWidth * 2],
    [frontX + 0.6, walkBL - 0.04, B.grilleCenterZ], m.floor, catwalk);
  const catwalkPosts = new Set();
  function catwalkRail(a, b) {
    for (const dy of [0.2, 0.6, 1.05]) rod('Exterior catwalk guardrail', [a[0], a[1] + dy, a[2]],
      [b[0], b[1] + dy, b[2]], 0.025, catwalk, m.rail);
    const count = Math.ceil(Math.hypot(b[0] - a[0], b[2] - a[2]) / 1.5);
    for (let i = 0; i <= count; i++) {
      const t = i / count, p = a.map((v, j) => THREE.MathUtils.lerp(v, b[j], t));
      const key = p.map(v => v.toFixed(5)).join(',');
      if (catwalkPosts.has(key)) continue;
      catwalkPosts.add(key);
      rod('Exterior catwalk stanchion', p, [p[0], p[1] + 1.05, p[2]], 0.025, catwalk, m.rail);
    }
  }
  catwalkRail([frontX + 1.2, walkBL, portEdge], [frontX + 1.2, walkBL, starboardEdge + 1.6]);
  catwalkRail([frontX + 0.06, walkBL, portEdge], [frontX + 1.2, walkBL, portEdge]);
  const supportZ = [portEdge + 0.06, ...Array.from({ length: 6 },
    (_, i) => B.grilleCenterZ + (i - 2.5) * B.panelPitch), starboardEdge - 0.06];
  for (const z of supportZ) {
    rod('Catwalk diagonal support', [frontX + 0.06, walkBL - 0.85, z], [frontX + 1.15, walkBL - 0.08, z], 0.035, catwalk, m.rail);
  }
  function exteriorFlight(a, b, name, side) {
    const flight = group(name.replace('tread', 'flight'), catwalk);
    flight.userData = { bowExteriorStair: true, side, from: a, to: b, clearWidthEstimated: 0.7,
      layoutEstimated: true };
    const dx = b[0] - a[0], dz = b[2] - a[2], run = Math.hypot(dx, dz), count = Math.ceil((b[1] - a[1]) / 0.2);
    const nx = -dz / run * 0.35, nz = dx / run * 0.35;
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count;
      const tread = box(name, [run / count, 0.055, 0.7],
        [a[0] + dx * t, a[1] + (b[1] - a[1]) * (i + 1) / count - 0.0275, a[2] + dz * t], m.access, flight);
      tread.rotation.y = -Math.atan2(dz, dx);
    }
    for (const side of [-1, 1]) {
      const p = [a[0] + nx * side, a[1], a[2] + nz * side];
      const q = [b[0] + nx * side, b[1], b[2] + nz * side];
      rod('Exterior stair stringer', p, q, 0.045, flight, m.rail);
      for (const dy of [0.55, 1.05]) rod('Exterior stair handrail', [p[0], p[1] + dy, p[2]],
        [q[0], q[1] + dy, q[2]], 0.025, flight, m.rail);
      const posts = Math.ceil(Math.hypot(run, b[1] - a[1]) / 1.1);
      for (let i = 0; i <= posts; i++) {
        const t = i / posts;
        const v = p.map((c, i) => THREE.MathUtils.lerp(c, q[i], t));
        rod('Exterior stair rail post', v, [v[0], v[1] + 1.05, v[2]], 0.025, flight, m.rail);
      }
    }
    return flight;
  }
  {
    const side = 'starboard', label = 'Starboard';
    const point = (x, y, z) => [frontX + x, y, z];
    const cornerZ = 8.85, sideRunZ = starboardEdge + 0.45, stairX = -B.starboardSetback + 0.4;
    const upperStairX = stairX + 0.3;
    exteriorFlight(point(stairX, 16, 9.75), point(stairX, landingBL, cornerZ), `${label} lower exterior bow stair tread`, side);
    const enclosure = group(`${label} box beneath intermediate stair landing`, catwalk);
    enclosure.userData = { underStairEnclosure: true, side, source: 'Supplied close-up of Alvin bow photograph',
      geometryEstimated: true, coffinExitIdentifiedByUser: true, internalConnectionVerified: false };
    const boxAft = -B.starboardSetback + 0.05, landingFore = upperStairX + 0.4, boxFore = 0;
    const boxInnerZ = starboardEdge + 0.05, boxOuterZ = starboardEdge + 1.25;
    const boxZ = (boxInnerZ + boxOuterZ) / 2, boxWidth = boxOuterZ - boxInnerZ;
    for (const x of [boxAft, boxFore]) box('Under-landing enclosure end', [0.06, landingBL - 16 - 0.08, boxWidth],
      point(x, (16 + landingBL - 0.08) / 2, boxZ), m.exterior, enclosure);
    coffinExit = group('Small coffin exit beneath starboard bow stairs', enclosure);
    const doorX = (boxAft + 0.15 + landingFore - 0.1) / 2;
    coffinExit.position.set(...point(doorX, 16, boxOuterZ));
    coffinExit.rotation.y = -Math.PI / 2;
    const doorWidth = 0.68, doorHeight = 1.78, sill = 0.08, corner = 0.08;
    coffinExit.userData = { coffinExit: true, side, clearWidth: doorWidth, clearHeight: doorHeight,
      sillBL: 16 + sill, source: 'User green-marked original bow photographs and supplied wreck exit photograph',
      identification: 'Coffin exit identified by user', faces: 'starboard, under the stair landing, not toward the bow',
      dimensionsEstimated: true, internalConnectionVerified: false };
    const rounded = (path, left, bottom, width, height, radius) => path
      .moveTo(left + radius, bottom).lineTo(left + width - radius, bottom)
      .quadraticCurveTo(left + width, bottom, left + width, bottom + radius)
      .lineTo(left + width, bottom + height - radius)
      .quadraticCurveTo(left + width, bottom + height, left + width - radius, bottom + height)
      .lineTo(left + radius, bottom + height).quadraticCurveTo(left, bottom + height, left, bottom + height - radius)
      .lineTo(left, bottom + radius).quadraticCurveTo(left, bottom, left + radius, bottom);
    function doorPlate(name, shape, depth, offset, material) {
      const geometry = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 8 });
      geometry.rotateY(Math.PI / 2); geometry.translate(offset, 0, 0);
      const mesh = new THREE.Mesh(geometry, material); mesh.name = name; coffinExit.add(mesh); return mesh;
    }
    const panelLeft = boxAft - doorX, panelRight = boxFore - doorX;
    const frontShape = new THREE.Shape([new THREE.Vector2(panelLeft, 0), new THREE.Vector2(panelRight, 0),
      new THREE.Vector2(panelRight, landingBL - 16 - 0.08), new THREE.Vector2(panelLeft, landingBL - 16 - 0.08)]);
    frontShape.holes.push(rounded(new THREE.Path(), -doorWidth / 2, sill, doorWidth, doorHeight, corner));
    doorPlate('Stair enclosure side with real rounded-corner exit opening', frontShape, 0.06, -0.03, m.exterior);
    const frameShape = rounded(new THREE.Shape(), -doorWidth / 2 - 0.05, sill - 0.05,
      doorWidth + 0.1, doorHeight + 0.1, corner + 0.05);
    frameShape.holes.push(rounded(new THREE.Path(), -doorWidth / 2, sill, doorWidth, doorHeight, corner));
    doorPlate('Raised rounded steel coffin-exit frame', frameShape, 0.065, 0.025, m.rail);
    const hinge = group('Hinged small coffin-exit door', coffinExit);
    hinge.position.set(0.055, sill, -doorWidth / 2);
    const leafShape = rounded(new THREE.Shape(), 0.01, 0.01, doorWidth - 0.02, doorHeight - 0.02, corner);
    const leafGeometry = new THREE.ExtrudeGeometry(leafShape, { depth: 0.04, bevelEnabled: false, curveSegments: 8 });
    leafGeometry.rotateY(-Math.PI / 2);
    const leaf = new THREE.Mesh(leafGeometry, m.door); leaf.name = 'Rounded small coffin-exit door leaf'; hinge.add(leaf);
    for (const y of [0.3, doorHeight - 0.3]) rod('Small exit door hinge',
      [0.085, sill + y - 0.06, -doorWidth / 2], [0.085, sill + y + 0.06, -doorWidth / 2], 0.027, coffinExit, m.rail);
    rod('Small coffin-exit door handle', [0.055, 0.86, doorWidth - 0.13],
      [0.055, 1.01, doorWidth - 0.13], 0.018, hinge, m.rail);
    const setExitOpen = value => { hinge.rotation.y = value ? Math.PI * 0.48 : 0; coffinExit.userData.open = value; };
    coffinDoors.push({ root: coffinExit, setOpen: setExitOpen }); setExitOpen(false);
    box('Under-landing enclosure side', [boxFore - boxAft, landingBL - 16 - 0.08, 0.06],
      point((boxAft + boxFore) / 2, (16 + landingBL - 0.08) / 2, boxInnerZ), m.exterior, enclosure);
    const landing = box(`${label} exterior stair intermediate landing`,
      [landingFore - boxAft + 0.06, 0.08, cornerZ - boxInnerZ + 0.04],
      point((boxAft + landingFore) / 2, landingBL - 0.04, (boxInnerZ + cornerZ) / 2), m.floor, enclosure);
    landing.userData = { intermediateBowLanding: true, source: 'User red/blue/green annotated Alvin close-up',
      overhangEstimated: cornerZ - boxOuterZ };
    const extensionCover = box('Lower stair casing cover extending forward to vent face',
      [boxFore - landingFore + 0.02, 0.08, boxWidth + 0.06],
      point((landingFore + boxFore) / 2, landingBL - 0.04, boxZ), m.exterior, enclosure);
    extensionCover.userData = { lowerStairCasingExtension: true, source: 'User green outline on model comparison',
      joinsVentFaceX: frontX, dimensionsEstimated: true };
    const bracketShape = new THREE.Shape([new THREE.Vector2(-boxOuterZ, landingBL - 0.08),
      new THREE.Vector2(-cornerZ + 0.03, landingBL - 0.08), new THREE.Vector2(-boxOuterZ, landingBL - 0.65)]);
    const bracketGeometry = new THREE.ExtrudeGeometry(bracketShape, { depth: 0.06, bevelEnabled: false });
    bracketGeometry.rotateY(Math.PI / 2);
    for (const x of [boxAft + 0.15, landingFore - 0.1]) {
      const bracket = new THREE.Mesh(bracketGeometry, m.exterior);
      bracket.name = 'Triangular support beneath overhanging intermediate landing';
      bracket.position.x = frontX + x - 0.03; enclosure.add(bracket);
      bracket.userData = { triangularLandingBracket: true, source: 'Blue-marked gusset in user annotated close-up',
        spacingEstimated: true };
    }
    catwalkRail(point(boxAft, landingBL, cornerZ), point(boxAft, landingBL, boxInnerZ));
    catwalkRail(point(boxAft, landingBL, boxInnerZ), point(boxFore, landingBL, boxInnerZ));
    catwalkRail(point(landingFore, landingBL, cornerZ), point(landingFore, landingBL, sideRunZ + 0.35));
    exteriorFlight(point(upperStairX, landingBL, sideRunZ), point(-0.6, walkBL, sideRunZ), `${label} upper exterior bow stair tread`, side);
    box(`${label} compact stair-head landing beside casing`, [1.84, 0.08, 1.6],
      point(0.28, walkBL - 0.04, starboardEdge + 0.8), m.floor, catwalk);
    const headOuterZ = starboardEdge + 1.6;
    catwalkRail(point(-0.64, walkBL, headOuterZ), point(1.2, walkBL, headOuterZ));
    catwalkRail(point(-0.64, walkBL, starboardEdge), point(-0.6, walkBL, sideRunZ - 0.35));
    catwalkRail(point(-0.64, walkBL, sideRunZ + 0.35), point(-0.64, walkBL, headOuterZ));
    const upperFlight = exteriorFlight(point(0.8, walkBL, starboardEdge + 0.5), point(0.8, 22.8, accessZ + 0.5),
      `${label} catwalk to A-deck exterior stair tread`, side);
    upperFlight.userData.ventSideUpperStair = true;
    box(`A-deck access landing above ${side} catwalk stair`, [1.2, 0.08, 1.04], point(0.6, 22.76, accessZ), m.floor, catwalk);
    const upperBracketShape = new THREE.Shape([new THREE.Vector2(frontX + 0.02, 20.55),
      new THREE.Vector2(frontX + 1.15, 22.72), new THREE.Vector2(frontX + 0.02, 22.72)]);
    const upperBracketGeometry = new THREE.ExtrudeGeometry(upperBracketShape, { depth: 0.05, bevelEnabled: false });
    for (const z of [accessZ - 0.5, accessZ + 0.5]) {
      const bracket = new THREE.Mesh(upperBracketGeometry, m.exterior);
      bracket.name = 'Triangular steel support beneath upper stair landing';
      bracket.position.z = z - 0.025; catwalk.add(bracket);
      bracket.userData = { upperStairLandingBracket: true, source: 'Original Alvin photograph, vent-side stair close-up',
        dimensionsEstimated: true };
    }
    catwalkRail(point(1.2, 22.8, accessZ + 0.5), point(1.2, 22.8, accessZ - 0.5));
    catwalkRail(point(0, 22.8, accessZ - 0.5), point(1.2, 22.8, accessZ - 0.5));
    catwalkRail(point(0, 22.8, accessZ + 0.5), point(0.45, 22.8, accessZ + 0.5));
    catwalkRail(point(1.15, 22.8, accessZ + 0.5), point(1.2, 22.8, accessZ + 0.5));
  }
  function setBowLevel(level) {
    bowLevels.visible = level !== 'main';
    weatherDeck.visible = level === 'all';
    bowLevels.userData.display = level;
  }
  setBowLevel('store'); root.visible = false;
  return {
    root, deckFloor, bowLevels, mainBow, store, storeFloor, chainTrunks, storeHatch, storeStairGuard, searchlight, coffin, coffinExit, lowerDoor, approach, exteriorDoor, starboardDoor, frontage, facade, grilleBank, catwalk, ramp, liftCovers, covers,
    spareStore, spareStoreDoor, spareBlades, spareStoreHatch, hatchGuard, pilotDoors, pilotVestibules, wingServices,
    setSpareHatchOpen, weatherDeck, setBowLevel, setLiftOpen,
    setStoreHatchInspection(value) {
      storeHatchLid.visible = !value; storeHatch.userData.closed = !value; storeHatch.userData.inspectionLidRemoved = value;
    },
    setCoffinDoorsOpen(value) { coffinDoors.forEach(door => door.setOpen(value)); },
    setFullHeight(value) {
      wingServices.setFullHeight(value);
      walls.forEach((material, i) => { material.clippingPlanes = value ? [] : [cuts[i]]; material.needsUpdate = true; });
      m.ghost.opacity = value ? 1 : 0.23; m.ghost.transparent = !value; m.ghost.depthWrite = value; m.ghost.needsUpdate = true;
      spareWall.opacity = value ? 1 : 0.3; spareWall.transparent = !value; spareWall.depthWrite = value; spareWall.needsUpdate = true;
    },
  };
}
