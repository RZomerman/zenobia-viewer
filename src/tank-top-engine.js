import * as THREE from 'three';
import { ENGINE_LEVELS as BL, ENGINE_SECTIONS, frameX, engineHalfWidth } from './tank-top-data.js';

export function createEngineRoom() {
  const root = new THREE.Group();
  root.name = 'Aft engine-room section - frames 43 to 104';
  root.userData = {
    sources: ['TopView.HEIC / FLOOR PLAN', 'TopView.HEIC / PLATFORM PLAN'],
    lowerPrintedBL: '1400/2700', platformPrintedBL: '5500/6300',
    limitations: 'Photo-scaled machinery envelopes. Assignment of paired levels, machinery heights and unlabelled doors are inferred.',
  };
  const upperClip = new THREE.Plane(new THREE.Vector3(0, -1, 0), 8.5);
  const lowerClip = new THREE.Plane(new THREE.Vector3(0, -1, 0), 4.1);
  const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, metalness: 0.25, ...extra });
  const m = {
    floor: mat('#73857e'), lower: mat('#536b67'), upperWall: mat('#a8b7ac', { clippingPlanes: [upperClip] }),
    lowerWall: mat('#9aaea4', { clippingPlanes: [lowerClip] }), engine: mat('#517777'),
    heads: mat('#90a59c'), dark: mat('#2c4244'), tank: mat('#4c686e'), dry: mat('#5d6964'),
    access: mat('#6b9ba3'), door: mat('#b6a872'), rail: mat('#b0b8a2'),
    cover: mat('#a8b7ac', { transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide }),
  };
  function group(name, parent = root) {
    const result = new THREE.Group(); result.name = name; parent.add(result); return result;
  }
  const lower = group('Lower machinery floor - 1400/2700 BL');
  const platform = group('Machinery platform - 5500/6300 BL');
  const machinery = group('Machinery spanning both engine-room levels');
  const covers = group('Engine-room overhead covers', platform); covers.visible = false;
  const platformFloors = group('Access platforms with actual engine wells', platform);
  const wtDoors = [], mainEngines = [];
  function box(name, size, position, material, parent) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
    mesh.name = name; mesh.position.set(...position); parent.add(mesh); return mesh;
  }
  function rod(name, a, b, radius, material, parent) {
    const start = new THREE.Vector3(...a), end = new THREE.Vector3(...b), delta = end.clone().sub(start);
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, delta.length(), 10), material);
    mesh.name = name; mesh.position.copy(start.add(end).multiplyScalar(0.5));
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize());
    parent.add(mesh); return mesh;
  }
  const rectangle = (a, b, z0, z1) => [[frameX(a), z0], [frameX(b), z0], [frameX(b), z1], [frameX(a), z1]];
  function floor(name, points, y, parent, holes = []) {
    const shape = new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, -z)));
    for (const hole of holes) {
      shape.holes.push(new THREE.Path(hole.map(([x, z]) => new THREE.Vector2(x, -z))));
    }
    const geometry = new THREE.ShapeGeometry(shape); geometry.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geometry, y < 3 ? m.lower : m.floor);
    mesh.name = name; mesh.position.y = y; parent.add(mesh); return mesh;
  }
  function bulkhead(name, a, b, base, top, parent, opening = null) {
    const wall = group(name, parent);
    wall.position.set((a[0] + b[0]) / 2, base, (a[1] + b[1]) / 2);
    wall.rotation.y = -Math.atan2(b[1] - a[1], b[0] - a[0]);
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]), height = top - base;
    const material = base < 3 ? m.lowerWall : m.upperWall;
    if (!opening) {
      box('Steel bulkhead', [length, height, 0.1], [0, height / 2, 0], material, wall);
      return wall;
    }
    const { center, width, doorHeight, sill = base, wt = false, hinged = false } = opening;
    const low = center - width / 2, high = center + width / 2, rise = sill - base;
    for (const [left, right] of [[-length / 2, low], [high, length / 2]]) {
      if (right > left) box('Door jamb bulkhead', [right - left, height, 0.1], [(left + right) / 2, height / 2, 0], material, wall);
    }
    box('Door header', [width, height - rise - doorHeight, 0.1],
      [center, (height + rise + doorHeight) / 2, 0], material, wall);
    if (rise > 0) box('Door sill bulkhead', [width, rise, 0.1], [center, rise / 2, 0], material, wall);
    const leaf = box(wt ? 'WT sliding door leaf - 900 × 1950' : 'Interior service door - dimensions inferred',
      [width, doorHeight, 0.07], [center, rise + doorHeight / 2, -0.11], m.door, wall);
    let hinge;
    if (hinged) {
      hinge = group('Personnel-door hinge - swing inferred', wall);
      hinge.position.set(low, rise, -0.11);
      hinge.add(leaf); leaf.position.set(width / 2, doorHeight / 2, 0);
    }
    function setOpen(open) {
      if (hinge) hinge.rotation.y = open ? -Math.PI / 2 : 0;
      else leaf.position.x = center + (open ? width + 0.1 : 0);
      wall.userData.open = open;
    }
    wall.userData = { clearWidth: width, clearHeight: doorHeight, sillBL: sill, dimensionsPrinted: wt, hinged };
    if (wt) {
      wall.userData = { clearWidth: width, clearHeight: doorHeight, sillBL: sill, dimensionsPrinted: true };
      wtDoors.push({ root: wall, setOpen, center, sill: rise, width, height: doorHeight });
      rod('WT door track', [low - 0.05, rise + doorHeight + 0.1, -0.14],
        [high + width + 0.15, rise + doorHeight + 0.1, -0.14], 0.025, m.dark, wall);
    }
    setOpen(!wt);
    return wall;
  }
  function tank(name, a, b, z0, z1, base, height, parent, material = m.tank) {
    const mesh = box(name, [frameX(b) - frameX(a), height, z1 - z0],
      [(frameX(a) + frameX(b)) / 2, base + height / 2, (z0 + z1) / 2], material, parent);
    mesh.userData = { functionPrinted: true, closed: true, heightEstimated: true };
    return mesh;
  }
  function room(name, a, b, z0, z1, level, entry = 'side', omitAft = false) {
    const parent = platform;
    const result = group(name, parent);
    result.userData = { aftFrame: a, foreFrame: b, floorBL: level, functionPrinted: true, dimensionsScaled: true };
    if (level !== BL.platform && !(a >= 54 && b <= 65 && level === BL.raisedPlatform)) {
      floor(`${name} floor`, rectangle(a, b, z0, z1), level, result);
    }
    const opening = { center: 0, width: 0.8, doorHeight: 1.9 };
    if (!omitAft) bulkhead(`${name} aft wall`, [frameX(a), z0], [frameX(a), z1], level, 9.3, result);
    bulkhead(`${name} forward wall`, [frameX(b), z0], [frameX(b), z1], level, 9.3, result, entry === 'fore' ? opening : null);
    for (const z of [z0, z1]) {
      const inner = Math.abs(z) === Math.min(Math.abs(z0), Math.abs(z1));
      bulkhead(`${name} side`, [frameX(a), z], [frameX(b), z], level, 9.3, result, entry === 'side' && inner ? opening : null);
    }
    return result;
  }
  function stairs(name, a, b, z, bottom, top, width, parent) {
    const count = Math.ceil(Math.abs(top - bottom) / 0.22);
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count;
      box(name, [Math.abs(b - a) / count + 0.04, 0.055, width],
        [a + (b - a) * t, bottom + (top - bottom) * (i + 1) / count, z], m.access, parent);
    }
    for (const sign of [-1, 1]) {
      rod('Stair handrail', [a, bottom + 0.9, z + sign * width / 2],
        [b, top + 0.9, z + sign * width / 2], 0.025, m.rail, parent);
      rod('Stair stringer', [a, bottom, z + sign * width / 2], [b, top, z + sign * width / 2], 0.04, m.dark, parent);
    }
  }

  floor('Lower machinery floor - 1400 above BL', [
    [frameX(74), -6.6], [frameX(83), -8.5], [frameX(98), -9.3], [0, -9.7],
    [0, 9.7], [frameX(98), 9.3], [frameX(83), 8.5], [frameX(74), 6.6],
  ], BL.lower, lower);
  floor('Local lower service platform - 2700 BL, location inferred', rectangle(83.3, 88, -2.4, 2.4), BL.raisedLower, lower);
  for (const side of [-1, 1]) {
    const z0 = side < 0 ? -6.5 : 4.9, z1 = side < 0 ? -4.9 : 6.5;
    tank('Shaft-side water tank', 54, 65, z0, z1, BL.lower, 1.3, lower);
    tank('Shaft-side lubricating-oil tank', 65, 68, z0, z1, BL.lower, 1.3, lower);
    tank('Shaft-side dry tank / void', 68, 83, z0, z1, BL.lower, 1.3, lower, m.dry);
  }
  for (let i = 0; i < 3; i++) tank('Central lubricating-oil tank', 77.2, 82.7, -3 + i * 2, -1 + i * 2, BL.lower, 1.3, lower);
  const foLower = group('F.O. room lower', lower);
  foLower.userData = { functionPrinted: true, floorBL: BL.lower };
  bulkhead('Lower F.O. room personnel entry', [frameX(101), -7.3], [frameX(101), 7.3], BL.lower, BL.platform, foLower,
    { center: 0, width: 0.8, doorHeight: 1.9 });

  function platformOutline(a, b) {
    const frames = [a, ...ENGINE_SECTIONS.map(([f]) => f).filter(f => f > a && f < b), b];
    return [
      ...frames.map(f => [frameX(f), -engineHalfWidth(f)]),
      ...frames.toReversed().map(f => [frameX(f), engineHalfWidth(f)]),
    ];
  }
  floor('Aft steering platform - local 6300 BL allocation inferred', platformOutline(43, 54), BL.raisedPlatform, platformFloors);
  floor('Raised aft service platform - 6300 BL, extent inferred', platformOutline(54, 65), BL.raisedPlatform, platformFloors);
  const wells = [
    rectangle(87.5, 99.3, -7.65, -3.75), rectangle(87.5, 99.3, 3.75, 7.65),
    rectangle(65.1, 74, -8.9, -3.3),
    rectangle(95.2, 98.3, -9.5, -7.7), rectangle(96.5, 99.6, 7.7, 9.5),
    rectangle(92, 95, -11.05, -9.5),
  ];
  floor('Main and auxiliary access platform - open engine wells', platformOutline(65, 104), BL.platform, platformFloors, wells);
  for (const side of [-1, 1]) {
    for (let i = 1; i < ENGINE_SECTIONS.length; i++) {
      const [a, aw] = ENGINE_SECTIONS[i - 1], [b, bw] = ENGINE_SECTIONS[i];
      bulkhead('Upper machinery perimeter', [frameX(a), side * aw], [frameX(b), side * bw],
        a < 54 ? BL.raisedPlatform : BL.platform, 9.3, platform);
    }
  }
  bulkhead('Aft steering-space bulkhead', [frameX(43), -10.45], [frameX(43), 10.45], BL.raisedPlatform, 9.3, platform);
  room('Workshop', 54, 65, -5, -0.6, BL.raisedPlatform);
  room('Electrical shop', 54, 57, 0.6, 5, BL.raisedPlatform);
  room('Engine store', 57, 65, 0.6, 5, BL.raisedPlatform, 'side', true);
  room('Control room', 65.1, 74, -8.9, -3.3, BL.raisedPlatform, 'fore');
  room('W.C. / service compartment', 74.2, 77, -9.8, -7.2, BL.platform, 'fore');
  const aux = group('Auxiliary engine room - equipment not located in supplied plan', platform);
  aux.userData = { functionPrinted: true, aftFrame: 65, foreFrame: 83, equipmentNotReconstructed: true };
  const main = group('Main engine room', platform);
  main.userData = { functionPrinted: true, aftFrame: 83, foreFrame: 100, floorBL: BL.platform };
  const forwardRooms = group('Forward main-engine-room compartments', platform);
  forwardRooms.userData = { source: 'PLATFORM PLAN, forward end of MAIN ENG. ROOM', dimensionsScaled: true };
  const foUpper = group('F.O. room upper', forwardRooms);
  foUpper.userData = { functionPrinted: true, aftFrame: 100, foreFrame: 104, floorBL: BL.platform, heightAllocationInferred: true };
  bulkhead('F.O. upper aft wall and port-side personnel entry',
    [frameX(100), -9.5], [frameX(100), 3], BL.platform, 9.3, foUpper,
    { center: -5.65, width: 0.8, doorHeight: 1.9, hinged: true });
  bulkhead('F.O. upper diesel-tank recess', [frameX(100), -9.5], [frameX(101.2), -9.5], BL.platform, 9.3, foUpper);
  bulkhead('F.O. upper recess return', [frameX(101.2), -11.05], [frameX(101.2), -9.5], BL.platform, 9.3, foUpper);
  bulkhead('F.O. upper / adjoining room doorway', [frameX(100), 3], [frameX(104) - 0.12, 3], BL.platform, 9.3, foUpper,
    { center: frameX(101.2) - (frameX(100) + frameX(104) - 0.12) / 2, width: 0.8, doorHeight: 1.9, hinged: true });
  const adjoiningRoom = group('Unlabelled starboard forward compartment', forwardRooms);
  adjoiningRoom.userData = { functionUnknown: true, aftFrame: 100, foreFrame: 104, floorBL: BL.platform };
  bulkhead('Adjoining compartment aft boundary', [frameX(100), 3], [frameX(100), 11.1], BL.platform, 9.3, adjoiningRoom);
  bulkhead('Port-side WT sliding door', [frameX(65), -11.1], [frameX(65), -8.9], BL.platform, 9.3, platform,
    { center: 0.5, width: 0.9, doorHeight: 1.95, sill: BL.raisedPlatform, wt: true });
  bulkhead('Auxiliary-to-main WT sliding door', [frameX(83), -11.1], [frameX(83), 11.1], BL.platform, 9.3, platform,
    { center: -2.5, width: 0.9, doorHeight: 1.95, wt: true });
  stairs('Port corridor level-change steps', frameX(65), frameX(67), -9.5, BL.raisedPlatform, BL.platform, 0.85, platform);
  stairs('Control-room entry steps', frameX(74), frameX(75.7), -6.1, BL.raisedPlatform, BL.platform, 0.75, platform);

  for (const side of [-1, 1]) {
    const z0 = side < 0 ? -8.9 : 5.1, z1 = side < 0 ? -5.1 : 9.8;
    tank('Fresh-water tank', 54, 65, z0, z1, BL.raisedPlatform, 1.9, platform);
    tank('Stabilising tank', 54, 74, side < 0 ? -11 : 10.15, side < 0 ? -10.15 : 11, BL.raisedPlatform, 1, platform);
    tank('Aft trim tank wing', 46, 54, side < 0 ? -10.45 : 7.9, side < 0 ? -7.9 : 10.45, BL.raisedPlatform, 2, platform);
  }
  tank('Aft trim tank transverse section', 43.2, 46, -10.2, 10.2, BL.raisedPlatform, 2, platform);
  const dieselTank = tank('Diesel-oil service tank', 98.2, 101.1, -11.05, -9.6, BL.platform, 1.7, forwardRooms);
  dieselTank.userData = { ...dieselTank.userData, aftFrame: 98.2, foreFrame: 101.1, floorBL: BL.platform };
  const steering = group('Paired steering gear - simplified hydraulic envelopes', platform);
  for (const z of [-4.6, 4.6]) {
    box('Steering-gear mounting', [2.4, 0.35, 2.1], [frameX(50.5), BL.raisedPlatform + 0.175, z], m.engine, steering);
    rod('Rudder-stock head', [frameX(50.5), BL.raisedPlatform + 0.35, z], [frameX(50.5), BL.raisedPlatform + 1.35, z], 0.28, m.heads, steering);
    for (const offset of [-0.65, 0.65]) rod('Steering hydraulic ram', [frameX(49.4), BL.raisedPlatform + 0.6, z + offset],
      [frameX(51.5), BL.raisedPlatform + 0.6, z + offset], 0.12, m.dark, steering);
  }
  const serviceLift = group('Plan-labelled lift - enclosed bay', forwardRooms);
  serviceLift.userData = { printedLabel: 'LIFT', aftFrame: 92, foreFrame: 95, floorBL: BL.platform, travelUnspecified: true };
  box('Lift platform - travel not reconstructed', [frameX(94.8) - frameX(92.2), 0.12, 1.25],
    [frameX(93.5), BL.platform, -10.275], m.access, serviceLift);
  for (const frame of [92, 95]) bulkhead('Lift bay side', [frameX(frame), -11.05],
    [frameX(frame), -9.5], BL.platform, 9.3, serviceLift);
  bulkhead('Lift landing personnel doorway', [frameX(92), -9.5], [frameX(95), -9.5], BL.platform, 9.3, serviceLift,
    { center: 0, width: 0.8, doorHeight: 1.9, hinged: true });
  for (const frame of [92.2, 94.8]) rod('Lift guide - height inferred', [frameX(frame), BL.platform, -10.85],
    [frameX(frame), 9.2, -10.85], 0.045, m.dark, serviceLift);

  for (const side of [-1, 1]) {
    const engine = group(`${side < 0 ? 'Port' : 'Starboard'} main diesel - seven-head schematic`, machinery);
    engine.userData = { cylinderHeadsPlanRead: 7, detailedTypeUnspecified: true };
    mainEngines.push(engine);
    const z = side * 5.7;
    box('Main-engine foundation', [frameX(99.1) - frameX(86.7), 0.7, 3.55],
      [(frameX(99.1) + frameX(86.7)) / 2, BL.lower + 0.35, z], m.dark, engine);
    box('Crankcase envelope', [frameX(99) - frameX(88), 2.2, 2.9],
      [(frameX(99) + frameX(88)) / 2, 3.15, z], m.engine, engine);
    for (let i = 0; i < 7; i++) {
      const x = frameX(89 + i * 1.45);
      rod('Cylinder-column envelope', [x, 4.1, z], [x, 7.3, z], 0.51, m.engine, engine);
      rod('Plan-read cylinder head', [x, 7.3, z], [x, 7.65, z], 0.56, m.heads, engine);
      rod('Cylinder exhaust branch - illustrative', [x, 7.65, z], [x, 8.05, z + side * 0.8], 0.1, m.dark, engine);
    }
    rod('Exhaust manifold - illustrative', [frameX(88.7), 8.05, z + side * 0.8],
      [frameX(98.2), 8.05, z + side * 0.8], 0.19, m.dark, engine);
    rod('Shaft line - height inferred', [frameX(54), 3, z], [frameX(89), 3, z], 0.18, m.heads, machinery);
    for (const frame of [65, 74, 83, 87]) {
      box('Shaft bearing - schematic', [0.65, 0.7, 0.75], [frameX(frame), 2.8, z], m.engine, machinery);
    }
    const startFrame = side < 0 ? 95.5 : 96.8;
    const a = frameX(startFrame), b = frameX(startFrame + 2.5), middle = (BL.lower + BL.platform) / 2;
    stairs('Lower-to-platform stair first flight', a, b, side * 8.1, BL.lower, middle, 0.72, machinery);
    box('Engine-room stair mid-landing', [0.65, 0.08, 1.7], [b, middle - 0.04, side * 8.55], m.access, machinery);
    stairs('Lower-to-platform stair return', b, a, side * 9, middle, BL.platform, 0.72, machinery);
    floor('Stair exit bridge to platform', rectangle(startFrame - 0.3, startFrame - 0.03, side * 9 - 0.36, side * 9 + 0.36),
      BL.platform, platformFloors);
  }
  const roof = floor('Machinery-space overhead - below main deck', platformOutline(43, 104), 9.3, covers);
  roof.material = m.cover;
  function setLevel(value) {
    root.visible = value !== 'hidden';
    lower.visible = value !== 'platform'; platform.visible = value !== 'lower';
    root.userData.visibleLevel = value;
  }
  setLevel('all');
  return {
    root, lower, platform, machinery, covers, platformFloors, wtDoors, mainEngines,
    forwardRooms, foUpper, adjoiningRoom, dieselTank, serviceLift,
    setLevel,
    setDoorsOpen(value) { wtDoors.forEach(door => door.setOpen(value)); },
    setFullHeight(value) {
      m.upperWall.clippingPlanes = value ? [] : [upperClip]; m.upperWall.needsUpdate = true;
      m.lowerWall.clippingPlanes = value ? [] : [lowerClip]; m.lowerWall.needsUpdate = true;
    },
  };
}
