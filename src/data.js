import { SOURCE_DRAWINGS } from './source-drawings.js';

// Annotated elevations come from the supplied midship-section photograph.
// Main deck is the viewer datum; lower tank-top elevation remains an estimate.
export const planX = pixel => (pixel - 110) / 622 * 165.2 - 82.6;

export const VESSEL = Object.freeze({
  length: 165.2, beam: 23.04, baseline: -8.6,
  main: 0, upper: 6.4, passenger: 14.2, tankTop: -5.8,
  shelterAft: planX(377), shelterFore: planX(667),
});

// Source-profile pixels are independently calibrated vertically at the midship
// annotations; these are deck sheer lines, not surveyed hull offsets.
export const DECK_PROFILES = Object.freeze({
  upper: [[110, 97], [278, 100], [377, 110], [570, 110], [667, 108], [732, 106]],
  middle: [[114, 129], [278, 133], [377, 135], [570, 135], [667, 141], [718, 141]],
});
const profileMetresPerPixel = 6.4 / (135 - 110);

export function deckElevation(deckId, x) {
  const profile = DECK_PROFILES[deckId];
  if (!profile) return VESSEL.tankTop;
  const pixels = (x + 82.6) / 165.2 * 622 + 110;
  const right = profile.findIndex(point => point[0] >= pixels);
  const a = profile[Math.max(0, right < 0 ? profile.length - 1 : right - 1)];
  const b = profile[right < 0 ? profile.length - 1 : right];
  const y = a[1] + (b[1] - a[1]) * (a === b ? 0 : (pixels - a[0]) / (b[0] - a[0]));
  return (135 - y) * profileMetresPerPixel;
}

export function rampElevation(x) {
  const { aft, fore } = CONNECTIONS.ramp;
  const t = Math.max(0, Math.min(1, (x - aft) / (fore - aft)));
  return deckElevation('middle', aft) * (1 - t) + deckElevation('upper', fore) * t;
}

export const SOURCES = Object.freeze({
  early: { title: 'HHV Ferry: Challenger class, early years', url: 'https://www.hhvferry.com/fantfiest_early.html' },
  story: { title: 'HHV Ferry: The Zenobia Story', url: 'https://www.hhvferry.com/zenobia.html' },
  freight: { title: 'Original freight arrangement reproduced by HHV', url: 'https://www.hhvferry.com/zenob_dp1.jpg' },
  passenger: { title: 'Original A-deck arrangement reproduced by HHV', url: 'https://www.hhvferry.com/zenobiadp21.jpg' },
  interior: { title: 'Zenobia main deck and port-side ramp, 1979', url: 'https://www.hhvferry.com/fantasiafiesta/zenob_cardeck.jpg' },
  lift: { title: 'Zenobia MacGregor cargo lift', url: 'https://www.hhvferry.com/fantasiafiesta/zenob_cargolift.jpg' },
  construction: { title: 'Zenobia upper freight deck under construction', url: 'https://www.hhvferry.com/fantasiafiesta/zenobia_freightdeckbuilding.jpg' },
  dock: { title: 'Zenobia in dry dock before delivery', url: 'https://www.hhvferry.com/fantasiafiesta/zenobia_ddock.jpg' },
  particulars: { title: 'Fakta om Fartyg: Zenobia, yard no. 567', url: 'https://www.faktaomfartyg.se/zenobia_1979.htm' },
  archive: { title: 'Færgelejet: Zenobia, IMO 7806087', url: 'https://www.faergelejet.dk/faerge.php?id=1773' },
  diving: { title: 'Divernet: wreck and three cargo levels', url: 'https://divernet.com/scuba-diving/unraveling-the-mystery-the-sinking-of-ms-zenobia/' },
  proscuba: { title: 'Easy Divers / ProScubaDiver: Zenobia Wreck Cyprus', url: 'https://www.proscubadiver.net/dive-sites-cyprus/zenobia-wreck-cyprus/' },
  jar: { title: 'Luis Jar Torre: Una emperatriz inestable · Revista General de Marina, April 2014', url: 'https://www.grijalvo.com/Jar/Zenobia.htm' },
  jarPlan: { title: 'Jar Torre: annotated Zenobia elevation and cargo arrangement', url: 'https://www.grijalvo.com/Jar/Zenobia/Zenobia_alzado_y_planta.jpg' },
  jarProfile: { title: 'Jar Torre: upright Zenobia, port pilot door annotated', url: 'https://www.grijalvo.com/Jar/Zenobia/Zenobia_adrizado.jpg' },
  jarStern: { title: 'Jar Torre: stern photograph showing the two original ramps', url: 'https://www.grijalvo.com/Jar/Zenobia/Zenobia_Larnaca.jpg' },
});

