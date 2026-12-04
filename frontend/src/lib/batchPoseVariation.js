export const POSE_FOCUS_OPTIONS = [
  { key: "standing", label: "Standing / model stance", pattern: /stand|portrait|editorial stance|power pose/i },
  { key: "seated", label: "Seated / lounge", pattern: /seat|sitting|chair|stool|ottoman|lounge|cushion/i },
  { key: "reclining", label: "Reclining / floor", pattern: /reclin|lying|lie down|floor|chaise|prone|supine|sideways/i },
  { key: "kneeling", label: "Kneeling / low pose", pattern: /kneel|squat|crouch|all fours|hands and knees/i },
  { key: "movement", label: "Walking / movement", pattern: /walk|movement|runway|dance|turn|stride|pivot/i },
  { key: "leaning", label: "Leaning / supported", pattern: /lean|wall|railing|window|supported|armchair/i },
  { key: "angles", label: "Profile / over-shoulder", pattern: /profile|over.?shoulder|reverse|back view|turned away/i },
];

export function matchesPoseFocus(value, selected = []) {
  if (!Array.isArray(selected) || selected.length === 0) return true;
  const option = POSE_FOCUS_OPTIONS.find(item => selected.includes(item.key));
  return POSE_FOCUS_OPTIONS.some(item => selected.includes(item.key) && item.pattern.test(String(value || "")));
}

import { sharedPoseGroups } from "@/lib/promptCatalog";

const normalize = value => String(value || "").replace(/\s+/g, " ").trim();

function seededStart(seed, size) {
  if (!size) return 0;
  return Math.abs(Math.trunc(Number(seed) || 0)) % size;
}

function singlePoseChoices(sections = []) {
  const poseSection = sections.find(section => section.key === "pose");
  const action = poseSection?.fields?.find(field => field.key === "action");
  if (!action) return [];
  const values = action.groups?.length
    ? action.groups.flatMap(group => group.options || [])
    : action.options || [];
  return [...new Set(values.map(normalize).filter(Boolean))].map(value => ({
    value,
    prompt: value,
    label: action.optionLabels?.[value] || value,
  }));
}

function sharedPoseChoices(count, promptCatalog) {
  return sharedPoseGroups(count, promptCatalog)
    .flatMap(group => group.poses || [])
    .map(pose => ({
      value: normalize(pose.prompt || pose.value),
      prompt: normalize(pose.prompt || pose.value),
      label: pose.label || pose.value,
    }))
    .filter(pose => pose.value);
}

export function batchPoseVariation({
  subjects = [],
  sections = [],
  promptCatalog,
  index = 0,
  seed = 0,
  poseFocus = [],
} = {}) {
  if (!subjects.length) return { subjects, pose: null };

  const count = subjects.length;
  const current = normalize(subjects[0]?.dna?.pose?.action);
  const source = count > 1
    ? sharedPoseChoices(count, promptCatalog)
    : singlePoseChoices(sections);
  const eligible = source.filter(choice => normalize(choice.value) !== current);
  const focused = eligible.filter(choice => matchesPoseFocus(`${choice.label} ${choice.value}`, poseFocus));
  const choices = poseFocus.length && focused.length ? focused : eligible;

  if (!choices.length) return { subjects, pose: null };

  const choice = choices[(seededStart(seed, choices.length) + index) % choices.length];
  const nextSubjects = subjects.map(subject => ({
    ...subject,
    dna: {
      ...(subject.dna || {}),
      pose: {
        ...(subject.dna?.pose || {}),
        action: choice.value,
        ...(count > 1 ? { distance: "wide shot" } : {}),
      },
    },
  }));

  return {
    subjects: nextSubjects,
    pose: choice,
  };
}
