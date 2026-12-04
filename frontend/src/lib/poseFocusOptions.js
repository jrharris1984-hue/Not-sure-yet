export const POSE_FOCUS_OPTIONS = [
  { key: "standing", label: "Standing / model stance", pattern: /stand|model stance|power pose/i },
  { key: "seated", label: "Seated / lounge", pattern: /seat|sitting|chair|stool|ottoman|lounge|cushion/i },
  { key: "reclining", label: "Reclining / floor", pattern: /reclin|lying|lie down|floor|chaise|prone|supine|sideways/i },
  { key: "kneeling", label: "Kneeling / low pose", pattern: /kneel|squat|crouch|all fours|hands and knees/i },
  { key: "movement", label: "Walking / movement", pattern: /walk|movement|runway|dance|turn|stride|pivot/i },
  { key: "leaning", label: "Leaning / supported", pattern: /lean|wall|railing|window|supported|armchair/i },
  { key: "angles", label: "Profile / over-shoulder", pattern: /profile|over.?shoulder|reverse|back view|turned away/i },
];

export function matchesPoseFocus(value, selected = []) {
  if (!Array.isArray(selected) || selected.length === 0) return true;
  return POSE_FOCUS_OPTIONS.some(item => selected.includes(item.key) && item.pattern.test(String(value || "")));
}

