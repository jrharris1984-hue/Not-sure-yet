import ContentChoiceVisualEditor from '@/components/ContentChoiceVisualEditor';
import { createContentPack, mergeContentPack } from '@/lib/contentPacks';
import WardrobePromptReview from "@/components/WardrobePromptReview";
import {wardrobeGroups} from '@/lib/wardrobeLayout';
import {COVERAGE_BEHAVIORS} from '@/lib/wardrobeNudity';
import {simpleCoverageOptions} from '@/lib/simpleCoverage';
import BulkChoiceEditor from '@/components/BulkChoiceEditor';
import BulkCategoryEditor from '@/components/BulkCategoryEditor';
import BatchPromptImport from '@/components/BatchPromptImport';
import {exportPromptBatch} from '@/lib/batchPromptImport';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { endpoints } from '@/lib/api';
import { expandPrompt } from '@/lib/promptMap';
import { compileModelPrompts } from '@/lib/modelPromptCompilers';
import { regionalPhysiquePrompt } from '@/lib/physiqueControls';
import { gluteSizePrompt } from '@/lib/gluteControls';
import { SECTIONS, DEFAULT_DNA } from '@/lib/dna';
import { PROMPT_LIBRARY_FILE_LIMIT, parsePromptLibraryBackup, editableSection, editableLibrarySection, exportPromptLibrary, catalogSections, newCatalogKey, promptLibrarySections, setPromptCatalog, validateCatalogDraft, withBuiltinPromptCatalog } from '@/lib/promptCatalog';
const fieldClass='w-full rounded-lg border hairline bg-elevated px-3 py-2 text-sm';
const buttonClass='rounded-lg border hairline px-3 py-2 text-sm text-cyan-200 disabled:opacity-40';
const LIBRARY_SECTIONS = promptLibrarySections(SECTIONS);
function PhysiqueSliderPreview({ sectionKey, fieldKey, label }) {
  const definition = SECTIONS.find(section => section.key === sectionKey)?.fields.find(field => field.key === fieldKey);
  const maximum = definition?.max ?? 100;
  const [value, setValue] = useState(0);
  const [model, setModel] = useState('moss');
  if (sectionKey !== 'physique' || !definition || definition.type !== 'slider') return null;
  const describe = amount => {
    if (fieldKey === 'butt_scale') return amount ? gluteSizePrompt(amount) : '0: use the selected Butt preset';
    if (fieldKey === 'hip_scale') return amount ? regionalPhysiquePrompt('hips', '', amount) : '0: use the selected Hips preset';
    if (fieldKey === 'thigh_scale') return amount ? regionalPhysiquePrompt('thighs', '', amount) : '0: use the selected Thighs preset';
    const dna = JSON.parse(JSON.stringify(DEFAULT_DNA));
    dna.physique = {...dna.physique, [fieldKey]: amount};
    return compileModelPrompts({dna, promptStyle:model}).positive;
  };
  const samples = [0, Math.round(maximum/2), maximum];
  return <section className="space-y-3 rounded-xl border hairline p-3" aria-label={`${label} slider prompt preview`}>
    <h3 className="font-semibold text-cyan-200">Slider wording preview</h3>
    <p className="text-xs text-zinc-400">Read-only preview. Moving this slider does not change a character or saved settings. This compares prompt instructions, not generated images.</p>
    <label className="block text-sm">{label}: <strong>{value} / {maximum}</strong>
      <input className="mt-2 w-full" type="range" min={definition.min ?? 0} max={maximum} step={definition.step ?? 1} value={value} onChange={event=>setValue(Number(event.target.value))}/>
    </label>
    <label className="block text-xs">Prompt model
      <select className={fieldClass} value={model} onChange={event=>setModel(event.target.value)}>
        <option value="moss">MOSS</option><option value="chroma">Chroma</option><option value="pony">Pony</option><option value="krea2">Krea2</option>
      </select>
    </label>
    <div className="rounded-lg bg-elevated p-3 text-xs whitespace-pre-wrap break-words">{describe(value)}</div>
    <div className="grid grid-cols-1 gap-2 md:grid-cols-3">{samples.map((sample,index)=><div key={index} className="rounded-lg border hairline p-2">
      <div className="mb-1 text-xs font-semibold">{['Preset / 0','Middle','Maximum'][index]} ({sample})</div>
      <p className="text-xs text-zinc-400 break-words">{describe(sample)}</p>
      <button type="button" className={buttonClass} onClick={()=>setValue(sample)}>Inspect</button>
    </div>)}</div>
  </section>;
}

