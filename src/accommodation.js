import * as THREE from 'three';
import { VESSEL } from './data.js';

const frameX = frame => VESSEL.shelterFore + (frame - 223) * 0.8;
const estimated = 'Scaled from photographed, skewed plans; not surveyed. Upper storeys assumed 2.8 m.';

export const ACCOMMODATION_LEVELS = Object.freeze([
  { id: 'a', name: 'A-deck · passengers', y: 0, aft: VESSEL.shelterAft, fore: VESSEL.shelterFore, width: 22.2, drawing: 5, summary: 'Six cabin rows and three longitudinal corridors, aft hall / reception, forward messes, provisions and galley. Bar occupies the port strip; restaurant is predominantly starboard. Both end at the forward house bulkhead, leaving open foredeck. The drawings label both 2 PASS and 3 PASS cabins; individual berth arrangements are unresolved.' },
  { id: 'b', name: 'B-deck · crew & officers', y: 2.8, aft: frameX(141), fore: frameX(215), width: 22.2, drawing: 3, summary: 'Open aft seating and side decks surround a narrow crew block. Hospital, bathroom, sauna and recreation adjoin its forward end; engineers are port, master and chief officer starboard. Room dimensions and storey elevation estimated.' },
  { id: 'c', name: 'C-deck · services & radio', y: 5.6, aft: frameX(151), fore: frameX(201), width: 22.2, drawing: 2, summary: 'Stepped open working / boat deck; emergency generator to port and fan room to starboard, then electrical, wireless, radio and officers’ rooms forward. Boat lengths follow the labelled feet; placements and dimensions scaled, not surveyed.' },
  { id: 'nav', name: 'Navigation deck · wheelhouse', y: 8.4, aft: frameX(195), fore: frameX(206), width: 22.2, drawing: 1, summary: 'Shallow wheelhouse forward of a transverse open wing arrangement, with two bearing-compass positions and a labelled hinged hatch. Glazing and instruments simplified.' },
  { id: 'd', name: 'D-deck · mast & roof fittings', y: 11.2, aft: frameX(175), fore: frameX(206), width: 12.8, drawing: 1, summary: 'Open, stepped roof / working deck with folding mast, hinged hatch and crane-base indication. Small aerials omitted where unreadable. Roof outline and equipment dimensions approximate.' },
].map(data => Object.freeze(data)));

const unitBox = new THREE.BoxGeometry(1, 1, 1);
const material = (color, options = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, metalness: 0.12, ...options });
const wallMat = material('#c4ccb7');
const exteriorMat = material('#e7e7dc');
const floorMat = material('#6e9281');
const glassMat = material('#2d5756', { metalness: 0.5, roughness: 0.25, transparent: true, opacity: 0.65, side: THREE.DoubleSide });
const metalMat = material('#759184');
const berthMat = material('#d4cda9');
const timberMat = material('#ae9b71');
const serviceMat = material('#739794');
const cabinMat = material('#9eaf91');
const publicMat = material('#c0b392');
const corridorMat = material('#d5cda6');
const WALL_HEIGHT = 2.5;

function box(parent, name, x, y, z, width, height, depth, mat) {
  const mesh = new THREE.Mesh(unitBox, mat);
  mesh.name = name;
  mesh.position.set(x, y, z);
  mesh.scale.set(width, height, depth);
  parent.add(mesh);
  return mesh;
}

function segment(parent, x1, z1, x2, z2, mat = wallMat, height = WALL_HEIGHT, bottom = 0) {
  if (Math.hypot(x2 - x1, z2 - z1) < 0.001) return;
  const wall = box(parent, 'Interpreted partition', (x1 + x2) / 2, bottom + height / 2, (z1 + z2) / 2, Math.hypot(x2 - x1, z2 - z1), height, 0.08, mat);
  wall.rotation.y = -Math.atan2(z2 - z1, x2 - x1);
  wall.userData = { endpoints: [[x1, z1], [x2, z2]], bottom, height };
  return wall;
}

