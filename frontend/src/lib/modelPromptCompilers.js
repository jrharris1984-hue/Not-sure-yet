import {cameraViewPrompt,subjectViewPrompt,subjectOrientationDirective,rearSubjectView} from './cameraViewChoices';
import { normalizePromptStyle } from "./promptModelAliases";
import { composeMossPrompt } from "./mossPromptProfile";
import { protectModelPromptOrder } from "./modelPromptOrder";
import { buildSceneReview } from './sceneReview';
import { buildSceneNarrative } from "./sceneNarrative";
import { preserveWardrobeLayerGuidance } from './wardrobeLayers';
import { preserveUnderneathLayers, resolveUnderneathComponents } from "./underneathLayer";
import { normalizeAnatomyDetails } from "./anatomyDetailControls";
import { resolveCastPoses } from './castPoseResolution';
import { buildSelectionManifest } from './selectionPromptAudit';
import { heritagePrompt } from "./heritageProfiles";
import { ageAppearancePrompt } from './ageAppearance';
import { buildCompactNarrative } from './compactNarrative';
import { resolveWardrobeMode } from "./wardrobeMode";
import { catalogSections, catalogDna, catalogSelection, catalogControl, customCatalogPrompt, customCatalogRecipe, getPromptCatalog, applyCatalogRules } from "./promptCatalog";
import { applyPhotographicGuidance } from "./photographicGuidance";
import { resolveBuilderControls, sliderPromptSignature } from "./builderControlResolution";
import { footVisibility } from './footVisibility';
import { resolvePhysiqueControls, bustShapePrompt, photographicPrompt, regionalPhysiquePrompt } from "./physiqueControls";
import { preserveGeneralSelections, subjectPromptText } from "./selectionFidelity";
import { applyCastAppearance, castAppearancePrompt } from "./castAppearance";
import { photographyPosePrompt } from "@/lib/photographyPoses";
import { breastShapePrompt } from "@/lib/breastControls";
import { gluteSizePrompt, gluteShapePrompt } from "@/lib/gluteControls";
import { SECTIONS, buildPrompts, buildMultiVenicePrompts, buildChromaPrompts, buildMultiChromaPrompts, selfStreamContinuityCue, selectedSectionPrompt } from "@/lib/dna";
import { buildPonyPrompts, buildMultiPonyPrompts } from "@/lib/ponyPrompts";
import { buildPromptPriorityPlan, emptyPromptPriorityPlan, prioritizePrompt, requirementPresent } from "@/lib/promptPriority";
import { implantVisualPrompt } from "@/lib/implantVisualScale";
import { wardrobeNudity, withCoveragePrompt } from "@/lib/wardrobeNudity";
import { physiqueDetailPrompt } from "@/lib/physiqueDetails";
import { qwenEditChangeScope } from "./qwenReferenceEdit";

const ZIMAGE_NEGATIVE = [
  "low quality, blurry, out of focus, jpeg artifacts, oversharpened",
  "bad anatomy, deformed body, extra limbs, missing limbs, disconnected limbs",
  "split torso, disconnected pelvis, twisted joints, impossible pose",
  "duplicated anatomy, duplicated genitals, multiple openings, misplaced anatomy",
  "malformed hands, extra fingers, fused fingers",
  "malformed feet, extra feet, missing feet, extra toes, missing toes, fused toes",
  "finger-like toes, hand-like feet, oversized toe pads, cropped feet",
  "extreme fisheye distortion, impossible perspective, body filling entire frame",
  "asymmetric face, crossed eyes, plastic skin, waxy skin",
  "duplicate person, unintended person, text, watermark, logo",
  "underage, child, teen, minor",
].join(", ");

const WAN_NEGATIVE = [
  "flicker, jitter, temporal inconsistency, frame warping",
  "identity drift, face drift, body morphing, anatomy distortion",
  "extra limbs, duplicate person, sudden scene change",
  "unrequested wardrobe change, camera teleport, frozen motion",
  "text, watermark, logo, low quality",
].join(", ");

const clean = (value) => String(value || "").replace(/\s+/g, " ").trim();

const basePrompts = ({ dna, subjects, isMulti, raunch }) => (
  isMulti ? buildMultiVenicePrompts(subjects || [], { raunch }) : buildPrompts(dna || {}, { raunch })
);

const lower = (value) => clean(value).toLowerCase();
const arrayValue = (value) => Array.isArray(value) ? value.filter(Boolean) : (value ? [value] : []);
const withPhysiqueDetails = (prompts, targets = []) => {
  const details=targets.map((subject,index)=>{
    const phrase=physiqueDetailPrompt(subject?.dna?.physique || {});
    if(!phrase)return '';
    const label=targets.length>1?(subject?.label||String.fromCharCode(65+index)):'';
    return `${label?`Subject ${label} `:''}selected physique shape details: ${phrase}.`;
  }).filter(Boolean).join(' ');
  return details?{...prompts,positive:[prompts.positive,details].filter(Boolean).join(' ')}:prompts;
};


const chromaProgressiveScale = (value, noun, levels, max=100, axis='size') => {
  const n = Math.max(0, Math.min(max, Math.round(Number(value) || 0)));
  if (!n) return "";
  const step = Math.min(levels.length - 1, Math.max(0, Math.ceil(n / max * levels.length) - 1));
  return `${levels[step]} ${noun} (${axis} intensity ${n}/${max})`;
};

function hasDetailedBodyScale(dna = {}) {
  const ph = dna.physique || {};
  return ["bust_scale", "butt_scale", "hip_scale", "thigh_scale", "waist_scale"]
   