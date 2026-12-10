import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { CONNECTIONS, DECKS, DRAWINGS, EVIDENCE, FREIGHT_PLAN, SOURCES, TECHNICAL_STUDY, VESSEL, WRECK_INFO } from './data.js';
import { ACCOMMODATION_LEVELS } from './accommodation.js';
import { createVessel } from './model.js';
import './style.css';

const $ = selector => document.querySelector(selector);
const state = { selected: null, hidden: new Set(), separation: 0, wreck: false, view: 'perspective', dimensions: false, structure: 'all', focusObject: null };
const eye = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="2.5"/></svg>';
$('#deck-list').innerHTML = DECKS.map(deck => `<div class="deck-card" data-deck="${deck.id}" style="--deck-color:${deck.color}"><button class="deck-select" data-select="${deck.id}" aria-pressed="false"><span class="deck-swatch">▱</span><span><strong>${deck.name}</strong><small>${deck.planName} <span aria-hidden="true">·</span> ${deck.id === 'lower' ? 'INFERRED' : 'PLAN LEVEL'}</small></span></button><button class="eye-button" data-eye="${deck.id}" aria-label="Hide ${deck.name}" aria-pressed="true">${eye}</button></div>`).join('');

$('#evidence-ledger').innerHTML = EVIDENCE.map(item => `<article class="evidence-item"><div><h4>${item.feature}</h4><span class="confidence-badge">${item.confidence}</span></div><strong>${item.value}</strong><p>${item.note}</p><div class="evidence-links">${(item.sources || []).map(id => `<a href="${SOURCES[id].url}" target="_blank" rel="noopener noreferrer">${SOURCES[id].title} ↗</a>`).join('')}${item.drawing === undefined ? '' : `<button class="text-button" data-drawing="${item.drawing}">View supplied drawing ${item.drawing + 1} ↓</button>`}</div></article>`).join('');
$('#public-sources').innerHTML = Object.values(SOURCES).map(source => `<a href="${source.url}" target="_blank" rel="noopener noreferrer">${source.title} ↗</a>`).join('');
$('#wreck-source').href = SOURCES[WRECK_INFO.source].url;
$('#wreck-site-facts').innerHTML = WRECK_INFO.site.map(fact => `<article><span class="eyebrow">${fact.label}</span><strong>${fact.value}</strong><p>${fact.detail}</p></article>`).join('');
$('#wreck-particulars').innerHTML = WRECK_INFO.vessel.map(fact => `<div><dt>${fact.label}</dt><dd>${fact.value}</dd></div>`).join('');
$('#wreck-cargo').textContent = WRECK_INFO.cargo;
$('#wreck-timeline').innerHTML = WRECK_INFO.timeline.map(item => `<li><strong>${item.date}</strong><p>${item.text}</p></li>`).join('');
$('#wreck-marine-life').textContent = WRECK_INFO.marineLife;
$('#wreck-hazards').textContent = WRECK_INFO.hazards;
$('#wreck-conflicts').innerHTML = WRECK_INFO.conflicts.map(item => `<article class="evidence-item"><h4>${item.field}</h4><p><strong>Article:</strong> ${item.reported}</p><p><strong>Model treatment:</strong> ${item.treatment}</p></article>`).join('');
$('#technical-source').href = SOURCES[TECHNICAL_STUDY.source].url;
$('#technical-facts').innerHTML = TECHNICAL_STUDY.facts.map(item => `<article class="evidence-item"><h4>${item.label}</h4><strong>${item.value}</strong><p>${item.interpretation}</p></article>`).join('');
$('#photo-interpretation').innerHTML = TECHNICAL_STUDY.interpretation.map(text => `<li>${text}</li>`).join('');
$('#technical-caution').textContent = TECHNICAL_STUDY.caution;
$('#technical-figures').innerHTML = TECHNICAL_STUDY.figures.map(figure => `<figure><a href="${SOURCES[figure.source].url}" target="_blank" rel="noopener noreferrer"><img src="/references/${figure.file}" alt="${figure.caption}" loading="lazy" /></a><figcaption>${figure.caption} <a href="${SOURCES[figure.source].url}" target="_blank" rel="noopener noreferrer">Original image / attribution ↗</a></figcaption></figure>`).join('');
$('#structure-level').insertAdjacentHTML('beforeend', ACCOMMODATION_LEVELS.map(level => `<option value="${level.id}">${level.name}</option>`).join(''));
$('#plan-calibration').textContent = FREIGHT_PLAN.calibration;
function showPlan(id) {
  const view = FREIGHT_PLAN.views[id];
  $('#plan-highlight').setAttribute('points', view.outline.map(point => point.join(',')).join(' '));
  $('#plan-highlight').style.setProperty('--plan-color', DECKS.find(deck => deck.id === id).color);
  $('#plan-deck-name').textContent = view.label;
  $('#plan-detail').textContent = view.detail;
  $('#plan-load').textContent = view.loadNote ? `Printed on the drawing: ${view.loadNote}` : 'Profile region only — no separate lower-hold plan supplied.';
  document.querySelectorAll('[data-plan-deck]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.planDeck === id)));
}
document.querySelectorAll('[data-plan-deck]').forEach(button => { button.onclick = () => showPlan(button.dataset.planDeck); });
showPlan('upper');
$('#drawing-select').innerHTML = DRAWINGS.map((drawing, i) => `<option value="${i}">${drawing.title}</option>`).join('');
function showDrawing(index) {
  const drawing = DRAWINGS[index];
  $('#drawing-select').value = index;
  $('#drawing-image').src = `/references/${drawing.file}`;
  $('#drawing-image').alt = drawing.title;
  $('#drawing-link').href = `/references/${drawing.file}`;
  $('#drawing-caption').textContent = drawing.detail + (index === 5 ? ' The upper “VIEW AT PORT SIDE” is interpreted as an internal longitudinal view toward port: doorways, stairs and the enclosed machinery passage are internal fittings, not an exterior window pattern. Their transverse positions remain inferred.' : '');
}
showDrawing(0);
$('#drawing-select').onchange = event => showDrawing(Number(event.target.value));
$('#evidence-ledger').onclick = event => {
  const button = event.target.closest('[data-drawing]');
  if (button) {
    showDrawing(Number(button.dataset.drawing));
    $('#drawing-gallery').scrollIntoView({ block: 'start' });
    $('#drawing-select').focus({ preventScroll: true });
  }
};

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
} catch {
  $('#loading').replaceChildren(Object.assign(document.createElement('span'), { textContent: 'WebGL is unavailable. Enable hardware acceleration or use a WebGL-capable browser.' }));
  throw new Error('WebGL is required for the 3D viewer.');
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setClearColor(0x000000, 0);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
$('#scene').append(renderer.domElement);
renderer.domElement.setAttribute('aria-label', '3D reconstruction of MS Zenobia. Drag to orbit, scroll to zoom, right-drag to pan.');

const scene = new THREE.Scene();
const perspectiveCamera = new THREE.PerspectiveCamera(36, 1, 0.5, 2400);
const planCamera = new THREE.OrthographicCamera(-100, 100, 70, -70, 0.5, 2400);
let camera = perspectiveCamera;
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.075;
controls.minDistance = 12;
controls.maxDistance = 650;
controls.minZoom = 0.25;
controls.maxZoom = 20;
controls.maxPolarAngle = Math.PI * 0.94;
scene.add(new THREE.HemisphereLight('#edf2f7', '#68717b', 2.4));
const key = new THREE.DirectionalLight('#fff8ed', 2.8);
key.position.set(30, 100, 50);
scene.add(key);
const rim = new THREE.DirectionalLight('#dce8f4', 1.6);
rim.position.set(-80, 40, -60);
scene.add(rim);

const grid = new THREE.GridHelper(600, 60, '#4b6552', '#3a5143');
grid.position.y = -10;
grid.material.transparent = true;
grid.material.opacity = 0.21;
scene.add(grid);
const vessel = createVessel();
scene.add(vessel.root);
const roomLabels = vessel.accommodationDecks.flatMap(level => level.labels.map(label => {
  const element = document.createElement('div');
  element.className = 'room-label';
  element.textContent = label.text;
  element.hidden = true;
  $('#labels-layer').append(element);
  return { level, label, element };
}));

const labelElements = DECKS.map(deck => {
  const element = document.createElement('div');
  element.className = 'deck-label';
  element.style.color = deck.color;
  element.innerHTML = `<span>${deck.planName} / ${deck.id === 'lower' ? '≈' : ''}${(deck.y - VESSEL.baseline).toFixed(2)} m BL${deck.id === 'lower' ? '' : ' REF'}</span>`;
  $('#labels-layer').append(element);
  return element;
});
const featureLabels = [
  { id: 'ramp', deck: 'middle', point: new THREE.Vector3(CONNECTIONS.ramp.fore - 2, VESSEL.upper + 0.4, CONNECTIONS.ramp.z), text: 'PORT RAMP · MAIN ↔ UPPER' },
  { id: 'lift', deck: 'middle', point: new THREE.Vector3(CONNECTIONS.lift.x, 0.6, CONNECTIONS.lift.z), text: 'CARGO LIFT · MAIN ↔ TANK TOP' },
  { id: 'stern', deck: 'middle', point: new THREE.Vector3(-82.6, 0.8, 6), text: 'TWIN STERN RAMPS' },
  { id: 'shelter', deck: 'upper', point: new THREE.Vector3(VESSEL.shelterAft + 1, VESSEL.passenger - VESSEL.upper, 10.8), text: 'FORWARD SHELTER · A-DECK ABOVE' },
  { id: 'machinery', deck: 'lower', point: new THREE.Vector3(-47, 2.5, 0), text: 'AFT MACHINERY · NOT CARGO' },
  { id: 'pilot', deck: 'middle', point: new THREE.Vector3(CONNECTIONS.pilot?.x ?? -35, CONNECTIONS.pilot?.y ?? 1.8, -11.4), text: 'PORT PILOT DOOR · APPROXIMATE' },
].map(feature => {
  const element = document.createElement('div');
  element.className = 'feature-label';
  element.textContent = feature.text;
  element.hidden = true;
  $('#labels-layer').append(element);
  return { ...feature, element };
});
const dimensionGroup = new THREE.Group();
dimensionGroup.name = 'Adopted hull dimensions - excluding deployed ramps';
vessel.root.add(dimensionGroup);
const dimMaterial = new THREE.LineBasicMaterial({ color: '#d3dfbc', transparent: true, opacity: 0.8 });
const halfLength = VESSEL.length / 2, halfBeam = VESSEL.beam / 2;
const dimensionY = VESSEL.baseline - 0.6, dimensionZ = halfBeam + 7, dimensionX = halfLength + 7;
const dimensionPoints = [
  [-halfLength, dimensionY, dimensionZ], [halfLength, dimensionY, dimensionZ], null,
  [-halfLength, dimensionY, dimensionZ - 3], [-halfLength, dimensionY, dimensionZ + 3], null,
  [halfLength, dimensionY, dimensionZ - 3], [halfLength, dimensionY, dimensionZ + 3], null,
  [dimensionX, dimensionY, -halfBeam], [dimensionX, dimensionY, halfBeam], null,
  [dimensionX - 3, dimensionY, -halfBeam], [dimensionX + 3, dimensionY, -halfBeam], null,
  [dimensionX - 3, dimensionY, halfBeam], [dimensionX + 3, dimensionY, halfBeam],
];
let run = [];
for (const point of [...dimensionPoints, null]) {
  if (point) run.push(new THREE.Vector3(...point));
  else if (run.length) {
    dimensionGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(run), dimMaterial));
    run = [];
  }
}
dimensionGroup.visible = false;
const dimensionLabels = [`${VESSEL.length.toFixed(2)} m · adopted hull length`, `${VESSEL.beam.toFixed(2)} m · adopted beam`].map(text => {
  const element = document.createElement('div');
  element.className = 'dimension-label';
  element.textContent = text;
  element.hidden = true;
  $('#labels-layer').append(element);
  return element;
});

