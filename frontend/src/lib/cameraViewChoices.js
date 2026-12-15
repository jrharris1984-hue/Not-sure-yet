// Camera and subject choices are deliberately kept separate. A subject view
// describes where the person is facing; a camera view describes the camera's
// physical height, tilt, roll, and perspective. This prevents a prompt such as
// "rear three-quarter" from being reduced to an ambiguous "low angle".

const CAMERA_ANGLE_DEFINITIONS = {
  'eye-level': {
    label: 'Eye level · neutral',
    prompt: 'camera at the subject’s eye level; optical axis level and parallel to the ground; horizon level; neutral perspective',
  },
  'centered eye-level': {
    label: 'Eye level · centered',
    prompt: 'camera at the subject’s eye level, centered on the subject’s vertical axis; optical axis level; horizon level; balanced side margins',
  },
  low: {
    label: 'Low · controlled',
    prompt: 'camera below the subject’s eye line, tilted upward; keep the intended silhouette stable and avoid exaggerated wide-angle distortion',
  },
  high: {
    label: 'High · controlled',
    prompt: 'camera above the subject’s eye line, tilted downward; keep facial features and body proportions natural',
  },
  'foot level': {
    label: 'Foot level · upward',
    prompt: 'camera near the floor at foot level, tilted upward; keep the intended feet-to-head framing inside the image without cropping the feet',
  },
  dutch: {
    label: 'Dutch · subtle roll',
    prompt: 'camera rolled approximately 10 degrees around the lens axis with a deliberately slanted horizon; keep the subject upright and readable',
  },
  'birds-eye': {
    label: 'Bird’s-eye · steep down',
    prompt: 'camera high above the scene looking steeply downward; show the spatial layout and subject placement clearly',
  },
  'ground-level upward': {
    label: 'Ground level · upward',
    prompt: 'camera close to the floor at ground level, optical axis tilted upward; control foreground stretch and wide-angle distortion',
  },
  'ankle-level upward': {
    label: 'Ankle height · upward',
    prompt: 'camera at ankle height, angled upward toward the subject; keep both feet and the intended silhouette inside frame',
  },
  'knee-height upward': {
    label: 'Knee height · upward',
    prompt: 'camera at knee height, angled gently upward; preserve natural verticals and the complete intended frame',
  },
  'waist-height level': {
    label: 'Waist height · level',
    prompt: 'camera at waist height with a level optical axis; neutral mid-level perspective and controlled verticals',
  },
  'shoulder-height downward': {
    label: 'Shoulder height · down',
    prompt: 'camera at shoulder height or slightly above, angled gently downward; keep facial features and body proportions natural',
  },
  'overhead 45 degrees': {
    label: 'Overhead · 45°',
    prompt: 'camera approximately 45 degrees above the subject, looking downward; show face, shoulders, and spatial layout without becoming a flat lay',
  },
  'top-down flat lay': {
    label: 'Top-down · flat lay',
    prompt: 'camera directly overhead at 90 degrees to the surface; deliberate flat-lay composition with the subject arranged clearly within the frame',
  },
  'rear low upward': {
    label: 'Rear low · upward',
    prompt: 'camera behind the subject at a low height, angled upward; preserve the rear-facing orientation and full silhouette',
  },
  'rear high downward': {
    label: 'Rear high · downward',
    prompt: 'camera behind and above the subject, angled downward; preserve the rear-facing orientation and readable silhouette',
  },
  'side profile low upward': {
    label: 'Profile low · upward',
    prompt: 'camera beside the subject in true profile at a low height, angled upward; preserve the side profile and natural proportions',
  },
  'side profile high downward': {
    label: 'Profile high · downward',
    prompt: 'camera beside the subject in true profile from a high position, angled downward; preserve the side profile and readable outline',
  },
  'diagonal dutch low': {
    label: 'Dutch low · diagonal',
    prompt: 'camera below the subject with an approximately 10-degree diagonal roll and a slight upward tilt; intentional slanted horizon with controlled distortion',
  },
  'floor-level wide angle': {
    label: 'Floor level · wide',
    prompt: 'camera on the floor with a wide-angle lens and controlled upward tilt; keep near limbs proportional and avoid stretching',
  },
  'slightly high': {
    label: 'Slightly high · gentle down',
    prompt: 'camera slightly above eye level, angled gently downward; keep the perspective natural and the horizon nearly level',
  },
  'slightly low': {
    label: 'Slightly low · gentle up',
    prompt: 'camera slightly below eye level, angled gently upward; keep the perspective natural and the horizon nearly level',
  },
  'chest level': {
    label: 'Chest level · neutral',
    prompt: 'camera at chest height with a level optical axis; preserve a neutral perspective and level horizon',
  },
  'chest-height level': {
    label: 'Chest height · level',
    prompt: 'camera at the subject’s mid-chest height, optical axis level and parallel to the ground; neutral perspective',
  },
  'waist level': {
    label: 'Waist level · gentle up',
    prompt: 'camera at waist height, angled gently upward; keep vertical lines controlled and the subject’s proportions natural',
  },
  'waist-height upward': {
    label: 'Waist height · upward',
    prompt: 'camera at waist height with a deliberate, modest upward tilt; keep the full intended frame stable and avoid dramatic distortion',
  },
  'knee level': {
    label: 'Knee level · upward',
    prompt: 'camera at knee height, looking upward with a controlled tilt; keep the subject’s near limbs proportional',
  },
  'overhead diagonal': {
    label: 'Overhead · diagonal',
    prompt: 'camera above the subject at a diagonal downward angle, not directly overhead; preserve depth and readable body planes',
  },
  'high-angle 30 degrees': {
    label: 'High angle · 30°',
    prompt: 'camera approximately 30 degrees above the subject, tilted downward; retain natural facial proportions and a readable body outline',
  },
  'overhead 60 degrees': {
    label: 'Overhead · 60°',
    prompt: 'camera approximately 60 degrees above the subject, looking downward; preserve depth cues and keep the composition intentional rather than flat',
  },
  'top-down 90 degrees': {
    label: 'Top-down · 90°',
    prompt: 'camera directly overhead at a 90-degree angle to the ground; use a deliberate top-down composition with clear subject placement',
  },
  'dutch 10 degrees': {
    label: 'Dutch · 10° roll',
    prompt: 'camera rolled exactly about 10 degrees around the lens axis; horizon intentionally slanted while the subject remains readable and not tilted by perspective',
  },
  'dutch 20 degrees': {
    label: 'Dutch · 20° roll',
    prompt: 'camera rolled approximately 20 degrees around the lens axis; strong intentional diagonal horizon with controlled subject geometry',
  },
  'side-on eye-level': {
    label: 'Side-on · eye level',
    prompt: 'camera directly beside the subject at eye level with a level optical axis; true side-on viewpoint and level horizon',
  },
  'rear eye-level': {
    label: 'Rear · eye level',
    prompt: 'camera directly behind the subject at eye level with a level optical axis; preserve the rear-facing orientation and level horizon',
  },
};

