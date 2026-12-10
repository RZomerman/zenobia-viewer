import './tank-top.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { createTankTop } from './tank-top-model.js';
import { STUDY_LENGTH, STUDY_CENTER_X, FEATURES, REFERENCES, BOW_FRONT as B, frameX, xFrame, halfWidth, outerHalfWidth } from './tank-top-data.js';

const $ = id => document.getElementById(id);
const scene = new THREE.Scene();
scene.background = new THREE.Color('#10282b');
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
renderer.localClippingEnabled = true;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.setClearColor('#10282b');
renderer.domElement.setAttribute('aria-label', 'New Zenobia tank-top reconstruction, no cargo');
$('scene').append(renderer.domElement);
scene.add(new THREE.HemisphereLight('#e5f1df', '#344e4a', 2.5));
const light = new THREE.DirectionalLight('#fff0d5', 3.2);
light.position.set(frameX(B.grilleFrame) - 25, 50, 30);
light.target.position.set(frameX(B.grilleFrame), 14, 0);
light.castShadow = true;
light.shadow.mapSize.set(2048, 2048);
Object.assign(light.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 120 });
light.shadow.bias = -0.00015; light.shadow.normalBias = 0.025;
scene.add(light, light.target);
const fill = new THREE.DirectionalLight('#8fbec3', 1.6);
fill.position.set(-25, 30, -40); scene.add(fill);
const undersideLight = new THREE.DirectionalLight('#b7c9c4', 1.8);
undersideLight.position.set(20, -35, 18); scene.add(undersideLight);
const model = createTankTop();
scene.add(model.root);

const grid = new THREE.GridHelper(220, 110, '#31504b', '#203e3d');
grid.position.set(STUDY_CENTER_X, -0.15, 0);
grid.material.transparent = true; grid.material.opacity = 0.5;
scene.add(grid);

