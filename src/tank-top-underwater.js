import * as THREE from 'three';
import { UNDERWATER as U, frameX, xFrame } from './tank-top-data.js';
import { hullHalfWidth } from './tank-top-skin.js';

export function createUnderwaterFittings() {
  const root = new THREE.Group(); root.name = 'Underwater fittings - twin screws, rudders and bow tunnel';
  const steel = new THREE.MeshStandardMaterial({ color: '#526260', roughness: 0.7, metalness: 0.4, side: THREE.DoubleSide });
  const bronze = new THREE.MeshStandardMaterial({ color: '#a69c72', roughness: 0.65, metalness: 0.65 });
  function add(name, geometry, material = steel, parent = root) {
    const mesh = new THREE.Mesh(geometry, material); mesh.name = name; parent.add(mesh); return mesh;
  }
  function shaft(name, a, b, radius, parent = root) {
    const delta = b.clone().sub(a), result = add(name, new THREE.CylinderGeometry(radius, radius, delta.length(), 16), steel, parent);
    result.position.copy(a).add(b).multiplyScalar(0.5);
    result.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize()); return result;
  }
  const propellers = [], rudders = [];
  for (const side of [-1, 1]) {
    const z = side * U.shaftZ;
    shaft('Exposed propeller shaft', new THREE.Vector3(frameX(52.6), U.shaftBL, z),
      new THREE.Vector3(frameX(54.1), U.shaftBL, z), 0.18);
    const prop = new THREE.Group(); prop.name = `${side < 0 ? 'Port' : 'Starboard'} four-blade propeller - schematic`;
    prop.position.set(frameX(U.propFrame), U.shaftBL, z);
    prop.userData = { frame: U.propFrame, diameterEstimated: U.propRadius * 2, bladeFormEstimated: true };
    root.add(prop); propellers.push(prop);
    const hub = add('Controllable-pitch hub envelope', new THREE.SphereGeometry(0.42, 16, 10), bronze, prop); hub.scale.x = 1.6;
    for (let i = 0; i < 4; i++) {
      const shape = new THREE.Shape([new THREE.Vector2(0.3, -0.15), new THREE.Vector2(1.35, -0.6),
        new THREE.Vector2(U.propRadius, -0.22), new THREE.Vector2(U.propRadius - 0.1, 0.22),
        new THREE.Vector2(1.1, 0.4), new THREE.Vector2(0.3, 0.15)]);
      const geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.1, bevelEnabled: false }), p = geometry.attributes.position;
      const angle = i * Math.PI / 2;
      for (let j = 0; j < p.count; j++) {
        const radial = p.getX(j), tangent = p.getY(j), depth = p.getZ(j);
        p.setXYZ(j, depth - 0.05 + side * tangent * 0.45,
          radial * Math.cos(angle) - tangent * Math.sin(angle), radial * Math.sin(angle) + tangent * Math.cos(angle));
      }
      geometry.computeVertexNormals(); add('Pitched propeller blade - illustrative', geometry, bronze, prop);
    }
    const rudder = add('Rudder blade - aft of propeller', new THREE.BoxGeometry(1.65, 3.6, 0.22));
    rudder.position.set(frameX(U.rudderFrame), 3, z);
    rudder.userData = { frame: U.rudderFrame, dimensionsEstimated: true }; rudders.push(rudder);
    shaft('Rudder stock to steering gear', new THREE.Vector3(frameX(U.rudderFrame), 4.8, z),
      new THREE.Vector3(frameX(U.rudderFrame), 6.65, z), 0.16);
  }
  const vertices = [], indices = [], count = 64;
  for (let i = 0; i <= count; i++) {
    const angle = i * Math.PI * 2 / count, x = frameX(U.thrusterFrame) + U.thrusterRadius * Math.cos(angle);
    const y = U.thrusterBL + U.thrusterRadius * Math.sin(angle), w = hullHalfWidth(xFrame(x), y);
    vertices.push(x, y, -w, x, y, w);
    if (i) { const n = i * 2; indices.push(n - 2, n - 1, n, n - 1, n + 1, n); }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3)); geometry.setIndex(indices); geometry.computeVertexNormals();
  const tunnel = add('Open transverse bow-thruster liner - no end caps', geometry);
  tunnel.userData = { frame: U.thrusterFrame, axisBL: U.thrusterBL, diameterEstimated: U.thrusterRadius * 2 };
  return { root, propellers, rudders, tunnel };
}
