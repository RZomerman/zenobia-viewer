import * as THREE from 'three';
import { HOUSE_SIDES as S, SIDE_ACCESS as T } from './tank-top-data.js';

export function detailSideAccess(accommodation, { frameToLocal: at, longitudinalScale: scale, group, box, rod, rail, slab, m }) {
  const b = accommodation.levels.find(level => level.data.id === 'b');
  const c = accommodation.levels.find(level => level.data.id === 'c');
  const nav = accommodation.levels.find(level => level.data.id === 'nav');
  const stairs = [], galleries = [];
  for (const node of [...c.details.children]) if (node.userData.kind === 'stair') node.removeFromParent();

  const inner = T.innerZ - T.clearance / 2, outer = T.innerZ + T.clearance / 2;
  for (const wall of [...b.walls.children]) {
    const endpoints = wall.userData.endpoints;
    if (!endpoints || !endpoints.every(([x]) => Math.abs(x - at(S.bWideAftFrame)) < 0.05)) continue;
    const lo = Math.min(...endpoints.map(([, z]) => z)), hi = Math.max(...endpoints.map(([, z]) => z));
    const intervals = [[lo, hi]];
    for (const [cutLo, cutHi] of [[-outer, -inner], [inner, outer]]) {
      for (let i = intervals.length - 1; i >= 0; i--) {
        const [a, z] = intervals[i];
        if (z <= cutLo || a >= cutHi) continue;
        intervals.splice(i, 1, ...[[a, Math.min(z, cutLo)], [Math.max(a, cutHi), z]].filter(([u, v]) => v - u > 0.01));
      }
    }
    if (intervals.length === 1 && intervals[0][0] === lo && intervals[0][1] === hi) continue;
    for (const [lo, hi] of intervals) {
      const section = wall.clone(); section.userData = { ...wall.userData,
        endpoints: [[at(S.bWideAftFrame), lo], [at(S.bWideAftFrame), hi]] };
      section.position.z = (lo + hi) / 2; section.scale.x = hi - lo; b.walls.add(section);
    }
    wall.removeFromParent();
  }

  function flight(lower, upper, side, fromFrame, toFrame, z, route) {
    const result = group(lower.exterior, `${side < 0 ? 'Port' : 'Starboard'} ${route} exterior stair`);
    const x0 = at(fromFrame), x1 = at(toFrame), rise = upper.data.y - lower.data.y;
    const count = Math.ceil(rise / 0.18), half = T.width / 2;
    z *= side;
    result.userData = { sideAccessStair: true, route, side: side < 0 ? 'port' : 'starboard',
      fromLevel: lower.data.id, toLevel: upper.data.id, from: [x0, 0, z], to: [x1, rise, z],
      clearWidthEstimated: T.width, source: T.evidence, dimensionsEstimated: true };
    for (let i = 0; i < count; i++) {
      box(result, 'Open-riser inner-side stair tread', [(x1 - x0) / count + 0.012 / scale, 0.055, T.width],
        [THREE.MathUtils.lerp(x0, x1, (i + 0.5) / count), rise * (i + 1) / count - 0.0275, z], m.steel);
    }
    for (const offset of [-half, half]) {
      rod(result, 'Inner-side stair stringer', [x0, -0.035, z + offset], [x1, rise - 0.035, z + offset], 0.035, m.steel);
      for (const dy of [0.55, 1.05]) rod(result, 'Continuous inner-side stair handrail',
        [x0, dy, z + offset], [x1, rise + dy, z + offset], 0.025);
      for (let i = 0; i <= count; i += 3) {
        const t = i / count, x = THREE.MathUtils.lerp(x0, x1, t), y = rise * t;
        rod(result, 'Inner-side stair stanchion', [x, y, z + offset], [x, y + 1.05, z + offset], 0.022);
      }
      rod(result, 'Inner-side stair upper landing post', [x1, rise, z + offset], [x1, rise + 1.05, z + offset], 0.022);
      rod(result, 'Inner-side stair landing handrail return', [x1, rise + 1.05, z + offset],
        [x1 + 0.3 / scale, rise + 1.05, z + offset], 0.025);
    }
    stairs.push(result);
  }
  for (const side of [-1, 1]) {
    flight(b, c, side, T.lowerFootFrame, T.lowerHeadFrame, T.innerZ, 'green-lower');
    flight(c, nav, side, T.upperFootFrame, T.upperHeadFrame, T.innerZ, 'green-upper');
    flight(c, nav, side, T.wheelhouseFootFrame, T.wheelhouseHeadFrame, T.wheelhouseZ, 'blue-wheelhouse');
    const gallery = group(nav.exterior, `${side < 0 ? 'Port' : 'Starboard'} inner-casing navigation landing and gallery`);
    gallery.userData = { sideAccessGallery: true, side: side < 0 ? 'port' : 'starboard',
      source: T.evidence, dimensionsEstimated: true };
    const x0 = at(T.upperHeadFrame), x1 = at(T.wingAftFrame);
    slab(gallery, 'Supported inner-side navigation gallery',
      [[x0, side * inner], [x1, side * inner], [x1, side * outer], [x0, side * outer]], 0);
    for (const z of [inner, outer]) rail(gallery, [x0, 0, side * z], [x1, 0, side * z]);
    for (const frame of [194.2, 196.8]) {
      rod(gallery, 'Estimated gallery bracket to C-deck inner casing',
        [at(frame), -0.8, side * S.innerSideHalfWidth], [at(frame), -0.16, side * (outer - 0.06)], 0.04, m.steel);
    }
    galleries.push(gallery);
  }
  return { stairs, galleries };
}