export const TECHNICAL_STUDY = Object.freeze({
  source: 'jar',
  facts: [
    { label: 'Hull particulars', value: '165.2 m long × about 23 m beam', interpretation: 'Corroborates the adopted narrow hull, not the 28 m figure on some dive pages.' },
    { label: 'Vehicle lane length', value: '2,140 lane metres reported', interpretation: 'Describes total parking lanes across the cargo areas, not ship length or a traced vehicle manifest.' },
    { label: 'Twin stern ramps', value: '24.5 × 7.2 m each reported', interpretation: 'These replace the initial 20 × 5.4 m placeholders. Hinge locations, clear width and slew limits remain approximate.' },
    { label: 'Lower hold', value: 'About half the ship length, lift-served', interpretation: 'Between wing tanks and above double-bottom tanks, forward of the engine room. No full lower-hold plan supplied.' },
    { label: 'Loading account', value: '104 trucks + 17 trailers + 14 smaller vehicles; 3,908 t reported', interpretation: 'A distinct, attributed account based on the author’s reading of investigation material; not silently substituted for the conflicting dive-page counts.' },
    { label: 'Passenger / cargo operation', value: '6.52 m / 7.92 m summer draughts reported', interpretation: 'The author describes different operating configurations. They are not certified waterlines for this model.' },
  ],
  interpretation: [
    'The annotated arrangement identifies the main-deck amidship rectangle as the lift and places it on the port side. This supports the model’s interpretation; its dimensions are still scaled, not measured.',
    'The upper and main freight spaces run nearly continuously fore-and-aft. Dashed outlines in the main-deck plan include the lower hold: they must not all become walls or holes in the main deck.',
    'The upright photograph supports the long forward deckhouse, open aft upper deck, two aft uptake / funnel structures and the approximate port pilot-door region beneath the ramp.',
    'The stern photograph distinguishes the two raised loading ramps. Their current schematic slew angles are not operating limits.',
    'The author discusses flooding through an open port pilot door and a possible connection between the No. 6 wing tanks. The initiating mechanism remains uncertain; no flooding or stability simulation is claimed here.',
  ],
  caution: 'This is a secondary technical analysis published in April 2014, not the original Swedish investigation report. The author labels some calculations and image edits as his own interpretations. His composite reduces the main-plan scale: it must not be used as one uniform pixel-to-metre drawing.',
  figures: [
    { file: 'jar-arrangement.jpg', source: 'jarPlan', caption: 'Annotated arrangement by Luis Jar Torre, using HHV reproductions. Main-plan scale differs from the profile and upper plan. Red / blue additions are the author’s interpretation.' },
    { file: 'jar-upright.jpg', source: 'jarProfile', caption: 'Upright Zenobia: port pilot-door region and original silhouette. Annotation by Jar Torre; photo credited on his page to the Per Jensen collection / Fakta om Fartyg.' },
    { file: 'jar-stern.jpg', source: 'jarStern', caption: 'Zenobia’s stern with both raised loading ramps, propeller and rudder exposed by the list. Photographer uncredited on the source page.' },
  ],
});