function room(level, name, aft, fore, port, starboard, options = {}) {
  const { type = 'service', door = 'aft', label = false, capacity } = options;
  const x = (aft + fore) / 2, z = (port + starboard) / 2;
  const group = new THREE.Group();
  group.name = name;
  group.userData = {
    kind: 'compartment', level: level.data.id, boundsMetres: { aft, fore, port, starboard },
    evidence: { source: 'Supplied original Zenobia plan photographs', identification: options.identification || 'Named or grouped space readable in drawing', geometry: 'Approximate traced boundaries', furniture: 'Schematic symbols, not a berth or equipment survey' },
    ...(capacity ? { drawnPassengerCapacity: capacity } : {}),
  };
  level.rooms.add(group);
  box(group, `${name} floor zone`, x, 0.025, z, fore - aft - 0.08, 0.035, starboard - port - 0.08, type === 'cabin' ? cabinMat : type === 'public' ? publicMat : serviceMat);
  const sides = {
    aft: [aft, port, aft, starboard], fore: [fore, port, fore, starboard],
    port: [aft, port, fore, port], starboard: [aft, starboard, fore, starboard],
  };
  for (const [side, [x1, z1, x2, z2]] of Object.entries(sides)) {
    if (options.openSides?.includes(side)) continue;
    if (side !== door) segment(level.walls, x1, z1, x2, z2);
    else {
      const length = Math.hypot(x2 - x1, z2 - z1);
      const width = Math.min(0.85, length * 0.55);
      const t = (length - width) / 2 / length;
      segment(level.walls, x1, z1, x1 + (x2 - x1) * t, z1 + (z2 - z1) * t);
      segment(level.walls, x2 - (x2 - x1) * t, z2 - (z2 - z1) * t, x2, z2);
      // A lintel preserves a real opening rather than painting a door over a wall.
      segment(level.walls, x1 + (x2 - x1) * t, z1 + (z2 - z1) * t, x2 - (x2 - x1) * t, z2 - (z2 - z1) * t, wallMat, 0.35, 2.15);
      group.userData.door = { side, x: (x1 + x2) / 2, z: (z1 + z2) / 2, width, height: 2.15, geometry: 'Opening location inferred on drawing-facing wall' };
    }
  }
  if (type === 'cabin') {
    box(group, 'Schematic berth symbol; bunk count unresolved', x, 0.3, z, Math.min(1.95, fore - aft - 0.5), 0.45, 0.7, berthMat);
  }
  if (label) level.labels.push({ text: name, x, z });
  return group;
}

function corridor(level, name, aft, fore, port, starboard) {
  const mesh = box(level.details, name, (aft + fore) / 2, 0.06, (port + starboard) / 2, fore - aft, 0.035, starboard - port, corridorMat);
  mesh.userData = { kind: 'corridor', boundsMetres: { aft, fore, port, starboard }, evidence: 'Unmarked passage visible between cabin rows; not an access recommendation' };
}

function tables(parent, aft, fore, port, starboard, spacing = 3.8) {
  for (let x = aft + 1.4; x < fore - 1; x += spacing) {
    for (let z = port + 1.3; z < starboard - 1; z += spacing) {
      box(parent, 'Schematic table', x, 0.72, z, 1.1, 0.12, 0.8, timberMat);
      for (const side of [-1, 1]) box(parent, 'Schematic seating', x, 0.35, z + side * 0.75, 1.1, 0.42, 0.35, cabinMat);
    }
  }
}

function stairs(level, x, z, name = 'Stair opening indicated on plan') {
  const group = new THREE.Group();
  group.name = name;
  group.userData = { kind: 'stair', evidence: 'Stair symbol in supplied plan; flight dimensions and inter-level alignment estimated', boundsMetres: { aft: x - 1.3, fore: x + 1.3, port: z - 0.55, starboard: z + 0.55 } };
  level.details.add(group);
  box(group, 'Dark stairwell indication', x, 0.065, z, 2.6, 0.05, 1.1, glassMat);
  for (let i = 0; i < 9; i++) box(group, 'Schematic stair tread', x - 1.15 + i * 0.28, 0.1 + i * 0.23, z, 0.27, 0.12, 1.05, metalMat);
}

