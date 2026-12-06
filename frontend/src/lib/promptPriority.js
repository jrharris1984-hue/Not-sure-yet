import { isPromptMetadata } from "./promptMetadata";
import { bustShapePrompt } from "./physiqueControls";
import { gluteSizePrompt } from "@/lib/gluteControls";
import { expandPrompt } from "@/lib/promptMap";
import { implantVisualPrompt } from "@/lib/implantVisualScale";
import { wardrobeNudity } from "@/lib/wardrobeNudity";

export const PROMPT_BUDGET_WORDS = {
  sdxl: 150,
  zimage: 260,
  chroma: 330,
  krea2: 300,
  pony: 160,
  standard: 320,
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
      solo: "exactly o