export const WRECK_INFO = Object.freeze({
  source: 'proscuba',
  site: [
    { label: 'Sank', value: '7 June 1980', detail: 'Off Larnaca, Cyprus' },
    { label: 'Resting orientation', value: 'Port side', detail: 'The intact model can be rolled to this orientation.' },
    { label: 'Reported depth', value: '16–43 m', detail: 'The page also gives 42 m at the seabed. Not a current survey.' },
    { label: 'Location', value: '≈1.5 km offshore', detail: 'Near Larnaca fishing harbour' },
  ],
  vessel: [
    { label: 'Built', value: '1979 · Kockums, Malmö, Sweden' },
    { label: 'Vessel type', value: 'Swedish roll-on / roll-off ferry' },
    { label: 'Identity', value: 'IMO 7806087 · corroborated by the ferry archive' },
    { label: 'Passenger capacity', value: '140 registered passengers, as reported' },
    { label: 'Propulsion', value: 'Two 7-cylinder, two-stroke engines · 18,760 bhp reported' },
    { label: 'Maximum speed', value: '21.5 knots reported' },
    { label: 'Source coordinates', value: '34°53.5′ N, 33°39.1′ E · approximate, not a navigation fix' },
  ],
  cargo: 'The article variously reports 104 and 108 trucks or trailers, carrying mixed freight including food, cigarettes and eggs. The reconstructed decks are deliberately empty: neither the loading count nor individual positions are verified.',
  timeline: [
    { date: '2 June 1980', text: 'The article places steering and ballast-control difficulties around the start of June, followed by a serious list.' },
    { date: 'Before the loss', text: 'It describes towing near Larnaca and attempts to reduce the list. Its different accounts do not establish a single consistent sequence or sinking time.' },
    { date: '7 June 1980', text: 'Zenobia sank off Larnaca and came to rest on her port side. Ballast-system failure is presented as an explanation, not treated here as a verified accident-investigation finding.' },
  ],
  marineLife: 'The page describes the wreck as a habitat for groupers, barracuda, tuna, moray eels, rays and turtles. These are species reported by the source, not a live record of present conditions.',
  hazards: 'The source describes suspended or unstable vehicles, internal collapse, reduced visibility and disorientation inside the wreck. This viewer does not identify safe access points, penetration routes or current structural conditions.',
  conflicts: [
    { field: 'Length', reported: '172.02 m, 174 m and 178 m appear on the same page.', treatment: 'Keep the working hull length of 165.20 m from the ferry archives; the discrepancy remains unresolved.' },
    { field: 'Beam', reported: 'Both 23.04 m and 28 m appear.', treatment: 'Keep 23.04 m, consistent with the adopted archive particulars. Do not widen the geometry.' },
    { field: 'Cargo count', reported: '104 and 108 trucks / trailers.', treatment: 'Show both as competing reports, not a verified range or manifest.' },
    { field: 'Tonnage', reported: '12,000 is labelled gross tonnage; the page also describes a 10,000-ton ferry.', treatment: 'Do not equate gross tonnage with displacement or use either value to size the model.' },
    { field: 'Draught', reported: '13.01 m in the opening particulars.', treatment: 'Conflicts with the 7.71 m listed in the ferry archives. Neither is used as the model waterline; deck elevations use the supplied baseline annotations.' },
    { field: 'Deck count', reported: 'Two decks and two stern doors, one per side.', treatment: 'Two principal freight decks are compatible with HHV’s separately documented tank-top cargo area. Retain all three cargo levels.' },
    { field: 'Voyage and timing', reported: 'A maiden-voyage account and differing sinking times.', treatment: 'Ferry archives list service from late 1979. Do not present the maiden-voyage claim or an exact sinking time as settled fact.' },
  ],
});

// Hand-picked source pixels describe deck envelopes, not surveyed hull lines.
export const FREIGHT_PLAN = Object.freeze({
  image: '/references/freight-arrangement.png',
  width: 756,
  height: 456,
  calibration: 'Source x = 110…732 scaled to the adopted 165.20 m hull length. Each deck view uses its own centreline and beam scale; 0.32 m inboard allowance per side is estimated.',
  views: {
    upper: {
      label: 'Upper deck',
      centerY: 242.5, beamPixels: 89,
      outline: [[110, 205], [115, 198], [666, 198], [681, 209], [697, 215], [712, 225], [724, 235], [732, 242.5], [724, 250], [712, 260], [697, 270], [681, 276], [666, 287], [115, 287], [110, 280]],
      loadNote: 'SHAFT LOAD 55 T.',
      detail: 'The forward region is marked SHELTERD AREA. The port transfer footprint contains a rising ramp, not an empty rectangular hole. Side-profile sheer is applied independently of this top view. Printed load wording is transcribed, not certified as an operating limit.',
    },
    middle: {
      label: 'Main / 2nd deck',
      centerY: 357, beamPixels: 90,
      outline: [[114, 317], [119, 312], [666, 312], [666, 329], [685, 334], [703, 344], [718, 357], [703, 370], [685, 379], [666, 385], [666, 402], [119, 402], [114, 397]],
      loadNote: 'SHAFT LOAD 70 T.',
      detail: 'Two stern ramps and their slew envelopes are drawn. Internal dashed outlines are not all confirmed deck openings; in particular the amidship rectangle is not enough to verify the model’s cargo-lift placement.',
    },
    lower: {
      label: 'Lower hold / profile only',
      outline: [[305, 138], [600, 138], [600, 162], [305, 162]],
      detail: 'LOWER CARGO SPACE is labelled forward of ENGINE ROOM and alongside wing tanks in profile. There is no separate tank-top plan on this sheet. This highlight locates the region, not a measured floor, compartment boundary or access route.',
    },
  },
});

