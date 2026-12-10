import * as THREE from 'three';
import { createLowerHullSkin, boreWallShape } from './tank-top-skin.js';
import { createEngineRoom } from './tank-top-engine.js';
import { createUnderwaterFittings } from './tank-top-underwater.js';
import { createMainDeck } from './tank-top-main-deck.js';
import { createUpperDeck } from './tank-top-upper.js';
import { createStudyAccommodation } from './tank-top-accommodation.js';
import {
  FIRST_FRAME, LAST_FRAME, LENGTH, TANK_TOP_BL, OUTLINE, LIFT, HATCHES,
  PARTITION_FRAME, FORWARD_DOOR, TANK_BAYS, MAIN_PROFILE, FRAME_PITCH, frameX, halfWidth, outerHalfWidth, roofBL,
  FORWARD_BL, FORWARD_ACCESS, FORWARD_SECTIONS, UNDERWATER, xFrame, forwardHalfWidth, forwardRoofBL,
} from './tank-top-data.js';

export function createTankTop() {
  const root = new THREE.Group();
  root.name = 'Zenobia - fresh tank-top reconstruction';
  root.userData = {
    source: 'TopView.HEIC', datum: 'Y in metres above BL', frameOrigin: FIRST_FRAME,
    framePitchMeanMetres: FRAME_PITCH, tankTopBL: TANK_TOP_BL, cargoEmpty: true,
    limitations: 'Photo-scaled plan study, not survey geometry. Stair flights, roof thickness and upper access continuations are inferred. Not for engineering or diving.',
  };
  const clip = new THREE.Plane(new THREE.Vector3(0, -1, 0), TANK_TOP_BL + 1.25);
  const chamberClip = new THREE.Plane(new THREE.Vector3(0, -1, 0), 4.3);
  const material = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.82, metalness: 0.22, ...extra });
  const m = {
    floor: material('#687974'), wall: material('#afbbb5', { clippingPlanes: [clip], clipShadows: true }),
    dark: material('#273c3e'), edge: material('#d4c17e'), lift: material('#3e807b'),
    access: material('#6695a0'), hatch: material('#8d9b91'), bolt: material('#d7d9ca'),
    door: material('#bdaf7c'), context: material('#29494d', { transparent: true, opacity: 0.48 }),
    chamber: material('#acb8af', { clippingPlanes: [chamberClip] }),
    tank: material('#4f6e70'), equipment: material('#7d8c83'),
    roof: material('#9badb0', { transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide }),
  };
  function group(name, parent = root) {
    const result = new THREE.Group(); result.name = name; parent.add(result); return result;
  }
  function box(name, dimensions, position, mat, parent = root) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(...dimensions), mat);
    mesh.name = name; mesh.position.set(...position); parent.add(mesh); return mesh;
  }
  function rod(name, a, b, radius, mat, parent = root) {
    const start = new THREE.Vector3(...a), end = new THREE.Vector3(...b);
    const delta = end.clone().sub(start);
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, delta.length(), 6), mat);
    mesh.name = name; mesh.position.copy(start.add(end).multiplyScalar(0.5));
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize());
    parent.add(mesh); return mesh;
  }
  function plate(name, points, y, mat, parent = root) {
    const shape = new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, -z)));
    const geometry = new THREE.ShapeGeometry(shape);
    geometry.rotateX(-Math.PI / 2);
    const pos = geometry.attributes.position;
    const uv = geometry.attributes.uv;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / LENGTH, 1 - (pos.getZ(i) + 8) / 16);
    const mesh = new THREE.Mesh(geometry, mat); mesh.name = name; mesh.position.y = y; parent.add(mesh);
    return mesh;
  }
  function solid(name, points, bottom, height, mat, parent) {
    const shape = new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, -z)));
    const geometry = new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false });
    geometry.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geometry, mat); mesh.name = name; mesh.position.y = bottom; parent.add(mesh);
    return mesh;
  }
  function roundedOpening(width, height, radius, bottom = 0) {
    const shape = new THREE.Shape(), left = -width / 2, right = width / 2, top = bottom + height;
    shape.moveTo(left + radius, bottom); shape.lineTo(right - radius, bottom);
    shape.quadraticCurveTo(right, bottom, right, bottom + radius);
    shape.lineTo(right, top - radius); shape.quadraticCurveTo(right, top, right - radius, top);
    shape.lineTo(left + radius, top); shape.quadraticCurveTo(left, top, left, top - radius);
    shape.lineTo(left, bottom + radius); shape.quadraticCurveTo(left, bottom, left + radius, bottom);
    return shape;
  }
  const outline = [
    ...OUTLINE.map(([f, w]) => [frameX(f), -w]),
    ...OUTLINE.toReversed().map(([f, w]) => [frameX(f), w]),
  ];
  const floor = plate('Tank-top floor - 1500 mm above BL', outline, TANK_TOP_BL, m.floor);
  const overlay = new THREE.Mesh(floor.geometry, new THREE.MeshBasicMaterial({
    transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1,
  }));
  overlay.name = 'Calibrated source photograph overlay'; overlay.position.y = TANK_TOP_BL + 0.018;
  root.add(overlay);
  const roofFrames = [...new Set([...OUTLINE, ...MAIN_PROFILE].map(([frame]) => frame))].sort((a, b) => a - b);
  const roofVertices = [], roofIndices = [];
  roofFrames.forEach((frame, i) => {
    roofVertices.push(frameX(frame), roofBL(frame), -halfWidth(frame), frameX(frame), roofBL(frame), halfWidth(frame));
    if (i) {
      const n = i * 2;
      roofIndices.push(n - 2, n - 1, n, n - 1, n + 1, n);
    }
  });
  const roofGeometry = new THREE.BufferGeometry();
  roofGeometry.setAttribute('position', new THREE.Float32BufferAttribute(roofVertices, 3));
  roofGeometry.setIndex(roofIndices); roofGeometry.computeVertexNormals();
  const roof = new THREE.Mesh(roofGeometry, m.roof);
  roof.name = 'Main-deck underside - inferred thickness'; root.add(roof); roof.visible = false;
  const overheadHatchMaterial = m.roof.clone();
  overheadHatchMaterial.color.set('#527f77'); overheadHatchMaterial.opacity = 0.6;
  const hatchLength = (frameX(170) - frameX(140)) / 6;
  for (let i = 0; i < 6; i++) {
    box('Closed main-deck folding flush hatch above lift - frame 140 to 170',
      [hatchLength - 0.02, 0.08, 6.65],
      [frameX(140) + hatchLength * (i + 0.5), roofBL(150), -3.675],
      overheadHatchMaterial, roof);
  }

  const walls = group('Cargo boundary bulkheads');
  for (const sign of [-1, 1]) {
    const recesses = sign < 0 ? [[104, 105.3], [175.2, 176.8]] : [[154.2, 156.8], [200, 203]];
    const frames = [...new Set([...roofFrames, ...recesses.flat()])].sort((a, b) => a - b);
    for (let i = 1; i < frames.length; i++) {
      const a = frames[i - 1], b = frames[i];
      if (recesses.some(([start, end]) => (a + b) / 2 > start && (a + b) / 2 < end)) continue;
      const aw = halfWidth(a), bw = halfWidth(b);
      const ax = frameX(a), bx = frameX(b), az = sign * aw, bz = sign * bw;
      const geometry = new THREE.BufferGeometry();
      const vertices = [];
      for (const offset of [-0.05, 0.05]) {
        vertices.push(ax, TANK_TOP_BL, az + offset, bx, TANK_TOP_BL, bz + offset,
          ax, roofBL(a), az + offset, bx, roofBL(b), bz + offset);
      }
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
      geometry.setIndex([0, 2, 1, 1, 2, 3, 4, 5, 6, 5, 7, 6, 2, 6, 3, 3, 6, 7, 0, 4, 2, 2, 4, 6, 1, 3, 5, 3, 7, 5]);
      geometry.computeVertexNormals();
      const wall = new THREE.Mesh(geometry, m.wall);
      wall.name = 'Wing-tank / cargo bulkhead'; walls.add(wall);
      for (let f = Math.ceil(a / 3) * 3; f < b; f += 3) {
        const height = roofBL(f) - TANK_TOP_BL;
        const z = sign * halfWidth(f);
        box('Boundary stiffener - indicative scantling', [0.09, height, 0.16],
          [frameX(f), TANK_TOP_BL + height / 2, z - sign * 0.06], m.wall, walls);
      }
    }
  }
  for (const frame of [LAST_FRAME]) {
    const h = roofBL(frame) - TANK_TOP_BL;
    box('Transverse cargo end bulkhead', [0.12, h, halfWidth(frame) * 2],
      [frameX(frame), TANK_TOP_BL + h / 2, 0], m.wall, walls);
  }
  const separation = group('Continuous cargo / engine-room bulkhead - frame 104');
  separation.userData = { frame: 104, fullHeightBoundary: true, noUnverifiedOpening: true };
  const boundaryShape = new THREE.Shape([
    new THREE.Vector2(-11.1, 9.3), new THREE.Vector2(-11.1, 5.5), new THREE.Vector2(-10, 1.5),
    new THREE.Vector2(-3, 0.12), new THREE.Vector2(3, 0.12), new THREE.Vector2(10, 1.5),
    new THREE.Vector2(11.1, 5.5), new THREE.Vector2(11.1, 9.3),
  ]);
  const boundaryGeometry = new THREE.ExtrudeGeometry(boundaryShape, { depth: 0.16, bevelEnabled: false });
  const boundaryPositions = boundaryGeometry.attributes.position;
  for (let i = 0; i < boundaryPositions.count; i++) {
    boundaryPositions.setXYZ(i, boundaryPositions.getZ(i) - 0.08, boundaryPositions.getY(i), -boundaryPositions.getX(i));
  }
  boundaryGeometry.computeVertexNormals();
  const boundaryMaterial = material('#adb9b1');
  const boundary = new THREE.Mesh(boundaryGeometry, boundaryMaterial);
  boundary.name = 'Solid shared transverse compartment boundary'; separation.add(boundary);
  for (const z of [-6.6, -4.4, -2.2, 0, 2.2, 4.4, 6.6]) {
    box('Engine/cargo bulkhead web stiffener', [0.15, 7.6, 0.11], [-0.15, 5.4, z], boundaryMaterial, separation);
  }

  const context = group('Wing-tank boundary context - no tank interiors');
  for (const [a, b, number] of TANK_BAYS) {
    for (const sign of [-1, 1]) {
      const points = [
        [frameX(a), sign * halfWidth(a)], [frameX(b), sign * halfWidth(b)],
        [frameX(b), sign * outerHalfWidth(b)], [frameX(a), sign * outerHalfWidth(a)],
      ];
      const mesh = plate(`Bottom and side tank No ${number} ${sign < 0 ? 'port' : 'starboard'} - outline only`,
        points, TANK_TOP_BL - 0.08, m.context, context);
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry),
        new THREE.LineBasicMaterial({ color: '#56777a', transparent: true, opacity: 0.6 }));
      edges.position.y = mesh.position.y + 0.01; context.add(edges);
    }
  }

  const lift = group('Port wire-operated cargo elevator');
  lift.userData = { ...LIFT, footprintScaled: true };
  const liftLength = frameX(LIFT.foreFrame) - frameX(LIFT.aftFrame);
  const liftWidth = LIFT.starboardZ - LIFT.portZ;
  const liftX = (frameX(LIFT.aftFrame) + frameX(LIFT.foreFrame)) / 2;
  const liftZ = (LIFT.portZ + LIFT.starboardZ) / 2;
  box('Lift platform flush with tank top', [liftLength, 0.16, liftWidth], [liftX, TANK_TOP_BL - 0.08, liftZ], m.lift, lift);
  for (const z of [LIFT.portZ, LIFT.starboardZ]) {
    box('Lift edge', [liftLength, 0.008, 0.09], [liftX, TANK_TOP_BL + 0.004, z], m.edge, lift);
  }
  for (const f of [LIFT.aftFrame, LIFT.foreFrame]) {
    box('Lift end edge', [0.09, 0.008, liftWidth], [frameX(f), TANK_TOP_BL + 0.004, liftZ], m.edge, lift);
    box('Lift side guide - indicative', [0.15, roofBL(f) - TANK_TOP_BL, 0.15],
      [frameX(f), (roofBL(f) + TANK_TOP_BL) / 2, LIFT.portZ - 0.1], m.dark, lift);
  }
  for (let i = 1; i < 12; i++) {
    box('Lift deck seam', [0.018, 0.002, liftWidth - 0.16],
      [frameX(LIFT.aftFrame) + liftLength * i / 12, TANK_TOP_BL + 0.001, liftZ], m.dark, lift);
  }

  const hatches = group('Flush WT bolted hatches - no pillars');
  const transform = new THREE.Object3D();
  const covers = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.5, 0.5, 0.012, 16), m.hatch, HATCHES.length);
  const rims = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.5, 0.5, 0.01, 16), m.dark, HATCHES.length);
  const bolts = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.027, 0.027, 0.006, 6), m.bolt, HATCHES.length * 4);
  covers.name = '644 × 444 flush oval covers'; rims.name = 'Flush hatch rims'; bolts.name = 'Hatch bolts';
  HATCHES.forEach(({ frame, z }, i) => {
    transform.scale.set(0.644, 1, 0.444);
    transform.position.set(frameX(frame), TANK_TOP_BL - 0.001, z); transform.updateMatrix();
    covers.setMatrixAt(i, transform.matrix);
    transform.scale.set(0.73, 1, 0.53);
    transform.position.y = TANK_TOP_BL - 0.003; transform.updateMatrix(); rims.setMatrixAt(i, transform.matrix);
    transform.scale.set(1, 1, 1);
    for (let j = 0; j < 4; j++) {
      transform.position.set(frameX(frame) + (j < 2 ? -0.26 : 0.26), TANK_TOP_BL + 0.007, z + (j % 2 ? -0.16 : 0.16));
      transform.updateMatrix(); bolts.setMatrixAt(i * 4 + j, transform.matrix);
    }
  });
  hatches.add(rims, covers, bolts);

  const partition = group('Folding doors - frame 169 - closed at sinking');
  partition.userData = { frame: PARTITION_FRAME, foldsInto: 'larger aft lower cargo hold', closedAtSinking: true };
  const partitionWidth = halfWidth(PARTITION_FRAME) * 2;
  const partitionHeight = roofBL(PARTITION_FRAME) - TANK_TOP_BL;
  const leaves = [];
  for (let i = 0; i < 12; i++) {
    const leaf = box('Folding steel leaf - simplified', [0.12, partitionHeight, partitionWidth / 12],
      [frameX(PARTITION_FRAME), TANK_TOP_BL + partitionHeight / 2, -partitionWidth / 2 + partitionWidth * (i + 0.5) / 12], m.wall, partition);
    leaves.push(leaf);
  }
  function setPartitionOpen(open) {
    leaves.forEach((leaf, i) => {
      const side = i < 6 ? -1 : 1, n = i % 6;
      const foldAngle = Math.PI * 0.43;
      const foldedHalfDepth = Math.sin(foldAngle) * partitionWidth / 24 + Math.cos(foldAngle) * 0.06;
      leaf.position.x = frameX(PARTITION_FRAME) - foldedHalfDepth - 0.05 - n * 0.18;
      leaf.position.z = open ? side * (partitionWidth / 2 - 0.36) : -partitionWidth / 2 + partitionWidth * (i + 0.5) / 12;
      leaf.rotation.y = open ? (i % 2 ? 1 : -1) * foldAngle : 0;
      if (!open) leaf.position.x = frameX(PARTITION_FRAME);
    });
    partition.userData.open = open;
  }
  setPartitionOpen(false);

  const access = group('Plan-matched stairs, ladders and forward access');
  function flight(name, x, startZ, endZ, bottom, top, width, parent = access) {
    const steps = Math.ceil((top - bottom) / 0.23);
    for (let i = 0; i < steps; i++) {
      box(name, [width, 0.065, Math.abs(endZ - startZ) / steps + 0.045],
        [x, bottom + (top - bottom) * (i + 1) / steps, startZ + (endZ - startZ) * (i + 0.5) / steps], m.access, parent);
    }
    for (const sign of [-1, 1]) {
      rod('Stair handrail', [x + sign * width / 2, bottom + 0.9, startZ],
        [x + sign * width / 2, top + 0.9, endZ], 0.027, m.dark, parent);
      rod('Stair stringer', [x + sign * width / 2, bottom - 0.04, startZ],
        [x + sign * width / 2, top - 0.04, endZ], 0.045, m.dark, parent);
      for (const t of [0, 0.5, 1]) {
        const y = bottom + (top - bottom) * t, z = startZ + (endZ - startZ) * t;
        rod('Stair handrail stanchion', [x + sign * width / 2, y, z],
          [x + sign * width / 2, y + 0.9, z], 0.022, m.dark, parent);
      }
    }
  }
  const stairX = frameX(155.5), stairTop = roofBL(155.5);
  const middle = (TANK_TOP_BL + stairTop) / 2;
  box('Starboard stair recess floor', [2.4, 0.14, 2.85], [stairX, TANK_TOP_BL - 0.07, 8.05], m.dark, access);
  for (const x of [frameX(154.2), frameX(156.8)]) {
    box('Stair trunk side bulkhead', [0.09, stairTop - TANK_TOP_BL, 2.85],
      [x, (stairTop + TANK_TOP_BL) / 2, 8.05], m.wall, access);
  }
  box('Stair trunk outer bulkhead', [frameX(156.8) - frameX(154.2), stairTop - TANK_TOP_BL, 0.09],
    [stairX, (stairTop + TANK_TOP_BL) / 2, 9.46], m.wall, access);
  flight('Starboard escape lower flight - inferred', stairX - 0.45, 6.95, 9.05, TANK_TOP_BL, middle, 0.75);
  box('Intermediate stair landing - inferred', [1.8, 0.09, 0.7], [stairX, middle, 9.1], m.access, access);
  flight('Starboard escape upper flight - inferred', stairX + 0.45, 9.05, 6.95, middle, stairTop, 0.75);

  function escapeLadder(frame, name) {
    const x = frameX(frame), z = -halfWidth(frame) - 0.48, top = roofBL(frame);
    box(`${name} recess floor`, [1.4, 0.1, 1.1], [x, TANK_TOP_BL - 0.05, z], m.dark, access);
    for (const offset of [-0.66, 0.66]) {
      box(`${name} trunk side`, [0.08, top - TANK_TOP_BL, 1.1],
        [x + offset, (top + TANK_TOP_BL) / 2, z], m.wall, access);
    }
    box(`${name} trunk back`, [1.4, top - TANK_TOP_BL, 0.08],
      [x, (top + TANK_TOP_BL) / 2, z - 0.55], m.wall, access);
    for (const dx of [-0.24, 0.24]) rod('Escape ladder stile', [x + dx, TANK_TOP_BL + 0.1, z], [x + dx, top, z], 0.032, m.access, access);
    for (let y = TANK_TOP_BL + 0.25; y < top; y += 0.28) rod('Escape ladder rung', [x - 0.24, y, z], [x + 0.24, y, z], 0.022, m.access, access);
    box(`${name} upper hatch - cross-plan inferred`, [0.6, 0.055, 0.6], [x, top, z], m.edge, access);
  }
  escapeLadder(104.5, 'Aft port escape');
  escapeLadder(176, 'Forward port escape');

  const door = group('Enclosed forward staircase - WT personnel entrance', access);
  const d = FORWARD_DOOR, dx = frameX(d.frame);
  const wallSlope = (halfWidth(203) - halfWidth(194)) / (frameX(203) - frameX(194));
  door.position.set(dx, d.sillBL, d.z); door.rotation.y = -Math.atan(wallSlope);
  door.userData = {
    ...d, dimensionsPrinted: true, personnelOnly: true, enclosedStairs: true,
    photoReferences: ['wreck-door-201.jpg', 'wreck-stairwell.jpg'],
    photoDerived: 'Rounded doorway, plated wall, steep open steel stairs, handrails and service runs',
    inferred: 'Frame alignment, radius, coaming, flight count and landing elevations',
    accessLevels: FORWARD_ACCESS,
  };
  const uMin = (frameX(200) - dx) / Math.cos(door.rotation.y);
  const uMax = (frameX(203) - dx) / Math.cos(door.rotation.y);
  const shaftDepth = 2.1, shaftHeight = roofBL(d.frame) - d.sillBL;
  box('Enclosed stair floor', [uMax - uMin, 0.1, shaftDepth],
    [(uMin + uMax) / 2, -0.05, shaftDepth / 2], m.floor, door);
  const entrance = new THREE.Shape([
    new THREE.Vector2(uMin, 0), new THREE.Vector2(uMax, 0),
    new THREE.Vector2(uMax, shaftHeight), new THREE.Vector2(uMin, shaftHeight),
  ]);
  entrance.holes.push(roundedOpening(d.width, d.height, d.cornerRadius, d.coaming));
  const entranceGeometry = new THREE.ExtrudeGeometry(entrance, { depth: 0.16, bevelEnabled: false, curveSegments: 8 });
  const entranceWall = new THREE.Mesh(entranceGeometry, m.chamber);
  entranceWall.name = 'Solid stair entrance bulkhead - single rounded personnel aperture';
  entranceWall.position.z = -0.08; door.add(entranceWall);
  const collar = roundedOpening(d.width + 0.14, d.height + 0.14, d.cornerRadius + 0.07, d.coaming - 0.07);
  collar.holes.push(roundedOpening(d.width, d.height, d.cornerRadius, d.coaming));
  const collarMesh = new THREE.Mesh(new THREE.ExtrudeGeometry(collar, { depth: 0.035, bevelEnabled: false, curveSegments: 8 }), m.edge);
  collarMesh.name = 'Photo-informed radiused steel door collar'; collarMesh.position.z = -0.115; door.add(collarMesh);
  for (const x of [uMin + 0.08, uMax - 0.08]) {
    box('Photo-informed entrance wall web', [0.09, shaftHeight, 0.18], [x, shaftHeight / 2, -0.1], m.chamber, door);
  }
  box('Entrance header stiffener', [uMax - uMin, 0.09, 0.18],
    [(uMax + uMin) / 2, d.coaming + d.height + 0.4, -0.1], m.chamber, door);
  box('Stair enclosure aft wall', [0.12, shaftHeight, shaftDepth],
    [uMin, shaftHeight / 2, shaftDepth / 2], m.chamber, door);
  box('Stair enclosure outboard wall', [uMax - uMin, shaftHeight, 0.12],
    [(uMin + uMax) / 2, shaftHeight / 2, shaftDepth], m.chamber, door);
  const landingRise = FORWARD_BL - TANK_TOP_BL;
  for (const [min, max] of [[0, 1.2], [2, shaftDepth]]) {
    box('Stair enclosure forward return', [0.12, shaftHeight, max - min],
      [uMax, shaftHeight / 2, (min + max) / 2], m.chamber, door);
  }
  box('Forward-room landing opening sill', [0.12, landingRise, 0.8],
    [uMax, landingRise / 2, 1.6], m.chamber, door);
  box('Forward-room landing opening lintel', [0.12, shaftHeight - landingRise - 1.8, 0.8],
    [uMax, (shaftHeight + landingRise + 1.8) / 2, 1.6], m.chamber, door);
  flight('Enclosed forward stair treads', 0.15, 0.35, 1.4, d.coaming, landingRise, 0.75, door);
  box('Enclosed engine-room landing', [uMax - uMin, 0.1, 0.7],
    [(uMin + uMax) / 2, landingRise - 0.05, 1.75], m.access, door);
  const upperLanding = (landingRise + shaftHeight) / 2;
  flight('Photo-informed steep steel flight - upper connection inferred',
    uMin + 0.48, 1.65, 0.3, landingRise, upperLanding, 0.72, door);
  box('Intermediate stair landing - level inferred', [uMax - uMin, 0.1, 0.55],
    [(uMin + uMax) / 2, upperLanding - 0.05, 0.275], m.access, door);
  for (const x of [uMin + 0.06, uMin + 0.17]) {
    rod('Photo-informed service run beside stairs', [x, landingRise + 0.2, 1.7],
      [x, upperLanding + 0.2, 0.25], 0.035, m.dark, door);
  }
  const continuation = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(uMin + 0.48, upperLanding + 0.05, 0.275),
      new THREE.Vector3(uMin + 0.48, shaftHeight - 0.1, 0.275),
    ]),
    new THREE.LineDashedMaterial({ color: '#e9c774', dashSize: 0.16, gapSize: 0.1 }),
  );
  continuation.name = 'Untraced upper access continuation - symbolic marker, not stair geometry';
  continuation.userData = { schematicMarker: true, destination: 'Forward upper deck', notActualAlignment: true };
  continuation.computeLineDistances(); door.add(continuation);
  const stairRoof = box('Forward stair enclosure cover', [uMax - uMin, 0.1, shaftDepth],
    [(uMin + uMax) / 2, shaftHeight, shaftDepth / 2], m.roof, door);
  stairRoof.visible = false;
  const leafShape = roundedOpening(d.width + 0.04, d.height + 0.04, d.cornerRadius + 0.02, d.coaming - 0.02);
  const doorLeaf = new THREE.Mesh(new THREE.ExtrudeGeometry(leafShape, { depth: 0.07, bevelEnabled: false, curveSegments: 8 }), m.door);
  doorLeaf.name = 'Sliding WT door leaf'; doorLeaf.position.z = -0.2; door.add(doorLeaf);
  rod('Personnel door overhead track', [-d.width * 1.7, d.coaming + d.height + 0.15, -0.2],
    [d.width / 2 + 0.05, d.coaming + d.height + 0.15, -0.2], 0.025, m.dark, door);
  box('Personnel door threshold', [d.width, d.coaming, 0.24], [0, d.coaming / 2, -0.02], m.dark, door);
  box('Door handle', [0.035, 0.25, 0.1], [d.width / 2 - 0.12, d.coaming + 0.95, -0.06], m.dark, doorLeaf);
  function setDoorOpen(open) {
    doorLeaf.position.x = open ? -(d.width + 0.08) : 0;
    door.userData.open = open;
  }
  setDoorOpen(false);

  const forward = group('Forward machinery space and plan-read chambers');
  forward.userData = { source: 'TopView.HEIC / FORW. ENG. ROOM', floorBL: FORWARD_BL, heightsEstimated: true };
  const forwardRoof = group('Forward chamber covers');
  forwardRoof.visible = false;
  const forwardOutline = [
    ...FORWARD_SECTIONS.map(([f, width]) => [frameX(f), -width]),
    ...FORWARD_SECTIONS.toReversed().map(([f, width]) => [frameX(f), width]),
  ];
  const firstFloor = FORWARD_SECTIONS.filter(([f]) => f < 224.1).concat([[224.1, forwardHalfWidth(224.1)]]);
  const secondFloor = [[226.9, forwardHalfWidth(226.9)], ...FORWARD_SECTIONS.filter(([f]) => f > 226.9)];
  for (const [i, sections] of [firstFloor, secondFloor].entries()) {
    plate(i ? 'Forward equipment floor beyond thruster' : 'Forward engine-room floor - 2400 above BL',
      [...sections.map(([f, width]) => [frameX(f), -width]), ...sections.toReversed().map(([f, width]) => [frameX(f), width])],
      FORWARD_BL, m.floor, forward);
  }
  for (const side of [-1, 1]) {
    const wing = [
      ...FORWARD_SECTIONS.map(([f, width]) => [frameX(f), side * width]),
      ...FORWARD_SECTIONS.toReversed().map(([f]) => [frameX(f), side * outerHalfWidth(f)]),
    ];
    plate('Forward wing-tank tops - context only', wing, FORWARD_BL, m.context, forward);
    for (let i = 1; i < FORWARD_SECTIONS.length; i++) {
      const [a, aw] = FORWARD_SECTIONS[i - 1], [b, bw] = FORWARD_SECTIONS[i];
      const ax = frameX(a), bx = frameX(b), az = side * aw, bz = side * bw;
      const h = forwardRoofBL(a) - FORWARD_BL;
      if (a === 221 && b === 227) {
        const geometry = new THREE.ExtrudeGeometry(boreWallShape(ax, bx, FORWARD_BL, forwardRoofBL(a)),
          { depth: 0.1, bevelEnabled: false });
        const positions = geometry.attributes.position;
        for (let j = 0; j < positions.count; j++) {
          positions.setZ(j, side * forwardHalfWidth(xFrame(positions.getX(j))) + positions.getZ(j) - 0.05);
        }
        geometry.computeVertexNormals();
        const wall = new THREE.Mesh(geometry, m.chamber);
        wall.name = 'Bow equipment boundary with actual thruster penetration'; forward.add(wall);
        continue;
      }
      const wall = box('Forward machinery-space side bulkhead', [Math.hypot(bx - ax, bz - az), h, 0.1],
        [(ax + bx) / 2, FORWARD_BL + h / 2, (az + bz) / 2], m.chamber, forward);
      wall.rotation.y = -Math.atan2(bz - az, bx - ax);
    }
  }
  for (const frame of [221, 227, 236]) {
    const h = forwardRoofBL(frame) - FORWARD_BL;
    box('Forward chamber transverse bulkhead', [0.1, h, forwardHalfWidth(frame) * 2],
      [frameX(frame), FORWARD_BL + h / 2, 0], m.chamber, forward);
  }
  for (const [min, max] of [[-6.6, -3.35], [5.6, 6.6]]) {
    const h = forwardRoofBL(203) - FORWARD_BL;
    box('Forward room aft wing bulkhead', [0.1, h, max - min],
      [frameX(203), FORWARD_BL + h / 2, (min + max) / 2], m.chamber, forward);
  }
  for (const [a, b, name] of [[203, 221, 'Forward machinery space'], [221, 227, 'Bow-thruster equipment chamber'], [227, 236, 'Unlabelled forward enclosed space']]) {
    const points = [
      [frameX(a), -forwardHalfWidth(a)], [frameX(b), -forwardHalfWidth(b)],
      [frameX(b), forwardHalfWidth(b)], [frameX(a), forwardHalfWidth(a)],
    ];
    const space = group(name, forward);
    space.userData = { aftFrame: a, foreFrame: b, floorBL: FORWARD_BL, boundaryApproximate: true };
    plate(`${name} overhead cover`, points, forwardRoofBL((a + b) / 2), m.roof, forwardRoof);
  }
  const sewage = solid('Port sewage tank - closed, height inferred', [
    [frameX(209), -9.1], [frameX(212), -8.4],
    [frameX(212), -4.95], [frameX(209), -5.55],
  ], FORWARD_BL, 1.25, m.tank, forward);
  sewage.userData = { identificationPrinted: true, heightEstimated: true };
  solid('Trim tank (WB) in bottom - closed, extent approximate', [
    [frameX(203), -6.5], [frameX(221), -2.8], [frameX(221), 2.8], [frameX(203), 6.5],
  ], 1.25, FORWARD_BL - 1.35, m.tank, forward);
  for (const [frame, z, length, width] of [[204.8, -3.1, 1.25, 1.65], [205.3, 3.7, 1.3, 1.7], [207.7, 3.7, 1.2, 1.65]]) {
    const equipment = box('Plan-marked equipment box - function unlabelled', [length, 1.1, width],
      [frameX(frame), FORWARD_BL + 0.55, z], m.equipment, forward);
    equipment.userData = { functionUnknown: true, heightEstimated: true };
    box('Equipment cover seam', [length + 0.025, 0.035, width + 0.025],
      [frameX(frame), FORWARD_BL + 1.1, z], m.dark, forward);
  }
  for (const [frame, z, width] of [[216.5, -4.1, 3.5], [217, 5.1, 2]]) {
    box('Forward engine-room ventilation trunk - height inferred', [1.3, 1.5, width],
      [frameX(frame), FORWARD_BL + 0.75, z], m.equipment, forward);
    for (let i = 0; i < 6; i++) {
      box('Vent grille', [0.055, 0.025, width - 0.15],
        [frameX(frame) - 0.45 + i * 0.18, FORWARD_BL + 1.51, z], m.dark, forward);
    }
  }
  box('Bow-thruster drive housing above tunnel - simplified envelope', [2.05, 1.2, 1.7],
    [frameX(UNDERWATER.thrusterFrame), 4.9, 0], m.equipment, forward);
  for (const sign of [-1, 1]) {
    box('Raised access over thruster - clearance reconstructed', [frameX(227.4) - frameX(223.6), 0.08, 0.55],
      [(frameX(227.4) + frameX(223.6)) / 2, 4.35, sign * 1.45], m.access, forward);
    for (const frame of [223.6, 227.4]) {
      const x = frameX(frame), z = sign * 1.45;
      for (const offset of [-0.22, 0.22]) {
        rod('Bow-equipment access ladder stile', [x + offset, FORWARD_BL, z], [x + offset, 4.4, z], 0.025, m.access, forward);
      }
      for (let y = FORWARD_BL + 0.25; y < 4.4; y += 0.25) {
        rod('Bow-equipment access rung', [x - 0.22, y, z], [x + 0.22, y, z], 0.02, m.access, forward);
      }
    }
  }
  const forwardHatch = group('WT bolted hatch 600 × 400 - coaming 100', forward);
  forwardHatch.userData = { width: 0.6, depth: 0.4, coaming: 0.1, dimensionsPrinted: true };
  box('100 mm hatch coaming', [0.66, 0.1, 0.46], [frameX(219.6), FORWARD_BL + 0.05, 0.65], m.dark, forwardHatch);
  box('Closed bolted hatch cover', [0.6, 0.02, 0.4], [frameX(219.6), FORWARD_BL + 0.11, 0.65], m.edge, forwardHatch);

  const skin = createLowerHullSkin();
  root.add(skin.root);
  const engine = createEngineRoom();
  root.add(engine.root);
  const lowerDeck = new THREE.Group(); lowerDeck.name = 'Lower deck and machinery study'; root.add(lowerDeck);
  for (const child of [...root.children]) if (child !== lowerDeck && child !== skin.root) lowerDeck.add(child);
  const underwater = createUnderwaterFittings(); root.add(underwater.root);
  const mainDeck = createMainDeck(); root.add(mainDeck.root);
  access.getObjectByName('Aft port escape upper hatch - cross-plan inferred')?.removeFromParent();
  const upperDeck = createUpperDeck(mainDeck); root.add(upperDeck.root, upperDeck.loading);
  const accommodation = createStudyAccommodation(); root.add(accommodation.root);
  upperDeck.loading.visible = false;
  return {
    root, floor, overlay, roof, context, lift, hatches, access, partition, door,
    forward, forwardRoof, stairRoof, skin, engine, separation, lowerDeck, underwater, mainDeck, upperDeck, accommodation,
    setDeckMode(mode) {
      lowerDeck.visible = ['lower', 'both', 'all'].includes(mode);
      mainDeck.root.visible = ['main', 'both', 'all'].includes(mode);
      upperDeck.root.visible = ['upper', 'all'].includes(mode);
      accommodation.root.visible = ['accommodation', 'all'].includes(mode);
      upperDeck.shelterRoof.visible = !accommodation.root.visible;
      upperDeck.loading.visible = ['main', 'both', 'upper', 'all'].includes(mode);
      upperDeck.ramp.visible = !mainDeck.root.visible;
      upperDeck.front.visible = !mainDeck.root.visible;
      if (mode === 'all') mainDeck.setBowLevel('all');
      mainDeck.weatherDeck.visible = mainDeck.bowLevels.userData.display === 'all' && !upperDeck.root.visible;
      root.userData.visibleDecks = mode;
    },
    setBowLevel(value) {
      mainDeck.setBowLevel(value);
      if (upperDeck.root.visible) mainDeck.weatherDeck.visible = false;
    },
    setPartitionOpen, setDoorOpen,
    setFullHeight(value) {
      m.wall.clippingPlanes = value ? [] : [clip];
      m.chamber.clippingPlanes = value ? [] : [chamberClip];
      m.wall.needsUpdate = true; m.chamber.needsUpdate = true;
      engine.setFullHeight(value);
      mainDeck.setFullHeight(value);
      upperDeck.setFullHeight(value);
      accommodation.setFullHeight(value);
    },
  };
}