const perspective = new THREE.PerspectiveCamera(36, 1, 0.1, 2000);
const ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 2000);
let camera = perspective, controls, activeView = '3d', selected = FEATURES[0], doorwayFocus = false;
let deckMode = 'lower', interiorOpacity = 20;
let viewTarget = new THREE.Vector3(STUDY_CENTER_X, 2.7, 0), viewSpan = STUDY_LENGTH * 1.17;
function attachControls() {
  controls?.dispose();
  controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.dampingFactor = 0.09;
  controls.target.copy(viewTarget); controls.maxDistance = 1200; controls.minDistance = 3;
  controls.enableRotate = activeView === '3d'; controls.update();
}
function resize() {
  const { width, height } = $('scene').getBoundingClientRect();
  const aspect = width / Math.max(height, 1);
  renderer.setSize(width, height);
  perspective.aspect = aspect; perspective.updateProjectionMatrix();
  const vertical = activeView === 'front' ? viewSpan : Math.max(viewSpan / aspect, ['top', 'bottom'].includes(activeView) ? 26 : 30);
  ortho.left = -vertical * aspect / 2; ortho.right = vertical * aspect / 2;
  ortho.top = vertical / 2; ortho.bottom = -vertical / 2; ortho.updateProjectionMatrix();
}
function setView(view = activeView, focus = false) {
  activeView = view;
  doorwayFocus = focus && selected.id === 'door';
  viewTarget = focus
    ? new THREE.Vector3(frameX(selected.frame), selected.bl + 0.7, selected.z)
    : new THREE.Vector3(STUDY_CENTER_X, deckMode === 'accommodation' ? 29 : deckMode === 'upper' ? 18 : deckMode === 'all' ? 18 : 11, 0);
  viewSpan = focus ? ({
    lift: 29, door: 6, 'forward-route': 14, 'forward-rooms': 34, sewage: 13, 'bow-equipment': 16,
    'engine-room': 58, 'main-engines': 27, 'engine-control': 24, 'engine-lower': 28, steering: 22,
    'engine-forward': 27, 'fo-upper': 21, 'diesel-service': 9, 'engine-lift': 9,
    'main-deck': 175, 'main-bow': 30, 'bow-store': 24, coffin: 26, 'main-lift-hatches': 35,
    underbody: 175, propellers: 25, thruster: 18, 'cargo-engine-wall': 29,
    'upper-deck': 175, 'upper-services': 39, 'bow-mooring': 28, 'bow-anchors': 25,
    'stern-mooring': 27, 'stern-ramps': 40, 'bow-chain-trunks': 23,
    'spare-blade-room': 22, 'pilot-doors': 16,
    'wing-service-spaces': 60, 'bow-ventilation': 33, 'bow-access-hatches': 26, 'bow-searchlight': 12,
    'complete-bow': 76, 'forward-house': 48, 'bridge-house': 40, 'bridge-sidewing': 12,
    'superstructure-side': 66, 'side-access': 31, 'bow-catwalk': 20, 'coffin-exit': 9,
    'accommodation-a': 85, 'accommodation-b': 65, 'accommodation-c': 51,
    'accommodation-nav': 33, 'accommodation-d': 39, 'accommodation-room': 14,
  }[selected.id] ?? 17)
    : (view === 'front' ? 28 : STUDY_LENGTH * 1.17);
  const aspect = $('scene').clientWidth / Math.max($('scene').clientHeight, 1);
  camera = view === '3d' ? perspective : ortho;
  camera.up.set(0, 1, 0);
  if (view === '3d') {
    const verticalFov = THREE.MathUtils.degToRad(perspective.fov);
    const distance = Math.max(viewSpan / (2 * Math.tan(verticalFov / 2) * aspect), viewSpan * 0.72);
    const direction = focus && selected.id === 'door' ? new THREE.Vector3(-0.45, 0.18, -1)
      : focus && selected.id === 'propellers' ? new THREE.Vector3(-0.7, -0.5, 1)
      : focus && selected.id === 'thruster' ? new THREE.Vector3(-0.12, -0.04, 1)
      : focus && selected.id === 'coffin' ? new THREE.Vector3(-0.7, 0.7, -1)
      : focus && ['spare-blade-room', 'pilot-doors'].includes(selected.id) ? new THREE.Vector3(0.65, 0.75, -1)
      : focus && selected.id === 'bow-ventilation' ? new THREE.Vector3(1, 0.32, 0.6)
      : focus && ['complete-bow', 'bow-catwalk'].includes(selected.id) ? new THREE.Vector3(1.15, 0.36, 1)
      : focus && selected.id === 'coffin-exit' ? new THREE.Vector3(0.55, 0.25, 1)
      : focus && selected.id === 'forward-house' ? new THREE.Vector3(1.15, 0.36, -1)
      : focus && ['bridge-house', 'bridge-sidewing'].includes(selected.id) ? new THREE.Vector3(1.1, 0.42, 1)
      : focus && selected.id === 'superstructure-side' ? new THREE.Vector3(-0.65, 0.42, 1.25)
      : focus && selected.id === 'side-access' ? new THREE.Vector3(-0.65, 0.65, 1.25)
      : focus && selected.id === 'bow-anchors' ? new THREE.Vector3(0.7, 0.1, 1)
      : focus && (selected.engineLevel || ['main', 'upper', 'accommodation'].includes(selected.deck)) ? new THREE.Vector3(-0.3, 2.2, 1)
      : new THREE.Vector3(-0.32, 0.88, 1.05);
    camera.position.copy(viewTarget).add(direction.normalize().multiplyScalar(distance * 1.25));
  } else {
    const direction = view === 'bottom' ? new THREE.Vector3(0, -1, 0)
      : view === 'top' ? new THREE.Vector3(0, 1, 0) : view === 'side' ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0);
    if (view === 'top') camera.up.set(0, 0, -1);
    if (view === 'bottom') camera.up.set(0, 0, 1);
    camera.position.copy(viewTarget).addScaledVector(direction, 150);
    camera.zoom = 1;
  }
  camera.lookAt(viewTarget);
  grid.visible = view !== 'bottom' && !(view === '3d' && focus && selected.deck === 'hull');
  attachControls(); resize();
  document.querySelectorAll('[data-view]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.view === view)));
}
new ResizeObserver(resize).observe($('scene'));
document.querySelectorAll('[data-view]').forEach(button => button.addEventListener('click', () => setView(button.dataset.view, ['bridge-house', 'bridge-sidewing', 'superstructure-side', 'side-access'].includes(selected.id))));
$('fit').addEventListener('click', () => setView());
$('focus').addEventListener('click', () => {
  revealFeature();
  if (selected.engineLevel && (!model.engine.root.visible || !model.engine[selected.engineLevel].visible)) {
    model.engine.setLevel(selected.engineLevel);
    $('engine-level').value = selected.engineLevel;
  }
  setView(selected.id === 'underbody' ? 'bottom' : '3d', true);
});
$('complete-bow').addEventListener('click', () => { selectFeature('complete-bow'); setView('3d', true); });