let cameraTween = null;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
function fit(view = state.view, animate = true) {
  scene.updateMatrixWorld(true);
  const bounds = new THREE.Box3();
  const focusVisible = state.focusObject && (state.focusObject === vessel.portAccess ? vessel.decks[1].group.visible : vessel.accommodation.visible);
  if (focusVisible) bounds.expandByObject(state.focusObject);
  else {
    vessel.decks.filter(deck => deck.group.visible).forEach(deck => bounds.expandByObject(deck.group));
    if (vessel.hull.visible) bounds.expandByObject(vessel.hull);
    if (vessel.accommodation.visible) bounds.expandByObject(vessel.accommodation);
    if (vessel.sternRamps.visible) bounds.expandByObject(vessel.sternRamps);
  }
  if (bounds.isEmpty()) bounds.setFromCenterAndSize(new THREE.Vector3(), new THREE.Vector3(VESSEL.length, 20, VESSEL.beam));
  const center = bounds.getCenter(new THREE.Vector3());
  const size = bounds.getSize(new THREE.Vector3());
  const direction = {
    perspective: new THREE.Vector3(-0.65, 0.62, 1.15).normalize(),
    top: new THREE.Vector3(0, 1, 0.0001),
    side: new THREE.Vector3(0, 0, 1),
    front: new THREE.Vector3(1, 0, 0),
  }[view];
  if (focusVisible) direction.applyQuaternion(vessel.root.quaternion);
  const aspect = renderer.domElement.clientWidth / renderer.domElement.clientHeight;
  let distance;
  if (camera.isOrthographicCamera) {
    const right = new THREE.Vector3().crossVectors(camera.up, direction).normalize();
    const up = new THREE.Vector3().crossVectors(direction, right).normalize();
    const halfWidth = Math.abs(right.x) * size.x / 2 + Math.abs(right.y) * size.y / 2 + Math.abs(right.z) * size.z / 2;
    const halfHeight = Math.abs(up.x) * size.x / 2 + Math.abs(up.y) * size.y / 2 + Math.abs(up.z) * size.z / 2;
    const extent = Math.max(halfHeight, halfWidth / aspect, 5) * 1.3;
    camera.left = -extent * aspect;
    camera.right = extent * aspect;
    camera.top = extent;
    camera.bottom = -extent;
    camera.zoom = 1;
    camera.updateProjectionMatrix();
    distance = Math.max(size.length() * 1.5, 50);
  } else {
    const radius = Math.max(size.length() / 2, 15);
    const verticalFov = THREE.MathUtils.degToRad(camera.fov);
    const horizontalFov = 2 * Math.atan(Math.tan(verticalFov / 2) * aspect);
    distance = radius / Math.sin(Math.min(verticalFov, horizontalFov) / 2) * 1.16;
  }
  const position = center.clone().addScaledVector(direction, distance);
  if (!animate || reducedMotion) {
    camera.position.copy(position);
    controls.target.copy(center);
    cameraTween = null;
    controls.update();
  } else cameraTween = { from: camera.position.clone(), to: position, targetFrom: controls.target.clone(), targetTo: center, start: performance.now() };
}
controls.addEventListener('start', () => { cameraTween = null; });

