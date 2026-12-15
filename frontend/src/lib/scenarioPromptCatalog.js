// Reusable, non-character prompt choices distilled from the supplied scenario
// packs.  The source files contain lots of identity and scene-specific prose;
// only repeated location, lighting, camera placement, framing, and neutral
// activity language belongs in the shared library.

const choice = (value, label, keywords, group) => ({ value, label, keywords, group });

export const SCENARIO_ENVIRONMENT_CHOICES = [
  choice('Tokyo apartment', 'Tokyo apartment', 'small Tokyo apartment, tatami floor, shoji screens, lived-in domestic detail', 'Scenario locations'),
  choice('Prague apartment bathroom', 'Prague apartment bathroom', 'small Prague apartment bathroom, white tile, deep tub, cool morning atmosphere', 'Scenario locations'),
  choice('haveli interior', 'Haveli interior', 'ornate haveli interior with carved stone, traditional architectural detail, quiet courtyard character', 'Scenario locations'),
  choice('spa sauna', 'Spa sauna', 'quiet spa sauna with warm wood, gentle steam, and clean uncluttered lines', 'Scenario locations'),
  choice('cottage bedroom', 'Cottage bedroom', 'cozy cottage bedroom with natural textiles, soft daylight, and a lived-in rural feel', 'Scenario locations'),
  choice('hotel bathroom', 'Hotel bathroom', 'upscale hotel bathroom with polished stone, large mirror, and controlled practical lighting', 'Scenario locations'),
  choice('mirror studio', 'Mirror studio', 'studio set with a full-height mirror, clean floor, and room for a complete reflection', 'Scenario locations'),
  choice('beach cabana', 'Beach cabana', 'shaded beach cabana with textured fabric, pale sand, and late-afternoon coastal light', 'Scenario locations'),
  choice('gym studio', 'Gym studio', 'bright gym studio with mirror wall, clean training floor, and visible architectural depth', 'Scenario locations'),
  choice('poolside at night', 'Poolside at night', 'poolside at night with reflective water, practical lights, and controlled dark surroundings', 'Scenario locations'),
  choice('LA lounge', 'LA lounge', 'stylish Los Angeles lounge with low furniture, textured surfaces, and warm practical lamps', 'Scenario locations'),
  choice('theatre dressing room', 'Theatre dressing room', 'theatre dressing room with vanity bulbs, costume rails, mirrors, and backstage texture', 'Scenario locations'),
  choice('glass shower', 'Glass shower', 'glass shower enclosure with visible steam, clean tile, and controlled reflections', 'Scenario locations'),
  choice('patio', 'Patio', 'private patio with open-air depth, simple furniture, and natural late-day light', 'Scenario locations'),
  choice('office desk', 'Office desk', 'organized office desk with chair, work surface, and enough room to establish the surrounding space', 'Scenario locations'),
  choice('rooftop terrace', 'Rooftop terrace', 'rooftop terrace with open skyline, architectural edge, and dusk atmosphere', 'Scenario locations'),
  choice('stone courtyard', 'Stone courtyard', 'stone courtyard with carved architectural surfaces and warm reflected daylight', 'Scenario locations'),
];

export const SCENARIO_ENVIRONMENT_PROMPTS = Object.fromEntries(
  SCENARIO_ENVIRONMENT_CHOICES.map(option => [option.value, option.keywords])
);

