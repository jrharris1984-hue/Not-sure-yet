import { isPromptMetadata } from "./promptMetadata";
import { bustShapePrompt } from "./physiqueControls";
import { gluteSizePrompt } from "@/lib/gluteControls";
import { expandPrompt } from "@/lib/promptMap";
import { MOSS_PROMPT_BUDGET_WORDS } from "./mossPromptProfile";
import { implantVisualPrompt } from "@/lib/implantVisualScale";
import { wardrobeNudity } from "@/lib/wardrobeNudity";
import { PHOTO_DETAIL, LIMB_DETAIL } from "./photographicGuidance";

export const PROMPT_BUDGET_WORDS = {
  sdxl: 150,
  zimage: 260,
  chroma: 330,
  krea2: 300,
  pony: 160,
  standard: 320,
  // MOSS supports long natural-language captions. Keep selected camera,
  // wardrobe, anatomy, and scenario clauses intact instead of applying the
  // smaller SD-family budget.
  moss: MOSS_PROMPT_BUDGET_WORDS,
  wan_t2v: 340,
};

const MUST_FIELDS = new Set([
  "identity.gender",
  "identity.age",
  "physique.body_type",
  "wardrobe.outfit_preset",
  "wardrobe.outfit_set",
  "wardrobe.exposure_direction",
  "pose.action",
  "pose.distance",
  "pose.angle",
  "pose.focus",
  "scenario.cast_size",
  "scenario.acts",
  "scenario.explicit_level",
  // These are independent visual controls. When the upper chest is exposed,
  // dropping one of them makes otherwise valid size/color/shape selections
  // appear to have no effect in the final image.
  "intimate.nipple_size",
  "intimate.nipple_shape",
  "intimate.areola_size",
  "intimate.areola_shape",
  "intimate.areola_color",
  "intimate.areola_detail",
]);

const IMPORTANT_FIELDS = new Set([
  "identity.ethnicity",
  "physique.height",
  "physique.curves",
  "physique.exaggeration",
  "physique.bust",
  "physique.bust_shape",
  "physique.bust_scale",
  "physique.implant_volume",
  "physique.butt",
  "physique.butt_scale",
  "physique.glute_shape",
  "physique.hips",
  "physique.hip_scale",
  "physique.waist",
  "physique.waist_scale",
  "physique.thighs",
  "physique.thigh_scale",
  "face.eye_shape",
  "face.eye_color",
  "face.expression",
  "hair.style",
  "hair.length",
  "hair.color",
  "skin.tone",
  "wardrobe.top",
  "wardrobe.bottom",
  "wardrobe.underwear",
  "wardrobe.footwear",
  "wardrobe.dress_style",
  "wardrobe.skirt_style",
  "wardrobe.garment_color",
  "wardrobe.heel_type",
  "wardrobe.hosiery_type",
  "wardrobe.hosiery_denier",
  "scene.environment",
  "lighting.source",
  "lighting.style",
  "lighting.mood",
  "lighting.signature",
  "camera.angle",
  "camera.position",
  "camera.composition",
  "camera.lens",
  "camera.aspect_ratio",
  "scenario.roleplay",
]);

const IMPORTANT_SECTIONS = new Set(["intimate", "kink", "watersports"]);
const DETAIL_ONLY_FIELDS = new Set([
  "intimate.grooming_density", "intimate.grooming_length", "intimate.grooming_color",
  "intimate.anatomy_symmetry", "intimate.anatomy_skin_tone", "intimate.perianal_skin_tone",
  "intimate.perianal_grooming", "intimate.skin_markings", "intimate.skin_texture_detail",
  "intimate.skin_pigmentation", "intimate.jewelry_material",
]);

const clean = (value) => String(value ?? "").replace(/\s+/g, " ").trim();
const normalize = (value) => clean(value).toLowerCase().replace(/[^a-z0-9%+.-]+/g, " ").replace(/\s+/g, " ").trim();
const humanize = (key) => String(key || "").replace(/_/g, " ").replace(/\b\w/g, (m) => m.toUpperCase());