// This remains the public name used by existing prompt-map and QC code.
// Keeping every shipped value here makes old saved scenarios render with the
// same stable key while gaining more exact wording.
export const EXTRA_CAMERA_ANGLES = Object.fromEntries(
  Object.entries(CAMERA_ANGLE_DEFINITIONS).map(([value, definition]) => [value, definition.prompt])
);
export const CAMERA_ANGLE_LABELS = Object.fromEntries(
  Object.entries(CAMERA_ANGLE_DEFINITIONS).map(([value, definition]) => [value, definition.label])
);
export const CAMERA_ANGLE_OPTIONS = Object.keys(CAMERA_ANGLE_DEFINITIONS);
export const CAMERA_ANGLE_GROUPS = [
  { name: 'Level & centered', options: ['eye-level', 'centered eye-level', 'chest level', 'chest-height level', 'waist-height level', 'side-on eye-level', 'rear eye-level'] },
  { name: 'Low & upward', options: ['slightly low', 'low', 'waist level', 'waist-height upward', 'knee level', 'knee-height upward', 'ankle-level upward', 'foot level', 'ground-level upward', 'floor-level wide angle'] },
  { name: 'High & overhead', options: ['slightly high', 'high', 'shoulder-height downward', 'high-angle 30 degrees', 'overhead diagonal', 'overhead 45 degrees', 'overhead 60 degrees', 'birds-eye', 'top-down flat lay', 'top-down 90 degrees'] },
  { name: 'Profile & rear', options: ['side profile low upward', 'side profile high downward', 'rear low upward', 'rear high downward'] },
  { name: 'Intentional roll', options: ['dutch', 'dutch 10 degrees', 'dutch 20 degrees', 'diagonal dutch low'] },
].map(group => ({ ...group, options: group.options.filter(value => CAMERA_ANGLE_OPTIONS.includes(value)) }));

