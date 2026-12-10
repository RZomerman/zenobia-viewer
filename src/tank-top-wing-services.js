import * as THREE from 'three';
import { frameX, mainSurfaceBL, upperDeckBL } from './tank-top-data.js';

export function createWingServices() {
  const root = new THREE.Group(); root.name = 'Double-skin wing service casings - partial reconstruction';
  root.userData = { source: 'User-supplied wing-casing schematic and existing deck plans',
    geometryEstimated: true, continuousWalkThroughRouteUnverified: true };
  const steel = new THREE.MeshStandardMaterial({ color: '#607a79', roughness: 0.8, metalness: 0.3 });
  const lining = new THREE.MeshStandardMaterial({ color: '#afc0b5', transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide });
  const rail = new THREE.MeshStandardMaterial({ color: '#aebfac', roughness: 0.8 });
  function box(name, size, point, material = steel) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material); mesh.name = name;
    mesh.position.set(...point); root.add(mesh); return mesh;
  }
  function rod(name, a, b, radius, material = rail) {
    const start = new THREE.Vector3(...a), end = new THREE.Vector3(...b), delta = end.clone().sub(start);
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, delta.length(), 8), material);
    mesh.name = name; mesh.position.copy(start.add(end).multiplyScalar(0.5));
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize()); root.add(mesh); return mesh;
  }
  for (const side of [-1, 1]) {
    for (const [a, b] of [[74, 83], [83, 98], [116, 124], [124, 131]]) {
      const bottomA = mainSurfaceBL(a), bottomB = mainSurfaceBL(b), topA = upperDeckBL(a) - 0.2, topB = upperDeckBL(b) - 0.2;
      const shape = new THREE.Shape([new THREE.Vector2(frameX(a), bottomA), new THREE.Vector2(frameX(b), bottomB),
        new THREE.Vector2(frameX(b), topB), new THREE.Vector2(frameX(a), topA)]);
      const geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.055, bevelEnabled: false });
      geometry.translate(0, 0, side * 9.65 - 0.0275);
      const panel = new THREE.Mesh(geometry, lining); panel.name = 'Wing casing inner lining - distinct from outer hull';
      root.add(panel);
      for (const f of [a, (a + b) / 2, b]) {
        const bottom = mainSurfaceBL(f), top = upperDeckBL(f) - 0.2;
        rod('Wing-space inner stiffener', [frameX(f), bottom, side * 9.7], [frameX(f), top, side * 9.7], 0.035, steel);
        for (const y of [bottom + 0.1, top]) rod('Wing-space transverse framing',
          [frameX(f), y, side * 9.7], [frameX(f), y, side * 11.1], 0.04, steel);
      }
    }
    for (const f of [85, 124]) {
      const bottom = mainSurfaceBL(f), top = upperDeckBL(f) + 0.55;
      const duct = box('Wing ventilation / uptake trunk - function not individually identified',
        [0.65, top - bottom, 0.6], [frameX(f), (top + bottom) / 2, side * 10.75]);
      duct.userData = { wingDuct: true, preciseFunctionUnverified: true, footprintEstimated: true };
      for (let y = bottom + 0.8; y < top; y += 1.4) {
        box('Wing duct stiffening band', [0.71, 0.045, 0.66], [frameX(f), y, side * 10.75], rail);
      }
    }
    const f = 113, z = side * 10.55, bottom = mainSurfaceBL(f), top = upperDeckBL(f) + 0.05;
    const ladder = new THREE.Group(); ladder.name = 'Wing ladder below closed upper access hatch'; root.add(ladder);
    ladder.userData = { wingLadder: true, frame: f, upperHatchClosed: true, exactRouteUnverified: true };
    for (const dx of [-0.22, 0.22]) {
      const stile = rod('Wing access ladder stile', [frameX(f) + dx, bottom + 0.1, z],
        [frameX(f) + dx, top, z], 0.025); ladder.add(stile);
    }
    for (let y = bottom + 0.3; y < top - 0.1; y += 0.28) {
      const rung = rod('Wing access ladder rung', [frameX(f) - 0.22, y, z], [frameX(f) + 0.22, y, z], 0.02);
      ladder.add(rung);
    }
  }
  return { root, setFullHeight(value) {
    lining.opacity = value ? 1 : 0.22; lining.transparent = !value; lining.depthWrite = value; lining.needsUpdate = true;
  } };
}