function syncVisibility() {
  vessel.decks.forEach(deck => {
    deck.group.visible = !state.hidden.has(deck.data.id);
    deck.cargo.visible = false;
    deck.frames.visible = $('#frames').checked;
    const card = $(`[data-deck="${deck.data.id}"]`);
    card.classList.toggle('hidden', !deck.group.visible);
    card.classList.toggle('selected', state.selected === deck.data.id);
    card.querySelector('[data-select]').setAttribute('aria-pressed', String(state.selected === deck.data.id));
    const eyeButton = card.querySelector('[data-eye]');
    eyeButton.setAttribute('aria-pressed', String(deck.group.visible));
    eyeButton.setAttribute('aria-label', `${deck.group.visible ? 'Hide' : 'Show'} ${deck.data.name}`);
  });
  const isolated = state.hidden.size === 2 && state.selected && !state.hidden.has(state.selected);
  vessel.accommodation.visible = $('#accommodation').checked && !state.hidden.has('upper') && !isolated;
  vessel.machinery.visible = $('#tank-context').checked;
  vessel.liftGuides.visible = $('#frames').checked && state.separation === 0;
  vessel.hull.visible = !isolated && Number($('#hull').value) > 0;
  vessel.sternRamps.visible = !state.hidden.has('middle');
  const data = DECKS.find(deck => deck.id === state.selected);
  const structure = ACCOMMODATION_LEVELS.find(level => level.id === state.structure);
  const inspectingPort = state.focusObject === vessel.portAccess;
  const inspectingStructure = state.focusObject && !inspectingPort && vessel.accommodation.visible;
  $('#selection-title').textContent = inspectingStructure ? structure?.name || 'Upper structure' : data ? data.name : 'Complete vessel';
  $('#selection-description').textContent = inspectingPort ? 'Internal port elevation · stairs, doors & machinery passage' : inspectingStructure ? 'Drawing-informed compartments · simplified boundaries' : data ? data.description : 'Empty cargo spaces · original hull & upper structure';
  $('#deck-notes').textContent = inspectingPort ? 'Looking toward port from inside the cargo space, focused on the machinery-access stairs, landings and enclosed passage. Locations follow the supplied internal elevation; transverse depths are estimated.' : data ? data.note : 'Plan-read elevations. Photo-informed connections. Select a deck for its evidence notes.';
  $('.selection-card').style.setProperty('--selection-color', data?.color || '#c0e0b5');
  $('#isolate').disabled = !data;
  $('#isolate').innerHTML = isolated ? 'Show all decks <span>↗</span>' : 'Isolate deck <span>↗</span>';
}
function select(id) {
  state.selected = id;
  state.focusObject = null;
  state.hidden.delete(id);
  syncVisibility();
}
$('#deck-list').addEventListener('click', event => {
  const selectButton = event.target.closest('[data-select]');
  const eyeButton = event.target.closest('[data-eye]');
  if (selectButton) select(selectButton.dataset.select);
  if (eyeButton) {
    const id = eyeButton.dataset.eye;
    if (state.hidden.has(id)) state.hidden.delete(id);
    else {
      if (state.hidden.size === DECKS.length - 1) return toast('Keep at least one cargo deck visible.');
      state.hidden.add(id);
      if (state.selected === id) state.selected = null;
    }
    syncVisibility();
  }
});
function showAll() {
  state.selected = null;
  state.focusObject = null;
  state.hidden.clear();
  syncVisibility();
  fit();
}
$('#all-decks').onclick = showAll;
$('#port-interior').onclick = () => {
  state.selected = 'middle';
  state.focusObject = vessel.portAccess;
  state.hidden = new Set(['upper', 'lower']);
  syncVisibility();
  setView('side');
};
$('#isolate').onclick = () => {
  if (state.hidden.size === 2 && !state.hidden.has(state.selected)) return showAll();
  state.hidden = new Set(DECKS.filter(deck => deck.id !== state.selected).map(deck => deck.id));
  syncVisibility();
  fit();
};
for (const id of ['frames', 'accommodation', 'tank-context']) $(`#${id}`).onchange = syncVisibility;
function updateStructureNote() {
  const level = ACCOMMODATION_LEVELS.find(item => item.id === state.structure);
  $('#structure-note').textContent = level ? level.summary : 'Select a level to reveal its compartment arrangement.';
}
function focusStructure() {
  $('#accommodation').checked = true;
  state.selected = null;
  state.hidden.clear();
  state.focusObject = vessel.accommodationDecks.find(level => level.data.id === state.structure)?.group || vessel.accommodation;
  syncVisibility();
  setView('top');
}
$('#structure-level').onchange = event => {
  state.structure = event.target.value;
  vessel.setAccommodationLevel(state.structure);
  updateStructureNote();
  if (state.structure !== 'all') {
    $('#structure-cutaway').checked = true;
    vessel.setAccommodationCutaway(true);
    focusStructure();
  } else {
    state.focusObject = null;
    syncVisibility();
    fit();
  }
};
$('#structure-cutaway').onchange = event => vessel.setAccommodationCutaway(event.target.checked);
$('#structure-focus').onclick = focusStructure;
$('#structure-drawing').onclick = () => {
  const level = ACCOMMODATION_LEVELS.find(item => item.id === state.structure);
  showDrawing(level?.drawing ?? 5);
  openDialog('#source-dialog');
  $('#drawing-gallery').scrollIntoView({ block: 'start' });
};
function moveLift(value) {
  vessel.setLift(value / 100);
  $('#lift-value').value = value === 0 ? 'Tank top' : value === 100 ? 'Main deck' : `${value}% travel`;
}
$('#lift').oninput = event => moveLift(Number(event.target.value));
$('#stern-mode').onchange = event => {
  vessel.setSternRamps(event.target.value);
  fit();
};
$('#explode').oninput = event => {
  state.separation = Number(event.target.value);
  $('#explode-value').value = `${state.separation} m`;
  vessel.setSeparation(state.separation);
  $('#lift').disabled = state.separation > 0;
  $('#lift-hint').textContent = state.separation > 0 ? 'Assemble decks to operate the cargo lift.' : 'Schematic travel · main ↔ tank top';
  if (state.separation > 0) {
    $('#lift').value = 0;
    moveLift(0);
  }
  syncVisibility();
  fit(state.view, false);
};
$('#hull').oninput = event => {
  const opacity = Number(event.target.value) / 100;
  (vessel.shellMaterials || [vessel.shellMaterial]).forEach(material => { material.opacity = opacity; });
  vessel.hullEdges.material.opacity = Math.min(opacity * 1.65, 0.65);
  $('#hull-value').value = `${event.target.value}%`;
  syncVisibility();
};
function setView(view) {
  state.view = view;
  const nextCamera = view === 'perspective' ? perspectiveCamera : planCamera;
  if (nextCamera !== camera) {
    nextCamera.position.copy(camera.position);
    nextCamera.quaternion.copy(camera.quaternion);
    camera = nextCamera;
    controls.object = camera;
  }
  document.querySelectorAll('[data-view]').forEach(button => {
    button.classList.toggle('active', button.dataset.view === view);
    button.setAttribute('aria-pressed', String(button.dataset.view === view));
  });
  fit(view);
}
document.querySelectorAll('[data-view]').forEach(button => { button.onclick = () => setView(button.dataset.view); });
$('#fit').onclick = () => fit();
function setPose(wreck) {
  state.wreck = wreck;
  vessel.root.rotation.x = wreck ? -Math.PI / 2 : 0;
  $('#upright').classList.toggle('active', !wreck);
  $('#wreck').classList.toggle('active', wreck);
  $('#upright').setAttribute('aria-pressed', String(!wreck));
  $('#wreck').setAttribute('aria-pressed', String(wreck));
  // Port (-Z) becomes the underside when the intact schematic is rolled.
  grid.position.y = wreck ? -halfBeam - 1.5 : VESSEL.baseline - 1;
  fit();
}
$('#upright').onclick = () => setPose(false);
$('#wreck').onclick = () => setPose(true);
$('#dimensions').onclick = () => {
  state.dimensions = !state.dimensions;
  dimensionGroup.visible = state.dimensions;
  $('#dimensions').setAttribute('aria-pressed', String(state.dimensions));
};
$('#reset').onclick = () => {
  state.separation = 0;
  $('#explode').value = 0;
  $('#explode-value').value = '0 m';
  $('#hull').value = 100;
  $('#hull').dispatchEvent(new Event('input'));
  for (const id of ['frames', 'labels', 'accommodation', 'tank-context']) $(`#${id}`).checked = true;
  state.structure = 'all';
  state.focusObject = null;
  $('#structure-level').value = 'all';
  $('#structure-cutaway').checked = false;
  vessel.setAccommodationLevel('all');
  vessel.setAccommodationCutaway(false);
  updateStructureNote();
  $('#lift').disabled = false;
  $('#lift').value = 0;
  moveLift(0);
  $('#lift-hint').textContent = 'Schematic travel · main ↔ tank top';
  $('#stern-mode').value = 'stowed';
  vessel.setSternRamps('stowed');
  vessel.setSeparation(0);
  state.hidden.clear();
  state.selected = null;
  state.dimensions = false;
  dimensionGroup.visible = false;
  $('#dimensions').setAttribute('aria-pressed', 'false');
  syncVisibility();
  state.view = 'perspective';
  setPose(false);
  setView('perspective');
};

