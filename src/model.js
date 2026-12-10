import * as THREE from 'three';
import { CONNECTIONS, DECKS, DECK_PROFILES, DRAWINGS, EVIDENCE, FREIGHT_PLAN, SOURCES, VESSEL, deckElevation, deckOffset, inTransferArea, planPointToDeck, planX, rampElevation } from './data.js';
import { createAccommodation } from './accommodation.js';

const material = (color, options = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.72, metalness: 0.18, ...options });
const beamMaterial = material('#b8bfbc');
const darkMaterial = material('#303638');
const stripeMaterial = material('#e8e4cf');
const boxGeometry = new THREE.BoxGeometry(1, 1, 1);
const hullSections = [
  [-82.6, 0.94], [-78, 1], [-66, 1], [-55, 1], [planX(278), 1], [planX(377), 1], [0, 1], [planX(570), 1], [55, 1], [planX(667), 1], [69.1, 0.91], [73.3, 0.72], [77.3, 0.46], [80.4, 0.22], [82.6, 0.003],
];
const sternRun = [[-82.6, -2.2], [-78, -2.9], [-66, -6.7], [-55, -8.6]];

function sternBottom(x) {
  const i = sternRun.findIndex(([station]) => station >= x);
  if (i < 0) return VESSEL.baseline;
  const [a, ya] = sternRun[Math.max(0, i - 1)], [b, yb] = sternRun[i];
  return a === b ? ya : THREE.MathUtils.lerp(ya, yb, (x - a) / (b - a));
}

function sternY(x, y) {
  if (x >= -55 || y >= -1.2) return y;
  return -1.2 + (y + 1.2) * (sternBottom(x) + 1.2) / (VESSEL.baseline + 1.2);
}

function sectionX(x, y) {
  const rake = Math.max(0, (x - 55) / (82.6 - 55));
  return x - rake * Math.max(0, deckElevation('upper', x) - y) * 0.53;
}

function hullHalfWidth(x, y) {
  if (x < -55 && y < -1.2) {
    if (y < sternBottom(x)) return 0;
    y = -1.2 + (y + 1.2) * (VESSEL.baseline + 1.2) / (sternBottom(x) + 1.2);
  }
  const right = hullSections.findIndex(([station]) => sectionX(station, y) >= x);
  if (right < 0) return 0;
  const [a, wa] = hullSections[Math.max(0, right - 1)];
  const [b, wb] = hullSections[right];
  const t = a === b ? 0 : (x - sectionX(a, y)) / (sectionX(b, y) - sectionX(a, y));
  const widthAtY = y >= -1.2 ? 11.52 : y >= -6.5 ? THREE.MathUtils.lerp(11.52, 9.4, (-1.2 - y) / 5.3) : THREE.MathUtils.lerp(9.4, 5.5, Math.min(1, (-6.5 - y) / 2.1));
  return widthAtY * THREE.MathUtils.lerp(wa, wb, t);
}

function weatherEdge(x) {
  const aft = planX(290);
  return x <= aft ? deckElevation('upper', x) : THREE.MathUtils.lerp(11, VESSEL.passenger, Math.min(1, (x - aft) / (VESSEL.shelterAft - aft)));
}

function box(parent, width, height, depth, x, y, z, mat) {
  const mesh = new THREE.Mesh(boxGeometry, mat);
  mesh.scale.set(width, height, depth);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

function outline(mesh, color, opacity = 0.5) {
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry, 28), new THREE.LineBasicMaterial({ color, transparent: true, opacity }));
  mesh.add(edges);
}

function deckShape(aft, fore, width, pointed = true) {
  const w = width / 2;
  const shape = new THREE.Shape();
  shape.moveTo(aft, -w + 1);
  shape.lineTo(aft + 3, -w);
  if (pointed) {
    shape.lineTo(fore - 18, -w);
    shape.quadraticCurveTo(fore - 5, -w * 0.85, fore, 0);
    shape.quadraticCurveTo(fore - 5, w * 0.85, fore - 18, w);
  } else {
    shape.lineTo(fore - 1, -w);
    shape.lineTo(fore, -w + 1);
    shape.lineTo(fore, w - 1);
    shape.lineTo(fore - 1, w);
  }
  shape.lineTo(aft + 3, w);
  shape.lineTo(aft, w - 1);
  shape.closePath();
  return shape;
}

function cargoDeckShape(data) {
  if (data.id === 'lower') return deckShape(data.aft, data.fore, data.width, false);
  return new THREE.Shape(FREIGHT_PLAN.views[data.id].outline.map(point => {
    const { x, z } = planPointToDeck(point, data.id, data.width);
    const limit = Math.max(0, hullHalfWidth(x, deckElevation(data.id, x)) - 0.12);
    return new THREE.Vector2(x, THREE.MathUtils.clamp(z, -limit, limit));
  }));
}

function opening(shape, aft, fore, port, starboard) {
  const hole = new THREE.Path();
  hole.moveTo(aft, port);
  hole.lineTo(aft, starboard);
  hole.lineTo(fore, starboard);
  hole.lineTo(fore, port);
  hole.closePath();
  shape.holes.push(hole);
}

function clipAtX(polygon, x, greater) {
  return clipPlane(polygon, point => greater ? point.x - x : x - point.x);
}

function clipPlane(polygon, distance) {
  const result = [];
  polygon.forEach((b, i) => {
    const a = polygon[(i + polygon.length - 1) % polygon.length];
    const da = distance(a), db = distance(b);
    const insideA = da >= 0, insideB = db >= 0;
    if (insideA !== insideB) result.push(a.clone().lerp(b, da / (da - db)));
    if (insideB) result.push(b);
  });
  return result;
}