function makeFloor(level, points) {
  level.group.userData.footprintMetres = points;
  const shape = new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, -z)));
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.16, bevelEnabled: false });
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, -0.16, 0);
  const floor = new THREE.Mesh(geometry, floorMat);
  floor.name = `${level.data.name} floor`;
  level.group.add(floor);
}

function rectangleFloor(level) {
  const { aft, fore, width } = level.data, h = width / 2;
  makeFloor(level, [[aft, -h], [fore, -h], [fore, h], [aft, h]]);
}

function envelope(level, aft, fore, width, windows = false) {
  const h = width / 2;
  for (const side of [-1, 1]) {
    if (!windows) segment(level.exterior, aft, side * h, fore, side * h, exteriorMat);
    else {
      segment(level.exterior, aft, side * h, fore, side * h, exteriorMat, 1.05);
      segment(level.exterior, aft, side * h, fore, side * h, exteriorMat, 0.65, 1.85);
      const bays = Math.max(1, Math.round((fore - aft) / 2.8));
      for (let i = 0; i < bays; i++) {
        const x1 = aft + i * (fore - aft) / bays, x2 = aft + (i + 1) * (fore - aft) / bays;
        segment(level.exterior, x1, side * h, x1 + 0.5, side * h, exteriorMat, 0.8, 1.05);
        segment(level.exterior, x1 + 0.5, side * h, x2, side * h, glassMat, 0.8, 1.05);
      }
    }
  }
  for (const x of [aft, fore]) segment(level.exterior, x, -h, x, h, exteriorMat);
}

