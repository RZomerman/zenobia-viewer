import { VESSEL } from './data.js';
import { HOUSE_SIDES as S } from './tank-top-data.js';

export function registerStudySidePlans(accommodation, at) {
  const legacy = frame => VESSEL.shelterFore + (frame - 223) * 0.8;
  for (const id of ['b', 'c']) {
    const level = accommodation.levels.find(item => item.data.id === id);
    const anchors = id === 'b'
      ? [[legacy(141), at(S.bDeckAftFrame)], [legacy(163), at(S.bCrewAftFrame)],
        [legacy(189), at(S.bWideAftFrame)], [legacy(210), legacy(210)]]
      : [[legacy(170), at(S.cServiceAftFrame)], [legacy(201), at(S.cForeFrame)]];
    function map(x) {
      let index = 1;
      while (index < anchors.length - 1 && x > anchors[index][0]) index++;
      const [a, u] = anchors[index - 1], [b, v] = anchors[index];
      return u + (x - a) * (v - u) / (b - a);
    }
    const bounds = value => {
      if (value) {
        value.aft = map(value.aft); value.fore = map(value.fore);
        value.port = beam(value.port); value.starboard = beam(value.starboard);
      }
    };
    const beam = z => {
      if (id === 'c') return z * S.innerSideHalfWidth / 5.6;
      const a = Math.abs(z);
      return Math.sign(z) * (a <= 5.4 ? a * S.innerSideHalfWidth / 5.4
        : a <= 6.4 ? S.innerSideHalfWidth + (a - 5.4) * (6.4 - S.innerSideHalfWidth)
          : 6.4 + (a - 6.4) * (S.outerHalfWidth - 6.4) / (10.4 - 6.4));
    };
    for (const parent of [level.rooms, level.walls, level.exterior, level.details]) parent.traverse(node => {
      if (node.isMesh) {
        const x = node.position.x;
        if (node.geometry.type === 'BoxGeometry' && Math.abs(Math.sin(node.rotation.y)) < 1e-6) {
          const half = node.geometry.parameters.width * node.scale.x / 2;
          node.scale.x *= (map(x + half) - map(x - half)) / (2 * half);
        }
        node.position.x = map(x);
        if (id === 'b' || parent === level.rooms || parent === level.walls) {
          const z = node.position.z;
          if (node.geometry.type === 'BoxGeometry') {
            const alongZ = Math.abs(Math.sin(node.rotation.y)) > 0.99;
            const axis = alongZ ? 'x' : 'z', dimension = alongZ ? 'width' : 'depth';
            const half = node.geometry.parameters[dimension] * node.scale[axis] / 2;
            node.position.z = (beam(z + half) + beam(z - half)) / 2;
            node.scale[axis] *= (beam(z + half) - beam(z - half)) / (2 * half);
          } else node.position.z = beam(z);
        }
      }
      const data = node.userData;
      if (data.endpoints) data.endpoints = data.endpoints.map(([x, z]) =>
        [map(x), id === 'b' || parent === level.walls ? beam(z) : z]);
      bounds(data.boundsMetres);
      if (data.door) {
        data.door.x = map(data.door.x);
        data.door.z = beam(data.door.z);
      }
    });
    level.group.userData.footprintMetres = level.group.userData.footprintMetres.map(([x, z]) => [map(x), z]);
    level.data = Object.freeze({ ...level.data,
      aft: id === 'b' ? at(S.bDeckAftFrame) : at(S.cStarboardAftFrame),
      fore: id === 'b' ? level.data.fore : at(S.cForeFrame) });
    level.group.userData.sidePlanRegistration = S.evidence;
  }
}
