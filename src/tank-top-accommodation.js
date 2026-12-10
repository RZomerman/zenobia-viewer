import { createAccommodation } from './accommodation.js';
import { VESSEL } from './data.js';
import { BOW_FRONT, B_DECK_FRONT, FRAME_PITCH, frameX } from './tank-top-data.js';
import { detailForwardHouse } from './tank-top-forward-house.js';
import { registerStudySidePlans } from './tank-top-side-plans.js';

export function createStudyAccommodation() {
  const accommodation = createAccommodation();
  const cY = 2.8 + B_DECK_FRONT.sideDeckRise, navY = 2.8 + B_DECK_FRONT.forwardTerraceRise;
  const elevations = { a: 0, b: 2.8, c: cY, nav: navY, d: navY + 2.8 };
  for (const level of accommodation.levels) {
    level.data = Object.freeze({ ...level.data, y: elevations[level.data.id] });
    level.group.position.y = level.data.y;
    const ceiling = level.data.id === 'b' ? cY - level.data.y - 0.16
      : level.data.id === 'c' ? navY - cY - 0.16 : 2.5;
    level.group.userData.ceilingHeightEstimated = ceiling;
    if (!['b', 'c'].includes(level.data.id)) continue;
    const doorHeight = level.data.id === 'b' ? 2.1 : 2;
    const fitY = y => y <= 2.15 ? y * doorHeight / 2.15 : doorHeight + (y - 2.15) * (ceiling - doorHeight) / 0.35;
    for (const parent of [level.walls, level.exterior]) {
      for (const wall of parent.children) {
        if (!wall.userData.endpoints) continue;
        const bottom = fitY(wall.userData.bottom), top = fitY(wall.userData.bottom + wall.userData.height);
        wall.position.y = (bottom + top) / 2; wall.scale.y = top - bottom;
        wall.userData = { ...wall.userData, bottom, height: top - bottom, fittedToStudyCeiling: true };
      }
    }
    for (const room of level.rooms.children) if (room.userData.door) room.userData.door.height = doorHeight;
  }
  const scale = (frameX(224) - frameX(131)) / (VESSEL.shelterFore - VESSEL.shelterAft);
  const frameToLocal = frame => VESSEL.shelterAft + (frame - 131) * FRAME_PITCH / scale;
  registerStudySidePlans(accommodation, frameToLocal);
  const forwardHouse = detailForwardHouse(accommodation, BOW_FRONT.sideSetback / scale,
    { ...BOW_FRONT, starboardSetback: BOW_FRONT.starboardSetback / scale, longitudinalScale: scale,
      frameToLocal });
  const root = accommodation.group;
  root.name = 'Frame-aligned A B C navigation and mast decks';
  root.scale.x = scale;
  root.position.set(frameX(131) - VESSEL.shelterAft * scale, 22.8, 0);
  root.userData = { ...root.userData, calibration: 'A-deck retains the approximate frame 131 aft / 224 forward fit. B/C side plans are separately registered to their crew, officers, generator and radio frame marks; the fitted forward façades are retained. This reconstruction is not a resurvey.',
    frameOrigin: 104, aftFrameEstimated: 131, foreFrameEstimated: 224,
    confidence: { ...root.userData.confidence, elevations: B_DECK_FRONT.evidence,
      geometry: 'Photographed plan footprints remain approximate; upper elevations use the study-specific scaled intervals, not uniform 2.8 m storeys.' },
    storeySpacingMetres: null, estimatedLevelOffsets: elevations, upperElevationEvidence: B_DECK_FRONT.evidence,
    interdeckStairs: 'Internal plan-symbol stairs remain unverified. Exterior B-front rung ladder follows the front elevation to the forward upper terrace, not the lower aft C boat floor.' };
  for (const level of accommodation.levels) {
    level.group.userData.floorAboveBaseline = 22.8 + level.data.y;
    level.group.userData.geometryConfidence = 'Photographed plan footprint and fittings estimated; study-specific upper elevations, not surveyed.';
    level.group.userData.elevationBasis = level.data.id === 'a' ? 'Printed A-deck 22.80 m BL'
      : 'Drawing-scaled estimate: A-to-B 2.8 m retained; B-to-C boat/services 2.5 m; B-to-forward upper terrace 4.7 m. Not printed dimensions.';
  }
  accommodation.setLevel('a'); accommodation.setCutaway(true); root.visible = false;
  return { ...accommodation, root, forwardHouse, setFullHeight: value => accommodation.setCutaway(!value) };
}