const isMeaningful = (value, locked = false) => {
  if (Array.isArray(value)) return value.some((item) => isMeaningful(item, locked));
  if (value && typeof value === "object") return false;
  if (typeof value === "number") return locked ? Number.isFinite(value) : value > 0;
  if (typeof value === "boolean") return locked ? true : value;
  const normalized = normalize(value);
  return !!normalized && !["none", "default", "off", "n a", "null", "undefined"].includes(normalized);
};

const rawDisplay = (value) => Array.isArray(value)
  ? value.filter((item) => isMeaningful(item, true)).map(clean).join(" and ")
  : clean(value);

function literalRequirement(section, field, value, locked = false) {
  const display = rawDisplay(value);
  if (!display && display !== "0") return "";

  const key = `${section}.${field}`;
  if (key === "wardrobe.exposure_direction" || key === "wardrobe.outfit_set") return display;
  const numeric = Number(value);
  if (key === "physique.muscularity") {
    if (numeric > 85) return "highly muscular fitness physique";
    if (numeric > 60) return "athletic toned build";
    return locked ? "natural non-muscular build" : "";
  }
  if (key === "physique.curves") {
    if (numeric > 85) return "pronounced feminine curves";
    if (numeric > 60) return "curved feminine silhouette";
    if (numeric > 35) return "softly defined feminine curves";
    if (numeric > 0) return "subtle feminine curves";
    return locked ? "moderate natural curves" : "";
  }
  if (key === "physique.exaggeration") {
    if (numeric >= 85) return "hyper-exaggerated body proportions";
    if (numeric >= 65) return "dramatically exaggerated body proportions";
    if (numeric >= 40) return "enhanced body proportions";
    return locked ? "natural body proportions" : "";
  }
  if (key === "skin.glow") {
    if (numeric > 85) return "oiled glistening skin";
    if (numeric > 60) return "dewy glowing skin";
    return locked ? "natural non-glossy skin" : "";
  }
  if (key === "scenario.explicit_level") {
    if (numeric >= 85) return "extreme depraved XXX hardcore, uncensored graphic pornographic scene";
    if (numeric >= 65) return "hardcore explicit adult scene, uncensored NSFW";
    if (numeric > 20) return "explicit adult content, NSFW";
    return "";
  }
  if (key === "identity.age") return `${display}-year-old adult`;
  if (key === "identity.gender") return `${display} adult subject`;
  if (key === "scenario.cast_size") {
    const countMap = {
      solo: "exactly one adult subject",
      duo: "exactly two adult subjects",
      threesome: "exactly three adult subjects",
      foursome: "exactly four adult subjects",
      group: "multiple adult subjects",
      gangbang: "multiple adult subjects",
      orgy: "multiple adult subjects",
    };
    return countMap[normalize(display)] || `cast size: ${display}`;
  }
  if (key === "physique.body_type") return `${display} body type`;
  if (key === "physique.bust_shape") return bustShapePrompt(value);
  if (key === "physique.bust") return `${display} bust size`;
  if (key === "physique.butt_scale" && numeric > 100) return gluteSizePrompt(numeric);
  if (key === "physique.implant_volume") return implantVisualPrompt(numeric);
  if (section === "physique" && key.endsWith("_scale")) {
    const levels = {
      bust_scale: ["small bust", "moderate bust", "full bust", "very large bust", "extremely oversized bust"],
      butt_scale: ["small glutes", "moderate glutes", "full rounded glutes", "very large projected glutes", "extremely oversized projected glutes"],
      thigh_scale: ["slim thighs", "moderate thighs", "full thighs", "very thick thighs", "extremely thick thighs"],
      hip_scale: ["narrow hips", "moderate width hips", "wide hips", "very wide hips", "extremely wide hips"],
      waist_scale: ["very narrow waist", "narrow waist", "average width waist", "wide waist", "very wide waist"],
    };
    return levels[field]?.[Math.min(4, Math.floor(numeric / 20))] || "";
  }
  if (key === "physique.butt") return `${display} buttock size and shape`;
  if (key === "physique.hips") return `${display} hips`;
  if (key === "physique.thighs") return `${display} thighs`;
  if (key === "pose.action") return `${display} pose`;
  if (key === "pose.distance") return `${display} framing`;
  if (key === "pose.angle") return `${display} view`;
  if (key === "pose.focus") return `${display} composition focus`;
  if (key === "wardrobe.outfit_preset") return `${display} wardrobe`;
  if (key === "hair.color") return `${display} hair`;
  if (key === "hair.style") return `${display} hairstyle`;
  if (key === "hair.length") return `${display} hair length`;
  if (key === "scene.environment") return `${display} environment`;
  if (section === "lighting") return `${display} lighting`;
  if (key === "camera.position") return `${display} camera placement`;
  if (key === "camera.aspect_ratio") return `${display} aspect ratio`;
  return `${humanize(field)}: ${display}`;
}

