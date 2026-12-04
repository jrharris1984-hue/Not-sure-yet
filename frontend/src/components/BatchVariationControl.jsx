import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { photoshootPresetFromPlan, photoshootCatalog, resolvePhotoshootPreset, SMART_PHOTOSHOOT_PRESETS, SMART_VARIATION_STRENGTHS } from "@/lib/batchSmartPhotoshoot";
import SmartPhotoshootDesigner from "@/components/SmartPhotoshootDesigner";
import SmartPhotoshootProgress, { photoshootRunPending } from './SmartPhotoshootProgress';
import { POSE_FOCUS_OPTIONS } from '@/lib/poseFocusOptions';

const MODES = [
  ["explore", "New seeds only"],
  ["nearby", "Nearby seeds"],
  ["pose", "New seed + different pose"],
  ["camera", "New seed + different camera"],
  ["pose_camera", "New seed + pose + camera"],
  ["pose_expression", "New seed + pose + expression"],
  ["pose_framing", "New seed + pose + framing"],
  ["smart", "Smart photoshoot"],
];

const SMART_FIELDS = [
  ["pose", "Pose"],
  ["camera", "Camera"],
  ["framing", "Framing"],
  ["expression", "Expression"],
  ["wardrobe", "Wardrobe look"],
  ["feet", "Foot styling"],
  ["scene", "Scene"],
  ["lighting", "Lighting"],
];