function passengerDeck(level) {
  const ax = pixel => level.data.aft + (pixel - 22) / 690 * (level.data.fore - level.data.aft);
  const az = pixel => (pixel - 121.5) / 211 * 22.2;
  rectangleFloor(level);
  // The repeated 2/3 PASS pitch is legible; exact bulkhead coordinates are not.
  const capacities = [2, 3, 3, 2, 3, 2, 3, 2, 3, 3, 2, 3];
  const boundaries = [ax(56)];
  for (const capacity of capacities) boundaries.push(boundaries.at(-1) + capacity / 31 * (ax(438) - ax(56)));
  let number = 1;
  for (const [top, bottom, door, inset] of [[17, 47, 'starboard', 0], [64, 86, 'port', 2], [86, 119, 'starboard', 2], [131, 157, 'port', 2], [157, 185, 'starboard', 2], [199, 226, 'port', 0]]) {
    const rowBoundaries = inset ? [ax(121)] : boundaries;
    if (inset) for (const capacity of capacities.slice(inset)) rowBoundaries.push(rowBoundaries.at(-1) + capacity / 26 * (ax(438) - ax(121)));
    for (let i = inset; i < capacities.length; i++) {
      room(level, `Passenger cabin ${number++}`, rowBoundaries[i - inset], rowBoundaries[i - inset + 1], az(top), az(bottom), { type: 'cabin', door, capacity: capacities[i], identification: '2 PASS / 3 PASS cabin row visible; transverse pitch and berth fit-out interpreted' });
    }
  }
  for (const [top, bottom] of [[47, 64], [119, 131], [185, 199]]) corridor(level, 'A-deck longitudinal corridor', ax(56), ax(438), az(top) + 0.06, az(bottom) - 0.06);
  const traced = (name, x1, x2, z1, z2, options = {}) => room(level, name, ax(x1), ax(x2), az(z1), az(z2), options);
  traced('Hall / reception', 82, 119, 64, 119, { type: 'public', door: 'fore', label: true });
  traced('Deck office', 82, 119, 131, 158, { door: 'fore', label: true });
  traced('Stores / WC', 82, 119, 160, 185, { door: 'fore' });
  for (const [top, bottom, capacity] of [[64, 86, 2], [87, 118, 3], [132, 157, 3], [158, 184, 2]]) traced(`Passenger cabin ${number++}`, 56, 81, top, bottom, { type: 'cabin', door: 'fore', capacity });
  traced('Crew mess', 440, 476, 17, 64, { type: 'public', door: 'aft', label: true });
  traced('Pantries', 477, 500, 17, 64, { door: 'starboard' });
  traced('Officers’ mess', 501, 549, 17, 64, { type: 'public', door: 'starboard', label: true });
  traced('Meat store', 440, 458, 75, 98, { door: 'starboard' });
  traced('Fish store', 459, 476, 75, 98, { door: 'starboard' });
  traced('Handling room', 440, 476, 100, 119, { door: 'starboard', label: true });
  traced('Service lift', 440, 452, 131, 157, { door: 'aft' });
  traced('Linen', 440, 452, 158, 185, { door: 'starboard' });
  traced('Dairy / vegetable stores', 466, 490, 131, 166, { door: 'aft' });
  traced('Dry provisions', 466, 525, 169, 185, { door: 'starboard', label: true });
  const galley = traced('Galley', 492, 549, 87, 166, { door: 'port', label: true });
  box(galley, 'Schematic galley counter', ax(540), 0.55, az(125), 0.8, 1, 5, metalMat);
  traced('Scullery / WC', 526, 549, 66, 85, { door: 'aft' });
  for (const [x1, x2, capacity] of [[440, 466, 2], [467, 500, 3]]) traced(`Passenger cabin ${number++}`, x1, x2, 199, 226, { type: 'cabin', door: 'port', capacity });
  traced('Barber / changing', 502, 549, 199, 226, { door: 'port' });
  const bar = traced('Port bar', 552, 664, 17, 63, { type: 'public', door: 'aft', label: true });
  box(bar, 'Schematic bar counter', ax(565), 0.65, az(38), 0.8, 1.2, 2.7, timberMat);
  tables(bar, ax(582), ax(660), az(18), az(63), 4.5);
  const restaurant = traced('Forward restaurant', 552, 664, 66, 226, { type: 'public', door: 'aft', label: true });
  tables(restaurant, ax(560), ax(660), az(67), az(225), 4.5);
  stairs(level, ax(43), az(80), 'Aft port stairwell');
  stairs(level, ax(43), az(157), 'Aft starboard stairwell');
  const landing = new THREE.Group();
  landing.name = 'Port machinery-passage A-deck landing / doorway';
  landing.userData = { kind: 'access-landing', connectsTo: 'Port machinery passage stair, model.js', evidence: 'Internal VIEW AT PORT SIDE upper landing, approximately frames 131–133; port depth and doorway geometry inferred', boundsMetres: { aft: -9.25, fore: -8.05, port: -10.4, starboard: -9.2 } };
  level.details.add(landing);
  box(landing, 'Machinery stair landing indication', -8.7, 0.06, -9.8, 1.1, 0.05, 1.1, glassMat);
  for (const z of [-10.32, -9.28]) box(landing, 'Access-door jamb', -8.08, 1.1, z, 0.1, 2.2, 0.1, exteriorMat);
  box(landing, 'Access-door lintel', -8.08, 2.2, -9.8, 0.1, 0.15, 1.14, exteriorMat);
  level.labels.push({ text: 'Passenger cabins · three corridors', x: ax(280), z: 0 });
  envelope(level, level.data.aft, ax(665), 22.2, true);
}

