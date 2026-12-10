import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { SKIN_SECTIONS, UNDERWATER as U, ANCHOR_POCKET as A, BOW_FORM, frameX, xFrame, mainShellWidth, upperDeckBL } from './tank-top-data.js';

function interpolate(frame, column) {
  for (let i = 1; i < SKIN_SECTIONS.length; i++) {
    const a = SKIN_SECTIONS[i - 1], b = SKIN_SECTIONS[i];
    if (frame <= b[0]) return THREE.MathUtils.lerp(a[column], b[column], THREE.MathUtils.clamp((frame - a[0]) / (b[0] - a[0]), 0, 1));
  }
  return SKIN_SECTIONS.at(-1)[column];
}
const rakedFrame = (frame, y) => frame - Math.max(0, (frame - 203) / 41) * (16 - y) * 0.5;
const unrakedFrame = (frame, y) => frame <= 203 ? frame : 203 + (frame - 203) / (1 - (16 - y) * 0.5 / 41);
export function hullHalfWidth(frame, y) {
  const rawValue = unrakedFrame(frame, y);
  if (rawValue < 43 - 1e-6 || rawValue > 244 + 1e-6) return 0;
  const raw = THREE.MathUtils.clamp(rawValue, 43, 244);
  if (y > upperDeckBL(raw) + 1e-6) return 0;
  const forwardBlend = THREE.MathUtils.clamp((raw - 203) / 6, 0, 1);
  const keel = interpolate(raw, 3), lower = Math.max(keel + 0.1, raw < 104 ? 1.4 : THREE.MathUtils.lerp(1.5, 2.4, forwardBlend));
  if (y < keel - 1e-6) return 0;
  const waist = Math.max(lower + 0.1, THREE.MathUtils.lerp(5.5, 8.6, forwardBlend));
  const lw = interpolate(raw, 1), uw = interpolate(raw, 2);
  const bw = lw * THREE.MathUtils.lerp(0.92, 0.3, THREE.MathUtils.clamp((raw - 54) / 11, 0, 1));
  const mw = THREE.MathUtils.lerp(uw, mainShellWidth(raw), forwardBlend);
  const stations = [[keel, bw], [lower, lw], [waist, mw], [upperDeckBL(raw), uw]];
  for (let i = 1; i < stations.length; i++) {
    if (y <= stations[i][0]) {
      const [a, aw] = stations[i - 1], [b, bw2] = stations[i];
      const t = (y - a) / (b - a);
      const exponent = i === stations.length - 1
        ? 1 + (BOW_FORM.upperFlareExponent - 1) * THREE.MathUtils.clamp((raw - 224) / 8, 0, 1) : 1;
      return THREE.MathUtils.lerp(aw, bw2, t ** exponent);
    }
  }
  return uw;
}

export function boreWallShape(left, right, bottom, top) {
  const cx = frameX(U.thrusterFrame), cy = U.thrusterBL, r = U.thrusterRadius;
  const shape = new THREE.Shape();
  shape.moveTo(left, bottom);
  if (bottom > cy - r && bottom < cy + r && left < cx - r && right > cx + r) {
    const dx = Math.sqrt(r * r - (bottom - cy) ** 2);
    shape.lineTo(cx - dx, bottom);
    const start = Math.atan2(bottom - cy, -dx), end = Math.atan2(bottom - cy, dx);
    const sweep = (start - end + Math.PI * 2) % (Math.PI * 2);
    for (let i = 1; i <= 48; i++) {
      const angle = start - sweep * i / 48;
      shape.lineTo(cx + r * Math.cos(angle), cy + r * Math.sin(angle));
    }
  } else if (bottom <= cy - r && top >= cy + r && left < cx - r && right > cx + r) {
    const hole = new THREE.Path();
    hole.absarc(cx, cy, r, 0, Math.PI * 2, true); shape.holes.push(hole);
  }
  shape.lineTo(right, bottom); shape.lineTo(right, top); shape.lineTo(left, top); shape.closePath();
  return shape;
}

function clipPolygon(points, distance) {
  const result = [];
  for (let i = 0; i < points.length; i++) {
    const a = points[i], b = points[(i + 1) % points.length], da = distance(a), db = distance(b);
    if (da >= -1e-8) result.push(a);
    if ((da < 0 && db > 0) || (da > 0 && db < 0)) result.push(a.clone().lerp(b, da / (da - db)));
  }
  return result;
}