function expandedTerms(section, field, value, raunch) {
  const values = Array.isArray(value) ? value : [value];
  const terms = [];
  if (section === 'pose' && field === 'distance' && value === 'full body') {
    terms.push(...['full-length photograph', 'full character visible head to feet', 'head-to-feet composition'].map(normalize));
  }
  values.filter((item) => isMeaningful(item, true)).forEach((item) => {
    if (typeof item === "number" || typeof item === "boolean") return;
    const expanded = clean(expandPrompt(section, field, item, { raunch }));
    if (!expanded) return;
    expanded.split(/,\s*/).forEach((part) => {
      const normalized = normalize(part);
      if (normalized.length >= 5) terms.push(normalized);
    });
  });
  return terms;
}

function fieldPriority(section, field, locked, footFocus = false) {
  const key = `${section}.${field}`;
  if (locked || MUST_FIELDS.has(key)) return "must";
  if (DETAIL_ONLY_FIELDS.has(key)) return "detail";
  if (IMPORTANT_FIELDS.has(key) || IMPORTANT_SECTIONS.has(section) || (footFocus && section === "feet")) return "important";
  return "detail";
}

function collectSubjectItems(dna = {}, {
  subjectLabel = "",
  fieldLocks = {},
  sectionLocks = {},
  raunch = false,
} = {}) {
  const items = [];
  // Coverage is a derived selection, but it must survive the same budget as
  // identity and the selected outfit. Do not emit the legacy numeric controls.
  const coverage = wardrobeNudity(dna.wardrobe).direction;
  const sections = { ...dna, ...(dna.wardrobe ? { wardrobe: { ...dna.wardrobe, exposure_direction: coverage } } : {}) };

  Object.entries(sections).forEach(([section, fields]) => {
    if (!fields || typeof fields !== "object" || Array.isArray(fields)) return;
    Object.entries(fields).forEach(([field, value]) => {
      if (isPromptMetadata(section, field)) return;
      if (section === "scenario" && ["cast_age_mode", "cast_age_gap", "cast_resemblance", "kink_level"].includes(field)) return;
      // The fine control replaces its older coarse chip in the compiler.
      const fineControl = { bust: "bust_scale", butt: "butt_scale", hips: "hip_scale", waist: "waist_scale", thighs: "thigh_scale" }[field];
      if (section === "physique" && ["bust", "bust_scale", "bust_shape"].includes(field) && Number(fields.implant_volume) > 0) return;
      if (section === "physique" && fineControl && Number(fields[fineControl]) > 0) return;
      if (section === "physique" && field === "bust_shape" && Number(fields.implant_volume) > 0) return;
      if (section === "wardrobe" && ["nudity_level", "nudity_outfit", "exposure_mode"].includes(field)) return;
      if (section === "wardrobe" && wardrobeNudity(fields).suppressClothing
        && ["outfit_set", "outfit_preset", "dress_style", "skirt_style", "top", "bottom", "underwear", "material", "garment_color", "garment_pattern", "fit", "state"].includes(field)) return;
      if (section === "wardrobe" && (fields.dress_style || fields.skirt_style) && field === "outfit_preset") return;
      if (section === "wardrobe" && fields.dress_style && ["top", "bottom"].includes(field)) return;
      if (section === "wardrobe" && fields.skirt_style && field === "bottom") return;
      const locked = !!sectionLocks?.[section] || !!fieldLocks?.[section]?.[field];
      if (!isMeaningful(value, locked)) return;

      const priority = fieldPriority(section, field, locked, dna.pose?.focus === "feet");
      const literal = literalRequirement(section, field, value, locked);
      if (!literal) return;
      const subjectPrefix = subjectLabel ? `Subject ${subjectLabel} ` : "";
      const phrase = `${subjectPrefix}${literal}`;
      const matchTerms = Array.from(new Set([
        normalize(phrase),
        normalize(literal),
        ...expandedTerms(section, field, value, raunch),
        ...(section === "wardrobe" && ["outfit_set", "exposure_direction"].includes(field)
          ? literal.split(/,\s*/).map(normalize).filter(term => term.length >= 5) : []),
      ].filter((term) => term && term.length >= 5)));

      items.push({
        key: subjectLabel ? `${subjectLabel}:${section}.${field}` : `${section}.${field}`,
        section,
        field,
        label: `${subjectPrefix}${humanize(field)}`.trim(),
        value: rawDisplay(value),
        phrase,
        matchTerms,
        priority,
        locked,
      });
    });
  });

  return items;
}