export function planPointToDeck(point, deckId, width = 22.4) {
  const view = FREIGHT_PLAN.views[deckId];
  return { x: planX(point[0]), z: (point[1] - view.centerY) / view.beamPixels * width };
}

export const DRAWINGS = Object.freeze([
  { file: 'midship-section.jpg', title: '01 / Midship section & deckhouse front', detail: 'The visible annotations read 8,600 mm (2nd deck), 15,000 mm (upper deck) and 22,800 mm (A-deck) above BL. The right-hand section is partly obscured.' },
  { file: 'profile-forward.jpg', title: '02 / Forward profile, C / navigation / D decks', detail: 'Forward stepped deckhouse and bridge. Photographed paper is skewed; positions are interpreted, not survey coordinates.' },
  { file: 'profile-centre.jpg', title: '03 / Centre profile & upper accommodation', detail: 'Shows the long forward accommodation block, the separate aft funnel, and the original upper-deck sheer.' },
  { file: 'profile-aft.jpg', title: '04 / Aft profile & B-deck', detail: 'Shows the aft funnel, stern ramp in elevation, and crew accommodation. It is not a detailed cargo-deck plan.' },
  { file: 'profile-aft-alternate.jpg', title: '05 / Alternate aft profile & B-deck', detail: 'Overlapping view used to cross-check the aft silhouette. Glare obscures some annotations.' },
  { file: 'a-deck-port-section.jpg', title: '06 / A-deck & port-side section', detail: 'Cabin block, forward restaurant and port-side bar corroborate HHV’s A-deck plan. Coloured hand-drawn markings are not modelled as routes.' },
  ...SOURCE_DRAWINGS.map(([, title, detail, url]) => ({ file: url.replace('/references/', ''), title: `New / ${title}`, detail })),
]);

