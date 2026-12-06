export const QWEN_CAMERA_DEFAULTS = { azimuth: 'front view', elevation: 'eye-level shot', distance: 'close-up', denoise: 0.75, loraStrength: 0.9, sourceFraming: 'unknown' };
export const QWEN_CAMERA_PRESETS = {
  preserve: { label: 'Subtle camera change', distance: 'close-up', denoise: 0.75, loraStrength: 0.9 },
  full: { label: 'Full viewpoint change', distance: 'medium shot', denoise: 1, loraStrength: 0.9 },
};
export function cameraWarnings(camera) {
  const warnings = [];
  const crop = { 'close-up': 0, 'medium shot': 1, 'wide shot': 2 };
  if (camera.sourceFraming in crop && crop[camera.distance] > crop[camera.sourceFraming]) warnings.push('Wider framing than the source requires inventing unseen areas. Keep the source framing for a closer match.');
  if (/back|side/.test(camera.azimuth)) warnings.push('Side and rear views reveal unseen details. Identity, clothing and background may drift.');
  if (camera.denoise >= 0.95) warnings.push('Full reconstruction gives the camera more freedom, with more risk of changing the original image.');
  if (camera.denoise <= 0.65) warnings.push('High preservation can weaken or prevent the requested viewpoint change.');
  return warnings;
}
export const QWEN_CAMERA_OPTIONS = {
  azimuth: ['front view', 'front-right quarter view', 'right side view', 'back-right quarter view', 'back view', 'back-left quarter view', 'left side view', 'front-left quarter view'],
  elevation: ['low-angle shot', 'eye-level shot', 'elevated shot', 'high-angle shot'],
  distance: ['close-up', 'medium shot', 'wide shot'],
};
const BODY_TERMS = /\b(?:body proportions?|breasts?|bust|butt|glutes?|hips?|thighs?|waist|muscularity|muscle)\b/i;
const BODY_CHANGE = /\b(?:change|adjust|reshape|increase|decrease|enlarge|reduce|add|make|bigger|smaller|larger|thicker|wider|slimmer|narrower|rounder|curvier|more|less)\b/i;
const COVERAGE_TERMS = /\b(?:clothes|clothing|outfit|shirt|top|blouse|bra|panties|underwear|dress|skirt|pants|jeans|lingerie|coverage|nude|naked|topless|bottomless|undressed|bare breasts?)\b/i;
const COVERAGE_CHANGE = /\b(?:remove|take off|undress|strip|change|replace|add|put on|wear|expose|reveal|open|unbutton|unzip|pull down|pull aside|lift|make|nude|naked|topless|bottomless|lingerie only)\b/i;

export function qwenEditChangeScope(notes = '') {
  const text = String(notes || '');
  return {
    body: BODY_TERMS.test(text) && BODY_CHANGE.test(text),
    coverage: COVERAGE_TERMS.test(text) && COVERAGE_CHANGE.test(text),
  };
}

function preservation(notes = '', allowRequestedChanges = true) {
  const requested = allowRequestedChanges ? qwenEditChangeScope(notes) : { body: false, coverage: false };
  return 'Preserve the same person from image 1: facial identity, age and hairstyle'
    + (requested.body ? '' : ', body proportions')
    + (requested.coverage ? '' : ', exact clothing, clothing coverage and accessories')
    + '. Keep the original photographic appearance, lighting and environment. Do not borrow identity, clothing or background from another reference.';
}

export function qwenReferenceInstruction(variant, notes = '', camera = QWEN_CAMERA_DEFAULTS) {
  const direction = variant === 'pose'
    ? 'Make the person in image 1 do the pose of the person in image 2. Use image 2 only for body positioning, head tilt, gaze and framing. Keep the background of image 1; reconstruct only areas revealed by the new pose. '
    : `<sks> ${camera.azimuth} ${camera.elevation} ${camera.distance}. Change only the camera viewpoint. Keep the original body pose. `;
  // The camera-only workflow intentionally keeps clothing/body fixed; the pose
  // workflow allows an explicit additional direction to request those changes.
  return direction + preservation(notes, variant === 'pose') + (notes.trim() ? ` Additional direction: ${notes.trim()}` : '');
}