function crewDeck(level) {
  rectangleFloor(level);
  const aft = frameX(163), join = frameX(189), end = frameX(210);
  tables(level.details, level.data.aft + 1, aft - 2, -8, 8, 4.5);
  level.labels.push({ text: 'Open aft seating', x: (level.data.aft + aft) / 2, z: 0 });
  const pitch = (join - aft) / 8;
  for (const [port, starboard, door] of [[-5.3, -0.7, 'starboard'], [0.7, 5.3, 'port']]) {
    const count = port < 0 ? 7 : 6;
    for (let i = 0; i < count; i++) room(level, `Crew cabin ${i + 1} ${port < 0 ? 'port' : 'starboard'}`, aft + i * pitch, aft + (i + 1) * pitch, port, starboard, { type: 'cabin', door, identification: 'Crew cabin and lavatory group; small sanitary partitions omitted' });
  }
  corridor(level, 'B-deck central corridor', aft - 1, end, -0.64, 0.64);
  room(level, 'Hospital / bathroom', aft + 7 * pitch, join, -5.3, -0.7, { door: 'starboard', label: true });
  room(level, 'Crew dayroom', aft + 6 * pitch, join + 1.8, 0.7, 5.3, { type: 'public', door: 'port', label: true });
  room(level, 'Sauna', join + 0.1, join + 3, -5.3, -2.2, { door: 'starboard', label: true });
  room(level, 'Recreation room', join + 3.2, join + 8.5, -5.3, -0.7, { type: 'public', door: 'starboard', label: true });
  room(level, 'Offices / conference', join + 8.7, end - 4.7, -5.3, -0.7, { door: 'starboard', label: true });
  room(level, 'First engineer', end - 4.5, end, -5.3, -0.7, { door: 'starboard' });
  const portNames = ['Chief steward', 'Third engineer', 'Second engineer', 'Chief engineer'];
  for (let i = 0; i < 4; i++) room(level, portNames[i], join + i * (end - join) / 4, join + (i + 1) * (end - join) / 4, -10.2, -6.5, { type: 'cabin', door: 'starboard', label: i === 3 });
  corridor(level, 'Engineers’ corridor', join, end, -6.4, -5.4);
  room(level, 'Laundry / linen / drying', join + 2, join + 6, 0.7, 5.3, { door: 'port', label: true });
  room(level, 'Pantry / saloon', join + 6.2, join + 11, 0.7, 5.3, { type: 'public', door: 'port', label: true });
  room(level, 'Chief officer', join + 11.2, end, 0.7, 5.3, { type: 'cabin', door: 'port', label: true });
  room(level, 'Officers’ dayroom', join, join + 7.5, 6.5, 10.2, { type: 'public', door: 'port', label: true });
  room(level, 'Guest / bedroom', join + 7.7, join + 12, 6.5, 10.2, { type: 'cabin', door: 'port' });
  room(level, 'Master’s suite', join + 12.2, end, 6.5, 10.2, { type: 'cabin', door: 'port', label: true });
  corridor(level, 'Officers’ corridor', join, end, 5.4, 6.4);
  stairs(level, join + 0.8, -1.4);
  level.labels.push({ text: 'Crew cabins', x: (aft + join) / 2, z: 0 });
  envelope(level, aft, join, 10.8, true);
  envelope(level, join, end, 20.8, true);
}