export const EVIDENCE = Object.freeze([
  { feature: 'Hull dimensions', value: '165.20 × 23.04 m adopted', confidence: 'Archive / technical article', sources: ['particulars', 'archive', 'jar'], note: 'Two ferry archives agree; Jar Torre independently reports 165.2 × about 23 m. Other public sources quote different dimensions; no original dimensioned hull plan was verified. Deployed ramps are excluded.' },
  { feature: 'Main → upper deck', value: '8.60 → 15.00 m BL · 6.40 m nominal spacing', confidence: 'Plan annotation / scaled sheer', drawing: 0, sources: ['freight'], note: 'Midship nominal elevations from the supplied photograph. Freight side-view sheer raises the open aft upper deck and slopes it down beneath the forward deckhouse; the main deck also follows its drawn profile. Neither is a flat longitudinal plane or certified clear headroom.' },
  { feature: 'Upper → A-deck', value: '15.00 → 22.80 m BL · 7.80 m spacing', confidence: 'Plan annotation', drawing: 0, note: 'Original forward shelter height retained; no later passenger deck inserted.' },
  { feature: 'Lower cargo hold', value: 'Forward of aft machinery · tank-top level', confidence: 'Documented / estimated', sources: ['early', 'freight', 'lift'], note: 'Existence and lift access documented. Model floor at 2.80 m BL, width 16 m, and x = −31…48 m are inferred; no detailed lower-hold plan supplied.' },
  { feature: 'Internal vehicle ramp', value: 'Port side · main to upper only', confidence: 'Photo / plan, geometry scaled', sources: ['interior', 'freight'], note: 'Source x = 204…377 (about −57.6…−11.7 m), width approximately 7.3 m interpreted from the main-plan port rectangle and two-lane interior photograph. The sloping surface fills the projected transfer footprint and meets both local deck profiles; a narrow outboard passage is retained. Topology is interpreted, not a measured opening. No second ramp serves the lower hold.' },
  { feature: 'Port-side internal access', value: 'Machinery → main → upper → A-deck enclosed passage', confidence: 'Supplied internal elevation / scaled', drawing: 5, sources: ['interior'], note: 'VIEW AT PORT SIDE is treated as an internal elevation looking towards port. Lower access near frames 95–100; main-to-upper flights near 107–114; upper passage to frames 126–127 and two flights up to A at frames 131–133. Frame pitch 0.8 m is a drawing-scaled interpretation. Port offset, stair widths and enclosure depth are estimated; transparent inner faces reveal the schematic flights. Not an escape or dive route.' },
  { feature: 'Cargo lift', value: 'MacGregor · main ↔ tank-top hold', confidence: 'Documented / scaled', sources: ['early', 'lift', 'freight', 'jarPlan'], note: 'Jar Torre identifies the port amidship rectangle as Ascensor. Approximate 18.5 × 6.2 m footprint follows that region; exact dimensions, guides and coordinates remain a scaled interpretation.' },
  { feature: 'Stern loading', value: 'Two 24.5 × 7.2 m semi-slewing ramps', confidence: 'Reported dimensions', sources: ['early', 'freight', 'jar', 'jarStern'], drawing: 3, note: 'Paired MacGregor ramps, not a single central ramp. Size is reported by Jar Torre; hinge positions and ±30° slew remain illustrative, not machinery specifications.' },
  { feature: 'Upper freight deck', value: 'Open aft · sheltered forward', confidence: 'Photo / plan', sources: ['freight', 'construction', 'jarProfile'], drawing: 2, note: 'Shelter begins at approximately x = −12 m. The descending internal upper floor is distinct from the rising exterior railed weather edge aft of the house; both are represented. The long forward accommodation and two aft uptake / funnel structures follow the original drawings and photographs, not later sister-ship conversions.' },
  { feature: 'Supplied freight arrangement drawing', value: 'Upper + 2nd-deck envelopes traced from source pixels', confidence: 'Scaled from drawing', sources: ['freight', 'proscuba'], note: 'The supplied 756 × 456 image is available in Plan reference with deck highlights. Its envelopes, shelter transition and port ramp opening inform the model. Scaling uses the adopted, disputed hull length; the lower hold is shown only in profile.' },
  { feature: 'Printed freight-deck load notes', value: 'Upper: SHAFT LOAD 55 T. · 2nd: SHAFT LOAD 70 T.', confidence: 'Plan transcription', sources: ['freight', 'proscuba'], note: 'Exact wording from the supplied drawing. The model does not resolve its technical load definition, deck loading distribution or suitability for particular vehicles. Not certified operating capacities.' },
  { feature: 'Frames, hull and fittings', value: 'Scaled / estimated reconstruction · empty cargo decks', confidence: 'Estimated', sources: ['interior', 'dock', 'jarProfile'], note: 'Portal frames, twin screws / rudders, bulbous bow, anchors, hawse recesses and transverse thruster interpreted from original photographs. Frame spacing, plate thickness and underwater offsets are not surveyed; no structural or flooding accuracy is claimed. In-service white / grey and dark underwater colours replace construction primer.' },
  { feature: 'Wreck and historical context', value: 'Port-side wreck off Larnaca · lost 7 June 1980', confidence: 'Reported context', sources: ['proscuba', 'story', 'diving'], note: 'Easy Divers adds machinery, cargo and site information. Its inconsistent dimensions and truck counts are recorded in Wreck information, not substituted for plan-derived geometry. Site depths are not mapped onto individual decks.' },
  { feature: 'Pilot doors and tank context', value: 'Port / starboard pilot doors · No. 6 wing-tank pair', confidence: 'Photo / author interpretation', sources: ['jar', 'jarPlan', 'jarProfile'], note: 'Approximate pilot doors are placed beneath the ramp region. Wing tanks flank the lower hold; central double-bottom tanks lie below it. Shapes, door positions and tank capacities are not surveyed; no flood paths or valve network are simulated.' },
  { feature: 'Upper-deck compartments', value: 'A / B / C / navigation / D deck', confidence: 'Drawing-informed / estimated', drawing: 5, sources: ['passenger'], note: 'Room names, corridor pattern and functional groupings follow the six supplied photographs. A-deck elevation is annotated; higher storeys use an estimated 2.8 m spacing. Small-room boundaries, doors and furniture are simplified, not a laser survey or escape plan.' },
]);