export const SCENARIO_LIGHTING_SIGNATURE_CHOICES = [
  choice('warm dusk light', 'Warm dusk', 'warm dusk light with a soft amber-to-blue transition and gentle contrast', 'Scenario lighting'),
  choice('warm vanity light', 'Warm vanity', 'warm vanity bulbs with soft frontal fill and subtle falloff into the room', 'Scenario lighting'),
  choice('cold morning window light', 'Cold morning window', 'cold morning window light, cool directional illumination with quiet shadow detail', 'Scenario lighting'),
  choice('soft window light', 'Soft window light', 'soft diffused window light with gentle directional modeling and natural skin tone', 'Scenario lighting'),
  choice('cold window light', 'Cold window light', 'cool window light with restrained contrast and a pale daylight atmosphere', 'Scenario lighting'),
  choice('warm courtyard light', 'Warm courtyard', 'warm courtyard light bouncing off stone surfaces with soft directional shadows', 'Scenario lighting'),
  choice('warm evening practical light', 'Warm evening practicals', 'warm evening practical lights with localized pools of illumination and gentle ambient falloff', 'Scenario lighting'),
  choice('warm bulb light', 'Warm bulbs', 'warm exposed-bulb practical lighting with soft pools and controlled background falloff', 'Scenario lighting'),
  choice('warm overhead light', 'Warm overhead', 'warm overhead practical light with a softly defined downward direction', 'Scenario lighting'),
  choice('warm bar light', 'Warm bar light', 'warm bar practicals with localized highlights and a darker surrounding room', 'Scenario lighting'),
  choice('warm chandelier light', 'Warm chandelier', 'warm chandelier light with layered highlights and a softly illuminated interior', 'Scenario lighting'),
  choice('warm lamp light', 'Warm lamp', 'warm lamp light from one practical source with gentle shadow falloff', 'Scenario lighting'),
  choice('warm lantern light', 'Warm lantern', 'warm lantern light with a small localized glow and soft surrounding darkness', 'Scenario lighting'),
  choice('warm mirror light', 'Warm mirror light', 'warm mirror-side practical lighting with even facial fill and visible room reflections', 'Scenario lighting'),
  choice('neon sign spill', 'Neon sign spill', 'colored neon sign spill crossing the scene with controlled cyan and magenta reflections', 'Scenario lighting'),
  choice('cool fluorescent bathroom light', 'Cool fluorescent bathroom', 'cool overhead bathroom fluorescents with clean neutral surfaces and restrained contrast', 'Scenario lighting'),
  choice('overcast skylight', 'Overcast skylight', 'large overcast skylight with soft shadow edges and even cool daylight', 'Scenario lighting'),
  choice('hard noon sun', 'Hard noon sun', 'hard overhead noon sun with crisp contact shadows and bright, controlled highlights', 'Scenario lighting'),
];

export const SCENARIO_LIGHTING_SIGNATURE_PROMPTS = Object.fromEntries(
  SCENARIO_LIGHTING_SIGNATURE_CHOICES.map(option => [option.value, option.keywords])
);

export const CAMERA_POSITION_CHOICES = [
  choice('from the foot of the bed', 'Foot of bed', 'camera positioned at the foot of the bed, aligned with the bed centerline, enough distance for the intended frame', 'Room placement'),
  choice('from the side of the bed', 'Side of bed', 'camera positioned beside the bed, parallel to its long edge, preserving the room depth', 'Room placement'),
  choice('from the headboard', 'Headboard', 'camera positioned near the headboard looking down the length of the bed, with the subject and surrounding context readable', 'Room placement'),
  choice('through a doorway', 'Through doorway', 'camera positioned outside the doorway, using the door frame as a natural foreground layer without obstructing the subject', 'Layered viewpoints'),
  choice('through a mirror', 'Through mirror', 'camera positioned for a coherent mirror view with one subject and one consistent reflection', 'Layered viewpoints'),
  choice('over the shoulder', 'Over the shoulder', 'camera placed behind the nearer shoulder, using it as a foreground anchor while keeping the subject of interest readable', 'Layered viewpoints'),
  choice('from the floor up', 'From floor level', 'camera placed near the floor and aimed upward, with controlled foreground stretch and complete intended framing', 'Height-specific placement'),
  choice('from directly above', 'Directly above', 'camera positioned directly above the subject on the vertical centerline, creating a deliberate top-down layout', 'Height-specific placement'),
  choice('from the corner', 'From the corner', 'camera positioned in a room corner to show two converging walls and establish spatial depth', 'Room placement'),
  choice('through glass', 'Through glass', 'camera positioned behind a clean glass surface, preserving a readable subject and controlled reflections', 'Layered viewpoints'),
  choice('through a window frame', 'Through window frame', 'camera positioned outside or beside a window, using the frame as a deliberate foreground border without covering the subject', 'Layered viewpoints'),
  choice('centered on the set', 'Centered on set', 'camera centered on the set axis with balanced side margins and a level architectural horizon', 'Centered placement'),
  choice('parallel to the subject', 'Parallel to subject', 'camera sensor plane parallel to the subject’s main plane, minimizing perspective skew and keeping verticals controlled', 'Centered placement'),
  choice('from the end of a chaise', 'End of chaise', 'camera positioned at the end of the chaise, aligned with its length and far enough back to keep the intended body framing', 'Furniture placement'),
  choice('from the edge of the pool', 'Pool edge', 'camera positioned at the pool edge with the waterline used as a clean compositional reference', 'Outdoor placement'),
];

