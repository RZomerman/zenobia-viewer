import * as THREE from 'three';

export function insideHullUnion(point, skin) {
  const body = skin.root.children.filter(mesh => !/fairing|Bulbous/.test(mesh.name));
  const components = [body, ...skin.root.children.filter(mesh => /fairing|Bulbous/.test(mesh.name)).map(mesh => [mesh])];
  return components.some(meshes => {
    const bounds = new THREE.Box3();
    meshes.forEach(mesh => bounds.union(new THREE.Box3().setFromObject(mesh)));
    const sample = point.clone().lerp(bounds.getCenter(new THREE.Vector3()), 1e-6);
    const hits = new THREE.Raycaster(new THREE.Vector3(sample.x, sample.y, -100), new THREE.Vector3(0, 0, 1))
      .intersectObjects(meshes, true);
    const crossings = [...new Set(hits.map(hit => Number(hit.point.z.toFixed(5))))].sort((a, b) => a - b);
    for (let i = 1; i < crossings.length; i += 2) {
      if (sample.z >= crossings[i - 1] - 0.02 && sample.z <= crossings[i] + 0.02) return true;
    }
    return false;
  });
}