function plate(parent, shape, y, mat, thickness = 0.25, profile) {
  let geo = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false, curveSegments: 20 });
  geo.rotateX(Math.PI / 2);
  if (profile) {
    // Split triangles at each sheer break before deforming, including the
    // interiors of the deck: changing only outline vertices makes a flat fan.
    const source = geo.index ? geo.toNonIndexed() : geo;
    const vertices = source.getAttribute('position');
    const positions = [];
    const cuts = [-Infinity, ...DECK_PROFILES[profile].map(([x]) => planX(x)), Infinity];
    for (let i = 0; i < vertices.count; i += 3) {
      const triangle = [0, 1, 2].map(j => new THREE.Vector3().fromBufferAttribute(vertices, i + j));
      for (let s = 0; s < cuts.length - 1; s++) {
        let polygon = triangle;
        if (Number.isFinite(cuts[s])) polygon = clipAtX(polygon, cuts[s], true);
        if (polygon.length && Number.isFinite(cuts[s + 1])) polygon = clipAtX(polygon, cuts[s + 1], false);
        for (let p = 1; p < polygon.length - 1; p++) {
          for (const point of [polygon[0], polygon[p], polygon[p + 1]]) {
            positions.push(point.x, point.y + deckElevation(profile, point.x) - y, point.z);
          }
        }
      }
    }
    geo.dispose();
    geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.computeVertexNormals();
  }
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = y;
  parent.add(mesh);
  return mesh;
}

function ramp(parent, x1, y1, x2, y2, z, color, width = 5.8) {
  const length = Math.hypot(x2 - x1, y2 - y1);
  const group = new THREE.Group();
  group.position.set((x1 + x2) / 2, (y1 + y2) / 2, z);
  group.rotation.z = Math.atan2(y2 - y1, x2 - x1);
  const mat = material(color);
  const surface = box(group, length, 0.2, width, 0, 0, 0, mat);
  outline(surface, '#d6d8b6', 0.4);
  for (const side of [-1, 1]) box(group, length, 0.5, 0.12, 0, 0.3, side * (width / 2 - 0.08), beamMaterial);
  for (let x = -length / 2 + 1; x < length / 2; x += 2) {
    box(group, 0.09, 0.025, width - 0.3, x, 0.12, 0, stripeMaterial);
  }
  parent.add(group);
  return group;
}

function stairFlight(parent, x1, y1, x2, y2, z, width) {
  const flight = new THREE.Group();
  flight.name = 'Port internal stair flight - treads and handrails schematic';
  flight.userData = { start: { x: x1, y: y1, z }, end: { x: x2, y: y2, z }, drawing: 5 };
  parent.add(flight);
  const count = Math.ceil(Math.abs(y2 - y1) / 0.24);
  for (let step = 1; step <= count; step++) {
    const t = step / count;
    box(flight, Math.abs(x2 - x1) / count + 0.015, 0.08, width,
      THREE.MathUtils.lerp(x1, x2, t - 0.5 / count), THREE.MathUtils.lerp(y1, y2, t) - 0.04, z, beamMaterial);
  }
  for (const side of [-1, 1]) {
    const rail = box(flight, Math.hypot(x2 - x1, y2 - y1), 0.06, 0.06, (x1 + x2) / 2, (y1 + y2) / 2 + 0.95, z + side * width / 2, beamMaterial);
    rail.rotation.z = Math.atan2(y2 - y1, x2 - x1);
    for (let i = 0; i <= 3; i++) box(flight, 0.05, 0.95, 0.05, THREE.MathUtils.lerp(x1, x2, i / 3), THREE.MathUtils.lerp(y1, y2, i / 3) + 0.475, z + side * width / 2, beamMaterial);
  }
  return flight;
}

function subtractSpan(spans, port, starboard) {
  return spans.flatMap(([a, b]) => b <= port || a >= starboard ? [[a, b]] : [[a, Math.min(b, port)], [Math.max(a, starboard), b]].filter(([lo, hi]) => hi > lo));
}

