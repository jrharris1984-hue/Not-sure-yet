import StudioMoreActions from '@/components/StudioMoreActions';
import GenerationPresetPicker from '@/components/GenerationPresetPicker';
import CreationWorkbench, { workflowControls } from '@/components/CreationWorkbench';
import StudioPreviewMedia from '@/components/StudioPreviewMedia';
import useTabPreference from '@/hooks/useTabPreference';
import StudioGenerationBar from '@/components/StudioGenerationBar';
import StudioRenderReveal from '@/components/StudioRenderReveal';
import {prepareStudioSurprise} from '@/lib/studioGeneration';
import {useComfyWs} from '@/hooks/useComfyWs';
import RelatedFootControls from '@/components/RelatedFootControls';
import {footAppearanceSection,footDestination,scopedFootEdit} from '@/lib/footControlPlacement';
import CreationSectionHeader from '@/components/CreationSectionHeader';
import { workflowPromptPolicy, builderLoraFields, generationPromptFields, promptLanguageLead } from '@/lib/workflowPromptPolicy';
import { mossWorkflowSettings } from "@/lib/mossWorkflowSettings";
import RandomizerSuites from '@/components/RandomizerSuites';
import GuidedCharacterPreview from '@/components/GuidedCharacterPreview';
import { applyCustomRandomizer } from '@/lib/customRandomizers';
import { randomizePhotoSubjects } from '@/lib/photoRandomizer';
import { photoCastIssues, coherePhotoCast, preserveSubjectLocks } from '@/lib/photoConsistency';
import LearningHistoryPanel from '@/components/LearningHistoryPanel';
import SceneReviewPanel from '@/components/SceneReviewPanel';
import WorkspaceTools from '@/components/WorkspaceTools';
import useWorkspaceOffsets from '@/hooks/useWorkspaceOffsets';
import SelectedDetailsDrawer from '@/components/SelectedDetailsDrawer';
import WorkspacePreviewLayout from '@/components/WorkspacePreviewLayout';
import WorkspaceRenderStatus from '@/components/WorkspaceRenderStatus';
import EditorPanelBoundary from '@/components/EditorPanelBoundary';
import DesktopDnaEditor from '@/components/DesktopDnaEditor';
import DesignCategoryNavigation from '@/components/DesignCategoryNavigation';
import './BuilderDesign.css';
import './StudioSurfaces.css';
import './CreationExperience.css';
import { useBuilderRenderPolling } from '@/hooks/useBuilderRenderPolling';
import { useBuilderPromptFormatSettings } from '@/hooks/useBuilderPromptFormatSettings';
import { selectSharedCastPose, editCastPose, sharedCastPose } from '@/lib/castPoseResolution';
import { galleryIsVideo } from '@/lib/galleryBrowse';
import SelectionPromptAudit from '@/components/SelectionPromptAudit';
import CastPoseOptions from "@/components/CastPoseOptions";
import { WebPromptResearchOptions } from "@/components/WebPromptResearch";
import { builderSectionLayout, builderSectionValue, builderSectionChange } from "@/lib/builderSectionLayout";
import { confirmPermanentDelete } from "@/lib/permanentDeleteConfirmation";
import { applyScenarioSelection } from "@/lib/scenarioSelection";
import { catalogSections, usePromptCatalog } from "@/lib/promptCatalog";
import VideoModeLinks from "@/components/VideoModeLinks";
import Studio3VideoTimeline from "@/components/Studio3VideoTimeline";
import RandomSceneControls from "@/components/RandomSceneControls";
import {useOllamaPrompt} from "@/lib/useOllamaPrompt";
import PromptFormatControl from "@/components/PromptFormatControl";
import { randomSceneSubjects } from "@/lib/randomScenes";
import { IMAGE_TOOL_KINDS } from "@/components/HomeImageTools";
import QwenReferenceControls from "@/components/QwenReferenceControls";
import { QWEN_CAMERA_DEFAULTS, qwenReferenceInstruction } from "@/lib/qwenReferenceEdit";
import { assembleFinalPrompts } from "@/lib/finalPromptAssembly";
import FinalPromptSummary from "@/components/FinalPromptSummary";
import VariationInstruction from "@/components/VariationInstruction";
import { resolveBuilderControls } from "@/lib/builderControlResolution";
import CreationOutputControls from "@/components/CreationOutputControls";
import CreateSetupSummary from "@/components/CreateSetupSummary";
import CreateSectionFinder from "@/components/CreateSectionFinder";
import CreateRenderOutcome from "@/components/CreateRenderOutcome";
import ReviewEditBanner from "@/components/ReviewEditBanner";
import CharacterHistoryControls from "@/components/CharacterHistoryControls";
import PinnedSectionControls from "@/components/PinnedSectionControls";
import { usePinnedSections } from "@/hooks/usePinnedSections";
import { createSectionsForStep } from "@/lib/createJourney";
import { useCharacterHistory } from "@/hooks/useCharacterHistory";
import { publishStudioAssistantContext } from "@/lib/studioAssistantContext";
import StudioModePicker from "@/components/StudioModePicker";
import { createStagesForStudio } from "@/lib/createJourney";
import { useCreateShellState } from "@/hooks/useCreateShellState";
import { useBuilderSessionState } from "@/hooks/useBuilderSessionState";
import { useEffect, useMemo, useRef, useState } from "react";
import { useParams, useNavigate, useLocation, Link } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Save, Shuffle, Download, Upload, Loader2, Play, ChevronLeft, ChevronRight, Camera, Sparkles, ChevronDown, ImagePlus, X, RotateCcw, SlidersHorizontal, ShieldCheck, AlertTriangle, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { endpoints } from "@/lib/api";
import { mediaUrl } from "@/lib/media";
import { buildMediaSubjects } from "@/lib/mediaLibraryImport";
import { applyCastAppearance, editCastSubjectDna, CAST_AGE_OPTIONS, CAST_RESEMBLANCE_OPTIONS } from "@/lib/castAppearance";
import {
  SECTIONS as BASE_SECTIONS, DEFAULT_DNA,
  randomizeDna, randomizeSection, resetSection, createHeritageCharacterVariation,
  phaseOfSection,
  MAX_SUBJECTS, makeSubject, subjectsFromCharacter, subjectLabel,
  expectedSubjectCount, seedSubjectFromPairing,
  HERITAGE_CASTS,
} from "@/lib/dna";
import { compileModelPrompts, resolvePromptCompiler } from "@/lib/modelPromptCompilers";
import { mossWorkflowPromptTriggers } from "@/lib/mossPromptProfile";
import { batchSeed } from "@/lib/batchSeeds";
import { batchPoseVariation } from "@/lib/batchPoseVariation";
import { batchCameraVariation } from "@/lib/batchCameraVariation";
import { photoshootRunPending } from "@/components/SmartPhotoshootProgress";
import { resolvePhotoshootPreset, smartPhotoshootVariation } from "@/lib/batchSmartPhotoshoot";
import useSmartPhotoshootPlan from "@/hooks/useSmartPhotoshootPlan";
import BatchVariationControl from "@/components/BatchVariationControl";
import { resolveReferenceNotes, translatePlainLanguage } from "@/lib/plainLanguagePrompt";
import { analyzePromptQuality } from "@/lib/promptQuality";
import ImageSourceFlow from "@/components/ImageSourceFlow";
import PromptPreview from "@/components/PromptPreview";
import AiAssistBar from "@/components/AiAssistBar";
import PresetsMenu from "@/components/PresetsMenu";
import LikenessLoraPanel, { likenessOverrides, likenessTriggerText } from "@/components/LikenessLoraPanel";
import LivePreview from "@/components/LivePreview";
import TagInput from "@/components/TagInput";
import GroupedSectionRail from "@/components/GroupedSectionRail";
import DnaAtAGlance from "@/components/DnaAtAGlance";
import MobileStudioFlow, {
  SIMPLE_FIELD_KEYS,
  mobileStudioStepForSection,
} from "@/components/MobileStudioFlow";
import MobileCreateReview from "@/components/MobileCreateReview";
import PromptAlignmentCard from "@/components/PromptAlignmentCard";
import PoseAssistPanel from "@/components/PoseAssistPanel";
import MobileRenderResult from "@/components/MobileRenderResult";
import SubjectSwitcher from "@/components/SubjectSwitcher";
import ChromaControls from "@/components/ChromaControls";
import UniversalLoraPicker from "@/components/UniversalLoraPicker";
import RenderRecipeSelector from "@/components/RenderRecipeSelector";
import SmartSetupPanel from "@/components/SmartSetupPanel";
import { getRenderRecipe, recipeFamily, renderRecipeStyle } from "@/lib/renderRecipes";
import { useCompiledPromptReset } from "@/lib/useCompiledPromptReset";
import { builderCatalogWorkflows } from "@/lib/workflowCatalog";
import { readBuilderDraft, writeBuilderDraft, clearBuilderDraft } from "@/lib/builderDraft";
import { STUDIO_PROFILES, applyStudioPreset, normalizeStudioMode } from "@/lib/studioProfiles";
import { buildSameCharacterPoseInstruction, DEFAULT_POSE_LOCKS, SAME_CHARACTER_POSES } from "@/lib/sameCharacterPose";
import { DEFAULT_REFERENCE_STRENGTHS, REFERENCE_RECIPES, preservationStrengthInstruction, referenceStudioSummary } from "@/lib/referenceStudio";
import { Flame } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

async function downloadRenderImage(url, filename = "render.png") {
  try {
    const response = await fetch(url, { mode: "cors" });
    const blob = await response.blob();
    const objectUrl = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = objectUrl;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(objectUrl);
    toast.success("Downloaded");
  } catch {
    window.open(url, "_blank", "noopener");
    toast.message("Opened image in a new tab");
  }
}

const REPAIR_TARGETS = [
  ["face", "Face"],
  ["hands", "Hands & fingers"],
  ["feet", "Feet & toes"],
  ["anatomy", "Body anatomy"],
  ["skin", "Natural skin texture"],
  ["sharpness", "Focus & sharpness"],
  ["lighting", "Lighting & exposure"],
  ["artifacts", "Artifacts & noise"],
];

const RENDER_TERMINAL = new Set(["done", "failed", "offline", "cancelled"]);
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitForQueuedRender(queueId, onUpdate) {
  for (let attempt = 0; attempt < 240; attempt += 1) {
    const render = await endpoints.pollRender(queueId);
    if (onUpdate) onUpdate(render);
    if (RENDER_TERMINAL.has(render.status)) return render;
    await wait(2500);
  }
  throw new Error("Render timed out while waiting for ComfyUI.");
}

const SCENE_DIRECTOR_FIELDS = {
  "custom_scene_frame.custom_setting": ["custom_scene_frame", "custom_setting", "Setting"],
  "custom_scene_frame.custom_cast": ["custom_scene_frame", "custom_cast", "Cast"],
  "custom_scene_frame.custom_activity": ["custom_scene_frame", "custom_activity", "Action"],
  "custom_scene_frame.custom_stage": ["custom_scene_frame", "custom_stage", "Moment"],
  "custom_scene_frame.custom_worn": ["custom_scene_frame", "custom_worn", "Scene outfit"],
  "custom_scene_frame.custom_contact": ["custom_scene_frame", "custom_contact", "Framing focus"],
  "custom_scene_frame.custom_mood": ["custom_scene_frame", "custom_mood", "Mood"],
  "pose.action": ["pose", "action", "Pose"],
  "pose.angle": ["pose", "angle", "View"],
  "pose.distance": ["pose", "distance", "Framing"],
  "camera.angle": ["camera", "angle", "Camera angle"],
  "camera.composition": ["camera", "composition", "Shot intent"],
  "lighting.source": ["lighting", "source", "Lighting"],
  "lighting.style": ["lighting", "style", "Light quality"],
};
function fieldOptionValues(field) {
  return [...(field?.options || []), ...(field?.groups || []).flatMap(group => group.options || [])]
    .map(option => typeof option === "string" ? option : option.value).filter(Boolean);
}
function sceneIdeaSelections(sections, selections = {}) {
  return Object.entries(SCENE_DIRECTOR_FIELDS).flatMap(([key, [sectionKey, fieldKey, label]]) => {
    const value = selections[key];
    if (!value) return [];
    const section = sections.find(item => item.key === sectionKey);
    const field = section?.fields?.find(item => item.key === fieldKey);
    const option = field?.options?.find(item => item.value === value);
    const groupOption = field?.groups?.flatMap(group => group.options || []).find(item => (typeof item === "string" ? item : item.value) === value);
    return [{ label, value: option?.label || (typeof groupOption === "string" ? groupOption : groupOption?.label) || value }];
  });
}

