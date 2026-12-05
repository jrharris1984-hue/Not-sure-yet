import GroupedChips from "@/components/GroupedChips";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Camera, ChevronLeft, Loader2, Play, Shuffle } from "lucide-react";
import { endpoints } from "@/lib/api";
import { SECTIONS } from "@/lib/dna";
import { samplePoses, cycleOutfits } from "@/lib/posePacks";
import { referenceShootWorkflows, shootContinuityDefaults, shootReferenceInstruction } from "@/lib/shootContinuity";
import { compileModelPrompts } from "@/lib/modelPromptCompilers";
import { resolveBuilderControls } from "@/lib/builderControlResolution";
import { shootFrameDna } from "@/lib/shootFrames";
import { likenessOverrides, likenessTriggerText } from "@/components/LikenessLoraPanel";
import { sharedPoseGroups, usePromptCatalog } from "@/lib/promptCatalog";

const POSE_SECTION = SECTIONS.find(section => section.key === "pose");
const POSE_FIELD = POSE_SECTION?.fields.find(field => field.key === "action");
const WARDROBE_FIELD = SECTIONS.find(section => section.key === "wardrobe")?.fields.find(field => field.key === "outfit_preset");
const CAMERA_FIELD = SECTIONS.find(section => section.key === "camera")?.fields.find(field => field.key === "angle");
const ALL_POSES = POSE_FIELD?.groups.flatMap(group => group.options) || [];
const OUTFIT_GROUPS = WARDROBE_FIELD?.groups || [];
const CAMERA_ANGLES = CAMERA_FIELD?.options || [];
const EMPTY_SUBJECTS = [];

function loadShootDraft(characterId) {
  if (!characterId) return null;
  try {
    const raw = window.sessionStorage.getItem(`ultrastudio3:shoot-draft:v1:${characterId}`);
    const parsed = raw ? JSON.parse(raw) : null;
    return parsed?.version === 1 ? parsed : null;
  } catch {
    return null;
  }
}