function serviceDeck(level) {
  const aft = level.data.aft, fore = level.data.fore, service = frameX(170), forward = frameX(185), step = frameX(186);
  makeFloor(level, [[aft, 0], [aft + 2.5, 0], [aft + 2.5, -5.8], [step, -5.8], [step, -11.1], [fore, -11.1], [fore, 11.1], [step, 11.1], [step, 5.8], [aft, 5.8]]);
  const generator = room(level, 'Emergency generator room', service, forward - 0.15, -5.4, -0.15, { door: 'fore', label: true });
  box(generator, 'Schematic emergency generator', (service + forward) / 2, 0.7, -2.9, 4.5, 1.25, 2.5, metalMat);
  const fan = room(level, 'Fan room', service, forward - 0.15, 0.15, 5.4, { door: 'fore', label: true });
  for (const x of [service + 3, forward - 3]) box(fan, 'Schematic fan casing', x, 0.8, 2.8, 2.1, 1.5, 2.2, metalMat);
  room(level, 'Electrical apparatus / store', forward + 0.15, forward + 3.1, -5.4, -0.8, { door: 'starboard', label: true });
  room(level, 'Linen / ventilation services', forward + 0.15, forward + 3.1, 0.8, 5.4, { door: 'port' });
  const split = forward + 6.8;
  room(level, 'Wireless operator / bedroom', forward + 3.3, split, -5.4, -0.8, { type: 'cabin', door: 'starboard', label: true });
  room(level, 'Radio room', split + 0.2, fore - 0.2, -5.4, -0.8, { door: 'starboard', label: true });
  room(level, 'Second officer / bedroom', forward + 3.3, split, 0.8, 5.4, { type: 'cabin', door: 'port', label: true });
  room(level, 'Third officer / bedroom', split + 0.2, fore - 1.6, 0.8, 5.4, { type: 'cabin', door: 'port' });
  room(level, 'Fire station', fore - 1.4, fore - 0.2, 0.8, 5.4, { door: 'port', label: true });
  corridor(level, 'C-deck central lobby', forward, fore - 0.2, -0.7, 0.7);
  stairs(level, forward + 4.5, -8.2);
  stairs(level, forward + 5.2, 6.4);
  for (const [side, lengths] of [[-1, [21, 31]], [1, [19, 32]]]) {
    lengths.forEach((feet, i) => {
      const length = feet * 0.3048, x = i === 0 ? aft + 6 : aft + 16;
      const boat = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 8), berthMat);
      boat.name = `${feet}-foot motor lifeboat · schematic hull`;
      boat.scale.set(length / 2, 0.55, 0.95);
      boat.position.set(x, 0.85, side * 8.4);
      boat.userData = { kind: 'lifeboat', lengthMetres: length, evidence: 'Feet annotation in C-deck plan; beam, hull form and davits inferred' };
      level.details.add(boat);
      for (const dx of [-length / 3, length / 3]) box(level.details, 'Schematic davit', x + dx, 1.1, side * 6.2, 0.13, 2.2, 0.13, metalMat);
    });
  }
  const motorboat = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 6), timberMat);
  motorboat.name = 'Pleasure motorboat · labelled separately from lifeboats';
  motorboat.position.set(aft + 5, 0.6, 2.8);
  motorboat.scale.set(2.4, 0.4, 0.85);
  level.details.add(motorboat);
  envelope(level, service, fore, 11.2);
}

function bridgeDeck(level) {
  const { aft, fore } = level.data;
  makeFloor(level, [[aft, -11.1], [fore - 1.2, -11.1], [fore - 1.2, -6], [fore, -5.1], [fore, 5.1], [fore - 1.2, 6], [fore - 1.2, 11.1], [aft, 11.1]]);
  room(level, 'Wheelhouse', aft + 0.4, fore - 0.15, -5.1, 5.1, { type: 'public', door: 'aft', label: true, openSides: ['fore', 'port', 'starboard'] });
  box(level.details, 'Schematic navigation console', fore - 1.2, 0.65, 0, 0.65, 1.2, 7.8, metalMat);
  // Glazed front is built from sill, mullions and glass, not an opaque end wall.
  segment(level.exterior, fore, -5.3, fore, 5.3, exteriorMat, 1.05);
  segment(level.exterior, fore, -5.3, fore, 5.3, exteriorMat, 0.4, 2.1);
  for (let i = 0; i < 7; i++) {
    const z = -5.3 + i * 10.6 / 7;
    segment(level.exterior, fore, z, fore, z + 0.1, exteriorMat, 1.05, 1.05);
    segment(level.exterior, fore, z + 0.1, fore, z + 10.6 / 7, glassMat, 1.05, 1.05);
  }
  for (const side of [-1, 1]) {
    segment(level.exterior, aft + 0.3, side * 5.5, fore, side * 5.5, glassMat, 1.05, 1.05);
    const compass = box(level.details, 'Bearing compass · bridge wing', aft + 2.2, 0.65, side * 9.4, 0.4, 1.2, 0.4, metalMat);
    compass.userData.kind = 'bearing-compass';
  }
  hatch(level, aft + 1.8, 7, 0.63, 0.99, 'Navigation-deck hinged hatch · 630 × 990 annotation');
  level.labels.push({ text: 'Open compass wings', x: aft + 2.2, z: 9.4 });
}

function hatch(level, x, z, width, depth, name) {
  const mesh = box(level.details, name, x, 0.12, z, width, 0.2, depth, metalMat);
  mesh.userData = { kind: 'hatch', evidence: 'Hinged hatch annotation; position scaled from photographed plan' };
  box(level.details, 'Schematic hatch hinge', x - width / 2, 0.24, z, 0.09, 0.08, depth * 0.8, timberMat);
}