export const CAMERA_COMPOSITION_PROMPTS = {
  'editorial full-length': 'full-length editorial composition; keep the head and both feet inside the frame with modest headroom and clean side margins',
  'environmental wide': 'environmental wide composition; include the subject and enough surrounding context to establish the location with balanced negative space',
  'portrait expression': 'portrait composition prioritizing the face and expression; preserve natural headroom and do not crop the eyes or chin',
  'three-quarter body': 'three-quarter body composition from head through mid-thigh; keep shoulders, hands, and the main gesture readable',
  'interaction clarity': 'multi-person composition; keep every adult visible, distinct, and at readable depth with unobstructed faces and hands',
  'group clarity': 'group composition with clear spacing and staggered depth; keep every face and each full silhouette readable',
  'hands detail': 'tight hand-detail composition; show the selected hands and the object or action clearly without an accidental crop',
  'face detail': 'tight facial-detail composition; keep both eyes and the expression sharp with natural headroom',
  'feet detail': 'low detail composition; show the intended feet and ankles plus the supporting surface clearly',
  'mirror composition': 'mirror composition; show the subject and one coherent reflection without duplicate people or conflicting horizons',
  'negative space left': 'editorial composition with intentional negative space on the left side for visual balance',
  'negative space right': 'editorial composition with intentional negative space on the right side for visual balance',
  'symmetrical centered': 'symmetrical centered composition; place the subject on the optical axis with a level horizon and balanced margins',
  'documentary candid': 'observational documentary composition; the camera feels present but not staged, while the subject and action remain clearly readable',
};
export const CAMERA_COMPOSITION_LABELS = {
  'editorial full-length': 'Editorial full-length',
  'environmental wide': 'Environmental wide',
  'portrait expression': 'Portrait · expression',
  'three-quarter body': 'Three-quarter body',
  'interaction clarity': 'Interaction · clear',
  'group clarity': 'Group · clear',
  'hands detail': 'Detail · hands',
  'face detail': 'Detail · face',
  'feet detail': 'Detail · feet',
  'mirror composition': 'Mirror composition',
  'negative space left': 'Negative space · left',
  'negative space right': 'Negative space · right',
  'symmetrical centered': 'Symmetrical · centered',
  'documentary candid': 'Documentary · candid',
};
export const CAMERA_COMPOSITION_OPTIONS = Object.keys(CAMERA_COMPOSITION_PROMPTS);
export const CAMERA_COMPOSITION_GROUPS = [
  { name: 'Coverage', options: ['editorial full-length', 'environmental wide', 'three-quarter body'] },
  { name: 'People & story', options: ['interaction clarity', 'group clarity', 'documentary candid', 'mirror composition'] },
  { name: 'Detail', options: ['portrait expression', 'face detail', 'hands detail', 'feet detail'] },
  { name: 'Graphic balance', options: ['symmetrical centered', 'negative space left', 'negative space right'] },
].map(group => ({ ...group, options: group.options.filter(value => CAMERA_COMPOSITION_OPTIONS.includes(value)) }));

export const EXTRA_SUBJECT_VIEWS = {
  'front left three-quarter': 'front three-quarter view from the subject’s left side',
  'front right three-quarter': 'front three-quarter view from the subject’s right side',
  'rear left three-quarter': 'rear three-quarter view from the subject’s left side',
  'rear right three-quarter': 'rear three-quarter view from the subject’s right side',
  'left profile': 'left-side profile view of the subject',
  'right profile': 'right-side profile view of the subject',
};
// Combined orbit viewpoints: horizontal position around the subject plus vertical elevation.
// These are descriptive camera directions, not guaranteed 3D camera coordinates.
const ORBIT_DIRECTIONS = {
  front: 'direct front view',
  'front left three-quarter': 'front three-quarter view from the subject’s left',
  'left profile': 'direct left-side profile',
  'rear left three-quarter': 'rear three-quarter view from the subject’s left',
  back: 'direct back view',
  'rear right three-quarter': 'rear three-quarter view from the subject’s right',
  'right profile': 'direct right-side profile',
  'front right three-quarter': 'front three-quarter view from the subject’s right',
};
const ORBIT_ELEVATIONS = {
  'from below': 'camera positioned below the subject, looking upward',
  'from above': 'camera positioned above the subject, looking downward',
  'at eye level': 'camera at the subject’s eye level',
  'from ground level': 'camera close to the ground, looking sharply upward',
  'from high overhead': 'camera high above the subject, looking steeply downward',
};
export const SPHERICAL_SUBJECT_VIEWS = Object.fromEntries(
  Object.entries(ORBIT_DIRECTIONS).flatMap(([direction, description]) =>
    Object.entries(ORBIT_ELEVATIONS).map(([elevation, camera]) => [
      `${direction} ${elevation}`,
      `${description}; ${camera}; preserve this exact subject orientation and camera elevation`,
    ])
  )
);

// Subject orientation takes precedence over framing and camera elevation.
export const rearSubjectView = value => /^(back|rear(?:\s|$)|over-shoulder)/i.test(String(value || '').trim());
export const subjectOrientationDirective = value => {
  const v = String(value || '').trim().toLowerCase();
  if (!v) return '';
  if (/^over-shoulder/.test(v)) return 'REQUIRED SUBJECT ORIENTATION: camera behind the subject with the back and shoulders toward the lens; the subject turns only the head to glance back over one shoulder; do not turn the torso into a frontal pose; ' + subjectViewPrompt(value);
  if (rearSubjectView(v)) return 'REQUIRED SUBJECT ORIENTATION: camera behind the subject, positioned to show the back of the head, shoulders and torso; subject facing away from the camera; do not rotate the body toward the viewer; ' + subjectViewPrompt(value);
  if (/^(left profile|right profile|profile)/.test(v)) return 'REQUIRED SUBJECT ORIENTATION: side profile, camera beside the subject, not a frontal portrait; ' + subjectViewPrompt(value);
  return '';
};
export const cameraViewPrompt = value => EXTRA_CAMERA_ANGLES[value] || (value ? `${value} camera angle` : '');
export const cameraCompositionPrompt = value => CAMERA_COMPOSITION_PROMPTS[value] || (value ? `${value} composition` : '');
export const subjectViewPrompt = value => SPHERICAL_SUBJECT_VIEWS[value] || EXTRA_SUBJECT_VIEWS[value] || value;