export function createVessel() {
  const root = new THREE.Group();
  root.name = 'MS Zenobia - original arrangement study v3 (metres)';
  root.userData = {
    accuracy: 'Plan-informed reconstruction, not a survey. Not for diving or engineering.',
    dimensionBasis: '165.20 x 23.04 m adopted from ferry archives; conflicting published dimensions remain unresolved.',
    lengthMetres: VESSEL.length, beamMetres: VESSEL.beam,
    datum: 'Y=0 at main / 2nd deck, 8.60 m above baseline. X forward, Z starboard.',
    sources: [...Object.values(SOURCES).map(source => source.url), FREIGHT_PLAN.image, ...DRAWINGS.map(drawing => `/references/${drawing.file}`)],
    evidence: EVIDENCE,
  };
  const pickables = [];
  const decks = DECKS.map((data, index) => {
    const group = new THREE.Group();
    group.name = `${data.name} - ${data.planName}`;
    group.userData = { floorAboveBaseline: data.y - VESSEL.baseline, elevationBasis: index < 2 ? 'Supplied midship plan annotation' : 'Estimated tank top; no detailed lower-hold plan', note: data.note };
    group.position.y = data.y;
    root.add(group);
    const shape = cargoDeckShape(data);
    const transfer = CONNECTIONS.ramp;
    const lift = CONNECTIONS.lift;
    if (data.id === 'upper') {
      opening(shape, transfer.openingAft, transfer.openingFore, transfer.z - transfer.width / 2 - 0.15, transfer.z + transfer.width / 2 + 0.15);
      opening(shape, -28, -21.4, -11.12, -9.78);
    }
    if (data.id === 'middle') {
      opening(shape, lift.x - lift.length / 2 - 0.15, lift.x + lift.length / 2 + 0.15, lift.z - lift.width / 2 - 0.15, lift.z + lift.width / 2 + 0.15);
      opening(shape, -35.6, -30.8, -11.12, -9.78);
    }
    const floor = plate(group, shape, data.y, material(data.color, { transparent: true, opacity: 0.82, side: THREE.DoubleSide }), 0.25, data.id === 'lower' ? undefined : data.id);
    floor.position.y = 0;
    floor.name = `${data.name} floor`;
    floor.userData.deckId = data.id;
    pickables.push(floor);
    outline(floor, data.color, 0.95);
    const frames = new THREE.Group();
    frames.name = 'Photo-informed portal frames - spacing estimated';
    group.add(frames);
    for (let x = data.aft + 4; x < data.fore - (index < 2 ? 18 : 2); x += 3.9) {
      const floorY = deckElevation(data.id, x) - data.y;
      const ceilingY = data.id === 'middle' ? deckElevation('upper', x) - data.y : data.height;
      let spans = [[-data.width / 2 + 0.3, data.width / 2 - 0.3]];
      if (data.id === 'upper' && x > transfer.openingAft && x < transfer.openingFore) {
        spans = [[spans[0][0], transfer.z - transfer.width / 2 - 0.15], [transfer.z + transfer.width / 2 + 0.15, spans[0][1]]];
      } else if (data.id === 'middle' && Math.abs(x - lift.x) < lift.length / 2 + 0.15) {
        spans = [[spans[0][0], lift.z - lift.width / 2 - 0.15], [lift.z + lift.width / 2 + 0.15, spans[0][1]]];
      }
      if ((data.id === 'upper' && x > -28 && x < -21.4) || (data.id === 'middle' && x > -35.6 && x < -30.8)) spans = subtractSpan(spans, -11.12, -9.78);
      for (const [port, starboard] of spans) {
        if (starboard > port) box(frames, 0.18, 0.3, starboard - port, x, floorY - 0.4, (port + starboard) / 2, beamMaterial);
      }
      const covered = data.id !== 'upper' || x >= VESSEL.shelterAft;
      if (covered) {
        for (const z of [-data.width / 2 + 0.3, data.width / 2 - 0.3]) {
          if (z < 0 && data.id !== 'lower' && x > -36 && x < -8) continue;
          box(frames, 0.3, ceilingY - floorY - 0.3, 0.3, x, (ceilingY + floorY - 0.3) / 2, z, beamMaterial);
        }
        let roofSpans = [[-data.width / 2 + 0.2, data.width / 2 - 0.2]];
        if (data.id === 'middle' && x > transfer.aft && x < transfer.fore) roofSpans = [[roofSpans[0][0], transfer.z - transfer.width / 2 - 0.15], [transfer.z + transfer.width / 2 + 0.15, roofSpans[0][1]]];
        if (data.id === 'middle' && x > -28 && x < -21.4) roofSpans = subtractSpan(roofSpans, -11.12, -9.78);
        for (const [port, starboard] of roofSpans) box(frames, 0.25, 0.35, starboard - port, x, ceilingY - 0.4, (port + starboard) / 2, beamMaterial);
      }
      if (data.id === 'middle' && x > transfer.openingAft && x < transfer.fore) {
        box(frames, 0.3, ceilingY - floorY - 0.3, 0.3, x, (ceilingY + floorY - 0.3) / 2, transfer.z + transfer.width / 2 + 0.35, beamMaterial);
      }
    }
    if (data.id === 'upper') {
      for (const z of [-data.width / 2 + 0.2, data.width / 2 - 0.2]) {
        for (let x = data.aft + 1; x < planX(290); x += 3.9) {
          const x2 = Math.min(x + 3.9, planX(290));
          const y1 = deckElevation('upper', x) - data.y;
          const y2 = deckElevation('upper', x2) - data.y;
          const rail = box(frames, Math.hypot(x2 - x, y2 - y1), 0.12, 0.12, (x + x2) / 2, (y1 + y2) / 2 + 1.1, z, beamMaterial);
          rail.rotation.z = Math.atan2(y2 - y1, x2 - x);
          box(frames, 0.1, 1.1, 0.1, x, y1 + 0.55, z, beamMaterial);
        }
      }
    }
    for (let lane = 0; lane <= data.lanes; lane++) {
      const z = (lane - data.lanes / 2) * data.pitch;
      for (let x = data.cargoAft; x < data.cargoFore; x += 6) {
        if (!inTransferArea(data.id, x, z, 2, 0.055)) {
          const mark = box(group, 2, 0.025, 0.055, x, deckElevation(data.id, x) - data.y + 0.025, z, stripeMaterial);
          mark.rotation.z = Math.atan2(deckElevation(data.id, x + 1) - deckElevation(data.id, x - 1), 2);
        }
      }
    }
    const cargo = new THREE.Group();
    cargo.name = 'Empty cargo deck - no reconstructed vehicles or freight';
    group.add(cargo);
    const ramps = new THREE.Group();
    ramps.name = 'Port-side main-to-upper vehicle ramp - estimated footprint';
    ramps.userData = { evidence: ['freight', 'interior'], confidence: 'Photo and plan supported; dimensions estimated' };
    group.add(ramps);
    if (data.id === 'middle') {
      const transferRamp = ramp(ramps, transfer.aft, rampElevation(transfer.aft) - 0.1, transfer.fore, rampElevation(transfer.fore) - 0.1, transfer.z, data.color, transfer.width + 0.3);
      transferRamp.name = 'Filled port transfer surface - main aft landing to upper forward landing';
      transferRamp.children[0].userData = { deckId: 'upper', feature: 'internalRamp', basis: 'Scaled from original freight profile; endpoints follow local sheer' };
      pickables.push(transferRamp.children[0]);
    }
    return { data, group, cargo, frames, ramps };
  });

  const upper = decks[0].group;
  const lower = decks[2].group;
  for (const z of [-CONNECTIONS.stern.z, CONNECTIONS.stern.z]) {
    const apron = new THREE.Shape([
      new THREE.Vector2(-82.6, z - CONNECTIONS.stern.width / 2),
      new THREE.Vector2(DECKS[1].aft + 1, z - CONNECTIONS.stern.width / 2),
      new THREE.Vector2(DECKS[1].aft + 1, z + CONNECTIONS.stern.width / 2),
      new THREE.Vector2(-82.6, z + CONNECTIONS.stern.width / 2),
    ]);
    plate(decks[1].group, apron, 0, material(DECKS[1].color), 0.25, 'middle').name = 'Estimated transom apron joining original main plan to stern-ramp hinge';
  }
  const portAccess = new THREE.Group();
  portAccess.name = 'Internal port-side machinery passage, doors and stairs - supplied VIEW AT PORT SIDE';
  portAccess.userData = { drawing: 5, evidence: ['interior'], confidence: 'Drawing topology; frame-scaled X and elevations; Z / tread dimensions estimated', note: 'Cutaway inner enclosure face. Not a certified escape or dive route.' };
  decks[1].group.add(portAccess);
  const access = CONNECTIONS.portAccess;
  const mainLanding = deckElevation('middle', access.mainX);
  const upperLanding = deckElevation('upper', access.upperX);
  const accessMid = (mainLanding + upperLanding) / 2;
  stairFlight(portAccess, -35.5, VESSEL.tankTop + 0.3, -33.4, -2.4, access.z, access.width);
  box(portAccess, 0.9, 0.12, access.width, -33, -2.46, access.z, beamMaterial);
  stairFlight(portAccess, -32.6, -2.4, -31, deckElevation('middle', -31), access.z, access.width);
  box(portAccess, 0.8, 0.12, access.width, -30.8, deckElevation('middle', -31) - 0.06, access.z, beamMaterial).name = 'Local machinery-access main-deck landing';
  stairFlight(portAccess, access.mainX, mainLanding, -25, accessMid, access.z, access.width);
  box(portAccess, 0.9, 0.12, access.width, -24.55, accessMid - 0.06, access.z, beamMaterial);
  stairFlight(portAccess, -24.1, accessMid, access.upperX, upperLanding, access.z, access.width);
  const passage = ramp(portAccess, access.upperX, upperLanding - 0.1, access.passageFore, deckElevation('upper', access.passageFore) - 0.1, access.z, '#b8bfbc', access.width);
  passage.name = 'Closed machinery passage at upper-deck level - inner face cut away';
  const flightMid = 9.2;
  stairFlight(portAccess, access.passageFore, deckElevation('upper', access.passageFore), -10.65, flightMid, access.z, access.width);
  box(portAccess, 0.75, 0.12, access.width, -10.275, flightMid - 0.06, access.z, beamMaterial);
  stairFlight(portAccess, -9.9, flightMid, access.aDeckX, VESSEL.passenger, access.z, access.width);
  box(portAccess, 1.2, 0.12, access.width + 0.12, access.aDeckX + 0.15, VESSEL.passenger - 0.06, access.z, beamMaterial).name = 'A-deck machinery-passage landing';
  const accessWall = material('#d4dad5', { transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false });
  for (const [aft, fore, floor, ceiling] of [[-28.2, -21.3, mainLanding, upperLanding + 2.1], [-21.3, -12.3, 6.4, 8.7], [-12.3, -7.9, 6.4, 14.2]]) {
    for (const side of [-1, 1]) box(portAccess, fore - aft, ceiling - floor, 0.06, (aft + fore) / 2, (floor + ceiling) / 2, access.z + side * (access.width / 2 + 0.07), accessWall).name = 'Transparent port passage casing face - schematic cutaway';
  }
  for (const [x, y, label] of [[-34.8, deckElevation('middle', -34.8), 'Machinery access door near frames 95–100'], [access.mainX - 0.3, mainLanding, 'Main-deck machinery-passage door'], [access.upperX + 0.6, upperLanding, 'Upper landing passage door']]) {
    const door = box(portAccess, 0.75, 1.85, 0.06, x, y + 0.925, access.z + access.width / 2 + 0.11, material('#b4bdb8'));
    door.name = `${label} - scaled from internal port elevation`;
    door.userData = { drawing: 5, side: 'port', type: 'internalDoor', confidence: 'Depicted door, placement scaled / estimated' };
    outline(door, '#66736e', 0.8);
    box(portAccess, 0.12, 0.06, 0.08, x + 0.2, y + 0.95, access.z + access.width / 2 + 0.17, darkMaterial);
  }
  const wallsMaterial = material('#7f9d8b', { transparent: true, opacity: 0.19, depthWrite: false, side: THREE.DoubleSide });
  const shelter = new THREE.Group();
  shelter.name = 'Forward upper-deck shelter - plan-informed envelope';
  upper.add(shelter);
  const shelterLength = VESSEL.shelterFore - VESSEL.shelterAft;
  for (const side of [-1, 1]) {
    box(shelter, shelterLength, 7.8, 0.18, (VESSEL.shelterFore + VESSEL.shelterAft) / 2, 3.9, side * 11.1, wallsMaterial);
  }
  box(shelter, 0.2, 7.8, 22.2, VESSEL.shelterFore, 3.9, 0, wallsMaterial);
  const funnelProfile = new THREE.Shape();
  funnelProfile.moveTo(-56, 0);
  funnelProfile.lineTo(-40, 0);
  funnelProfile.lineTo(-43.5, 12.4);
  funnelProfile.lineTo(-53, 11.4);
  funnelProfile.closePath();
  const funnelGeometry = new THREE.ExtrudeGeometry(funnelProfile, { depth: 2.7, bevelEnabled: false });
  const crossMaterial = material('#e4e6cc');
  for (const side of [-1, 1]) {
    const funnelBase = new THREE.Group();
    funnelBase.position.y = deckElevation('upper', -48) - VESSEL.upper;
    upper.add(funnelBase);
    const funnel = new THREE.Mesh(funnelGeometry, material('#e0e2dc'));
    funnel.position.z = side < 0 ? -10.85 : 8.15;
    funnel.name = `Aft ${side < 0 ? 'port' : 'starboard'} funnel - original silhouette, dimensions estimated`;
    funnelBase.add(funnel);
    outline(funnel, '#d7dfba', 0.4);
    box(funnelBase, 7.3, 5.2, 0.045, -48, 7.4, side * 10.88, material('#793b3c'));
    box(funnelBase, 1.2, 3.5, 0.04, -48, 7.4, side * 10.92, crossMaterial);
    box(funnelBase, 3.5, 1.2, 0.04, -48, 7.4, side * 10.93, crossMaterial);
    box(funnelBase, 0.16, 5, 0.16, -48, 14, side * 9.5, beamMaterial);
  }

  const machinery = new THREE.Group();
  machinery.name = 'Machinery, wing and double-bottom tank context - envelopes estimated';
  lower.add(machinery);
  const engineProfile = new THREE.Shape([
    new THREE.Vector2(-79.5, sternBottom(-79.5) - VESSEL.tankTop + 0.4),
    new THREE.Vector2(-31.5, 0), new THREE.Vector2(-31.5, 5.5),
    new THREE.Vector2(-79.5, 5.5),
  ]);
  const engine = new THREE.Mesh(new THREE.ExtrudeGeometry(engineProfile, { depth: 17.2, bevelEnabled: false }), wallsMaterial);
  engine.position.z = -8.6;
  machinery.add(engine);
  engine.name = 'Aft engine room envelope - not cargo space';
  engine.userData = { basis: 'Estimated machinery / shaft-space context; aft floor follows the rising stern run, not a full-depth rectangular compartment' };
  outline(engine, '#7f9c86', 0.5);
  const tankBoundaries = [305, 360, 415, 470, 516, 555, 601].map(planX);
  for (const side of [-1, 1]) {
    for (let i = 0; i < tankBoundaries.length - 1; i++) {
      const shape = new THREE.Shape([
        new THREE.Vector2(side * 8.05, 0),
        new THREE.Vector2(side * 11.25, 5.6),
        new THREE.Vector2(side * 8.05, 5.6),
      ]);
      const geometry = new THREE.ExtrudeGeometry(shape, { depth: tankBoundaries[i + 1] - tankBoundaries[i] - 0.2, bevelEnabled: false });
      geometry.rotateY(-Math.PI / 2);
      const isSix = i === 1;
      const tank = new THREE.Mesh(geometry, isSix ? material('#c2a570', { transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide }) : wallsMaterial);
      tank.position.x = tankBoundaries[i + 1] - 0.1;
      tank.name = `No. ${7 - i} wing tank ${side < 0 ? 'port' : 'starboard'} - scaled envelope`;
      tank.userData = { tankNumber: 7 - i, side: side < 0 ? 'port' : 'starboard', basis: 'Freight profile / Jar Torre interpretation; shape estimated', ...(isSix ? { reportedType: 'F.O.(P&S) on drawing; not a simulated fill state' } : {}) };
      machinery.add(tank);
      outline(tank, isSix ? '#ddc083' : '#809c80', 0.5);
    }
  }
  for (let i = 0; i < 4; i++) {
    const tank = box(machinery, 16.5, 2.4, 10.8, -23 + i * 17, -1.35, 0, wallsMaterial);
    tank.name = `Central double-bottom ballast tank ${6 - i} - subdivision inferred`;
    tank.userData = { basis: 'Jar Torre reports four central double-bottom ballast tanks, nos. 3-6; placement and geometry estimated' };
    outline(tank, '#829e8b', 0.35);
  }
  for (const x of [-31, 48]) {
    box(lower, 0.2, 5.65, 16, x, 2.825, 0, wallsMaterial).name = 'Lower-hold bulkhead - estimated';
  }

  const lift = CONNECTIONS.lift;
  const liftGuides = new THREE.Group();
  liftGuides.name = 'MacGregor lift guides and hatch coaming - estimated footprint';
  liftGuides.userData = { evidence: ['early', 'lift', 'freight'], confidence: 'Lift documented; footprint and precise placement interpreted' };
  decks[1].group.add(liftGuides);
  for (const x of [lift.x - lift.length / 2, lift.x + lift.length / 2]) {
    for (const z of [lift.z - lift.width / 2, lift.z + lift.width / 2]) {
      box(liftGuides, 0.25, VESSEL.upper - VESSEL.tankTop - 0.4, 0.25, x, (VESSEL.upper + VESSEL.tankTop) / 2, z, beamMaterial);
    }
    box(liftGuides, 0.2, 0.25, lift.width, x, 0.15, lift.z, stripeMaterial);
  }
  for (const z of [lift.z - lift.width / 2, lift.z + lift.width / 2]) {
    box(liftGuides, lift.length, 0.25, 0.2, lift.x, 0.15, z, stripeMaterial);
  }
  const liftPlatform = new THREE.Group();
  liftPlatform.name = 'MacGregor lower-hold cargo lift platform - schematic motion';
  lower.add(liftPlatform);
  const platform = box(liftPlatform, lift.length - 0.3, 0.28, lift.width - 0.3, lift.x, 0.15, lift.z, material('#c3be85'));
  outline(platform, '#e5ddb1', 0.9);
  for (const side of [-1, 1]) box(liftPlatform, lift.length - 0.3, 0.35, 0.12, lift.x, 0.4, lift.z + side * (lift.width / 2 - 0.2), beamMaterial);

  const shellMaterial = material('#e0e3de', { transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false });
  const shellMaterials = [shellMaterial, material('#343b3c', { transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false }), material('#563d39', { transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false })];
  const hull = new THREE.Group();
  hull.name = 'Estimated original hull envelope - adopted 165.20 x 23.04 m';
  root.add(hull);
  const positions = [];
  const indices = [];
  hullSections.forEach(([x, fullness]) => {
    const top = deckElevation('upper', x);
    const profile = [[-11.52, top], [-11.52, -0.8], [-11.52, -1.2], [-9.4, -6.5], [-5.5, -8.6], [5.5, -8.6], [9.4, -6.5], [11.52, -1.2], [11.52, -0.8], [11.52, top]];
    profile.forEach(([z, y]) => positions.push(sectionX(x, y), sternY(x, y), z * fullness));
  });
  const hullGeometry = new THREE.BufferGeometry();
  hullGeometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  for (let s = 0; s < hullSections.length - 1; s++) {
    for (let p = 0; p < 9; p++) {
      if (p === 2 || p === 6) continue;
      const a = s * 10 + p, b = a + 10;
      const offset = indices.length;
      indices.push(a, b, a + 1, a + 1, b, b + 1);
      hullGeometry.addGroup(offset, 6, p === 0 || p === 8 ? 0 : p === 1 || p === 7 ? 1 : 2);
    }
  }
  hullGeometry.setIndex(indices);
  hullGeometry.computeVertexNormals();
  const shell = new THREE.Mesh(hullGeometry, shellMaterials);
  shell.name = 'Original hull shell - sheer, flared bow and raked stem estimated from drawings';
  shell.userData = { basis: 'Adopted archive dimensions; original freight side / top views and supplied front section. Aft underwater run rises to about −2.2 m at the transom, scaled / estimated from the original profile; exact stern offsets unavailable. Not surveyed hull offsets.', lengthMetres: VESSEL.length, beamMetres: VESSEL.beam };
  hull.add(shell);
  const stemProfile = new THREE.Shape([
    new THREE.Vector2(-11.52, deckElevation('upper', 82.6)),
    new THREE.Vector2(-11.52, -0.8), new THREE.Vector2(-11.52, -1.2),
    new THREE.Vector2(-9.4, -6.5), new THREE.Vector2(-5.5, -8.6),
    new THREE.Vector2(5.5, -8.6), new THREE.Vector2(9.4, -6.5),
    new THREE.Vector2(11.52, -1.2), new THREE.Vector2(11.52, -0.8),
    new THREE.Vector2(11.52, deckElevation('upper', 82.6)),
  ]);
  const stemSource = new THREE.ShapeGeometry(stemProfile).toNonIndexed();
  const stemVertices = stemSource.getAttribute('position');
  const stemGeometry = new THREE.BufferGeometry();
  const stemPositions = [];
  for (let i = 0; i < stemVertices.count; i += 3) {
    let midY = 0;
    for (let j = 0; j < 3; j++) {
      const y = stemVertices.getY(i + j);
      midY += y / 3;
      stemPositions.push(sectionX(82.6, y), y, stemVertices.getX(i + j) * 0.003);
    }
    stemGeometry.addGroup(i, 3, midY >= -0.8 ? 0 : midY >= -1.2 ? 1 : 2);
  }
  stemSource.dispose();
  stemGeometry.setAttribute('position', new THREE.Float32BufferAttribute(stemPositions, 3));
  stemGeometry.computeVertexNormals();
  const stem = new THREE.Mesh(stemGeometry, shellMaterials);
  stem.name = 'Closed raked stem joining port and starboard shell lofts';
  hull.add(stem);
  for (const side of [-1, 1]) {
    const sideShape = new THREE.Shape();
    const aft = planX(290), fore = VESSEL.shelterFore;
    sideShape.moveTo(aft, deckElevation('upper', aft));
    for (const [pixel] of DECK_PROFILES.upper) {
      const x = planX(pixel);
      if (x > aft && x < fore) sideShape.lineTo(x, deckElevation('upper', x));
    }
    sideShape.lineTo(fore, deckElevation('upper', fore));
    sideShape.lineTo(fore, VESSEL.passenger);
    sideShape.lineTo(VESSEL.shelterAft, VESSEL.passenger);
    sideShape.lineTo(aft, 11);
    sideShape.closePath();
    const skin = new THREE.Mesh(new THREE.ShapeGeometry(sideShape), shellMaterial);
    skin.position.z = side * 11.5;
    skin.name = `${side < 0 ? 'Port' : 'Starboard'} raised weather edge and forward cargo shelter side`;
    skin.userData = { source: 'freight', confidence: 'Scaled exterior profile; separate from descending internal upper-deck sheer' };
    hull.add(skin);
    for (let x = aft; x < VESSEL.shelterAft; x += 3.9) {
      const x2 = Math.min(x + 3.9, VESSEL.shelterAft);
      const y1 = x === aft ? 11 : weatherEdge(x), y2 = weatherEdge(x2);
      const rail = box(hull, Math.hypot(x2 - x, y2 - y1), 0.1, 0.1, (x + x2) / 2, (y1 + y2) / 2 + 1.1, side * 11.4, beamMaterial);
      rail.rotation.z = Math.atan2(y2 - y1, x2 - x);
      rail.name = 'Exterior rising weather-edge rail - not the internal upper cargo floor';
      box(hull, 0.08, 1.1, 0.08, x, y1 + 0.55, side * 11.4, beamMaterial);
    }
  }
  const shelterFrontFloor = deckElevation('upper', VESSEL.shelterFore);
  const frontBulkhead = box(hull, 0.12, VESSEL.passenger - shelterFrontFloor, 22.4, VESSEL.shelterFore, (VESSEL.passenger + shelterFrontFloor) / 2, 0, shellMaterial);
  frontBulkhead.name = 'Original forward cargo-shelter bulkhead beneath A-deck - supplied deckhouse front';
  frontBulkhead.userData = { drawing: 0, confidence: 'Front arrangement interpreted from supplied photograph; panels scaled, not machinery specifications' };
  for (const z of [-7.75, -4.65, -1.55, 1.55, 4.65, 7.75]) {
    const panel = box(hull, 0.035, 3.2, 2.8, VESSEL.shelterFore + 0.08, shelterFrontFloor + 2.7, z, shellMaterials[1]);
    panel.name = 'Forward bulkhead louvred panel - six-panel pattern from original front drawing';
  }
  for (const z of [-10.2, 10.2]) box(hull, 0.035, 1.8, 0.75, VESSEL.shelterFore + 0.08, shelterFrontFloor + 1.1, z, shellMaterials[1]).name = 'Forward shelter access door - source-front position estimated';
  const transom = new THREE.Shape([
    new THREE.Vector2(-10.8288, -0.8), new THREE.Vector2(10.8288, -0.8),
    new THREE.Vector2(10.8288, deckElevation('upper', -82.6)), new THREE.Vector2(-10.8288, deckElevation('upper', -82.6)),
  ]);
  for (const z of [-CONNECTIONS.stern.z, CONNECTIONS.stern.z]) opening(transom, z - CONNECTIONS.stern.width / 2, z + CONNECTIONS.stern.width / 2, deckElevation('middle', -82.6), deckElevation('upper', -82.6) - 0.3);
  const transomGeometry = new THREE.ShapeGeometry(transom);
  const transomVertices = transomGeometry.getAttribute('position');
  for (let i = 0; i < transomVertices.count; i++) {
    const z = transomVertices.getX(i), y = transomVertices.getY(i);
    transomVertices.setXYZ(i, -82.6, y, z);
  }
  transomGeometry.computeVertexNormals();
  const transomShell = new THREE.Mesh(transomGeometry, shellMaterial);
  transomShell.name = 'Original transom with paired main-deck ramp apertures - scaled';
  hull.add(transomShell);
  const underwaterTransom = new THREE.Shape([
    new THREE.Vector2(-11.52 * 0.94, -0.8), new THREE.Vector2(11.52 * 0.94, -0.8),
    new THREE.Vector2(11.52 * 0.94, sternY(-82.6, -1.2)),
    new THREE.Vector2(9.4 * 0.94, sternY(-82.6, -6.5)),
    new THREE.Vector2(5.5 * 0.94, sternBottom(-82.6)),
    new THREE.Vector2(-5.5 * 0.94, sternBottom(-82.6)),
    new THREE.Vector2(-9.4 * 0.94, sternY(-82.6, -6.5)),
    new THREE.Vector2(-11.52 * 0.94, sternY(-82.6, -1.2)),
  ]);
  const underwaterTransomGeometry = new THREE.ShapeGeometry(underwaterTransom);
  const aftVertices = underwaterTransomGeometry.getAttribute('position');
  for (let i = 0; i < aftVertices.count; i++) {
    const z = aftVertices.getX(i), y = aftVertices.getY(i);
    aftVertices.setXYZ(i, -82.6, y, z);
  }
  underwaterTransomGeometry.computeVertexNormals();
  const aftClosure = new THREE.Mesh(underwaterTransomGeometry, shellMaterials[2]);
  aftClosure.name = 'Raised underwater transom closure - original-profile stern run, offsets estimated';
  hull.add(aftClosure);
  for (const side of [-1, 1]) {
    const patch = new THREE.Shape();
    hullSections.forEach(([x], i) => patch[i ? 'lineTo' : 'moveTo'](sectionX(x, -1.2), -1.2));
    [...hullSections].reverse().forEach(([x]) => patch.lineTo(sectionX(x, -6.5), -6.5));
    patch.closePath();
    const hole = new THREE.Path();
    hole.absarc(67.5, -5.3, 1.05, 0, Math.PI * 2, true);
    patch.holes.push(hole);
    const source = new THREE.ShapeGeometry(patch, 40).toNonIndexed();
    const vertices = source.getAttribute('position');
    const patchPositions = [];
    for (let i = 0; i < vertices.count; i += 3) {
      const triangle = [0, 1, 2].map(j => new THREE.Vector3().fromBufferAttribute(vertices, i + j));
      for (let s = 0; s < hullSections.length - 1; s++) {
        let polygon = clipPlane(triangle, point => point.x - sectionX(hullSections[s][0], point.y));
        if (polygon.length) polygon = clipPlane(polygon, point => sectionX(hullSections[s + 1][0], point.y) - point.x);
        for (let p = 1; p < polygon.length - 1; p++) {
          for (const point of [polygon[0], polygon[p], polygon[p + 1]]) {
            const y = sternY(point.x, point.y);
            patchPositions.push(point.x, y, side * hullHalfWidth(point.x, y));
          }
        }
      }
    }
    source.dispose();
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(patchPositions, 3));
    geometry.computeVertexNormals();
    const patchMesh = new THREE.Mesh(geometry, shellMaterials[2]);
    patchMesh.name = `${side < 0 ? 'Port' : 'Starboard'} underwater shell with open thruster aperture`;
    hull.add(patchMesh);
  }
  const tunnelLength = hullHalfWidth(67.5, -5.3) * 2;
  const tunnel = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, tunnelLength, 40, 1, true), material('#495052', { side: THREE.DoubleSide }));
  tunnel.rotation.x = Math.PI / 2;
  tunnel.position.set(67.5, -5.3, 0);
  tunnel.name = 'Open transverse bow-thruster tunnel - scaled 2.1 m bore';
  tunnel.userData = { axis: 'Z', source: 'dock', confidence: 'Photo / drawing scaled; exact tunnel offsets unverified' };
  hull.add(tunnel);
  for (const side of [-1, 1]) {
    const door = box(hull, 1.2, 2, 0.08, CONNECTIONS.pilot.x, CONNECTIONS.pilot.y, side * 11.47, material('#c6ccc8'));
    door.name = `${side < 0 ? 'Port' : 'Starboard'} pilot door - closed schematic, position approximate`;
    door.userData = { evidence: ['jarProfile', 'jarPlan'], note: 'Approximate location beneath ramp region; no opening, flooding or safe-access simulation' };
    outline(door, '#e0cf9a', 0.8);
    const pocket = new THREE.Group();
    pocket.position.set(70.1, 3.2, side * hullHalfWidth(70.1, 3.2));
    pocket.rotation.y = side * 0.5;
    pocket.name = `${side < 0 ? 'Port' : 'Starboard'} bow anchor and recessed hawse pocket - photograph scaled`;
    pocket.userData = { source: 'dock', confidence: 'Photo supported, dimensions / attachment details estimated', side: side < 0 ? 'port' : 'starboard' };
    hull.add(pocket);
    box(pocket, 3.2, 2.5, 0.06, 0, 0, 0, darkMaterial);
    const iron = material('#646966');
    const eye = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.08, 8, 16), iron);
    eye.position.set(0, 0.65, side * 0.09);
    pocket.add(eye);
    box(pocket, 0.18, 1.35, 0.16, 0, -0.05, side * 0.12, iron);
    for (const armSide of [-1, 1]) {
      const arm = box(pocket, 0.9, 0.2, 0.18, armSide * 0.36, -0.63, side * 0.12, iron);
      arm.rotation.z = armSide * 0.45;
      const fluke = box(pocket, 0.34, 0.6, 0.22, armSide * 0.68, -0.48, side * 0.12, iron);
      fluke.rotation.z = -armSide * 0.45;
    }
  }
  const bowHatch = box(hull, 0.08, 1.5, 0.9, sectionX(82.6, 4.7) + 0.03, 4.7, 0, material('#c5ccc8'));
  bowHatch.name = 'Forward stem access hatch - original bow photograph, scaled';
  outline(bowHatch, '#858d89', 0.8);
  const hullEdges = new THREE.LineSegments(new THREE.EdgesGeometry(hullGeometry, 24), new THREE.LineBasicMaterial({ color: '#b2c2bf', transparent: true, opacity: 0.3 }));
  hull.add(hullEdges);
  plate(hull, deckShape(-55, 73.5, 11), VESSEL.baseline + 0.2, shellMaterials[2], 0.2).name = 'Flat midbody keel plate - terminates forward of the rising stern recess';
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), shellMaterial);
  bulb.name = 'Bulbous bow - photograph-informed approximation';
  bulb.scale.set(4.2, 1.9, 1.65);
  bulb.position.set(76.8, -5.8, 0);
  hull.add(bulb);
  for (const z of [-6.4, 6.4]) {
    const skegProfile = new THREE.Shape([
      new THREE.Vector2(-77.5, -5.3), new THREE.Vector2(-72, -4.4),
      new THREE.Vector2(-60.5, -6.2), new THREE.Vector2(-55, -8.35),
      new THREE.Vector2(-63, -8.35), new THREE.Vector2(-77.5, -6.3),
    ]);
    const skeg = new THREE.Mesh(new THREE.ExtrudeGeometry(skegProfile, { depth: 1.1, bevelEnabled: false }), darkMaterial);
    skeg.position.z = z - 0.55;
    skeg.name = 'Twin stern skeg / shaft fairing - original-profile wedge, offsets estimated';
    skeg.userData = { basis: 'Scaled interpretation of original aft elevation; tapered fairing ends ahead of exposed propeller, not a full-depth stern wall' };
    hull.add(skeg);
    box(hull, 1.8, 3.2, 0.35, -81, -6, z, darkMaterial).name = 'Twin rudder - estimated';
    const stock = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 2.6, 10), darkMaterial);
    stock.position.set(-81, -3.1, z);
    stock.name = 'Rudder stock entering raised stern counter - estimated';
    hull.add(stock);
    const propeller = new THREE.Group();
    propeller.name = 'Twin propeller - estimated';
    propeller.position.set(-78.4, -5.8, z);
    const hub = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 8), material('#aea57d'));
    hub.scale.x = 1.6;
    propeller.add(hub);
    for (let i = 0; i < 4; i++) {
      const blade = new THREE.Group();
      blade.rotation.x = i * Math.PI / 2;
      box(blade, 0.18, 1.7, 0.65, 0, 1.1, 0, material('#a6a583'));
      propeller.add(blade);
    }
    hull.add(propeller);
  }
  hull.traverse(object => {
    if (!object.isMesh) return;
    const paints = Array.isArray(object.material) ? object.material : [object.material];
    if (!paints.some(paint => shellMaterials.includes(paint))) return;
    // At full opacity the shell must occlude later transparent tank/context
    // draws. Preserve see-through cutaways when the existing slider fades it.
    object.onBeforeRender = (_renderer, _scene, _camera, _geometry, paint) => {
      paint.depthWrite = paint.opacity >= 0.999;
    };
  });

  const accommodationModel = createAccommodation();
  const accommodation = accommodationModel.group;
  accommodation.position.y = VESSEL.passenger;
  root.add(accommodation);

  const sternRamps = new THREE.Group();
  sternRamps.name = 'Twin semi-slewing MacGregor stern ramps - reported 24.5 x 7.2 m';
  sternRamps.userData = { evidence: ['early', 'freight', 'jar'], lengthMetres: CONNECTIONS.stern.length, widthMetres: CONNECTIONS.stern.width, confidence: 'Dimensions reported by Jar Torre; hinge positions and slew angles estimated' };
  root.add(sternRamps);
  const rampPivots = [-1, 1].map(side => {
    const pivot = new THREE.Group();
    pivot.name = side < 0 ? 'Port stern ramp' : 'Starboard stern ramp';
    pivot.position.set(-82.6, deckElevation('middle', -82.6) - 0.1, side * CONNECTIONS.stern.z);
    ramp(pivot, -CONNECTIONS.stern.length, 0, 0, 0, 0, '#aebba0', CONNECTIONS.stern.width);
    sternRamps.add(pivot);
    return { pivot, side };
  });
  let separation = 0;
  function setSternRamps(mode) {
    rampPivots.forEach(({ pivot, side }) => {
      pivot.rotation.set(0, mode === 'slewed' ? side * Math.PI / 6 : 0, mode === 'stowed' ? -Math.PI / 2 : 0);
    });
  }
  setSternRamps('stowed');
  return {
    root, decks, hull, accommodation, accommodationDecks: accommodationModel.levels, shelter, machinery, portAccess, liftGuides, liftPlatform, shellMaterial, shellMaterials, hullEdges, pickables, sternRamps,
    floorOffsetAt(deckId, x, z = 0) {
      if (deckId === 'upper' && x > CONNECTIONS.ramp.aft && x < CONNECTIONS.ramp.fore && Math.abs(z - CONNECTIONS.ramp.z) < CONNECTIONS.ramp.width / 2) return rampElevation(x) - VESSEL.upper;
      const deck = DECKS.find(item => item.id === deckId);
      return deck ? deckElevation(deckId, x) - deck.y : 0;
    },
    setAccommodationLevel: accommodationModel.setLevel,
    setAccommodationCutaway: accommodationModel.setCutaway,
    setSternRamps,
    setLift(fraction) {
      liftPlatform.position.y = THREE.MathUtils.clamp(fraction, 0, 1) * (VESSEL.main - VESSEL.tankTop);
    },
    setSeparation(value) {
      separation = value;
      decks.forEach((deck, i) => { deck.group.position.y = deck.data.y + deckOffset(i, separation); });
      accommodation.position.y = VESSEL.passenger + deckOffset(0, separation);
      sternRamps.position.y = deckOffset(1, separation);
      decks.forEach(deck => { deck.ramps.visible = separation === 0; });
      liftGuides.visible = separation === 0;
    },
  };
}