export function emptyPromptPriorityPlan() {
  return { mustMatch: [], important: [], detail: [], counts: { mustMatch: 0, important: 0, detail: 0 } };
}

export function buildPromptPriorityPlan({
  dna = {},
  subjects = [],
  isMulti = false,
  raunch = false,
  fieldLocks = {},
  sectionLocks = {},
} = {}) {
  let items = [];

  if (isMulti && Array.isArray(subjects) && subjects.length) {
    subjects.forEach((subject, index) => {
      items.push(...collectSubjectItems(subject?.dna || {}, {
        subjectLabel: subject?.label || String.fromCharCode(65 + index),
        fieldLocks: subject?.field_locks || (index === 0 ? fieldLocks : {}),
        sectionLocks,
        raunch,
      }));
    });
  } else {
    items = collectSubjectItems(dna, { fieldLocks, sectionLocks, raunch });
  }

  const byKey = new Map();
  items.forEach((item) => {
    if (!byKey.has(item.key)) byKey.set(item.key, item);
  });
  const unique = Array.from(byKey.values());
  const mustMatch = unique.filter((item) => item.priority === "must");
  const important = unique.filter((item) => item.priority === "important");
  const detail = unique.filter((item) => item.priority === "detail");

  return {
    mustMatch,
    important,
    detail,
    counts: {
      mustMatch: mustMatch.length,
      important: important.length,
      detail: detail.length,
    },
  };
}

export function requirementPresent(text, item) {
  const haystack = normalize(text);
  if (!haystack || !item) return false;
  return (item.matchTerms || []).some((term) => term && haystack.includes(term));
}

function clauseRank(clause, plan) {
  const normalized = normalize(clause);
  if (clause.includes(PHOTO_DETAIL) || clause.includes(LIMB_DETAIL)) return 0;
  if (/^(score \d|rating )/.test(normalized)) return -1;
  const matches = (item) => (item.matchTerms || []).some((term) => term && normalized.includes(term));
  if ((plan.mustMatch || []).some(matches)) return 0;
  if ((plan.important || []).some(matches)) return 1;
  return 2;
}

const wordCount = (value) => clean(value).split(/\s+/).filter(Boolean).length;