function mastDeck(level) {
  const { aft, fore } = level.data;
  makeFloor(level, [[aft, -4.8], [aft + 2, -4.8], [aft + 2, -6.4], [fore, -6.4], [fore, 6.4], [aft + 2, 6.4], [aft + 2, 4.8], [aft, 4.8]]);
  hatch(level, aft + 6, 2.6, 2, 1.4, 'D-deck hinged hatch · dimensions inferred');
  const mastX = fore - 3.5;
  box(level.details, 'Folding mast pedestal · schematic', mastX, 0.45, 0, 1.1, 0.8, 1.1, metalMat);
  box(level.details, 'Folding mast · simplified upright position', mastX, 4.3, 0, 0.18, 8.6, 0.18, metalMat);
  for (const [y, width] of [[3, 5], [5.5, 3.8], [7, 2.2]]) box(level.details, 'Schematic mast spreader', mastX, y, 0, 0.16, 0.16, width, metalMat);
  box(level.details, 'Crane-base indication · boom omitted', aft + 1.7, 0.35, 0, 1.1, 0.6, 1.1, metalMat);
  level.labels.push({ text: 'Folding mast', x: mastX, z: 0 }, { text: 'Hinged hatch', x: aft + 6, z: 2.6 });
}

export function createAccommodation() {
  const group = new THREE.Group();
  group.name = 'Original Zenobia upper accommodation · drawing-informed';
  group.userData = {
    evidence: ['Original A-deck reproduction', 'Supplied WhatsApp drawing photographs'],
    floorAboveBaseline: 22.8, storeySpacingMetres: 2.8,
    confidence: { namedSpaces: 'Readable original plan labels', relationships: 'Traced compartment rows, port/starboard and stepped deck arrangements', geometry: estimated, elevations: 'A-deck annotated 22.80 m BL; higher storeys estimated', furniture: 'Restrained illustrative symbols only' },
    calibration: 'A floor span uses VESSEL shelter envelope; upper-plan frame positions approximated at 0.8 m with frame 223 anchored to A fore. Independent photographed views are skewed.',
    cabinReconciliation: 'Six rows (12 + 10 + 10 + 10 + 10 + 12), four aft cabins and two forward starboard cabins give about 70. Drawn 2 PASS / 3 PASS labels do not establish a uniform two-berth fit-out.',
  };
  const levels = ACCOMMODATION_LEVELS.map(data => {
    const level = { data, group: new THREE.Group(), rooms: new THREE.Group(), walls: new THREE.Group(), exterior: new THREE.Group(), details: new THREE.Group(), labels: [] };
    level.group.name = data.name;
    level.group.position.y = data.y;
    level.group.userData = { levelId: data.id, floorAboveBaseline: VESSEL.passenger + data.y - VESSEL.baseline, elevationBasis: data.id === 'a' ? 'Annotated 22.80 m BL' : 'Estimated 2.8 m storeys above A-deck', suppliedDrawing: data.drawing + 1, note: data.summary, geometryConfidence: estimated };
    level.rooms.name = 'Drawing-informed compartment zones';
    level.walls.name = 'Interpreted partitions with actual doorway gaps';
    level.exterior.name = 'Approximate outer walls / glazing · not traced from internal port-side elevation';
    level.details.name = 'Schematic fittings and stairs · not access guidance';
    level.group.add(level.rooms, level.walls, level.exterior, level.details);
    ({ a: passengerDeck, b: crewDeck, c: serviceDeck, nav: bridgeDeck, d: mastDeck })[data.id](level);
    group.add(level.group);
    return level;
  });
  return {
    group, levels,
    setLevel(id) {
      levels.forEach(level => { level.group.visible = id === 'all' || level.data.id === id; });
    },
    setCutaway(enabled) {
      levels.forEach(level => {
        level.exterior.visible = !enabled;
        level.walls.scale.y = enabled ? 0.35 : 1;
      });
    },
  };
}