const pointerDown = new THREE.Vector2();
const raycaster = new THREE.Raycaster();
renderer.domElement.addEventListener('pointerdown', event => pointerDown.set(event.clientX, event.clientY));
renderer.domElement.addEventListener('pointerup', event => {
  if (event.button !== 0 || pointerDown.distanceTo(new THREE.Vector2(event.clientX, event.clientY)) > 5) return;
  const rect = renderer.domElement.getBoundingClientRect();
  raycaster.setFromCamera(new THREE.Vector2((event.clientX - rect.left) / rect.width * 2 - 1, -(event.clientY - rect.top) / rect.height * 2 + 1), camera);
  const hit = raycaster.intersectObjects(vessel.pickables.filter(mesh => mesh.parent.visible))[0];
  if (hit) select(hit.object.userData.deckId);
});
let toastTimer;
function toast(message) {
  $('#toast').textContent = message;
  $('#toast').classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('#toast').classList.remove('visible'), 3500);
}
$('#export').onclick = async () => {
  const button = $('#export');
  button.disabled = true;
  try {
    // Exclude screen-space annotations from the exported ship asset.
    const exportRoot = vessel.root.clone(true);
    exportRoot.remove(exportRoot.getObjectByName(dimensionGroup.name));
    const buffer = await new GLTFExporter().parseAsync(exportRoot, { binary: true, onlyVisible: true });
    const url = URL.createObjectURL(new Blob([buffer], { type: 'model/gltf-binary' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'zenobia-approximate-cargo-decks.glb';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast('Model exported · GLB · metres');
  } catch (error) {
    console.error(error);
    toast('Export failed. Please try again.');
  } finally { button.disabled = false; }
};
function openDialog(selector) {
  document.querySelectorAll('dialog[open]').forEach(dialog => dialog.close());
  $(selector).showModal();
}
for (const id of ['references', 'about']) $(`#${id}`).onclick = () => openDialog('#source-dialog');
$('#wreck-info').onclick = () => openDialog('#wreck-dialog');
$('#plan-reference').onclick = () => {
  showPlan(state.selected || 'upper');
  openDialog('#plan-dialog');
};
$('#close-dialog').onclick = () => $('#source-dialog').close();
$('#close-wreck').onclick = () => $('#wreck-dialog').close();
$('#close-plan').onclick = () => $('#plan-dialog').close();
$('#compare-evidence').onclick = () => {
  openDialog('#source-dialog');
  $('#source-dialog').scrollTop = 0;
};
for (const dialog of document.querySelectorAll('dialog')) {
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
  });
}

function resize() {
  const { width, height } = $('#scene').getBoundingClientRect();
  renderer.setSize(width, height);
  perspectiveCamera.aspect = width / height;
  perspectiveCamera.updateProjectionMatrix();
  fit(state.view, false);
}
new ResizeObserver(resize).observe($('#scene'));
const projected = new THREE.Vector3();
const world = new THREE.Vector3();
function positionLabel(element, localPoint, visible) {
  if (!visible) { element.hidden = true; return; }
  world.copy(localPoint);
  vessel.root.localToWorld(world);
  projected.copy(world).project(camera);
  element.hidden = projected.z < -1 || projected.z > 1 || Math.abs(projected.x) > 0.95 || Math.abs(projected.y) > 0.9;
  element.style.transform = `translate(${(projected.x * 0.5 + 0.5) * renderer.domElement.clientWidth}px, ${(-projected.y * 0.5 + 0.5) * renderer.domElement.clientHeight}px)`;
}
function animate(now) {
  if (cameraTween) {
    const t = Math.min((now - cameraTween.start) / 650, 1);
    const eased = 1 - Math.pow(1 - t, 3);
    camera.position.lerpVectors(cameraTween.from, cameraTween.to, eased);
    controls.target.lerpVectors(cameraTween.targetFrom, cameraTween.targetTo, eased);
    if (t === 1) cameraTween = null;
  }
  controls.update();
  scene.updateMatrixWorld();
  vessel.decks.forEach((deck, i) => {
    const x = deck.data.aft + 4;
    const floorOffset = vessel.floorOffsetAt?.(deck.data.id, x, 0) || 0;
    positionLabel(labelElements[i], new THREE.Vector3(x, deck.group.position.y + floorOffset + 1, -deck.data.width / 2 - 3), $('#labels').checked && deck.group.visible && !state.focusObject);
  });
  const selectedData = DECKS.find(deck => deck.id === state.selected);
  featureLabels.forEach(feature => {
    const deck = vessel.decks.find(item => item.data.id === feature.deck);
    const point = feature.point.clone();
    point.y += deck.group.position.y;
    const contextVisible = feature.id !== 'machinery' || $('#tank-context').checked;
    positionLabel(feature.element, point, $('#labels').checked && contextVisible && selectedData?.features.includes(feature.id) && state.separation === 0 && !state.focusObject);
  });
  const placedRoomLabels = [];
  roomLabels.forEach(({ level, label, element }) => {
    positionLabel(element, new THREE.Vector3(label.x, vessel.accommodation.position.y + level.data.y + 1, label.z), $('#labels').checked && vessel.accommodation.visible && level.group.visible && state.structure === level.data.id && Boolean(state.focusObject));
    if (!element.hidden) {
      const rect = element.getBoundingClientRect();
      if (placedRoomLabels.some(other => rect.left < other.right + 4 && rect.right + 4 > other.left && rect.top < other.bottom + 3 && rect.bottom + 3 > other.top)) element.hidden = true;
      else placedRoomLabels.push(rect);
    }
  });
  positionLabel(dimensionLabels[0], new THREE.Vector3(-8, dimensionY, dimensionZ + 1), state.dimensions);
  positionLabel(dimensionLabels[1], new THREE.Vector3(dimensionX + 1, dimensionY, 0), state.dimensions);
  const bow = new THREE.Vector3(halfLength, 0, 0).applyMatrix4(vessel.root.matrixWorld).project(camera);
  const origin = vessel.root.getWorldPosition(new THREE.Vector3()).project(camera);
  const angle = Math.atan2((bow.x - origin.x) * camera.aspect, bow.y - origin.y);
  $('#compass-arrow').style.transform = `rotate(${angle}rad)`;
  const distance = camera.position.distanceTo(controls.target);
  const pixelsPerMetre = camera.isOrthographicCamera
    ? renderer.domElement.clientHeight * camera.zoom / (camera.top - camera.bottom)
    : renderer.domElement.clientHeight / (2 * distance * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
  const scaleMetres = [1, 2, 5, 10, 20, 50, 100].reduce((best, value) => Math.abs(value * pixelsPerMetre - 75) < Math.abs(best * pixelsPerMetre - 75) ? value : best, 1);
  $('.scale div').style.width = `${scaleMetres * pixelsPerMetre}px`;
  $('#scale-label').textContent = `${scaleMetres} m · at target`;
  renderer.render(scene, camera);
}
$('#hull').dispatchEvent(new Event('input'));
syncVisibility();
resize();
renderer.setAnimationLoop(animate);
$('#loading').remove();