export function createLowerHullSkin() {
  const root = new THREE.Group();
  root.name = 'Outer skin - closed underside, raised stern and raked bow';
  root.userData = { source: 'Original side/front views and lower plans', approximate: true, completeVessel: false,
    photoFlaredUpperBow: true, bowFlareEvidence: BOW_FORM.evidence };
  const material = new THREE.MeshStandardMaterial({
    color: '#83938c', roughness: 0.75, metalness: 0.25, side: THREE.DoubleSide,
    transparent: true, opacity: 0.2, depthWrite: false, forceSinglePass: true,
  });
  const contour = [
    ...SKIN_SECTIONS.map(([f]) => new THREE.Vector2(frameX(f), upperDeckBL(f))),
    ...SKIN_SECTIONS.toReversed().map(([f, , , keel]) => new THREE.Vector2(frameX(f), keel)),
  ];
  const shape = new THREE.Shape(contour);
  const hole = new THREE.Path();
  for (let i = 0; i < 64; i++) {
    const angle = -i * Math.PI * 2 / 64;
    const worldFrame = xFrame(frameX(U.thrusterFrame) + U.thrusterRadius * Math.cos(angle));
    const y = U.thrusterBL + U.thrusterRadius * Math.sin(angle), x = frameX(unrakedFrame(worldFrame, y));
    if (i) hole.lineTo(x, y); else hole.moveTo(x, y);
  }
  hole.closePath();
  shape.holes.push(hole);
  const pocketOutline = [
    [frameX(A.frame) - A.length / 2, A.bl - A.height / 2],
    [frameX(A.frame) + A.length / 2, A.bl - A.height / 2],
    [frameX(A.frame) + A.length / 2, A.bl + A.height / 2],
    [frameX(A.frame) - A.length / 2, A.bl + A.height / 2],
  ];
  const pocketHole = new THREE.Path();
  for (let edge = 0; edge < 4; edge++) {
    const a = pocketOutline[edge], b = pocketOutline[(edge + 1) % 4];
    for (let i = 0; i < 12; i++) {
      const t = i / 12, x = THREE.MathUtils.lerp(a[0], b[0], t), y = THREE.MathUtils.lerp(a[1], b[1], t);
      const rawX = frameX(unrakedFrame(xFrame(x), y));
      if (!edge && !i) pocketHole.moveTo(rawX, y); else pocketHole.lineTo(rawX, y);
    }
  }
  pocketHole.closePath(); shape.holes.push(pocketHole);
  const source = new THREE.ShapeGeometry(shape, 32).toNonIndexed(), points = source.attributes.position;
  const bands = [...new Set([0, 0.8, 1.4, 1.5, 2.4, 3.15, 4.5, 5.5, 6.3, 8.6, 9.6, 12, 14, 15, 16, 18,
    ...SKIN_SECTIONS.flatMap(([, , , keel]) => [keel + 0.1, keel + 0.2])])].sort((a, b) => a - b);
  const bottomStations = new Map();
  for (const side of [-1, 1]) {
    const vertices = [];
    for (let i = 0; i < points.count; i += 3) {
      const triangle = [0, 1, 2].map(j => new THREE.Vector3().fromBufferAttribute(points, i + j));
      for (let s = 1; s < SKIN_SECTIONS.length; s++) {
        const a = SKIN_SECTIONS[s - 1][0], b = SKIN_SECTIONS[s][0];
        let strip = clipPolygon(triangle, p => p.x - frameX(a));
        strip = clipPolygon(strip, p => frameX(b) - p.x);
        if (strip.length < 3) continue;
        for (let h = 1; h < bands.length; h++) {
          let cell = clipPolygon(strip, p => p.y - bands[h - 1]);
          cell = clipPolygon(cell, p => bands[h] - p.y);
          for (let j = 1; j + 1 < cell.length; j++) {
            for (const p of [cell[0], cell[j], cell[j + 1]]) {
              const raw = xFrame(p.x), keel = interpolate(raw, 3);
              const onBottom = Math.abs(p.y - keel) < 1e-5, y = onBottom ? keel : p.y;
              const worldFrame = rakedFrame(raw, y), x = frameX(worldFrame), width = hullHalfWidth(worldFrame, y);
              vertices.push(x, y, side * width);
              if (onBottom) bottomStations.set(raw.toFixed(6), [x, y, width]);
            }
          }
        }
      }
    }
    const rawGeometry = new THREE.BufferGeometry();
    rawGeometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    const geometry = mergeVertices(rawGeometry, 1e-5); geometry.computeVertexNormals(); rawGeometry.dispose();
    const mesh = new THREE.Mesh(geometry, material);
    mesh.receiveShadow = true;
    mesh.name = `${side < 0 ? 'Port' : 'Starboard'} shell - actual open thruster aperture`; root.add(mesh);
  }
  source.dispose();
  function mesh(name, geometry) {
    const result = new THREE.Mesh(geometry, material); result.name = name; root.add(result); return result;
  }
  const bottom = [], indices = [];
  [...bottomStations.values()].sort((a, b) => a[0] - b[0]).forEach(([x, keel, w], i) => {
    bottom.push(x, keel, -w, x, keel, w);
    if (i) { const n = i * 2; indices.push(n - 2, n - 1, n, n - 1, n + 1, n); }
  });
  const bottomGeometry = new THREE.BufferGeometry();
  bottomGeometry.setAttribute('position', new THREE.Float32BufferAttribute(bottom, 3)); bottomGeometry.setIndex(indices); bottomGeometry.computeVertexNormals();
  mesh('Closed bottom plating and rising stern counter', bottomGeometry);
  const sternLevels = [5.7, 5.8, 5.9, 9.6, 18];
  const stern = new THREE.Shape(sternLevels.map(y => new THREE.Vector2(-hullHalfWidth(43, y), y)));
  for (const y of sternLevels.toReversed()) stern.lineTo(hullHalfWidth(43, y), y);
  const cap = new THREE.ShapeGeometry(stern), capPositions = cap.attributes.position;
  for (let i = 0; i < capPositions.count; i++) capPositions.setXYZ(i, frameX(43), capPositions.getY(i), capPositions.getX(i));
  cap.computeVertexNormals(); mesh('Closed raised transom', cap);
  const skegProfile = new THREE.Shape([
    new THREE.Vector2(frameX(54), 6.2), new THREE.Vector2(frameX(65), 5),
    new THREE.Vector2(frameX(74), 3), new THREE.Vector2(frameX(83), 1.4),
    new THREE.Vector2(frameX(83), 0.1), new THREE.Vector2(frameX(74), 0.7),
    new THREE.Vector2(frameX(65), 1.2), new THREE.Vector2(frameX(54), 1.2),
  ]);
  for (const side of [-1, 1]) {
    const skeg = mesh('Stern shaft fairing - tanks enclosed, propeller exposed',
      new THREE.ExtrudeGeometry(skegProfile, { depth: 1.8, bevelEnabled: false }));
    skeg.position.z = side * U.shaftZ - 0.9;
  }
  const bulb = mesh('Bulbous bow - side-view constrained envelope', new THREE.SphereGeometry(1, 28, 16));
  bulb.position.set(frameX(237.8), 2.3, 0); bulb.scale.set(3.2, 1.65, 1.55);
  const pockets = new THREE.Group(); pockets.name = 'Photograph-supported recessed anchor pockets'; root.add(pockets);
  const recessMaterial = new THREE.MeshStandardMaterial({ color: '#253734', roughness: 0.9, side: THREE.DoubleSide });
  for (const side of [-1, 1]) {
    const vertices = [];
    const outer = pocketOutline.map(([x, y]) => new THREE.Vector3(x, y, side * hullHalfWidth(xFrame(x), y)));
    const inner = outer.map(p => p.clone().add(new THREE.Vector3(0, 0, -side * A.depth)));
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      for (const p of [outer[i], outer[j], inner[i], outer[j], inner[j], inner[i]]) vertices.push(...p);
    }
    for (const p of [inner[0], inner[1], inner[2], inner[0], inner[2], inner[3]]) vertices.push(...p);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3)); geometry.computeVertexNormals();
    const recess = new THREE.Mesh(geometry, recessMaterial);
    recess.name = `${side < 0 ? 'Port' : 'Starboard'} anchor-pocket liner and recessed back`;
    recess.userData = { anchorPocket: true, source: 'Original Zenobia dry-dock photograph', dimensionsEstimated: true, depth: A.depth };
    pockets.add(recess);
  }
  function setOpacity(percent) {
    const value = THREE.MathUtils.clamp(Number(percent), 0, 100) / 100;
    root.visible = value > 0; material.opacity = value; material.transparent = value < 1;
    material.depthWrite = value === 1; material.needsUpdate = true; root.userData.opacity = value;
  }
  setOpacity(20);
  return { root, material, pockets, setOpacity };
}