// Coordinates: bow +X, starboard +Z, vertical +Y; dimensions in metres.
export const DECKS = Object.freeze([
  { id: 'upper', name: 'Upper cargo deck', planName: 'UPPER DECK', number: '03', color: '#b7dec0', y: VESSEL.upper, aft: planX(110), fore: planX(732), cargoAft: -76, cargoFore: 61, width: 22.4, lanes: 6, pitch: 3.4, rows: 8, height: 7.8, description: '15.00 m BL nominal · raised open aft / sheltered forward', note: 'The raised aft floor descends forward beneath A-deck. A solid port ramp inset joins the local main floor to the upper floor at the shelter transition, rather than a giant uncovered void. Empty cargo lanes continue beneath A-deck; hide Accommodation to reveal them. The freight drawing prints SHAFT LOAD 55 T. Sheer and transfer topology are scaled interpretations, not surveyed offsets.', features: ['ramp', 'shelter'] },
  { id: 'middle', name: 'Main cargo deck', planName: '2ND DECK', number: '02', color: '#e5c28a', y: VESSEL.main, aft: planX(114), fore: planX(718), cargoAft: -76, cargoFore: 60, width: 22.4, lanes: 6, pitch: 3.4, rows: 8, height: 6.4, description: '8.60 m BL · twin stern ramps / cargo lift', note: 'Envelope follows the supplied 2nd-deck drawing, which prints SHAFT LOAD 70 T. A port-side ramp serves the upper deck; a separate MacGregor lift serves the lower hold. Jar Torre’s plan identifies its port-side region; dimensions remain scaled.', features: ['stern', 'ramp', 'lift', 'pilot'] },
  { id: 'lower', name: 'Lower cargo hold', planName: 'TANK TOP', number: '01', color: '#8ebcce', y: VESSEL.tankTop, aft: -31, fore: 48, cargoAft: -28, cargoFore: 44, width: 16, lanes: 4, pitch: 3.4, rows: 4, height: 5.8, description: '≈2.80 m BL · lift-served tank-top hold', note: 'Shorter hold forward of the aft engine room, between wing tanks. Access is by cargo lift, not a second driving ramp. Its exact floor elevation, bulkheads and plan dimensions are still inferred.', features: ['lift', 'machinery'] },
]);

export const CONNECTIONS = Object.freeze({
  ramp: { aft: planX(204), fore: planX(377), z: -5.95, width: 7.3, openingAft: planX(204), openingFore: planX(377) },
  lift: { x: 10.5, z: -3.4, length: 18.5, width: 6.2 },
  stern: { length: 24.5, width: 7.2, z: 5.2 },
  pilot: { x: -35, y: 1.15, z: -11.47 },
  portAccess: { z: -10.45, width: 1.1, mainX: -27.46, upperX: -21.86, passageFore: -11.86, aDeckX: -8.5 },
});

export function deckOffset(index, separation) {
  return (2 - index) * separation;
}

function overlapsRect(x, z, length, width, rect) {
  return x + length / 2 > rect.x - rect.length / 2 &&
    x - length / 2 < rect.x + rect.length / 2 &&
    z + width / 2 > rect.z - rect.width / 2 &&
    z - width / 2 < rect.z + rect.width / 2;
}

export function inTransferArea(deckId, x, z, length = 15, width = 2.5) {
  const ramp = CONNECTIONS.ramp;
  const rampArea = { x: (ramp.openingAft + ramp.openingFore) / 2, z: ramp.z, length: ramp.openingFore - ramp.openingAft, width: ramp.width + 0.6 };
  return (deckId !== 'lower' && overlapsRect(x, z, length, width, rampArea)) ||
    (deckId !== 'upper' && overlapsRect(x, z, length, width, CONNECTIONS.lift));
}

export function cargoPositions() {
  return [];
}