const annotationNodes = FEATURES.filter(item => !['floor', 'hatches'].includes(item.id)).map(feature => {
  const node = document.createElement('button');
  node.className = 'annotation'; node.textContent = feature.title.replace(' cargo', '').replace(' hydraulic', '');
  node.dataset.feature = feature.id; node.tabIndex = -1;
  node.addEventListener('click', () => selectFeature(feature.id));
  $('annotations').append(node);
  return { node, point: new THREE.Vector3(frameX(feature.frame), feature.labelBL ?? feature.bl + 0.6, feature.z), feature };
});
const frameGroup = new THREE.Group();
frameGroup.name = 'Frame references - not metre dimensions'; scene.add(frameGroup);
const frameLabels = [];
for (const frame of [43, 50, 54, 62, 68, 74, 80, 86, 92, 98, 104, 113, 122, 131, 140, 149, 158, 167, 170, 176, 185, 194, 203, 209, 218, 227, 236, 244]) {
  const z = (frame < 104 || frame > 203 ? outerHalfWidth(frame) : halfWidth(frame)) + 3.6;
  const line = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(frameX(frame), 1.3, z - 0.35), new THREE.Vector3(frameX(frame), 1.3, z + 0.35)]),
    new THREE.LineBasicMaterial({ color: '#97a384', transparent: true, opacity: 0.6 }),
  );
  frameGroup.add(line);
  const node = document.createElement('span'); node.className = 'frame-label'; node.textContent = `F${frame}`;
  $('annotations').append(node);
  frameLabels.push({ node, point: new THREE.Vector3(frameX(frame), 1.3, z + 1) });
}
for (const feature of FEATURES) $('feature').add(new Option(feature.title, feature.id));
function selectFeature(id) {
  selected = FEATURES.find(feature => feature.id === id);
  showSelected();
}
function showSelected() {
  $('feature').value = selected.id === 'accommodation-room' ? `accommodation-${selected.accommodationLevel}` : selected.id;
  $('feature-title').textContent = selected.title;
  $('feature-description').textContent = selected.detail;
  $('feature-confidence').textContent = selected.confidence;
  annotationNodes.forEach(({ node, feature }) => node.classList.toggle('selected', feature.id === selected.id));
  revealFeature();
}
function setSkinOpacity(value) {
  model.skin.setOpacity(value);
  $('skin-opacity').value = value;
  $('skin-opacity-value').textContent = `${value}%`;
}
function setDeckMode(mode) {
  if (mode === 'hull' && deckMode !== 'hull') {
    interiorOpacity = Number($('skin-opacity').value); setSkinOpacity(100);
  } else if (deckMode === 'hull' && mode !== 'hull') setSkinOpacity(interiorOpacity);
  deckMode = mode; model.setDeckMode(mode); $('deck-mode').value = mode;
  if (mode === 'all') {
    model.accommodation.setLevel('all'); $('accommodation-level').value = 'all';
    $('bow-level').value = 'all'; syncAccommodationRooms();
  }
}
function revealFeature() {
  if (selected.deck === 'assembly') {
    setDeckMode('all'); model.setFullHeight(true); $('full-height').checked = true;
    model.underwater.root.visible = true; $('underwater').checked = true;
    setSkinOpacity(100);
  } else if (selected.deck === 'hull') {
    setDeckMode('hull'); model.underwater.root.visible = true; $('underwater').checked = true;
  } else if (selected.deck === 'accommodation') {
    setDeckMode('accommodation');
    model.accommodation.setLevel(selected.accommodationLevel);
    $('accommodation-level').value = selected.accommodationLevel; syncAccommodationRooms();
    if (['forward-house', 'bridge-house', 'bridge-sidewing', 'superstructure-side', 'side-access'].includes(selected.id)) { model.setFullHeight(true); $('full-height').checked = true; }
  } else if (selected.deck === 'upper') {
    if (deckMode !== 'all') setDeckMode('upper');
  } else if (selected.deck === 'main') {
    if (!['both', 'all'].includes(deckMode)) setDeckMode('main');
    if (['main-bow', 'bow-store', 'bow-chain-trunks', 'bow-searchlight', 'coffin'].includes(selected.id)) {
      const level = selected.id === 'coffin' ? 'all' : ['bow-store', 'bow-chain-trunks', 'bow-searchlight'].includes(selected.id) ? 'store' : 'main';
      model.setBowLevel(level); $('bow-level').value = level;
    }
    if (selected.id === 'wing-service-spaces') {
      model.mainDeck.wingServices.root.visible = true; $('wing-services').checked = true;
    }
  } else if (!['both', 'all'].includes(deckMode)) setDeckMode('lower');
}
function syncAccommodationRooms() {
  const select = $('accommodation-room'), value = select.value;
  select.replaceChildren(new Option('Choose a room or cabin…', ''));
  for (const level of model.accommodation.levels) {
    if ($('accommodation-level').value !== 'all' && $('accommodation-level').value !== level.data.id) continue;
    const options = document.createElement('optgroup'); options.label = level.data.name;
    level.rooms.children.forEach((room, i) => options.append(new Option(room.name, `${level.data.id}:${i}`)));
    select.append(options);
  }
  if ([...select.options].some(option => option.value === value)) select.value = value;
}
$('accommodation-level').addEventListener('change', event => {
  setDeckMode('accommodation'); model.accommodation.setLevel(event.target.value); syncAccommodationRooms();
});
$('accommodation-room').addEventListener('change', event => {
  if (!event.target.value) return;
  const [id, index] = event.target.value.split(':'), level = model.accommodation.levels.find(item => item.data.id === id);
  const room = level.rooms.children[Number(index)], bounds = room.userData.boundsMetres;
  model.root.updateMatrixWorld(true);
  const point = new THREE.Vector3((bounds.aft + bounds.fore) / 2, 0, (bounds.port + bounds.starboard) / 2).applyMatrix4(level.group.matrixWorld);
  selected = { id: 'accommodation-room', title: room.name, deck: 'accommodation', accommodationLevel: id,
    frame: xFrame(point.x), z: point.z, bl: point.y + 0.4,
    detail: `${level.data.name}. ${room.userData.evidence.identification}. The doorway is a real partition gap; room bounds and furnishings are schematic. Interdeck stair symbols are not verified continuous connections.`,
    confidence: `${level.group.userData.elevationBasis}. Exact room offsets, door locations and fit-out remain approximate.` };
  showSelected(); setView('3d', true);
});
syncAccommodationRooms();
$('feature').addEventListener('change', event => selectFeature(event.target.value));
selectFeature('main-deck');
$('deck-mode').addEventListener('change', event => setDeckMode(event.target.value));
$('underwater').addEventListener('change', event => { model.underwater.root.visible = event.target.checked; });
$('bow-level').addEventListener('change', event => model.setBowLevel(event.target.value));
$('stern-ramps').addEventListener('change', event => model.upperDeck.setSternRampsDeployed(event.target.checked));
$('lift-covers').addEventListener('change', event => model.mainDeck.setLiftOpen(event.target.checked));
$('coffin-doors').addEventListener('change', event => model.mainDeck.setCoffinDoorsOpen(event.target.checked));
$('bridge-doors').addEventListener('change', event => model.accommodation.forwardHouse.bridge.setDoorsOpen(event.target.checked));
$('spare-hatch').addEventListener('change', event => model.mainDeck.setSpareHatchOpen(event.target.checked));
$('bow-hatches').addEventListener('change', event => {
  model.upperDeck.setBowHatchesInspection(event.target.checked); model.mainDeck.setStoreHatchInspection(event.target.checked);
});
$('wing-services').addEventListener('change', event => { model.mainDeck.wingServices.root.visible = event.target.checked; });
function syncLabels() {
  const visible = $('labels').checked;
  $('annotations').hidden = !visible;
  $('toggle-labels').setAttribute('aria-pressed', String(visible));
}
$('labels').addEventListener('change', syncLabels);
$('toggle-labels').addEventListener('click', () => {
  $('labels').checked = !$('labels').checked;
  syncLabels();
});
syncLabels();
$('engine-level').addEventListener('change', event => model.engine.setLevel(event.target.value));
$('engine-doors').addEventListener('change', event => model.engine.setDoorsOpen(event.target.checked));
$('full-height').addEventListener('change', event => model.setFullHeight(event.target.checked));
$('ceiling').addEventListener('change', event => {
  model.roof.visible = event.target.checked;
  model.forwardRoof.visible = event.target.checked;
  model.stairRoof.visible = event.target.checked;
  model.engine.covers.visible = event.target.checked;
  model.mainDeck.covers.visible = event.target.checked;
  model.upperDeck.covers.visible = event.target.checked;
});
$('context').addEventListener('change', event => { model.context.visible = event.target.checked; });
$('frames').addEventListener('change', event => { frameGroup.visible = event.target.checked; });
$('partition').addEventListener('change', event => model.setPartitionOpen(event.target.checked));
$('door').addEventListener('change', event => model.setDoorOpen(event.target.checked));
$('skin-opacity').addEventListener('input', event => {
  const value = Number(event.target.value);
  setSkinOpacity(value);
});
const textureReady = new THREE.TextureLoader().loadAsync('/references/new-plans/tank-top-overlay.jpg').then(texture => {
  texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
  model.overlay.material.map = texture; model.overlay.material.needsUpdate = true;
}).catch(() => { $('overlay').disabled = true; showStatus('Source overlay could not load; separated drawings remain available.'); });
$('overlay').addEventListener('input', event => {
  const value = Number(event.target.value);
  $('overlay-value').textContent = `${value}%`; model.overlay.material.opacity = value / 100;
});