export const CAMERA_POSITION_PROMPTS = Object.fromEntries(
  CAMERA_POSITION_CHOICES.map(option => [option.value, option.keywords])
);

export const SCENARIO_POSE_DISTANCE_CHOICES = [
  choice('full body with margin', 'Full body · margin', 'full-body framing from head to feet with modest headroom, clean side margins, and no accidental crop', 'Precision framing'),
  choice('head to knee', 'Head to knee', 'head-to-knee framing with both knees fully visible and enough room for the pose to read', 'Precision framing'),
  choice('head to waist', 'Head to waist', 'head-to-waist framing with shoulders, hands, and the upper-body gesture fully readable', 'Precision framing'),
  choice('waist to knee', 'Waist to knee', 'waist-to-knee crop with the selected lower-body gesture centered and no awkward joint crop', 'Precision framing'),
  choice('head and shoulders', 'Head and shoulders', 'head-and-shoulders portrait crop with natural headroom and both shoulders inside frame', 'Portrait framing'),
  choice('chest up', 'Chest up', 'chest-up portrait crop with the face, shoulders, and upper chest clearly readable', 'Portrait framing'),
  choice('cowboy shot', 'Cowboy shot', 'mid-thigh-up cowboy framing with hands and facial expression visible', 'Portrait framing'),
  choice('wide environmental', 'Wide environmental', 'wide environmental framing with the complete subject and enough location context to establish the set', 'Environmental framing'),
  choice('full bleed', 'Full bleed', 'subject fills the frame edge-to-edge while preserving the requested orientation and avoiding accidental limb crops', 'Environmental framing'),
  choice('loose crop', 'Loose crop', 'loose framing with generous breathing room around the subject and visible environmental context', 'Environmental framing'),
  choice('tight crop', 'Tight crop', 'tight intentional crop around the selected subject area, with clean edges and no accidental cut through a joint', 'Detail framing'),
  choice('across the room', 'Across the room', 'camera placed across the room with the subject readable inside the full environment and natural spatial scale', 'Environmental framing'),
];

export const SCENARIO_POSE_DISTANCE_PROMPTS = Object.fromEntries(
  SCENARIO_POSE_DISTANCE_CHOICES.map(option => [option.value, option.keywords])
);

export const SCENARIO_POSE_ACTION_GROUPS = [
  {
    name: 'Scenario-neutral actions',
    options: [
      'standing side by side',
      'seated facing camera',
      'reclining on a bed',
      'seated on a chaise',
      'standing at a window',
      'adjusting a robe',
      'posing beside a mirror',
      'walking through a doorway',
      'sitting on a stone step',
      'relaxing beside the pool',
    ],
  },
];

export const SCENARIO_POSE_ACTION_PROMPTS = {
  'standing side by side': 'standing side by side with balanced spacing, relaxed shoulders, and both complete silhouettes visible',
  'seated facing camera': 'seated facing the camera with a stable upright posture, relaxed hands, and the chair or surface supporting the pose',
  'reclining on a bed': 'reclining on a bed with the upper body supported, legs arranged naturally, and the bed surface clearly grounding the pose',
  'seated on a chaise': 'seated on a chaise with the torso supported, legs arranged comfortably, and the chaise line visible in the composition',
  'standing at a window': 'standing beside a window with one hand near the sill, body angled toward the light, and a relaxed natural posture',
  'adjusting a robe': 'adjusting a robe lapel with one hand while the other arm rests naturally, a candid getting-ready gesture',
  'posing beside a mirror': 'posing beside a full-height mirror with the subject and one coherent reflection clearly separated',
  'walking through a doorway': 'walking through a doorway mid-step with one hand lightly near the frame and a natural forward stride',
  'sitting on a stone step': 'sitting on a stone step with elbows relaxed near the knees and the step clearly visible beneath the subject',
  'relaxing beside the pool': 'relaxing beside the pool with a grounded seated or reclined posture and the waterline visible as context',
};

