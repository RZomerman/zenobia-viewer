import * as THREE from 'three';
import { frameX, xFrame, upperDeckBL, mainSurfaceBL, SKIN_SECTIONS, ANCHOR_POCKET as A, BOW_FRONT as B, BOW_FORM } from './tank-top-data.js';
import { hullHalfWidth } from './tank-top-skin.js';

export function createUpperDeck(main) {
  const root = new THREE.Group(); root.name = 'Upper cargo and mooring deck - original arrangement';
  root.userData = { source: 'TopView.HEIC UPPER DECK and December capacity plan', cargoEmpty: true,
    levelsPrintedBL: [18, 16], geometryEstimated: true };
  const group = (name, parent = root) => { const result = new THREE.Group(); result.name = name; parent.add(result); return result; };
  const paint = (color, options = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.78, metalness: 0.28, ...options });
  const clip = new THREE.Plane(new THREE.Vector3(0, -1, 0), 19.1);
  const shelterClip = new THREE.Plane(new THREE.Vector3(0, -1, 0), 17.2);
  const m = { deck: paint('#718d80', { side: THREE.DoubleSide }), wall: paint('#bac5b9', { clippingPlanes: [clip] }),
    white: paint('#d3d8c8'), steel: paint('#577474'), dark: paint('#263e40'), rail: paint('#b6c1ad'),
    chain: paint('#424e4b'), anchor: paint('#485552'), hatch: paint('#91a598'),
    shelter: paint('#cbd1c4', { clippingPlanes: [shelterClip] }),
    cover: paint('#b2c1b2', { transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide }) };
  function box(name, size, point, material = m.steel, parent = root) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material); mesh.name = name;
    mesh.position.set(...point); parent.add(mesh); return mesh;
  }
  function rod(name, a, b, radius = 0.03, parent = root, material = m.rail) {
    const start = new THREE.Vector3(...a), end = new THREE.Vector3(...b), delta = end.clone().sub(start);
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, delta.length(), 8), material);
    mesh.name = name; mesh.position.copy(start.add(end).multiplyScalar(0.5));
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize()); parent.add(mesh); return mesh;
  }
  function cylinder(name, radius, height, point, parent, material = m.steel) {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, 20), material);
    mesh.name = name; mesh.position.set(...point); parent.add(mesh); return mesh;
  }
  const widthAt = frame => Math.max(0, hullHalfWidth(frame, upperDeckBL(frame)) - 0.18);
  const windlassFrame = 230.5, windlassZ = 2, bowHawseFrame = 232, bowHawseZ = widthAt(bowHawseFrame) - 0.8;
  const frames = [...new Set([...SKIN_SECTIONS.map(([f]) => f), 65, 83, 104, 116, 131, 224])].sort((a, b) => a - b);
  const floorOutline = [...frames.map(f => new THREE.Vector2(frameX(f), widthAt(f))),
    ...frames.toReversed().map(f => new THREE.Vector2(frameX(f), -widthAt(f)))];
  const floorShape = new THREE.Shape(floorOutline);
  const rectangleHole = (f, z, length, width) => new THREE.Path([
    new THREE.Vector2(frameX(f) - length / 2, -z - width / 2), new THREE.Vector2(frameX(f) + length / 2, -z - width / 2),
    new THREE.Vector2(frameX(f) + length / 2, -z + width / 2), new THREE.Vector2(frameX(f) - length / 2, -z + width / 2)]);
  floorShape.holes.push(new THREE.Path([new THREE.Vector2(frameX(83), 9.6), new THREE.Vector2(frameX(131), 9.6),
    new THREE.Vector2(frameX(131), 2.3), new THREE.Vector2(frameX(83), 2.3)]));
  floorShape.holes.push(rectangleHole(226, -5.2, 1.8, 1.45), rectangleHole(226, 5.2, 1, 1.5));
  for (const side of [-1, 1]) {
    floorShape.holes.push(rectangleHole(113, side * 10.55, 0.8, 0.6));
    for (const [f, z, radius] of [[231, side * 1.8, 0.27], [bowHawseFrame, side * bowHawseZ, 0.31]]) {
      const circle = new THREE.Path(); circle.absarc(frameX(f), -z, radius, 0, Math.PI * 2, true);
      floorShape.holes.push(circle);
    }
  }
  const source = new THREE.ShapeGeometry(floorShape).toNonIndexed(), vertices = [];
  function clipPolygon(points, boundary, sign) {
    const result = [];
    for (let i = 0; i < points.length; i++) {
      const a = points[i], b = points[(i + 1) % points.length];
      const da = (a.x - boundary) * sign, db = (b.x - boundary) * sign;
      if (da >= 0) result.push(a);
      if ((da < 0 && db > 0) || (da > 0 && db < 0)) result.push(a.clone().lerp(b, da / (da - db)));
    }
    return result;
  }
  const sourcePositions = source.attributes.position, bands = [43, 104, 131, 244];
  for (let i = 0; i < sourcePositions.count; i += 3) {
    const triangle = [0, 1, 2].map(j => new THREE.Vector3().fromBufferAttribute(sourcePositions, i + j));
    for (let band = 1; band < bands.length; band++) {
      const polygon = clipPolygon(clipPolygon(triangle, frameX(bands[band - 1]), 1), frameX(bands[band]), -1);
      for (let j = 1; j + 1 < polygon.length; j++) for (const p of [polygon[0], polygon[j], polygon[j + 1]]) {
        vertices.push(p.x, upperDeckBL(xFrame(p.x)), -p.y);
      }
    }
  }
  source.dispose();
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.computeVertexNormals();
  const floor = new THREE.Mesh(geometry, m.deck); floor.name = 'Upper deck - 18000 / sloping / 16000 BL'; root.add(floor);
  const ramp = main.ramp.clone(true); ramp.name = 'Vehicle ramp shown with isolated upper deck'; root.add(ramp);
  ramp.userData = { ...main.ramp.userData, duplicateForIsolatedView: true };
  const covers = group('Upper service room inspection covers'); covers.visible = false;
  const shelter = group('Sheltered upper cargo sides below A-deck');
  const sideX = frameX(B.grilleFrame) - B.sideSetback;
  const starboardSideX = frameX(B.grilleFrame) - B.starboardSetback;
  const portEdge = B.grilleCenterZ - B.grilleHalfWidth, starboardEdge = B.grilleCenterZ + B.grilleHalfWidth;
  for (const side of [-1, 1]) {
    const endX = side < 0 ? sideX : starboardSideX;
    box('Forward upper cargo side shell - no inferred windows', [endX - frameX(131), 6.8, 0.1],
      [(endX + frameX(131)) / 2, 19.4, side * B.sideHalfWidth], m.shelter, shelter);
  }
  const knuckles = group('Outboard shell ledges beside forward door wells');
  for (const side of [-1, 1]) {
    const aftX = side < 0 ? sideX : starboardSideX, foreX = frameX(B.grilleFrame);
    const stations = [aftX, ...frames.map(frameX).filter(x => x > aftX && x < foreX), foreX];
    const outline = [new THREE.Vector2(aftX, -side * (B.sideHalfWidth + 0.05)),
      new THREE.Vector2(foreX + 0.05, -side * (B.sideHalfWidth + 0.05)),
      new THREE.Vector2(foreX + 0.05, -side * (widthAt(B.grilleFrame) - 0.04)),
      ...stations.toReversed().map(x => new THREE.Vector2(x,
        -side * Math.min(B.sideHalfWidth + 0.03, widthAt(xFrame(x)) - 0.04)))];
    const geometry = new THREE.ShapeGeometry(new THREE.Shape(outline)); geometry.rotateX(-Math.PI / 2); geometry.translate(0, 16, 0);
    const ledge = new THREE.Mesh(geometry, m.deck); ledge.name = 'Deck ledge beneath continuous bow wall return'; knuckles.add(ledge);
    ledge.castShadow = true;
    ledge.userData = { bowShellLedge: true, side, geometryEstimated: true };
  }
  const roofOutline = [[frameX(131), -11.15], [sideX, -11.15], [sideX, portEdge],
    [frameX(B.grilleFrame), portEdge], [frameX(B.grilleFrame), starboardEdge],
    [starboardSideX, starboardEdge], [starboardSideX, 11.15], [frameX(131), 11.15]];
  const roofGeometry = new THREE.ExtrudeGeometry(new THREE.Shape(roofOutline.map(([x, z]) => new THREE.Vector2(x, -z))),
    { depth: 0.12, bevelEnabled: false });
  roofGeometry.rotateX(-Math.PI / 2); roofGeometry.translate(0, 22.56, 0);
  const shelterRoof = new THREE.Mesh(roofGeometry, m.cover);
  shelterRoof.name = 'A-deck underside inspection cover'; covers.add(shelterRoof);
  shelterRoof.userData = { source: 'A-deck printed 22800 BL; structure thickness estimated', duplicateWhenAccommodationShown: true };
  const serviceRooms = group('Upper-deck service rooms and ventilation casings');
  function room(name, a, b, z0, z1) {
    const room = group(name, serviceRooms), floorBL = upperDeckBL((a + b) / 2), height = 2.45;
    room.userData = { source: 'UPPER DECK labelled compartment', footprintEstimated: true, doorSizeEstimated: true };
    const ax = frameX(a), bx = frameX(b), entryZ = z0 < 0 ? z1 : z0, length = bx - ax, opening = 0.8;
    for (const x of [ax, bx]) box('Service-room end partition', [0.09, height, z1 - z0], [x, floorBL + height / 2, (z0 + z1) / 2], m.wall, room);
    box('Service-room outboard wall', [length, height, 0.09],
      [(ax + bx) / 2, floorBL + height / 2, z0 < 0 ? z0 : z1], m.wall, room);
    for (const sign of [-1, 1]) box('Service-room personnel-entry jamb', [(length - opening) / 2, height, 0.09],
      [(ax + bx) / 2 + sign * (length + opening) / 4, floorBL + height / 2, entryZ], m.wall, room);
    box('Service-room personnel-entry header', [opening, height - 1.9, 0.09],
      [(ax + bx) / 2, floorBL + (height + 1.9) / 2, entryZ], m.wall, room);
    box(`${name} roof`, [length, 0.1, z1 - z0], [(ax + bx) / 2, floorBL + height, (z0 + z1) / 2], m.cover, covers);
    return room;
  }
  room('Port fire-control station', 65, 68, -11.2, -9.65);
  room('Port electrical apparatus room', 68, 76, -11.2, -9.65);
  const blower = room('Starboard blower room', 65, 77, 9.65, 11.2);
  for (const f of [68, 73]) {
    const fan = cylinder('Blower envelope - schematic', 0.48, 0.45, [frameX(f), 18.8, 10.4], blower);
    fan.rotation.x = Math.PI / 2;
  }
  for (const side of [-1, 1]) {
    const store = room(`${side < 0 ? 'Port' : 'Starboard'} aft rope / gear store`, 54, 60, side < 0 ? -11.2 : 9.65, side < 0 ? -9.65 : 11.2);
    for (const f of [55.5, 58.5]) box('Store rack - illustrative, contents omitted', [0.85, 1.4, 0.4],
      [frameX(f), 18.7, side * 10.9], m.steel, store);
    for (const f of [80, 85, 90, 95, 100]) {
      box('Plan-read side ventilation casing - extent approximate', [2.4, 0.75, 1.05],
        [frameX(f), upperDeckBL(f) + 0.375, side * 10.75], m.steel, serviceRooms);
    }
    for (const f of [61.5, 105, 113, 140, 176, 203, 218]) {
      const z = side * Math.min(10.55, widthAt(f) - 0.65);
      hatch(f, z, 0.8, 0.6, 0.075, 'Upper-deck access hatch - plan-read, size estimated');
    }
  }
  function hatch(f, z, length, width, coaming, name) {
    const g = group(name), y = upperDeckBL(f);
    g.userData = { frame: f, length, width, coaming, closed: true, source: 'UPPER / STORE DECK hatch annotations' };
    for (const side of [-1, 1]) {
      box('Hollow hatch coaming side', [length + 0.1, coaming, 0.05],
        [frameX(f), y + coaming / 2, z + side * (width / 2 + 0.025)], m.dark, g);
      box('Hollow hatch coaming end', [0.05, coaming, width],
        [frameX(f) + side * (length / 2 + 0.025), y + coaming / 2, z], m.dark, g);
    }
    const lid = group('Removable hatch lid - inspection only', g);
    box('Closed hatch cover', [length, 0.045, width], [frameX(f), y + coaming + 0.0225, z], m.hatch, lid);
    for (const dx of [-length / 2 + 0.12, length / 2 - 0.12]) {
      for (const dz of [-width / 2 + 0.1, width / 2 - 0.1]) cylinder('Hatch securing dog', 0.04, 0.04,
        [frameX(f) + dx, y + coaming + 0.065, z + dz], lid, m.white);
    }
    rod('Hatch lifting handle', [frameX(f) - 0.15, y + coaming + 0.1, z], [frameX(f) + 0.15, y + coaming + 0.1, z], 0.025, lid);
    return g;
  }
  const bowHatch = hatch(226, -5.2, 1.8, 1.45, 0.1, 'Bow bolted access hatch - 1800 x 1450, coaming 100');
  bowHatch.userData.dimensionsPrinted = true;
  const bowHinged = hatch(226, 5.2, 1, 1.5, 0.9, 'Bow hinged access hatch - 1000 x 1500, coaming 900');
  bowHinged.userData.dimensionsPrinted = true;
  const hatchSteps = group('Steps beside raised bow hatch - inferred access detail');
  for (let i = 0; i < 5; i++) box('Raised coaming access tread', [0.65, 0.055, 0.24],
    [frameX(226), 16 + 0.18 * (i + 1), 7.25 - 0.24 * (i + 0.5)], m.steel, hatchSteps);
  for (const dx of [-0.325, 0.325]) {
    rod('Raised hatch approach handrail', [frameX(226) + dx, 17, 7.25], [frameX(226) + dx, 17.9, 6.05], 0.025, hatchSteps);
  }
  hatchSteps.userData = { coamingHeightPrinted: 0.9, stairGeometryInferred: true, notVerifiedInterdeckRoute: true };
  const mooring = group('Bow windlasses, chain leads, bollards and fairleads');
  mooring.userData = { arrangementPlanRead: true, gearGeometryEstimated: true,
    source: 'Native UPPER DECK plan and original Alvin bow photograph', staggeredLongitudinalWindlasses: true };
  function windlass(f, z, parent, name, bow = false) {
    const y = upperDeckBL(f), x = frameX(f), g = group(name, parent); g.position.set(x, y, z);
    if (bow) {
      const foundation = group('Winch foundation', g);
      for (const z of [-0.72, 0.72]) box('Open windlass foundation longitudinal sole', [5.4, 0.22, 0.18], [2.05, 0.11, z], m.steel, foundation);
      for (const x of [0, 4.55]) box('Windlass foundation cross bearer', [0.18, 0.22, 1.65], [x, 0.11, 0], m.steel, foundation);
    } else box('Winch foundation', [2.4, 0.22, 1.65], [0, 0.11, 0], m.steel, g);
    for (const dx of bow ? [0.45, 4.55] : [-0.75, 0.75]) box('Winch bearing stool', [0.18, 0.85, 1.1], [dx, 0.65, 0], m.white, g);
    rod('Winch shaft', [bow ? -0.75 : -1.05, 0.8, 0], [bow ? 4.7 : 1.05, 0.8, 0], 0.12, g, m.steel);
    for (const dx of bow ? [2.4, 3.8] : [-0.55, 0.55]) {
      const drum = cylinder('Mooring drum / chain wheel - schematic', bow ? 0.62 : 0.52, bow ? 1.2 : 0.4, [dx, 0.8, 0], g);
      drum.rotation.z = Math.PI / 2;
      for (const offset of bow ? [-0.62, 0.62] : [-0.21, 0.21]) {
        const rim = cylinder('Winch drum flange', bow ? 0.72 : 0.6, 0.045, [dx + offset, 0.8, 0], g, m.white);
        rim.rotation.z = Math.PI / 2;
      }
    }
    const gypsy = cylinder('Central anchor-chain gypsy - schematic', 0.4, 0.18, [bow ? 0.85 : 0, 0.8, 0], g, m.chain);
    gypsy.rotation.z = Math.PI / 2;
    box('Hydraulic winch drive envelope', [0.65, 0.6, 0.55], [0, 0.55, bow ? -0.85 : 0.7], m.steel, g);
    if (bow) {
      box('Windlass drive-head envelope - photograph scaled', [0.95, 1.05, 0.8], [0, 0.65, -0.7], m.white, g);
      for (const dx of [-0.51, 0.51]) {
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.65, 0.045, 8, 24), m.white);
        rim.name = 'Windlass drive-head wheel rim - schematic'; rim.rotation.y = Math.PI / 2; rim.position.set(dx, 0.8, 0); g.add(rim);
      }
    }
    return g;
  }
  function bollards(f, z, parent) {
    const y = upperDeckBL(f), g = group('Twin mooring bollards - plan position scaled', parent);
    g.position.set(frameX(f), y, z);
    if (f > 224) g.rotation.y = -Math.atan2(Math.sign(z) * (widthAt(f + 0.1) - widthAt(f - 0.1)), frameX(f + 0.1) - frameX(f - 0.1));
    box('Bollard soleplate', [1.35, 0.09, 0.65], [0, 0.045, 0], m.steel, g);
    for (const dx of [-0.4, 0.4]) {
      cylinder('Bollard post - diameter 350 printed', 0.175, 0.65, [dx, 0.4, 0], g);
      cylinder('Bollard cap', 0.23, 0.08, [dx, 0.76, 0], g, m.white);
    }
  }
  function fairlead(f, z, parent) {
    const y = upperDeckBL(f), g = group('Roller fairlead - plan position scaled', parent);
    box('Fairlead pedestal', [0.85, 0.3, 0.55], [frameX(f), y + 0.15, z], m.steel, g);
    for (const dx of [-0.3, 0.3]) cylinder('Vertical fairlead roller', 0.12, 0.45, [frameX(f) + dx, y + 0.5, z], g, m.white);
  }
  const anchors = group('Paired bow anchors and hawse fittings');
  for (const side of [-1, 1]) {
    const bowWinch = windlass(windlassFrame, side * windlassZ, mooring, 'Bow anchor / mooring windlass - schematic', true);
    bowWinch.rotation.y = side < 0 ? 0 : Math.PI;
    bowWinch.userData = { bowWindlass: true, side, frameEstimated: windlassFrame, longitudinalShaft: true,
      drumBankDirection: side < 0 ? 'forward' : 'aft', source: 'Native UPPER DECK plan, POS 1 / POS 2', geometryEstimated: true };
    for (const x of [-0.2, 1.25]) {
      const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.022, 6, 16), m.white);
      wheel.name = 'Windlass brake handwheel - photograph interpretation'; wheel.position.set(x, 1.22, 0.74); bowWinch.add(wheel);
      for (let i = 0; i < 4; i++) {
        const angle = i * Math.PI / 2;
        rod('Brake handwheel spoke', [x, 1.22, 0.74], [x + Math.cos(angle) * 0.23, 1.22 + Math.sin(angle) * 0.23, 0.74], 0.012, bowWinch);
      }
      rod('Brake operating spindle', [x, 0.32, 0.74], [x, 1.22, 0.74], 0.025, bowWinch);
    }
    for (const [f, z] of [[226.7, widthAt(226.7) - 0.8], [237.5, 4.2]]) bollards(f, side * z, mooring);
    for (const f of [227, 231, 236, 239]) fairlead(f, side * Math.max(0.4, widthAt(f) - 0.38), mooring);
    const hawseX = frameX(bowHawseFrame), hawseZ = side * bowHawseZ;
    const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.075, 8, 24), m.steel);
    mouth.name = 'Deck hawse mouth'; mouth.rotation.x = Math.PI / 2; mouth.position.set(hawseX, 16.08, hawseZ); mooring.add(mouth);
    const chainX = frameX(windlassFrame) - side * 0.85;
    const route = new THREE.CatmullRomCurve3([new THREE.Vector3(chainX, 16.65, side * windlassZ),
      new THREE.Vector3(chainX, 16.3, side * 3.3),
      new THREE.Vector3(frameX(231), 16.16, side * 4.7), new THREE.Vector3(hawseX, 16.13, hawseZ)]);
    for (let i = 0; i < 22; i++) {
      const t = i / 21, mesh = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.025, 5, 8), m.chain);
      mesh.name = 'Illustrative anchor-chain link'; mesh.position.copy(route.getPoint(t));
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), route.getTangent(t).normalize());
      if (i % 2) mesh.rotateY(Math.PI / 2); mooring.add(mesh);
    }
    const spurling = new THREE.CatmullRomCurve3([new THREE.Vector3(chainX, 16.65, side * windlassZ),
      new THREE.Vector3(frameX(231.7), 16.25, side * 1.9), new THREE.Vector3(frameX(231), 16.02, side * 1.8)]);
    for (let i = 0; i < 14; i++) {
      const t = i / 13, link = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.02, 5, 8), m.chain);
      link.name = 'Interpreted chain lead to store-deck trunk'; link.position.copy(spurling.getPoint(t));
      link.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), spurling.getTangent(t).normalize());
      if (i % 2) link.rotateY(Math.PI / 2); mooring.add(link);
    }
    const pipeLip = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.04, 6, 20), m.steel);
    pipeLip.name = 'Interpreted spurling-pipe mouth'; pipeLip.rotation.x = Math.PI / 2;
    pipeLip.position.set(frameX(231), 16.04, side * 1.8); mooring.add(pipeLip);
    const roller = cylinder('Leading roller - diameter 350 printed', 0.175, 0.6,
      [frameX(231), 16.34, side * 4.7], mooring, m.white);
    roller.rotation.z = Math.PI / 2;
    box('Chain-stopper foundation - illustrative', [0.65, 0.18, 0.7], [frameX(231.5), 16.09, side * 6.5], m.steel, mooring);
    const anchor = group(`${side < 0 ? 'Port' : 'Starboard'} stockless anchor - approximate`, anchors);
    const ay = A.bl;
    const anchorZ = (f, y) => side * (hullHalfWidth(f, y) - 0.26);
    anchor.userData = { frame: 236, heightBL: ay, side, source: 'Original forward side elevation', geometryEstimated: true };
    rod('Anchor shank', [frameX(236), ay + 0.8, anchorZ(236, ay + 0.8)],
      [frameX(236), ay - 0.8, anchorZ(236, ay - 0.8)], 0.09, anchor, m.anchor);
    rod('Anchor crown', [frameX(235.3), ay - 0.7, anchorZ(235.3, ay - 0.7)],
      [frameX(236.7), ay - 0.7, anchorZ(236.7, ay - 0.7)], 0.12, anchor, m.anchor);
    for (const sign of [-1, 1]) {
      const x = frameX(236) + sign * 0.5;
      const fluke = box('Anchor fluke', [0.45, 0.65, 0.16], [x, ay - 0.5, anchorZ(xFrame(x), ay - 0.5)], m.anchor, anchor);
      fluke.rotation.z = sign * -0.5;
    }
    const eye = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.045, 6, 14), m.anchor);
    eye.name = 'Anchor shackle'; eye.position.set(frameX(236), ay + 0.88, anchorZ(236, ay + 0.88)); anchor.add(eye);
    const hawseRoute = new THREE.CatmullRomCurve3([new THREE.Vector3(hawseX, 15.92, hawseZ),
      new THREE.Vector3(frameX(234), 15.1, side * 6),
      new THREE.Vector3(frameX(236), ay + 1.02, anchorZ(236, ay + 1.02))]);
    const hawsePipe = new THREE.Mesh(new THREE.TubeGeometry(hawseRoute, 16, 0.13, 10, false), m.steel);
    hawsePipe.name = 'Hawse pipe to recessed anchor - route estimated'; anchors.add(hawsePipe);
  }
  const stern = group('Upper stern mooring stations');
  for (const side of [-1, 1]) {
    windlass(47.5, side * 6.7, stern, 'Aft mooring winch - schematic');
    for (const f of [44.5, 51.5]) { bollards(f, side * 9.5, stern); fairlead(f, side * 10.3, stern); }
  }
  rod('Bow jackstaff', [frameX(242), 16, 0], [frameX(242), 18.4, 0], 0.045, mooring);
  for (const side of [-1, 1]) {
    const vent = group('Foredeck mushroom ventilator - photograph interpretation', mooring);
    vent.userData = { source: 'Alvin record 705735', geometryEstimated: true, ductRouteUnverified: true };
    cylinder('Mushroom ventilator trunk', 0.2, 1.15, [frameX(229), 16.575, side * 7.3], vent, m.white);
    cylinder('Mushroom ventilator cap', 0.36, 0.1, [frameX(229), 17.23, side * 7.3], vent, m.white);
    cylinder('Ventilator rain baffle', 0.28, 0.13, [frameX(229), 17.1, side * 7.3], vent, m.dark);
  }
  const hawser = group('Closed hawser hatch - diameter 350 printed', mooring);
  hawser.userData = { diameterPrinted: 0.35, purpose: 'hawser hatch, not an anchor-chain locker', positionScaled: true };
  cylinder('Closed hawser-hatch cover', 0.175, 0.06, [frameX(239), 16.04, 0], hawser, m.hatch);
  for (const side of [-1, 1]) {
    const fitting = group('Closed fairlead - 400 x 250 R180 callout', mooring);
    fitting.userData = { sourceCallout: 'CLOSED FAIRLEAD 400 x 250 R180', fittingThicknessEstimated: true, positionScaled: true };
    const shape = new THREE.Shape([new THREE.Vector2(-0.3, 0), new THREE.Vector2(0.3, 0),
      new THREE.Vector2(0.3, 0.43), new THREE.Vector2(-0.3, 0.43)]);
    shape.holes.push(new THREE.Path([new THREE.Vector2(-0.2, 0.09), new THREE.Vector2(0.2, 0.09),
      new THREE.Vector2(0.2, 0.34), new THREE.Vector2(-0.2, 0.34)]));
    const geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.1, bevelEnabled: false });
    geometry.translate(0, 0, -0.05);
    const casting = new THREE.Mesh(geometry, m.white); casting.name = 'Closed fairlead casting - open rope eye';
    casting.position.set(frameX(237.5), 17.02, side * (widthAt(237.5) - 0.3)); fitting.add(casting);
  }
  for (const side of [-1, 1]) {
    const buoy = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.09, 8, 20), paint('#c6a37b'));
    buoy.name = 'Bow lifebuoy beside recessed door - position estimated';
    buoy.position.set((side < 0 ? sideX : starboardSideX) + 0.1, 17.05, side < 0 ? -9.45 : 8.4);
    buoy.rotation.y = Math.PI / 2; mooring.add(buoy);
  }
  const guardrails = group('Upper deck edge rails and forecastle bulwarks');
  function flaredBowBulwark(side) {
    const stations = frames.filter(f => f >= 224).map(f => ({
      frame: f, x: frameX(f), z: side * Math.max(0, widthAt(f) - 0.08), distance: 0,
    }));
    for (let i = 0; i < stations.length; i++) {
      const p = stations[i], a = stations[Math.max(0, i - 1)], b = stations[Math.min(stations.length - 1, i + 1)];
      p.normal = i === stations.length - 1 ? new THREE.Vector2(1, 0)
        : new THREE.Vector2(-side * (b.z - a.z), side * (b.x - a.x)).normalize();
      if (i) p.distance = stations[i - 1].distance + Math.hypot(p.x - a.x, p.z - a.z);
    }
    const length = stations.at(-1).distance;
    const heightAt = frame => THREE.MathUtils.lerp(BOW_FORM.rootHeight, BOW_FORM.stemHeight, (frame - 224) / 20);
    function atDistance(s) {
      const endIndex = stations.findIndex((p, i) => i > 0 && p.distance >= s - 1e-8);
      const i = endIndex < 0 ? stations.length - 1 : endIndex, a = stations[i - 1], b = stations[i];
      return { a, b, t: THREE.MathUtils.clamp((s - a.distance) / (b.distance - a.distance), 0, 1) };
    }
    function distanceAt(frame) {
      const i = stations.findIndex((p, i) => i > 0 && p.frame >= frame), a = stations[i - 1], b = stations[i];
      return THREE.MathUtils.lerp(a.distance, b.distance, (frame - a.frame) / (b.frame - a.frame));
    }
    function pointOnPlate(s, v, depth = 0) {
      const { a, b, t } = atDistance(s), f = THREE.MathUtils.lerp(a.frame, b.frame, t);
      const normal = a.normal.clone().lerp(b.normal, t).normalize();
      const flare = BOW_FORM.rimFlare * THREE.MathUtils.clamp((f - 224) / 4, 0, 1);
      return new THREE.Vector3(THREE.MathUtils.lerp(a.x, b.x, t) + normal.x * (flare * v + depth),
        16 + heightAt(f) * v, THREE.MathUtils.lerp(a.z, b.z, t) + normal.y * (flare * v + depth));
    }
    const outline = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(length, 0),
      new THREE.Vector2(length, 1), new THREE.Vector2(0, 1)]);
    const openings = [
      ...[226.5, 227.25, 232.3, 233.05, 235, 235.75].map(frame => ({ frame, width: 0.44, height: 0.24, oval: false })),
      ...[225.2, 237, 242.5].map(frame => ({ frame, width: 0.42, height: 0.24, oval: true })),
    ];
    const apertures = [];
    for (const opening of openings) {
      const s = distanceAt(opening.frame), h = heightAt(opening.frame), v = (h - 0.34) / h;
      const hole = new THREE.Path();
      if (opening.oval) hole.absellipse(s, v, opening.width / 2, opening.height / h / 2, 0, Math.PI * 2, true);
      else {
        const w = opening.width / 2, d = opening.height / h / 2;
        hole.moveTo(s - w, v - d); hole.lineTo(s + w, v - d);
        hole.lineTo(s + w, v + d); hole.lineTo(s - w, v + d); hole.closePath();
      }
      outline.holes.push(hole);
      const center = pointOnPlate(s, v);
      apertures.push({ center: center.toArray(), normal: pointOnPlate(s, v, 1).sub(center).toArray(),
        frame: opening.frame, width: opening.width, height: opening.height, oval: opening.oval });
      opening.distance = s;
    }
    const source = new THREE.ExtrudeGeometry(outline, { depth: 0.09, bevelEnabled: false, curveSegments: 12 });
    source.translate(0, 0, -0.045);
    const raw = source.attributes.position, positions = [];
    for (let i = 0; i < raw.count; i += 3) {
      const triangle = [0, 1, 2].map(j => {
        const p = new THREE.Vector3().fromBufferAttribute(raw, i + j);
        if (Math.abs(p.x) < 1e-5) p.x = 0;
        if (Math.abs(p.x - length) < 1e-5) p.x = length;
        return p;
      });
      if (triangle.every(p => p.x === length)) continue;
      for (let j = 1; j < stations.length; j++) {
        const cell = clipPolygon(clipPolygon(triangle, stations[j - 1].distance, 1), stations[j].distance, -1);
        for (let k = 1; k + 1 < cell.length; k++) for (const p of side < 0
          ? [cell[0], cell[k + 1], cell[k]] : [cell[0], cell[k], cell[k + 1]]) {
          positions.push(...pointOnPlate(p.x, p.y, p.z));
        }
      }
    }
    source.dispose();
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)); geometry.computeVertexNormals();
    const wall = new THREE.Mesh(geometry, m.white);
    wall.name = 'Rounded bow bulwark following the inward return'; guardrails.add(wall);
    wall.castShadow = true; wall.receiveShadow = true;
    wall.userData = { photographSupportedBulwark: true, flaredBowBulwark: true, apertureCount: apertures.length,
      apertures, side, roundedBowPlan: true, frameRange: [224, 244], dimensionsEstimated: true,
      rootHeight: BOW_FORM.rootHeight, stemHeight: BOW_FORM.stemHeight, rimFlare: BOW_FORM.rimFlare,
      source: BOW_FORM.evidence, farSideOpeningPositionsEstimated: side < 0 };
    const fairlead = mooring.children.find(node => node.userData.sourceCallout === 'CLOSED FAIRLEAD 400 x 250 R180'
      && Math.sign(node.children[0].position.z) === side);
    if (fairlead) {
      const s = distanceAt(237.5), casting = fairlead.children[0], tangent = pointOnPlate(s + 0.02, 1).sub(pointOnPlate(s - 0.02, 1));
      casting.position.copy(pointOnPlate(s, 1));
      casting.rotation.y = -Math.atan2(tangent.z, tangent.x);
      fairlead.userData.seatedOnFlaredRim = true;
    }
    for (let i = 1; i < stations.length; i++) {
      rod('Rounded flared bow rim', pointOnPlate(stations[i - 1].distance, 1).toArray(),
        pointOnPlate(stations[i].distance, 1).toArray(), 0.035, guardrails, m.white);
    }
    for (let s = 0.65; s < length - 0.35; s += 1.05) {
      if (openings.some(opening => Math.abs(opening.distance - s) < opening.width / 2 + 0.15)) continue;
      const base = pointOnPlate(s, 0, -0.05), foot = pointOnPlate(s, 0, -0.34), top = pointOnPlate(s, 0.95, -0.05);
      const tangent = pointOnPlate(Math.min(length, s + 0.02), 0).sub(pointOnPlate(Math.max(0, s - 0.02), 0)).normalize().multiplyScalar(0.022);
      const points = [foot, base, top].map(p => p.clone().sub(tangent))
        .concat([foot, base, top].map(p => p.clone().add(tangent)));
      const vertices = [];
      const indices = [0, 2, 1, 3, 4, 5, 0, 1, 3, 1, 4, 3, 1, 2, 4, 2, 5, 4, 2, 0, 5, 0, 3, 5];
      for (let i = 0; i < indices.length; i += 3) {
        const triangle = indices.slice(i, i + 3);
        for (const index of side > 0 ? triangle.toReversed() : triangle) vertices.push(...points[index]);
      }
      const ribGeometry = new THREE.BufferGeometry();
      ribGeometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3)); ribGeometry.computeVertexNormals();
      const rib = new THREE.Mesh(ribGeometry, m.white);
      rib.name = 'Outward-raked bow bulwark stiffener'; rib.castShadow = true; guardrails.add(rib);
      rib.userData = { bowBulwarkStiffener: true, side, deckFoot: foot.toArray(), source: 'Visible triangular inner bulwark webs in Alvin bow photographs', dimensionsEstimated: true };
    }
    if (side < 0) {
      const gate = group('Closed forecastle bulwark gate - position interpreted', guardrails);
      gate.userData = { sourceCallout: 'GATE IN BULWARK', closed: true, exactSideAndPositionInterpreted: true };
      const s = distanceAt(229.5);
      for (const ds of [-0.45, 0.45]) rod('Closed gate vertical seam', pointOnPlate(s + ds, 0.02, 0.052).toArray(),
        pointOnPlate(s + ds, 0.98, 0.052).toArray(), 0.008, gate, m.dark);
      for (const v of [0.02, 0.98]) rod('Closed gate horizontal seam', pointOnPlate(s - 0.45, v, 0.052).toArray(),
        pointOnPlate(s + 0.45, v, 0.052).toArray(), 0.008, gate, m.dark);
      for (const v of [0.25, 0.75]) rod('Bulwark gate hinge', pointOnPlate(s - 0.45, v - 0.04, 0.075).toArray(),
        pointOnPlate(s - 0.45, v + 0.04, 0.075).toArray(), 0.025, gate, m.steel);
      rod('Closed bulwark gate latch', pointOnPlate(s + 0.2, 0.5, 0.075).toArray(),
        pointOnPlate(s + 0.4, 0.5, 0.075).toArray(), 0.018, gate, m.steel);
    }
  }
  const guardFrames = frames.filter(f => f <= 224 || [227, 232, 236, 240, 244].includes(f));
  for (const side of [-1, 1]) {
    for (let i = 1; i < guardFrames.length; i++) {
      const a = guardFrames[i - 1], b = guardFrames[i];
      if (a >= 131 && a < 224) continue;
      const az = a === B.grilleFrame ? side * B.sideHalfWidth : side * Math.max(0, widthAt(a) - 0.08);
      const bz = side * Math.max(0, widthAt(b) - 0.08);
      const ax = a === B.grilleFrame ? (side < 0 ? sideX : starboardSideX) : frameX(a);
      if (a >= 224) {
        if (a === B.grilleFrame) {
          const foreX = frameX(a);
          const wallReturn = group(`${side < 0 ? 'Port' : 'Starboard'} continuous sidewall bow return`, guardrails);
          const innerZ = Math.max(0, widthAt(a) - 0.08);
          wallReturn.userData = { bowSideReturn: true, side, shadowNotPlating: true,
            source: 'User circled bow plan and original Alvin photograph', dimensionsEstimated: true,
            doorPlaneX: ax, returnPlaneX: foreX, outerZ: side * B.sideHalfWidth, innerZ: side * innerZ,
            lowerBL: 16, upperBL: 17 };
          box('Low sidewall continued forward in its existing plane', [foreX - ax + 0.045, 1, 0.09],
            [(ax + foreX + 0.045) / 2, 16.5, side * B.sideHalfWidth], m.white, wallReturn);
          box('Immediate transverse inward wall return', [0.09, 1, B.sideHalfWidth - innerZ + 0.09],
            [foreX, 16.5, side * (B.sideHalfWidth + innerZ) / 2], m.white, wallReturn);
          wallReturn.traverse(node => { if (node.isMesh) { node.castShadow = true; node.receiveShadow = true; } });
          flaredBowBulwark(side);
          continue;
        }
      } else {
        for (const dy of [0.5, 1.05]) rod('Upper weather-deck guardrail', [frameX(a), upperDeckBL(a) + dy, az],
          [frameX(b), upperDeckBL(b) + dy, bz], 0.025, guardrails);
        const count = Math.ceil((frameX(b) - frameX(a)) / 2.5);
        for (let j = 0; j < count; j++) {
          const t = j / count, f = THREE.MathUtils.lerp(a, b, t), z = THREE.MathUtils.lerp(az, bz, t);
          rod('Guardrail stanchion', [frameX(f), upperDeckBL(f), z], [frameX(f), upperDeckBL(f) + 1.05, z], 0.025, guardrails);
        }
      }
    }
  }
  const front = group('Forward grille facade - isolated upper-deck context');
  for (const name of ['Forward grille-bank backing', 'Starboard exterior front personnel door', 'Seven-panel forward ventilation grille bank',
    'Forward maintenance catwalk and exterior stairs', 'Recessed bow door faces and projecting grille-casing returns']) {
    const original = main.root.getObjectByName(name);
    if (original) front.add(original.clone(true));
  }
  front.add(main.exteriorDoor.clone(true));
  const loading = new THREE.Group(); loading.name = 'Twin articulated stern loading ramps - empty';
  loading.userData = { lengthPrinted: 24.5, widthPrinted: 7.2, hingeSplitEstimated: true, articulationEstimated: true };
  const rampLeaves = [];
  for (const side of [-1, 1]) {
    const hinge = group('Stern ramp root hinge', loading); hinge.position.set(frameX(43), mainSurfaceBL(43), side * 4.5);
    const first = group('Inboard loading-ramp leaf', hinge), second = group('Outboard loading-ramp leaf', first);
    second.position.x = -12.25;
    for (const leaf of [first, second]) {
      box('Stern ramp deck plate', [12.25, 0.16, 7.2], [-6.125, -0.08, 0], m.deck, leaf);
      for (let x = -0.6; x > -12.25; x -= 0.8) box('Stern ramp transverse stiffener', [0.1, 0.18, 7.05], [x, -0.25, 0], m.steel, leaf);
      for (const z of [-3.6, 3.6]) box('Stern ramp edge girder', [12.25, 0.45, 0.12], [-6.125, -0.225, z], m.steel, leaf);
    }
    rampLeaves.push({ first, second });
  }
  function setSternRampsDeployed(value) {
    for (const { first, second } of rampLeaves) {
      first.rotation.z = value ? 0 : -Math.PI / 2;
      second.rotation.z = value ? 0 : Math.PI - 0.035;
    }
    loading.userData.deployed = value;
  }
  setSternRampsDeployed(false); root.visible = false;
  return { root, floor, ramp, covers, shelterRoof, serviceRooms, mooring, anchors, stern, front, loading, bowHatch, bowHinged,
    setSternRampsDeployed,
    setBowHatchesInspection(value) {
      for (const hatch of [bowHatch, bowHinged]) {
        hatch.getObjectByName('Removable hatch lid - inspection only').visible = !value;
        hatch.userData.closed = !value; hatch.userData.inspectionLidRemoved = value;
      }
    },
    setFullHeight(value) {
      m.wall.clippingPlanes = value ? [] : [clip]; m.wall.needsUpdate = true;
      m.shelter.clippingPlanes = value ? [] : [shelterClip]; m.shelter.needsUpdate = true;
    },
  };
}