for (const [id, title] of REFERENCES) $('drawing-select').add(new Option(title, id));
function showDrawing(id = 'tank-top') {
  const [, title, caption, url] = REFERENCES.find(item => item[0] === id);
  $('drawing-title').textContent = title; $('drawing-caption').textContent = caption;
  $('drawing-image').src = url ?? `/references/new-plans/${id}.jpg`;
  $('drawing-image').alt = id.startsWith('wreck-') ? `${title}: user-supplied Zenobia wreck photograph`
    : id.startsWith('zenobia-') ? `${title}: original Zenobia historical photograph` : `${title}: supplied Zenobia construction drawing`;
  $('open-drawing').href = $('drawing-image').src; $('drawing-select').value = id;
}
function openDrawings() { showDrawing(); $('drawings').showModal(); }
$('sources').addEventListener('click', openDrawings);
$('source-preview').addEventListener('click', openDrawings);
$('bow-reference').addEventListener('click', () => { showDrawing('zenobia-alvin-bow-detail'); $('drawings').showModal(); });
$('close-drawings').addEventListener('click', () => $('drawings').close());
$('drawing-select').addEventListener('change', event => showDrawing(event.target.value));
let statusTimer;
function showStatus(text) {
  $('status').textContent = text; $('status').style.display = 'block';
  clearTimeout(statusTimer); statusTimer = setTimeout(() => { $('status').style.display = 'none'; }, 6000);
}
$('export').addEventListener('click', async () => {
  try {
    const exported = model.root.clone(true);
    exported.traverse(node => { if (node.name === model.overlay.name || node.userData.schematicMarker) node.visible = false; });
    const glb = await new GLTFExporter().parseAsync(exported, { binary: true, onlyVisible: true });
    const url = URL.createObjectURL(new Blob([glb], { type: 'model/gltf-binary' }));
    const a = document.createElement('a'); a.href = url; a.download = 'zenobia-tank-top-plan-study.glb'; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showStatus('Exported full-height geometry. Inspection cutaway and source overlay are not exported.');
  } catch (error) { showStatus(`Export failed: ${error.message}`); }
});

