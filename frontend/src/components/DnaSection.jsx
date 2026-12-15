import { INTIMATE_GROUPS, intimateGroupFor } from '@/lib/intimateAppearance';
import PhysiqueStudio from './PhysiqueStudio';
import { PHYSIQUE_DETAIL_KEYS } from '@/lib/physiqueDetails';
import VisualChoice from './VisualChoice';
import WardrobeOverview from "./WardrobeOverview";
import AnatomySelectionReview from "./AnatomySelectionReview";
import { LEGACY_ANATOMY_FIELDS, selectAnatomyPreset, anatomyPresetDetails } from "@/lib/anatomyDetailControls";
import OptionBrowser from "./OptionBrowser";
import {useEffect,useState} from 'react';
import {wardrobeGroups,wardrobeGroupFor} from '@/lib/wardrobeLayout';
import { wardrobeMode, wardrobeFieldDisabled, editWardrobeField } from "@/lib/wardrobeMode";
import { Slider } from "@/components/ui/slider";
import { Input } from "@/components/ui/input";
import { Shuffle, RotateCcw, Lock, LockOpen, Wand2, ChevronDown } from "lucide-react";
import PoseIcon from "@/components/PoseIcon";
import GroupedChips from "@/components/GroupedChips";
import { EXPOSURE_CHOICES, wardrobeExposure } from "@/lib/wardrobeNudity";
import {catalogSections, getPromptCatalog} from "@/lib/promptCatalog";
import { SECTIONS, normalizeMultiSelection } from "@/lib/dna";
import { physiqueControlStatus, SIZE_CONTROL_PAIRS, sizeControlMode, selectSizeControl } from "@/lib/physiqueControlPriority";

export function ChipRow({ options, value, onChange, testIdPrefix, labels = {} }) {
  return (
    <OptionBrowser key={testIdPrefix} preferenceKey={testIdPrefix} alwaysSearch options={options} value={value} labels={labels}>{visible => <div className="visual-choice-grid">
      {visible.map((opt) => {
        const active = value === opt;
        return (
          <VisualChoice key={opt} value={opt} label={labels[opt] || opt} active={active} field={testIdPrefix}
            testId={`${testIdPrefix}-${opt.replace(/\s+/g, "-")}`} onClick={()=>onChange(active ? "" : opt)}/>

        );
      })}
    </div>}</OptionBrowser>
  );
}

export function PoseChipGrid({ options, value, onChange, testIdPrefix, labels = {} }) {
  return (
    <OptionBrowser key={testIdPrefix} preferenceKey={testIdPrefix} options={options} value={value} labels={labels}>{visible => <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2">
      {visible.map((opt) => {
        const active = value === opt;
        return (
          <button
            key={opt}
            type="button"
            data-testid={`${testIdPrefix}-${opt.replace(/\s+/g, "-")}`}
            aria-pressed={active}
            onClick={() => onChange(active ? "" : opt)}
            className={`studio-choice flex flex-col items-center justify-center gap-1 rounded-xl border p-2 text-[10px] leading-tight text-center min-h-[108px] transition-all ${
              active
                ? "border-amber-500 bg-amber-500/10 text-amber-100 shadow-[0_0_20px_rgba(245,158,11,0.15)]"
                : "border-[#222634] bg-[#12141C] text-zinc-300 hover:border-zinc-600 hover:bg-[#1A1D28]"
            }`}
          >
            <PoseIcon name={opt} size={56} active={active} />
            <span className="font-mono uppercase tracking-tight">{labels[opt] || opt}</span>
          </button>
        );
      })}
    </div>}</OptionBrowser>
  );
}