export default function PromptLibraryEditor() {
  const [draft,setDraft]=useState({sections:[]}), [saved,setSaved]=useState({sections:[]});
  const [sectionKey,setSectionKey]=useState(LIBRARY_SECTIONS[0].key), [fieldKey,setFieldKey]=useState(LIBRARY_SECTIONS[0].fields[0].key);
  const [loaded,setLoaded]=useState(false);
  const [loading,setLoading]=useState(true), [busy,setBusy]=useState(false), [error,setError]=useState(''), [message,setMessage]=useState('');
  const [filter,setFilter]=useState('');
  const [controlSearch,setControlSearch]=useState('');
  const [browseLevel,setBrowseLevel]=useState('categories');
  const [optionKey,setOptionKey]=useState('');
  const [previewStyle,setPreviewStyle]=useState('moss');
  const [promptPreview,setPromptPreview]=useState(null);
  const [previewWorkflow,setPreviewWorkflow]=useState('Moss Image FinalCut Universal FP8');
  const [provider,setProvider]=useState('AI'), [suggestion,setSuggestion]=useState(null);
  const [showBatchImport,setShowBatchImport]=useState(false);
  const [exportCategory,setExportCategory]=useState('*'), [exportSubcategory,setExportSubcategory]=useState('*');
  useEffect(() => {let live=true; endpoints.settings().then(settings => {
    if(!live)return;
    const config=withBuiltinPromptCatalog(settings.prompt_catalog || {sections:[]});setDraft(config);setSaved(config);setLoaded(true);
    setProvider(settings.ai_provider==='ollama'?'Ollama':'AI');
  }).catch(() => live && setError('Could not load the saved prompt library. Reload before editing.')).finally(() => live && setLoading(false));return () => {live=false;};},[]);
  const sections=catalogSections(LIBRARY_SECTIONS,draft);
  const section=editableLibrarySection(LIBRARY_SECTIONS.find(item => item.key===sectionKey), draft.sections.find(item => item.key===sectionKey)) || editableSection(sections[0]);
  const selectedField=section.fields.find(item => item.key===fieldKey);
  const currentOption=selectedField?.options.find(option => option.value===optionKey) || selectedField?.options[0];
  const libraryStats={categories:sections.length,fields:sections.reduce((total,item)=>total+item.fields.length,0),choices:sections.reduce((total,item)=>total+item.fields.reduce((count,field)=>count+(field.options?.length||0),0),0)};
  const defaultKeywords=option => option.value.startsWith('custom_') ? option.label : sectionKey==='shared_poses' ? option.value : expandPrompt(sectionKey,fieldKey,option.value);
  const dirty=JSON.stringify(draft)!==JSON.stringify(saved);
  const changeSection = next => {setDraft(current => ({...current,sections:[...current.sections.filter(item => item.key!==next.key),next]}));setMessage('');setSuggestion(null);setPromptPreview(null);};
  const changeField = next => changeSection({...section,fields:section.fields.map(item => item.key===next.key?next:item)});
  const changeOption = (value,patch) => changeField({...selectedField,options:selectedField.options.map(item => item.value===value?{...item,...patch}:item)});
  const chooseSection = key => {setBrowseLevel('subcategories');setOptionKey('');setPromptPreview(null);setFilter('');setSectionKey(key);setFieldKey(editableLibrarySection(LIBRARY_SECTIONS.find(item => item.key===key), draft.sections.find(item => item.key===key))?.fields[0]?.key || '');setSuggestion(null);};
  const save = async () => {
    setBusy(true);setError('');
    try {validateCatalogDraft(draft);const result=await endpoints.updateSettings({prompt_catalog:draft});const config=result.prompt_catalog;setDraft(config);setSaved(config);setPromptCatalog(config);setMessage('Prompt library saved. New renders use these changes.');}
    catch(err){setError(err.response?.data?.detail || (err.message && err.message!=='offline' ? err.message : 'Could not save the prompt library. Your draft is still here.'));}
    finally{setBusy(false);}
  };
  const assist = async (option, target='keywords') => {
    setBusy(true);setError('');setSuggestion(null);
    try {const result=await endpoints.aiPromptLibrary({category:section.title,subcategory:selectedField.label,label:option.label,keywords:option.keywords || defaultKeywords(option), ...(target === 'short' ? {compact:true} : {})});
      if(!result.keywords?.trim())throw new Error('AI returned an empty suggestion.');
      setSuggestion({value:option.value,label:option.label,keywords:result.keywords,target});
    }catch(err){setError(err.response?.data?.detail || err.message || 'The assistant is unavailable.');}finally{setBusy(false);}
  };
  const downloadPack = () => {
    try {
      const pack=createContentPack(section);
      const blob=new Blob([JSON.stringify(pack,null,2)],{type:'application/json'});
      const url=URL.createObjectURL(blob), link=document.createElement('a');
      link.href=url;link.download=`ultrastudio-${section.key}-pack.json`;link.click();
      URL.revokeObjectURL(url);
    } catch(err) {setError(err.message || 'Could not export content pack.');}
  };
  const importPack = async event => {
    const file=event.target.files?.[0];event.target.value='';if(!file)return;
    try {
      if(file.size>PROMPT_LIBRARY_FILE_LIMIT)throw new Error('Content pack is too large (maximum 2 MB).');
      const pack=JSON.parse(await file.text());
      const result=mergeContentPack(draft,pack);
      setDraft(result.catalog);setPromptPreview(null);setSuggestion(null);setError('');
      setMessage(`Pack staged: ${result.added} new choices added, ${result.skipped} existing choices preserved. Review and Save library to apply.`);
    } catch(err) {setError(err.message || 'Could not import content pack.');}
  };
  const backup = () => {const blob=new Blob([JSON.stringify(exportPromptLibrary(LIBRARY_SECTIONS,draft),null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const link=document.createElement('a');link.href=url;link.download='ultra-studio-prompt-library.json';link.click();URL.revokeObjectURL(url);};
  const exportAiBatch = () => {
    const data=exportPromptBatch(sections,exportCategory,exportSubcategory);
    data.instructions='Improve each prompt for clear, model-readable image-generation wording. Keep every id, category, subcategory, label, group, array order, and JSON structure unchanged. Edit only the prompt field. Return the complete JSON object without markdown.';
    const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),link=document.createElement('a');
    link.href=url;link.download=`ultra-studio-prompts-${exportCategory==='*'?'all':exportCategory}${exportSubcategory==='*'?'':`-${exportSubcategory}`}.json`;link.click();URL.revokeObjectURL(url);
    setMessage(`Exported ${data.prompts.length} prompts in a round-trip AI batch file.`);
  };
  const restore = async event => {const file=event.target.files?.[0];event.target.value='';if(!file)return;
    try {if(file.size>PROMPT_LIBRARY_FILE_LIMIT)throw new Error('Backup is too large (maximum 2 MB).');const config=parsePromptLibraryBackup(await file.text(),file.size);
      if(!Array.isArray(config.sections) || config.sections.some(section => !section?.key || !section?.title || !Array.isArray(section.fields) || section.fields.some(field => !field?.key || !field?.label || !Array.isArray(field.options))))throw new Error('Choose a valid prompt library backup.');
      setDraft(config);setSectionKey(config.sections[0]?.key || LIBRARY_SECTIONS[0].key);setFieldKey(config.sections[0]?.fields[0]?.key || LIBRARY_SECTIONS[0].fields[0].key);setMessage('Backup loaded for review. Save to apply it.');setSuggestion(null);
    }catch(err){setError(err.message || 'Could not read the backup.');}
  };
  if(loading)return <p className="p-6">Loading prompt library…</p>;
  if(!loaded)return <div className="p-6"><p role="alert">{error}</p><Link to="/settings">Return to Settings</Link></div>;
  return <div className="prompt-library-page mx-auto max-w-6xl space-y-5 p-4 sm:p-6">
    <Link to="/settings" className="text-sm text-cyan-200">← Settings</Link>
    <header><h1 className="font-display text-3xl font-bold">Studio Content Manager</h1><p className="mt-2 text-zinc-400">Edit categories and choices without coding. Display names appear in the builder; keywords describe what you want the image model to produce. Wardrobe → Clothing coverage lets you edit coverage instructions. Preview compiled prompt to review a selection before saving; Studio’s final prompt preview shows the full request sent to ComfyUI. Download backup includes built-in choices and original wording in base_keywords; edit keywords to override it. Numeric sliders retain their generated behavior.</p></header>
    <section className="prompt-library-overview" aria-label="Prompt library overview">
      <div><span>Categories</span><strong>{libraryStats.categories}</strong></div>
      <div><span>Subcategories</span><strong>{libraryStats.fields}</strong></div>
      <div><span>Choices</span><strong>{libraryStats.choices}</strong></div>
      <div className={dirty?'is-dirty':''}><span>Draft status</span><strong>{dirty?'Needs save':'Saved'}</strong></div>
    </section>
    {error && <p role="alert" className="text-red-200">{error}</p>}{message && <p role="status" className="text-emerald-200">{message}</p>}
    <nav aria-label="Prompt library folders" className="flex flex-wrap items-center gap-2 text-sm">
      <button className={buttonClass} onClick={() => {setBrowseLevel('categories');setPromptPreview(null);}}>Categories</button>
      {browseLevel!=='categories' && <><span>›</span><button className={buttonClass} onClick={() => setBrowseLevel('subcategories')}>{section.title}</button></>}
      {['choices','choice'].includes(browseLevel) && selectedField && <><span>›</span><button className={buttonClass} onClick={() => setBrowseLevel('choices')}>{selectedField.label}</button></>}
      {browseLevel==='choice' && currentOption && <span>› {currentOption.label}</span>}
      {browseLevel!=='categories' && <button className={`${buttonClass} ml-auto md:hidden`} onClick={() => setBrowseLevel(browseLevel==='choice'?'choices':browseLevel==='choices'?'subcategories':'categories')}>← Back</button>}
    </nav>
    <div className="prompt-library-actions flex flex-wrap gap-2">
      <button className={buttonClass} disabled={busy || !dirty} onClick={save}>Save library</button>
      <button className={buttonClass} disabled={busy || !dirty} onClick={() => {setDraft(saved);chooseSection(LIBRARY_SECTIONS[0].key);setMessage('Unsaved edits discarded.');setSuggestion(null);}}>Discard edits</button>
      <button className={buttonClass} disabled={busy} onClick={backup}>Download backup</button>
      <button className={buttonClass} disabled={busy} onClick={()=>setShowBatchImport(value=>!value)}>Batch import prompts</button>
      <button className={buttonClass} disabled={busy} onClick={downloadPack}>Export category pack</button>
      <label className={buttonClass}>Import content pack<input aria-label="Import content pack" type="file" accept="application/json,.json" disabled={busy} onChange={importPack} className="hidden"/></label>
      <label className={buttonClass}>Restore backup<input aria-label="Restore backup" type="file" accept="application/json,.json" disabled={busy} onChange={restore} className="hidden"/></label>
      <button className={buttonClass} disabled={busy} onClick={() => {setDraft({sections:[]});setSectionKey(LIBRARY_SECTIONS[0].key);setFieldKey(LIBRARY_SECTIONS[0].fields[0].key);setMessage('Default library staged. Save to apply this reset.');setSuggestion(null);}}>Restore defaults</button>
      <span className="self-center text-xs text-zinc-500">{dirty?'Unsaved changes':'Saved library'}</span>
    </div>
    <section className="pane space-y-3 p-4" aria-label="Export prompts for external AI editing">
      <h2 className="font-semibold text-cyan-200">Prepare prompts for external AI editing</h2>
      <p className="text-xs text-zinc-400">Export every prompt or narrow the file to one category and subcategory. The JSON includes stable prompt IDs and a return instruction so an external AI can revise only the wording. Reimport the edited file with Batch import prompts, review the matches, then Save library.</p>
      <div className="flex flex-wrap items-end gap-2">
        <label className="text-xs">Prompt set<select aria-label="Export prompt category" className={fieldClass} value={exportCategory} onChange={event=>{setExportCategory(event.target.value);setExportSubcategory('*');}}><option value="*">All prompt categories</option>{sections.map(item=><option key={item.key} value={item.key}>{item.title}</option>)}</select></label>
        <label className="text-xs">Subcategory<select aria-label="Export prompt subcategory" className={fieldClass} value={exportSubcategory} onChange={event=>setExportSubcategory(event.target.value)}><option value="*">All subcategories</option>{(sections.find(item=>item.key===exportCategory)?.fields||[]).map(item=><option key={item.key} value={item.key}>{item.label}</option>)}</select></label>
        <button type="button" className={buttonClass} disabled={busy||!exportPromptBatch(sections,exportCategory,exportSubcategory).prompts.length} onClick={exportAiBatch}>Export AI editing batch</button>
        <span className="self-center text-xs text-zinc-500">{exportPromptBatch(sections,exportCategory,exportSubcategory).prompts.length} prompts</span>
      </div>
    </section>
    {showBatchImport&&<BatchPromptImport catalog={draft} sections={sections} onClose={()=>setShowBatchImport(false)} onApply={result=>{
      setDraft(result.catalog);setPromptPreview(null);setSuggestion(null);setError('');
      setMessage(`Batch staged: ${result.added} prompts added, ${result.updated} matching prompts updated, ${result.skipped} skipped. Review and Save library to apply.`);
    }}/>}
    <section className="pane space-y-2 p-4" aria-label="Content manager quick start">
      <h2 className="text-sm font-semibold text-cyan-200">Add your own poses and clothing</h2>
      <p className="text-xs text-zinc-400">Choose a category, open a subcategory, and select Add choice. Give it a display name and describe the visual result in Prompt keywords. Use Group to organize options into tabs. Save library when finished; new selections appear in the builder without changing application code.</p>
      <div className="flex flex-wrap gap-2">
        <button className={buttonClass} onClick={() => chooseSection('pose')}>Browse pose options</button>
        <button className={buttonClass} onClick={() => chooseSection('wardrobe')}>Browse wardrobe options</button>
        <button className={buttonClass} onClick={() => chooseSection('shared_poses')}>Browse multi-person poses</button>
      </div>
      <p className="text-[11px] text-zinc-500">Back up your library before large edits. New custom choices can be saved and exported; built-in numeric sliders retain their existing behavior.</p>
    </section>
    <WardrobePromptReview catalog={draft} disabled={busy} onChange={next=>{setDraft(next);setSuggestion(null);setPromptPreview(null);setMessage('Wardrobe wording updates staged. Save library to apply, or Discard edits to cancel.');}}/>
    <fieldset disabled={busy} className="grid gap-5 md:grid-cols-[240px_1fr]">
      <aside className={`pane space-y-3 p-4 ${browseLevel==='categories'?'block':'hidden md:block'}`}><h2 className="font-semibold">Categories</h2>
        <input aria-label="Find a prompt control" className={fieldClass} placeholder="Find a control, e.g. coverage…" value={controlSearch} onChange={event=>setControlSearch(event.target.value)}/>
        <div className="max-h-96 space-y-1 overflow-y-auto">{sections.filter(item=>`${item.title} ${item.fields.map(field=>field.label).join(' ')}`.toLowerCase().includes(controlSearch.toLowerCase())).map(item => <button className={`block w-full rounded-lg px-3 py-2 text-left text-sm ${sectionKey===item.key?'bg-cyan-400/15 text-cyan-200':'text-zinc-400'}`} key={item.key} aria-pressed={sectionKey===item.key} onClick={() => chooseSection(item.key)}>{item.title}</button>)}</div>
        <button className={buttonClass} onClick={() => {const key=newCatalogKey();changeSection({key,title:'New category',fields:[]});setSectionKey(key);setFieldKey('');setBrowseLevel('subcategories');}}>Add category</button>
      </aside>
      <section className={`pane space-y-4 p-4 ${browseLevel==='categories'?'hidden md:block':'block'}`}>
        <label className="block">Category name<input aria-label="Category name" className={fieldClass} value={section.title} onChange={event => changeSection({...section,title:event.target.value})}/></label>
        <BulkCategoryEditor key={sectionKey} section={section} getKeywords={(field,option) => option.value.startsWith('custom_') ? option.label : sectionKey==='shared_poses' ? option.value : expandPrompt(sectionKey,field.key,option.value)} onApply={next => {changeSection(next);setMessage('Category changes are staged. Save library to apply them.');}}/>
        {section.key.startsWith('custom_') && <button className={buttonClass} onClick={() => {setDraft({...draft,sections:draft.sections.filter(item => item.key!==sectionKey)});setSectionKey(LIBRARY_SECTIONS[0].key);setFieldKey(LIBRARY_SECTIONS[0].fields[0].key);}}>Remove category</button>}
        {sectionKey==='wardrobe' ? <div className={['choices','choice'].includes(browseLevel)?'hidden md:block space-y-3':'space-y-3'} aria-label="Wardrobe library groups">
          {wardrobeGroups(section.fields).map(group=><details key={group.key} open className="rounded-lg border hairline p-3">
            <summary className="cursor-pointer text-sm font-semibold text-cyan-200">{group.label} · {group.fields.length}</summary>
            <div className="mt-3 grid grid-cols-2 gap-2">{group.fields.map(item => <button key={item.key} aria-pressed={item.key===fieldKey} className={buttonClass} onClick={() => {setFieldKey(item.key);setOptionKey('');setSuggestion(null);setPromptPreview(null);setFilter('');setBrowseLevel('choices');}}>📁 {item.label}</button>)}</div>
          </details>)}
        </div> : <div className={`grid grid-cols-2 gap-2 ${['choices','choice'].includes(browseLevel)?'hidden md:grid':'grid'}`}>{section.fields.map(item => <button key={item.key} aria-pressed={item.key===fieldKey} className={buttonClass} onClick={() => {setFieldKey(item.key);setOptionKey('');setSuggestion(null);setPromptPreview(null);setFilter('');setBrowseLevel('choices');}}>📁 {item.label}</button>)}</div>}
        <button className={buttonClass} onClick={() => {const key=newCatalogKey();changeSection({...section,fields:[...section.fields,{key,label:'New subcategory',type:'chips',options:[]}]});setFieldKey(key);setOptionKey('');setBrowseLevel('choices');}}>Add subcategory</button>
        {selectedField && <div className={`space-y-3 border-t hairline pt-4 ${browseLevel==='subcategories'?'hidden md:block':'block'}`}>
          <label className="block">Subcategory name<input aria-label="Subcategory name" className={fieldClass} value={selectedField.label} onChange={event => changeField({...selectedField,label:event.target.value})}/></label>
          {selectedField.key.startsWith('custom_') && <><label className="block">Selection mode<select aria-label="Selection mode" className={fieldClass} value={selectedField.type} onChange={event => changeField({...selectedField,type:event.target.value})}><option value="chips">Choose one</option><option value="chips_multi">Choose multiple</option></select></label>
            <button className={buttonClass} onClick={() => {changeSection({...section,fields:section.fields.filter(item => item.key!==fieldKey)});setFieldKey('');}}>Remove subcategory</button></>}
          {selectedField.type==='slider' && <PhysiqueSliderPreview key={sectionKey+'.'+fieldKey} sectionKey={sectionKey} fieldKey={fieldKey} label={selectedField.label}/>}
          {['chips','chips_multi','pose_chips'].includes(selectedField.type) ? <>
            {sectionKey==='wardrobe' && fieldKey==='exposure_mode' && <button className={buttonClass} disabled={busy} onClick={()=>{changeField({...selectedField,options:simpleCoverageOptions(selectedField.options)});setOptionKey('');setFilter('');setBrowseLevel('choices');setSuggestion(null);setPromptPreview(null);setMessage('The 22 simple coverage choices are staged. Save library to apply. Other categories are unchanged.');}}>Use simple coverage list</button>}
            <p className="text-xs text-zinc-400">Blank keywords keep the original prompt mapping. For new choices, blank keywords use the display name. Group names create tabs within this subcategory.</p>
            <input aria-label="Find a choice" className={fieldClass} placeholder="Find a choice by name, group or keywords…" value={filter} onChange={event => setFilter(event.target.value)}/>
            <div className={`grid max-h-64 grid-cols-2 gap-2 overflow-y-auto ${browseLevel==='choice'?'hidden md:grid':'grid'}`} aria-label="Choice folders">
              {selectedField.options.filter(option => `${option.label} ${option.group || ''} ${option.keywords || defaultKeywords(option)}`.toLowerCase().includes(filter.toLowerCase())).map(option => <button key={option.value} className={buttonClass} aria-pressed={currentOption?.value===option.value} onClick={() => {setOptionKey(option.value);setBrowseLevel('choice');setSuggestion(null);setPromptPreview(null);}}>{option.label}<span className="block text-xs text-zinc-500">{option.group || 'Choice'}</span></button>)}
            </div>
            {(currentOption ? [currentOption] : []).map(option => <div key={option.value} className={`space-y-2 rounded-lg border hairline p-3 ${browseLevel==='choices'?'hidden md:block':'block'}`}>
              <label className="block">Display name<input aria-label={`Display name ${option.value}`} className={fieldClass} value={option.label} onChange={event => changeOption(option.value,{label:event.target.value})}/></label>
              <label className="block">Group<input aria-label={`Group ${option.value}`} className={fieldClass} value={option.group || ''} onChange={event => changeOption(option.value,{group:event.target.value})}/></label>
              {sectionKey.startsWith('custom_') && <label className="block">Prompt behavior<select aria-label={`Prompt behavior ${option.value}`} className={fieldClass} value={option.prompt_mode || 'append'} onChange={event=>changeOption(option.value,{prompt_mode:event.target.value})}><option value="append">Add to selected character details</option><option value="replace">Use as the complete image prompt</option></select><span className="block text-xs text-zinc-400">Complete prompt mode sends this wording as the full positive prompt. Wildcard alternatives such as {'{red|blue}'} are expanded only by workflows that include a compatible wildcard processor.</span></label>}
              <label className="block">Prompt keywords<textarea aria-label={`Keywords ${option.value}`} className={fieldClass} rows={option.prompt_mode==='replace' ? 14 : 2} maxLength={12000} value={option.keywords || defaultKeywords(option)} onChange={event => changeOption(option.value,{keywords:event.target.value})}/></label>
              {sectionKey==='wardrobe' && fieldKey==='exposure_mode' && option.value.startsWith('custom_') && <label className="block">Coverage behavior<select aria-label={`Coverage behavior ${option.value}`} className={fieldClass} value={option.coverage_mode || 'use selected outfit'} onChange={event=>changeOption(option.value,{coverage_mode:event.target.value})}>{COVERAGE_BEHAVIORS.map(mode=><option key={mode} value={mode}>{mode}</option>)}</select><span className="block text-xs text-zinc-400">Controls which selected garments stay active. Keywords describe the desired look. Replace outfit uses your wording in place of the selected outfit; topless and bottomless replace the corresponding garment fields. Use Custom outfit mode to preserve specific remaining garments when removing only a top or bottom.</span></label>}
              <ContentChoiceVisualEditor option={option} onChange={patch => changeOption(option.value,patch)}/>
              <label className="block">Compact wording<textarea aria-label={`Compact wording ${option.value}`} className={fieldClass} rows={2} maxLength={500} placeholder="Optional concise description that retains every detail" value={option.short || ''} onChange={event => changeOption(option.value,{short:event.target.value})}/></label>
              <label className="block">Compact tags for SDXL / Pony<textarea aria-label={`Compact tags ${option.value}`} className={fieldClass} rows={2} maxLength={500} placeholder="Optional; otherwise uses compact wording" value={option.short_tags || ''} onChange={event => changeOption(option.value,{short_tags:event.target.value})}/></label>
              <p className="text-xs text-zinc-400">Blank compact wording preserves custom keywords. Save the library to apply changes.</p>
    {suggestion?.value === option.value && <section aria-label="AI keyword suggestion" className="space-y-3 rounded-lg border border-cyan-400/30 bg-cyan-400/5 p-3"><h2 className="font-semibold">{suggestion.target === 'short' ? 'Compact suggestion' : 'Suggestion'} for {suggestion.label}</h2>
      <textarea aria-label="Suggested keywords" className={fieldClass} rows={3} value={suggestion.keywords} onChange={event => setSuggestion({...suggestion,keywords:event.target.value})}/>
      <div className="flex gap-2"><button className={buttonClass} disabled={!suggestion.keywords.trim()} onClick={() => {changeOption(suggestion.value,{[suggestion.target || 'keywords']:suggestion.keywords});setSuggestion(null);}}>{suggestion.target === 'short' ? 'Apply compact wording' : 'Apply suggestion'}</button><button className={buttonClass} onClick={() => setSuggestion(null)}>Discard suggestion</button></div>
      <p className="text-xs text-zinc-400">Applying changes this draft only. Save the library to use it in the builder.</p>
    </section>}
              <p className="text-xs text-zinc-400">{option.keywords ? 'Your custom wording' : 'Current base wording'}: {option.keywords || defaultKeywords(option)}</p>
              <button className={buttonClass} onClick={() => changeOption(option.value,{keywords:''})}>Use default wording</button>
              <div className="flex flex-wrap gap-2"><label className="text-xs">Preview model<select aria-label="Preview model" className={fieldClass} value={previewStyle} onChange={event => {setPreviewStyle(event.target.value);setPromptPreview(null);}}>{[['moss','MOSS FinalCut / HyperMoss'],['qwen_image','Qwen Image / AGQI'],['qwen_rapid','Qwen Rapid AIO'],['chroma','Chroma'],['zimage','Z-Image'],['krea2','Krea 2'],['pony','Pony'],['sdxl','SDXL'],['flux2_klein','FLUX.2 Klein']].map(([key,label]) => <option key={key} value={key}>{label}</option>)}</select></label>
              {previewStyle==='moss' && <label className="text-xs">MOSS workflow<select aria-label="MOSS preview workflow" className={fieldClass} value={previewWorkflow} onChange={event => {setPreviewWorkflow(event.target.value);setPromptPreview(null);}}><option value="Moss Image FinalCut Universal FP8">FinalCut</option><option value="HyperMoss Lush Turbo int8 V1">HyperMoss</option></select></label>}
              <button className={buttonClass} onClick={() => {const dna=JSON.parse(JSON.stringify(DEFAULT_DNA));dna[sectionKey]={...dna[sectionKey],[fieldKey]:selectedField.type==='chips_multi'?[option.value]:option.value};setPromptPreview({value:option.value,...compileModelPrompts({dna,promptStyle:previewStyle,workflowName:previewStyle==='moss'?previewWorkflow:'',workflowKind:'image',promptCatalog:draft})});}}>Preview compiled prompt</button><button className={buttonClass} onClick={() => {const dna=JSON.parse(JSON.stringify(DEFAULT_DNA));dna[sectionKey]={...dna[sectionKey],[fieldKey]:selectedField.type==='chips_multi'?[option.value]:option.value};setPromptPreview({value:option.value,...compileModelPrompts({dna,promptStyle:previewStyle,workflowName:previewStyle==='moss'?previewWorkflow:'',workflowKind:'image',promptFormat:'compact',promptCatalog:draft})});}}>Preview compact prompt</button></div>
              {promptPreview?.value===option.value && <details open className="rounded-lg border hairline p-3"><summary className="text-sm text-cyan-200">Compiled prompt preview</summary><p className="my-2 text-xs text-zinc-400">Uses a default character and your draft library. Other selections and model-specific priorities can change the final wording.</p><textarea aria-label="Compiled positive preview" className={fieldClass} rows={5} readOnly value={promptPreview.positive}/>{promptPreview.negative && <textarea aria-label="Compiled negative preview" className={fieldClass} rows={3} readOnly value={promptPreview.negative}/>}</details>}
              <div className="flex gap-2"><button className={buttonClass} disabled={!option.label.trim()} onClick={() => assist(option)}>Improve keywords with {provider}</button><button className={buttonClass} disabled={!option.label.trim() || busy} onClick={() => assist(option,'short')}>Suggest compact wording with {provider}</button><button className={buttonClass} onClick={() => changeField({...selectedField,options:selectedField.options.filter(item => item.value!==option.value)})}>Remove choice</button></div>
            </div>)}
            <BulkChoiceEditor key={`${sectionKey}-${fieldKey}`} field={selectedField} getKeywords={defaultKeywords}
              onApply={options => {changeField({...selectedField,options});setFilter('');setMessage('Batch applied to draft. Save library to use these changes.');}} />
            <button className={buttonClass} onClick={() => {const value=newCatalogKey();changeField({...selectedField,options:[...selectedField.options,{value,label:'New choice',keywords:'',group:''}]});setOptionKey(value);setBrowseLevel('choice');setFilter('');}}>Add choice</button>
          </> : <p className="text-xs text-zinc-400">This built-in control keeps its existing behavior and range. You can rename it here.</p>}
        </div>}
      </section>
    </fieldset>
    <details className="pane p-4"><summary className="cursor-pointer font-semibold">Prompt rules &amp; restrictions</summary>
    <fieldset disabled={busy} className="mt-3 space-y-3" aria-label="Prompt rules">
      <h2 className="font-semibold">Your prompt rules & restrictions</h2>
      <p className="text-xs text-zinc-400">Write requirements or things to avoid, then toggle each rule on or off. These apply to new compiled builder prompts and freeform generations. Negative rules only affect workflows that use negative conditioning.</p>
      {(draft.rules || []).map(rule => <div key={rule.key} className="space-y-2 rounded-lg border hairline p-3">
        <label className="flex items-center gap-2"><input aria-label={`Enable rule ${rule.key}`} type="checkbox" checked={rule.enabled} onChange={event => {setDraft({...draft,rules:draft.rules.map(item => item.key===rule.key?{...item,enabled:event.target.checked}:item)});setMessage('');}}/>Enabled</label>
        <label className="block">Rule name<input aria-label={`Rule name ${rule.key}`} className={fieldClass} value={rule.label} onChange={event => {setDraft({...draft,rules:draft.rules.map(item => item.key===rule.key?{...item,label:event.target.value}:item)});setMessage('');}}/></label>
        <label className="block">Rule wording<textarea aria-label={`Rule wording ${rule.key}`} className={fieldClass} value={rule.text} onChange={event => {setDraft({...draft,rules:draft.rules.map(item => item.key===rule.key?{...item,text:event.target.value}:item)});setMessage('');}}/></label>
        <div className="grid grid-cols-2 gap-2"><label>Prompt placement<select aria-label={`Rule placement ${rule.key}`} className={fieldClass} value={rule.kind} onChange={event => setDraft({...draft,rules:draft.rules.map(item => item.key===rule.key?{...item,kind:event.target.value}:item)})}><option value="positive">Positive · requirements</option><option value="negative">Negative · things to avoid</option></select></label>
        <label>Apply to<select aria-label={`Rule scope ${rule.key}`} className={fieldClass} value={rule.scope} onChange={event => setDraft({...draft,rules:draft.rules.map(item => item.key===rule.key?{...item,scope:event.target.value}:item)})}>{[['all','All generation types'],['image','Text to image'],['edit','Image editing'],['video','Image to video'],['text_video','Text to video']].map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select></label></div>
        <button className={buttonClass} onClick={() => setDraft({...draft,rules:draft.rules.filter(item => item.key!==rule.key)})}>Remove rule</button>
      </div>)}
      <button className={buttonClass} onClick={() => {setDraft({...draft,rules:[...(draft.rules || []),{key:newCatalogKey(),label:'New rule',text:'',kind:'positive',scope:'all',enabled:true}]});setMessage('');}}>Add rule</button>
    </fieldset></details>

  </div>;
}