export default function Builder({ studio = "standard", imageToolId = "" }) {
  const promptCatalog = usePromptCatalog();
  const SECTIONS = useMemo(() => {
    const sections = builderSectionLayout(catalogSections(BASE_SECTIONS, promptCatalog));
    const scenario = sections.find(section => section.key === "scenario");
    return scenario ? [scenario, ...sections.filter(section => section.key !== "scenario")] : sections;
  }, [promptCatalog]);
  const { id, section: sectionParam } = useParams();
  const isNew = !id;
  const nav = useNavigate();
  const location = useLocation();
  const requestedStudioMode = new URLSearchParams(location.search).get("mode");
  const studioMode = normalizeStudioMode(requestedStudioMode || studio);
  const studioProfile = STUDIO_PROFILES[studioMode];
  const studioSteps = useMemo(() => createStagesForStudio(studioMode), [studioMode]);
  const draftId = imageToolId ? `image-tool:${imageToolId}` : (id || null);
  const qc = useQueryClient();
  const galleryImportApplied = useRef(false);
  const imageToolApplied = useRef(false);
  const mediaLibraryImportApplied = useRef(false);
  const draftHydrated = useRef(false);
  const [requestedDetail, setRequestedDetail] = useState(null);
  const [sceneIdeas, setSceneIdeas] = useState([]);
  const [sceneIdeaBusy, setSceneIdeaBusy] = useState(false);
  const [castAgeDrafts, setCastAgeDrafts] = useState({});
  const [draftStatus, setDraftStatus] = useState("");
  const [smartBatchOptions, setSmartBatchOptions] = useState({
    pose: true,
    camera: true,
    framing: true,
    expression: false,
  });
  const [smartBatchPreset, setSmartBatchPreset] = useState("editorial");
  const [smartBatchStrength, setSmartBatchStrength] = useState("balanced");
  const activeIdx = Math.max(0, SECTIONS.findIndex((s) => s.key === sectionParam));
  const activeSection = SECTIONS[activeIdx].key;
  const basePath = isNew ? "/character/new" : `/character/${id}`;
  const studioSearch = studioMode === "standard" ? "" : `?mode=${encodeURIComponent(studioMode)}`;
  const sectionUrl = (key) => `${basePath}/s/${key}${studioSearch}`;
  const sectionEntryDirection = useRef(null);
  const goSection = (key) => {sectionEntryDirection.current=null;nav(sectionUrl(key));};
  const advanceSection = direction => {const next=SECTIONS[activeIdx+direction];if(!next)return;sectionEntryDirection.current={section:next.key,direction};nav(sectionUrl(next.key));};
  const changeStudioMode = (nextMode) => {
    const normalized = normalizeStudioMode(nextMode);
    const params = new URLSearchParams(location.search);
    if (normalized === "standard") params.delete("mode");
    else params.set("mode", normalized);
    setSpecialtyTab(0);
    setQuickReview(false);
    nav({ pathname: location.pathname, search: params.toString() ? `?${params.toString()}` : "" }, { replace: true });
  };

  const {
    mobileStudioStep, setMobileStudioStep,
    experienceMode, changeExperienceMode,
    mobileStudioMode, setMobileStudioMode, mobileSheets, setMobileSheets,
    mobileToolsGroup, setMobileToolsGroup, sheetViewport,
    desktopQuickMode, setDesktopQuickMode, specialtyTab, setSpecialtyTab,
    quickReview, setQuickReview, activeMobileStudioIndex,
    reviewEditing, beginReviewEdit, returnToReview,
    openMobileStudioStep, moveMobileStudioStep, changeMobileStudioMode,
  } = useCreateShellState({ activeSection, studioSteps, nav, sectionUrl });

  const openMobileAdvancedStudio = (group = "overview") => {
    setMobileStudioMode("advanced");
    setMobileStudioStep("create");
    if (sheetViewport) {
      setMobileToolsGroup(group);
      setMobileSheets(false);
    }
    window.requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: "auto" }));
  };

  const {
    editorHydrated, setEditorHydrated, mediaImportSummary, setMediaImportSummary,
    name, setName, subjects, setSubjects, activeSubjectId, setActiveSubjectId,
    locks, setLocks, collapsed, setCollapsed, tags, setTags, raunch, setRaunch,
    promptLanguage, setPromptLanguage, promptOverride, setPromptOverride,
    promptFormat, setPromptFormat, promptFormatTouched, changePromptFormat,
    plainLanguage, setPlainLanguage, negativePromptOverride, setNegativePromptOverride,
    improvingPrompt, setImprovingPrompt, aiPromptSuggestion, setAiPromptSuggestion,
    dispatching, setDispatching, activeRender, setActiveRender, renderCount, setRenderCount,
    batchSeedMode, setBatchSeedMode, batchRenders, setBatchRenders,
    selectedBatchRenderId, setSelectedBatchRenderId, postRenderBusy, setPostRenderBusy,
    randomProfile, setRandomProfile, workflowId, setWorkflowId, loraOverrides, setLoraOverrides,
    selectedLora, setSelectedLora, secondaryLora, setSecondaryLora, showSecondLora, setShowSecondLora,
    referenceImage, setReferenceImage, sourceRenderId, setSourceRenderId,
    referencePreview, setReferencePreview, referenceUploading, setReferenceUploading,
    variationPrompt, setVariationPrompt, variationDenoise, setVariationDenoise,
    faceStrength, setFaceStrength, faceIdV2Strength, setFaceIdV2Strength,
    editInstruction, setEditInstruction, editMode, setEditMode, qwenCamera, setQwenCamera,
    qwenReferenceNotes, setQwenReferenceNotes, bodyAdjustRegion, setBodyAdjustRegion,
    bodyAdjustAmount, setBodyAdjustAmount, poseTarget, setPoseTarget, poseNotes, setPoseNotes,
    poseLocks, setPoseLocks, referenceStudioView, setReferenceStudioView,
    referenceRecipe, setReferenceRecipe, referenceStrengths, setReferenceStrengths,
    poseReferenceImage, setPoseReferenceImage, poseReferencePreview, setPoseReferencePreview,
    poseReferenceUploading, setPoseReferenceUploading, poseReferenceAnalysis, setPoseReferenceAnalysis,
    analyzingPoseReference, setAnalyzingPoseReference, preserveUnmentioned, setPreserveUnmentioned,
    enhancingEdit, setEnhancingEdit, repairTargets, setRepairTargets,
    repairInstruction, setRepairInstruction, repairStrength, setRepairStrength,
    repairAnalysis, setRepairAnalysis, analyzingRepair, setAnalyzingRepair,
    videoInstruction, setVideoInstruction, videoFrames, setVideoFrames, videoFps, setVideoFps,
    videoWidth, setVideoWidth, videoHeight, setVideoHeight, qualityTier, setQualityTier,
    poseAssistEnabled, setPoseAssistEnabled, poseAssistStrength, setPoseAssistStrength,
    poseAssistPolish, setPoseAssistPolish, poseAssistStage, setPoseAssistStage,
    installingPoseAssist, setInstallingPoseAssist, galleryRecipeMode, setGalleryRecipeMode,
    enhancingVideo, setEnhancingVideo, analyzingVideoImage, setAnalyzingVideoImage,
    videoImageAnalysis, setVideoImageAnalysis, chromaSettings, setChromaSettings, restoreDraft,
  } = useBuilderSessionState({ studio: studioMode, queryClient: qc });

  const restoreBatchDraft = draft => {
    if (!draft) return;
    setSmartBatchOptions({
      pose: true, camera: true, framing: true, expression: false,
      ...(draft.smartBatchOptions || {}),
      poseFocus: Array.isArray(draft.smartBatchOptions?.poseFocus) ? draft.smartBatchOptions.poseFocus : [],
    });
    setSmartBatchPreset(draft.smartBatchPreset || "editorial");
    setSmartBatchStrength(draft.smartBatchStrength || "balanced");
  };

  useEffect(() => {
    if (!isNew || draftHydrated.current) return;
    const draft = readBuilderDraft(draftId);
    restoreDraft(draft);
    restoreBatchDraft(draft);
    // References are transient edit-session state. A fresh Builder route must
    // never resurrect a Gallery/source image just because Qwen was used before.
    setReferenceImage(null);
    setReferencePreview("");
    setSourceRenderId(null);
    draftHydrated.current = true;
    setEditorHydrated(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isNew]);

  useEffect(() => {
    const incoming = location.state?.mediaLibraryTraits;
    if (!incoming || mediaLibraryImportApplied.current || !editorHydrated) return;
    mediaLibraryImportApplied.current = true;

    const { subjects: restoredSubjects, mapped, notes } = buildMediaSubjects(incoming);
    const restored = restoredSubjects[0];
    setSubjects(restoredSubjects);
    setActiveSubjectId(restored.id);
    setName(`Media Study - ${incoming.sourceName || "Untitled"}`);
    setTags(Array.isArray(incoming.generalTags) ? incoming.generalTags : []);
    setPlainLanguage(notes.join("\n"));
    const importSummary = { sourceName: incoming.sourceName || "Media Library image", mapped, notes };
    setMediaImportSummary(importSummary);
    const existingDraft = readBuilderDraft(draftId) || {};
    writeBuilderDraft(draftId, {
      ...existingDraft,
      name: `Media Study - ${incoming.sourceName || "Untitled"}`,
      subjects: restoredSubjects,
      activeSubjectId: restored.id,
      tags: Array.isArray(incoming.generalTags) ? incoming.generalTags : [],
      plainLanguage: notes.join("\n"),
      mediaImportSummary: importSummary,
    });
    setPromptOverride("");
    setNegativePromptOverride("");
    setMobileStudioStep("start");
    toast.success("Media Library traits loaded into Studio");
    nav("/character/new/s/identity", { replace: true, state: null });
  }, [draftId, editorHydrated, location.state, nav, setActiveSubjectId, setMediaImportSummary, setMobileStudioStep, setName, setNegativePromptOverride, setPlainLanguage, setPromptOverride, setSubjects, setTags]);

  const { data: workflows = [], isLoading: workflowsLoading } = useQuery({ queryKey: ["workflows"], queryFn: endpoints.listWorkflows });
  const { data: poseAssistStatus } = useQuery({
    queryKey: ["pose-assist-status"],
    queryFn: endpoints.poseAssistStatus,
    enabled: poseAssistEnabled,
    refetchInterval: poseAssistEnabled ? 15000 : false,
  });
  const studioLive = useComfyWs(activeRender?.id, {enabled:!!activeRender && ['queued','pending','running','processing'].includes(activeRender.status)});
  const dispatchInFlight = useRef(false);
  const [studioModeBindings,setStudioModeBindings]=useTabPreference('ultra:studio-mode-workflows',{});
  const selectedWorkflowForStatus = workflows.find((workflow) => workflow.id === workflowId);
  const kreaStatusEnabled = selectedWorkflowForStatus?.prompt_style === "krea2";
  const { data: krea2Status } = useQuery({
    queryKey: ["krea2-status"],
    queryFn: endpoints.krea2Status,
    enabled: kreaStatusEnabled,
    refetchInterval: kreaStatusEnabled ? 15000 : false,
  });
  const { data: settings } = useQuery({ queryKey: ["settings"], queryFn: endpoints.settings });
  const customPhotoshootPresets = useMemo(() => settings?.custom_photoshoot_presets || [], [settings?.custom_photoshoot_presets]);

  const saveCustomPhotoshootPreset = async (preset) => {
    const next = [
      ...customPhotoshootPresets.filter(item => item.key !== preset.key),
      preset,
    ];
    const updated = await endpoints.updateSettings({ custom_photoshoot_presets: next });
    qc.setQueryData(["settings"], updated);
    toast.success("Photoshoot preset saved");
  };

  const deleteCustomPhotoshootPreset = async (key) => {
    const next = customPhotoshootPresets.filter(item => item.key !== key);
    const updated = await endpoints.updateSettings({ custom_photoshoot_presets: next });
    qc.setQueryData(["settings"], updated);
    toast.success("Photoshoot preset deleted");
  };
  useBuilderPromptFormatSettings(settings, promptFormatTouched, setPromptFormat);
  const selectableWorkflows = useMemo(
    () => builderCatalogWorkflows(workflows, settings?.default_workflow_id, workflowId, imageToolId ? [] : settings?.builder_hidden_workflow_ids, !!galleryRecipeMode || !!location.state?.renderRecipe).filter(workflow => !imageToolId || IMAGE_TOOL_KINDS.includes(workflow.kind)),
    [workflows, settings?.default_workflow_id, settings?.builder_hidden_workflow_ids, workflowId, imageToolId, galleryRecipeMode, location.state?.renderRecipe]
  );
  useEffect(() => {
    if (!imageToolId || !editorHydrated || !workflows.length || imageToolApplied.current) return;
    const target = workflows.find(workflow => workflow.id === imageToolId && IMAGE_TOOL_KINDS.includes(workflow.kind));
    if (!target) return;
    imageToolApplied.current = true;
    setWorkflowId(target.id);
    setMobileStudioStep("create");
  }, [imageToolId, editorHydrated, workflows, setWorkflowId, setMobileStudioStep]);

  const aiProvider = settings?.ai_provider === "ollama" ? "Ollama" : "Venice";
  useEffect(() => {
    if (!imageToolId && settings && !galleryRecipeMode && !location.state?.renderRecipe && workflows.length && (!workflowId || !selectableWorkflows.some(workflow => workflow.id === workflowId))) {
      const preferred = selectableWorkflows.find((workflow) => workflow.id === settings?.default_workflow_id);
      const next = preferred || selectableWorkflows[0];
      const defaults = mossWorkflowSettings(next);
      if (defaults) {
        setChromaSettings(current => ({...current, ...defaults}));
        setQualityTier('balanced');
      }
      setWorkflowId(next?.id || "");
    }
  }, [workflows, settings, workflowId, selectableWorkflows, imageToolId, galleryRecipeMode, location.state?.renderRecipe, setWorkflowId, setChromaSettings, setQualityTier]);

  useEffect(() => {
    const incoming = location.state?.galleryReference;
    if (!incoming || !workflows.length || galleryImportApplied.current || !editorHydrated) return;

    const requestedKind = location.state?.targetKind;
    const requestedMode = location.state?.referenceMode;
    // Body Adjust is a Chroma img2img operation. Keep Qwen reserved for normal
    // image edits and route Gallery Body Adjust through the proven variation graph.
    const selectedImageTool = imageToolId
      ? workflows.find((workflow) => workflow.id === imageToolId && IMAGE_TOOL_KINDS.includes(workflow.kind))
      : null;
    const target = requestedMode === "body_adjust"
      ? workflows.find((workflow) => workflow.kind === "variation" && workflow.prompt_style === "chroma")
      : requestedMode === "photoshoot_image"
        ? workflows.find((workflow) => workflow.kind === "variation") || workflows.find((workflow) => workflow.kind === "edit" && !["pose","camera"].includes(workflow.edit_variant))
        : requestedMode === "photoshoot_character"
          ? workflows.find((workflow) => workflow.kind === "face") || workflows.find((workflow) => workflow.kind === "edit" && !["pose","camera"].includes(workflow.edit_variant))
          : selectedImageTool || workflows.find((workflow) => workflow.kind === requestedKind);
    if (!target) {
      const label = requestedKind === "video" ? "image-to-video" : requestedKind === "face" ? "face-preserve" : "image-edit";
      toast.error(`No ${label} workflow is configured. Add one in Settings first.`);
      galleryImportApplied.current = true;
      nav(location.pathname, { replace: true, state: null });
      return;
    }

    galleryImportApplied.current = true;
    setMobileStudioStep("create");
    // Gallery navigation owns the edit source. Replace any stale manual/previous
    // reference rather than allowing draft or responsive UI state to leak in.
    if (referencePreview?.startsWith?.("blob:")) URL.revokeObjectURL(referencePreview);
    setReferenceImage(null);
    setReferencePreview("");
    setSourceRenderId(null);
    setWorkflowId(target.id);
    setReferenceImage(incoming);
    setSourceRenderId(incoming.source_render_id || null);
    setReferencePreview(location.state?.previewUrl || "");

    if (location.state?.referenceMode === "keep_character" || requestedMode === "photoshoot_character") {
      const saved = location.state.characterRecipe || {};
      const restored = Array.isArray(saved.subjects) && saved.subjects.length
        ? saved.subjects.map((subject, index) => makeSubject({
          label: subject.label || subjectLabel(index),
          dna: subject.dna || DEFAULT_DNA,
          fieldLocks: subject.field_locks || {},
          likeness: subject.likeness,
        }))
        : [makeSubject({ label: "A", dna: saved.dna || DEFAULT_DNA })];
      setSubjects(restored);
      setActiveSubjectId(restored[0].id);
      setLocks(saved.locks || {});
      setPromptLanguage(saved.prompt_language || "editorial");
      setPromptOverride("");
      setNegativePromptOverride("");
      setPlainLanguage("");
      setSelectedLora({ name: "", strength: 0.8, triggerWords: [] });
      setSecondaryLora({ name: "", strength: 0.8, triggerWords: [] });
      setShowSecondLora(false);
      setLoraOverrides({});
    }

    if (requestedMode === "body_adjust") {
      setEditMode("body_adjust");
      setBodyAdjustRegion("glutes");
      setBodyAdjustAmount(50);
      setVariationDenoise(0.22);
      setPreserveUnmentioned(true);
      setEditInstruction("");
      setVideoInstruction("");
    } else if (requestedKind === "edit") {
      setVideoInstruction("");
      if (location.state?.referenceMode === "new_pose" || requestedMode === "photoshoot_character" || requestedMode === "photoshoot_image") {
        setEditMode("new_pose");
        setPreserveUnmentioned(true);
        setEditInstruction("");
      } else {
        setEditMode("standard");
        setPreserveUnmentioned(true);
        setEditInstruction(location.state?.editInstruction || "");
      }
    } else if (requestedKind === "video") {
      setEditMode("standard");
      setEditInstruction("");
      setVideoInstruction("Describe how you want this Gallery image to move.");
    } else if (requestedKind === "face") {
      setEditMode("standard");
      setEditInstruction("");
      setVideoInstruction("");
    }

    const message = requestedMode?.startsWith("photoshoot_")
      ? "Source image loaded. Smart Photoshoot is ready for planning; verify the reference workflow before generating."
      : requestedKind === "video"
      ? "Gallery image loaded for animation"
      : requestedKind === "face"
        ? location.state?.referenceMode === "keep_character"
          ? "Character and face reference loaded. Change pose, expression, or outfit before rendering."
          : "Gallery image loaded as a face reference"
        : location.state?.referenceMode === "new_pose"
          ? "Gallery image loaded for a new pose"
          : location.state?.referenceMode === "body_adjust"
            ? "Gallery image loaded for body adjustment"
            : "Gallery image loaded for editing";
    toast.success(message);
    if (requestedMode === "body_adjust") {
      const existingDraft = readBuilderDraft(draftId) || {};
      writeBuilderDraft(draftId, {
        ...existingDraft,
        workflowId: target.id,
        editMode: "body_adjust",
        variationDenoise: 0.22,
        bodyAdjustRegion: "glutes",
        bodyAdjustAmount: 50,
      });
      nav("/character/new", { replace: true, state: null });
    } else {
      nav(location.pathname, { replace: true, state: null });
    }
  }, [draftId, editorHydrated, imageToolId, location.pathname, location.state, nav, referencePreview, setActiveSubjectId, setBodyAdjustAmount, setBodyAdjustRegion, setEditInstruction, setEditMode, setLocks, setLoraOverrides, setMobileStudioStep, setNegativePromptOverride, setPlainLanguage, setPreserveUnmentioned, setPromptLanguage, setPromptOverride, setReferenceImage, setReferencePreview, setSecondaryLora, setSelectedLora, setShowSecondLora, setSourceRenderId, setSubjects, setVariationDenoise, setVideoInstruction, setWorkflowId, workflows]);

  useEffect(() => {
    if (editMode === "body_adjust" && referenceImage?.name) setMobileStudioStep("create");
  }, [editMode, referenceImage?.name, setMobileStudioStep]);



  const activeWorkflow = workflows.find((w) => w.id === workflowId);
  const activeWorkflowPromptTriggers = useMemo(() => mossWorkflowPromptTriggers(activeWorkflow), [activeWorkflow]);
  const poseAssistFoundationWorkflow = workflows.find((w) => w.kind === "pose");
  const poseAssistPolishWorkflow = workflows.find((w) => w.kind === "refine");
  const poseAssistAvailable = !!poseAssistFoundationWorkflow && !!poseAssistPolishWorkflow;
  const promptStyle = activeWorkflow?.prompt_style || "venice";
  const isFaceWorkflow = activeWorkflow?.kind === "face";
  const isEditWorkflow = activeWorkflow?.kind === "edit";
  const qwenEditVariant = activeWorkflow?.edit_variant || "";
  const isQwenReferenceWorkflow = isEditWorkflow && ["pose", "camera"].includes(qwenEditVariant);
  const isEnhanceWorkflow = activeWorkflow?.kind === "enhance";
  const isVariationWorkflow = activeWorkflow?.kind === "variation";
  const isImageFirst = isVariationWorkflow || isEditWorkflow || isEnhanceWorkflow || activeWorkflow?.kind === "video";
  const [smartShootRun, setSmartShootRun] = useState(null);
  const smartShootRenders = [...batchRenders, activeRender].filter(Boolean);
  const smartShootPending = photoshootRunPending(smartShootRun, smartShootRenders);
  const smartShootEntryApplied = useRef("");
  useEffect(() => {
    const request = new URLSearchParams(location.search).get("shoot");
    const entry = `${id || "new"}:${location.key}`;
    if (request !== "smart" || !editorHydrated || smartShootEntryApplied.current === entry) return;
    smartShootEntryApplied.current = entry;
    setBatchSeedMode("smart");
    setRenderCount(current => Math.max(6, current || 1));
    setQuickReview(true);
    setMobileStudioStep("create");
  }, [id, location.search, location.key, editorHydrated, setBatchSeedMode, setRenderCount, setQuickReview, setMobileStudioStep]);


  useEffect(() => {
    if (isImageFirst || activeWorkflow?.kind === "text_video") setPoseAssistEnabled(false);
  }, [isImageFirst, activeWorkflow?.kind, setPoseAssistEnabled, workflowId]);
  const isVideoWorkflow = activeWorkflow?.kind === "video";
  const isTextVideoWorkflow = activeWorkflow?.kind === "text_video";
  const activeCompiler = resolvePromptCompiler({
    promptStyle,
    workflowKind: activeWorkflow?.kind,
    workflowName: activeWorkflow?.name,
  });
  const promptPolicy = workflowPromptPolicy({workflowKind:activeWorkflow?.kind, promptStyle, compiler:activeCompiler});
  const isAnyVideoWorkflow = promptPolicy.task === 'video';
  const isGoldenChroma = activeCompiler === "chroma";
  const isKrea2Aio = promptStyle === "krea2_aio";
  const isLtxVideo = promptStyle === "ltx_t2v";
  const isKrea2 = promptStyle === "krea2";
  const activeRecipeFamily = recipeFamily(activeCompiler);
  const activeRecipeStyle = renderRecipeStyle(promptStyle, activeCompiler);
  const smartBatchMode = ["smart", "pose_expression", "pose_framing"].includes(batchSeedMode);
  const plannedSmartOptions = useMemo(() => {
    if (batchSeedMode === "pose_expression") return {
      ...smartBatchOptions, pose: true, camera: false, framing: false, expression: true,
      wardrobe: false, feet: false, scene: false, lighting: false,
    };
    if (batchSeedMode === "pose_framing") return {
      ...smartBatchOptions, pose: true, camera: false, framing: true, expression: false,
      wardrobe: false, feet: false, scene: false, lighting: false,
    };
    return smartBatchOptions;
  }, [batchSeedMode, smartBatchOptions]);
  const { plan: smartPhotoshootPlan, toggleKeep: toggleKeepSmartShot, regenerate: regenerateSmartPlan } = useSmartPhotoshootPlan({
    enabled: smartBatchMode && renderCount > 1,
    count: renderCount,
    subjects,
    promptCatalog,
    preset: smartBatchPreset,
    options: plannedSmartOptions,
    customPresets: customPhotoshootPresets,
    strength: smartBatchStrength,
  });
  const renderSettings = isKrea2Aio
    ? { ...chromaSettings, steps: 12, cfg: 1, sampler: "euler_ancestral", scheduler: "beta" }
    : isKrea2
    ? { ...chromaSettings, steps: 8, cfg: 1, sampler: "euler", scheduler: "simple" }
    : activeCompiler === "flux2_klein"
      ? { ...chromaSettings, steps: 4, cfg: 1, sampler: "euler" }
      : chromaSettings;
  const kreaBaseBlocked = isKrea2 && krea2Status && !krea2Status.ready;
  const kreaRenderBlocked = !!kreaBaseBlocked;

  // Explicit selections share one path. Saved recipe/draft restoration keeps its
  // own setters so rendering a restored recipe never resets manual settings.
  const changeGenerationWorkflow = (nextWorkflowId) => {
    if (nextWorkflowId === workflowId) return;
    const next = workflows.find(workflow => workflow.id === nextWorkflowId);
    const defaults = mossWorkflowSettings(next);
    if (next?.prompt_style === 'moss_image' && !defaults) {
      toast.error('The MOSS workflow defaults could not be read. Check this workflow in Settings.');
      return;
    }
    if (defaults) {
      setChromaSettings(current => ({...current, ...defaults}));
      setQualityTier('balanced');
    }
    clearReference();
    setEditMode('standard');
    setBodyAdjustRegion('glutes');
    setBodyAdjustAmount(50);
    setEditInstruction('');
    setWorkflowId(nextWorkflowId);
    setLoraOverrides({});
  };

  const applyQualityTier = (tier) => {
    const recipe = getRenderRecipe(activeRecipeStyle, tier, activeWorkflow);
    if (recipe.unavailable) { toast.error(recipe.note); return; }
    setQualityTier(tier);
    if (recipe.family === "image") {
      setChromaSettings((current) => ({
        ...current,
        width: recipe.width,
        height: recipe.height,
        steps: recipe.steps,
        cfg: recipe.cfg,
        batchSize: recipe.batchSize,
        sampler: recipe.sampler,
        scheduler: recipe.scheduler,
      }));
    } else if (recipe.family === "video") {
      setVideoFrames(recipe.videoFrames);
      setVideoFps(recipe.videoFps);
      setVideoWidth(recipe.videoWidth);
      setVideoHeight(recipe.videoHeight);
    } else if (recipe.family === "edit") {
      setRepairStrength(recipe.repairStrength);
    }
  };

  const installPoseAssist = async () => {
    setInstallingPoseAssist(true);
    try {
      const result = await endpoints.seedWorkflows();
      await qc.invalidateQueries({ queryKey: ["workflows"] });
      await qc.invalidateQueries({ queryKey: ["pose-assist-status"] });
      toast.success("Pose Assist installed", {
        description: result?.added || result?.updated
          ? "Internal FLUX foundation and Chroma polish workflows are ready."
          : "Pose Assist workflows are already current.",
      });
    } catch (error) {
      toast.error(error?.response?.data?.detail || "Could not install Pose Assist workflows.");
    } finally {
      setInstallingPoseAssist(false);
    }
  };

  const changePoseAssistEnabled = (enabled) => {
    setPoseAssistEnabled(enabled);
    setPoseAssistStage("");
    if (!enabled) return;
    setRenderCount(1);
    const chroma = selectableWorkflows.find((workflow) =>
      resolvePromptCompiler({
        promptStyle: workflow.prompt_style,
        workflowKind: workflow.kind,
        workflowName: workflow.name,
      }) === "chroma"
    );
    if (chroma && workflowId !== chroma.id) {
      setWorkflowId(chroma.id);
      setLoraOverrides({});
      toast.message("Pose Assist uses Chroma for the final polish.");
    }
  };

  const applySmartSetup = (recommendation) => {
    const workflow = workflows.find((item) => item.id === recommendation.workflowId);
    if (!workflow) return;
    const compiler = resolvePromptCompiler({ promptStyle: workflow.prompt_style, workflowKind: workflow.kind, workflowName: workflow.name });
    const recipe = getRenderRecipe(renderRecipeStyle(workflow.prompt_style, compiler), recommendation.qualityTier, workflow);
    if (recipe.unavailable) { toast.error(recipe.note); return; }
    changeGenerationWorkflow(workflow.id);
    setQualityTier(recommendation.qualityTier);
    if (recipe.family === "image") {
      setChromaSettings((current) => ({ ...current, width: recipe.width, height: recipe.height, steps: recipe.steps, cfg: recipe.cfg, batchSize: recipe.batchSize, sampler: recipe.sampler, scheduler: recipe.scheduler }));
    } else if (recipe.family === "video") {
      setVideoFrames(recipe.videoFrames); setVideoFps(recipe.videoFps); setVideoWidth(recipe.videoWidth); setVideoHeight(recipe.videoHeight);
    } else if (recipe.family === "edit") setRepairStrength(recipe.repairStrength);
    window.dispatchEvent(new CustomEvent("ultra-studio:set-lora-mode", { detail: recommendation.loraMode }));
    toast.success(`Smart setup applied · ${workflow.name}`);
  };

  const setKreaFraming = (distance) => {
    setSubjects((current) => current.map((subject) => ({
      ...subject,
      dna: { ...subject.dna, pose: { ...(subject.dna?.pose || {}), distance } },
    })));
    setPromptOverride("");
    toast.success(`${distance} framing applied to all subjects`);
  };

  useEffect(() => {
    // MOSS initializes on explicit selection, not on render or draft replay.
    if (promptStyle === 'moss_image' || galleryRecipeMode || location.state?.renderRecipe) return;
    applyQualityTier("balanced");
    // Turbo and comparison variants can use different recipes in the same prompt family.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeRecipeStyle]);

  const uploadReference = async (file) => {
    if (!file) return;
    setReferenceUploading(true);
    try {
      const uploaded = await endpoints.uploadReferenceImage(file);
      if (referencePreview) URL.revokeObjectURL(referencePreview);
      setReferencePreview(URL.createObjectURL(file));
      setReferenceImage(uploaded);
      toast.success("Reference photograph uploaded");
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Reference photograph upload failed");
    } finally {
      setReferenceUploading(false);
    }
  };

  const uploadPoseReference = async (file) => {
    if (!file) return;
    setPoseReferenceUploading(true);
    try {
      const uploaded = await endpoints.uploadReferenceImage(file);
      if (poseReferencePreview) URL.revokeObjectURL(poseReferencePreview);
      setPoseReferencePreview(URL.createObjectURL(file));
      setPoseReferenceImage(uploaded);
      setPoseReferenceAnalysis("");
      toast.success("Pose reference uploaded · analyze it when ready");
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Pose reference upload failed");
    } finally {
      setPoseReferenceUploading(false);
    }
  };

  const analyzePoseReference = async () => {
    if (!poseReferenceImage?.name) {
      toast.error("Upload a pose-reference image first");
      return;
    }
    setAnalyzingPoseReference(true);
    try {
      const result = await endpoints.aiAnalyzePoseReference(poseReferenceImage.name);
      setPoseReferenceAnalysis(result.pose_prompt || result.analysis || "");
      toast.success(`${aiProvider} extracted the pose without copying the reference identity`);
    } catch (e) {
      toast.error(e?.response?.data?.detail || `${aiProvider} could not analyze the pose reference`);
    } finally {
      setAnalyzingPoseReference(false);
    }
  };

  const clearPoseReference = () => {
    if (poseReferencePreview) URL.revokeObjectURL(poseReferencePreview);
    setPoseReferencePreview("");
    setPoseReferenceImage(null);
    setPoseReferenceAnalysis("");
  };

  const toggleRepairTarget = (target) => {
    setRepairTargets((current) =>
      current.includes(target) ? current.filter((item) => item !== target) : [...current, target]
    );
  };

  const analyzeRepairImage = async () => {
    if (!referenceImage?.name) {
      toast.error("Upload the image you want to repair first");
      return;
    }
    setAnalyzingRepair(true);
    try {
      const result = await endpoints.aiAnalyzeRepairImage(
        referenceImage.name,
        repairTargets,
        repairInstruction.trim()
      );
      setRepairAnalysis(result.analysis || "");
      if (result.prompt) setRepairInstruction(result.prompt);
      toast.success(`${aiProvider} inspected the image and drafted a repair instruction`);
    } catch (e) {
      toast.error(e?.response?.data?.detail || `${aiProvider} could not inspect the image`);
    } finally {
      setAnalyzingRepair(false);
    }
  };

  const enhanceEditInstruction = async () => {
    if (!editInstruction.trim()) {
      toast.error("Describe the edit first");
      return;
    }
    setEnhancingEdit(true);
    try {
      const result = await endpoints.aiEditPrompt(editInstruction.trim(), preserveUnmentioned);
      setEditInstruction(result.prompt || editInstruction);
      toast.success(`${aiProvider} enhanced the edit instruction`);
    } catch (e) {
      toast.error(e?.response?.data?.detail || `${aiProvider} could not enhance the edit instruction`);
    } finally {
      setEnhancingEdit(false);
    }
  };

  const enhanceVideoInstruction = async () => {
    if (!videoInstruction.trim()) {
      toast.error("Describe the movement first");
      return;
    }
    setEnhancingVideo(true);
    try {
      const result = await endpoints.aiVideoPrompt(
        videoInstruction.trim(),
        isTextVideoWorkflow ? "text" : "image"
      );
      setVideoInstruction(result.prompt || videoInstruction);
      toast.success(isTextVideoWorkflow ? `${aiProvider} expanded the video prompt` : `${aiProvider} enhanced the motion prompt`);
    } catch (e) {
      toast.error(e?.response?.data?.detail || `${aiProvider} could not enhance the motion prompt`);
    } finally {
      setEnhancingVideo(false);
    }
  };

  const analyzeVideoImage = async () => {
    if (!referenceImage?.name) {
      toast.error("Upload a starting image first");
      return;
    }
    setAnalyzingVideoImage(true);
    try {
      const result = await endpoints.aiAnalyzeVideoImage(referenceImage.name, videoInstruction.trim());
      setVideoImageAnalysis(result.analysis || "");
      if (result.prompt) setVideoInstruction(result.prompt);
      toast.success(`${aiProvider} analyzed the starting image and drafted the motion prompt`);
    } catch (e) {
      toast.error(e?.response?.data?.detail || `${aiProvider} could not analyze the starting image`);
    } finally {
      setAnalyzingVideoImage(false);
    }
  };

  const clearReference = () => {
    if (referencePreview?.startsWith?.("blob:")) URL.revokeObjectURL(referencePreview);
    setReferencePreview("");
    setReferenceImage(null);
    setSourceRenderId(null);
  };

  const resetEditSession = () => {
    clearReference();
    setEditMode("standard");
    setBodyAdjustRegion("glutes");
    setBodyAdjustAmount(50);
    setEditInstruction("");
    setPreserveUnmentioned(true);
  };

  useEffect(() => () => {
    if (referencePreview) URL.revokeObjectURL(referencePreview);
    if (poseReferencePreview) URL.revokeObjectURL(poseReferencePreview);
  }, [referencePreview, poseReferencePreview]);

  const { data: character } = useQuery({
    queryKey: ["character", id],
    queryFn: () => endpoints.getCharacter(id),
    enabled: !!id,
  });

  useEffect(() => {
    if (!character) return;
    setName(character.name || "Untitled");
    const subs = subjectsFromCharacter(character);
    setSubjects(subs);
    setActiveSubjectId(character.active_subject_id && subs.find((s) => s.id === character.active_subject_id)
      ? character.active_subject_id
      : subs[0].id);
    setLocks(character.locks || {});
    // Auto-fold the DNA at-a-glance panel on mobile if the user has never set a preference
    const savedCollapsed = character.collapsed || {};
    if (typeof savedCollapsed._glance === "undefined" && typeof window !== "undefined" && window.innerWidth < 1024) {
      setCollapsed({ ...savedCollapsed, _glance: true });
    } else {
      setCollapsed(savedCollapsed);
    }
    setTags(Array.isArray(character.tags) ? character.tags : []);
    const savedLanguage = character.prompt_language || (character.raunch ? "explicit" : "editorial");
    setPromptLanguage(savedLanguage);
    setRaunch(savedLanguage === "explicit");
    const draft = readBuilderDraft(id);
    restoreDraft(draft);
    restoreBatchDraft(draft);
    draftHydrated.current = true;
    setEditorHydrated(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [character?.id]);

  useEffect(() => {
    if (!editorHydrated) return undefined;
    setDraftStatus("Saving draft…");
    const snapshot = {
      name, subjects, activeSubjectId, locks, collapsed, tags, raunch, promptLanguage,
      promptOverride, plainLanguage, negativePromptOverride, workflowId, loraOverrides,
      editInstruction, preserveUnmentioned, repairTargets, repairInstruction,
      variationPrompt, variationDenoise, qwenCamera, qwenReferenceNotes,
      editMode, bodyAdjustRegion, bodyAdjustAmount, poseTarget, poseNotes, poseLocks,
      referenceStudioView, referenceRecipe, referenceStrengths, poseReferenceAnalysis,
      videoInstruction, videoFrames, videoFps, videoWidth, videoHeight,
      qualityTier, poseAssistEnabled, poseAssistStrength, poseAssistPolish,
      selectedLora, secondaryLora, showSecondLora, chromaSettings, activeRender,
      batchRenders, selectedBatchRenderId, renderCount, batchSeedMode,
      smartBatchOptions, smartBatchPreset, smartBatchStrength,
    };
    const flush = () => writeBuilderDraft(draftId, snapshot);
    const flushWhenHidden = () => { if (document.visibilityState === "hidden") flush(); };
    const timer = window.setTimeout(() => {
      setDraftStatus(flush() ? "Draft saved on this device" : "Draft in memory only — use Save before leaving");
    }, 200);
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", flushWhenHidden);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", flushWhenHidden);
      flush();
    };
  }, [
    editorHydrated, draftId, name, subjects, activeSubjectId, locks, collapsed, tags, raunch, promptLanguage,
    promptOverride, plainLanguage, negativePromptOverride, workflowId, loraOverrides,
    editInstruction, preserveUnmentioned, repairTargets, repairInstruction,
    variationPrompt, variationDenoise, qwenCamera, qwenReferenceNotes,
    editMode, bodyAdjustRegion, bodyAdjustAmount, poseTarget, poseNotes, poseLocks,
    referenceStudioView, referenceRecipe, referenceStrengths, poseReferenceAnalysis,
    videoInstruction, videoFrames, videoFps, videoWidth, videoHeight,
    qualityTier, poseAssistEnabled, poseAssistStrength, poseAssistPolish,
    selectedLora, secondaryLora, showSecondLora, chromaSettings, activeRender,
    batchRenders, selectedBatchRenderId, renderCount, batchSeedMode,
    smartBatchOptions, smartBatchPreset, smartBatchStrength,
  ]);

  // Validate only restored subjects, never the temporary first-render placeholder.
  useEffect(() => {
    if (!editorHydrated) return;
    if (!subjects.length) return;
    if (!activeSubjectId || !subjects.find((s) => s.id === activeSubjectId)) {
      setActiveSubjectId(subjects[0].id);
    }
  }, [editorHydrated, subjects, activeSubjectId, setActiveSubjectId]);

  const activeSubjectIdx = Math.max(0, subjects.findIndex((s) => s.id === activeSubjectId));
  const activeSubject = subjects[activeSubjectIdx] || subjects[0];
  const activeDna = activeSubject?.dna || DEFAULT_DNA;
  const sectionPins = usePinnedSections(SECTIONS);
  const characterHistory = useCharacterHistory({ subjects, onRestore: setSubjects, scope: basePath, enabled: editorHydrated });
  const activeFieldLocks = useMemo(() => activeSubject?.field_locks || {}, [activeSubject?.field_locks]);
  const primaryDna = subjects[0]?.dna || DEFAULT_DNA;

  // Whenever the user changes cast_size / cast_type in scenario, we may want to auto-add
  // a subject B (only if not already present, and we've truly upgraded to multi-subject).
  const prevPairingRef = useRef("");
  useEffect(() => {
    const key = `${primaryDna?.scenario?.cast_size || "solo"}|${primaryDna?.scenario?.cast_type || "none"}`;
    if (prevPairingRef.current === key) return;
    prevPairingRef.current = key;
    const expected = expectedSubjectCount(primaryDna);
    if (expected > subjects.length && subjects.length < MAX_SUBJECTS) {
      setSubjects((cur) => applyCastAppearance([...cur, ...Array.from({ length: Math.max(0, expected - cur.length) }, (_, offset) => {
        const index = cur.length + offset;
        return makeSubject({ label: subjectLabel(index), dna: seedSubjectFromPairing(primaryDna, index) });
      })], primaryDna.scenario, locks));
      toast.success(`Scenario set for ${expected} subjects`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [primaryDna?.scenario?.cast_size, primaryDna?.scenario?.cast_type]);

  const updateActiveSubject = (updater) => {
    setSubjects((cur) => cur.map((s) => (s.id === activeSubjectId ? { ...s, ...updater(s) } : s)));
  };
  const setActiveDna = (newDna) => setSubjects(current => editCastSubjectDna(current, activeSubjectId, newDna));
  const setActiveFieldLocks = (newLocks) => updateActiveSubject(() => ({ field_locks: newLocks }));

  const updateCastScenario = (scenario, identity) => {
    if (scenario.cast_size !== primaryDna.scenario?.cast_size && (!scenario.cast_size || scenario.cast_size === "solo")) {
      setActiveSubjectId(subjects[0].id);
    }
    setSubjects(current => {
      const selected = applyScenarioSelection(current, scenario);
      if (identity && selected[0]) selected[0] = { ...selected[0], dna: { ...selected[0].dna, identity } };
      // Cast size is a subject count, not merely a prompt setting. Add missing
      // editable subjects immediately; preserve existing subjects' individual DNA.
      const primary = selected[0]?.dna || primaryDna;
      const count = Math.min(MAX_SUBJECTS, expectedSubjectCount(primary));
      const missing = Array.from({ length: Math.max(0, count - selected.length) }, (_, offset) => {
        const index = selected.length + offset;
        return makeSubject({ label: subjectLabel(index), dna: seedSubjectFromPairing(primary, index) });
      });
      return applyCastAppearance([...selected, ...missing], primary.scenario || scenario, locks);
    });
  };

  const setSection = (key, val) => {
    if (key === "scenario") { updateCastScenario(val); return; }
    if (key === "pose") { setSubjects(current => editCastPose(current, activeSubjectId, val, promptCatalog)); return; }
    if (key === "identity" && ["mother and daughter", "stepmom and stepdaughter"].includes(primaryDna.scenario?.cast_type)) {
      const age = Number(val.age) || 21;
      val = { ...val, age: activeSubjectIdx === 0 ? Math.max(44, age) : Math.min(Math.max(21, age), Math.max(21, Number(primaryDna.identity?.age || 44) - 18)) };
    }
    setActiveDna({ ...activeDna, [key]: val });
  };

  const isMulti = subjects.length > 1;
  const poseInstruction = useMemo(() => buildSameCharacterPoseInstruction({
    poseId: poseTarget,
    notes: poseNotes,
    poseAnalysis: poseReferenceAnalysis,
    locks: poseLocks,
    preservationInstruction: preservationStrengthInstruction(referenceStrengths),
  }), [poseTarget, poseNotes, poseReferenceAnalysis, poseLocks, referenceStrengths]);
  const bodyAdjustInstruction = useMemo(() => {
    const amount = Math.max(0, Math.min(100, Number(bodyAdjustAmount) || 0));
    const regionLabels = {
      glutes: "glute size and projection",
      bust: "bust size and projection",
      hips: "hip width",
      thighs: "thigh thickness",
      waist: "waist width",
    };
    const region = regionLabels[bodyAdjustRegion] || bodyAdjustRegion;
    const delta = amount - 50;
    const magnitude = Math.abs(delta);
    const direction = delta < 0 ? "decrease" : delta > 0 ? "increase" : "preserve";

    if (magnitude < 5) {
      return `Preserve the subject's ${region} at its current size. Do not change the source image's body proportions. Preserve the same adult subject, face, hair, expression, pose, hands, feet, clothing, camera framing, background, lighting, and photographic style.`;
    }

    const level = magnitude >= 45
      ? "MAXIMUM"
      : magnitude >= 35
        ? "very strong"
        : magnitude >= 25
          ? "strong"
          : magnitude >= 15
            ? "clearly visible"
            : "subtle";

    const scaleLanguage = direction === "increase"
      ? (magnitude >= 45
          ? "Make a dramatic, unmistakable localized enlargement with substantially greater size and projection. The selected region must be visibly much larger than in the source image."
          : magnitude >= 35
            ? "Make a very large and immediately obvious localized enlargement compared with the source image."
            : magnitude >= 25
              ? "Make a strong, clearly visible localized enlargement compared with the source image."
              : magnitude >= 15
                ? "Make a clearly visible localized enlargement compared with the source image."
                : "Make a small but visible localized enlargement compared with the source image.")
      : (magnitude >= 45
          ? "Make a dramatic, unmistakable localized reduction. The selected region must be visibly much smaller than in the source image."
          : magnitude >= 35
            ? "Make a very large and immediately obvious localized reduction compared with the source image."
            : magnitude >= 25
              ? "Make a strong, clearly visible localized reduction compared with the source image."
              : magnitude >= 15
                ? "Make a clearly visible localized reduction compared with the source image."
                : "Make a small but visible localized reduction compared with the source image.");

    return `${level} LOCALIZED BODY EDIT: ${direction} only the subject's ${region}. ${scaleLanguage} This requested change is intentional and must be visibly apparent in the result; do not simply reproduce the source image unchanged. Preserve the same adult subject and identity, face, hair, expression, exact pose, hands, feet, clothing, camera position and framing, background, lighting, photographic style, and every unselected body region. Modify only the selected region and the immediately connected anatomy required for a coherent transition. Keep one coherent human body with realistic skin texture and photographic appearance.`;
  }, [bodyAdjustAmount, bodyAdjustRegion]);

  const effectiveEditInstruction = isQwenReferenceWorkflow
    ? qwenReferenceInstruction(qwenEditVariant, qwenReferenceNotes, qwenCamera)
    : editMode === "new_pose"
    ? poseInstruction
    : editMode === "body_adjust"
      ? bodyAdjustInstruction
      : editInstruction;
  const referenceSummary = useMemo(() => referenceStudioSummary({
    sourceReady: !!referenceImage?.name,
    poseId: poseTarget,
    poseNotes,
    poseAnalysis: poseReferenceAnalysis,
    strengths: referenceStrengths,
  }), [referenceImage?.name, poseTarget, poseNotes, poseReferenceAnalysis, referenceStrengths]);
  const compiledPrompt = useMemo(
    () => {
      // A saved display name is useful in the library, but it is prompt noise
      // when a real likeness LoRA is active. The LoRA trigger owns identity.
      const promptSubjects = subjects.map((subject) => !isAnyVideoWorkflow && subject?.likeness?.enabled
        ? { ...subject, dna: { ...subject.dna, identity: { ...(subject.dna?.identity || {}), name: "" } } }
        : subject
      );
      const promptActiveDna = !isAnyVideoWorkflow && activeSubject?.likeness?.enabled
        ? { ...activeDna, identity: { ...(activeDna.identity || {}), name: "" } }
        : activeDna;
      return compileModelPrompts({
        promptFormat:promptFormat === 'ollama' ? 'compact' : promptFormat,
        promptCatalog,
        promptStyle,
        workflowKind: activeWorkflow?.kind,
        workflowName: activeWorkflow?.name,
        dna: promptActiveDna,
        subjects: promptSubjects,
        isMulti,
        raunch,
        fieldLocks: activeFieldLocks,
        sectionLocks: locks,
        workflowPromptTriggers: activeWorkflowPromptTriggers,
        editInstruction: isEnhanceWorkflow
          ? (repairInstruction || `Repair only these areas: ${repairTargets.join(", ")}`)
          : effectiveEditInstruction,
        videoInstruction,
        storyDirection: promptFormat === "scene"
          ? translatePlainLanguage(resolveReferenceNotes(plainLanguage, promptActiveDna, promptSubjects), "standard").text
          : "",
        preserveUnmentioned,
      });
    },
    [
      subjects, isMulti, activeDna, activeSubject?.likeness?.enabled, isAnyVideoWorkflow,
      activeFieldLocks, locks,
      promptStyle, activeWorkflow?.kind, activeWorkflow?.name, raunch,
      activeWorkflowPromptTriggers,
      effectiveEditInstruction, repairInstruction, repairTargets, videoInstruction, plainLanguage, preserveUnmentioned,
      isEnhanceWorkflow, promptCatalog, promptFormat,
    ]
  );
  const ollamaCompiled = useOllamaPrompt(compiledPrompt.positive, settings?.ai_provider === 'ollama' && promptFormat === 'ollama' && compiledPrompt.profile === 'compact-narrative-v1', {workflowName:activeWorkflow?.name,promptStyle:activeCompiler});
  useEffect(() => {
    publishStudioAssistantContext({
      pathname: location.pathname,
      page: 'Character and image builder',
      workflow: activeWorkflow?.name || '',
      prompt_format: promptFormat,
      compiled_prompt: String(compiledPrompt.positive || '').slice(0, 8000),
      scene_review: compiledPrompt.sceneReview || null,
    });
  }, [location.pathname, activeWorkflow?.name, promptFormat, compiledPrompt.positive, compiledPrompt.sceneReview]);
  const ollamaRenderPending = ollamaCompiled.pending;
  const positive = ollamaCompiled.positive;
  const { negative } = compiledPrompt;
  const translatedPlainLanguage = useMemo(
    () => translatePlainLanguage(
      !["qwen_edit", "wan_i2v"].includes(activeCompiler) ? resolveReferenceNotes(plainLanguage, activeDna, subjects) : plainLanguage,
      activeCompiler
    ),
    [plainLanguage, activeCompiler, activeDna, subjects]
  );
  const likenessPrompt = useMemo(() => likenessTriggerText(subjects), [subjects]);
  const acceptsLikenessPrompt = !isAnyVideoWorkflow && !["qwen_edit", "wan_i2v"].includes(activeCompiler);
  const languageLead = promptLanguageLead({
    compiler: activeCompiler,
    promptLanguage,
    accepts: acceptsLikenessPrompt,
  });
  const hasAuthoritativeChromaBodyScale = activeCompiler === "chroma" && [
    activeDna?.physique?.bust_scale,
    activeDna?.physique?.butt_scale,
    activeDna?.physique?.hip_scale,
    activeDna?.physique?.thigh_scale,
    activeDna?.physique?.waist_scale,
    activeDna?.physique?.implant_volume,
  ].some((value) => Number(value) > 0);
  const translatedUserText = hasAuthoritativeChromaBodyScale
    ? String(translatedPlainLanguage.text || "")
        .split(/\n+/)
        .filter((line) => !/^\s*(appearance|build|proportions|framing|composition)\s*:/i.test(line))
        .join("\n")
        .trim()
    : translatedPlainLanguage.text;
  const generatedPositive = [languageLead, acceptsLikenessPrompt && likenessPrompt, positive, promptFormat === "scene" ? "" : translatedUserText].filter(Boolean).join(", ");
  const positiveBeforeLoraTriggers = isQwenReferenceWorkflow ? effectiveEditInstruction : isVariationWorkflow ? variationPrompt : isVideoWorkflow ? (promptOverride || positive) : (promptOverride || generatedPositive);
  const activeLoraTriggers = useMemo(() => isAnyVideoWorkflow || isQwenReferenceWorkflow ? [] : [...new Set([
    ...(selectedLora.name ? selectedLora.triggerWords || [] : []),
    ...(showSecondLora && secondaryLora.name ? secondaryLora.triggerWords || [] : []),
  ])], [isAnyVideoWorkflow, isQwenReferenceWorkflow, selectedLora.name, selectedLora.triggerWords,
    showSecondLora, secondaryLora.name, secondaryLora.triggerWords]);
  const finalPrompts = useMemo(() => assembleFinalPrompts({
    positive: galleryRecipeMode === "exact" && promptOverride ? promptOverride : positiveBeforeLoraTriggers,
    negative: galleryRecipeMode === "exact" && promptOverride ? negativePromptOverride
      : isVariationWorkflow ? (negativePromptOverride || "") : (negativePromptOverride || negative),
    compiler: activeCompiler,
    negativeStrategy: compiledPrompt.negativeStrategy,
    photographic: promptPolicy.photographic,
      workflowKind: activeWorkflow?.kind, promptStyle,
    loraTriggers: activeLoraTriggers,
    exact: galleryRecipeMode === "exact" && !!promptOverride,
    budgetWords: compiledPrompt.promptBudget,
  }), [positiveBeforeLoraTriggers, isVariationWorkflow, negativePromptOverride, negative, activeCompiler,
    compiledPrompt.negativeStrategy, compiledPrompt.promptBudget, promptPolicy.photographic, activeWorkflow?.kind, promptStyle, activeLoraTriggers,
    galleryRecipeMode, promptOverride]);
  const finalPositive = finalPrompts.positive;
  const finalNegative = finalPrompts.negative;
  const finalPromptMeta = useMemo(() => ({...compiledPrompt, promptWords:finalPrompts.assembly.words,
    finalAssembly:finalPrompts.assembly}), [compiledPrompt, finalPrompts.assembly]);
  const promptFormatMeta = finalPromptMeta;
  const preflightContext = useMemo(() => ({
    hasReferenceImage: !!referenceImage?.name,
    hasNegativeOverride: !!negativePromptOverride.trim(),
    editInstruction: isEnhanceWorkflow
      ? (repairInstruction || repairTargets.join(", "))
      : effectiveEditInstruction,
    videoInstruction,
    subjectCount: subjects.length,
  }), [
    referenceImage?.name, negativePromptOverride, isEnhanceWorkflow, repairInstruction,
    repairTargets, effectiveEditInstruction, videoInstruction, subjects.length,
  ]);

  const promptAnalysis = useMemo(() => analyzePromptQuality({
    positive: finalPositive,
    dna: activeDna,
    workflow: activeWorkflow,
    context: preflightContext,
    compilerMeta: finalPromptMeta,
  }), [activeDna, activeWorkflow, finalPromptMeta, finalPositive, preflightContext]);
  const preserveRestoredPrompt = useCompiledPromptReset({
    positive: generatedPositive,
    negative,
    workflowId,
    setPositive: setPromptOverride,
    setNegative: setNegativePromptOverride,
  });

  useEffect(() => {
    const saved = location.state?.renderRecipe?.recipe;
    if (!saved || !workflows.length || galleryImportApplied.current || !editorHydrated) return;
    const bodyCreation = location.state?.renderRecipeMode === "body_creation";
    const rebuildCurrent = bodyCreation || location.state?.renderRecipeMode === "current";
    const savedWorkflowName = location.state?.renderRecipe?.workflow_name || saved.workflow_name;
    const savedWorkflowById = saved.workflow_id
      ? workflows.find((workflow) => workflow.id === saved.workflow_id)
      : null;
    const savedWorkflowNameMatches = savedWorkflowName
      ? workflows.filter((workflow) => workflow.name === savedWorkflowName)
      : [];
    const savedWorkflow = savedWorkflowById && (!savedWorkflowName || savedWorkflowById.name === savedWorkflowName)
      ? savedWorkflowById
      : savedWorkflowNameMatches.length === 1 ? savedWorkflowNameMatches[0] : null;
    if (!bodyCreation && !savedWorkflow) {
      galleryImportApplied.current = true;
      toast.error(savedWorkflowName
        ? `Saved workflow "${savedWorkflowName}" is unavailable or ambiguous. The exact recipe was not opened.`
        : "This render has no restorable workflow reference. The exact recipe was not opened.");
      const renderId = location.state?.renderRecipe?.render_id;
      nav(renderId ? `/gallery?render=${encodeURIComponent(renderId)}` : "/gallery", { replace: true, state: null });
      return;
    }
    galleryImportApplied.current = true;
    setMobileStudioStep(bodyCreation ? mobileStudioStepForSection("physique", studioSteps) : "create");
    setQuickReview(!bodyCreation);
    if (bodyCreation) {
      setPoseAssistEnabled(false);
      setRenderCount(1);
      setEditMode("standard");
      setReferenceImage(null);
      setReferencePreview("");
      setSourceRenderId(null);
      setEditInstruction("");
      setVideoInstruction("");
      setQuickReview(false);
      setCollapsed((current) => ({ ...current, physique: false }));
    }
    if (!rebuildCurrent) preserveRestoredPrompt();
    if (Array.isArray(saved.subjects) && saved.subjects.length) {
      const restored = saved.subjects.map((subject, index) => makeSubject({
        label: subject.label || subjectLabel(index),
        dna: subject.dna || DEFAULT_DNA,
        fieldLocks: subject.field_locks || {},
        likeness: subject.likeness,
      }));
      setSubjects(restored);
      setActiveSubjectId(restored[0].id);
    } else if (saved.dna) {
      const restored = makeSubject({ label: "A", dna: saved.dna });
      setSubjects([restored]);
      setActiveSubjectId(restored.id);
    }
    if (saved.locks) setLocks(saved.locks);
    if (saved.prompt_language) {
      setPromptLanguage(saved.prompt_language);
      setRaunch(saved.prompt_language === "explicit");
    }
    if (savedWorkflow) {
      if (savedWorkflow.kind === "krea_style") {
        const baseKrea = workflows.find((workflow) => workflow.prompt_style === "krea2" && workflow.kind === "image");
        if (baseKrea) setWorkflowId(baseKrea.id);
      } else if (!bodyCreation || savedWorkflow.kind === "image") {
        setWorkflowId(savedWorkflow.id);
      }
    }
    if (bodyCreation && !workflows.some((workflow) => workflow.id === saved.workflow_id && workflow.kind === "image")) {
      const imageWorkflow = workflows.find((workflow) => workflow.kind === "image" && workflow.prompt_style === "chroma")
        || workflows.find((workflow) => workflow.kind === "image");
      if (imageWorkflow) setWorkflowId(imageWorkflow.id);
    }
    setSelectedLora({
      name: saved.selected_loras?.[0]?.name || saved.selected_lora_name || (saved.krea_style === "private_magazine" ? "Private_Magazine_2000s_v1.safetensors" : ""),
      strength: typeof (saved.selected_loras?.[0]?.strength ?? saved.selected_lora_strength) === "number"
        ? (saved.selected_loras?.[0]?.strength ?? saved.selected_lora_strength)
        : (typeof saved.krea_lora_strength === "number" ? saved.krea_lora_strength : 0.8),
      triggerWords: Array.isArray(saved.selected_loras?.[0]?.triggers || saved.selected_lora_triggers)
        ? (saved.selected_loras?.[0]?.triggers || saved.selected_lora_triggers)
        : (saved.krea_style === "private_magazine" ? ["privatemag"] : []),
    });
    setSecondaryLora(saved.selected_loras?.[1] ? {
      name: saved.selected_loras[1].name, strength: saved.selected_loras[1].strength,
      triggerWords: saved.selected_loras[1].triggers || [],
    } : { name: "", strength: 0.8, triggerWords: [] });
    setShowSecondLora(Boolean(saved.selected_loras?.[1]?.name));
    setLoraOverrides(saved.lora_overrides || {});
    setPromptOverride(rebuildCurrent ? "" : (saved.prompt_positive || ""));
    if (rebuildCurrent) {
      // Current Compiler must rebuild from the saved render recipe only. A
      // previously hydrated Builder draft can contain Media Library/Qwen notes
      // in plainLanguage; leaving them here silently appends stale Hair, Pose,
      // Wardrobe, Photo style, etc. after the newly compiled prompt.
      setPlainLanguage("");
      setMediaImportSummary(null);
    }
    if (saved.prompt_positive && !rebuildCurrent) setVariationPrompt(saved.prompt_positive);
    if (typeof saved.refine_denoise === "number") setVariationDenoise(saved.refine_denoise);
    setNegativePromptOverride(rebuildCurrent ? "" : (saved.prompt_negative || ""));
    if (!bodyCreation && saved.reference_image) setReferenceImage({ name: saved.reference_image, type: "input", subfolder: "" });
    if (!bodyCreation && saved.edit_instruction) setEditInstruction(saved.edit_instruction);
    if (!bodyCreation) {
      setQwenCamera({ ...QWEN_CAMERA_DEFAULTS, azimuth: saved.qwen_camera_azimuth || QWEN_CAMERA_DEFAULTS.azimuth,
        elevation: saved.qwen_camera_elevation || QWEN_CAMERA_DEFAULTS.elevation,
        distance: saved.qwen_camera_distance || 'medium shot',
        denoise: saved.qwen_camera_denoise ?? 1,
        loraStrength: saved.qwen_camera_lora_strength ?? 0.9 });
      setQwenReferenceNotes(saved.qwen_reference_notes || "");
      setPoseReferenceImage(saved.pose_reference_image ? { name: saved.pose_reference_image, type: "input" } : null);
      setPoseReferencePreview("");
    }
    if (!bodyCreation && saved.video_instruction) setVideoInstruction(saved.video_instruction);
    setPreserveUnmentioned(saved.preserve_unmentioned !== false);
    if (saved.quality_tier) setQualityTier(saved.quality_tier);
    setVideoFrames(saved.video_frames || 41);
    setVideoFps(saved.video_fps || 24);
    setVideoWidth(saved.video_width || 640);
    setVideoHeight(saved.video_height || 640);
    setChromaSettings((current) => ({ ...current,
      width: saved.width || current.width, height: saved.height || current.height,
      steps: saved.steps || current.steps, cfg: saved.cfg ?? current.cfg,
      batchSize: saved.batch_size || current.batchSize, sampler: saved.sampler_name || current.sampler, scheduler: saved.scheduler || current.scheduler,
      seed: rebuildCurrent && !bodyCreation ? "" : (saved.seed ?? current.seed),
    }));
    setGalleryRecipeMode(rebuildCurrent ? "current" : "exact");
    toast.success(bodyCreation
      ? "Original creation setup loaded. Change the body sliders, then generate a new image."
      : rebuildCurrent
      ? "Saved setup loaded with the current compiler · prompt overrides cleared"
      : "Exact Gallery recipe restored in the editor");
    nav(location.pathname, { replace: true, state: null });
  }, [editorHydrated, location.pathname, location.state, nav, workflows, preserveRestoredPrompt, studioSteps, setMobileStudioStep, setQuickReview, setLocks, setSelectedLora, setSecondaryLora, setShowSecondLora, setLoraOverrides, setPromptOverride, setVariationPrompt, setVariationDenoise, setNegativePromptOverride, setReferenceImage, setEditInstruction, setVideoInstruction, setPreserveUnmentioned, setQualityTier, setVideoFrames, setVideoFps, setVideoWidth, setVideoHeight, setChromaSettings, setGalleryRecipeMode, setPoseAssistEnabled, setRenderCount, setEditMode, setReferencePreview, setSourceRenderId, setCollapsed, setSubjects, setActiveSubjectId, setPromptLanguage, setRaunch, setWorkflowId, setPlainLanguage, setMediaImportSummary, setQwenCamera, setQwenReferenceNotes, setPoseReferenceImage, setPoseReferencePreview]);

  const improveCompiledPrompt = async () => {
    if (!finalPositive.trim()) {
      toast.error("Build a prompt first");
      return;
    }
    setImprovingPrompt(true);
    setAiPromptSuggestion(null);
    try {
      const result = await endpoints.aiImproveGeneratedPrompt(
        finalPositive,
        finalNegative,
        activeCompiler,
        activeWorkflow?.name || "", false,
        {}
      );
      setAiPromptSuggestion({...result,positive:result.positive || finalPositive,negative:result.negative ?? finalNegative,
        originalPositive:finalPositive,originalNegative:finalNegative,workflowId:activeWorkflow?.id});
      toast.success(`${aiProvider} prepared a prompt suggestion for review`);
    } catch (error) {
      toast.error(error?.response?.data?.detail || `${aiProvider} could not improve the prompt`);
    } finally {
      setImprovingPrompt(false);
    }
  };
  const draftSceneIdea = async () => {
    if (aiProvider !== "Ollama") {
      toast.error("Select Ollama as the AI provider in Settings to draft a scene idea locally.");
      return;
    }
    setSceneIdeaBusy(true);
    try {
      const primaryDna = subjects[0]?.dna || {};
      const selectedControls = Object.fromEntries(Object.entries(SCENE_DIRECTOR_FIELDS).map(([key, [section, field]]) => [key, primaryDna[section]?.[field] || ""]));
      const availableChoices = Object.fromEntries(Object.entries(SCENE_DIRECTOR_FIELDS).map(([key, [sectionKey, fieldKey]]) => {
        const section = sectionKey === "custom_scene_frame"
          ? promptCatalog.sections?.find(item => item.key === sectionKey)
          : SECTIONS.find(item => item.key === sectionKey);
        const field = section?.fields?.find(item => item.key === fieldKey);
        let options = fieldOptionValues(field);
        // Do not let suggestions replace a saved outfit or assign solo
        // composition/per-person pose choices to a multi-subject scene.
        if (key === "custom_scene_frame.custom_worn") options = [];
        if (key === "custom_scene_frame.custom_cast") options = subjects.length > 1
          ? []
          : options.filter(value => !/one other|someone off-frame/i.test(value));
        if (subjects.length > 1 && ["pose.action", "pose.angle", "pose.distance", "camera.angle"].includes(key)) options = [];
        return [key, options];
      }));
      const result = await endpoints.aiSceneIdea(compiledPrompt.positive, plainLanguage, activeWorkflow?.name || "", selectedControls, availableChoices);
      setSceneIdeas(Array.isArray(result.concepts) ? result.concepts : []);
      if (!Array.isArray(result.concepts) || result.concepts.length !== 3) throw new Error("Ollama did not return three scene ideas.");
    } catch (error) {
      setSceneIdeas([]);
      toast.error(error?.response?.data?.detail || error.message || "Ollama could not draft a scene idea.");
    } finally {
      setSceneIdeaBusy(false);
    }
  };
  const applySceneIdea = (idea) => {
    setSubjects(current => current.map((subject, index) => {
      if (index !== 0) return subject;
      const dna = {...subject.dna};
      const additions = {};
      Object.entries(idea.selections || {}).forEach(([key, value]) => {
        const [section, field] = SCENE_DIRECTOR_FIELDS[key] || [];
        if (!section || !field || !value || dna[section]?.[field]) return;
        additions[section] = {...(additions[section] || dna[section] || {}), [field]:value};
      });
      return {...subject, dna:{...dna, ...additions}};
    }));
    setPlainLanguage(idea.direction);
    setSceneIdeas([]);
    toast.success("Scene idea applied. Your existing character choices were kept.");
  };
  const effectiveLoraOverrides = useMemo(
    () => ({ ...loraOverrides, ...likenessOverrides(subjects) }),
    [loraOverrides, subjects]
  );

  const save = useMutation({
    mutationFn: async () => {
      // Persist subjects[]. Also mirror Subject A into dna/field_locks for backward compat.
      const payload = {
        name,
        dna: subjects[0]?.dna || {},
        field_locks: subjects[0]?.field_locks || {},
        subjects: subjects.map((s) => ({ id: s.id, label: s.label, dna: s.dna, field_locks: s.field_locks, likeness: s.likeness })),
        active_subject_id: activeSubjectId,
        locks,
        collapsed,
        tags,
        raunch,
        prompt_language: promptLanguage,
        prompt_positive: finalPositive,
        prompt_negative: finalNegative,
      };
      if (isNew) {
        const created = await endpoints.createCharacter(payload);
        return created;
      }
      return endpoints.updateCharacter(id, payload);
    },
    onSuccess: (c) => {
      toast.success("Saved");
      qc.invalidateQueries({ queryKey: ["characters"] });
      qc.invalidateQueries({ queryKey: ["character-tags"] });
      if (isNew && c?.id) nav(`/character/${c.id}/s/${activeSection}${studioSearch}`, { replace: true });
    },
    onError: (e) => toast.error(e?.response?.data?.detail || "Save failed"),
  });

  const compileBatchVariationPrompts = (batchSubjects) => {
    const batchActiveSubject = batchSubjects.find(subject => subject.id === activeSubjectId) || batchSubjects[0];
    const batchActiveDna = batchActiveSubject?.dna || activeDna;
    const promptSubjects = batchSubjects.map((subject) => !isAnyVideoWorkflow && subject?.likeness?.enabled
      ? { ...subject, dna: { ...subject.dna, identity: { ...(subject.dna?.identity || {}), name: "" } } }
      : subject
    );
    const promptDna = !isAnyVideoWorkflow && batchActiveSubject?.likeness?.enabled
      ? { ...batchActiveDna, identity: { ...(batchActiveDna.identity || {}), name: "" } }
      : batchActiveDna;
    const batchCompiled = compileModelPrompts({
      promptFormat: promptFormat === "ollama" ? "compact" : promptFormat,
      promptCatalog,
      promptStyle,
      workflowKind: activeWorkflow?.kind,
      workflowName: activeWorkflow?.name,
      dna: promptDna,
      subjects: promptSubjects,
      isMulti: batchSubjects.length > 1,
      raunch,
      fieldLocks: batchActiveSubject?.field_locks || {},
      sectionLocks: locks,
      workflowPromptTriggers: activeWorkflowPromptTriggers,
      editInstruction: effectiveEditInstruction,
      videoInstruction,
      preserveUnmentioned,
    });
    const batchTranslated = translatePlainLanguage(
      !["qwen_edit", "wan_i2v"].includes(activeCompiler)
        ? resolveReferenceNotes(plainLanguage, batchActiveDna, batchSubjects)
        : plainLanguage,
      activeCompiler
    );
    const batchHasAuthoritativeChromaBodyScale = activeCompiler === "chroma" && [
      batchActiveDna?.physique?.bust_scale,
      batchActiveDna?.physique?.butt_scale,
      batchActiveDna?.physique?.hip_scale,
      batchActiveDna?.physique?.thigh_scale,
      batchActiveDna?.physique?.waist_scale,
      batchActiveDna?.physique?.implant_volume,
    ].some((value) => Number(value) > 0);
    const batchUserText = batchHasAuthoritativeChromaBodyScale
      ? String(batchTranslated.text || "")
          .split(/\n+/)
          .filter((line) => !/^\s*(appearance|build|proportions|framing|composition)\s*:/i.test(line))
          .join("\n")
          .trim()
      : batchTranslated.text;
    const batchLikenessPrompt = likenessTriggerText(batchSubjects);
    const batchGeneratedPositive = [
      languageLead,
      acceptsLikenessPrompt && batchLikenessPrompt,
      batchCompiled.positive,
      batchUserText,
    ].filter(Boolean).join(", ");
    const variationDirective = [
      batchActiveDna?.pose?.action,
      batchActiveDna?.pose?.angle,
      batchActiveDna?.pose?.distance,
      batchActiveDna?.camera?.angle ? `${batchActiveDna.camera.angle} camera angle` : "",
      batchActiveDna?.face?.expression ? `${batchActiveDna.face.expression} expression` : "",
    ].filter(Boolean).join(", ");
    const positiveBase = promptOverride?.trim()
      ? galleryRecipeMode === "exact" ? promptOverride : [promptOverride.trim(), variationDirective].filter(Boolean).join(", ")
      : batchGeneratedPositive;
    const assembled = assembleFinalPrompts({
      positive: positiveBase,
      negative: galleryRecipeMode === "exact" && promptOverride ? negativePromptOverride : negativePromptOverride || batchCompiled.negative,
      compiler: activeCompiler,
      negativeStrategy: batchCompiled.negativeStrategy,
      photographic: promptPolicy.photographic,
      workflowKind: activeWorkflow?.kind, promptStyle,
      loraTriggers: activeLoraTriggers,
      exact: galleryRecipeMode === "exact" && !!promptOverride,
      budgetWords: batchCompiled.promptBudget,
    });
    return { positive: assembled.positive, negative: assembled.negative,
      finalAssembly: assembled.assembly, compilerMeta:{...batchCompiled,finalAssembly:assembled.assembly}, sceneReview: batchCompiled.sceneReview };

  };

  const doDispatch = async (options) => {
    if (dispatching || dispatchInFlight.current) return;
    dispatchInFlight.current=true;
    try {
    const sourceSubjects=options?.studioSubjects || subjects;
    const videoClips=Array.isArray(options?.studioVideoClips)?options.studioVideoClips:[];
    const isVideoSequence=videoClips.length>0;
    const surprise=!!options?.studioSubjects;
    if(surprise && (activeWorkflow?.kind!=='image' || poseAssistEnabled || promptFormat==='ollama' || promptOverride.trim() || negativePromptOverride.trim()))return;
    const surprisePrompts=surprise?compileBatchVariationPrompts(sourceSubjects):null;
    const dispatchAnalysis=surprise?analyzePromptQuality({positive:surprisePrompts.positive,dna:(sourceSubjects.find(s=>s.id===activeSubjectId)||sourceSubjects[0]).dna,workflow:activeWorkflow,context:preflightContext,compilerMeta:surprisePrompts.compilerMeta}):promptAnalysis;
    if (smartBatchMode && smartShootPending) {
      toast.info("Your photoshoot is still in progress. Follow each shot in the director.");
      return;
    }
    if (ollamaCompiled.pending) {toast.error('Wait for Ollama compilation or switch to Compact.');return;}
    if (!workflowId) {
      toast.error("Pick a workflow first (Settings → Workflow library)");
      return;
    }
    if (isVideoSequence && (!isAnyVideoWorkflow || videoClips.length>20 || videoClips.some(clip=>!String(clip?.instruction||"").trim()))) {toast.error("Choose a video workflow and add a prompt or motion description to every queued clip.");return;}
    if (!isImageFirst && !isVideoSequence && dispatchAnalysis.blockers.length) {
      toast.error(dispatchAnalysis.blockers[0].message);
      return;
    }
    const incompleteLikeness = sourceSubjects.find((subject) => subject?.likeness?.enabled && (!subject.likeness.node_id || !subject.likeness.lora_name));
    if (!isImageFirst && incompleteLikeness) {
      toast.error(`Finish the Likeness LoRA setup for Subject ${incompleteLikeness.label || "A"}`);
      return;
    }
    if (isFaceWorkflow && !referenceImage?.name) {
      toast.error("Upload a reference photograph before using Face Preserve");
      return;
    }
    if (isQwenReferenceWorkflow && qwenEditVariant === "pose" && !poseReferenceImage?.name) {
      toast.error("Upload a target pose image for AnyPose");
      return;
    }
    if (isEditWorkflow && !referenceImage?.name) {
      toast.error("Upload a source image before using Qwen Image Edit");
      return;
    }
    if (isEnhanceWorkflow && !referenceImage?.name) {
      toast.error("Upload an image before using Image Repair & Enhance");
      return;
    }
    if (isVariationWorkflow && !referenceImage?.name) {
      toast.error("Upload a source image before creating variations");
      return;
    }
    if (isEnhanceWorkflow && repairTargets.length === 0 && !repairInstruction.trim()) {
      toast.error("Choose at least one repair target or write a repair instruction");
      return;
    }
    if (isEditWorkflow && !effectiveEditInstruction.trim()) {
      toast.error(editMode === "new_pose" ? "Choose a pose or describe the new body motion" : "Describe the change you want Qwen to make");
      return;
    }
    if (isVideoWorkflow && !referenceImage?.name) {
      toast.error("Upload a starting image before using WAN Image to Video");
      return;
    }
    if ((isVideoWorkflow || isTextVideoWorkflow) && !videoInstruction.trim() && !isVideoSequence) {
      toast.error(isTextVideoWorkflow
        ? "Describe the video you want to create"
        : "Describe the movement you want WAN to create");
      return;
    }

    if (isKrea2) {
      const readiness = krea2Status || await endpoints.krea2Status();
      qc.setQueryData(["krea2-status"], readiness);
      if (!readiness?.ready) {
        toast.error(`Krea 2 setup needs: ${(readiness?.missing || []).join(", ") || "local ComfyUI check"}`);
        return;
      }
    }

    if (poseAssistEnabled && !isVariationWorkflow && !isAnyVideoWorkflow) {
      if (!poseAssistAvailable) {
        toast.error("Pose Assist workflows are not installed. Use Install Pose Assist in the Create step.");
        return;
      }
      const readiness = poseAssistStatus || await endpoints.poseAssistStatus();
      if (!readiness?.ready) {
        qc.setQueryData(["pose-assist-status"], readiness);
        toast.error(`Pose Assist setup needs: ${(readiness?.missing || []).join(", ") || "local ComfyUI check"}`);
        return;
      }
      if (!poseReferenceImage?.name) {
        toast.error("Choose a pose-reference image for Pose Assist.");
        return;
      }
      if (activeRecipeFamily !== "image") {
        toast.error("Pose Assist is currently available for still-image creation.");
        return;
      }

      setDispatching(true);
      setPoseAssistStage("foundation");
      try {
        const baseSeed = chromaSettings.seed !== ""
          ? Number(chromaSettings.seed)
          : Math.floor(Math.random() * 2147483647);
        const sharedSubjects = subjects.map((s) => ({
          label: s.label,
          dna: s.dna,
          field_locks: s.field_locks || {},
          likeness: s.likeness,
        }));
        const foundationPrompts = assembleFinalPrompts({
          positive: ["Follow the supplied pose reference closely. Preserve coherent human anatomy, subject count, joint placement, and limb connections.", positiveBeforeLoraTriggers].filter(Boolean).join(" "),
          negative: finalNegative,
          compiler: resolvePromptCompiler({promptStyle:poseAssistFoundationWorkflow.prompt_style, workflowKind:poseAssistFoundationWorkflow.kind, workflowName:poseAssistFoundationWorkflow.name}),
          negativeStrategy: "zeroed", photographic: true,
        });

        const foundationQueued = await endpoints.dispatchRender({
          character_id: isNew ? undefined : id,
          dna: subjects[0]?.dna || {},
          subjects: sharedSubjects,
          locks,
          prompt_language: promptLanguage,
          quality_tier: qualityTier,
          prompt_positive: foundationPrompts.positive,
          prompt_negative: foundationPrompts.negative,
          workflow_id: poseAssistFoundationWorkflow.id,
          operation: "pose_foundation",
          reference_image: poseReferenceImage.name,
          control_strength: poseAssistStrength,
          control_start: 0,
          control_end: 0.65,
          hidden_from_gallery: true,
          width: chromaSettings.width,
          height: chromaSettings.height,
          batch_size: 1,
          steps: qualityTier === "quality" ? 32 : qualityTier === "draft" ? 22 : 28,
          sampler_name: "euler",
          seed: baseSeed,
        });
        setBatchRenders([foundationQueued]);
        setSelectedBatchRenderId(foundationQueued.id);
        setActiveRender(foundationQueued);

        const foundation = await waitForQueuedRender(foundationQueued.id, setActiveRender);
        if (foundation.status !== "done") {
          throw new Error(foundation.error || "FLUX pose foundation did not complete.");
        }

        const foundationId = foundation.render_id || foundation.id;
        setPoseAssistStage("handoff");
        const prepared = await endpoints.prepareRenderReference(foundationId);

        setPoseAssistStage("polish");
        const polishPrompts = assembleFinalPrompts({
          positive: [
            "Preserve the supplied image's exact pose, limb placement, subject count, framing, and overall silhouette.",
            finalPositive,
            "Refine photographic realism, face detail, skin texture, lighting, and material detail without changing the established body geometry.",
          ].filter(Boolean).join(" "),
          negative: finalNegative,
          compiler: resolvePromptCompiler({promptStyle:poseAssistPolishWorkflow.prompt_style, workflowKind:poseAssistPolishWorkflow.kind, workflowName:poseAssistPolishWorkflow.name}),
          negativeStrategy: compiledPrompt.negativeStrategy,
        });

        const finalQueued = await endpoints.dispatchRender({
          character_id: isNew ? undefined : id,
          dna: subjects[0]?.dna || {},
          subjects: sharedSubjects,
          locks,
          prompt_language: promptLanguage,
          quality_tier: qualityTier,
          scene_review: compiledPrompt.sceneReview,
          prompt_positive: polishPrompts.positive,
          prompt_negative: polishPrompts.negative,
          workflow_id: poseAssistPolishWorkflow.id,
          parent_render_id: foundationId,
          operation: "pose_polish",
          reference_image: prepared.name,
          refine_denoise: poseAssistPolish,
          hidden_from_gallery: false,
          steps: chromaSettings.steps,
          cfg: chromaSettings.cfg,
          sampler_name: chromaSettings.sampler,
          scheduler: chromaSettings.scheduler,
          selected_lora_name: selectedLora.name || "",
          selected_lora_strength: selectedLora.strength,
          selected_lora_triggers: selectedLora.triggerWords || [],
          selected_loras: [selectedLora, ...(showSecondLora ? [secondaryLora] : [])]
            .filter((lora) => lora.name)
            .map((lora) => ({ name: lora.name, strength: lora.strength, triggers: lora.triggerWords || [] })),
          seed: (baseSeed + 1) % 2147483647,
        });
        setBatchRenders([finalQueued]);
        setSelectedBatchRenderId(finalQueued.id);
        setActiveRender(finalQueued);

        const finalRender = await waitForQueuedRender(finalQueued.id, setActiveRender);
        setBatchRenders([finalRender]);
        setSelectedBatchRenderId(finalRender.id);
        setActiveRender(finalRender);

        if (finalRender.status !== "done") {
          throw new Error(finalRender.error || "Chroma polish did not complete.");
        }

        setPoseAssistStage("done");
        qc.invalidateQueries({ queryKey: ["renders"] });
        toast.success("Pose Assist complete · FLUX pose + Chroma polish");
      } catch (error) {
        setPoseAssistStage("");
        toast.error(error?.response?.data?.detail || error?.message || "Pose Assist failed");
      } finally {
        setDispatching(false);
      }
      return;
    }

    if(surprise)setSubjects(sourceSubjects);
    const isSmartShoot = !surprise && (activeRecipeFamily === "image" || isFaceWorkflow || isEditWorkflow || isVariationWorkflow) && renderCount > 1 && smartBatchMode;
    setSmartShootRun(isSmartShoot ? {
      label: resolvePhotoshootPreset(smartBatchPreset, customPhotoshootPresets).label,
      shots: smartPhotoshootPlan.map(shot => ({ ...shot })), requests: [], queuing: true, error: '',
    } : null);
    setDispatching(true);
    try {
      const requestedCount = isVideoSequence ? videoClips.length : !surprise && (activeRecipeFamily === "image" || (smartBatchMode && (isFaceWorkflow || isEditWorkflow || isVariationWorkflow))) ? renderCount : 1;
      const baseSeed = activeRecipeFamily === "image" && chromaSettings.seed !== ""
        ? Number(chromaSettings.seed)
        : Math.floor(Math.random() * 2147483647);
      const queuedRenders = [];
      let overBudgetBatchPrompts = 0;
      for (let imageIndex = 0; imageIndex < requestedCount; imageIndex += 1) {
        const uniqueSeed = batchSeed(baseSeed, imageIndex, batchSeedMode);
        const smartVariation = requestedCount > 1 && smartBatchMode
          ? smartPhotoshootVariation({
              subjects,
              promptCatalog,
              index: imageIndex,
              preset: smartBatchPreset,
              plan: smartPhotoshootPlan,
              options: plannedSmartOptions,
              customPresets: customPhotoshootPresets,
              strength: smartBatchStrength,
            })
          : null;
        const usePoseVariation = requestedCount > 1 && ["pose", "pose_camera"].includes(batchSeedMode);
        const useCameraVariation = requestedCount > 1 && ["camera", "pose_camera"].includes(batchSeedMode);
        const poseVariation = smartVariation
          ? { subjects: smartVariation.subjects, pose: smartVariation.plan.pose || null }
          : usePoseVariation
            ? batchPoseVariation({
                subjects,
                sections: SECTIONS,
                promptCatalog,
                index: imageIndex,
                seed: baseSeed,
                poseFocus: smartBatchOptions.poseFocus || [],
              })
            : { subjects:sourceSubjects, pose: null };
        const cameraVariation = smartVariation
          ? { subjects: smartVariation.subjects, camera: smartVariation.plan.camera || null }
          : useCameraVariation
            ? batchCameraVariation({
                subjects: poseVariation.subjects,
                index: imageIndex,
                seed: baseSeed + 7919,
              })
            : { subjects: poseVariation.subjects, camera: null };
        const dispatchSubjects = smartVariation?.subjects || cameraVariation.subjects;
        const hasBatchVariation = surprise || !!smartVariation?.changed || !!poseVariation.pose || !!cameraVariation.camera;
        const batchPrompts = hasBatchVariation
          ? compileBatchVariationPrompts(dispatchSubjects)
          : { positive: finalPositive, negative: finalNegative, sceneReview: compiledPrompt.sceneReview };
        if (hasBatchVariation && batchPrompts.finalAssembly?.overBudgetWords > 0) overBudgetBatchPrompts += 1;
        const timelineClip=isVideoSequence?videoClips[imageIndex]:null;
        let r;
        try {
          r = await endpoints.dispatchRender({
        character_id: isNew ? undefined : id,
        // Send primary subject DNA (backward compat) + all subjects for future backend use.
        dna: dispatchSubjects[0]?.dna || {},
        subjects: dispatchSubjects.map((s) => ({
          label: s.label,
          dna: s.dna,
          field_locks: s.field_locks || {},
          likeness: isImageFirst || isAnyVideoWorkflow ? undefined : s.likeness,
        })),
        locks,
        prompt_language: promptLanguage,
        quality_tier: qualityTier,
        ...generationPromptFields(promptPolicy, {positive:editMode === "body_adjust" && isVariationWorkflow
          ? bodyAdjustInstruction : batchPrompts.positive, negative:batchPrompts.negative}),
        scene_review: batchPrompts.sceneReview,
        workflow_id: workflowId,
        ...builderLoraFields(promptPolicy, {primary:selectedLora,
          secondary:showSecondLora ? secondaryLora : null, overrides:effectiveLoraOverrides}),
        krea_style: "none",
        krea_lora_strength: 0.8,
        parent_render_id: sourceRenderId || undefined,
        operation: isQwenReferenceWorkflow ? `qwen_${qwenEditVariant}` : isVariationWorkflow ? (editMode === "body_adjust" ? "body_adjust_chroma" : "variation") : sourceRenderId
          ? (isVideoWorkflow ? "animate" : isFaceWorkflow ? "face_reference" : editMode === "new_pose" ? "new_pose" : "edit")
          : "render",
        width: activeRecipeFamily === "image" ? renderSettings.width : undefined,
        height: activeRecipeFamily === "image" ? renderSettings.height : undefined,
        batch_size: activeRecipeFamily === "image" ? 1 : undefined,
        steps: activeRecipeFamily === "image" ? renderSettings.steps : undefined,
        cfg: activeRecipeFamily === "image" ? renderSettings.cfg : undefined,
        sampler_name: activeRecipeFamily === "image" ? renderSettings.sampler : undefined,
        scheduler: activeRecipeFamily === "image" ? renderSettings.scheduler : undefined,
        seed: activeRecipeFamily === "image" || isQwenReferenceWorkflow || isSmartShoot ? uniqueSeed : undefined,
        reference_image: (isFaceWorkflow || isEditWorkflow || isEnhanceWorkflow || isVideoWorkflow || isVariationWorkflow) ? referenceImage?.name : undefined,
        reference_source_render_id: referenceImage?.source_render_id || undefined,
        pose_reference_image: isQwenReferenceWorkflow && qwenEditVariant === "pose" ? poseReferenceImage?.name : undefined,
        qwen_reference_notes: isQwenReferenceWorkflow ? qwenReferenceNotes : undefined,
        qwen_camera_azimuth: isQwenReferenceWorkflow ? qwenCamera.azimuth : undefined,
        qwen_camera_elevation: isQwenReferenceWorkflow ? qwenCamera.elevation : undefined,
        qwen_camera_distance: isQwenReferenceWorkflow ? qwenCamera.distance : undefined,
        qwen_camera_denoise: isQwenReferenceWorkflow && qwenEditVariant === "camera" ? qwenCamera.denoise : undefined,
        qwen_camera_lora_strength: isQwenReferenceWorkflow && qwenEditVariant === "camera" ? qwenCamera.loraStrength : undefined,
        refine_denoise: isVariationWorkflow
          ? (editMode === "body_adjust"
              ? Math.min(0.36, 0.16 + (Math.abs(bodyAdjustAmount - 50) / 50) * 0.20)
              : variationDenoise)
          : undefined,
        face_strength: faceStrength,
        faceid_v2_strength: faceIdV2Strength,
        edit_instruction: isEnhanceWorkflow
          ? (repairInstruction.trim() || "Correct the selected technical defects naturally.")
          : isEditWorkflow ? (isSmartShoot ? batchPrompts.positive : finalPositive) : undefined,
        preserve_unmentioned: preserveUnmentioned,
        repair_targets: isEnhanceWorkflow ? repairTargets : [],
        repair_strength: repairStrength,
        video_instruction: timelineClip?.instruction ?? videoInstruction,
        video_frames: timelineClip?.frames ?? videoFrames,
        video_fps: timelineClip?.fps ?? videoFps,
        video_sequence_id: timelineClip?.sequenceId,
        video_sequence_label: timelineClip?.sequenceLabel,
        video_clip_id: timelineClip?.clipId,
        video_clip_label: timelineClip?.clipLabel,
        video_clip_index: timelineClip?.clipIndex,
        video_width: videoWidth,
        video_height: videoHeight,
      
          });
        } catch (error) {
          if (isSmartShoot) setSmartShootRun(current => ({ ...current, error: `${queuedRenders.length} shots submitted. Could not queue shot ${imageIndex + 1}: ${error?.response?.data?.detail || error.message || 'Dispatch failed'}` }));
          if (!queuedRenders.length) throw error;
          toast.error(`${queuedRenders.length} of ${requestedCount} ${isVideoSequence ? "video clips" : "images"} queued. The next request failed: ${error?.response?.data?.detail || error.message}`);
          break;
        }
        queuedRenders.push(r);
        if (isSmartShoot) setSmartShootRun(current => ({ ...current, requests: [...queuedRenders] }));
        setBatchRenders([...queuedRenders]);
      }
      if (overBudgetBatchPrompts) toast.info(`${overBudgetBatchPrompts} batch prompt${overBudgetBatchPrompts === 1 ? " is" : "s are"} above word guidance`, {
        description: "All selected details were kept. Try Compact or simplify optional wording for future runs.",
      });
      const latestRender = queuedRenders[queuedRenders.length - 1];
      setBatchRenders(queuedRenders);
      setSelectedBatchRenderId(queuedRenders[0]?.id || null);
      setActiveRender(queuedRenders[0] || latestRender);
      if (queuedRenders.length === requestedCount) toast.success(isVideoSequence
        ? `Added ${queuedRenders.length} video clips to the queue`
        : requestedCount > 1
          ? `Added ${queuedRenders.length} images to the queue · unique seeds`
        : (latestRender.status === "queued"
          ? `Added to queue${latestRender.queue_position ? ` · position #${latestRender.queue_position}` : ""}`
          : `Render ${latestRender.status}`));
    } catch (e) {
      if (isSmartShoot) setSmartShootRun(current => ({ ...current, error: current?.error || e?.response?.data?.detail || e.message || 'Dispatch failed' }));
      toast.error(e?.response?.data?.detail || "Dispatch failed");
    } finally {
      if (isSmartShoot) setSmartShootRun(current => ({ ...current, queuing: false }));
      setDispatching(false);
    }
    } catch(error) { toast.error(error?.message || "Could not prepare the render"); }
    finally { dispatchInFlight.current=false; }
  };

  const clearFinishedRenderSession = () => {
    setSmartShootRun(null);
    setActiveRender(null);
    setBatchRenders([]);
    setSelectedBatchRenderId(null);
    setPoseAssistStage("");
  };

  const keepFinishedRender = () => {
    clearFinishedRenderSession();
    qc.invalidateQueries({ queryKey: ["renders"] });
    toast.success("Kept in Gallery");
  };

  const queueVariationFromFinishedRender = async () => {
    if (!activeRender) return;
    setPostRenderBusy("variation");
    try {
      const sourceId = activeRender.render_id || activeRender.id;
      const queued = await endpoints.recreateRender(sourceId, true);
      setBatchRenders([queued]);
      setSelectedBatchRenderId(queued.id);
      setActiveRender(queued);
      qc.invalidateQueries({ queryKey: ["queue"] });
      qc.invalidateQueries({ queryKey: ["renders"] });
      toast.success("Variation added to the queue", {
        description: queued.queue_position ? `Queue position #${queued.queue_position}` : undefined,
      });
    } catch (error) {
      toast.error(error?.response?.data?.detail || "Could not queue a variation");
    } finally {
      setPostRenderBusy("");
    }
  };

  const reuseFinishedRender = async (targetKind) => {
    if (!activeRender) return;
    const target = workflows.find((workflow) => workflow.kind === targetKind);
    if (!target) {
      toast.error(`No ${targetKind === "video" ? "image-to-video" : "image-edit"} workflow is configured. Add one in Settings first.`);
      return;
    }
    setPostRenderBusy(targetKind === "video" ? "animate" : "edit");
    try {
      const sourceId = activeRender.render_id || activeRender.id;
      const preview = activeRender.output_files?.[0] || "";
      const reference = await endpoints.prepareRenderReference(sourceId);
      setWorkflowId(target.id);
      setLoraOverrides({});
      setReferenceImage(reference);
      setSourceRenderId(sourceId);
      setReferencePreview(preview);
      setEditMode("standard");
      setEditInstruction("");
      setVideoInstruction("");
      clearFinishedRenderSession();
      setMobileStudioMode("simple");
      setMobileStudioStep("create");
      toast.success(targetKind === "video" ? "Image ready to animate" : "Image ready to edit");
      window.requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: "smooth" }));
    } catch (error) {
      toast.error(error?.response?.data?.detail || `Could not load image for ${targetKind === "video" ? "animation" : "editing"}`);
    } finally {
      setPostRenderBusy("");
    }
  };

  const returnToCharacterFromResult = () => {
    clearFinishedRenderSession();
    openMobileStudioStep(studioSteps.some((step) => step.id === "character") ? "character" : "start");
  };

  useBuilderRenderPolling({batchRenders, selectedBatchRenderId, activeRender,
    setBatchRenders, setSelectedBatchRenderId, setActiveRender});

  const exportJson = () => {
    const blob = new Blob(
      [JSON.stringify({ name, subjects, locks, tags }, null, 2)],
      { type: "application/json" }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(name || "character").replace(/\s+/g, "_")}.dna.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const importJson = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);
        if (parsed.name) setName(parsed.name);
        if (Array.isArray(parsed.subjects) && parsed.subjects.length) {
          const subs = subjectsFromCharacter({ subjects: parsed.subjects });
          setSubjects(subs);
          setActiveSubjectId(subs[0].id);
        } else if (parsed.dna) {
          const subs = subjectsFromCharacter({ dna: parsed.dna, field_locks: parsed.field_locks });
          setSubjects(subs);
          setActiveSubjectId(subs[0].id);
        }
        if (parsed.locks) setLocks(parsed.locks);
        if (Array.isArray(parsed.tags)) setTags(parsed.tags);
        toast.success("Imported");
      } catch { toast.error("Invalid JSON"); }
    };
    reader.readAsText(file);
  };

  const runSuggest = async (sectionKey, visibleFields) => {
    if(locks[sectionKey])return;
    try {
      const res = await endpoints.aiSuggest(sectionKey, activeDna);
      const first = res.options?.[0];
      if (first) {
        const suggested={...(activeDna[sectionKey] || {}),...first};
        setSection(sectionKey,visibleFields?scopedFootEdit(activeDna[sectionKey] || {},suggested,visibleFields.filter(field=>!activeFieldLocks[sectionKey]?.[field.key])):suggested);
        toast.success(`Suggested ${sectionKey}`);
      }
    } catch (e) {
      toast.error(e?.response?.data?.detail || "AI suggest failed");
    }
  };

  // -------- Subject switcher actions --------
  const addSubject = () => {
    if (subjects.length >= MAX_SUBJECTS) {
      toast.error(`Max ${MAX_SUBJECTS} subjects`);
      return;
    }
    const seeded = seedSubjectFromPairing(primaryDna, subjects.length);
    const label = subjectLabel(subjects.length);
    const newSub = makeSubject({ label, dna: seeded });
    setSubjects(cur => {
      const expanded = [...cur, newSub];
      const scenario = { ...cur[0].dna.scenario, cast_size: ["solo", "duo", "trio", "foursome"][expanded.length - 1] };
      const next = applyScenarioSelection(expanded, scenario);
      return applyCastAppearance(next, next[0].dna.scenario, locks);
    });
    setActiveSubjectId(newSub.id);
    toast.success(`Subject ${label} added`);
  };
  const randomizeCast = () => {
    setSubjects((current) => {
      const primary = current[0];
      if (!primary) return current;
      const identity = locks.identity ? primary.dna.identity : randomizeSection("identity", primary.dna.identity, primary.field_locks?.identity, {profile:randomProfile});
      const pairing = primary.dna.scenario?.cast_type;
      const nextIdentity = { ...identity, name: primary.dna.identity?.name || "", age: Math.max(["mother and daughter", "stepmom and stepdaughter", "aunt and niece", "grandma and granddaughter"].includes(pairing) ? 44 : 21, Number(identity.age) || 21), gender: "female" };
      const primaryVariation = { ...primary.dna, identity: nextIdentity };
      ["physique", "face", "hair", "skin"].forEach((section) => {
        if (!locks[section]) primaryVariation[section] = randomizeSection(section, primary.dna[section], primary.field_locks?.[section], {profile:randomProfile});
      });
      const nextPrimary = { ...primary, dna: primaryVariation };
      return preserveSubjectLocks(current, applyCastAppearance([nextPrimary, ...current.slice(1).map((subject, index) => ({
        ...subject,
        dna: { ...subject.dna, ...Object.fromEntries(["identity", "physique", "face", "hair", "skin"].map((section) => [section,
          locks[section] ? subject.dna[section] : seedSubjectFromPairing(primaryVariation, index + 1)[section]])),
          identity: { ...(locks.identity ? subject.dna.identity : seedSubjectFromPairing(primaryVariation, index + 1).identity), name: subject.dna.identity?.name || "", gender: "female" },
        },
      }))], primaryVariation.scenario, locks), locks);
    });
    toast.success("People randomized · scene and outfits kept");
  };
  const randomizePerson = () => {
    setSubjects((current) => {
      const subject = current.find((item) => item.id === activeSubjectId);
      if (!subject) return current;
      const dna = { ...subject.dna };
      for (const section of ["identity", "physique", "face", "hair", "skin"]) {
        if (!locks[section]) dna[section] = randomizeSection(section, subject.dna[section], subject.field_locks?.[section], {profile:randomProfile});
      }
      const pairing = primaryDna.scenario?.cast_type;
      const isMotherPair = ["mother and daughter", "stepmom and stepdaughter"].includes(pairing);
      const minAge = activeSubjectIdx === 0 && isMotherPair ? 44 : 21;
      const age = Math.max(minAge, Number(dna.identity?.age) || 21);
      dna.identity = { ...dna.identity, name: subject.dna.identity?.name || "", age: activeSubjectIdx > 0 && isMotherPair ? Math.min(age, Math.max(21, Number(primaryDna.identity?.age || 44) - 18)) : age };
      if (activeSubjectIdx > 0 && ["twins", "identical twins"].includes(pairing)) {
        dna.identity = { ...primaryDna.identity, name: subject.dna.identity?.name || "" };
        dna.face = { ...primaryDna.face };
      }
      return preserveSubjectLocks(current, applyCastAppearance(current.map((item) => {
        if (item.id === activeSubjectId) return { ...item, dna };
        if (activeSubjectIdx === 0 && isMotherPair && item.id !== activeSubjectId) {
          return { ...item, dna: { ...item.dna, identity: { ...item.dna.identity,
            age: Math.min(Number(item.dna.identity?.age) || 21, Math.max(21, dna.identity.age - 18)),
          } } };
        }
        return item;
      }), current[0]?.dna.scenario, locks), locks);
    });
    toast.success(`Subject ${activeSubject.label} randomized · outfit and scene kept`);
  };
  const randomizerPromptBackup = useRef(null);
  const suiteRandomizers = <details className="rs-builder-panel" open><summary>Randomizer Studio · full characters, categories & saved suites</summary><RandomizerSuites
    people={subjects.map(subject=>({...subject,locks:{...subject.locks,...Object.fromEntries(Object.entries(locks).filter(([,value])=>value))}}))} active={activeSubjectIdx} busy={dispatching || !!postRenderBusy}
    onApply={(next,meta)=>{
      if(meta.undo){if(randomizerPromptBackup.current && !promptOverride && !negativePromptOverride){setPromptOverride(randomizerPromptBackup.current.positive);setNegativePromptOverride(randomizerPromptBackup.current.negative);}}
      else {randomizerPromptBackup.current={positive:promptOverride,negative:negativePromptOverride};setPromptOverride('');setNegativePromptOverride('');}
      setSubjects(current=>current.map((subject,index)=>({...subject,dna:next[index].dna})));
    }}/></details>;
  const randomizeCustomPhoto = (preset) => {
    const result = applyCustomRandomizer(subjects, preset, locks);
    if (result.applied) { setSubjects(result.subjects); toast.success(`${preset.name} applied · review before generating`); }
    else toast.warning("Randomizer needs review", {description:result.issues.join(" ")});
  };
  const randomizePhoto = (scope) => {
    const result = randomizePhotoSubjects(subjects, scope, locks);
    setSubjects(result.subjects);
    if (result.issues.length) toast.warning("Setup needs review", {description: result.issues.join(" ")});
    else toast.success("Natural photo variation ready · people and locks kept");
  };
  const randomizeScene = () => {
    if (randomProfile === "natural") { randomizePhoto("scene"); return; }
    setSubjects((current) => current.map((subject, index) => {
      const next = { ...subject.dna };
      for (const section of index === 0 ? ["pose", "scene", "lighting", "camera", "style"] : ["pose"]) {
        if (!locks[section]) next[section] = randomizeSection(section, subject.dna[section], subject.field_locks?.[section], {profile:randomProfile});
      }
      return { ...subject, dna: next };
    }));
    toast.success("Scene randomized · people kept");
  };
  const removeSubject = (subjectId) => {
    if (subjects.length <= 1) return;
    setSubjects((cur) => {
      const filtered = cur.filter((s) => s.id !== subjectId);
      // Re-label sequentially so A, B, C stays contiguous
      const relabeled = filtered.map((s, i) => ({ ...s, label: subjectLabel(i) }));
      return applyScenarioSelection(relabeled, { ...relabeled[0].dna.scenario,
        cast_size: ["solo", "duo", "trio", "foursome"][relabeled.length - 1] });
    });
    // If we removed the active one, snap to Subject A
    if (subjectId === activeSubjectId) setActiveSubjectId(subjects[0].id);
  };
  const copyPrimaryToActive = () => {
    if (activeSubjectIdx === 0) {
      toast.error("Copy target is Subject A itself");
      return;
    }
    const cloneDna = JSON.parse(JSON.stringify(primaryDna));
    // Preserve name — copies shouldn't have the same name field
    cloneDna.identity = { ...cloneDna.identity, name: "" };
    updateActiveSubject(() => ({ dna: cloneDna }));
    toast.success(`Copied Subject A → Subject ${activeSubject.label}`);
  };
  const randomizeActive = () =>
    updateActiveSubject((s) => ({
      dna: randomizeDna(s.dna, { ...locks, kink: true, scenario: true, watersports: true }, s.field_locks, { profile: randomProfile }),
    }));
  const randomizeAllSubjects = () => {
    const nonPlayLocks = { ...locks, kink: true, scenario: true, watersports: true };
    setSubjects((cur) => {
      const next = cur.map(s => ({...s,dna:randomizeDna(s.dna, nonPlayLocks, s.field_locks, {profile:randomProfile})}));
      return randomProfile === 'natural' ? coherePhotoCast(next, locks) : next;
    });
    toast.success(`Randomized ${subjects.length} subject${subjects.length > 1 ? "s" : ""} · Play preserved`);
  };
  const randomizeSceneMode = (mode) => {
    const footwearPhoto = randomProfile === "natural" && mode.includes("feet");
    const base = randomSceneSubjects(subjects, footwearPhoto ? (mode.startsWith("duo") ? "duo" : "solo") : mode, randomProfile, locks);
    const next = footwearPhoto ? randomizePhotoSubjects(base, "footwear", locks).subjects : base;
    setSubjects(next);
    setActiveSubjectId(next[0].id);
    setMobileStudioStep("create");
    toast.success("Random scene ready for review");
  };
  const resetCharacter = () => {
    if (!window.confirm("Reset the current editor to its defaults? This clears its unsaved changes and draft. It does not delete the saved character, but saving afterward will replace the saved version.")) return;
    clearBuilderDraft(draftId);
    if (referencePreview) URL.revokeObjectURL(referencePreview);
    const freshDna = JSON.parse(JSON.stringify(DEFAULT_DNA));
    freshDna.scenario = { ...freshDna.scenario, cast_size: "solo", cast_type: "none" };
    const fresh = makeSubject({ label: "A", dna: freshDna });
    setName("Untitled");
    setSubjects([fresh]);
    setActiveSubjectId(fresh.id);
    setLocks({});
    setCollapsed({});
    setTags([]);
    setMediaImportSummary(null);
    const existingDraft = readBuilderDraft(draftId) || {};
    if (existingDraft.mediaImportSummary) {
      const { mediaImportSummary: _removedSummary, ...rest } = existingDraft;
      writeBuilderDraft(draftId, rest);
    }
    setRaunch(false);
    setPromptLanguage("editorial");
    setLoraOverrides({});
    setSelectedLora({ name: "", strength: 0.8, triggerWords: [] });
    setSecondaryLora({ name: "", strength: 0.8, triggerWords: [] });
    setShowSecondLora(false);
    setPlainLanguage("");
    setPromptOverride("");
    setNegativePromptOverride("");
    setAiPromptSuggestion(null);
    setReferenceImage(null);
    setReferencePreview("");
    setSourceRenderId(null);
    setActiveRender(null);
    setBatchRenders([]);
    setSelectedBatchRenderId(null);
    setRenderCount(1);
    setEditInstruction("");
    setEditMode("standard");
    setBodyAdjustRegion("glutes");
    setBodyAdjustAmount(50);
    setPoseTarget("");
    setPoseNotes("");
    setPoseLocks(DEFAULT_POSE_LOCKS);
    setReferenceStudioView("simple");
    setReferenceRecipe("balanced");
    setReferenceStrengths(DEFAULT_REFERENCE_STRENGTHS);
    clearPoseReference();
    setRepairTargets(["face", "hands"]);
    setRepairInstruction("");
    setRepairAnalysis("");
    setVideoInstruction("");
    setVideoImageAnalysis("");
    setFaceStrength(1.1);
    setFaceIdV2Strength(1.4);
    setRepairStrength(0.45);
    setPreserveUnmentioned(true);
    setMobileStudioStep("start");
    setChromaSettings({
      width: 768,
      height: 1152,
      steps: 26,
      cfg: 3.8,
      batchSize: 1,
      sampler: "euler",
      seed: "",
    });
    goSection("scenario");
    toast.success("Character reset to defaults");
  };

  const expectedCount = expectedSubjectCount(primaryDna);

  const mobileStudioSummary = useMemo(() => {
    const values = [];
    if (mobileStudioStep === "start") {
      values.push(activeDna.identity?.ethnicity, activeDna.identity?.archetype);
      if (activeDna.identity?.age) values.push(`age ${activeDna.identity.age}`);
    } else if (mobileStudioStep === "character") {
      values.push(
        activeDna.physique?.body_type,
        activeDna.hair?.color,
        activeDna.hair?.style,
        activeDna.wardrobe?.outfit_preset
      );
      if (studioProfile.specialtySection === "feet") {
        values.push(activeDna.feet?.framing, activeDna.feet?.pedicure);
      }
    } else if (mobileStudioStep === "scene") {
      values.push(
        activeDna.pose?.action,
        activeDna.scene?.environment,
        activeDna.lighting?.mood || activeDna.lighting?.style
      );
      if (studioProfile.specialtySection === "watersports") {
        values.push(activeDna.watersports?.container, activeDna.watersports?.phase);
      }
    } else if (mobileStudioStep === "create") {
      values.push(activeWorkflow?.name, qualityTier);
      if (activeRecipeFamily === "image") values.push(`${renderCount} image${renderCount === 1 ? "" : "s"}`);
    }
    return values.filter((value) => value && value !== "none").slice(0, 4).join(" · ");
  }, [activeDna, activeRecipeFamily, activeWorkflow?.name, mobileStudioStep, qualityTier, renderCount, studioProfile.specialtySection]);

  const mobileCreateSummaries = useMemo(() => {
    const compact = (...values) => values.filter((value) => value && value !== "none").slice(0, 4).join(" · ");
    return {
      character: compact(
        activeDna.identity?.ethnicity,
        activeDna.physique?.body_type,
        activeDna.hair?.color,
        activeDna.wardrobe?.outfit_preset
      ),
      scene: compact(
        activeDna.pose?.action,
        activeDna.scene?.environment,
        activeDna.lighting?.mood || activeDna.lighting?.style,
        activeDna.camera?.aspect_ratio
      ),
      fineTune: compact(
        activeDna.scenario?.cast_size,
        activeDna.scenario?.roleplay,
        (activeDna.scenario?.explicit_level || 0) > 0 ? `explicit ${activeDna.scenario.explicit_level}%` : "",
      ),
    };
  }, [activeDna]);

  const naturalPhotoIssues = useMemo(() => randomProfile === "natural" ? photoCastIssues(subjects) : [], [subjects, randomProfile]);
  const photoConsistencyNotice = naturalPhotoIssues.length > 0 ? <div role="status" className="rounded-xl border border-amber-400/30 p-3 text-xs text-amber-200">
    <b>Review photo consistency</b><ul className="mt-2 space-y-1">{naturalPhotoIssues.map(issue => <li key={issue}>{issue}</li>)}</ul>
    <p className="mt-2">Locked choices are kept. Edit or unlock conflicting settings before generating. Custom text and the generated image need your review.</p>
  </div> : null;

  const mobileCreateIssues = useMemo(() => {
    const issues = [];
    if (ollamaCompiled.pending) issues.push("Waiting for Ollama compilation.");
    if (!activeWorkflow) issues.push("Choose a workflow.");
    if (poseAssistEnabled && !isVariationWorkflow && !isAnyVideoWorkflow && !poseAssistAvailable) issues.push("Install Pose Assist workflows.");
    if (poseAssistEnabled && !isVariationWorkflow && !isAnyVideoWorkflow && poseAssistStatus && !poseAssistStatus.ready && poseAssistAvailable) {
      issues.push(`Pose Assist setup needs: ${(poseAssistStatus.missing || []).join(", ") || "local ComfyUI check"}.`);
    }
    if (poseAssistEnabled && !isVariationWorkflow && !isAnyVideoWorkflow && !poseReferenceImage?.name) issues.push("Add a pose reference for Pose Assist.");
    if (isKrea2 && krea2Status && !krea2Status.ready) {
      issues.push(`Krea 2 setup needs: ${(krea2Status.missing || []).join(", ") || "local ComfyUI check"}.`);
    }
    (!isImageFirst ? promptAnalysis.blockers : []).slice(0, 2).forEach((blocker) => {
      if (blocker?.message && !issues.includes(blocker.message)) issues.push(blocker.message);
    });
    const incompleteLikeness = subjects.find((subject) => subject?.likeness?.enabled && (!subject.likeness.node_id || !subject.likeness.lora_name));
    if (incompleteLikeness && !isImageFirst) issues.push(`Finish Likeness LoRA setup for Subject ${incompleteLikeness.label || "A"}.`);
    if (isQwenReferenceWorkflow && qwenEditVariant === "pose" && !poseReferenceImage?.name) issues.push("Add a target pose image for AnyPose.");
    if (isVariationWorkflow && !referenceImage?.name) issues.push("Add the source image you want to vary.");
    if ((isFaceWorkflow || isEditWorkflow || isEnhanceWorkflow || isVideoWorkflow) && !referenceImage?.name) {
      issues.push(
        isFaceWorkflow ? "Add a face reference image." :
        isVideoWorkflow ? "Add a starting image for the video." :
        isEnhanceWorkflow ? "Add the image you want to repair." :
        "Add the source image you want to edit."
      );
    }
    if (isEnhanceWorkflow && repairTargets.length === 0 && !repairInstruction.trim()) {
      issues.push("Choose a repair target or write a repair instruction.");
    }
    if (isEditWorkflow && !effectiveEditInstruction.trim()) {
      issues.push(editMode === "new_pose" ? "Choose a new pose or describe the motion." : "Describe the image edit you want.");
    }
    if ((isVideoWorkflow || isTextVideoWorkflow) && !videoInstruction.trim()) {
      issues.push(isTextVideoWorkflow ? "Describe the video you want to create." : "Describe how you want the image to move.");
    }
    return [...new Set(issues)];
  }, [ollamaCompiled.pending,
    activeWorkflow, editMode, effectiveEditInstruction, isQwenReferenceWorkflow, qwenEditVariant,
    isEditWorkflow, isEnhanceWorkflow, isFaceWorkflow, isTextVideoWorkflow, isVideoWorkflow, isAnyVideoWorkflow, isVariationWorkflow, isImageFirst,
    poseAssistAvailable, poseAssistEnabled, poseAssistStatus, poseReferenceImage?.name,
    isKrea2, krea2Status,
    promptAnalysis, referenceImage?.name, repairInstruction, repairTargets, subjects, videoInstruction,
  ]);

  const batchIsFinished = batchRenders.length <= 1 || batchRenders.every((render) =>
    ["done", "failed", "offline", "cancelled"].includes(render.status)
  );
  const finishedBatchSelection = batchIsFinished && batchRenders.length > 1
    ? batchRenders.find((render) => render.id === selectedBatchRenderId && render.status === "done")
      || batchRenders.find((render) => render.status === "done")
    : null;
  const mobileResultRender = finishedBatchSelection || activeRender;
  const showMobileResult = mobileStudioStep === "create"
    && mobileStudioMode === "simple"
    && mobileResultRender?.status === "done"
    && !!mobileResultRender.output_files?.[0]
    && batchIsFinished
    && (!poseAssistEnabled || poseAssistStage === "done");

  const quickStages = studioSteps;
  const quickStageIndex = quickReview ? quickStages.length - 1 : Math.max(0, quickStages.findIndex((stage) => stage.sections.includes(activeSection)));
  const openCreateSection = (key) => {
    if (quickReview) { beginReviewEdit(key); return; }
    setQuickReview(false);
    setMobileStudioStep(mobileStudioStepForSection(key, studioSteps));
    goSection(key);
  };
  const openPinnedSection = (key) => {
    const step = mobileStudioStepForSection(key, studioSteps);
    if (!createSectionsForStep(step, mobileStudioMode, studioSteps).includes(key)) setMobileStudioMode("advanced");
    if (mobileStudioStep === "create" || quickReview) beginReviewEdit(key);
    else openCreateSection(key);
    setMobileSheets(true);
    window.requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: "auto" }));
  };
  const openDesktopSection = (key) => {
    openCreateSection(key);
    window.requestAnimationFrame(() => document.getElementById('studio-sections')?.scrollIntoView({ behavior: 'auto', block: 'start' }));
  };
  const selectQuickStage = (index) => {
    if (index < 0 || index >= quickStages.length) return;
    const review = index === quickStages.length - 1;
    setQuickReview(review);
    if (review) returnToReview();
    else openCreateSection(quickStages[index].sections[0]);
    window.requestAnimationFrame(() => document.querySelector('[data-testid="desktop-quick-create"]')?.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
      block: "start",
    }));
  };

  const sectionNavigation = (position) => isImageFirst || editMode === "body_adjust" || quickReview ? null : (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#12141c] p-3" aria-label={`${position} section navigation`}>
      <button type="button" onClick={() => activeIdx > 0 && openDesktopSection(SECTIONS[activeIdx - 1].key)}
        disabled={activeIdx === 0} data-testid={`btn-section-prev${position === "top" ? "-top" : ""}`}
        className="inline-flex items-center gap-1.5 rounded-lg border hairline px-4 py-2.5 text-sm text-zinc-200 hover:bg-white/5 disabled:opacity-30">
        <ChevronLeft className="h-4 w-4" /> Previous{activeIdx > 0 ? `: ${SECTIONS[activeIdx - 1].title}` : ""}
      </button>
      {(activeIdx < SECTIONS.length - 1) ? (
        <button type="button" onClick={() => openDesktopSection(SECTIONS[activeIdx + 1].key)}
          data-testid={`btn-section-next${position === "top" ? "-top" : ""}`}
          className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-black text-sm font-semibold px-4 py-2.5">
          Next: {SECTIONS[activeIdx + 1].title} <ChevronRight className="h-4 w-4" />
        </button>
      ) : (
        <button type="button" onClick={() => save.mutate()}
          data-testid={`btn-section-finish${position === "top" ? "-top" : ""}`}
          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-black text-sm font-semibold px-4 py-2.5">
          Finish & Save <Save className="h-4 w-4" />
        </button>
      )}
    </div>
  );

  const imageSourceControls = (<>
          {isEnhanceWorkflow && (
            <div className="pane p-4 space-y-4" data-testid="image-repair-panel">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-cyan-300" />
                <div className="section-label">Image Repair & Enhance</div>
              </div>
              <p className="text-xs text-zinc-400">
                Upload an image, select only the areas that need correction, and optionally let {aiProvider} inspect it before Qwen performs the repair.
              </p>
              {referencePreview ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <div className="mb-1 text-[10px] font-mono uppercase tracking-widest text-zinc-500">Original</div>
                    <div className="relative rounded-lg overflow-hidden border hairline bg-elevated">
                      <img src={referencePreview} alt="Original for repair" className="w-full max-h-80 object-contain" />
                      <button type="button" onClick={clearReference}
                        className="absolute right-2 top-2 rounded-full bg-black/70 p-2 text-zinc-100 hover:bg-red-500"
                        aria-label="Remove repair image" data-testid="btn-remove-repair-source">
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                  {activeRender?.status === "done" && activeRender.output_files?.[0] && (
                    <div>
                      <div className="mb-1 text-[10px] font-mono uppercase tracking-widest text-emerald-300">Repaired result</div>
                      <img src={activeRender.output_files[0]} alt="Repaired result"
                        className="w-full max-h-80 rounded-lg border hairline bg-elevated object-contain" />
                    </div>
                  )}
                </div>
              ) : (
                <label className="flex min-h-32 cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-cyan-500/40 bg-cyan-500/5 px-4 py-6 text-center hover:bg-cyan-500/10">
                  {referenceUploading ? <Loader2 className="h-6 w-6 animate-spin text-cyan-300" /> : <Upload className="h-6 w-6 text-cyan-300" />}
                  <span className="text-sm font-semibold text-cyan-100">
                    {referenceUploading ? "Uploading…" : "Choose image to repair"}
                  </span>
                  <span className="text-[11px] text-zinc-500">JPG, PNG, or WEBP · maximum 20 MB</span>
                  <input type="file" accept="image/jpeg,image/png,image/webp"
                    disabled={referenceUploading}
                    onChange={(event) => uploadReference(event.target.files?.[0])}
                    className="hidden" data-testid="input-repair-source" />
                </label>
              )}
              <div>
                <div className="mb-2 text-xs uppercase tracking-widest text-zinc-500 font-mono">Repair targets</div>
                <div className="flex flex-wrap gap-2">
                  {REPAIR_TARGETS.map(([value, label]) => (
                    <button type="button" key={value} onClick={() => toggleRepairTarget(value)}
                      className={`rounded-full border px-3 py-1.5 text-xs transition ${
                        repairTargets.includes(value)
                          ? "border-cyan-400 bg-cyan-500/20 text-cyan-100"
                          : "border-hairline bg-elevated text-zinc-400 hover:text-zinc-200"
                      }`}
                      data-testid={`repair-target-${value}`}>
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              <label className="block space-y-1">
                <div className="flex justify-between text-xs text-zinc-400">
                  <span>Repair strength</span>
                  <span className="font-mono text-cyan-300">{Math.round(repairStrength * 100)}%</span>
                </div>
                <input type="range" min="0.2" max="0.85" step="0.05" value={repairStrength}
                  onChange={(event) => setRepairStrength(Number(event.target.value))}
                  className="w-full accent-cyan-400" data-testid="slider-repair-strength" />
                <div className="flex justify-between text-[10px] text-zinc-600">
                  <span>Subtle preservation</span><span>Stronger reconstruction</span>
                </div>
              </label>
              <label className="block space-y-1">
                <span className="text-xs uppercase tracking-widest text-zinc-500 font-mono">Repair instruction</span>
                <Textarea rows={6} value={repairInstruction}
                  onChange={(event) => setRepairInstruction(event.target.value)}
                  placeholder={`Optional: describe a specific defect or leave this blank and ask ${aiProvider} to inspect the selected areas.`}
                  className="bg-elevated border-hairline text-sm"
                  data-testid="textarea-repair-instruction" />
              </label>
              <button type="button" onClick={analyzeRepairImage}
                disabled={analyzingRepair || !referenceImage?.name}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3 py-2 text-sm font-semibold text-cyan-200 hover:bg-cyan-500/20 disabled:opacity-40"
                data-testid="btn-venice-analyze-repair">
                {analyzingRepair ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                Inspect image and draft repair with {aiProvider}
              </button>
              {repairAnalysis && (
                <div className="rounded-lg border border-cyan-500/20 bg-cyan-500/5 p-3 text-xs text-zinc-300">
                  <div className="mb-1 font-mono uppercase tracking-widest text-cyan-300">{aiProvider} inspection</div>
                  {repairAnalysis}
                </div>
              )}
              <p className="text-[11px] text-zinc-500">
                The repair prompt always preserves identity, age, body shape, pose, clothing, environment, and camera framing unless you explicitly request a change.
              </p>
            </div>
          )}

          {isVideoWorkflow && (
            <div className="pane p-4 space-y-4" data-testid="wan-video-panel">
              <VideoModeLinks mode="video"/>
              <div className="flex items-center gap-2">
                <Camera className="h-4 w-4 text-emerald-300" />
                <div className="section-label">WAN Image → Video</div>
              </div>
              <p className="text-xs text-zinc-400">
                Upload the starting frame, then describe movement rather than redesigning the image.
              </p>
              <label className="block space-y-1">
                <span className="text-xs uppercase tracking-widest text-zinc-500 font-mono">Movement instruction</span>
                <Textarea rows={5} value={videoInstruction}
                  onChange={(event) => setVideoInstruction(event.target.value)}
                  placeholder="Example: She slowly turns toward the camera and smiles. Natural blinking and breathing, gentle hair movement, steady camera."
                  className="bg-elevated border-hairline text-sm"
                  data-testid="textarea-wan-motion" />
              </label>
              <button type="button" onClick={analyzeVideoImage}
                disabled={analyzingVideoImage || !referenceImage?.name}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3 py-2 text-sm font-semibold text-cyan-200 hover:bg-cyan-500/20 disabled:opacity-40"
                data-testid="btn-venice-analyze-video-image">
                {analyzingVideoImage ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                Analyze image + draft motion with {aiProvider}
              </button>
              {videoImageAnalysis && (
                <div className="rounded-lg border border-cyan-500/20 bg-cyan-500/5 p-3 text-xs text-zinc-300">
                  <div className="mb-1 font-mono uppercase tracking-widest text-cyan-300">{aiProvider} image analysis</div>
                  {videoImageAnalysis}
                </div>
              )}
              <button type="button" onClick={enhanceVideoInstruction}
                disabled={enhancingVideo || !videoInstruction.trim()}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm font-semibold text-amber-200 hover:bg-amber-500/20 disabled:opacity-40"
                data-testid="btn-venice-enhance-video">
                {enhancingVideo ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                Enhance movement with {aiProvider}
              </button>
              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="text-xs text-zinc-400">Duration</span>
                  <select value={videoFrames} onChange={(e) => setVideoFrames(Number(e.target.value))}
                    className="w-full rounded-lg border border-hairline bg-elevated px-3 py-2 text-sm"
                    data-testid="select-wan-duration">
                    {[41, 81, 121, 161, 201, 241].map(frames => <option key={frames} value={frames}>{((frames - 1) / videoFps).toFixed(1)} sec · {frames} frames</option>)}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-xs text-zinc-400">Playback FPS</span>
                  <select value={videoFps} onChange={(e) => setVideoFps(Number(e.target.value))}
                    className="w-full rounded-lg border border-hairline bg-elevated px-3 py-2 text-sm"
                    data-testid="select-wan-fps">
                    <option value={16}>16 FPS</option>
                    <option value={20}>20 FPS</option>
                    <option value={24}>24 FPS</option>
                    <option value={30}>30 FPS</option>
                  </select>
                </label>
              </div>
              <label className="block space-y-1"><span className="text-xs text-zinc-400">Video size</span>
                <select aria-label="Video size" value={`${videoWidth}x${videoHeight}`} onChange={event => { const [width, height] = event.target.value.split('x').map(Number); setVideoWidth(width); setVideoHeight(height); }}
                  className="w-full rounded-lg border border-hairline bg-elevated px-3 py-2 text-sm">
                  {[...new Set([`${videoWidth}x${videoHeight}`, '640x640', '512x768', '768x512', '480x832', '832x480'])].map(size => <option key={size} value={size}>{size.replace('x', ' × ')}</option>)}
                </select>
              </label>
              <p className="text-[11px] text-zinc-500">
                Longer clips require substantially more VRAM and generation time. Start with 41 frames for testing.
              </p>
            </div>
          )}
          {isVariationWorkflow && (
            <div className="pane p-4 space-y-4" data-testid="image-variation-panel">
              <div className="section-label">Image Variations · Chroma</div>
              <p className="text-xs text-zinc-400">Chroma re-encodes the source image and samples a nearby result. Use it for subtle expression, texture or lighting changes. It is less precise than Qwen Edit for specific changes; higher strength may also change identity or composition.</p>
              <VariationInstruction key={referenceImage?.name || workflowId} value={variationPrompt} onChange={setVariationPrompt} aiProvider={aiProvider} />
              <label className="block space-y-2"><span className="text-xs text-zinc-400">Change strength: {variationDenoise.toFixed(2)}</span>
                <input type="range" min="0.10" max="0.45" step="0.01" value={variationDenoise} onChange={(event) => setVariationDenoise(Number(event.target.value))} className="w-full" data-testid="slider-variation-denoise" />
                <span className="block text-[11px] text-zinc-500">Start at 0.22. Lower values stay closer to the original; higher values change more details.</span>
              </label>
            </div>
          )}
          {isQwenReferenceWorkflow && <QwenReferenceControls variant={qwenEditVariant} camera={qwenCamera} onCamera={setQwenCamera}
            notes={qwenReferenceNotes} onNotes={setQwenReferenceNotes} poseSource={poseReferenceImage} posePreview={poseReferencePreview}
            uploading={poseReferenceUploading} busy={dispatching} onUpload={uploadPoseReference} onRemove={clearPoseReference} />}
          {isEditWorkflow && !isQwenReferenceWorkflow && (
            <div className="pane p-4 space-y-4" data-testid="qwen-edit-panel">
              <div className="flex items-center gap-2">
                <ImagePlus className="h-4 w-4 text-cyan-300" />
                <div className="section-label">Qwen Image Edit</div>
              </div>
              <p className="text-xs text-zinc-400">
                Choose an editing mode and describe only the changes you want made.
              </p>
              <div className="grid grid-cols-3 gap-1 rounded-lg border hairline bg-elevated p-1" role="tablist" aria-label="Qwen edit mode">
                <button type="button" onClick={() => setEditMode("standard")}
                  className={`rounded-md px-3 py-2 text-xs font-semibold ${editMode === "standard" ? "bg-cyan-500/20 text-cyan-100" : "text-zinc-400 hover:text-zinc-200"}`}
                  data-testid="btn-edit-mode-standard">
                  Standard edit
                </button>
                <button type="button" onClick={() => { setEditMode("new_pose"); setPreserveUnmentioned(true); }}
                  className={`rounded-md px-3 py-2 text-xs font-semibold ${editMode === "new_pose" ? "bg-cyan-500/20 text-cyan-100" : "text-zinc-400 hover:text-zinc-200"}`}
                  data-testid="btn-edit-mode-new-pose">
                  Same character · New pose
                </button>
                <button type="button" onClick={() => { setEditMode("body_adjust"); setPreserveUnmentioned(true); }}
                  className={`rounded-md px-3 py-2 text-xs font-semibold ${editMode === "body_adjust" ? "bg-amber-500/20 text-amber-100" : "text-zinc-400 hover:text-zinc-200"}`}
                  data-testid="btn-edit-mode-body-adjust">
                  Body Adjust
                </button>
              </div>
              {editMode === "standard" ? (
                <label className="block space-y-1">
                  <span className="text-xs uppercase tracking-widest text-zinc-500 font-mono">Edit instruction</span>
                  <Textarea rows={5} value={editInstruction}
                    onChange={(event) => setEditInstruction(event.target.value)}
                    placeholder="Example: Change the black dress to a red satin evening gown. Keep her face, pose, body, lighting, and background unchanged."
                    className="bg-elevated border-hairline text-sm"
                    data-testid="textarea-qwen-edit-instruction" />
                </label>
              ) : editMode === "body_adjust" ? (
                <div className="space-y-4 rounded-lg border border-amber-500/25 bg-amber-500/5 p-3" data-testid="body-adjust-panel">
                  {!referenceImage?.name && (
                    <div className="rounded-md border border-amber-400/30 bg-amber-500/10 p-2 text-[11px] text-amber-100">
                      Body Adjust needs a source image. Choose one from Gallery or upload a reference before rendering.
                    </div>
                  )}
                  <div>
                    <div className="text-xs font-bold text-amber-100">Controlled Body Adjustment</div>
                    <div className="mt-1 text-[11px] text-zinc-400">Edits the source image instead of regenerating it from the original seed.</div>
                  </div>
                  <div className="grid grid-cols-5 gap-1">
                    {[
                      ["glutes", "Glutes"], ["bust", "Bust"], ["hips", "Hips"], ["thighs", "Thighs"], ["waist", "Waist"],
                    ].map(([value, label]) => (
                      <button key={value} type="button" onClick={() => setBodyAdjustRegion(value)}
                        className={`rounded-md border px-2 py-2 text-[11px] font-semibold ${bodyAdjustRegion === value ? "border-amber-400 bg-amber-500/15 text-amber-100" : "border-hairline text-zinc-400"}`}
                        data-testid={`btn-body-adjust-${value}`}>{label}</button>
                    ))}
                  </div>
                  <label className="block space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="uppercase tracking-widest text-zinc-500 font-mono">Selected-region change · 50 = original</span>
                      <span className="font-mono text-amber-200">{bodyAdjustAmount}/100</span>
                    </div>
                    <input type="range" min="0" max="100" step="5" value={bodyAdjustAmount}
                      onChange={(event) => setBodyAdjustAmount(Number(event.target.value))}
                      className="w-full accent-amber-400" data-testid="range-body-adjust" />
                    <div className="flex justify-between font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                      <span>0 · smaller</span><span>50 · original</span><span>100 · larger</span>
                    </div>
                  </label>
                  <div className="rounded-md border hairline bg-black/20 p-2 text-[11px] text-zinc-300">
                    <span className="font-semibold text-zinc-100">Edit instruction: </span>{bodyAdjustInstruction}
                  </div>
                  <p className="text-[10px] text-zinc-500">Face, pose, wardrobe, framing, scene, lighting, and unselected body regions are explicitly preserved.</p>
                </div>
              ) : (
                <div className="space-y-4" data-testid="same-character-pose-panel">
                  <div className="flex items-center justify-between gap-3 rounded-lg border border-cyan-500/25 bg-cyan-500/5 p-2">
                    <div>
                      <div className="text-xs font-bold text-cyan-100">Reference Studio</div>
                      <div className="text-[10px] text-zinc-500">Same person, controlled motion</div>
                    </div>
                    <div className="flex rounded-md border hairline bg-black/20 p-0.5">
                      {[["simple", "Simple"], ["advanced", "Advanced"]].map(([value, label]) => (
                        <button key={value} type="button" onClick={() => setReferenceStudioView(value)}
                          className={`rounded px-2.5 py-1.5 text-[11px] font-semibold ${referenceStudioView === value ? "bg-cyan-500/20 text-cyan-100" : "text-zinc-500"}`}
                          data-testid={`btn-reference-view-${value}`}>
                          {value === "advanced" && <SlidersHorizontal className="mr-1 inline h-3 w-3" />}{label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <div className="mb-2 text-xs uppercase tracking-widest text-zinc-500 font-mono">Preservation recipe</div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {REFERENCE_RECIPES.map((recipe) => (
                        <button key={recipe.id} type="button" onClick={() => {
                          setReferenceRecipe(recipe.id);
                          setReferenceStrengths(recipe.strengths);
                        }}
                          className={`rounded-lg border p-3 text-left ${referenceRecipe === recipe.id ? "border-cyan-400 bg-cyan-500/10" : "border-hairline hover:bg-white/5"}`}
                          data-testid={`btn-reference-recipe-${recipe.id}`}>
                          <div className="text-xs font-bold text-zinc-100">{recipe.label}</div>
                          <div className="mt-1 text-[10px] leading-snug text-zinc-500">{recipe.description}</div>
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <div className="mb-2 text-xs uppercase tracking-widest text-zinc-500 font-mono">Choose a new pose</div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {SAME_CHARACTER_POSES.map((pose) => (
                        <button key={pose.id} type="button" onClick={() => setPoseTarget(pose.id)}
                          className={`rounded-lg border px-3 py-2 text-left text-xs ${poseTarget === pose.id ? "border-cyan-400 bg-cyan-500/15 text-cyan-100" : "border-hairline text-zinc-300 hover:bg-white/5"}`}
                          data-testid={`btn-pose-${pose.id}`}>
                          {pose.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="rounded-lg border border-dashed border-violet-500/35 bg-violet-500/5 p-3 space-y-3">
                    <div>
                      <div className="text-xs font-bold text-violet-100">Optional pose-reference image</div>
                      <div className="mt-0.5 text-[10px] text-zinc-500">Use a second image for body positioning only. Its identity, body type, outfit, and setting are ignored.</div>
                    </div>
                    {poseReferencePreview ? (
                      <div className="grid grid-cols-[96px_1fr] gap-3 items-center">
                        <div className="relative overflow-hidden rounded-md border hairline">
                          <img src={poseReferencePreview} alt="Pose reference" className="h-24 w-24 object-cover" />
                          <button type="button" onClick={clearPoseReference}
                            className="absolute right-1 top-1 rounded-full bg-black/75 p-1 text-white" aria-label="Remove pose reference">
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                        <button type="button" onClick={analyzePoseReference}
                          disabled={analyzingPoseReference}
                          className="inline-flex items-center justify-center gap-2 rounded-lg border border-violet-500/40 bg-violet-500/10 px-3 py-2 text-xs font-semibold text-violet-100 disabled:opacity-40"
                          data-testid="btn-analyze-pose-reference">
                          {analyzingPoseReference ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                          {poseReferenceAnalysis ? "Analyze pose again" : `Extract pose with ${aiProvider}`}
                        </button>
                      </div>
                    ) : (
                      <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-violet-500/30 px-3 py-4 text-xs font-semibold text-violet-100 hover:bg-violet-500/10">
                        {poseReferenceUploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                        {poseReferenceUploading ? "Uploading…" : "Choose pose image"}
                        <input type="file" accept="image/jpeg,image/png,image/webp" disabled={poseReferenceUploading}
                          onChange={(event) => uploadPoseReference(event.target.files?.[0])}
                          className="hidden" data-testid="input-pose-reference" />
                      </label>
                    )}
                    {poseReferenceAnalysis && (
                      <div className="rounded-md border border-violet-500/20 bg-black/15 p-2 text-[11px] leading-relaxed text-zinc-300" data-testid="pose-reference-analysis">
                        <span className="font-semibold text-violet-200">Extracted pose: </span>{poseReferenceAnalysis}
                      </div>
                    )}
                  </div>
                  <label className="block space-y-1">
                    <span className="text-xs uppercase tracking-widest text-zinc-500 font-mono">Pose details (optional)</span>
                    <Textarea rows={3} value={poseNotes}
                      onChange={(event) => setPoseNotes(event.target.value)}
                      placeholder="Example: left hand resting on the chair, right foot slightly forward, looking toward camera"
                      className="bg-elevated border-hairline text-sm"
                      data-testid="textarea-pose-notes" />
                  </label>
                  {referenceStudioView === "advanced" && <div>
                    <div className="mb-2 text-xs uppercase tracking-widest text-zinc-500 font-mono">Preservation strengths</div>
                    <div className="space-y-2 rounded-lg border hairline p-3">
                      {Object.entries({ face: "Face & identity", body: "Body shape", clothing: "Outfit", background: "Scene", lighting: "Lighting" }).map(([key, label]) => (
                        <label key={key} className="grid grid-cols-[90px_1fr_38px] items-center gap-2 text-[11px] text-zinc-300">
                          <span>{label}</span>
                          <input type="range" min="0" max="100" step="5" value={referenceStrengths[key]}
                            onChange={(event) => {
                              setReferenceRecipe("custom");
                              setReferenceStrengths((current) => ({ ...current, [key]: Number(event.target.value) }));
                            }} className="accent-cyan-400" data-testid={`range-reference-${key}`} />
                          <span className="text-right font-mono text-cyan-200">{referenceStrengths[key]}%</span>
                        </label>
                      ))}
                    </div>
                  </div>}
                  {referenceStudioView === "advanced" && <div>
                    <div className="mb-2 text-xs uppercase tracking-widest text-zinc-500 font-mono">Keep unchanged</div>
                    <div className="grid grid-cols-2 gap-2">
                      {Object.entries({
                        face: "Face & identity", hair: "Hair", skin: "Skin & markings", body: "Body shape",
                        clothing: "Clothing", expression: "Expression", background: "Background", lighting: "Lighting & style",
                      }).map(([key, label]) => (
                        <label key={key} className="flex items-center gap-2 rounded-lg border hairline px-3 py-2 text-xs text-zinc-300">
                          <input type="checkbox" checked={poseLocks[key] !== false}
                            onChange={(event) => setPoseLocks((current) => ({ ...current, [key]: event.target.checked }))}
                            className="accent-cyan-400" data-testid={`checkbox-pose-lock-${key}`} />
                          {label}
                        </label>
                      ))}
                    </div>
                  </div>}
                  {referenceStudioView === "advanced" && poseInstruction && (
                    <details className="rounded-lg border hairline bg-black/10 p-3">
                      <summary className="cursor-pointer text-xs font-semibold text-cyan-200">Review protected edit instruction</summary>
                      <p className="mt-2 whitespace-pre-wrap text-[11px] leading-relaxed text-zinc-400">{poseInstruction}</p>
                    </details>
                  )}
                  <p className="text-[11px] text-zinc-500">
                    The character image owns identity and appearance. A pose-reference image contributes only body positioning.
                  </p>
                </div>
              )}
              {editMode === "standard" && <label className="flex items-start gap-2 text-xs text-zinc-300">
                <input type="checkbox" checked={preserveUnmentioned}
                  onChange={(event) => setPreserveUnmentioned(event.target.checked)}
                  className="mt-0.5 accent-cyan-400"
                  data-testid="checkbox-preserve-unmentioned" />
                <span>Preserve identity, composition, and every detail I did not ask to change</span>
              </label>}
              {editMode === "new_pose" && (
                <div className={`rounded-lg border p-3 ${referenceSummary.ready ? "border-emerald-500/30 bg-emerald-500/5" : "border-amber-500/30 bg-amber-500/5"}`} data-testid="reference-studio-summary">
                  <div className="flex items-center gap-2 text-xs font-bold">
                    {referenceSummary.ready ? <ShieldCheck className="h-4 w-4 text-emerald-300" /> : <AlertTriangle className="h-4 w-4 text-amber-300" />}
                    <span className={referenceSummary.ready ? "text-emerald-100" : "text-amber-100"}>{referenceSummary.headline}</span>
                  </div>
                  <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-1 text-[10px] text-zinc-400">
                    {referenceSummary.details.map((detail) => <div key={detail}>• {detail}</div>)}
                  </div>
                  {referenceSummary.warnings.map((warning) => <div key={warning} className="mt-2 text-[10px] text-amber-200">⚠ {warning}</div>)}
                </div>
              )}
              {editMode === "standard" && <button type="button" onClick={enhanceEditInstruction}
                disabled={enhancingEdit || editMode === "new_pose" || !editInstruction.trim()}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm font-semibold text-amber-200 hover:bg-amber-500/20 disabled:opacity-40"
                data-testid="btn-venice-enhance-edit">
                {enhancingEdit ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                {editMode === "new_pose" ? "Protected pose instruction active" : `Enhance instruction with ${aiProvider}`}
              </button>}
              {editMode === "standard" && <p className="text-[11px] text-zinc-500">
                {aiProvider} only rewrites the instruction. Review and edit it before rendering.
              </p>}
            </div>
          )}
  </>);

  useWorkspaceOffsets(!isImageFirst && editMode !== 'body_adjust');
  // Resolution reads the current catalog internally; catalog edits invalidate this cache.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const selectionNotes = useMemo(() => resolveBuilderControls(activeDna).notes, [activeDna, promptCatalog]);
  const selectedDetails = useMemo(() => SECTIONS.flatMap(category => category.fields.flatMap(field => {
    const value = builderSectionValue(category.key, activeDna, primaryDna)[field.key];
    if (value === undefined || value === null || value === '' || (Array.isArray(value) && !value.length)) return [];
    const display = option => field.optionLabels?.[option] || String(option);
    const shared = category.key === 'scenario' || (category.key === 'pose' && field.key === 'explicit_level');
    const lockSection = shared ? 'scenario' : category.key;
    const sectionLocks = shared ? subjects[0]?.field_locks : activeFieldLocks;
    return [{section:category.key, field:field.key, category:category.title, label:field.label,
      value:(Array.isArray(value) ? value : [value]).map(display).join(', '),
      locked:!!locks[lockSection] || !!sectionLocks?.[lockSection]?.[field.key],
      note:selectionNotes.filter(note=>note.section===category.key && note.field===field.key).map(note=>note.text).join(' ')}];
  })), [SECTIONS, activeDna, primaryDna, subjects, activeFieldLocks, locks, selectionNotes]);
  const editSelectedDetail = original => {
    const destination=original.section==='feet' && studioMode!=='feet'?footDestination(original.field):original.section;
    const item=destination!==original.section?{...original,section:destination,field:`feet:${original.field}`}:original;
    if (item.section === studioProfile.specialtySection) {
      const group = studioProfile.fieldGroups.findIndex(entry => entry.keys.includes(item.field));
      if (group >= 0) setSpecialtyTab(group);
    }
    setDesktopQuickMode(false);
    setCollapsed(current=>({...current,[item.section]:false}));
    setRequestedDetail({...item, token:Date.now()});
    openDesktopSection(item.section);
  };
  const relatedFootControls = destination => studioMode==='feet'?null:<RelatedFootControls key={`${activeSubjectId}:${destination}`} destination={destination}
    section={SECTIONS.find(section=>section.key==='feet')} value={activeDna.feet || {}} onChange={value=>setSection('feet',value)}
    onOpenDestination={field=>editSelectedDetail({section:"feet",field})} onToggleSectionLock={()=>setLocks({...locks,feet:!locks.feet})}
    locked={!!locks.feet} fieldLocks={activeFieldLocks.feet || {}} notes={selectionNotes}
    requestedField={requestedDetail?.section===destination?requestedDetail:null}
    onToggleFieldLock={key=>setActiveFieldLocks({...activeFieldLocks,feet:{...activeFieldLocks.feet,[key]:!activeFieldLocks.feet?.[key]}})}/>;
  const scopedEditorValue = next => activeSection==='feet' && studioMode!=='feet'
    ? scopedFootEdit(activeDna.feet || {},next,footAppearanceSection(SECTIONS[activeIdx]).fields):next;
  const surpriseReason = activeWorkflow?.kind!=='image' ? 'Choose a still-image workflow for Surprise.' : poseAssistEnabled ? 'Turn off Pose Assist to randomize the scene.' : promptFormat==='ollama' ? 'Use Compact or Structured prompts for one-click Surprise.' : promptOverride.trim() || negativePromptOverride.trim() ? 'Return to the compiled prompt before using Surprise.' : mobileCreateIssues[0] || '';
  const generationShortcuts = <StudioGenerationBar bindings={studioModeBindings} onBindings={setStudioModeBindings} workflows={selectableWorkflows} activeId={workflowId} busy={dispatching || !!postRenderBusy} surpriseReason={surpriseReason}
    onWorkflow={(workflow,sampling)=>{changeGenerationWorkflow(workflow.id);setChromaSettings(current=>({...current,...sampling,width:chromaSettings.width,height:chromaSettings.height}));setQualityTier('balanced');}}
    onSurprise={async()=>{
      if(dispatchInFlight.current || dispatching || surpriseReason)return;
      const result=prepareStudioSurprise(subjects,locks);
      if(result.issues.length){toast.warning('Randomized scene needs review',{description:result.issues.join(' ')});return;}
      await doDispatch({studioSubjects:result.subjects});
    }}/>
  const renderDnaControls = (sheetField = null, workbench = false) => (
<EditorPanelBoundary key={`${activeSubjectId}-${activeSection}-${sheetField || "all"}`}><DesktopDnaEditor subjectId={activeSubjectId} onSectionAdvance={workbench ? advanceSection : undefined} entryDirection={workbench && sectionEntryDirection.current?.section===activeSection ? sectionEntryDirection.current.direction : 0} hasPreviousSection={activeIdx>0} hasNextSection={activeIdx<SECTIONS.length-1} workbench={workbench} requestedField={requestedDetail?.section === activeSection && !requestedDetail.field?.startsWith("feet:") ? requestedDetail : null} enabled={!sheetField}
            key={`${activeSubjectId}-${activeSection}`}
            section={!sheetField && studioProfile.specialtySection && activeSection === studioProfile.specialtySection
              ? { ...SECTIONS[activeIdx], fields: SECTIONS[activeIdx].fields.filter((field) => field.key === "composition_mode" || studioProfile.fieldGroups[specialtyTab]?.keys.includes(field.key)) }
              : activeSection === "scenario" ? { ...SECTIONS[activeIdx], fields: SECTIONS[activeIdx].fields.filter(field => {
                if (!["cast_age_mode", "cast_age_gap", "cast_resemblance"].includes(field.key)) return true;
                return subjects.length > 1 && (field.key !== "cast_age_gap" || primaryDna.scenario?.cast_age_mode === "age contrast");
              }) } : footAppearanceSection(SECTIONS[activeIdx],studioMode==="feet",sheetField || (requestedDetail?.section==="feet"?requestedDetail.field:null))}
            controlNotes={selectionNotes.filter(note => note.section === activeSection && (activeSection!=="feet" || studioMode==="feet" || footDestination(note.field)==="feet" || note.field===sheetField)).map(note => note.text)}
            value={builderSectionValue(activeSection, activeDna, primaryDna)}
            onChange={(v) => {
              const change = builderSectionChange(activeSection, v, primaryDna);
              setSection(change.section, change.value);
            }}
            locked={!!locks[activeSection]}
            onToggleLock={() => setLocks({ ...locks, [activeSection]: !locks[activeSection] })}
            onRandomize={() => !locks[activeSection] && setSection(activeSection, scopedEditorValue(activeSection.startsWith("custom_")
              ? Object.fromEntries(SECTIONS[activeIdx].fields.map(field => [field.key, activeFieldLocks[activeSection]?.[field.key] ? activeDna[activeSection]?.[field.key] : field.type === 'chips_multi' ? [] : field.options?.[Math.floor(Math.random() * field.options.length)] || '']))
              : randomizeSection(activeSection, activeDna[activeSection] || {}, activeFieldLocks[activeSection] || {}, {profile:randomProfile})))}
            onReset={() => {
              if (locks[activeSection]) return;
              const source = activeSection === "scenario" ? subjects[0] : activeSubject;
              const next = resetSection(activeSection, source?.dna?.[activeSection] || {}, source?.field_locks?.[activeSection] || {});
              setSection(activeSection, scopedEditorValue(next));
              toast.success(`${SECTIONS[activeIdx].title} reset`, { description: "Locked choices were kept. Use Undo to restore the previous setup." });
            }}
            onSuggest={() => runSuggest(activeSection,activeSection==="feet" && studioMode!=="feet"?footAppearanceSection(SECTIONS[activeIdx]).fields:undefined)}
            fieldLocks={activeSection === "pose" ? { ...activeFieldLocks.pose, explicit_level: !!locks.scenario || !!activeFieldLocks.scenario?.explicit_level } : activeFieldLocks[activeSection] || {}}
            onToggleFieldLock={(fieldKey) => {
              const sourceSection = activeSection === "pose" && fieldKey === "explicit_level" ? "scenario" : activeSection;
              setActiveFieldLocks({ ...activeFieldLocks, [sourceSection]: {
                ...activeFieldLocks[sourceSection], [fieldKey]: !activeFieldLocks[sourceSection]?.[fieldKey],
              } });
            }}
            onToggleCollapsed={() => setCollapsed((cur) => ({ ...cur, [activeSection]: !cur[activeSection] }))}
            simpleMode={!sheetField && (sheetViewport ? mobileStudioMode === "simple" : desktopQuickMode)}
            focusedField={sheetField}
            collapsed={sheetField ? false : !!collapsed[activeSection]}
            simpleFieldKeys={activeSection==="feet" && studioMode!=="feet"?[]:SIMPLE_FIELD_KEYS[activeSection] || []}
            onRequestAdvanced={() => sheetViewport ? setMobileStudioMode("advanced") : setDesktopQuickMode(false)}
          /></EditorPanelBoundary>
  );

  const characterPresets = <PresetsMenu
              currentDna={activeDna}
              sectionLocks={locks}
              fieldLocks={activeFieldLocks}
              onApply={(preset, context = {}) => {
                const next = { ...preset };
                Object.keys(locks).forEach((k) => { if (locks[k]) next[k] = activeDna[k]; });
                if (context.type === "heritage") {
                  const cast = HERITAGE_CASTS[context.cast] || HERITAGE_CASTS.solo;
                  const primaryDna = {
                    ...next,
                    scenario: {
                      ...(next.scenario || {}),
                      cast_size: cast.castSize,
                      cast_type: cast.castType,
                    },
                  };
                  const primary = {
                    ...(subjects[0] || activeSubject),
                    label: "A",
                    dna: primaryDna,
                  };
                  if (context.cast === "solo") {
                    setSubjects([primary]);
                    setActiveSubjectId(primary.id);
                  } else {
                    const seededRelative = seedSubjectFromPairing(primaryDna, 1);
                    const relativeDna = context.profile === "natural" ? createHeritageCharacterVariation(seededRelative,
                      {identity:{ethnicity:primaryDna.identity.ethnicity}}, {}, {}, {profile:'natural',clothing:context.clothing}) : seededRelative;
                    if (context.profile === "natural" && context.cast === "twins") relativeDna.face = {...primaryDna.face};
                    const relative = makeSubject({ label: "B", dna: relativeDna });
                    setSubjects([primary, relative]);
                    setActiveSubjectId(primary.id);
                  }
                  toast.success(`${cast.label} heritage cast created`);
                } else {
                  setActiveDna(next);
                  toast.success(`Preset applied to Subject ${activeSubject.label}`);
                }
                if (sheetViewport) setMobileSheets(true);
              }}
            />;

  const workspaceTools = !isImageFirst && <WorkspaceTools compact={!sheetViewport}>
      {!isImageFirst && <details data-mobile-tools-container="presets prompts files" className="design-tool-panel pane p-3 sm:p-4 space-y-3" aria-label="Character tools" data-testid="builder-action-toolbar">
        <summary className="design-tool-heading">Character tools <span>Presets, language, import & export</span></summary>
        <div className={isImageFirst ? "hidden" : mobileStudioStep === "start" ? "block" : "hidden md:block"}>
          <TagInput value={tags} onChange={setTags} placeholder="tag this character (mood, ethnicity, persona)…" testId="builder-tags" />
        </div>
        <div data-mobile-tools-container="presets prompts files" className="flex flex-wrap items-center gap-2">
            <button data-mobile-tools="presets"
              type="button"
              onClick={() => save.mutate()}
              disabled={save.isPending}
              data-testid="btn-save-character-mobile-menu"
              className="md:hidden inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm font-semibold text-amber-200 disabled:opacity-40"
            >
              {save.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save character
            </button>
            <button data-mobile-tools="presets"
              type="button"
              onClick={resetCharacter}
              data-testid="btn-reset-character"
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/30 px-3 py-2 text-sm font-semibold text-red-300 hover:bg-red-500/10"
              title="Reset all current character selections"
            >
              <RotateCcw className="h-4 w-4" /> Reset
            </button>
            <button data-mobile-tools="presets"
              onClick={randomizeAllSubjects}
              data-testid="btn-randomize-all"
              className="inline-flex items-center gap-1.5 rounded-lg border hairline px-3 py-2 text-sm text-zinc-200 hover:bg-white/5"
              title={isMulti ? `Randomize all ${subjects.length} subjects` : "Randomize DNA"}
            >
              <Shuffle className="h-4 w-4" /> {isMulti ? "Randomize all" : "Randomize"}
            </button>
            <div className="mobile-tools-panel" data-mobile-tools="presets">{!sheetViewport && characterPresets}</div>
            <div data-mobile-tools="prompts"
              className="inline-flex items-center gap-1 rounded-lg border border-hairline bg-elevated p-1 text-sm text-zinc-300"
              title="Changes prompt vocabulary only; it never adds activities or changes DNA selections."
              data-testid="prompt-language-control"
            >
              <Flame className="ml-1 h-4 w-4 shrink-0 text-fuchsia-300" />
              <span className="hidden sm:inline px-1 text-xs">Language</span>
              {[
                ["editorial", "Editorial"],
                ["direct", "Direct"],
                ["explicit", "Explicit"],
              ].map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => {
                    setPromptLanguage(value);
                    setRaunch(value === "explicit");
                  }}
                  className={
                    "rounded-md px-2 py-1 text-[10px] font-semibold transition "
                    + (promptLanguage === value
                      ? "bg-fuchsia-500/20 text-fuchsia-100 ring-1 ring-fuchsia-500/30"
                      : "text-zinc-500 hover:bg-white/5 hover:text-zinc-200")
                  }
                  aria-pressed={promptLanguage === value}
                  data-testid={`btn-prompt-language-${value}`}
                >
                  {label}
                </button>
              ))}
            </div>
            {!isNew && (
              <div className="mobile-tools-panel" data-mobile-tools="files"><Link
                to={`/shoots?character=${encodeURIComponent(id)}`}
                data-testid="btn-open-shoot"
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-emerald-200 text-sm font-semibold px-3 py-2 hover:bg-emerald-500/20"
                title="Batch photo shoot"
              >
                <Camera className="h-4 w-4" /> Shoot
              </Link></div>
            )}
            <button data-mobile-tools="files"
              onClick={exportJson}
              data-testid="btn-export-json"
              className="inline-flex items-center gap-1.5 rounded-lg border hairline px-3 py-2 text-sm text-zinc-300"
              title="Export DNA JSON"
            >
              <Download className="h-4 w-4" /> Export
            </button>
            <label data-mobile-tools="files"
              data-testid="btn-import-json"
              className="inline-flex items-center gap-1.5 rounded-lg border hairline px-3 py-2 text-sm text-zinc-300 cursor-pointer"
              title="Import DNA JSON"
            >
              <Upload className="h-4 w-4" /> Import
              <input type="file" accept="application/json" onChange={importJson} className="hidden" />
            </label>
        </div>
      </details>}

      {!isImageFirst && <details className="design-tool-panel mobile-tools-panel pane p-3" data-mobile-tools="presets"><summary className="design-tool-heading">Randomize <span>Suites, individual details & saved randomizers</span></summary>{suiteRandomizers}<RandomSceneControls profile={randomProfile} onProfile={setRandomProfile} onRandomize={randomizeSceneMode} onPhotoRandomize={randomizePhoto} onCustomRandomize={randomizeCustomPhoto} issues={naturalPhotoIssues} busy={dispatching} /></details>}
      {!isImageFirst && mobileStudioStep === "start" && <details className="design-tool-panel pane p-3" data-mobile-tools="none"><summary className="design-tool-heading">Creation mode <span>{studioProfile.title || studioMode}</span></summary><StudioModePicker value={studioMode} onChange={changeStudioMode} disabled={dispatching} /></details>}
      {!isImageFirst && editMode !== "body_adjust" && <details className="design-tool-panel pane p-3" data-mobile-tools="none"><summary className="design-tool-heading">Pinned categories</summary><PinnedSectionControls
        sections={SECTIONS} pinned={sectionPins.pinned} limit={sectionPins.limit}
        currentSection={quickReview || mobileStudioStep === "create" ? null : activeSection}
        activeSection={quickReview || mobileStudioStep === "create" ? null : activeSection}
        onToggle={sectionPins.toggle} onSection={openPinnedSection}
      /></details>}
      <div data-mobile-tools="prompts" className={isImageFirst ? "hidden" : mobileStudioStep === "start" ? "block" : "hidden md:block"}>
        <AiAssistBar dna={activeDna} aiProvider={aiProvider}
          onApplyDna={(draft) => { setActiveDna(draft); setPlainLanguage(""); }}
          onApplySubjects={(draftSubjects) => {
            setSubjects(draftSubjects);
            setActiveSubjectId(draftSubjects[0].id);
            setPlainLanguage("");
            setPromptOverride("");
            setNegativePromptOverride("");
          }} />
      </div>
  </WorkspaceTools>;

  if (imageToolId && (!editorHydrated || workflowsLoading)) return <div className="mx-auto max-w-4xl p-6 text-zinc-400">Loading image tool…</div>;
  if (imageToolId && !workflows.some(workflow => workflow.id === imageToolId && IMAGE_TOOL_KINDS.includes(workflow.kind))) return <div className="mx-auto max-w-4xl p-6 text-zinc-400">This image tool is unavailable. <button type="button" onClick={() => nav('/')} className="text-cyan-300 underline">Return to the main screen</button> or refresh workflows in Settings.</div>;
  if (imageToolId && !IMAGE_TOOL_KINDS.includes(activeWorkflow?.kind)) return <div className="mx-auto max-w-4xl p-6 text-zinc-400">Opening image tool…</div>;

  const learningContext = {
    workflow_id:workflowId,
    generation:{steps:renderSettings.steps,cfg:renderSettings.cfg,sampler_name:renderSettings.sampler,scheduler:renderSettings.scheduler},
    selected_loras:[selectedLora,...(showSecondLora?[secondaryLora]:[])].filter(lora=>lora.name)
      .map(lora=>({name:lora.name,strength:lora.strength,triggers:lora.triggerWords || []})),
    lora_overrides:effectiveLoraOverrides,
    framing:compiledPrompt.sceneReview?.framing || [],
    aspect_ratio:compiledPrompt.sceneReview?.aspect_ratio || '',
    subject_count:compiledPrompt.sceneReview?.subject_count || 1,
  };
  const learningPanel = activeWorkflow?.kind === 'image' && activeRecipeFamily === 'image' && !isImageFirst && !poseAssistEnabled
    ? <LearningHistoryPanel key={JSON.stringify(learningContext)} context={learningContext} settings={renderSettings}
        blocked={dispatching ? 'Wait for the current submission before changing image size.' : galleryRecipeMode === 'exact' ? 'Exact recipe mode preserves its saved image size. Rebuild with the current compiler to try recommendations.' : ''}
        onApply={size=>setChromaSettings(current=>({...current,width:size.width,height:size.height}))}/>
    : null;

  const benchOutput = <>{generationShortcuts}{photoConsistencyNotice}{learningPanel}<CreationOutputControls compiler={activeRecipeStyle} workflows={selectableWorkflows} workflowId={workflowId}
          onWorkflow={changeGenerationWorkflow} family={activeRecipeFamily} tier={qualityTier}
          onTier={applyQualityTier} count={poseAssistEnabled && !isVariationWorkflow && !isAnyVideoWorkflow ? 1 : renderCount} onCount={setRenderCount}
          countLocked={poseAssistEnabled && !isVariationWorkflow && !isAnyVideoWorkflow}
          settings={renderSettings} onSettings={setChromaSettings}
          fixedSampling={isKrea2 || isKrea2Aio || activeCompiler === "flux2_klein"} busy={dispatching} />
          {activeRecipeFamily === "image" && renderCount > 1 && (
            <section className="pane p-3 mt-3 space-y-2" data-testid="mobile-sheet-batch-variety">
              <div className="text-xs font-semibold text-zinc-200">Batch variety</div>
              <BatchVariationControl
              value={batchSeedMode}
              onChange={setBatchSeedMode}
              smartOptions={smartBatchOptions}
              onSmartOptionsChange={setSmartBatchOptions}
              smartPreset={smartBatchPreset}
              onSmartPresetChange={setSmartBatchPreset}
              smartPlan={smartPhotoshootPlan}
              onGenerate={doDispatch}
              generating={dispatching}
              generateBlockedReason={poseAssistEnabled && !isVariationWorkflow && !isAnyVideoWorkflow ? 'Turn off Pose Assist to generate a multi-shot photoshoot.' : mobileCreateIssues.join(' ')}
              shootRun={smartShootRun}
              shootRenders={smartShootRenders}
              onSelectRender={render => { setSelectedBatchRenderId(render.id); setActiveRender(render); }}
              onRegeneratePlan={() => regenerateSmartPlan()}
              onToggleKeepShot={toggleKeepSmartShot}
              onRegenerateShot={regenerateSmartPlan}
              smartStrength={smartBatchStrength}
              onSmartStrengthChange={setSmartBatchStrength}
              customPresets={customPhotoshootPresets}
              onSavePreset={saveCustomPhotoshootPreset}
              onDeletePreset={deleteCustomPhotoshootPreset}
            />
            </section>
          )}
          {activeRecipeFamily === "image" && !isVariationWorkflow && <section className="pane p-3 mt-3 space-y-3" aria-label="Prompt compiler">
            <h3 className="section-label">Prompt compiler</h3>
            <WebPromptResearchOptions disabled={improvingPrompt} />
            <PromptFormatControl value={promptFormat} onChange={changePromptFormat} meta={promptFormatMeta} status={settings?.ai_provider === 'ollama' && promptFormat === 'ollama' ? ollamaCompiled.reason : ''} />
            <FinalPromptSummary assembly={finalPrompts.assembly} />
          </section>}</>;
  const benchOutcome = activeRender ? <CreateRenderOutcome showMedia={false} render={activeRender} batch={batchRenders} mediaUrl={mediaUrl}
          onSelect={render => { setSelectedBatchRenderId(render.id); setActiveRender(render); }}
          onNewSeed={queueVariationFromFinishedRender}
          onEdit={() => reuseFinishedRender("edit")} onAnimate={() => reuseFinishedRender("video")}
          canEdit={workflows.some(workflow => workflow.kind === "edit")}
          canAnimate={workflows.some(workflow => workflow.kind === "video")}
          onGallery={() => nav(`/gallery?render=${encodeURIComponent(activeRender.render_id || activeRender.id)}&returnTo=${encodeURIComponent(location.pathname + location.search + location.hash)}`)}
          onDownload={url => downloadRenderImage(url, `render-${activeRender.render_id || activeRender.id}.${galleryIsVideo(url) ? "webm" : "png"}`)}
          busy={postRenderBusy} /> : null;
  const modelExtras = <>
        {activeRecipeFamily === "image" && !isKrea2 && !isVariationWorkflow && (
          <div data-mobile-tools="references" className="hidden md:block mt-3 sm:mt-4">
            <PoseAssistPanel
              enabled={poseAssistEnabled}
              onEnabled={changePoseAssistEnabled}
              preview={poseReferencePreview}
              uploading={poseReferenceUploading}
              onUpload={uploadPoseReference}
              onClear={clearPoseReference}
              strength={poseAssistStrength}
              onStrength={setPoseAssistStrength}
              polish={poseAssistPolish}
              onPolish={setPoseAssistPolish}
              stage={poseAssistStage}
              available={poseAssistAvailable}
              installing={installingPoseAssist}
              onInstall={installPoseAssist}
              systemStatus={poseAssistStatus}
            />
          </div>
        )}

        {activeWorkflow && <GenerationPresetPicker
          workflowId={workflowId}
          steps={chromaSettings.steps}
          sampler={chromaSettings.sampler}
          scheduler={chromaSettings.scheduler}
          selectedLora={selectedLora}
          secondaryLora={showSecondLora ? secondaryLora : null}
          onApply={preset => {
            if (!workflows.some(item => item.id === preset.workflowId)) {
              window.alert("This preset's workflow is no longer available.");
              return;
            }
            setWorkflowId(preset.workflowId);
            setChromaSettings(previous => ({
              ...previous,
              steps: Math.max(1, Math.min(100, Number(preset.steps) || 6)),
              ...(preset.sampler ? {sampler: preset.sampler} : {}),
              ...(preset.scheduler ? {scheduler: preset.scheduler} : {}),
            }));
            setSelectedLora(preset.selectedLora || {name:"",strength:0.8,triggerWords:[]});
            setSecondaryLora(preset.secondaryLora || {name:"",strength:0.8,triggerWords:[]});
            setShowSecondLora(Boolean(preset.secondaryLora?.name));
          }}
        />}

        {activeWorkflow?.prompt_style === "moss_image" && (() => {
          const baseline = mossWorkflowSettings(activeWorkflow);
          const currentSteps = Number(chromaSettings.steps) || baseline?.steps || 6;
          return <section className="pane mt-3 space-y-3 p-4" data-testid="moss-step-control">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div><h3 className="text-sm font-semibold text-zinc-100">Generation steps</h3>
                <p className="text-xs text-zinc-400">Workflow default: {baseline?.steps ?? "unknown"} · Current: {currentSteps}</p></div>
              <label className="flex items-center gap-2 text-xs text-zinc-300">Steps
                <input aria-label="MOSS generation steps" type="number" min="1" max="100" step="1"
                  className="w-20 rounded-lg border border-white/20 bg-zinc-800 p-2 text-zinc-100"
                  value={chromaSettings.steps ?? ""} onChange={event => {
                    const n = Number(event.target.value);
                    if (event.target.value !== "" && Number.isInteger(n) && n >= 1 && n <= 100)
                      setChromaSettings(previous => ({...previous,steps:n}));
                  }}/></label>
            </div>
            <input aria-label="MOSS steps slider" type="range" min="1" max="50" step="1"
              value={Math.min(50,Math.max(1,currentSteps))}
              onChange={event=>setChromaSettings(previous=>({...previous,steps:Number(event.target.value)}))}
              className="w-full accent-violet-400"/>
            <div className="flex flex-wrap gap-2">
              {[6,26].map(n=><button key={n} type="button" className="chip min-h-10" onClick={()=>setChromaSettings(previous=>({...previous,steps:n}))}>{n} steps</button>)}
              {baseline && <button type="button" className="chip min-h-10" onClick={()=>setChromaSettings(previous=>({...previous,steps:baseline.steps}))}>Reset to workflow default</button>}
            </div>
            {baseline && currentSteps !== baseline.steps && <p className="text-xs text-amber-200">Custom step count active. Some distilled MOSS models are tuned for fewer steps.</p>}
          </section>;
        })()}

        {activeWorkflow && promptPolicy.imageLoras && !isQwenReferenceWorkflow && !["pose", "refine", "krea_style"].includes(activeWorkflow.kind) && (
          <div data-mobile-tools="loras" className="mt-3 sm:mt-4">
            <UniversalLoraPicker
              workflow={activeWorkflow}
              value={selectedLora}
              onChange={setSelectedLora}
              slotLabel="LoRA 1"
              excludedNames={showSecondLora && secondaryLora.name ? [secondaryLora.name] : []}
            />
            {showSecondLora ? (
              <div className="mt-3">
                <button type="button" className="mb-2 text-xs text-zinc-400 underline" onClick={() => {
                  setSecondaryLora({ name: "", strength: 0.8, triggerWords: [] });
                  setShowSecondLora(false);
                }}>Remove second LoRA</button>
                <UniversalLoraPicker workflow={activeWorkflow} value={secondaryLora}
                  onChange={setSecondaryLora} slotLabel="LoRA 2"
                  excludedNames={selectedLora.name ? [selectedLora.name] : []} />
                <p className="mt-2 text-xs text-zinc-500">Stacking LoRAs can change the result substantially. Adjust each strength if needed.{poseAssistEnabled ? " Pose Assist applies these to the Chroma polish stage." : ""}</p>
              </div>
            ) : (
              <button type="button" className="mt-2 rounded-lg border hairline px-3 py-2 text-xs text-cyan-200 hover:bg-white/5"
                onClick={() => setShowSecondLora(true)}>+ Add second LoRA</button>
            )}
          </div>
        )}

        {isGoldenChroma && (
          <div data-mobile-tools="generation" className={(mobileStudioMode === "advanced" ? "block " : "hidden md:block ") + "mt-3 sm:mt-4"}>
            <ChromaControls value={{ ...chromaSettings, batchSize: renderCount }} onChange={(next) => {
              setChromaSettings(next);
              setRenderCount(next.batchSize);
            }} />
          </div>
        )}
  </>;
  const renderExtras = <>
          <div data-mobile-tools-container="references prompts" className={mobileStudioMode === "advanced" || mobileStudioStep === "create" ? "block" : "hidden md:block"}>
          {isKrea2 && (
            <div data-mobile-tools="references" className="pane p-4 mb-4 space-y-2" data-testid="krea-framing-control">
              <div className="section-label">Krea 2 · magazine framing</div>
              <p className="text-xs text-zinc-400">Choose the crop for every subject. Face priority keeps the face clear within this shot.</p>
              <div className="flex gap-2">
                {[["full body", "Full body"], ["knees-up", "Knees-up"], ["thigh-up", "Thigh-up"], ["waist-up", "Waist-up"]].map(([value, label]) => (
                  <button key={value} type="button" onClick={() => setKreaFraming(value)}
                    className={`rounded-lg border px-3 py-2 text-xs font-semibold ${subjects.every((subject) => subject.dna?.pose?.distance === value) ? "border-cyan-400 bg-cyan-500/15 text-cyan-100" : "hairline text-zinc-300"}`}>
                    {label}
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-zinc-500">Selected scene details: {(activeDna.scenario?.acts || []).length + String(activeDna.scenario?.extra_acts || "").split(/[,;]+/).filter((part) => part.trim()).length}. Keep this to one main action and up to two supporting details. The preview below shows the exact prompt sent to ComfyUI.</p>
            </div>
          )}
          <div data-mobile-tools="prompts" className={`${isImageFirst ? "!hidden" : ""} pane p-4 mb-4 space-y-2`} data-testid="plain-language-prompt">
            <label htmlFor="plain-language-input" className="section-label">{promptFormat === "scene" ? "What are you imagining? (optional)" : "Describe it in your own words"}</label>
            <Textarea id="plain-language-input" rows={2} value={plainLanguage}
              onChange={(event) => { setPlainLanguage(event.target.value); setSceneIdeas([]); }}
              placeholder={promptFormat === "scene"
                ? "A feeling, a moment, a color, a memory—or just a few words. You don't need to write a prompt."
                : "Example: adult subject, silver hair, fitted red dress"} />
            {activeRecipeFamily === "image" && !isVariationWorkflow && <>
              <p className="text-xs text-zinc-400">Start with a rough thought or leave it blank. Ollama connects your character and prompt-library selections into a structured story, adds compatible background details, and suggests exact library choices for fields you have not set. Review before applying; existing selections stay locked. Your chosen prompt format controls the final wording.</p>
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" className="inline-flex items-center gap-2 rounded-lg border hairline px-3 py-2 text-sm text-violet-100 hover:bg-violet-500/10 disabled:opacity-50" onClick={draftSceneIdea} disabled={sceneIdeaBusy || !compiledPrompt.positive || aiProvider !== "Ollama"}>
                  {sceneIdeaBusy ? <Loader2 size={15} className="animate-spin"/> : <Sparkles size={15}/>} {sceneIdeaBusy ? "Imagining the scene…" : "Help me picture it"}
                </button>
                {aiProvider !== "Ollama" && <span className="text-xs text-zinc-500">Choose Ollama in Settings to enable local suggestions.</span>}
              </div>
              {sceneIdeas.length > 0 && <div className="grid gap-2 sm:grid-cols-3" role="list" aria-label="Ollama scene ideas">
                {sceneIdeas.map((idea, index) => <article key={`${idea.title}-${index}`} className="rounded-lg border border-violet-400/30 bg-violet-500/10 p-3" role="listitem">
                  <h3 className="text-sm font-semibold text-violet-100">{idea.title}</h3>
                  <p className="mt-2 text-sm text-zinc-200">{idea.direction}</p>
                  {idea.story && <details className="mt-3 rounded-lg border border-white/10 p-2 text-xs text-zinc-300">
                    <summary className="cursor-pointer text-violet-200">View structured story plan</summary>
                    <dl className="mt-2 grid gap-2">
                      {[['Setting', idea.story.setting_detail], ['Background', idea.story.background], ['Moment', idea.story.moment], ['Light & mood', idea.story.lighting_mood]].filter(([, value]) => value).map(([label, value]) => <div key={label}><dt className="text-zinc-500">{label}</dt><dd className="mt-0.5">{value}</dd></div>)}
                    </dl>
                  </details>}
                  {!!sceneIdeaSelections(SECTIONS, idea.selections).length && <ul className="mt-3 space-y-1 text-xs text-zinc-300">
                    {sceneIdeaSelections(SECTIONS, idea.selections).map(item => <li key={`${item.label}-${item.value}`}><span className="text-zinc-500">{item.label}:</span> {item.value}</li>)}
                  </ul>}
                  <button type="button" className="mt-3 rounded-lg bg-violet-300 px-3 py-2 text-sm font-semibold text-zinc-950" onClick={() => applySceneIdea(idea)}>Use this scene</button>
                </article>)}
                <button type="button" className="justify-self-start rounded-lg border hairline px-3 py-2 text-sm text-zinc-200 hover:bg-white/5 sm:col-span-3" onClick={draftSceneIdea} disabled={sceneIdeaBusy}>Give me three different ideas</button>
              </div>}
            </>}
            {translatedPlainLanguage.attributes.map((attribute) => (
              <p key={attribute.key} className="text-xs text-zinc-400">
                <span className="text-zinc-200">{attribute.source}</span> → {attribute.meaning}
              </p>
            ))}
            {plainLanguage.trim() && <p className="text-xs text-zinc-400">Workflow translation: {translatedPlainLanguage.text || "Describe motion for image-to-video; the source image supplies appearance."}</p>}
            {plainLanguage.trim() && !["qwen_edit", "wan_i2v"].includes(activeCompiler) && resolveReferenceNotes(plainLanguage, activeDna, subjects) !== plainLanguage.trim() && <p className="text-xs text-amber-300">Current controls replace labeled reference notes for body orientation, camera angle, pose, framing and expression in the submitted prompt. Your original notes remain saved here.</p>}
          </div>
          {isAnyVideoWorkflow || isVariationWorkflow ? <details data-mobile-tools="prompts" className="pane p-4" data-testid={isAnyVideoWorkflow ? "video-motion-preview" : "variation-prompt-preview"}><summary className="cursor-pointer text-xs text-zinc-300">{isAnyVideoWorkflow ? "Motion prompt sent to ComfyUI" : "Variation prompt sent to ComfyUI"}</summary>{isTextVideoWorkflow && <div className="mt-3"><PromptFormatControl formats={['detailed','scene']} value={promptFormat === 'scene' ? 'scene' : 'detailed'} onChange={changePromptFormat} meta={promptFormatMeta}/></div>}<SceneReviewPanel plan={compiledPrompt.sceneReview}/><p className="mt-3 whitespace-pre-wrap text-xs text-zinc-400">{finalPositive}</p></details> : <div className="mobile-tools-panel" data-mobile-tools="prompts">{!isImageFirst && <PromptFormatControl value={promptFormat} onChange={changePromptFormat} meta={promptFormatMeta} status={promptFormat === 'ollama' ? ollamaCompiled.reason : ''} />}<PromptPreview
            learningPanel={learningPanel}
            aiProvider={aiProvider}
            positive={finalPositive}
            negative={finalNegative}
            dna={activeDna}
            workflow={activeWorkflow}
            context={preflightContext}
            compilerMeta={finalPromptMeta}
            recipe={activeRecipeFamily === "image" ? renderSettings : null}
            selectedLora={selectedLora}
            secondaryLora={showSecondLora ? secondaryLora : null}
            imageCount={activeRecipeFamily === "image" && (!poseAssistEnabled || isVariationWorkflow) ? renderCount : 1}
            optimized={!!promptOverride}
            improving={improvingPrompt}
            onImprove={improveCompiledPrompt}
            aiSuggestion={aiPromptSuggestion} onSuggestionChange={setAiPromptSuggestion} onDiscardSuggestion={() => setAiPromptSuggestion(null)}
            suggestionStale={!!aiPromptSuggestion && (aiPromptSuggestion.originalPositive !== finalPositive || aiPromptSuggestion.originalNegative !== finalNegative || aiPromptSuggestion.workflowId !== activeWorkflow?.id)}
            onApplySuggestion={() => {setPromptOverride(aiPromptSuggestion.positive);setNegativePromptOverride(aiPromptSuggestion.negative);setAiPromptSuggestion(null);}}
            onApplyPrompts={(nextPositive, nextNegative) => {
              setPromptOverride(nextPositive);
              setNegativePromptOverride(nextNegative);
            }}
            onOptimize={(cleaned) => {
              setPromptOverride(cleaned);
              toast.success("Safe prompt cleanup applied");
            }}
            onRestore={() => {
              setPromptOverride("");
              setNegativePromptOverride("");
              toast.success("Generated prompt restored");
            }}
          /></div>}
          </div>
          {activeWorkflow && promptStyle === "pony" && (
            <div data-mobile-tools="loras" className={`${mobileStudioMode === "advanced" ? "flex" : "hidden md:flex"} pane p-3 items-center gap-2`} data-testid="pony-style-badge">
              <span className="text-[10px] font-mono uppercase tracking-widest text-rose-300 bg-rose-500/10 border border-rose-500/40 rounded px-1.5 py-0.5">pony style</span>
              <span className="text-[11px] text-zinc-400">score_9 prefix + booru tag weighting enabled</span>
            </div>
          )}
          {isTextVideoWorkflow && (
            <div data-mobile-tools="references" className="pane p-4 space-y-4" data-testid="wan-text-video-panel">
              <VideoModeLinks mode="text_video"/>
              <div className="flex items-center gap-2">
                <Camera className="h-4 w-4 text-violet-300" />
                <div className="section-label">{isLtxVideo ? "Sulphur 2 · Video + Audio" : "WAN Text → Video"}</div>
              </div>
              <p className="text-xs text-zinc-400">
                Describe the complete shot: adult subject, action, environment, lighting, framing, and camera motion. No starting image is required.
              </p>
              <label className="block space-y-1">
                <span className="text-xs uppercase tracking-widest text-zinc-500 font-mono">Video description</span>
                <Textarea rows={7} value={videoInstruction}
                  onChange={(event) => setVideoInstruction(event.target.value)}
                  placeholder="Example: A cinematic full-body shot of an adult woman walking through a softly lit hotel suite, natural body movement, gentle handheld camera, stable identity, one continuous shot."
                  className="bg-elevated border-hairline text-sm"
                  data-testid="textarea-wan-text-video" />
              </label>
              <button type="button" onClick={enhanceVideoInstruction}
                disabled={enhancingVideo || !videoInstruction.trim()}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm font-semibold text-amber-200 hover:bg-amber-500/20 disabled:opacity-40"
                data-testid="btn-venice-enhance-text-video">
                {enhancingVideo ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                Expand scene with {aiProvider}
              </button>
              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="text-xs text-zinc-400">Duration</span>
                  <select value={videoFrames} onChange={(e) => setVideoFrames(Number(e.target.value))}
                    className="w-full rounded-lg border border-hairline bg-elevated px-3 py-2 text-sm"
                    data-testid="select-wan-t2v-duration">
                    <option value={41}>{(41 / videoFps).toFixed(1)} sec · 41 frames</option>
                    {isLtxVideo && <option value={73}>{(73 / videoFps).toFixed(1)} sec · 73 frames</option>}
                    <option value={81}>{(81 / videoFps).toFixed(1)} sec · 81 frames</option>
                    <option value={121}>{(121 / videoFps).toFixed(1)} sec · 121 frames</option>
                    <option value={161}>{(161 / videoFps).toFixed(1)} sec · 161 frames</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-xs text-zinc-400">Playback FPS</span>
                  <select value={videoFps} onChange={(e) => setVideoFps(Number(e.target.value))}
                    className="w-full rounded-lg border border-hairline bg-elevated px-3 py-2 text-sm"
                    data-testid="select-wan-t2v-fps">
                    <option value={16}>16 FPS</option>
                    <option value={20}>20 FPS</option>
                    <option value={24}>24 FPS</option>
                  </select>
                </label>
              </div>
              <p className="text-[11px] text-zinc-500">
                {isLtxVideo ? "Sulphur needs the full LTX VAE and Gemma encoder. Start with Draft and 41 frames; describe sound with Audio: in your prompt." : "This 14B workflow is much heavier than the 5B Image → Video workflow. Test with 41 frames first."}
              </p>
            </div>
          )}
          {isAnyVideoWorkflow && <div data-mobile-tools="references" className="pane mt-4 p-4" data-testid="studio3-video-timeline-panel">
            <Studio3VideoTimeline mode={isTextVideoWorkflow?"text":"image"} workflow={activeWorkflow} sourceImage={referenceImage?.name||""} disabled={dispatching}
              onUseClip={(instruction,frames,fps)=>{setVideoInstruction(instruction);setVideoFrames(frames);setVideoFps(fps);toast.success("Clip loaded into the video generation form");}}
              onQueueClips={clips=>doDispatch({studioVideoClips:clips})}/>
          </div>}
          {isFaceWorkflow && (
            <div data-mobile-tools="references" className="pane p-4 space-y-4" data-testid="face-reference-panel">
              <div className="flex items-center gap-2">
                <ImagePlus className="h-4 w-4 text-amber-400" />
                <div className="section-label">Keep this character · Face Preserve</div>
              </div>
              <p className="text-xs text-zinc-400">
                Upload a clear photograph of one adult face. The photo is sent directly to your local ComfyUI input folder.
              </p>
              <p className="text-xs text-amber-200/80">Adjust the character’s pose, expression, or wardrobe in the editor. Face Preserve uses this image to guide facial identity; results may still vary with the model and reference quality.</p>
              {referencePreview ? (
                <div className="relative rounded-lg overflow-hidden border hairline bg-elevated">
                  <img src={referencePreview} alt="Face reference" className="w-full max-h-72 object-contain" />
                  <button
                    type="button"
                    onClick={clearReference}
                    className="absolute right-2 top-2 rounded-full bg-black/70 p-2 text-zinc-100 hover:bg-red-500"
                    aria-label="Remove reference photograph"
                    data-testid="btn-remove-face-reference"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <label className="flex min-h-28 cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-amber-500/40 bg-amber-500/5 px-4 py-5 text-center hover:bg-amber-500/10">
                  {referenceUploading ? <Loader2 className="h-6 w-6 animate-spin text-amber-300" /> : <Upload className="h-6 w-6 text-amber-300" />}
                  <span className="text-sm font-semibold text-amber-100">
                    {referenceUploading ? "Uploading…" : "Choose reference photograph"}
                  </span>
                  <span className="text-[11px] text-zinc-500">JPG, PNG, or WEBP · maximum 20 MB</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={referenceUploading}
                    onChange={(event) => uploadReference(event.target.files?.[0])}
                    className="hidden"
                    data-testid="input-face-reference"
                  />
                </label>
              )}
              <label className="block space-y-1">
                <div className="flex justify-between text-xs text-zinc-400">
                  <span>Identity strength</span><span className="font-mono text-amber-300">{faceStrength.toFixed(2)}</span>
                </div>
                <input type="range" min="0.5" max="1.8" step="0.05" value={faceStrength}
                  onChange={(e) => setFaceStrength(Number(e.target.value))} className="w-full accent-amber-400"
                  data-testid="slider-face-strength" />
              </label>
              <label className="block space-y-1">
                <div className="flex justify-between text-xs text-zinc-400">
                  <span>FaceID v2 strength</span><span className="font-mono text-amber-300">{faceIdV2Strength.toFixed(2)}</span>
                </div>
                <input type="range" min="0.5" max="1.8" step="0.05" value={faceIdV2Strength}
                  onChange={(e) => setFaceIdV2Strength(Number(e.target.value))} className="w-full accent-amber-400"
                  data-testid="slider-faceid-v2-strength" />
              </label>
            </div>
          )}
          <div data-mobile-tools="loras" className={`${isImageFirst || isAnyVideoWorkflow ? "!hidden" : mobileStudioMode === "advanced" ? "contents" : "hidden md:contents"}`}>
            <LikenessLoraPanel
              workflowId={workflowId}
              subject={activeSubject}
              onChange={(likeness) => updateActiveSubject(() => ({ likeness }))}
            />
          </div>
  </>;
  const specialtyPresets=<>
      {studioProfile.specialtySection && activeSection === studioProfile.specialtySection && studioProfile.presets.length > 0 && <section className="pane border-cyan-400/25 p-3 sm:p-4" data-testid={`studio-${studioMode}-presets`}>
        <div>
          <div className="section-label">{studioProfile.shortTitle} focus · Presets</div>
          <p className="mt-1 text-xs text-zinc-400">Optional starting points inside the same Create flow. Every setting remains editable.</p>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
          {studioProfile.presets.map((preset) => <button key={preset.name} type="button"
            onClick={() => { setActiveDna(applyStudioPreset(activeDna, preset)); setQuickReview(false); goSection(studioProfile.specialtySection); }}
            className="rounded-xl border hairline bg-black/25 px-3 py-3 text-left transition-colors hover:border-cyan-400/60 focus-visible:border-cyan-400">
            <span className="block text-xs font-semibold text-cyan-100">{preset.name}</span>
            <span className="mt-1 block text-[11px] text-zinc-400">{preset.description}</span>
          </button>)}
        </div>
      </section>}
  </>;
  const specialtyControls = <>
          {studioProfile.specialtySection && activeSection === studioProfile.specialtySection && <div className="flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label={`${studioProfile.title} controls`} data-testid="specialty-field-groups">
            {studioProfile.fieldGroups.map((group, index) => <button key={group.label} type="button" role="tab"
              aria-selected={specialtyTab === index} onClick={() => setSpecialtyTab(index)}
              className={`shrink-0 rounded-lg border px-3 py-2 text-xs font-semibold ${specialtyTab === index ? "border-amber-400 bg-amber-500/10 text-amber-100" : "hairline text-zinc-400"}`}>
              {group.label}
            </button>)}
          </div>}
  </>;

  const workbenchNotices=<>
      {galleryRecipeMode === "current" && (
        <div data-mobile-tools="none" className="pane border border-cyan-500/30 bg-cyan-500/[0.06] px-3 py-2.5 text-xs text-cyan-100" data-testid="current-compiler-rebuild-banner">
          <div className="flex items-start gap-2">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-cyan-300" />
            <div>
              <div className="font-semibold">Rebuild with Current Compiler</div>
              <div className="mt-0.5 text-[10px] text-zinc-400">
                Saved DNA and generation settings were restored, saved prompt overrides were cleared, and the next render will use the current compiler with a new seed.
              </div>
            </div>
          </div>
        </div>
      )}
      {mediaImportSummary && (
        <div data-mobile-tools="none" className="pane border border-amber-400/30 bg-amber-500/[0.06] p-3 sm:p-4" data-testid="media-import-summary">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <div className="font-display font-bold text-amber-200">Imported from Media</div>
              <div className="mt-0.5 text-xs text-zinc-400">{mediaImportSummary.sourceName}</div>
            </div>
            <button type="button" onClick={()=>setMediaImportSummary(null)} className="self-start rounded-lg border hairline px-2.5 py-1.5 text-xs text-zinc-300 hover:bg-white/5">Hide summary</button>
          </div>
          <div className="mt-3 grid gap-3 lg:grid-cols-2">
            <div>
              <div className="mb-1.5 font-mono text-[10px] uppercase tracking-wider text-emerald-300">Mapped to Studio controls</div>
              <div className="flex flex-wrap gap-1.5">
                {mediaImportSummary.mapped.length ? mediaImportSummary.mapped.map((item,index)=>(
                  <button type="button" key={`${item.label}-${index}`} onClick={()=>{ const targets={Hair:"hair","Hair color":"hair","Hair length":"hair","Hair style":"hair","Body type":"physique",Bust:"physique",Glutes:"physique",Hips:"physique",Thighs:"physique",Waist:"physique",Expression:"face",Outfit:"wardrobe","Outfit color":"wardrobe",Material:"wardrobe",Fit:"wardrobe",Pose:"pose",Framing:"pose","Camera angle":"pose",Camera:"camera","Composition focus":"pose",Environment:"scene","Lighting source":"lighting","Lighting style":"lighting","Lighting mood":"lighting","Photo style":"style"}; const target=targets[item.label]; if(target){ goSection(target); window.requestAnimationFrame(()=>document.getElementById(`section-${target}`)?.scrollIntoView({behavior:"smooth",block:"start"})); } }} className="rounded-full border border-emerald-400/25 bg-emerald-500/10 px-2 py-1 text-[11px] text-emerald-100 hover:border-amber-400/50 hover:bg-amber-500/10">{item.label}: {item.value}</button>
                )) : <span className="text-xs text-zinc-500">No direct control matches yet.</span>}
              </div>
            </div>
            <div>
              <div className="mb-1.5 font-mono text-[10px] uppercase tracking-wider text-cyan-300">Kept as editable reference notes</div>
              <div className="max-h-24 overflow-auto whitespace-pre-wrap text-xs leading-5 text-zinc-300">{mediaImportSummary.notes.join("\n")}</div>
            </div>
          </div>
        </div>
      )}
  </>;
  if (!isImageFirst && editMode !== "body_adjust") {
    const count = poseAssistEnabled && !isVariationWorkflow && !isAnyVideoWorkflow ? 1 : renderCount;
    const sharedMode=experienceMode==="advanced" ? "advanced" : "simple";
    const extras=kind=>{const nodes=workflowControls([modelExtras,renderExtras,workspaceTools.props.children],kind);return nodes.length?<div className="bench-extra">{nodes}</div>:<p>No matching controls for the selected workflow.</p>;};
    return <CreationWorkbench onDashboard={()=>nav(basePath+studioSearch)} compact={sheetViewport} subjectCount={subjects.length} expectedSubjectCount={expectedCount} section={activeSection} sections={SECTIONS} stages={studioSteps} onSection={goSection}
      onFind={item=>{if(sheetViewport)setMobileStudioMode("advanced");editSelectedDetail(item);}}
      saveError={save.isError} name={name} onName={setName} onSave={()=>save.mutate()} saving={save.isPending}
      mode={sharedMode} onMode={m=>changeExperienceMode(m==="advanced"?"advanced":"guided")}
      subjectSwitcher={<SubjectSwitcher subjects={subjects} activeId={activeSubjectId} expectedCount={expectedCount} primaryLabel={subjects[0]?.label || "A"} onSelect={setActiveSubjectId}
        onAdd={addSubject} onRemove={removeSubject} onCopyFromPrimary={copyPrimaryToActive} onRandomizeActive={randomizeActive} showAddForSingle/>}
      people={characterPresets}
      editor={<>{workbenchNotices}{specialtyPresets}{specialtyControls}{renderDnaControls(null,true)}{relatedFootControls(activeSection)}{activeSection==="pose" && subjects.length>1 && <CastPoseOptions count={expectedCount} value={sharedCastPose(subjects,promptCatalog)} onSelect={pose=>setSubjects(current=>selectSharedCastPose(current,pose))} onClear={()=>setSubjects(current=>editCastPose(current,current[0].id,{...current[0].dna.pose,action:""},promptCatalog))}/>}</>}
      random={<><RandomSceneControls profile={randomProfile} onProfile={setRandomProfile} onRandomize={randomizeSceneMode} onPhotoRandomize={randomizePhoto} onCustomRandomize={randomizeCustomPhoto} issues={naturalPhotoIssues} busy={dispatching}/>{suiteRandomizers}<CharacterHistoryControls canUndo={characterHistory.canUndo} canRedo={characterHistory.canRedo} onUndo={characterHistory.undo} onRedo={characterHistory.redo}/></>}
      settings={{Workflow:benchOutput,LoRAs:extras("loras"),References:extras("references"),Prompts:extras("prompts"),"Character & files":back=><div className="space-y-3">{extras("files")}<TagInput value={tags} onChange={setTags} placeholder="Character tags"/><StudioModePicker value={studioMode} onChange={changeStudioMode} disabled={dispatching}/><SelectedDetailsDrawer items={selectedDetails} onEdit={item=>{editSelectedDetail(item);back();}}/><PinnedSectionControls sections={SECTIONS} pinned={sectionPins.pinned} limit={sectionPins.limit} currentSection={activeSection} activeSection={activeSection} onToggle={sectionPins.toggle} onSection={key=>{goSection(key);back();}}/></div>}}
      onReset={resetCharacter}
      preview={<>{activeRender && ["queued","running"].includes(activeRender.status)?<StudioRenderReveal render={activeRender} live={studioLive}/>:<StudioPreviewMedia source={activeRender?.output_files?.[0] || referencePreview || character?.thumbnail} status={activeRender?.status} submitting={dispatching}/>}
        {activeRender?.error && <p role="alert">{activeRender.error}</p>}{benchOutcome}</>}
      promptPositive={finalPositive} promptNegative={finalNegative}
      renderStatus={activeRender?.status} workflow={activeWorkflow?.name} workflows={selectableWorkflows} workflowId={workflowId} onWorkflow={changeGenerationWorkflow} count={count} busy={dispatching || !!postRenderBusy || ollamaRenderPending} ready={!!workflowId && !mobileCreateIssues.length} issues={mobileCreateIssues} onGenerate={()=>doDispatch()}/>;
  }

  return (
    <div className={`mobile-builder-content ${!isImageFirst && editMode !== "body_adjust" ? "design-workspace" : ""} ${sheetViewport && !mobileSheets && !isImageFirst && editMode !== "body_adjust" ? "organized-mobile-tools" : ""} ${mobileSheets && !isImageFirst && editMode !== "body_adjust" ? "nested-mobile-builder" : ""} mx-auto max-w-[1600px] px-2.5 sm:px-6 py-3 sm:py-6 space-y-3 sm:space-y-4 ${desktopQuickMode && !isImageFirst ? "quick-create-mode" : ""}`} data-creation-tone={ ["scenario","identity"].includes(activeSection)?"people":["wardrobe"].includes(activeSection)?"wardrobe":["pose","camera","scene","lighting","style"].includes(activeSection)?"scene":"appearance"} data-mobile-tools-group={mobileToolsGroup} style={!sheetViewport && !isImageFirst ? { paddingBottom: "7rem" } : undefined}>
      {workbenchNotices}
      {/* Header */}
      <div data-mobile-tools="none" id="studio-model" className="pane scroll-mt-24 p-2.5 sm:p-4 flex flex-col gap-2.5 sm:gap-3">
        {!isImageFirst && <WorkspaceRenderStatus render={activeRender} renders={batchRenders} dispatching={dispatching}
          onResults={() => { setDesktopQuickMode(false); window.requestAnimationFrame(() => { const panel = document.getElementById('workspace-render-result') || document.getElementById('studio-render'); panel?.scrollIntoView({behavior:'auto', block:'start'}); panel?.focus({preventScroll:true}); }); }} />}
        <p role="status" className="text-xs text-zinc-400">{save.isPending ? "Saving character…" : save.isError ? "Character save failed — retry Save" : draftStatus}</p>
        <div className="flex flex-col sm:flex-row gap-3 sm:items-center">
          <Input
            aria-label="Character name"
            data-testid="input-character-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="bg-elevated border-hairline text-base sm:text-lg font-display font-bold"
          />
          <div className="flex flex-wrap gap-2">
          <details className="workspace-workflow-menu" onKeyDown={event=>{if(event.key === "Escape"){event.currentTarget.open=false;event.currentTarget.querySelector("summary")?.focus();}}}>
            <summary><span>Workflow</span><strong>{activeWorkflow?.name || 'Choose workflow'}</strong></summary>
            <div className="workspace-workflow-panel"><label>Generation workflow
          <select
            aria-label="Generation workflow"
            data-testid="select-workflow"
            value={workflowId}
            onChange={(e) => changeGenerationWorkflow(e.target.value)}
            className={`${isImageFirst || mobileStudioStep === "start" || mobileStudioStep === "create" ? "block" : "hidden"} md:block bg-elevated border border-hairline rounded-lg px-3 py-2 text-sm text-zinc-100 w-full sm:w-auto sm:min-w-[200px]`}
          >
            {selectableWorkflows.length === 0 && <option value="">No visible workflows — choose workflows in Settings</option>}
            {selectableWorkflows.filter((w) => !["sdxl", "sdxl_dmd2"].includes(w.prompt_style) && !w.name.startsWith("Pony · Ultra Realistic")).map((w) => (
              <option key={w.id} value={w.id}>{w.kind.toUpperCase()} · {w.name}</option>
            ))}
            {selectableWorkflows.some((w) => ["sdxl", "sdxl_dmd2"].includes(w.prompt_style) || w.name.startsWith("Pony · Ultra Realistic")) && (
              <optgroup label="SDXL and Pony checkpoints">
                {selectableWorkflows.filter((w) => ["sdxl", "sdxl_dmd2"].includes(w.prompt_style) || w.name.startsWith("Pony · Ultra Realistic")).map((w) => (
                  <option key={w.id} value={w.id}>{w.name}</option>
                ))}
              </optgroup>
            )}
          </select>
            </label><p>Choose the model setup for your next render.</p></div>
          </details>
          <button
            onClick={() => save.mutate()}
            disabled={save.isPending}
            data-testid="btn-save-character"
            className={`${isImageFirst ? "!hidden" : ""} hidden md:inline-flex items-center gap-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-black text-sm font-semibold px-3 py-2 disabled:opacity-40`}
          >
            {save.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save
          </button>
          {!isImageFirst && activeRecipeFamily === "image" && (
            <label className="hidden md:flex items-center gap-2 text-xs text-zinc-400" title="Choose 1–50 images with unique seeds">
              <span>Images</span>
              <input type="range" min="1" max="50" step="1"
                data-testid="range-render-count"
                aria-label="Number of images"
                aria-valuetext={`${poseAssistEnabled && !isVariationWorkflow && !isAnyVideoWorkflow ? 1 : renderCount} images`}
                value={poseAssistEnabled && !isVariationWorkflow && !isAnyVideoWorkflow ? 1 : renderCount}
                onInput={(e) => setRenderCount(Number(e.target.value))}
                disabled={dispatching || (poseAssistEnabled && !isVariationWorkflow && !isAnyVideoWorkflow)}
                className="w-24 accent-cyan-400" />
              <output aria-live="polite" className="min-w-14 text-right font-semibold text-cyan-100">
                {poseAssistEnabled && !isVariationWorkflow && !isAnyVideoWorkflow ? 1 : renderCount}
              </output>
            </label>
          )}
          {!isImageFirst && activeRecipeFamily === "image" && renderCount > 1 && <div className="hidden md:block">
            <BatchVariationControl
              value={batchSeedMode}
              onChange={setBatchSeedMode}
              smartOptions={smartBatchOptions}
              onSmartOptionsChange={setSmartBatchOptions}
              smartPreset={smartBatchPreset}
              onSmartPresetChange={setSmartBatchPreset}
              smartPlan={smartPhotoshootPlan}
              onGenerate={doDispatch}
              generating={dispatching}
              generateBlockedReason={poseAssistEnabled && !isVariationWorkflow && !isAnyVideoWorkflow ? 'Turn off Pose Assist to generate a multi-shot photoshoot.' : mobileCreateIssues.join(' ')}
              shootRun={smartShootRun}
              shootRenders={smartShootRenders}
              onSelectRender={render => { setSelectedBatchRenderId(render.id); setActiveRender(render); }}
              onRegeneratePlan={() => regenerateSmartPlan()}
              onToggleKeepShot={toggleKeepSmartShot}
              onRegenerateShot={regenerateSmartPlan}
              smartStrength={smartBatchStrength}
              onSmartStrengthChange={setSmartBatchStrength}
              customPresets={customPhotoshootPresets}
              onSavePreset={saveCustomPhotoshootPreset}
              onDeletePreset={deleteCustomPhotoshootPreset}
              compact
            />
          </div>}
          {!isImageFirst && <div className="hidden md:block"><StudioMoreActions>
            <div className="studio-more-section"><strong>View · {desktopQuickMode ? "Simple" : "Advanced"}</strong>
              <button type="button" onClick={() => { setDesktopQuickMode(value => !value); setQuickReview(false); }}
                data-testid="btn-desktop-studio-mode" className="rounded-lg border border-cyan-400/40 px-3 py-2 font-semibold text-cyan-200 hover:bg-cyan-400/10">
                {desktopQuickMode ? "Advanced view · all options" : "Simple view"}
              </button>
            </div>
            <div className="studio-more-section"><strong>Selections & history</strong>
              <SelectedDetailsDrawer items={selectedDetails} onEdit={editSelectedDetail} />
              {editMode !== "body_adjust" && <CharacterHistoryControls compact
                canUndo={characterHistory.canUndo} canRedo={characterHistory.canRedo}
                onUndo={characterHistory.undo} onRedo={characterHistory.redo} busy={dispatching || !!postRenderBusy} />}
            </div>
            <Link to="/settings/prompts" className="studio-more-library">Edit Prompt Library</Link>
          </StudioMoreActions></div>}
          <button
            onClick={doDispatch}
            disabled={dispatching || ollamaRenderPending || !workflowId || kreaRenderBlocked || ((isImageFirst || activeRecipeFamily === "edit") && !referenceImage?.name) || (poseAssistEnabled && !isVariationWorkflow && !isAnyVideoWorkflow && (!poseAssistAvailable || !poseReferenceImage?.name || (poseAssistStatus && !poseAssistStatus.ready)))}
            data-testid="btn-dispatch-comfyui-render"
            className={`${isImageFirst ? "!hidden" : ""} hidden md:inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-black text-sm font-semibold px-3 py-2 disabled:cursor-not-allowed disabled:bg-zinc-600 disabled:text-zinc-300 disabled:opacity-70`}
          >
            {dispatching || ollamaRenderPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
            {ollamaRenderPending ? "Waiting for Ollama…" : poseAssistEnabled && !isVariationWorkflow && !isAnyVideoWorkflow ? "Pose Assist" : dispatching ? "Rendering…" : "Render"}
          </button>

        </div>
        {ollamaRenderPending && !isImageFirst && (
          <div className="hidden md:flex items-center gap-2 text-[11px] text-zinc-400" data-testid="desktop-ollama-render-wait">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-cyan-300" />
            Ollama is finishing the prompt. Render will unlock automatically when it is ready.
          </div>
        )}
        </div>

      </div>

      {workspaceTools}

      {isImageFirst && <div className="mobile-tools-panel" data-mobile-tools="none"><ImageSourceFlow title={activeWorkflow?.name} animation={isVideoWorkflow} variation={isVariationWorkflow} source={referenceImage} preview={referencePreview}
        readyToRender={!isQwenReferenceWorkflow || qwenEditVariant !== "pose" || !!poseReferenceImage?.name}
        uploading={referenceUploading || (isQwenReferenceWorkflow && poseReferenceUploading)} busy={dispatching} onUpload={uploadReference} onRemove={clearReference} onRender={doDispatch}
        renderCount={renderCount} onRenderCount={setRenderCount}>{imageSourceControls}</ImageSourceFlow></div>}



      {!isImageFirst && <div className="mobile-tools-panel" data-mobile-tools="none"><MobileStudioFlow
        steps={studioSteps}
        title="Create"
        currentStep={mobileStudioStep}
        activeSection={activeSection}
        locks={locks}
        sections={SECTIONS}
        mode={mobileStudioMode}
        summary={mobileStudioSummary}
        onModeChange={changeMobileStudioMode}
        onStep={openMobileStudioStep}
        onSection={(key) => {
          setMobileStudioStep(mobileStudioStepForSection(key, studioSteps));
          goSection(key);
        }}
      /></div>}

      {!isImageFirst && editMode !== "body_adjust" && <div className="md:hidden" data-mobile-tools="none"><CharacterHistoryControls
        canUndo={characterHistory.canUndo} canRedo={characterHistory.canRedo}
        onUndo={characterHistory.undo} onRedo={characterHistory.redo} busy={dispatching || !!postRenderBusy}
      /></div>}



      {!isImageFirst && reviewEditing && editMode !== "body_adjust" && <div data-mobile-tools="none">
        <ReviewEditBanner sectionTitle={SECTIONS.find((section) => section.key === activeSection)?.title} onReturn={returnToReview} />
      </div>}




      {!isImageFirst && mobileStudioStep === "create" && !showMobileResult && (
        <>
          <div className="mobile-tools-panel" data-mobile-tools="none"><MobileCreateReview
            workflow={activeWorkflow}
            compiler={activeRecipeStyle}
            family={activeRecipeFamily}
            qualityTier={qualityTier}
            onQualityTier={applyQualityTier}
            renderCount={poseAssistEnabled && !isVariationWorkflow && !isAnyVideoWorkflow ? 1 : renderCount}
            onRenderCount={setRenderCount}
            summaries={mobileCreateSummaries}
            onEditWorkflow={() => openMobileAdvancedStudio("generation")}
            onEditSection={beginReviewEdit}
            issues={mobileCreateIssues}
            mode={mobileStudioMode}
            onRequestAdvanced={() => openMobileAdvancedStudio("overview")}
          /></div>
          {activeRecipeFamily === "image" && !isVariationWorkflow && <section data-mobile-tools="none" className="md:hidden pane p-3 space-y-3" aria-label="Prompt compiler">
            <h3 className="section-label">Prompt compiler</h3>
            <WebPromptResearchOptions disabled={improvingPrompt} />
            <PromptFormatControl value={promptFormat} onChange={changePromptFormat} meta={promptFormatMeta} status={promptFormat === 'ollama' ? ollamaCompiled.reason : ''} />
            <FinalPromptSummary assembly={finalPrompts.assembly} />
          </section>}
          {activeRecipeFamily === "image" && renderCount > 1 && <section data-mobile-tools="none" className="md:hidden pane p-3 space-y-2">
            <div className="text-xs font-semibold text-zinc-200">Batch variety</div>
            <BatchVariationControl
              value={batchSeedMode}
              onChange={setBatchSeedMode}
              smartOptions={smartBatchOptions}
              onSmartOptionsChange={setSmartBatchOptions}
              smartPreset={smartBatchPreset}
              onSmartPresetChange={setSmartBatchPreset}
              smartPlan={smartPhotoshootPlan}
              onGenerate={doDispatch}
              generating={dispatching}
              generateBlockedReason={poseAssistEnabled && !isVariationWorkflow && !isAnyVideoWorkflow ? 'Turn off Pose Assist to generate a multi-shot photoshoot.' : mobileCreateIssues.join(' ')}
              shootRun={smartShootRun}
              shootRenders={smartShootRenders}
              onSelectRender={render => { setSelectedBatchRenderId(render.id); setActiveRender(render); }}
              onRegeneratePlan={() => regenerateSmartPlan()}
              onToggleKeepShot={toggleKeepSmartShot}
              onRegenerateShot={regenerateSmartPlan}
              smartStrength={smartBatchStrength}
              onSmartStrengthChange={setSmartBatchStrength}
              customPresets={customPhotoshootPresets}
              onSavePreset={saveCustomPhotoshootPreset}
              onDeletePreset={deleteCustomPhotoshootPreset}
            />
          </section>}
          {activeRecipeFamily === "image" && !isKrea2 && !isVariationWorkflow && (
            <div data-mobile-tools="references" className="md:hidden">
              <PoseAssistPanel
                enabled={poseAssistEnabled}
                onEnabled={changePoseAssistEnabled}
                preview={poseReferencePreview}
                uploading={poseReferenceUploading}
                onUpload={uploadPoseReference}
                onClear={clearPoseReference}
                strength={poseAssistStrength}
                onStrength={setPoseAssistStrength}
                polish={poseAssistPolish}
                onPolish={setPoseAssistPolish}
                stage={poseAssistStage}
                available={poseAssistAvailable}
                installing={installingPoseAssist}
                onInstall={installPoseAssist}
                systemStatus={poseAssistStatus}
              />
            </div>
          )}
          <div className="mobile-tools-panel" data-mobile-tools="review"><PromptAlignmentCard
            analysis={promptAnalysis}
            priorityPlan={compiledPrompt.priorityPlan}
            adjustments={compiledPrompt.guardAdjustments || []}
            mode={mobileStudioMode}
          /></div>
        </>
      )}

      {showMobileResult && (
        <div className="mobile-tools-panel" data-mobile-tools="results"><MobileRenderResult
          render={mobileResultRender}
          batch={batchRenders}
          selectedId={selectedBatchRenderId}
          onSelect={(render) => {
            setSelectedBatchRenderId(render.id);
            setActiveRender(render);
          }}
          onKeep={keepFinishedRender}
          onVariation={queueVariationFromFinishedRender}
          onEdit={() => reuseFinishedRender("edit")}
          onAnimate={() => reuseFinishedRender("video")}
          onBackCharacter={returnToCharacterFromResult}
          onGallery={() => nav(`/gallery?render=${encodeURIComponent(activeRender.render_id || activeRender.id)}&returnTo=${encodeURIComponent(location.pathname + location.search + location.hash)}`)}
          onTools={() => nav(`/tools?render=${encodeURIComponent(activeRender.render_id || activeRender.id)}`)}
          onDownload={(url) => downloadRenderImage(
            url,
            `render-${activeRender.render_id || activeRender.id}.${galleryIsVideo(url) ? "webm" : "png"}`
          )}
          busy={postRenderBusy}
        /></div>
      )}

      <div data-mobile-tools="none" className={(showMobileResult || isImageFirst ? "hidden " : "md:hidden ") + "fixed inset-x-0 z-30 mobile-builder-actions border-t hairline bg-[#111017]/95 px-2.5 py-2 backdrop-blur-xl shadow-[0_-12px_30px_rgba(0,0,0,0.28)]"} data-testid="mobile-builder-actions">
        <div className="grid grid-cols-[0.9fr_1.4fr] gap-2">
          <button
            type="button"
            onClick={() => moveMobileStudioStep(-1)}
            disabled={activeMobileStudioIndex === 0}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border hairline py-3 text-sm font-semibold text-zinc-200 disabled:opacity-30"
            aria-label="Previous Studio step"
            data-testid="btn-mobile-studio-back"
          >
            <ChevronLeft className="h-4 w-4" /> Back
          </button>
          {mobileStudioStep === "create" ? (
            <button
              type="button"
              onClick={doDispatch}
              disabled={dispatching || !workflowId || mobileCreateIssues.length > 0}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500 py-3 text-sm font-bold text-black disabled:opacity-40"
              data-testid="btn-mobile-studio-render"
            >
              {dispatching ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />} {poseAssistEnabled && !isVariationWorkflow && !isAnyVideoWorkflow ? "Generate" : "Render"}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => moveMobileStudioStep(1)}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-amber-500 py-3 text-sm font-bold text-black"
              data-testid="btn-mobile-studio-continue"
            >
              Continue <ChevronRight className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      <div data-mobile-tools-container="generation references loras" className={`quick-hide ${isImageFirst ? "!hidden" : ""} ${mobileStudioStep === "create" ? "block" : "hidden md:block"}`}>
        {activeWorkflow && (activeCompiler !== "qwen_edit" || isEnhanceWorkflow) && (
          <div data-mobile-tools="generation" className="hidden md:block">
            <RenderRecipeSelector
              workflow={activeWorkflow}
              compiler={activeRecipeStyle}
              value={qualityTier}
              onChange={applyQualityTier}
            />
          </div>
        )}

{modelExtras}
      </div>

      {/* Subject controls stay available, but stay out of Simple Create review. */}
      {!isImageFirst && (activeSection !== "identity" || (sheetViewport && !mobileSheets)) && <div data-mobile-tools="presets" className={`quick-hide ${mobileStudioStep === "create" && mobileStudioMode === "simple" ? "hidden md:block" : "block"}`}>
        <SubjectSwitcher
          subjects={subjects}
          activeId={activeSubjectId}
          expectedCount={expectedCount}
          primaryLabel={subjects[0]?.label || "A"}
          onSelect={setActiveSubjectId}
          onAdd={addSubject}
          onRemove={removeSubject}
          onCopyFromPrimary={copyPrimaryToActive}
          onRandomizeActive={randomizeActive}
        />
      </div>}

      <div data-mobile-tools="review" className={`quick-hide ${isImageFirst ? "!hidden" : ""} ${mobileStudioStep === "create" && mobileStudioMode === "advanced" ? "space-y-2" : "hidden md:block md:space-y-2"}`}>
        <div className="pane px-3 py-2 flex items-center gap-2" data-testid="glance-header">
          <button
            type="button"
            onClick={() => setCollapsed((cur) => ({ ...cur, _glance: !cur._glance }))}
            data-testid="btn-collapse-glance"
            className="flex items-center gap-2 text-left flex-1 group"
          >
            <ChevronDown className={`h-4 w-4 text-zinc-500 group-hover:text-zinc-200 transition-transform ${collapsed._glance ? "-rotate-90" : ""}`} />
            <span className="section-label">DNA at a glance{isMulti ? ` · ${subjects.length} subjects` : ""}</span>
          </button>
        </div>
        {!collapsed._glance && <DnaAtAGlance dna={activeDna} name={name} subjects={isMulti ? subjects : undefined} />}
      </div>

      <div data-mobile-tools-container="generation references prompts loras results" className={isImageFirst || editMode === "body_adjust" ? "grid grid-cols-1 gap-4" : "design-main-layout grid grid-cols-1 gap-4"}>
        {/* Left rail - grouped-by-phase section nav (uses active subject's dna for filled dots) */}
        <aside data-mobile-tools="none" className={`design-legacy-rail quick-hide hidden lg:block h-fit sticky top-20 ${isImageFirst || editMode === "body_adjust" ? "!hidden" : ""}`}>
          <GroupedSectionRail
            dna={activeDna}
            locks={locks}
            activeSection={activeSection}
            onSelect={(key) => nav(sectionUrl(key))}
            testIdPrefix="nav-section"
          />
        </aside>

        {/* Mobile section chips — grouped by phase */}
        <div data-mobile-tools="none" className={`hidden md:flex lg:hidden overflow-x-auto scroll-fade -mx-3 px-3 gap-2 pb-1 ${isImageFirst || editMode === "body_adjust" ? "!hidden" : ""}`}>
          {SECTIONS.map((s) => (
            <Link
              key={s.key}
              to={sectionUrl(s.key)}
              data-testid={`nav-section-${s.key}-mobile`}
              className={`chip chip-${phaseOfSection(s.key)} whitespace-nowrap ${activeSection === s.key ? "active" : ""}`}
            >
              {s.title}{locks[s.key] && " 🔒"}
            </Link>
          ))}
        </div>

        {/* Center - single active section */}
        {!isImageFirst && editMode === "body_adjust" && (
          <section data-mobile-tools="none" className="pane border-amber-500/30 bg-amber-500/[0.04] p-4 sm:p-5 space-y-4" data-testid="focused-body-adjust-banner">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="section-label text-amber-200">Edit existing image</div>
                <h2 className="font-display mt-1 text-lg font-bold text-white">Body Adjust</h2>
                <p className="mt-1 max-w-2xl text-xs text-zinc-400">The source image is the baseline. Body Adjust uses Chroma1-HD img2img; 50 is the original, lower values reduce the selected region, and higher values enlarge it.</p>
              </div>
              <button type="button" onClick={() => { setEditMode("standard"); setBodyAdjustAmount(50); }}
                className="rounded-lg border hairline px-3 py-2 text-xs font-semibold text-zinc-300 hover:text-white">
                Exit Body Adjust
              </button>
            </div>

            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_220px]">
              <div className="space-y-4">
                <div>
                  <div className="mb-2 text-[11px] font-mono uppercase tracking-widest text-zinc-500">Region</div>
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                    {[["glutes","Glutes"],["bust","Bust"],["hips","Hips"],["thighs","Thighs"],["waist","Waist"]].map(([value,label]) => (
                      <button key={value} type="button" onClick={() => setBodyAdjustRegion(value)}
                        className={`rounded-lg border px-3 py-2 text-xs font-semibold ${bodyAdjustRegion === value ? "border-amber-400 bg-amber-500/15 text-amber-100" : "border-hairline text-zinc-400 hover:text-zinc-200"}`}>
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
                <label className="block space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-mono uppercase tracking-widest text-zinc-500">Adjustment</span>
                    <span className="font-mono text-sm font-bold text-amber-200">{bodyAdjustAmount}</span>
                  </div>
                  <input type="range" min="0" max="100" step="5" value={bodyAdjustAmount}
                    onChange={(event) => setBodyAdjustAmount(Number(event.target.value))}
                    className="w-full accent-amber-400" data-testid="range-focused-body-adjust" />
                  <div className="flex justify-between font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                    <span>0 · smaller</span><span>50 · original</span><span>100 · larger</span>
                  </div>
                </label>
                <div className="rounded-lg border hairline bg-black/20 p-3 text-xs text-zinc-300">
                  <span className="font-semibold text-zinc-100">Chroma instruction: </span>{bodyAdjustInstruction}
                </div>
              </div>
              <div>
                <div className="mb-2 text-[11px] font-mono uppercase tracking-widest text-zinc-500">Source image</div>
                {referencePreview ? (
                  <img src={referencePreview} alt="Body Adjust source" className="max-h-56 w-full rounded-lg border hairline bg-black/30 object-contain" />
                ) : (
                  <div className="flex min-h-36 items-center justify-center rounded-lg border border-dashed border-amber-500/30 p-3 text-center text-xs text-zinc-500">
                    Source image is loading. If it does not appear, return to Gallery and select Body Adjust again.
                  </div>
                )}
              </div>
            </div>
            <p className="text-[10px] text-zinc-500">Face, pose, wardrobe, framing, scene, lighting, and unselected body regions are preserved.</p>
          </section>
        )}
        <div data-mobile-tools="none" id="studio-sections" className={`${isImageFirst ? "!hidden" : ""} ${mobileStudioStep === "create" ? "hidden md:block" : "block"} ${editMode === "body_adjust" ? "hidden" : ""} scroll-mt-24 space-y-4`}>
      {specialtyPresets}
      {!isImageFirst && editMode !== "body_adjust" && <DesignCategoryNavigation stages={quickStages} sections={SECTIONS}
        activeSection={activeSection} onSection={openCreateSection} onSetting={editSelectedDetail} review={quickReview}
        onReview={() => { setDesktopQuickMode(true); selectQuickStage(quickStages.length - 1); }} />}

          {desktopQuickMode && quickReview ? (
            <div className="hidden md:block pane border-cyan-400/30 p-5 space-y-4" data-testid="desktop-quick-review">
              <div className="section-label">Generate · ready when you are</div>
              {photoConsistencyNotice}
              <CreationOutputControls compiler={activeRecipeStyle} workflows={selectableWorkflows} workflowId={workflowId} onWorkflow={changeGenerationWorkflow}
                tier={qualityTier} onTier={applyQualityTier} count={poseAssistEnabled && !isVariationWorkflow && !isAnyVideoWorkflow ? 1 : renderCount} onCount={setRenderCount}
                countLocked={poseAssistEnabled && !isVariationWorkflow && !isAnyVideoWorkflow}
                settings={renderSettings} onSettings={setChromaSettings} family={activeRecipeFamily}
                fixedSampling={isKrea2 || isKrea2Aio || activeCompiler === "flux2_klein"} busy={dispatching || !!postRenderBusy} />
              {promptPolicy.imageLoras && <details className="rounded-xl border hairline p-3">
                <summary className="cursor-pointer text-xs font-semibold text-zinc-300">Optional LoRAs</summary>
                <div className="mt-3"><UniversalLoraPicker workflow={activeWorkflow} value={selectedLora}
                  onChange={setSelectedLora} slotLabel="LoRA 1" excludedNames={showSecondLora && secondaryLora.name ? [secondaryLora.name] : []} /></div>
                {showSecondLora && <div className="mt-3"><UniversalLoraPicker workflow={activeWorkflow} value={secondaryLora}
                  onChange={setSecondaryLora} slotLabel="LoRA 2" excludedNames={selectedLora.name ? [selectedLora.name] : []} /></div>}
                <button type="button" className="mt-2 text-xs text-cyan-300" onClick={() => {
                  if (showSecondLora) setSecondaryLora({ name: "", strength: 0.8, triggerWords: [] });
                  setShowSecondLora(!showSecondLora);
                }}>{showSecondLora ? "Remove second LoRA" : "Add second LoRA"}</button>
              </details>}
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div><span className="text-zinc-500">Model</span><div className="font-semibold">{activeWorkflow?.name || "Select a model"}</div></div>
                <div><span className="text-zinc-500">Output</span><div className="font-semibold">{qualityTier} · {activeRecipeFamily === "image" ? `${renderCount} image${renderCount === 1 ? "" : "s"}` : activeRecipeFamily}</div></div>
              </div>
              <PromptFormatControl value={promptFormat} onChange={changePromptFormat} meta={promptFormatMeta} status={promptFormat === 'ollama' ? ollamaCompiled.reason : ''} />
              <FinalPromptSummary assembly={finalPrompts.assembly} />
              <details className="rounded-xl border hairline bg-black/20 p-3">
                <summary className="cursor-pointer text-xs font-semibold text-zinc-300">Prompt preview</summary>
                <div className="mt-2 max-h-44 overflow-y-auto text-xs leading-relaxed text-zinc-400">{finalPositive || "Choose the subject and scene to build a prompt."}</div>
              </details>
              <SelectionPromptAudit positive={finalPositive} manifest={compiledPrompt.selectionManifest}/>
              {mobileCreateIssues.length > 0 && <div className="text-xs text-rose-300">{mobileCreateIssues.join(" ")}</div>}
              <button type="button" onClick={doDispatch} disabled={dispatching || !!postRenderBusy || ollamaRenderPending || !workflowId || mobileCreateIssues.length > 0}
                className="rounded-lg bg-amber-500 px-5 py-3 text-sm font-bold text-black disabled:cursor-not-allowed disabled:bg-zinc-600 disabled:text-zinc-300 disabled:opacity-70">
                {ollamaRenderPending ? "Waiting for Ollama…" : dispatching ? "Rendering…" : "Generate images"}
              </button>
              {ollamaRenderPending && (
                <p className="flex items-center gap-2 text-xs text-zinc-400" data-testid="desktop-quick-ollama-wait">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-cyan-300" />
                  Ollama is finishing the prompt. Generation will unlock automatically.
                </p>
              )}
              <CreateRenderOutcome render={activeRender} batch={batchRenders} mediaUrl={mediaUrl}
                onSelect={(render) => { setSelectedBatchRenderId(render.id); setActiveRender(render); }}
                onNewSeed={queueVariationFromFinishedRender}
                onEdit={() => reuseFinishedRender("edit")} onAnimate={() => reuseFinishedRender("video")}
                canEdit={workflows.some((workflow) => workflow.kind === "edit")}
                canAnimate={workflows.some((workflow) => workflow.kind === "video")}
                onGallery={() => nav(`/gallery?render=${encodeURIComponent(activeRender?.render_id || activeRender?.id)}&returnTo=${encodeURIComponent(location.pathname + location.search + location.hash)}`)}
                onDownload={(url) => downloadRenderImage(url, `render-${activeRender?.render_id || activeRender?.id}.${galleryIsVideo(url) ? "webm" : "png"}`)}
                busy={postRenderBusy} />
            </div>
          ) : null}
          <div key={activeSection} className={`studio-section-enter ${desktopQuickMode && quickReview ? "md:hidden" : "block"}`}>
          <div className={`${desktopQuickMode ? "hidden" : "hidden md:flex"} items-center justify-between text-xs font-mono text-zinc-500`}>
            <span>Detail {activeIdx + 1} of {SECTIONS.length}{isMulti && ` · Subject ${activeSubject.label}`}</span>
            <span className={`uppercase tracking-widest section-label phase-${phaseOfSection(activeSection)}`}>{SECTIONS[activeIdx].title}</span>
          </div>
          <div className={`${desktopQuickMode ? "hidden" : "hidden md:block"} h-1 rounded-full bg-elevated overflow-hidden`}>
            <div
              className="h-full bg-amber-400 transition-all"
              style={{ width: `${((activeIdx + 1) / SECTIONS.length) * 100}%` }}
            />
          </div>
          {desktopQuickMode && <div className="hidden md:block">
            <SubjectSwitcher subjects={subjects} activeId={activeSubjectId} expectedCount={expectedCount}
              primaryLabel={subjects[0]?.label || "A"} onSelect={setActiveSubjectId}
              onAdd={addSubject} onRemove={removeSubject} onCopyFromPrimary={copyPrimaryToActive}
              onRandomizeActive={randomizeActive} showAddForSingle />
          </div>}
          {sectionNavigation("top")}
          {activeSection === "identity" && (
            <>
            <div className="pane p-3 sm:p-4 space-y-3" data-testid="person-scenario-setup">
              <div className="section-label">People &amp; scenario</div>
              <p className="text-xs text-zinc-400">Choose the cast and scenario, then set each person's age and appearance. The editor adds the required subjects automatically.</p>
              <div className="grid gap-3 sm:grid-cols-2">
                {SECTIONS.find((section) => section.key === "scenario").fields.filter((field) => ["cast_size", "cast_type"].includes(field.key)).map((field) => (
                  <label key={field.key} className="space-y-1 text-xs text-zinc-300">
                    <span>{field.label}</span>
                    <select
                      data-testid={`person-${field.key}`}
                      value={primaryDna.scenario?.[field.key] || (field.key === "cast_size" ? "solo" : "none")}
                      onChange={event => updateCastScenario({ ...primaryDna.scenario, [field.key]: event.target.value },
                        field.key === "cast_type" && ["mother and daughter", "stepmom and stepdaughter", "grandmother, mother and daughter"].includes(event.target.value)
                          ? { ...primaryDna.identity, age: Math.max(event.target.value === "grandmother, mother and daughter" ? 68 : 44, Number(primaryDna.identity?.age) || 44), gender: "female" } : undefined)}
                      className="w-full rounded-lg border hairline bg-elevated px-3 py-2 text-sm text-zinc-100"
                    >
                      {field.options.map((option) => <option key={option} value={option}>{option}</option>)}
                    </select>
                  </label>
                ))}
              </div>
              {subjects.length > 1 && <div className="space-y-3 border-t hairline pt-3" data-testid="cast-appearance-controls">
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="space-y-1 text-xs text-zinc-300"><span>Cast ages</span>
                    <select value={primaryDna.scenario?.cast_age_mode || "individual ages"} onChange={event=>updateCastScenario({ ...primaryDna.scenario, cast_age_mode:event.target.value })} className="w-full rounded-lg border hairline bg-elevated px-3 py-2 text-sm text-zinc-100">
                      {CAST_AGE_OPTIONS.map(option=><option key={option} value={option}>{option}</option>)}
                    </select>
                  </label>
                  <label className="space-y-1 text-xs text-zinc-300"><span>Facial resemblance</span>
                    <select value={primaryDna.scenario?.cast_resemblance || "from cast pairing"} onChange={event=>updateCastScenario({ ...primaryDna.scenario, cast_resemblance:event.target.value })} className="w-full rounded-lg border hairline bg-elevated px-3 py-2 text-sm text-zinc-100">
                      {CAST_RESEMBLANCE_OPTIONS.map(option=><option key={option} value={option}>{option}</option>)}
                    </select>
                  </label>
                </div>
                {primaryDna.scenario?.cast_age_mode === "age contrast" && <label className="block text-xs text-zinc-300">Age gap from Subject A
                  <Input type="number" min="1" max="50" value={primaryDna.scenario?.cast_age_gap || 20} onChange={event=>updateCastScenario({ ...primaryDna.scenario, cast_age_gap:Math.min(50, Math.max(1, Number(event.target.value) || 20)) })} className="mt-1 bg-elevated"/>
                </label>}
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {subjects.map((subject,index)=><label key={subject.id} className="text-xs text-zinc-300">Subject {subject.label || subjectLabel(index)} age
                    <Input type="number" min="18" max="80" step="1" value={castAgeDrafts[subject.id] ?? String(subject.dna.identity?.age ?? 30)} disabled={!!locks.identity || !!subject.field_locks?.identity?.age}
                      onFocus={()=>setCastAgeDrafts(current=>({...current,[subject.id]:String(subject.dna.identity?.age ?? 30)}))}
                      onChange={event=>setCastAgeDrafts(current=>({...current,[subject.id]:event.target.value}))}
                      onBlur={event=>{
                        const raw=String(event.target.value).trim();
                        const parsed=raw===''?Number(subject.dna.identity?.age ?? 30):Number(raw);
                        const age=Number.isFinite(parsed)?Math.round(Math.min(80,Math.max(18,parsed))):Number(subject.dna.identity?.age ?? 30);
                        setCastAgeDrafts(current=>{const next={...current};delete next[subject.id];return next;});
                        setSubjects(current=>{
                          const currentSubject=current.find(item=>item.id===subject.id);
                          if(!currentSubject)return current;
                          return editCastSubjectDna(current,subject.id,{ ...currentSubject.dna,
                            identity:{ ...currentSubject.dna.identity, age },
                          });
                        });
                      }}
                      onKeyDown={event=>{if(event.key==='Enter'){event.preventDefault();event.currentTarget.blur();}}} className="mt-1 bg-elevated"/>
                  </label>)}
                </div>
                <p className="text-xs text-zinc-400">Age presets update the current cast. Set a person's age directly to use individual ages. Resemblance affects facial structure; expressions and outfits stay separate. Locked traits are preserved.</p>
              </div>}
              <button type="button" onClick={randomizePerson} data-testid="btn-randomize-person"
                className="inline-flex items-center gap-2 rounded-lg border border-cyan-400/40 bg-cyan-400/10 px-3 py-2 text-xs font-semibold text-cyan-100 hover:bg-cyan-400/20">
                <Shuffle className="h-4 w-4" /> Randomize person
              </button>
              {subjects.length > 1 && <button type="button" onClick={randomizeCast} data-testid="btn-randomize-group"
                className="ml-2 inline-flex items-center gap-2 rounded-lg border border-fuchsia-400/40 bg-fuchsia-400/10 px-3 py-2 text-xs font-semibold text-fuchsia-100 hover:bg-fuchsia-400/20">
                <Shuffle className="h-4 w-4" /> Randomize group · female
              </button>}
              <button type="button" onClick={randomizeScene} data-testid="btn-randomize-scene"
                className="ml-2 inline-flex items-center gap-2 rounded-lg border hairline px-3 py-2 text-xs font-semibold text-zinc-200 hover:bg-white/5">
                <Shuffle className="h-4 w-4" /> Randomize scene
              </button>
            </div>
            <div className="quick-hide"><SubjectSwitcher
              subjects={subjects}
              activeId={activeSubjectId}
              expectedCount={expectedCount}
              primaryLabel={subjects[0]?.label || "A"}
              onSelect={setActiveSubjectId}
              onAdd={addSubject}
              onRemove={removeSubject}
              onCopyFromPrimary={copyPrimaryToActive}
              onRandomizeActive={randomizeActive}
              showAddForSingle
            /></div>
            </>
          )}
          {activeSection === "pose" && <CastPoseOptions count={expectedCount} value={sharedCastPose(subjects, promptCatalog)}
            onSelect={pose => setSubjects(current => selectSharedCastPose(current, pose))}
          onClear={() => setSubjects(current => editCastPose(current, current[0].id, {...current[0].dna.pose, action:""}, promptCatalog))} />}
{specialtyControls}
          <nav className="custom-prompt-navigation mb-3 flex flex-wrap gap-2" aria-label="Custom prompt categories">
            {SECTIONS.filter(section => section.key.startsWith('custom_')).map(section => <button type="button" key={section.key} onClick={() => goSection(section.key)} className="rounded-lg border hairline px-3 py-2 text-xs text-cyan-200">{section.title}</button>)}
          </nav>
          {desktopQuickMode && quickStageIndex === 0 && <section className="hidden md:flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-cyan-400/20 bg-cyan-500/[0.04] p-4">
            <div><h2 className="text-sm font-semibold">Choose your starting point</h2><p className="mt-1 text-xs text-zinc-400">Use a character preset, or choose the details below. You can edit every choice.</p></div>
            {characterPresets}
          </section>}
          <WorkspacePreviewLayout heading={<CreationSectionHeader section={SECTIONS[activeIdx]} sections={SECTIONS} stages={quickStages} onSection={openDesktopSection}/>} editTarget={editorHydrated ? `${activeSubjectId}:${activeSection}:${requestedDetail?.field || ""}` : undefined} hasPreview={!!(activeRender?.output_files?.[0] || referencePreview || character?.thumbnail || dispatching || activeRender?.status === "running")} preview={<GuidedCharacterPreview preview={activeRender?.output_files?.[0] || referencePreview || character?.thumbnail}
              renderStatus={activeRender?.status} render={activeRender} live={studioLive} submitting={dispatching} name={name} dna={activeDna} stages={quickStages} sections={SECTIONS} onSection={openDesktopSection}
              onReview={() => { setDesktopQuickMode(true); selectQuickStage(quickStages.length - 1); }} />}>
            {renderDnaControls()}
            {generationShortcuts}
            {!sheetViewport && relatedFootControls(activeSection)}
          </WorkspacePreviewLayout>
          {sectionNavigation("bottom")}
          </div>
        </div>

        {/* Right - preview + AI + render */}
        <aside data-mobile-tools-container="generation references prompts loras results" id="studio-render" className={`quick-hide ${isImageFirst || mobileStudioStep === "create" ? "block" : "hidden md:block"} scroll-mt-24 space-y-4 lg:sticky lg:top-20 lg:h-fit`}>
          <div data-mobile-tools="generation" className={isImageFirst ? "hidden" : mobileStudioMode === "advanced" ? "block" : "hidden md:block"}>
            <SmartSetupPanel workflows={selectableWorkflows} activeWorkflow={activeWorkflow} dna={activeDna}
              subjectCount={subjects.length} hasReference={!!referenceImage?.name} onApply={applySmartSetup} />
          </div>
{renderExtras}
          {batchRenders.length > 1 && (
            <div data-mobile-tools="results" className="pane p-4 space-y-3" data-testid="batch-render-progress">
              {(() => {
                const completed = batchRenders.filter((r) => r.status === "done").length;
                const failed = batchRenders.filter((r) => ["failed", "offline", "cancelled"].includes(r.status)).length;
                return (
                  <>
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <div className="section-label">Latest batch</div>
                        <div className="text-sm text-zinc-300">
                          {completed} of {batchRenders.length} completed{failed ? ` · ${failed} failed` : ""}
                        </div>
                      </div>
                      <div className="text-xs text-zinc-500">{Math.round(((completed + failed) / batchRenders.length) * 100)}% processed</div>
                    </div>
                    <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                      <div
                        className="h-full bg-emerald-400 transition-all duration-300"
                        style={{ width: `${((completed + failed) / batchRenders.length) * 100}%` }}
                      />
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-2">
                      {batchRenders.map((render, index) => {
                        const imageUrl = render.output_files?.[0];
                        const selected = render.id === selectedBatchRenderId;
                        return (
                          <button
                            type="button"
                            key={render.id}
                            onClick={() => {
                              setSelectedBatchRenderId(render.id);
                              setActiveRender(render);
                            }}
                            className={`relative aspect-[2/3] rounded-lg overflow-hidden border transition ${selected ? "border-emerald-400 ring-1 ring-emerald-400" : "border-white/10 hover:border-white/30"}`}
                            title={`Image ${index + 1} · ${render.status}`}
                          >
                            {imageUrl ? (
                              <img src={imageUrl} alt={`Batch result ${index + 1}`} className="w-full h-full object-cover" />
                            ) : (
                              <div className="w-full h-full flex flex-col items-center justify-center gap-2 bg-black/20 text-zinc-500 text-xs">
                                {["failed", "offline", "cancelled"].includes(render.status)
                                  ? <AlertTriangle className="h-5 w-5" />
                                  : <Loader2 className="h-5 w-5 animate-spin" />}
                                <span>{render.status}</span>
                              </div>
                            )}
                            <span className="absolute left-1.5 top-1.5 rounded bg-black/70 px-1.5 py-0.5 text-[10px] text-white">
                              {index + 1}
                            </span>
                            <span className="absolute bottom-1 left-1 rounded bg-black/75 px-1.5 py-0.5 text-[9px] text-white">{render.status}</span>
                          </button>
                        );
                      })}
                    </div>
                  </>
                );
              })()}
            </div>
          )}

          {activeRender && (!poseAssistEnabled || poseAssistStage === "done") && (
            <div data-mobile-tools="results" className={`${showMobileResult ? "hidden md:block" : "block"} pane p-4 space-y-3`} id="workspace-render-result" tabIndex={-1} data-testid="render-status-panel">
              <div className="flex items-center justify-between">
                <div className="section-label">Render</div>
                <span
                  data-testid="render-status"
                  className={`text-xs font-mono ${
                    activeRender.status === "done" ? "text-emerald-300" :
                    activeRender.status === "failed" ? "text-red-400" :
                    activeRender.status === "cancelled" ? "text-zinc-400" :
                    activeRender.status === "offline" ? "text-zinc-400" : "text-amber-300"
                  }`}
                >
                  {activeRender.status}
                </span>
              </div>
              {activeRender.error && (
                <div className="text-xs text-red-300 font-mono bg-red-500/10 border border-red-500/30 rounded-md p-2">
                  {activeRender.error}
                </div>
              )}
              {activeRender.status !== "done" && activeRender.status !== "failed" && activeRender.status !== "offline" && activeRender.status !== "cancelled" && (
                <div
                  data-testid="render-live-preview-container"
                  className="relative w-full aspect-square rounded-md border hairline bg-elevated overflow-hidden"
                >
                  <LivePreview
                    clientId={activeRender.id}
                    liveState={studioLive}
                    enabled
                    variant="card"
                    testId="render-live-preview"
                    onCancel={async () => {
                      try {
                        const updated = await endpoints.cancelRender(activeRender.id);
                        setActiveRender(updated);
                        toast.success("Render cancelled");
                      } catch (e) {
                        toast.error(e?.response?.data?.detail || "Cancel failed");
                      }
                    }}
                  />
                </div>
              )}
              {activeRender.output_files?.length > 0 && (
                <div className="space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    {activeRender.output_files.map((u, i) => (
                      <img key={i} src={mediaUrl(u)} alt="render" className="rounded-md border hairline w-full h-auto" />
                    ))}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button type="button"
                      onClick={() => downloadRenderImage(activeRender.output_files[0], `render-${activeRender.id}.png`)}
                      className="rounded-lg border hairline px-3 py-2 text-sm font-semibold text-zinc-200 hover:bg-white/5 flex items-center justify-center gap-2"
                      data-testid="btn-download-finished-render">
                      <Download className="h-4 w-4" /> Download
                    </button>
                    <button type="button"
                      onClick={() => nav(`/tools?render=${encodeURIComponent(activeRender.render_id || activeRender.id)}`)}
                      className="rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3 py-2 text-sm font-semibold text-cyan-100 hover:bg-cyan-500/20"
                      data-testid="btn-tools-finished-render">
                      Continue in Tools
                    </button>
                    <button type="button"
                      onClick={() => nav(`/gallery?render=${encodeURIComponent(activeRender.render_id || activeRender.id)}&returnTo=${encodeURIComponent(location.pathname + location.search + location.hash)}`)}
                      className="rounded-lg bg-emerald-500 px-3 py-2 text-sm font-semibold text-zinc-950 hover:bg-emerald-400"
                      data-testid="btn-view-finished-render">
                      View in Gallery
                    </button>
                    <button type="button"
                      onClick={async () => {
                        if (!confirmPermanentDelete("Permanently delete this render and its output files from your hard drive? This cannot be undone.")) return;
                        try {
                          const renderId = activeRender.render_id || activeRender.id;
                          await endpoints.deleteRender(renderId);
                          setBatchRenders((current) => current.filter((render) => (render.render_id || render.id) !== renderId));
                          setActiveRender(null);
                          setSelectedBatchRenderId(null);
                          toast.success("Render and output files permanently deleted");
                        } catch (e) {
                          toast.error(e?.response?.data?.detail || "Could not remove render");
                        }
                      }}
                      className="rounded-lg border border-red-500/30 px-3 py-2 text-sm font-semibold text-red-300 hover:bg-red-500/10 flex items-center justify-center gap-2">
                      <Trash2 className="h-4 w-4" /> Delete
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