export default function DnaSection({
  section,
  value = {},
  onChange,
  locked,
  onToggleLock,
  onRandomize,
  onReset,
  onSuggest,
  fieldLocks = {},
  onToggleFieldLock,
  collapsed = false,
  onToggleCollapsed,
  simpleMode = false,
  simpleFieldKeys = [],
  onRequestAdvanced,
  controlNotes = [],
  focusedField = null,
  hideWardrobeOverview = false,
  embedded = false,
}) {
  const [presetFeedback, setPresetFeedback] = useState("");
  const [showLegacyAnatomy, setShowLegacyAnatomy] = useState(false);
  const [intimateGroup,setIntimateGroup]=useState('Breast & Nipple Details');
  const [wardrobeGroup,setWardrobeGroup]=useState('outfit');
  const [showInactiveWardrobe,setShowInactiveWardrobe]=useState(false);
  const [ageDraft,setAgeDraft]=useState(String(value.age ?? 30));
  useEffect(()=>{setAgeDraft(String(value.age ?? 30));},[section.key,value.age]);
  const groups=section.key==='wardrobe'?wardrobeGroups(section.fields).filter(group=>showInactiveWardrobe || group.fields.some(field=>!wardrobeFieldDisabled(field.key,value))):[];
  const activeGroup=focusedField && focusedField!=='all' ? wardrobeGroupFor(focusedField) : groups.some(group=>group.key===wardrobeGroup)?wardrobeGroup:groups[0]?.key;
  const sourceField=section.key==='watersports' ? section.fields.find(field=>field.key==='source') || catalogSections(SECTIONS).find(item=>item.key==='watersports')?.fields.find(field=>field.key==='source') : null;
  const set = (k, v) => {
    if (fieldLocks?.[k]) return; // ignore edits to a locked field
    if (section.key === "intimate" && LEGACY_ANATOMY_FIELDS.includes(k)) {
      if (locked) return;
      const catalog = getPromptCatalog();
      const details = anatomyPresetDetails(k, v, catalog);
      onChange(selectAnatomyPreset(value, k, v, catalog, fieldLocks));
      setPresetFeedback(details ? 'Preset applied to individual controls. Locked choices were kept. Open those controls to adjust the result.' : '');
      return;
    }
    if (section.key === "wardrobe") {
      const next = editWardrobeField(value, k, v);
      if (next !== value) onChange(k === "exposure_mode" ? { ...next, exposure_mode: v || "use selected outfit", nudity_level: 0, nudity_outfit: "" } : next);
      return;
    }
    onChange(k === "exposure_mode"
      ? { ...value, exposure_mode: v || "use selected outfit", nudity_level: 0, nudity_outfit: "" }
      : { ...value, [k]: v });
  };
  const commitAge = () => {
    const raw=String(ageDraft).trim();
    const parsed=raw===''?Number(value.age ?? 30):Number(raw);
    const next=Number.isFinite(parsed)?Math.round(Math.min(80,Math.max(18,parsed))):Number(value.age ?? 30);
    setAgeDraft(String(next));
    set('age',next);
  };

  return (
    <section
      data-testid={`dna-section-${section.key}`}
      className={`pane selection-panel p-3 sm:p-6 space-y-3 sm:space-y-4${section.key === "wardrobe" && focusedField ? " wardrobe-focused-section" : ""}`}
    >
      {!embedded && <header className="flex flex-wrap items-start sm:items-center justify-between gap-2">
        <button
          type="button"
          onClick={onToggleCollapsed}
          aria-expanded={!collapsed}
          data-testid={`btn-collapse-${section.key}`}
          className="flex items-center gap-2 text-left group"
        >
          <ChevronDown className={`h-4 w-4 text-zinc-500 group-hover:text-zinc-200 transition-transform ${collapsed ? "-rotate-90" : ""}`} />
          <div>
            <div className="section-label">{section.key}</div>
            <h2 className="font-display font-bold text-lg sm:text-xl">{focusedField ? "Section tools" : section.title}</h2>
          </div>
        </button>
        <details className="wardrobe-section-actions" open={section.key !== 'wardrobe' || (typeof window !== 'undefined' && window.matchMedia('(min-width: 768px)').matches)}>
          <summary>Wardrobe tools</summary>
          <div className="flex items-center gap-1">
          {onSuggest && <button
            type="button"
            title="AI suggest"
            onClick={onSuggest}
            data-testid={`btn-ai-suggest-${section.key}`}
            className={`${simpleMode ? "hidden md:grid" : "grid"} h-8 w-8 sm:h-9 sm:w-9 place-items-center rounded-lg border hairline text-amber-300 hover:bg-amber-500/10`}
          >
            <Wand2 className="h-4 w-4" />
          </button>}
          <button
            type="button"
            title="Randomize section"
            onClick={onRandomize}
            data-testid={`btn-randomize-${section.key}`}
            className="h-8 w-8 sm:h-9 sm:w-9 grid place-items-center rounded-lg border hairline text-zinc-300 hover:bg-white/5"
          >
            <Shuffle className="h-4 w-4" />
          </button>
          <button
            type="button"
            title={locked ? "Unlock this section before resetting" : "Reset unlocked choices to defaults"}
            aria-label={`Reset ${section.title.toLowerCase()} section`}
            disabled={locked || !onReset}
            onClick={onReset}
            data-testid={`btn-reset-${section.key}`}
            className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border hairline px-3 text-xs font-semibold text-zinc-300 hover:bg-white/5 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <RotateCcw className="h-4 w-4" /> Reset
          </button>
          <button
            type="button"
            title={locked ? "Unlock section" : "Lock section — keep these values and prioritize them as Must Match"}
            onClick={onToggleLock}
            data-testid={`btn-lock-${section.key}`}
            className={`${simpleMode ? "hidden md:grid" : "grid"} h-9 w-9 place-items-center rounded-lg border hairline ${
              locked ? "text-amber-300 bg-amber-500/10 border-amber-500/40" : "text-zinc-300 hover:bg-white/5"
            }`}
          >
            {locked ? <Lock className="h-4 w-4" /> : <LockOpen className="h-4 w-4" />}
          </button>
          </div>
        </details>
      </header>}

      {collapsed && <p className="text-xs text-zinc-400 break-words">{section.fields.flatMap(field => {
        const selected = value[field.key];
        if (selected === undefined || selected === null || selected === "" || (Array.isArray(selected) && !selected.length)) return [];
        return [`${field.label}: ${(Array.isArray(selected) ? selected : [selected]).map(item => field.optionLabels?.[item] || String(item)).join(", ")}`];
      }).slice(0, 4).join(" · ") || "No selections yet"}</p>}
      {!collapsed && controlNotes.length > 0 && <div className="rounded-lg border border-amber-500/20 bg-amber-500/5 p-3 text-xs text-amber-100 space-y-1" data-testid="builder-control-notes">
        {[...new Set(controlNotes)].map(note => <p key={note}>{note}</p>)}
      </div>}
      {!collapsed && (
      <div className="grid gap-5">
        {section.key === 'wardrobe' && !hideWardrobeOverview && <WardrobeOverview value={value} fields={section.fields} disabled={!!locked || !!fieldLocks.outfit_mode}
          onModeChange={mode=>set('outfit_mode',mode)} showInactive={showInactiveWardrobe} onShowInactive={setShowInactiveWardrobe}/>}


        {sourceField && <div className="space-y-2 rounded-lg border border-cyan-400/30 p-3" data-testid="watersports-source-status">
          <div className="flex items-center justify-between text-xs font-semibold"><span>Source · {value.source && value.source!=='none' ? 'Active' : 'Off'}</span>
            {onToggleFieldLock && <button type="button" aria-label={fieldLocks.source?'Unlock Source':'Lock Source'} onClick={()=>onToggleFieldLock('source')}>{fieldLocks.source?'Unlock':'Lock'}</button>}
          </div>
          <fieldset disabled={!!fieldLocks.source}><ChipRow options={[...new Set(['none',...(sourceField.options || sourceField.groups?.flatMap(group=>group.options) || [])])]} labels={{...sourceField.optionLabels,none:'Off'}} value={value.source || 'none'} onChange={selected=>set('source',selected || 'none')} testIdPrefix="chip-watersports-source"/></fieldset>
          {(!value.source || value.source==='none') && <p className="text-xs text-amber-200">Source is Off. Detail selections stay saved, but are inactive in the render prompt. Choose a source above to use them.</p>}
          {!!value.source && value.source!=='none' && !(sourceField.options || sourceField.groups?.flatMap(group=>group.options) || []).includes(value.source) && <p className="text-xs text-amber-200">The saved source is not in this library. Choose an available source above.</p>}
        </div>}
        {section.key==='wardrobe' && groups.length>1 && (!focusedField || focusedField==='all') && <div className="flex flex-wrap gap-2" role="group" aria-label="Wardrobe control groups">
          {groups.map(group=><button type="button" key={group.key} className={`chip ${activeGroup===group.key?'active':''}`} aria-pressed={activeGroup===group.key} onClick={()=>setWardrobeGroup(group.key)}>{group.label}</button>)}
        </div>}
        {section.key === 'intimate' && (!focusedField || focusedField==='all') && <div className="space-y-2" aria-label="Intimate appearance categories">
          <p className="text-xs text-zinc-400">Select a category to edit its appearance settings. Existing selections in other categories remain saved.</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">{INTIMATE_GROUPS.map(group=><button type="button" key={group.name} aria-pressed={intimateGroup===group.name} onClick={()=>setIntimateGroup(group.name)} className={`min-h-11 rounded-lg border px-3 py-2 text-left text-sm ${intimateGroup===group.name?'border-amber-400 bg-amber-500/10 text-amber-100':'border-zinc-700 text-zinc-300'}`}>{group.name}</button>)}</div>
        </div>}
        {section.key === 'intimate' && presetFeedback && <p role="status" className="text-xs text-cyan-200">{presetFeedback}</p>}
        {section.key === 'intimate' && <div className="rounded-lg border border-cyan-400/25 bg-cyan-400/5 p-3 text-xs text-cyan-100" data-testid="anatomy-visibility-guidance">
          <strong className="font-semibold">Make these controls visible:</strong>{' '}
          use Wardrobe → Exposure with Nude or Topless, or an open/shifted outfit whose upper chest is actually bare. Lingerie-only, bras, blouses, dresses, and other coverings correctly hide nipple and areola choices from the render prompt. For clearly readable differences, use Waist-up or Detail shot framing.
        </div>}
        {section.key === 'intimate' && <AnatomySelectionReview value={value} catalog={getPromptCatalog()} fields={section.fields} locks={fieldLocks} locked={locked} onChange={onChange} />}
        {section.key === 'intimate' && <div className="space-y-2 text-xs text-zinc-400">
          <p>Choose one option per individual control. Selecting a recognized older preset fills its unlocked controls directly. Custom presets keep their authored text.</p>
          <button type="button" className="chip" aria-expanded={showLegacyAnatomy} onClick={() => setShowLegacyAnatomy(open => !open)} data-testid="toggle-legacy-anatomy">{showLegacyAnatomy ? 'Hide' : 'Show'} older combined presets{LEGACY_ANATOMY_FIELDS.some(key => value[key]) ? ' · saved choices active' : ''}</button>
        </div>}
        {section.key==='physique' && (!focusedField || focusedField==='all') && <PhysiqueStudio value={value} onChange={onChange} locked={locked} fieldLocks={fieldLocks}/>}
        {section.fields.map((f) => {
          if (section.key==='physique' && PHYSIQUE_DETAIL_KEYS.includes(f.key) && focusedField!==f.key) return null;
          if (section.key === 'intimate' && (!focusedField || focusedField==='all') && intimateGroupFor(f.key)!==intimateGroup) return null;
          if (section.key === 'intimate' && LEGACY_ANATOMY_FIELDS.includes(f.key) && !showLegacyAnatomy && focusedField !== f.key) return null;
          if ((section.key === "wardrobe" && f.key === "outfit_mode") || (sourceField && f.key === "source")) return null;
          const outfitDisabled = section.key === "wardrobe" && wardrobeFieldDisabled(f.key, value);
          if (focusedField && focusedField !== "all") {
            const family = Object.entries(SIZE_CONTROL_PAIRS).find(([key, [slider]]) => [key, slider, ...(key === "bust" ? ["implant_volume", "bust_shape"] : [])].includes(focusedField));
            const keys = family ? [family[0], family[1][0], ...(family[0] === "bust" ? ["implant_volume", "bust_shape"] : [])] : [focusedField];
            if (!keys.includes(f.key)) return null;
          }
          const preset = section.key === 'physique' ? Object.keys(SIZE_CONTROL_PAIRS).find(key => key === f.key || SIZE_CONTROL_PAIRS[key][0] === f.key || (key === 'bust' && f.key === 'implant_volume')) : null;
          const mode = preset ? sizeControlMode(preset, value) : null;
          const isModeHeader = preset === f.key;
          const hiddenControl = preset && (f.key === SIZE_CONTROL_PAIRS[preset][0] ? mode !== 'slider' : f.key === 'implant_volume' ? mode !== 'implant' : false);
          if (hiddenControl || (section.key === 'physique' && f.key === 'bust_shape' && sizeControlMode('bust', value) === 'implant')) return null;
          const priority = section.key === "physique" ? physiqueControlStatus(f.key, value) : null;
          const fLocked = !!fieldLocks?.[f.key];
          const canLock = f.type === "slider" || f.type === "chips" || f.type === "pose_chips";
          const coverageGroups = f.key === 'exposure_mode' && f.groups
            ? [...f.groups, {name:'Classic coverage modes', options:EXPOSURE_CHOICES.filter(option => !f.groups.some(group => group.options.includes(option)))}].filter(group => group.options.length)
            : f.groups;
          return (
          <div key={f.key} data-field-key={f.key} style={section.key==='wardrobe' && (wardrobeGroupFor(f.key)!==activeGroup || (outfitDisabled && !showInactiveWardrobe && focusedField!==f.key)) ? {display:'none'} : undefined} className={`${section.key!=='wardrobe' && section.key!=='intimate' && !focusedField && simpleMode && simpleFieldKeys.length && !simpleFieldKeys.includes(f.key) && !(section.key === 'intimate' && showLegacyAnatomy && LEGACY_ANATOMY_FIELDS.includes(f.key)) && !(isModeHeader && (simpleFieldKeys.includes(SIZE_CONTROL_PAIRS[preset][0]) || (preset === "bust" && simpleFieldKeys.includes("implant_volume")))) ? "hidden" : "block"} space-y-2 ${fLocked ? "opacity-70" : ""}`}>
            {isModeHeader && <div className="space-y-2" data-testid={`size-mode-${preset}`}>
              <div className="text-xs font-semibold text-zinc-300">{SIZE_CONTROL_PAIRS[preset][1]} · choose one control</div>
              <div className="flex gap-2" role="group" aria-label={`${SIZE_CONTROL_PAIRS[preset][1]} control`}>
                {(preset === 'bust' ? ['preset', 'slider', 'implant'] : ['preset', 'slider']).map(choice => <button type="button" key={choice}
                  data-testid={`size-mode-${preset}-${choice}`} aria-pressed={mode === choice}
                  disabled={!!fieldLocks[preset] || !!fieldLocks[SIZE_CONTROL_PAIRS[preset][0]] || (preset === 'bust' && !!fieldLocks.implant_volume)}
                  onClick={() => onChange(selectSizeControl(preset, choice, value))}
                  className={`rounded-lg border px-3 py-2 text-xs disabled:opacity-40 ${mode === choice ? 'border-cyan-400 text-cyan-100 bg-cyan-500/10' : 'hairline text-zinc-400'}`}>
                  {choice === 'preset' ? 'Preset' : choice === 'slider' ? 'Size slider' : 'Implant size'}
                </button>)}
              </div>
            </div>}
            {outfitDisabled && <p className="text-xs text-zinc-500">{f.key === 'set_lingerie' && wardrobeMode(value) === 'full' && value.set_lingerie_mode === 'none'
              ? 'Choose Include lingerie to select an underneath layer.'
              : wardrobeMode(value) === 'full' ? 'Controlled by the full set. Switch to Custom to edit.' : 'Switch to Full set to choose a coordinated outfit.'}</p>}
            {(!isModeHeader || mode === 'preset') && <fieldset disabled={outfitDisabled} className={`space-y-2 min-w-0 ${outfitDisabled ? 'opacity-40' : ''}`}>

            <div className="flex items-center justify-between text-xs text-zinc-400 font-mono uppercase tracking-widest">
              <span className="flex items-center gap-1.5">
                {f.label}
                {["chips", "pose_chips", "chips_multi"].includes(f.type) && <span className="selection-mode-label">{f.type === "chips_multi" ? "Choose multiple" : "Choose one"}</span>}
                {priority?.inactive && <span className="text-[10px] text-amber-300 normal-case tracking-normal">Overridden</span>}
                {fLocked && <Lock className="h-3 w-3 text-amber-300" />}
              </span>
              <div className="flex items-center gap-2">
                {f.type === "slider" && (
                  <span data-testid={`slider-value-${section.key}-${f.key}`} className="text-amber-300">
                    {value[f.key] ?? ""}
                  </span>
                )}
                {section.key === 'identity' && f.key === 'age' && <Input aria-label="Age (adult) value" type="number" min="18" max="80" step="1" value={ageDraft} disabled={fLocked}
                  onChange={event=>setAgeDraft(event.target.value)} onBlur={commitAge} onKeyDown={event=>{if(event.key==='Enter'){event.preventDefault();event.currentTarget.blur();}}}
                  className="h-9 w-20 bg-elevated border-hairline text-zinc-100" />}
                {canLock && onToggleFieldLock && (
                  <button
                    type="button"
                    onClick={(e) => { e.preventDefault(); e.stopPropagation(); onToggleFieldLock(f.key); }}
                    data-testid={`btn-field-lock-${section.key}-${f.key}`}
                    title={fLocked ? "Unlock — value can change again" : "Lock — keep this value and prioritize it as Must Match"}
                    className={`h-5 w-5 grid place-items-center rounded ${
                      fLocked ? "text-amber-300" : "text-zinc-500 hover:text-zinc-200"
                    }`}
                  >
                    {fLocked ? <Lock className="h-3 w-3" /> : <LockOpen className="h-3 w-3" />}
                  </button>
                )}
              </div>
            </div>
            {priority && <p data-testid={`control-priority-${f.key}`} className={`text-xs leading-relaxed ${priority.inactive ? "text-amber-200/80" : "text-zinc-500"}`}>{priority.text}</p>}
            {f.help && f.type !== "slider" && <p className="text-xs text-zinc-500 leading-relaxed">{f.help}</p>}
            {f.type === "chips_multi" && (
              <GroupedChips
                compactCategories={section.key === "wardrobe"}
                labels={f.optionLabels}
                groups={f.groups || [{ name: "All", options: f.options || [] }]}
                value={Array.isArray(value[f.key]) ? value[f.key] : []}
                onChange={(v) => set(f.key, normalizeMultiSelection(f, v, Array.isArray(value[f.key]) ? value[f.key] : []))}
                testIdPrefix={`chip-${section.key}-${f.key}`}
                variant="chips"
                multi
              />
            )}
            {f.type === "chips" && coverageGroups && (
              <GroupedChips
                compactCategories={section.key === "wardrobe"}
                labels={f.optionLabels}
                groups={coverageGroups}
                value={f.key === "exposure_mode" ? wardrobeExposure(value) : Array.isArray(value[f.key]) ? value[f.key].at(-1) || "" : value[f.key] || ""}
                onChange={(v) => set(f.key, v)}
                testIdPrefix={`chip-${section.key}-${f.key}`}
                variant="chips"
              />
            )}
            {f.type === "chips" && !f.groups && (
              <ChipRow
                options={f.options || []}
                labels={f.optionLabels}
                value={f.key === "exposure_mode" ? wardrobeExposure(value) : Array.isArray(value[f.key]) ? value[f.key].at(-1) || "" : value[f.key] || ""}
                onChange={(v) => set(f.key, v)}
                testIdPrefix={`chip-${section.key}-${f.key}`}
              />
            )}
            {f.type === "pose_chips" && f.groups && (
              <GroupedChips
                compactCategories={section.key === "wardrobe"}
                labels={f.optionLabels}
                groups={f.groups}
                value={value[f.key] || ""}
                onChange={(v) => set(f.key, v)}
                testIdPrefix={`pose-${section.key}-${f.key}`}
                variant="poses"
              />
            )}
            {f.type === "pose_chips" && !f.groups && (
              <PoseChipGrid
                options={f.options}
                labels={f.optionLabels}
                value={value[f.key] || ""}
                onChange={(v) => set(f.key, v)}
                testIdPrefix={`pose-${section.key}-${f.key}`}
              />
            )}
            {f.type === "slider" && (
              <><Slider
                data-testid={`slider-${section.key}-${f.key}`}
                min={preset ? Math.max(f.step || 1, f.min) : f.min}
                max={f.max}
                step={f.step || 1}
                value={[Number(value[f.key] ?? f.min)]}
                onValueChange={(v) => set(f.key, v[0])}
                disabled={fLocked}
              />
              {f.help && <p className="text-xs text-zinc-500 leading-relaxed">{f.help}</p>}
              </>
            )}
            {f.type === "text" && (
              <Input
                data-testid={`input-${section.key}-${f.key}`}
                value={value[f.key] || ""}
                onChange={(e) => set(f.key, e.target.value)}
                placeholder={`Enter ${f.label.toLowerCase()}...`}
                className="bg-elevated border-hairline text-zinc-100 font-mono text-sm"
              />
            )}
            </fieldset>}
          </div>
          );
        })}
      </div>
      )}
      {!collapsed && !focusedField && section.key!=='wardrobe' && simpleMode && simpleFieldKeys.length > 0 && section.fields.some((field) => !simpleFieldKeys.includes(field.key)) && (
        <button
          type="button"
          onClick={onRequestAdvanced}
          className="w-full rounded-lg border border-dashed hairline px-3 py-2.5 text-xs font-semibold text-zinc-500 hover:bg-white/[0.03] hover:text-zinc-300"
          data-testid={`btn-advanced-fields-${section.key}`}
        >
          Show all {section.fields.length} {section.title.toLowerCase()} controls
        </button>
      )}
    </section>
  );
}