const projected = new THREE.Vector3();
function positionAnnotation({ node, point }, visible) {
  projected.copy(point).project(camera);
  const valid = visible && Math.abs(projected.x) < 0.98 && Math.abs(projected.y) < 0.92 && projected.z > -1 && projected.z < 1;
  node.hidden = !valid;
  if (valid) {
    node.style.left = `${(projected.x + 1) * 50}%`;
    node.style.top = `${(1 - projected.y) * 50}%`;
  }
}
function animate() {
  requestAnimationFrame(animate); controls.update();
  renderer.render(scene, camera);
  const compact = $('scene').clientWidth < 500;
  annotationNodes.forEach(item => positionAnnotation(item, $('labels').checked
    && (item.feature.deck === 'assembly' ? deckMode === 'all'
      : item.feature.deck === 'accommodation' ? model.accommodation.root.visible
        && (item.feature.accommodationLevel === 'all' || model.accommodation.levels.find(level => level.data.id === item.feature.accommodationLevel)?.group.visible)
      : item.feature.deck === 'upper' ? model.upperDeck.root.visible
      : item.feature.deck === 'main' ? model.mainDeck.root.visible
      : item.feature.deck === 'hull' ? deckMode === 'hull' && (item.feature.id === 'underbody' ? model.skin.root.visible : model.underwater.root.visible)
      : model.lowerDeck.visible)
    && (!['bow-store', 'bow-chain-trunks'].includes(item.feature.id) || model.mainDeck.bowLevels.visible)
    && (!item.feature.engineLevel || (model.engine.root.visible && model.engine[item.feature.engineLevel].visible))
    && (!['fo-upper', 'diesel-service', 'engine-lift'].includes(item.feature.id)
      || selected.id === 'engine-forward' || selected.id === item.feature.id)
    && (model.engine.root.visible || !['engine-room', 'main-engines', 'engine-control', 'engine-lower', 'steering'].includes(item.feature.id))
    && (model.engine.platform.visible || !['engine-control', 'steering'].includes(item.feature.id))
    && (model.engine.lower.visible || item.feature.id !== 'engine-lower')
    && (!doorwayFocus || item.feature.id === 'door')
    && (!compact || ['lift', 'door', selected.id].includes(item.feature.id))));
  frameLabels.forEach((item, i) => positionAnnotation(item, $('frames').checked && !doorwayFocus
    && (!compact || i % 3 === 0)));
}
setView('3d', true);
await textureReady;
$('loading').remove();
animate();