export default function BatchVariationControl({
  value,
  onChange,
  smartOptions,
  onSmartOptionsChange,
  smartPreset = "editorial",
  onSmartPresetChange,
  smartPlan = [],
  onRegeneratePlan,
  onToggleKeepShot,
  onRegenerateShot,
  smartStrength = "balanced",
  onSmartStrengthChange,
  customPresets = [],
  onSavePreset,
  onDeletePreset,
  compact = false,
  onGenerate,
  generateBlockedReason = '',
  generating = false,
  shootRun = null,
  shootRenders = [],
  onSelectRender,
}) {
  const updateSmart = (key, checked) => onSmartOptionsChange({
    ...smartOptions,
    [key]: checked,
  });
  const [designerOpen, setDesignerOpen] = useState(false);
  const [directorOpen, setDirectorOpen] = useState(true);
  const directorId = useId();
  const controlRef = useRef(null);
  const toggleRef = useRef(null);
  const closeDirector = () => { setDirectorOpen(false); toggleRef.current?.focus(); };
  useEffect(() => {
    if (!compact || !directorOpen || value !== 'smart' || designerOpen) return;
    const dismiss = event => {
      if (document.querySelector('[data-smart-shoot-viewer]')) return;
      if (!controlRef.current?.contains(event.target)) setDirectorOpen(false);
    };
    document.addEventListener('pointerdown', dismiss);
    return () => document.removeEventListener('pointerdown', dismiss);
  }, [compact, directorOpen, value, designerOpen]);
  const [mobilePlanOpen, setMobilePlanOpen] = useState(true);
  const [designerSource, setDesignerSource] = useState(smartPreset);
  const [planDraft, setPlanDraft] = useState(null);
  const catalog = photoshootCatalog(customPresets);
  const activePreset = resolvePhotoshootPreset(smartPreset, customPresets);
  const styleFields = new Set(["wardrobe", "feet", "scene", "lighting"]);
  const availableSmartFields = SMART_FIELDS.filter(([key]) =>
    !styleFields.has(key) || Object.hasOwn(activePreset.style || {}, key)
  );
  const planSummary = useMemo(() => smartPlan.map(item => item.title).filter(Boolean).join(" · "), [smartPlan]);

  return (
    <div ref={controlRef} className={compact ? "relative" : "space-y-2"} data-testid="batch-variation-control">
      <select
        value={value}
        onChange={(event) => { if (event.target.value === 'smart') setDirectorOpen(true); onChange(event.target.value); }}
        aria-label="Batch variety"
        title="Choose how multi-image batches vary while keeping the character and scene coherent."
        className={compact
          ? "bg-elevated border border-hairline rounded-lg px-3 py-2 text-sm text-zinc-100"
          : "w-full bg-elevated border border-hairline rounded-lg px-2 py-2 text-xs text-zinc-100"}
      >
        {MODES.map(([mode, label]) => <option key={mode} value={mode}>{label}</option>)}
      </select>

      {["pose", "pose_camera", "pose_expression", "pose_framing", "smart"].includes(value) && (
        <details className="mt-2 rounded-xl border hairline bg-black/15 p-3" data-testid="batch-pose-focus">
          <summary className="cursor-pointer text-xs font-semibold text-zinc-200">
            Pose focus · {Array.isArray(smartOptions?.poseFocus) && smartOptions.poseFocus.length
              ? POSE_FOCUS_OPTIONS.filter(option => smartOptions.poseFocus.includes(option.key)).map(option => option.label).join(", ")
              : "All compatible poses"}
          </summary>
          <p className="mt-2 text-[11px] text-zinc-500">Choose one or more pose families. Leave all unchecked to use every compatible pose.</p>
          <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            {POSE_FOCUS_OPTIONS.map(option => (
              <label key={option.key} className="flex min-h-11 items-center gap-2 rounded-lg border hairline px-3 py-2 text-xs text-zinc-300">
                <input type="checkbox" checked={(smartOptions?.poseFocus || []).includes(option.key)}
                  aria-label={`Pose focus: ${option.label}`}
                  onChange={event => {
                    const current = Array.isArray(smartOptions?.poseFocus) ? smartOptions.poseFocus : [];
                    const next = event.target.checked
                      ? [...new Set([...current, option.key])]
                      : current.filter(key => key !== option.key);
                    onSmartOptionsChange?.({ ...smartOptions, poseFocus: next });
                  }} />
                {option.label}
              </label>
            ))}
          </div>
        </details>
      )}

      {value === 'smart' && <button ref={toggleRef} type="button" aria-expanded={directorOpen} aria-controls={directorId}
        onClick={() => setDirectorOpen(open => !open)} className="min-h-11 rounded-lg border border-cyan-500/30 px-3 py-2 text-xs text-cyan-200">
        {directorOpen ? 'Hide director' : `Open director · ${activePreset.label} · ${smartPlan.length} shots`}
      </button>}

      {value === "smart" && directorOpen && (
        <div className={compact
          ? "absolute right-0 top-full z-30 mt-2 max-h-[85dvh] w-[34rem] max-w-[90vw] overflow-y-auto rounded-xl border hairline bg-zinc-950 p-3 shadow-2xl"
          : "rounded-2xl border hairline bg-black/20 p-3 sm:p-4"}
          data-testid="smart-photoshoot-options"
          id={directorId}
          onKeyDown={event => { if (event.key === 'Escape' && !event.target.closest('[role="dialog"]')) { event.stopPropagation(); closeDirector(); } }}
        >
          <div className="sticky top-0 z-10 flex items-center justify-between gap-3 rounded-lg bg-zinc-950 py-2">
            <div className="text-[10px] font-mono uppercase tracking-widest text-cyan-300">Smart photoshoot director</div>
            <button type="button" onClick={closeDirector} aria-label="Close Smart Photoshoot director"
              className="min-h-11 rounded-lg border hairline px-3 py-2 text-xs font-semibold text-zinc-200">Close</button>
          </div>
          <p className="mt-1 text-[11px] leading-relaxed text-zinc-500">
            Pick a type of shoot, then Ultra Studio builds a deliberate shot list instead of randomizing every image independently.
          </p>

          <div className="mt-3 rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3" data-testid="smart-shoot-ready">
            <div role="status" aria-live="polite" className="text-xs font-semibold text-emerald-200">Selected: {activePreset.label} · {smartPlan.length} images · {smartStrength}</div>
            <p className="mt-1 text-xs text-zinc-300">Vary: {availableSmartFields.filter(([key]) => smartOptions[key] !== false).map(([, label]) => label).join(', ') || 'Seeds only'}.</p>
            <p className="mt-1 text-[11px] text-zinc-400">Your selections update the planned shots below. Generate submits one image per shot with a different seed.</p>
            {onGenerate && <button type="button" onClick={onGenerate}
              disabled={generating || !!generateBlockedReason || !smartPlan.length || photoshootRunPending(shootRun, shootRenders)}
              className="mt-3 min-h-11 w-full rounded-lg bg-emerald-400 px-3 py-2 text-sm font-bold text-black disabled:opacity-40">
              {generating ? 'Adding shots to queue…' : photoshootRunPending(shootRun, shootRenders) ? 'Photoshoot in progress…' : `Generate photoshoot · ${smartPlan.length} images`}
            </button>}
            {generateBlockedReason && <p className="mt-2 text-xs text-amber-200">{generateBlockedReason}</p>}
          </div>
          <SmartPhotoshootProgress run={shootRun} renders={shootRenders} onSelectRender={onSelectRender} />

          <label className="mt-3 block text-[10px] font-mono uppercase tracking-widest text-zinc-400">
            Shoot style
            <select
              value={smartPreset}
              onChange={(event) => onSmartPresetChange?.(event.target.value)}
              className="mt-1 min-h-11 w-full rounded-xl border hairline bg-elevated px-3 py-2 text-sm normal-case tracking-normal text-zinc-100 sm:min-h-0 sm:rounded-lg sm:px-2 sm:text-xs"
              aria-label="Smart photoshoot style"
            >
              {catalog.categories.map(category => (
                <optgroup key={category.key} label={category.label}>
                  {category.presets.map(preset => (
                    <option key={preset.key} value={preset.key}>{preset.label}</option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>

          <div className="mt-2 flex flex-col gap-2 rounded-xl border hairline bg-white/[0.02] px-3 py-3 text-[12px] text-zinc-400 sm:flex-row sm:items-start sm:rounded-lg sm:px-2.5 sm:py-2 sm:text-[11px]">
            <div className="min-w-0 flex-1">
              <span className="font-semibold text-zinc-200">{activePreset.label}</span>
              <span className="ml-1">{activePreset.description}</span>
              {activePreset.style?.summary && <p className="mt-1 text-cyan-100/80">Look direction: {activePreset.style.summary}</p>}
            </div>
            <div className="grid shrink-0 grid-cols-2 gap-2 sm:flex sm:gap-1">
              <button type="button" onClick={() => { setPlanDraft(null); setDesignerSource("__blank__"); setDesignerOpen(true); }}
                className="min-h-11 rounded-lg border hairline px-3 py-2 text-xs font-semibold text-zinc-300 hover:bg-white/5 sm:min-h-0 sm:rounded-md sm:px-2 sm:py-1 sm:text-[10px]">
                New
              </button>
              <button type="button" onClick={() => { setPlanDraft(null); setDesignerSource(smartPreset); setDesignerOpen(true); }}
                className="min-h-11 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-3 py-2 text-xs font-semibold text-cyan-200 sm:min-h-0 sm:rounded-md sm:px-2 sm:py-1 sm:text-[10px]">
                {activePreset.custom ? "Edit" : "Customize"}
              </button>
            </div>
          </div>

          <label className="mt-3 block text-[10px] font-mono uppercase tracking-widest text-zinc-400">
            Variation strength
            <select
              value={smartStrength}
              onChange={(event) => onSmartStrengthChange?.(event.target.value)}
              className="mt-1 min-h-11 w-full rounded-xl border hairline bg-elevated px-3 py-2 text-sm normal-case tracking-normal text-zinc-100 sm:min-h-0 sm:rounded-lg sm:px-2 sm:text-xs"
              aria-label="Smart photoshoot variation strength"
            >
              {SMART_VARIATION_STRENGTHS.map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </label>

          <div className="mt-3 grid grid-cols-2 gap-2">
            {availableSmartFields.map(([key, label]) => (
              <label key={key} className="flex min-h-11 items-center gap-2 rounded-xl border hairline bg-white/[0.02] px-3 py-2 text-xs text-zinc-300 sm:min-h-0 sm:rounded-lg sm:px-2 sm:text-[11px]">
                <input
                  type="checkbox"
                  checked={smartOptions[key] !== false}
                  onChange={(event) => updateSmart(key, event.target.checked)}
                />
                {label}
              </label>
            ))}
          </div>

          {activePreset.style && <p className="mt-2 text-[11px] text-zinc-500">Look changes apply to these generated shots only. Your saved character and original wardrobe stay unchanged.</p>}

          <div className="mt-3 flex items-center justify-between gap-2">
            <button type="button"
              onClick={() => setMobilePlanOpen(open => !open)}
              className="min-h-11 flex-1 rounded-lg border hairline px-3 py-2 text-left text-xs font-semibold text-zinc-300 sm:pointer-events-none sm:min-h-0 sm:border-0 sm:px-0 sm:py-0 sm:text-[10px] sm:font-mono sm:uppercase sm:tracking-widest sm:text-zinc-400"
              aria-expanded={mobilePlanOpen}>
              <span className="sm:hidden">{mobilePlanOpen ? "Hide" : "Show"} planned shots ({smartPlan.length})</span>
              <span className="hidden sm:inline">Planned shots</span>
            </button>
            <button type="button" onClick={onRegeneratePlan}
              className="min-h-11 rounded-lg border hairline px-3 py-2 text-xs font-semibold text-cyan-200 hover:bg-white/5 sm:min-h-0 sm:rounded-md sm:px-2 sm:py-1 sm:text-[10px]">
              New plan
            </button>
          </div>

          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" disabled={!smartPlan.length || !onSavePreset}
              onClick={() => { setPlanDraft(photoshootPresetFromPlan(smartPlan, activePreset.label)); setDesignerSource('__blank__'); setDesignerOpen(true); }}
              className="min-h-11 rounded-lg border border-cyan-500/30 px-3 py-2 text-xs text-cyan-200 disabled:opacity-40">
              Save plan to Library
            </button>
            <Link to="/shoots#smart-photoshoot-library" className="min-h-11 rounded-lg border hairline px-3 py-2 text-xs text-zinc-300">Open shoot Library</Link>
          </div>

          {!mobilePlanOpen && !!planSummary && (
            <div className="mt-2 truncate text-[11px] text-zinc-500 sm:hidden">{planSummary}</div>
          )}

          {onToggleKeepShot && <p className="mt-2 text-[11px] leading-relaxed text-zinc-500">
            Keep favorite shots when creating a new plan, or redo one shot. Changing shoot settings clears kept shots.
          </p>}

          <div className={`mt-2 max-h-72 space-y-2 overflow-y-auto overscroll-contain pr-1 sm:max-h-56 sm:space-y-1 ${mobilePlanOpen ? "" : "hidden sm:block"}`} data-testid="smart-photoshoot-plan">
            {smartPlan.map((item, index) => (
              <div key={`${index}-${item.title}`} className="grid grid-cols-[2rem_1fr] gap-2 rounded-xl border hairline bg-black/20 px-3 py-2.5 text-[11px] sm:grid-cols-[1.5rem_1fr] sm:rounded-md sm:px-2 sm:py-1.5 sm:text-[10px]">
                <span className="font-mono text-cyan-300">{String(index + 1).padStart(2, "0")}</span>
                <div className="min-w-0">
                  <div className="font-semibold text-zinc-200">{item.title}</div>
                  <div className="whitespace-normal break-words text-zinc-500 sm:truncate">
                    {[item.framing, item.pose?.label, item.camera?.label, item.expression].filter(Boolean).join(" · ")}
                  </div>
                  {onToggleKeepShot && onRegenerateShot && (
                    <div className="mt-2 flex gap-2">
                      <button type="button" aria-label={`${item.kept ? "Release" : "Keep"} shot ${index + 1}`}
                        aria-pressed={!!item.kept} onClick={() => onToggleKeepShot(index)}
                        className={`min-h-11 rounded-lg border px-3 py-2 text-xs sm:min-h-0 sm:py-1 ${item.kept ? "border-cyan-500/40 bg-cyan-500/10 text-cyan-200" : "hairline text-zinc-300 hover:bg-white/5"}`}>
                        {item.kept ? "Kept" : "Keep"}
                      </button>
                      <button type="button" aria-label={`Redo shot ${index + 1}`} disabled={!!item.kept}
                        onClick={() => onRegenerateShot(index)}
                        className="min-h-11 rounded-lg border hairline px-3 py-2 text-xs text-zinc-300 hover:bg-white/5 disabled:opacity-40 sm:min-h-0 sm:py-1">
                        Redo
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
            {!smartPlan.length && <div className="text-[11px] text-zinc-500">Choose at least one variation control to build a shot plan.</div>}
          </div>
        </div>
      )}

      <SmartPhotoshootDesigner
        open={designerOpen}
        onClose={() => setDesignerOpen(false)}
        sourcePreset={designerSource}
        initialPreset={planDraft}
        customPresets={customPresets}
        onSave={async (preset) => {
          await onSavePreset?.(preset);
          onSmartPresetChange?.(preset.key);
        }}
        onDelete={async (key) => {
          await onDeletePreset?.(key);
          onSmartPresetChange?.(Object.hasOwn(SMART_PHOTOSHOOT_PRESETS, key) ? key : "editorial");
          setDesignerOpen(false);
        }}
      />
    </div>
  );
}