export default function ShootSetup() {
  const { characterId } = useParams();
  const navigate = useNavigate();
  const promptCatalog = usePromptCatalog();
  const shootNavigation = useRef(null);
  const continuityLoaded = useRef(false);
  const previousCharacterId = useRef(characterId);
  const initialDraft = useMemo(() => loadShootDraft(characterId), [characterId]);
  const draftKey = `ultrastudio3:shoot-draft:v1:${characterId}`;

  const { data: character, isLoading: characterLoading } = useQuery({
    queryKey: ["character", characterId],
    queryFn: () => endpoints.getCharacter(characterId),
    enabled: !!characterId,
  });
  const { data: characterChoicesData = [] } = useQuery({
    queryKey: ["characters", "shoot-switcher"],
    queryFn: () => endpoints.listCharacters({ limit: 200 }),
  });
  const characterChoices = Array.isArray(characterChoicesData) ? characterChoicesData : [];
  const { data: workflows = [] } = useQuery({ queryKey: ["workflows"], queryFn: endpoints.listWorkflows });
  const { data: settings } = useQuery({ queryKey: ["settings"], queryFn: endpoints.settings });
  const { data: shootContext, isLoading: contextLoading, isError: contextError, refetch: refetchContext } = useQuery({
    queryKey: ["shoot-context", characterId],
    queryFn: () => endpoints.characterShootContext(characterId),
    enabled: !!characterId,
  });

  const [step, setStep] = useState(() => initialDraft?.step || "setup");
  const [identityMode, setIdentityMode] = useState(() => initialDraft?.identityMode || "text");
  const [workflowId, setWorkflowId] = useState(() => initialDraft?.workflowId || "");
  const [loraOverrides, setLoraOverrides] = useState(() => initialDraft?.loraOverrides || {});
  const [seedMode, setSeedMode] = useState(() => initialDraft?.seedMode || "same");
  const [baseSeed, setBaseSeed] = useState(() => initialDraft?.baseSeed || "");
  const [lockScenario, setLockScenario] = useState(() => initialDraft?.lockScenario ?? true);
  const [photoCount, setPhotoCount] = useState(() => Math.min(50, Math.max(10, Number(initialDraft?.photoCount) || 10)));
  const [outfitPreset, setOutfitPreset] = useState(() => initialDraft?.outfitPreset || "");
  const [outfit, setOutfit] = useState(() => initialDraft?.outfit || "");
  const [name, setName] = useState(() => initialDraft?.name || "");
  const [poseMode, setPoseMode] = useState(() => initialDraft?.poseMode || "random");
  const [selectedPoses, setSelectedPoses] = useState(() => initialDraft?.selectedPoses || []);
  const [cameraMode, setCameraMode] = useState(() => initialDraft?.cameraMode || "random");
  const [selectedCameraAngles, setSelectedCameraAngles] = useState(() => initialDraft?.selectedCameraAngles || []);
  const [showAllPrompts, setShowAllPrompts] = useState(false);
  const selectedSubjects = character?.subjects || EMPTY_SUBJECTS;
  const castCount = selectedSubjects.length || 1;
  const poseGroups = castCount > 1
    ? sharedPoseGroups(castCount, promptCatalog).map(group => ({ name: group.label, options: group.poses.map(pose => pose.prompt || pose.value) }))
    : (POSE_FIELD?.groups || []);
  const posePool = castCount > 1 ? poseGroups.flatMap(group => group.options) : ALL_POSES;
  const availableWorkflows = identityMode === "reference"
    ? referenceShootWorkflows(workflows)
    : workflows.filter(item => ["image", "pony"].includes(item.kind));
  const workflow = workflows.find(item => item.id === workflowId);
  const count = photoCount;

  useEffect(() => {
    if (continuityLoaded.current || contextLoading || !character || !workflows.length || !shootContext) return;
    const defaults = shootContinuityDefaults(shootContext, workflows, settings?.default_workflow_id);
    setIdentityMode(defaults.mode);
    setWorkflowId(defaults.workflowId);
    setBaseSeed(String(defaults.seed ?? ""));
    setLoraOverrides(defaults.loras || {});
    continuityLoaded.current = true;
  }, [shootContext, contextLoading, character, workflows, settings]);


  useEffect(() => {
    if (previousCharacterId.current === characterId) return;
    previousCharacterId.current = characterId;
    continuityLoaded.current = false;
    const draft = loadShootDraft(characterId);
    setStep(draft?.step || "setup");
    setIdentityMode(draft?.identityMode || "text");
    setWorkflowId(draft?.workflowId || "");
    setLoraOverrides(draft?.loraOverrides || {});
    setSeedMode(draft?.seedMode || "same");
    setBaseSeed(draft?.baseSeed || "");
    setLockScenario(draft?.lockScenario ?? true);
    setPhotoCount(Math.min(50, Math.max(10, Number(draft?.photoCount) || 10)));
    setOutfitPreset(draft?.outfitPreset || "");
    setOutfit(draft?.outfit || "");
    setName(draft?.name || "");
    setPoseMode(draft?.poseMode || "random");
    setSelectedPoses(draft?.selectedPoses || []);
    setCameraMode(draft?.cameraMode || "random");
    setSelectedCameraAngles(draft?.selectedCameraAngles || []);
  }, [characterId]);

  useEffect(() => {
    try {
      window.sessionStorage.setItem(draftKey, JSON.stringify({
        version: 1, step, identityMode, workflowId, loraOverrides, seedMode, baseSeed,
        lockScenario, photoCount, outfitPreset, outfit, name, poseMode, selectedPoses, cameraMode, selectedCameraAngles,
      }));
    } catch { /* Keep the in-memory shoot usable when browser storage is unavailable. */ }
  }, [draftKey, step, identityMode, workflowId, loraOverrides, seedMode, baseSeed, lockScenario, photoCount, outfitPreset, outfit, name, poseMode, selectedPoses, cameraMode, selectedCameraAngles]);

  const poseAssignments = useMemo(() => samplePoses({
    mode: poseMode,
    manualPoses: selectedPoses,
    count,
    allPoses: posePool,
    shared: castCount > 1,
  }), [poseMode, selectedPoses, count, posePool, castCount]);
  const cameraAssignments = useMemo(() => samplePoses({
    mode: cameraMode === "manual" ? "manual" : "random",
    manualPoses: selectedCameraAngles,
    count,
    allPoses: CAMERA_ANGLES,
  }), [cameraMode, selectedCameraAngles, count]);
  const savedOutfit = selectedSubjects[0]?.dna?.wardrobe?.outfit_set || selectedSubjects[0]?.dna?.wardrobe?.outfit_preset || character?.dna?.wardrobe?.outfit_set || character?.dna?.wardrobe?.outfit_preset || "";
  const outfitDescription = [outfitPreset || (outfit.trim() ? savedOutfit : ""), outfit.trim()].filter(Boolean).join(", ");
  const outfitAssignments = useMemo(() => cycleOutfits(outfitDescription ? [{ outfit_preset: outfitDescription }] : [], count), [outfitDescription, count]);
  const savedLikenessOverrides = useMemo(() => likenessOverrides(selectedSubjects), [selectedSubjects]);
  const likenessPrompt = useMemo(() => likenessTriggerText(selectedSubjects), [selectedSubjects]);

  const previewFrames = useMemo(() => poseAssignments.map((poseAction, index) => {
    const cameraAngle = cameraAssignments[index] || "";
    const outfitOverrides = outfitAssignments[index] || {};
    const faceOverrides = {};
    const baseDna = selectedSubjects[0]?.dna || character?.dna || {};
    const frameDna = shootFrameDna(baseDna, {
      poseAction,
      outfitPreset: outfitOverrides.outfit_preset,
      faceOverrides,
      wardrobeOverrides: outfitOverrides,
      poseOverrides: {},
      cameraOverrides: cameraAngle ? { angle: cameraAngle } : {},
      lightingOverrides: {},
      sceneOverrides: {},
      lockScenario,
    });
    const subjects = selectedSubjects.map((subject, subjectIndex) => ({
      ...subject,
      dna: subjectIndex === 0 ? frameDna : shootFrameDna(subject?.dna || {}, {
        poseAction,
        outfitPreset: outfitOverrides.outfit_preset,
        faceOverrides,
        wardrobeOverrides: outfitOverrides,
        poseOverrides: {},
        cameraOverrides: cameraAngle ? { angle: cameraAngle } : {},
        lightingOverrides: {},
        sceneOverrides: {},
        lockScenario,
      }),
    }));
    const compiled = workflow ? compileModelPrompts({
      promptStyle: workflow.prompt_style,
      workflowKind: workflow.kind,
      workflowName: workflow.name,
      promptFormat: ["compact", "ollama"].includes(settings?.builder_prompt_format) ? "compact" : "detailed",
      dna: frameDna,
      subjects,
      isMulti: subjects.length > 1,
      promptCatalog,
      raunch: character?.raunch || 0,
      fieldLocks: character?.field_locks || {},
      sectionLocks: character?.locks || {},
    }) : null;
    const controlNotes = resolveBuilderControls(frameDna).notes.map(note => note.text);
    const promptPositive = compiled ? [
      poseAction && subjects.length === 1 && `Frame pose: ${poseAction}`,
      outfitOverrides.outfit_preset && `Frame outfit for every subject: ${outfitOverrides.outfit_preset}`,
      compiled.positive,
      identityMode === "text" && likenessPrompt,
    ].filter(Boolean).join(". ") : "";
    return {
      pose_action: poseAction,
      camera_overrides: cameraAngle ? { angle: cameraAngle } : {},
      outfit_overrides: outfitOverrides,
      face_overrides: faceOverrides,
      control_notes: controlNotes,
      prompt_positive: promptPositive,
      prompt_negative: compiled?.negative || "",
      edit_instruction: identityMode === "reference" ? shootReferenceInstruction(promptPositive) : "",
    };
  }), [poseAssignments, cameraAssignments, outfitAssignments, selectedSubjects, character, workflow, settings?.builder_prompt_format, promptCatalog, lockScenario, identityMode, likenessPrompt]);

  const createShoot = useMutation({
    mutationFn: () => endpoints.createShoot({
      name: name.trim() || `${character?.name || "Shoot"} · ${count} photos`,
      character_id: characterId,
      workflow_id: workflowId,
      count,
      frames: previewFrames,
      lora_overrides: identityMode === "reference" ? {} : { ...loraOverrides, ...savedLikenessOverrides },
      source_render_id: identityMode === "reference" ? shootContext?.render_id : null,
      set_overrides: {},
      dispatch_settings: identityMode === "text" && workflowId === shootContext?.recipe?.workflow_id ? shootContext.recipe : {},
      pose_mode: poseMode,
      pose_pack: "",
      seed_mode: seedMode,
      base_seed: baseSeed === "" ? null : Number(baseSeed),
      lock_scenario: lockScenario,
    }),
    onSuccess: shoot => {
      try { window.sessionStorage.removeItem(draftKey); } catch { /* The shoot is already safely queued. */ }
      toast.success(`Shoot queued · ${shoot.count} photos`);
      navigate(`/shoot/${shoot.id}`);
    },
    onError: error => toast.error(error?.response?.data?.detail || "Shoot creation failed"),
  });

  const switchCharacter = nextCharacterId => {
    if (nextCharacterId && nextCharacterId !== characterId) navigate(`/shoot/new/${nextCharacterId}`);
  };
  const sections = [
    { key: "setup", label: "Setup" },
    { key: "poses", label: "Pose prompts" },
    { key: "review", label: "Review" },
  ];
  const activeStepIndex = sections.findIndex(section => section.key === step);
  const goStep = nextStep => {
    setStep(nextStep);
    shootNavigation.current?.scrollIntoView?.({ block: "start", behavior: "smooth" });
  };
  const goNext = () => goStep(sections[Math.min(activeStepIndex + 1, sections.length - 1)].key);
  const goPrevious = () => goStep(sections[Math.max(activeStepIndex - 1, 0)].key);
  const canStart = !createShoot.isPending && !!workflowId && !contextLoading && !contextError && continuityLoaded.current && (poseMode !== "manual" || selectedPoses.length > 0) && (cameraMode !== "manual" || selectedCameraAngles.length > 0);

  if (characterLoading) return <div className="p-8 text-zinc-400">Loading character…</div>;
  if (!character) return <div className="p-8 text-zinc-400">Character not found. <Link to="/" className="underline">Back</Link></div>;

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-5 sm:py-8 space-y-5" data-testid="shoot-setup-page">
      <header className="flex items-start gap-3">
        <Link to={`/character/${characterId}`} aria-label="Back to character" data-testid="btn-shoot-back" className="mt-1 rounded-lg border hairline p-2 text-zinc-300 hover:text-white"><ChevronLeft className="h-5 w-5" /></Link>
        <div className="min-w-0 flex-1">
          <div className="section-label flex items-center gap-2"><Camera className="h-3 w-3" /> New shoot</div>
          <h1 className="mt-1 truncate font-display text-2xl font-extrabold sm:text-3xl">{character.name || "Untitled"}</h1>
          <p className="mt-1 text-sm text-zinc-400">Choose a batch size, outfit, and pose prompts. The character’s saved look stays in place unless you add an outfit.</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Link to={`/character/${characterId}/s/identity`} className="chip">Edit character</Link>
            {characterChoices.length > 1 && <select aria-label="Switch character" value={characterId} onChange={event => switchCharacter(event.target.value)} className="min-h-10 max-w-full rounded-lg border hairline bg-elevated px-2 text-sm text-white">{characterChoices.map(item => <option key={item.id} value={item.id}>{item.name || "Untitled"}</option>)}</select>}
          </div>
        </div>
      </header>

      {contextError && <div role="alert" className="pane flex flex-wrap items-center justify-between gap-2 p-3 text-sm text-amber-200">Could not load the character’s shoot defaults.<button type="button" className="chip" onClick={() => refetchContext()}>Try again</button></div>}

      <section ref={shootNavigation} className="pane scroll-mt-20 space-y-3 p-3 sm:p-4" aria-label="Shoot steps">
        <div className="flex items-center justify-between gap-2"><span className="text-sm font-semibold">Step {activeStepIndex + 1} of 3 · {sections[activeStepIndex]?.label}</span><span className="text-xs text-zinc-400">{count} photos</span></div>
        <div className="grid grid-cols-3 gap-2" role="tablist" aria-label="Shoot setup steps">
          {sections.map((section, index) => <button key={section.key} type="button" role="tab" aria-selected={step === section.key} onClick={() => goStep(section.key)} className={`min-h-10 rounded-lg border px-2 text-sm ${step === section.key ? "border-cyan-400 bg-cyan-400/10 text-cyan-100" : "border-zinc-700 text-zinc-400"}`}>{index + 1}. {section.label}</button>)}
        </div>
      </section>

      {step === "setup" && <section className="pane space-y-5 p-4 sm:p-6" aria-label="Shoot setup" data-testid="shoot-basics-panel">
        <div><h2 className="font-display text-xl font-bold">Set up your batch</h2><p className="mt-1 text-sm text-zinc-400">One setup applies across the whole shoot. You can review pose assignments before it starts.</p></div>
        <label className="block space-y-2" htmlFor="shoot-photo-count">
          <span className="flex items-center justify-between text-sm font-semibold"><span>Number of photos</span><output className="text-cyan-200" htmlFor="shoot-photo-count">{count}</output></span>
          <input id="shoot-photo-count" data-testid="shoot-photo-count" type="range" min="10" max="50" step="1" value={photoCount} onChange={event => setPhotoCount(Number(event.target.value))} className="w-full accent-cyan-300" />
          <span className="flex justify-between text-xs text-zinc-500"><span>10</span><span>50</span></span>
        </label>
        <div className="space-y-2" data-testid="shoot-outfit-section">
          <label className="block space-y-2" htmlFor="shoot-outfit-preset"><span className="text-sm font-semibold">Choose an outfit</span>
            <select id="shoot-outfit-preset" data-testid="shoot-outfit-preset" value={outfitPreset} onChange={event => setOutfitPreset(event.target.value)} className="min-h-12 w-full rounded-lg border hairline bg-elevated px-3 text-base text-zinc-100">
              <option value="">Use the character’s saved outfit</option>
              {OUTFIT_GROUPS.map(group => <optgroup key={group.name} label={group.name}>{group.options.map(option => <option key={option} value={option}>{option}</option>)}</optgroup>)}
            </select>
          </label>
          <label className="block space-y-2" htmlFor="shoot-outfit"><span className="text-sm font-semibold">Customize the outfit <span className="font-normal text-zinc-500">(optional)</span></span>
            <textarea id="shoot-outfit" data-testid="shoot-outfit" value={outfit} onChange={event => setOutfit(event.target.value)} rows="2" maxLength="1200" placeholder="Add color, fabric, fit, or accessories. Or describe a custom outfit." className="w-full resize-y rounded-lg border hairline bg-elevated p-3 text-base text-zinc-100 placeholder:text-zinc-500" />
            <span className="block text-xs text-zinc-500">The chosen outfit and custom details apply to all {count} photos.</span>
          </label>
        </div>
        <label className="block space-y-2" htmlFor="shoot-name"><span className="text-sm font-semibold">Shoot name <span className="font-normal text-zinc-500">(optional)</span></span>
          <input id="shoot-name" value={name} onChange={event => setName(event.target.value)} maxLength="120" placeholder={`${character.name || "Character"} · ${count} photos`} className="min-h-11 w-full rounded-lg border hairline bg-elevated px-3 text-base text-zinc-100 placeholder:text-zinc-500" />
        </label>
        <label className="block space-y-2" htmlFor="shoot-workflow"><span className="text-sm font-semibold">Image workflow</span>
          <select id="shoot-workflow" data-testid="select-shoot-workflow" value={workflowId} onChange={event => { setWorkflowId(event.target.value); setLoraOverrides({}); }} className="min-h-11 w-full rounded-lg border hairline bg-elevated px-3 text-base text-zinc-100">
            {availableWorkflows.length === 0 && <option value="">No image workflows available</option>}
            {availableWorkflows.map(item => <option key={item.id} value={item.id}>{item.kind.toUpperCase()} · {item.name}</option>)}
          </select>
        </label>
        {identityMode === "reference" && <p className="rounded-lg border hairline bg-elevated p-3 text-xs text-zinc-400">Using the character’s saved image reference for added identity consistency.</p>}
      </section>}

      {step === "poses" && <section className="pane space-y-4 p-4 sm:p-6" aria-label="Pose prompt selection" data-testid="shoot-pose-panel">
        <div><h2 className="font-display text-xl font-bold">Choose poses and camera angles</h2><p className="mt-1 text-sm text-zinc-400">Every pose comes from the existing Pose Prompt section. Camera angles are assigned to each photo too.</p></div>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" data-testid="shoot-random-poses" aria-pressed={poseMode === "random"} onClick={() => setPoseMode("random")} className={`min-h-12 rounded-lg border p-2 text-sm font-semibold ${poseMode === "random" ? "border-cyan-400 bg-cyan-400/10 text-cyan-100" : "border-zinc-700 text-zinc-300"}`}>Random from all prompts</button>
          <button type="button" data-testid="shoot-pick-poses" aria-pressed={poseMode === "manual"} onClick={() => setPoseMode("manual")} className={`min-h-12 rounded-lg border p-2 text-sm font-semibold ${poseMode === "manual" ? "border-cyan-400 bg-cyan-400/10 text-cyan-100" : "border-zinc-700 text-zinc-300"}`}>Choose prompts</button>
        </div>
        {poseMode === "random" ? <div className="rounded-lg border hairline bg-elevated p-3 text-sm text-zinc-300"><Shuffle className="mr-2 inline h-4 w-4 text-cyan-200" />The shoot rotates through {posePool.length} available pose prompts.</div> : <>
          <p className="text-xs text-zinc-400">Select one or more prompts. They repeat in order if the batch has more photos than selected poses.</p>
          <GroupedChips groups={poseGroups} value={selectedPoses} onChange={setSelectedPoses} multi testIdPrefix="shoot-manual-pose" />
          {selectedPoses.length > 0 && <button type="button" onClick={() => setSelectedPoses([])} className="text-sm text-cyan-200 underline">Clear selected prompts</button>}
          {selectedPoses.length === 0 && <p className="text-sm text-amber-200">Select at least one pose prompt, or choose random prompts.</p>}
        </>}
        <details className="rounded-lg border hairline p-3" open={showAllPrompts} onToggle={event => setShowAllPrompts(event.currentTarget.open)}>
          <summary className="cursor-pointer text-sm font-semibold">{showAllPrompts ? "Hide" : "Show all"} pose prompt options</summary>
          <div className="mt-3 space-y-3">{poseGroups.map(group => <div key={group.name}><h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-zinc-400">{group.name}</h3><div className="flex flex-wrap gap-1">{group.options.map((pose, index) => <span key={`${pose}-${index}`} className="rounded-full border hairline px-2 py-1 text-xs text-zinc-300">{pose}</span>)}</div></div>)}</div>
        </details>
        <div className="space-y-3 border-t border-zinc-800 pt-4" data-testid="shoot-camera-controls">
          <div><h3 className="font-semibold">Camera angles</h3><p className="mt-1 text-sm text-zinc-400">Choose a specific angle set, or vary camera height and tilt automatically across the batch.</p></div>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" data-testid="shoot-random-camera-angles" aria-pressed={cameraMode === "random"} onClick={() => setCameraMode("random")} className={`min-h-11 rounded-lg border p-2 text-sm font-semibold ${cameraMode === "random" ? "border-cyan-400 bg-cyan-400/10 text-cyan-100" : "border-zinc-700 text-zinc-300"}`}>Vary automatically</button>
            <button type="button" data-testid="shoot-pick-camera-angles" aria-pressed={cameraMode === "manual"} onClick={() => setCameraMode("manual")} className={`min-h-11 rounded-lg border p-2 text-sm font-semibold ${cameraMode === "manual" ? "border-cyan-400 bg-cyan-400/10 text-cyan-100" : "border-zinc-700 text-zinc-300"}`}>Choose angles</button>
          </div>
          {cameraMode === "random" ? <p className="rounded-lg border hairline bg-elevated p-3 text-sm text-zinc-300"><Shuffle className="mr-2 inline h-4 w-4 text-cyan-200" />The shoot varies across {CAMERA_ANGLES.length} available camera angles.</p> : <>
            <p className="text-xs text-zinc-400">Select the angles to rotate through your photos.</p>
            <GroupedChips groups={[{ name: "Camera angles", options: CAMERA_ANGLES }]} value={selectedCameraAngles} onChange={setSelectedCameraAngles} multi compactCategories testIdPrefix="shoot-camera-angle" />
            {selectedCameraAngles.length === 0 && <p className="text-sm text-amber-200">Select at least one camera angle, or switch to automatic variation.</p>}
          </>}
        </div>
      </section>}

      {step === "review" && <section className="pane space-y-4 p-4 sm:p-6" aria-label="Review and start shoot" data-testid="shoot-review-panel">
        <div><h2 className="font-display text-xl font-bold">Review your shoot</h2><p className="mt-1 text-sm text-zinc-400">Check the batch summary, then add it to the render queue.</p></div>
        <dl className="grid grid-cols-2 gap-2 text-sm">
          <div className="rounded-lg bg-elevated p-3"><dt className="text-xs text-zinc-500">Photos</dt><dd className="mt-1 font-semibold">{count}</dd></div>
          <div className="rounded-lg bg-elevated p-3"><dt className="text-xs text-zinc-500">Pose source</dt><dd className="mt-1 font-semibold">{poseMode === "random" ? `All ${posePool.length} prompts` : `${selectedPoses.length} selected`}</dd></div>
          <div className="col-span-2 rounded-lg bg-elevated p-3"><dt className="text-xs text-zinc-500">Outfit</dt><dd className="mt-1">{[outfitPreset || savedOutfit || "Character’s saved outfit", outfit.trim()].filter(Boolean).join(" · ")}</dd></div>
          <div className="col-span-2 rounded-lg bg-elevated p-3"><dt className="text-xs text-zinc-500">Camera angles</dt><dd className="mt-1 font-semibold">{cameraMode === "random" ? "Automatic variation" : `${selectedCameraAngles.length} selected`}</dd></div>
          <div className="col-span-2 rounded-lg bg-elevated p-3"><dt className="text-xs text-zinc-500">Workflow</dt><dd className="mt-1">{workflow?.name || "Select an image workflow in Setup"}</dd></div>
        </dl>
        <details className="rounded-lg border hairline p-3"><summary className="cursor-pointer text-sm font-semibold">Preview all {count} pose and camera assignments</summary><ol className="mt-3 max-h-80 space-y-1 overflow-y-auto">{previewFrames.map((frame, index) => <li key={index} className="rounded-md bg-elevated p-2 text-sm"><span className="mr-2 text-xs text-zinc-500">{index + 1}.</span>{frame.pose_action || "Pose prompt unavailable"}<span className="mt-1 block text-xs text-zinc-400">Camera: {frame.camera_overrides?.angle || "character default"}</span></li>)}</ol></details>
        <button type="button" onClick={() => createShoot.mutate()} disabled={!canStart} data-testid="btn-start-shoot" className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-emerald-400 px-4 py-3 text-base font-semibold text-black hover:bg-emerald-300 disabled:opacity-40">
          {createShoot.isPending ? <Loader2 className="h-5 w-5 animate-spin" /> : <Play className="h-5 w-5" />} Start shoot · {count} photos
        </button>
      </section>}

      <nav className="sticky bottom-0 z-20 -mx-4 flex gap-3 border-t border-zinc-800 bg-zinc-950/95 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:p-0" aria-label="Shoot navigation">
        <button type="button" onClick={goPrevious} disabled={activeStepIndex === 0} className="min-h-12 flex-1 rounded-lg border hairline px-4 text-sm font-semibold disabled:opacity-40">Back</button>
        {step !== "review" && <button type="button" onClick={goNext} disabled={step === "poses" && ((poseMode === "manual" && selectedPoses.length === 0) || (cameraMode === "manual" && selectedCameraAngles.length === 0))} className="min-h-12 flex-1 rounded-lg bg-cyan-200 px-4 text-sm font-semibold text-zinc-950 disabled:opacity-40">Next</button>}
      </nav>
    </div>
  );
}