// These are appended to the sentence-led Scene Frame controls.  They are
// intentionally generic so they remain useful with any character, wardrobe,
// or cast pairing.
export const SCENARIO_FRAME_OPTIONS = {
  custom_setting: [
    choice('Tokyo apartment', 'Tokyo apartment', 'small Tokyo apartment with tatami floor and shoji screens', 'Scenario locations'),
    choice('Prague apartment bathroom', 'Prague apartment bathroom', 'small Prague apartment bathroom with white tile, deep tub, and cool morning atmosphere', 'Scenario locations'),
    choice('haveli interior', 'Haveli interior', 'ornate haveli interior with carved stone and quiet courtyard character', 'Scenario locations'),
    choice('spa sauna', 'Spa sauna', 'quiet spa sauna with warm wood and gentle steam', 'Scenario locations'),
    choice('cottage bedroom', 'Cottage bedroom', 'cozy cottage bedroom with natural textiles and soft daylight', 'Scenario locations'),
    choice('hotel bathroom', 'Hotel bathroom', 'upscale hotel bathroom with polished stone and a large mirror', 'Scenario locations'),
    choice('mirror studio', 'Mirror studio', 'studio set with a full-height mirror and enough floor space for a complete reflection', 'Scenario locations'),
    choice('beach cabana', 'Beach cabana', 'shaded beach cabana with textured fabric, pale sand, and late-afternoon coastal light', 'Scenario locations'),
    choice('gym studio', 'Gym studio', 'bright gym studio with mirror wall and clean training floor', 'Scenario locations'),
    choice('poolside at night', 'Poolside at night', 'poolside at night with reflective water and practical lights', 'Scenario locations'),
    choice('LA lounge', 'LA lounge', 'stylish Los Angeles lounge with low furniture and warm practical lamps', 'Scenario locations'),
    choice('theatre dressing room', 'Theatre dressing room', 'theatre dressing room with vanity bulbs, mirrors, costume rails, and backstage texture', 'Scenario locations'),
    choice('glass shower', 'Glass shower', 'glass shower enclosure with visible steam, clean tile, and controlled reflections', 'Scenario locations'),
    choice('patio', 'Patio', 'private patio with open-air depth, simple furniture, and late-day light', 'Scenario locations'),
    choice('office desk', 'Office desk', 'organized office desk with chair, work surface, and surrounding room context', 'Scenario locations'),
    choice('rooftop terrace', 'Rooftop terrace', 'rooftop terrace with open skyline and dusk atmosphere', 'Scenario locations'),
    choice('stone courtyard', 'Stone courtyard', 'stone courtyard with carved architectural surfaces and warm reflected daylight', 'Scenario locations'),
  ],
  custom_activity: [
    choice('getting ready at a vanity', 'Getting ready at a vanity', 'getting ready at a vanity, shoulders angled toward the mirror, one hand near the face', 'Scenario-neutral actions'),
    choice('standing at a window', 'Standing at a window', 'standing beside a window, body angled toward the natural light', 'Scenario-neutral actions'),
    choice('reclining on a bed', 'Reclining on a bed', 'reclining on a bed with the upper body supported and the surrounding room readable', 'Scenario-neutral actions'),
    choice('seated on a chaise', 'Seated on a chaise', 'seated on a chaise with the furniture line visible and the posture comfortably supported', 'Scenario-neutral actions'),
    choice('walking through a doorway', 'Walking through a doorway', 'walking through a doorway mid-step with a natural stride', 'Scenario-neutral actions'),
    choice('adjusting a robe', 'Adjusting a robe', 'adjusting a robe lapel as a candid getting-ready gesture', 'Scenario-neutral actions'),
    choice('standing beneath a glass shower', 'Standing beneath a glass shower', 'standing beneath a glass shower with steam and tile reflections controlled', 'Scenario-neutral actions'),
    choice('sitting on a stone step', 'Sitting on a stone step', 'sitting on a stone step with the supporting surface clearly visible', 'Scenario-neutral actions'),
    choice('standing on a rooftop', 'Standing on a rooftop', 'standing on a rooftop terrace with the skyline establishing the location', 'Scenario-neutral actions'),
    choice('relaxing beside the pool', 'Relaxing beside the pool', 'relaxing beside the pool with the waterline visible as context', 'Scenario-neutral actions'),
    choice('posing beside a mirror', 'Posing beside a mirror', 'posing beside a full-height mirror with one coherent reflection', 'Scenario-neutral actions'),
    choice('seated at a desk', 'Seated at a desk', 'seated at a desk with the work surface and surrounding office context visible', 'Scenario-neutral actions'),
    choice('walking across the room', 'Walking across the room', 'walking across the room at a natural pace, captured mid-stride', 'Scenario-neutral actions'),
  ],
  custom_contact: [
    choice('full-length with margin', 'Full-length · margin', 'full-length framing with the head and both feet inside the frame, modest headroom, and clean side margins', 'Precision framing'),
    choice('head to knee', 'Head to knee', 'head-to-knee framing with both knees fully visible and the pose readable', 'Precision framing'),
    choice('head to waist', 'Head to waist', 'head-to-waist framing with shoulders, hands, and the upper-body gesture readable', 'Precision framing'),
    choice('environmental wide', 'Environmental wide', 'wide environmental composition with enough surrounding context to establish the location', 'Precision framing'),
    choice('low wide full-length', 'Low wide full-length', 'low wide full-length composition with the complete figure visible, controlled foreground stretch, and both feet inside frame', 'Precision framing'),
    choice('side-on full-length', 'Side-on full-length', 'true side-on full-length composition with a level horizon and the complete silhouette visible', 'Precision framing'),
    choice('rear full-length', 'Rear full-length', 'rear-facing full-length composition with the complete silhouette and level verticals visible', 'Precision framing'),
    choice('through doorway', 'Through doorway', 'camera framed through a doorway with the frame as a deliberate foreground layer', 'Layered viewpoints'),
    choice('through glass', 'Through glass', 'camera framed through clean glass with controlled reflections and a readable subject', 'Layered viewpoints'),
    choice('mirror composition', 'Mirror composition', 'mirror composition with one subject and one coherent reflection, no duplicate people', 'Layered viewpoints'),
    choice('hands and object', 'Hands and object', 'tight detail framing on the selected hands and the object or task they are handling', 'Detail'),
    choice('feet and floor', 'Feet and floor', 'low detail framing showing the intended feet, ankles, and supporting floor surface clearly', 'Detail'),
  ],
  custom_mood: [
    choice('warm dusk', 'Warm dusk', 'warm dusk atmosphere with gentle amber contrast', 'Scenario atmosphere'),
    choice('cold morning', 'Cold morning', 'quiet cold-morning atmosphere with pale directional daylight', 'Scenario atmosphere'),
    choice('soft window light', 'Soft window light', 'soft window-lit atmosphere with gentle shadow edges', 'Scenario atmosphere'),
    choice('warm vanity light', 'Warm vanity light', 'warm vanity-lit atmosphere with practical bulbs visible in the room', 'Scenario atmosphere'),
    choice('warm courtyard light', 'Warm courtyard light', 'warm reflected courtyard light with soft architectural shadows', 'Scenario atmosphere'),
    choice('quiet editorial', 'Quiet editorial', 'quiet editorial mood, composed and intentional without theatrical exaggeration', 'Scenario atmosphere'),
    choice('documentary candid', 'Documentary candid', 'observational documentary mood, present but not staged', 'Scenario atmosphere'),
    choice('neon night', 'Neon night', 'neon-night mood with controlled colored reflections and readable skin tones', 'Scenario atmosphere'),
    choice('humid spa atmosphere', 'Humid spa', 'humid spa atmosphere with gentle steam and softened contrast', 'Scenario atmosphere'),
    choice('golden late afternoon', 'Golden late afternoon', 'golden late-afternoon atmosphere with warm directional light and long soft shadows', 'Scenario atmosphere'),
  ],
};