function fallbackSegments(plan) {
  return [
    ...(plan.mustMatch || []).map((item) => ({ text: item.phrase, rank: 0, source: item.key })),
    ...(plan.important || []).map((item) => ({ text: item.phrase, rank: 1, source: item.key })),
  ];
}

export function prioritizePrompt(basePositive = "", plan = emptyPromptPriorityPlan(), family = "standard", options = {}) {
  const budgetWords = Number(options.budgetWords || PROMPT_BUDGET_WORDS[family] || PROMPT_BUDGET_WORDS.standard);
  const extraLead = Array.isArray(options.extraLead) ? options.extraLead : [options.extraLead].filter(Boolean);
  const preserveOrder = !!options.preserveOrder;
  // Treat semicolon-delimited directives as independent clauses too. Several
  // compilers use semicolons for guard instructions and photographic guidance;
  // keeping them attached to the preceding comma clause can drop the entire
  // trailing directive when a model-family word budget is applied. Protect the
  // two shared photographic clauses because their internal punctuation is part
  // of the exact guidance text and must remain intact.
  const protectedPositive = clean(basePositive)
    .replaceAll(PHOTO_DETAIL, "__PHOTO_DETAIL_CLAUSE__")
    .replaceAll(LIMB_DETAIL, "__LIMB_DETAIL_CLAUSE__");
  const restoreProtected = text => String(text)
    .replaceAll("__PHOTO_DETAIL_CLAUSE__", PHOTO_DETAIL)
    .replaceAll("__LIMB_DETAIL_CLAUSE__", LIMB_DETAIL);
  const baseSegments = protectedPositive.split(/[,;]\s*/).filter(Boolean).map((text, index) => ({
    text: restoreProtected(text),
    rank: clauseRank(restoreProtected(text), plan),
    index,
  }));

  const presentBase = new Set();
  [...(plan.mustMatch || []), ...(plan.important || [])].forEach((item) => {
    if (requirementPresent(basePositive, item)) presentBase.add(item.key);
  });

  const fallbacks = fallbackSegments(plan).filter((segment) => !presentBase.has(segment.source));
  const mustFallbacks = fallbacks.filter((segment) => segment.rank === 0);
  const importantFallbacks = fallbacks.filter((segment) => segment.rank === 1);
  const segments = (
    preserveOrder
      ? [
          ...extraLead.filter(Boolean).map((text, index) => ({ text: clean(text), rank: -1, index: -1000 + index })),
          ...mustFallbacks.map((segment, index) => ({ ...segment, index: -500 + index })),
          ...baseSegments,
          ...importantFallbacks.map((segment, index) => ({ ...segment, index: 10000 + index })),
        ]
      : [
          ...extraLead.filter(Boolean).map((text, index) => ({ text: clean(text), rank: -1, index: -1000 + index })),
          ...baseSegments,
          ...fallbacks.map((segment, index) => ({ ...segment, index: 10000 + index })),
        ].sort((a, b) => (a.rank - b.rank) || (a.index - b.index))
  ).filter((segment) => segment.text);

  const seen = new Set();
  const kept = [];
  const omitted = [];
  let usedWords = 0;

  segments.forEach((segment) => {
    const key = normalize(segment.text);
    if (!key || seen.has(key)) return;
    seen.add(key);
    const segmentWords = wordCount(segment.text);
    if (segment.rank <= 0 || usedWords + segmentWords <= budgetWords) {
      kept.push(segment.text);
      usedWords += segmentWords;
    } else {
      omitted.push(segment.text);
    }
  });

  const positive = kept.join(", ");
  const droppedClauses = [...(plan.important || []), ...(plan.detail || [])]
    .filter((item) => !requirementPresent(positive, item))
    .map((item) => ({
      key: item.key,
      label: item.label,
      value: item.value,
      priority: item.priority,
    }));

  return {
    positive,
    droppedClauses,
    promptBudget: budgetWords,
    promptWords: usedWords,
    omittedClauseCount: omitted.length,
  };
}
