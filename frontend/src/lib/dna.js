import { INTIMATE_EXTRA_FIELDS, intimateAppearancePrompt } from './intimateAppearance';
import { physiqueDetailPrompt, PHYSIQUE_DETAIL_KEYS } from './physiqueDetails';
import { physiqueScalePrompt } from './physiqueScalePrompts';
import {EXTRA_CAMERA_ANGLES,EXTRA_SUBJECT_VIEWS,SPHERICAL_SUBJECT_VIEWS,subjectOrientationDirective} from './cameraViewChoices';
import {layerVisible} from './wardrobeLayerOverrides';
import characterVibeOptions from './characterVibeOptions.json';
import { expandEverydayWardrobe } from './everydayWardrobe';
import { HERITAGE_OUTFIT_GROUP, heritagePhotoOutfit } from './heritageStyling';
import { NATURAL_POOLS, NATURAL_RANGES, enforcePhotoConsistency, preserveSubjectLocks } from './photoConsistency';
import {SIMPLE_COVERAGE_OPTIONS} from './simpleCoverage';
import { catalogSelection } from './promptCatalog';
import { ageAppearancePrompt, resolveAgeSkin } from './ageAppearance';
import { HERITAGE_GROUPS, HERITAGE_LABELS, HERITAGE_PROFILES, heritageLabel } from "./heritageProfiles";
import { ADDITIONAL_OUTFIT_GROUPS, OUTFIT_SET_LABELS, LAYERED_OUTFIT_GROUP, SET_LINGERIE_GROUPS } from "./completeOutfitSets";
import { WARDROBE_CATEGORY_GROUPS, WARDROBE_ITEM_LABELS } from "./wardrobeCatalog";
import { resolveWardrobeMode } from "./wardrobeMode";
import { bustShapePrompt, regionalPhysiquePrompt } from "./physiqueControls";
import { PHOTOGRAPHY_POSE_GROUPS } from "@/lib/photographyPoses";
import { GLUTE_SIZE_MAX, gluteSizePrompt } from "@/lib/gluteControls";
// DNA schema + prompt builder + randomizer
import { expandPrompt } from "@/lib/promptMap";
import { implantVisualPrompt } from "@/lib/implantVisualScale";
import { wardrobeNudity } from "@/lib/wardrobeNudity";

const uniqueOptionGroups = groups => {
  const result = [];
  const byName = new Map();
  const seen = new Set();
  groups.forEach(group => {
    let merged = byName.get(group.name);
    if (!merged) {
      merged = {name:group.name, options:[]};
      byName.set(group.name, merged);
      result.push(merged);
    }
    group.options.forEach(option => {
      if (seen.has(option)) return;
      seen.add(option);
      merged.options.push(option);
    });
  });
  return result;
};

export const SECTIONS = [
  {
    key: "identity",
    title: "Identity",
    fields: [
      { key: "gender", type: "chips", label: "Gender", options: ["female", "male", "non-binary", "androgynous"] },
      { key: "presentation", type: "chips", label: "Presentation", help: "Optional visual presentation cue. This does not change the selected gender.", options: ["feminine-presenting", "masculine-presenting", "androgynous-presenting", "softly feminine", "boldly feminine", "softly masculine", "gender-neutral styling"] },
      { key: "age", type: "slider", label: "Age (adult)", min: 18, max: 80, step: 1, defaultValue: 30, help: "Changing age updates skin texture automatically. New images use age-specific facial detail; hair color and cosmetic finishes stay separate." },
      { key: "ethnicity", type: "chips", label: "Ethnicity", groups: HERITAGE_GROUPS, optionLabels: HERITAGE_LABELS },
      { key: "archetype", type: "chips", label: "Character vibe (optional)", help: "Choose a personality or mood, or leave this blank. Boudoir & portrait choices describe presence only. Older themed presets may also suggest styling.", optionLabels: Object.fromEntries(characterVibeOptions.map(option=>[option.value,option.label])), groups: [
        { name: "Boudoir & portrait", options: characterVibeOptions.map(option=>option.value) },
        { name: "Everyday", options: ["girl next door", "athlete", "artist", "socialite", "scholar"] },
        { name: "Professional & leadership", options: ["creative director", "entrepreneur", "executive", "diplomat", "researcher", "educator", "physician", "architect", "attorney", "journalist", "mentor"] },
        { name: "Creative & cultural", options: ["photographer", "fashion designer", "dancer", "musician", "painter", "novelist", "filmmaker", "chef", "stylist", "curator", "ceramic artist"] },
        { name: "Adventure & athletics", options: ["endurance athlete", "climber", "martial artist", "equestrian", "surfer", "mountaineer", "explorer", "outdoor guide", "runner", "swimmer"] },
        { name: "Personality & presence", options: ["warm and approachable", "witty and observant", "analytical and composed", "quietly confident", "charismatic and expressive", "optimistic and energetic", "rebellious and independent", "thoughtful and reserved", "curious and adventurous", "calm and grounded"] },
        { name: "Royal & cinematic", options: ["queen", "Bollywood princess", "Indian royal", "Arabian princess", "desert queen", "regal heroine"] },
        { name: "Fantasy & action", options: ["warrior", "pirate", "superheroine", "sorceress", "space explorer"] },
        { name: "Style", options: ["femme fatale", "cyberpunk", "goth", "cottagecore", "vintage starlet"] },
      ] },
      { key: "name", type: "text", label: "Name" },
      { key: