import {useEffect,useMemo,useState} from 'react';
import {endpoints} from '@/lib/api';
import {expandPrompt} from '@/lib/promptMap';
import {studioFeatureSection} from '@/lib/studioFeatures';
import {analyzeScenarioPrompt} from '@/lib/scenarioPromptAnalysis';
import {newCatalogKey} from '@/lib/promptCatalog';

const SCENARIO_DETAIL_FIELDS = [
  {section:'physique',field:'body_type',group:'Character'},
  {section:'hair',field:'style',group:'Character'},
  {section:'wardrobe',field:'outfit_preset',group:'Clothing'},
  {section:'wardrobe',field:'outfit_set',group:'Clothing'},
  {section:'wardrobe',field:'garment_color',group:'Clothing'},
  {section:'wardrobe',field:'top',group:'Clothing'},
  {section:'wardrobe',field:'bottom',group:'Clothing'},
  {section:'wardrobe',field:'underwear',group:'Clothing'},
  {section:'wardrobe',field:'footwear',group:'Shoes'},
  {section:'wardrobe',field:'heel_type',group:'Shoes'},
  {section:'wardrobe',field:'hosiery_type',group:'Stockings'},
  {section:'wardrobe',field:'hosiery_color',group:'Stockings'},
  {section:'wardrobe',field:'hosiery_pattern',group:'Stockings'},
  {section:'pose',field:'action',group:'Pose'},
  {section:'pose',field:'hands',group:'Pose'},
  {section:'pose',field:'body_language',group:'Pose'},
  {section:'pose',field:'angle',group:'Pose'},
  {section:'pose',field:'distance',group:'View & framing',scope:'shared'},
  {section:'pose',field:'focus',group:'View & framing',scope:'shared'},
  {section:'shared_poses',field:'two_people',group:'View & framing',scope:'shared'},
  {section:'shared_poses',field:'group',group:'View & framing',scope:'shared'},
  {section:'camera',field:'angle',group:'Camera',scope:'shared'},
  {section:'camera',field:'lens',group:'Camera',scope:'shared'},
  {section:'camera',field:'aperture',group:'Camera',scope:'shared'},
  {section:'camera',field:'aspect_ratio',group:'Camera',scope:'shared'},
  {section:'scene',field:'environment',group:'Scene',scope:'shared'},
  {section:'scene',field:'indoor_outdoor',group:'Scene',scope:'shared'},
  {section:'scene',field:'era',group:'Scene',scope:'shared'},
  {section:'lighting',field:'source',group:'Lighting',scope:'shared'},
  {section:'lighting',field:'color_temp',group:'Lighting',scope:'shared'},
  {section:'lighting',field:'direction',group:'Lighting',scope:'shared'},
  {section:'lighting',field:'style',group:'Lighting',scope:'shared'},
  {section:'lighting',field:'mood',group:'Lighting',scope:'shared'},
  {section:'style',field:'render',group:'Visual style',scope:'shared'},
  {section:'style',field:'film_grain',group:'Visual style',scope:'shared'},
  {section:'style',field:'artistic_tone',group:'Visual style',scope:'shared'},
];
function scenarioFieldSpec(section,key,catalog){return studioFeatureSection(section)?.fields.find(field=>field.key===key)||catalog?.sections?.find(item=>item.key===section)?.fields?.find(field=>field.key===key);}
function scenarioFieldLabel(section,key,catalog){
  const spec=scenarioFieldSpec(section,key,catalog);
  return catalog.sections?.find(item=>item.key===section)?.fields?.find(item=>item.key===key)?.label || spec?.label || key;
}
function scenarioFieldOptions(section,key,catalog){
  const spec=scenarioFieldSpec(section,key);
  const savedSection=catalog.sections?.find(item=>item.key===section);
  const savedField=savedSection?.fields?.find(item=>item.key===key);
  let entries;
  if(savedSection?.exact_fields)entries=savedField?.options || [];
  else if(savedField?.options)entries=savedField.options;
  else entries=spec?.groups?.length
    ? spec.groups.flatMap(group=>group.options.map(value=>({value,label:spec.optionLabels?.[value]||value,keywords:'',group:group.name})))
    : (spec?.options||[]).map(value=>({value,label:spec.optionLabels?.[value]||value,keywords:'',group:''}));
  return entries.map(entry=>{
    const value=typeof entry==='string'?entry:entry.value;
    const label=typeof entry==='string'?(spec?.optionLabels?.[value]||value):(entry.label||value);
    const custom=String(value).startsWith('custom_');
    const prompt=(typeof entry==='object'&&entry.keywords?.trim()) || (custom?label:expandPrompt(section,key,value));
    return {value,label,group:typeof entry==='string'?'':entry.group||'',prompt};
  }).filter(option=>option.value);
}
function parentOf(folder){return folder?.parent_id || '';}
function getFolderPath(folders,id){
  const parts=[];let current=folders.find(folder=>folder.id===id);let guard=0;
  while(current&&guard++<30){parts.unshift(current.name);current=folders.find(folder=>folder.id===current.parent_id);}
  return parts.join(' / ') || 'My scenarios';
}

export default function ScenarioFileExplorer({ideas:initialIdeas=[],onIdeasChange=()=>{},onLoadIdea=()=>{},onClose=()=>{}}){
  const [folders,setFolders]=useState([]),[ideas,setIdeas]=useState(initialIdeas),[currentFolderId,setCurrentFolderId]=useState('');
  const [promptCatalog,setPromptCatalog]=useState({sections:[]});
  const [selectedId,setSelectedId]=useState(''),[editor,setEditor]=useState(null),[query,setQuery]=useState('');
  const [context,setContext]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const [collapsedFolders,setCollapsedFolders]=useState({});
  const [scenarioAnalysis,setScenarioAnalysis]=useState(null),[activePersonIndex,setActivePersonIndex]=useState(0),[selectedSuggestions,setSelectedSuggestions]=useState({});
  const [veniceChange,setVeniceChange]=useState(''),[veniceSuggestion,setVeniceSuggestion]=useState(''),[veniceBusy,setVeniceBusy]=useState(false),[veniceError,setVeniceError]=useState('');
  useEffect(()=>{setIdeas(initialIdeas);},[initialIdeas]);
  useEffect(()=>{let active=true;endpoints.settings().then(settings=>{if(active&&Array.isArray(settings?.prompt_catalog?.sections))setPromptCatalog(settings.prompt_catalog);}).catch(()=>{});return()=>{active=false;};},[]);
  useEffect(()=>{let active=true;endpoints.listImageIdeaFolders().then(result=>{if(active)setFolders(result||[]);}).catch(e=>{if(active)setError(e?.response?.data?.detail||e.message||'Could not load folders.');});return()=>{active=false;};},[]);
  const children=useMemo(()=>folders.filter(folder=>parentOf(folder)===currentFolderId),[folders,currentFolderId]);
  const files=useMemo(()=>ideas.filter(idea=>(idea.folder_id||'')===currentFolderId).filter(idea=>!query||[idea.name,idea.description,...(idea.tags||[])].join(' ').toLowerCase().includes(query.toLowerCase())),[ideas,currentFolderId,query]);
  const visibleFolders=useMemo(()=>children.filter(folder=>!query||folder.name.toLowerCase().includes(query.toLowerCase())),[children,query]);
  const currentFolder=folders.find(folder=>folder.id===currentFolderId);
  const childCount=id=>ideas.filter(idea=>idea.folder_id===id).length+folders.filter(folder=>folder.parent_id===id).length;
  function saveIdeas(next){setIdeas(next);onIdeasChange(next);}
  function renderFolder(folder,depth=0){
    const nested=folders.filter(item=>item.parent_id===folder.id),collapsed=!!collapsedFolders[folder.id];
    return <div className="cs-file-tree-node" key={folder.id}>
      <div className="cs-file-tree-line" style={{'--tree-depth':depth}}>
        {nested.length>0?<button type="button" className="cs-file-tree-toggle" aria-label={collapsed?'Expand folder':'Collapse folder'} onClick={()=>setCollapsedFolders(current=>({...current,[folder.id]:!current[folder.id]}))}>{collapsed?'›':'⌄'}</button>:<span className="cs-file-tree-spacer"/>}
        <button type="button" className={'cs-file-tree-item '+(currentFolderId===folder.id?'is-active':'')} onClick={()=>{setCurrentFolderId(folder.id);setSelectedId('');setEditor(null);}} onContextMenu={event=>{event.preventDefault();event.stopPropagation();setContext({x:event.clientX,y:event.clientY,item:{type:'folder',...folder}});}}>
          <span>📁 {folder.name}</span><small>{childCount(folder.id)}</small>
        </button>
        <button type="button" className="cs-file-tree-more" aria-label={'Options for '+folder.name} onClick={event=>openContext(event,{type:'folder',...folder})}>⋮</button>
      </div>
      {!collapsed&&nested.map(item=>renderFolder(item,depth+1))}
    </div>;
  }
  function openContext(event,item=null){event.preventDefault();event.stopPropagation();setContext({x:event.clientX,y:event.clientY,item});}
  async function refreshFolders(){const result=await endpoints.listImageIdeaFolders();setFolders(result||[]);}
  async function newFolder(parentId=currentFolderId){
    const name=window.prompt('New folder name');if(!name?.trim())return;
    setBusy(true);setError('');
    try{const folder=await endpoints.createImageIdeaFolder({name:name.trim(),parent_id:parentId||null});await refreshFolders();setCollapsedFolders(current=>({...current,[parentId]:false}));setCurrentFolderId(folder.id);setSelectedId(folder.id);}
    catch(e){setError(e?.response?.data?.detail||e.message||'Could not create folder.');}
    finally{setBusy(false);setContext(null);}
  }
  async function renameFolder(folder){
    const name=window.prompt('Rename folder',folder.name);if(!name?.trim()||name.trim()===folder.name)return;
    setBusy(true);setError('');
    try{await endpoints.renameImageIdeaFolder(folder.id,{name:name.trim()});await refreshFolders();}
    catch(e){setError(e?.response?.data?.detail||e.message||'Could not rename folder.');}
    finally{setBusy(false);setContext(null);}
  }
  async function deleteFolder(folder){
    if(!window.confirm('Delete the empty folder “'+folder.name+'”?'))return;
    setBusy(true);setError('');
    try{await endpoints.deleteImageIdeaFolder(folder.id);await refreshFolders();if(currentFolderId===folder.id)setCurrentFolderId(parentOf(folder));}
    catch(e){setError(e?.response?.data?.detail||e.message||'Move its contents before deleting this folder.');}
    finally{setBusy(false);setContext(null);}
  }
  function newScenario(folderId=currentFolderId){setScenarioAnalysis(null);setActivePersonIndex(0);setSelectedSuggestions({});setEditor({id:'',name:'Untitled scenario',description:'',folder_id:folderId,cast_category:'Uncategorized',tags:[],count:1,shape:'Portrait',scene_name:'Use current scene',negative_prompt:'',selected_lora:{},scene_overrides:{},workflow_id:'',workflow_name:'',seed:null});setSelectedId('');}
  async function askVeniceToRevise(){
    if(!veniceChange.trim()){setVeniceError('Describe the small change you want Venice to make.');return;}
    setVeniceBusy(true);setVeniceError('');setVeniceSuggestion('');
    try{
      const result=await endpoints.aiEditSavedImageIdeaVenice(editor.description||'',veniceChange.trim(),editor.workflow_name||'');
      const revised=String(result?.positive||'').trim();
      if(!revised)throw new Error('Venice returned an empty revision.');
      setVeniceSuggestion(revised);
    }catch(e){setVeniceError(e?.response?.data?.detail||e.message||'Venice could not revise this scenario.');}
    finally{setVeniceBusy(false);}
  }
  function analyzeCurrentScenario(){
    const analysis=analyzeScenarioPrompt({text:editor?.description||'',folderName:getFolderPath(folders,editor?.folder_id||''),category:editor?.cast_category||'',fields:SCENARIO_DETAIL_FIELDS.map(item=>({section:item.section,field:item.field,label:scenarioFieldLabel(item.section,item.field,promptCatalog),scope:item.scope||'person',options:scenarioFieldOptions(item.section,item.field,promptCatalog)}))});
    const scene_overrides={...(editor.scene_overrides||{})};
    const people=Array.from({length:analysis.count},(_,index)=>scene_overrides.people?.[index]||{id:String.fromCharCode(97+index),label:'Person '+String.fromCharCode(65+index),details:{}});
    const shared={...(scene_overrides.shared||{})};for(const match of analysis.matches){const detail={value:match.option.value,label:match.option.label,prompt:match.option.prompt};if(match.scope==='shared')shared[match.key]=detail;else if(people[match.personIndex])people[match.personIndex].details[match.key]=detail;}scene_overrides.shared=shared;
    scene_overrides.person_count=analysis.count;scene_overrides.people=people;scene_overrides.analysis={actions:analysis.actions,countConfidence:analysis.countConfidence};
    setEditor({...editor,count:analysis.count,scene_overrides});setScenarioAnalysis(analysis);setActivePersonIndex(0);setSelectedSuggestions({});
  }
  async function analyzeScenarioWithAI(){
    if(!editor?.description?.trim()){setError('Add scenario text before running AI analysis.');return;}
    setBusy(true);setError('');
    try{
      const fields=SCENARIO_DETAIL_FIELDS.map(item=>({section:item.section,field:item.field,label:scenarioFieldLabel(item.section,item.field,promptCatalog),scope:item.scope||'person',options:scenarioFieldOptions(item.section,item.field,promptCatalog)}));
      const analysis=await endpoints.aiAnalyzeScenarioPrompt({text:editor.description,folder_name:getFolderPath(folders,editor.folder_id||''),cast_category:editor.cast_category||'',fields});
      const countHint=analyzeScenarioPrompt({text:editor.description,folderName:getFolderPath(folders,editor.folder_id||''),category:editor.cast_category||'',fields});if(countHint.countConfidence==='explicit')analysis.count=countHint.count;
      const scene_overrides={...(editor.scene_overrides||{})};
      const people=Array.from({length:analysis.count},(_,index)=>{const prior=scene_overrides.people?.[index],detected=analysis.people?.[index];return {...(prior||{}),id:prior?.id||String.fromCharCode(97+index),label:detected?.label||prior?.label||'Person '+String.fromCharCode(65+index),details:{...(prior?.details||{})}};});
      const shared={...(scene_overrides.shared||{})};for(const match of analysis.matches||[])if(match.key&&match.option){const detail={value:match.option.value,label:match.option.label,prompt:match.option.prompt};if(match.scope==='shared')shared[match.key]=detail;else if(people[match.personIndex])people[match.personIndex].details[match.key]=detail;}scene_overrides.shared=shared;
      scene_overrides.person_count=analysis.count;scene_overrides.people=people;scene_overrides.analysis={actions:analysis.actions,countConfidence:analysis.countConfidence,provider:analysis.model};
      setEditor({...editor,count:analysis.count,scene_overrides});setScenarioAnalysis({...analysis,source:'AI'});setActivePersonIndex(0);setSelectedSuggestions({});
    }catch(e){setError(e?.response?.data?.detail||e.message||'AI scenario analysis failed. The rules based analyzer is still available.');}
    finally{setBusy(false);}
  }
  async function addSelectedScenarioPrompts(){
    const picked=(scenarioAnalysis?.suggestions||[]).filter((_,index)=>selectedSuggestions[index]);if(!picked.length)return;
    setBusy(true);setError('');
    try{const settings=await endpoints.settings(),catalog=JSON.parse(JSON.stringify(settings?.prompt_catalog||promptCatalog||{sections:[]}));
      const scene_overrides={...(editor.scene_overrides||{})},people=[...(scene_overrides.people||[])];
      for(const item of picked){const targetIndex=Number.isInteger(item.personIndex)?item.personIndex:activePersonIndex;const profile={...(people[targetIndex]||{id:String.fromCharCode(97+targetIndex),label:'Person '+String.fromCharCode(65+targetIndex),details:{}})},details={...(people[targetIndex]?.details||{})},shared={...(scene_overrides.shared||{})};const section=catalog.sections.find(entry=>entry.key===item.section),field=section?.fields?.find(entry=>entry.key===item.field);if(!field){throw new Error('Prompt Library field '+item.section+'.'+item.field+' was not found.');}field.options=Array.isArray(field.options)?field.options:[];let option=field.options.find(entry=>String(typeof entry==='string'?entry:entry.label||entry.value).toLowerCase()===item.label.toLowerCase());if(!option){option={value:newCatalogKey(),label:item.label,keywords:item.keywords,group:'From scenarios'};field.options.push(option);}const value=typeof option==='string'?option:option.value;const detail={value,label:item.label,prompt:item.keywords};if(item.scope==='shared')shared[item.section+'.'+item.field]=detail;else{details[item.section+'.'+item.field]=detail;profile.details=details;people[targetIndex]=profile;}scene_overrides.shared=shared;}
      scene_overrides.people=people;scene_overrides.person_count=people.length;
      await endpoints.updateSettings({prompt_catalog:catalog});setPromptCatalog(catalog);setEditor({...editor,scene_overrides});setSelectedSuggestions({});setError('Selected scenario details were added to the Prompt Library and applied to '+profile.label+'. Save the scenario to keep both changes.');
    }catch(e){setError(e?.response?.data?.detail||e.message||'Could not update the Prompt Library.');}finally{setBusy(false);}
  }
  async function saveAndOpenScenario(){
    const saved=await saveScenario();
    if(saved)onLoadIdea(saved);
  }
  async function saveScenario(){
    if(!editor?.name.trim()){setError('Give the scenario a name.');return null;}
    setBusy(true);setError('');
    try{
      const saved=editor.id?await endpoints.updateImageIdea(editor.id,editor):await endpoints.createImageIdea(editor);
      const next=[saved,...ideas.filter(item=>item.id!==saved.id)];saveIdeas(next);setEditor(saved);setSelectedId(saved.id);return saved;
    }catch(e){setError(e?.response?.data?.detail||e.message||'Could not save scenario.');return null;}
    finally{setBusy(false);}
  }
  async function renameScenario(idea){
    const name=window.prompt('Rename scenario file',idea.name);if(!name?.trim()||name.trim()===idea.name)return;
    setBusy(true);setError('');
    try{const updated=await endpoints.updateImageIdea(idea.id,{...idea,name:name.trim()});saveIdeas(ideas.map(item=>item.id===updated.id?updated:item));}
    catch(e){setError(e?.response?.data?.detail||e.message||'Could not rename scenario.');}
    finally{setBusy(false);setContext(null);}
  }
  async function deleteScenario(idea){
    if(!window.confirm('Delete scenario file “'+idea.name+'”?'))return;
    setBusy(true);setError('');
    try{await endpoints.deleteImageIdea(idea.id);saveIdeas(ideas.filter(item=>item.id!==idea.id));if(editor?.id===idea.id)setEditor(null);setSelectedId('');}
    catch(e){setError(e?.response?.data?.detail||e.message||'Could not delete scenario.');}
    finally{setBusy(false);setContext(null);}
  }
  const selected=ideas.find(idea=>idea.id===selectedId);
  const selectedFolder=folders.find(folder=>folder.id===selectedId);
  const composedScenarioPrompt=editor?[
    String(editor.description||'').trim(),
    ...SCENARIO_DETAIL_FIELDS.filter(item=>item.scope==='shared').map(item=>{const key=item.section+'.'+item.field,saved=editor.scene_overrides?.shared?.[key];const value=typeof saved==='object'&&saved!==null?(saved.prompt||saved.value||''):saved;return String(value||'').trim()?scenarioFieldLabel(item.section,item.field,promptCatalog)+': '+value+'.':'';}),
    ...(editor.scene_overrides?.people||[]).flatMap(person=>SCENARIO_DETAIL_FIELDS.map(item=>{const key=item.section+'.'+item.field,saved=person.details?.[key];const value=typeof saved==='object'&&saved!==null?(saved.prompt||saved.value||''):saved;return String(value||'').trim()?person.label+' · '+scenarioFieldLabel(item.section,item.field,promptCatalog)+': '+value+'.':'';})),
    ...SCENARIO_DETAIL_FIELDS.map(item=>{const key=item.section+'.'+item.field,saved=editor.scene_overrides?.[key];const value=typeof saved==='object'&&saved!==null?(saved.prompt||saved.value||''):saved;return String(value||'').trim()?scenarioFieldLabel(item.section,item.field,promptCatalog)+': '+value+'.':'';})
  ].filter(Boolean).join(' '):'';
  return <div className="cs-scenario-explorer" onClick={()=>{if(context)setContext(null);}}>
    <aside className="cs-scenario-tree" onContextMenu={event=>openContext(event,null)}>
      <div className="cs-file-explorer-title"><strong>Folders</strong><button type="button" disabled={busy} onClick={()=>newFolder('')} title="Create top-level folder">＋</button></div>
      <button type="button" className={'cs-file-tree-item '+(!currentFolderId?'is-active':'')} onClick={()=>{setCurrentFolderId('');setEditor(null);setSelectedId('');}}><span>🗂️ My scenarios</span><small>{ideas.length}</small></button>
      {folders.filter(folder=>!folder.parent_id).map(folder=>renderFolder(folder))}
      <p className="cs-note">Right-click a folder to add a subfolder, rename it, or remove an empty folder.</p>
    </aside>
    <section className="cs-scenario-files" onContextMenu={event=>openContext(event,null)}>
      <header className="cs-file-explorer-toolbar"><div className="cs-file-breadcrumb"><button type="button" onClick={()=>{setCurrentFolderId('');setEditor(null);}}>My scenarios</button>{currentFolderId&&<><span>›</span><span>{getFolderPath(folders,currentFolderId)}</span></>}</div><input type="search" value={query} onChange={event=>setQuery(event.target.value)} placeholder="Search scenario files…"/><button type="button" disabled={busy} onClick={()=>newFolder(currentFolderId)}>＋ Folder</button><button type="button" onClick={newScenario}>＋ Scenario</button><button type="button" onClick={onClose}>Close</button></header>
      {error&&<p className="cs-error" role="alert">{error}</p>}
      {editor?<div className="cs-scenario-notepad">
        <div className="cs-notepad-title"><span>📝 Scenario document</span><button type="button" onClick={()=>setEditor(null)}>Close document</button></div>
        <label>File name<input value={editor.name} maxLength={80} onChange={event=>setEditor({...editor,name:event.target.value})}/></label>
        <label>Save in<select value={editor.folder_id||''} onChange={event=>setEditor({...editor,folder_id:event.target.value})}><option value="">My scenarios (root)</option>{folders.map(folder=><option key={folder.id} value={folder.id}>{getFolderPath(folders,folder.id)}</option>)}</select></label>
        <label className="cs-notepad-prompt-label">Scenario prompt<textarea autoFocus value={editor.description||''} maxLength={12000} placeholder="Write the scene you want to recreate…" onChange={event=>setEditor({...editor,description:event.target.value})}/></label>
        <section className="mt-4 rounded-xl border border-cyan-500/25 bg-cyan-500/[0.04] p-3">
          <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="text-sm font-semibold text-cyan-100">Scenario analyzer</h3><p className="mt-1 text-xs text-zinc-400">Use a rules scan for exact matches, or AI analysis for varied wording. AI uses Ultra Studio’s configured provider; Ollama runs locally when selected in Settings.</p></div><div className="flex flex-wrap gap-2"><button type="button" disabled={busy} onClick={analyzeCurrentScenario}>Rules scan</button><button type="button" disabled={busy} onClick={analyzeScenarioWithAI}>{busy?"Analyzing…":"AI analyze"}</button></div></div>
          {scenarioAnalysis&&<div className="mt-3 space-y-3">
            <label className="block text-xs text-zinc-300">People in scenario<select value={editor.scene_overrides?.person_count||scenarioAnalysis.count} onChange={event=>{const count=Number(event.target.value),people=Array.from({length:count},(_,index)=>editor.scene_overrides?.people?.[index]||{id:String.fromCharCode(97+index),label:"Person "+String.fromCharCode(65+index),details:{}});setEditor({...editor,count,scene_overrides:{...(editor.scene_overrides||{}),person_count:count,people}});setScenarioAnalysis({...scenarioAnalysis,count});setActivePersonIndex(Math.min(activePersonIndex,count-1));}} className="ml-2 rounded-lg border hairline bg-elevated px-3 py-2">{Array.from({length:6},(_,index)=><option key={index+1} value={index+1}>{index+1} {index===0?"person":"people"}</option>)}</select><span className="ml-2 text-zinc-500">Detected {scenarioAnalysis.count} ({scenarioAnalysis.countConfidence})</span></label>
            <div className="flex flex-wrap gap-2">{(editor.scene_overrides?.people||[]).map((person,index)=><button type="button" key={person.id||index} onClick={()=>setActivePersonIndex(index)} className={activePersonIndex===index?"rounded-md bg-cyan-500/20 px-3 py-2 text-sm text-cyan-100":"rounded-md bg-black/20 px-3 py-2 text-sm text-zinc-300"}>{person.label||"Person "+String.fromCharCode(65+index)}</button>)}</div>
            <p className="text-xs text-zinc-400">{scenarioAnalysis.matches.length} matches applied ({scenarioAnalysis.source||'rules'}) · {scenarioAnalysis.ambiguous.length} need review · {scenarioAnalysis.suggestions.length} possible library additions</p>
            {!!scenarioAnalysis.ambiguous.length&&<div className="rounded-lg bg-amber-500/10 p-2 text-xs text-amber-100">{scenarioAnalysis.ambiguous.slice(0,8).map((item,index)=><p key={index}>{item.label}: “{item.option?.label||item.detail||'Unclear detail'}” — assign this detail to a person using the tabs below.</p>)}</div>}
            {!!scenarioAnalysis.suggestions.length&&<div className="space-y-2 rounded-lg bg-black/20 p-2"><strong className="text-xs text-violet-200">Review possible Prompt Library additions</strong>{scenarioAnalysis.suggestions.map((item,index)=><label key={index} className="flex items-start gap-2 text-xs text-zinc-300"><input type="checkbox" checked={!!selectedSuggestions[index]} onChange={event=>setSelectedSuggestions({...selectedSuggestions,[index]:event.target.checked})}/><span>{item.fieldLabel}: {item.label}{Number.isInteger(item.personIndex)?' · '+(scenarioAnalysis.people?.[item.personIndex]?.label||'Person '+String.fromCharCode(65+item.personIndex)):''} <small className="text-zinc-500">→ {item.section}.{item.field}</small></span></label>)}<button type="button" disabled={busy||!Object.values(selectedSuggestions).some(Boolean)} onClick={addSelectedScenarioPrompts}>{busy?"Saving…":"Add selected to Prompt Library"}</button></div>}
            {!!scenarioAnalysis.actions.length&&<p className="text-xs text-zinc-400">Scene/action cues: {scenarioAnalysis.actions.join(" ")}</p>}
          </div>}
        </section>
        <details open className="mt-4 rounded-xl border hairline p-3">
          <summary className="cursor-pointer text-sm font-semibold text-cyan-200">Customize character and outfit</summary>
          <p className="mt-2 text-xs text-zinc-400">Choose a person tab first. These choices are saved separately for each person and applied when the scenario opens in Create.</p>
          {['Character','Clothing','Shoes','Stockings','Pose'].map(group=><section key={group} className="mt-4">
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-400">{group}</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              {SCENARIO_DETAIL_FIELDS.filter(item=>item.group===group&&item.scope!=='shared').map(item=>{
                const spec=scenarioFieldSpec(item.section,item.field,promptCatalog);
                if(!spec)return null;
                const key=item.section+'.'+item.field;
                const options=scenarioFieldOptions(item.section,item.field,promptCatalog);
                const saved=editor.scene_overrides?.people?.[activePersonIndex]?.details?.[key]||editor.scene_overrides?.[key];
                const value=typeof saved==='object'&&saved!==null?saved.value:(saved||'');
                const groups=[...new Set(options.map(option=>option.group||'Choices'))];
                return <label key={key} className="block text-xs text-zinc-300">{scenarioFieldLabel(item.section,item.field,promptCatalog)}
                  <select value={value} onChange={event=>{
                    const scene_overrides={...(editor.scene_overrides||{})},people=[...(scene_overrides.people||[])],index=activePersonIndex;
                    const profile={...(people[index]||{id:String.fromCharCode(97+index),label:'Person '+String.fromCharCode(65+index),details:{}})},details={...(people[index]?.details||{})},option=options.find(item=>item.value===event.target.value);
                    if(option)details[key]={value:option.value,label:option.label,prompt:option.prompt};else delete details[key];
                    profile.details=details;people[index]=profile;scene_overrides.people=people;scene_overrides.person_count=people.length;
                    setEditor({...editor,scene_overrides});
                  }} className="mt-1 min-h-11 w-full rounded-lg border hairline bg-elevated px-3 py-2 text-sm text-zinc-100">
                    <option value="">Use prompt description</option>
                    {groups.map((name,index)=><optgroup key={name||index} label={name}>
                      {options.filter(option=>(option.group||'Choices')===name).map(option=><option key={option.value} value={option.value}>{option.label}</option>)}
                    </optgroup>)}
                  </select>
                </label>;
              })}
            </div>

          </section>)}
          <section className="mt-5 border-t border-white/10 pt-4">
            <h3 className="text-sm font-semibold text-cyan-100">Shared scene, pose, and camera</h3><p className="mt-1 text-xs text-zinc-400">These choices apply to the whole image. Individual pose and body language are set above for each person.</p>
            {["View & framing","Camera","Scene","Lighting","Visual style"].map(group=><section key={group} className="mt-4"><h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-400">{group}</h4><div className="grid gap-3 sm:grid-cols-2">{SCENARIO_DETAIL_FIELDS.filter(item=>item.group===group&&item.scope==="shared").map(item=>{const spec=scenarioFieldSpec(item.section,item.field);if(!spec)return null;const key=item.section+"."+item.field,options=scenarioFieldOptions(item.section,item.field,promptCatalog),saved=editor.scene_overrides?.shared?.[key],value=typeof saved==="object"&&saved!==null?saved.value:(saved||""),groups=[...new Set(options.map(option=>option.group||"Choices"))];return <label key={key} className="block text-xs text-zinc-300">{scenarioFieldLabel(item.section,item.field,promptCatalog)}<select value={value} onChange={event=>{const scene_overrides={...(editor.scene_overrides||{})},shared={...(scene_overrides.shared||{})},option=options.find(option=>option.value===event.target.value);if(option)shared[key]={value:option.value,label:option.label,prompt:option.prompt};else delete shared[key];scene_overrides.shared=shared;setEditor({...editor,scene_overrides});}} className="mt-1 min-h-11 w-full rounded-lg border hairline bg-elevated px-3 py-2 text-sm text-zinc-100"><option value="">Use scenario description</option>{groups.map((name,index)=><optgroup key={name||index} label={name}>{options.filter(option=>(option.group||"Choices")===name).map(option=><option key={option.value} value={option.value}>{option.label}</option>)}</optgroup>)}</select></label>;})}</div></section>) }
          </section>
        </details>
        <details open className="mt-4 rounded-xl border border-violet-500/25 bg-violet-500/[0.04] p-3">
          <summary className="cursor-pointer text-sm font-semibold text-violet-200">Combined scenario prompt preview</summary>
          <p className="mt-2 text-xs text-zinc-400">This is the scenario text combined with your Prompt Library selections. Save the scenario to keep the selections; opening it in Create sends this combined wording as the prompt.</p>
          <textarea aria-label="Combined scenario prompt preview" readOnly rows={8} value={composedScenarioPrompt} placeholder="Write the scenario above or choose details from the Prompt Library." className="mt-2 w-full resize-y rounded-lg border hairline bg-black/20 p-3 text-sm leading-relaxed text-zinc-100"/>
        </details>
        <section className="cs-notepad-venice">
          <strong>Make a small change with Venice</strong>
          <p>Describe only what you want changed. Review Venice’s revision before using it.</p>
          <textarea rows={2} maxLength={3000} value={veniceChange} placeholder="Change her outfit to a red sari; keep the same people, pose, and lighting." onChange={event=>setVeniceChange(event.target.value)}/>
          <div className="cs-notepad-actions"><button type="button" disabled={veniceBusy||busy} onClick={askVeniceToRevise}>{veniceBusy?'Asking Venice…':'Suggest a revision'}</button></div>
          {veniceError&&<p className="cs-error" role="alert">{veniceError}</p>}
          {veniceSuggestion&&<><label>Review Venice’s revised scenario<textarea rows={7} maxLength={12000} value={veniceSuggestion} onChange={event=>setVeniceSuggestion(event.target.value)}/></label><div className="cs-notepad-actions"><button type="button" onClick={()=>{setEditor(current=>({...current,description:veniceSuggestion}));setVeniceSuggestion('');setVeniceChange('');setVeniceError('');}}>Use this revision</button><button type="button" onClick={()=>setVeniceSuggestion('')}>Discard revision</button></div></>}
        </section>
        <div className="cs-notepad-actions"><button type="button" disabled={busy} onClick={saveScenario}>{busy?'Saving…':'Save scenario'}</button><button type="button" disabled={busy} onClick={saveAndOpenScenario}>{busy?'Saving…':'Save & open in Create'}</button><button type="button" onClick={()=>setEditor(null)}>Cancel</button></div>
      </div>:<div className="cs-file-listing">
        <div className="cs-file-listing-heading"><span>Name</span><span>Type</span><span>Modified</span></div>
        {visibleFolders.map(folder=><button type="button" key={folder.id} className="cs-file-listing-row" onClick={()=>setSelectedId(folder.id)} onDoubleClick={()=>{setCurrentFolderId(folder.id);setSelectedId('');}} onContextMenu={event=>openContext(event,{type:'folder',...folder})}><span>📁 {folder.name}</span><span>Folder</span><span>{childCount(folder.id)} items</span></button>)}
        {files.map(idea=><button type="button" key={idea.id} className={'cs-file-listing-row '+(selectedId===idea.id?'is-selected':'')} onClick={()=>setSelectedId(idea.id)} onDoubleClick={()=>{setScenarioAnalysis(null);setActivePersonIndex(0);setSelectedId(idea.id);setEditor({...idea});}} onContextMenu={event=>openContext(event,{type:'file',...idea})}><span>📄 {idea.name}</span><span>Scenario</span><span>{idea.updated_at?new Date(idea.updated_at).toLocaleDateString():'—'}</span></button>)}
        {!visibleFolders.length&&!files.length&&<p className="cs-note">This folder is empty. Right-click here to add a folder or scenario.</p>}
        {(selected||selectedFolder)&&<div className="cs-file-selection-bar"><span>Selected: {selected?.name || selectedFolder?.name}</span>{selectedFolder&&<button type="button" onClick={()=>{setCurrentFolderId(selectedFolder.id);setSelectedId('');}}>Open folder</button>}{selected&&<><button type="button" onClick={()=>{setScenarioAnalysis(null);setActivePersonIndex(0);setEditor({...selected});}}>Open / edit</button><button type="button" onClick={()=>onLoadIdea(selected)}>Open in Create</button></>}<button type="button" onClick={event=>openContext(event,selected?{type:'file',...selected}:{type:'folder',...selectedFolder})}>⋮ Options</button></div>}
      </div>}
    </section>
    {context&&<div className="cs-file-context-menu" style={{left:context.x,top:context.y}} onClick={event=>event.stopPropagation()}>
      <button type="button" onClick={()=>newFolder(context.item?.type==='folder'?context.item.id:currentFolderId)}>New folder</button>
      <button type="button" onClick={()=>newScenario(context.item?.type==='folder'?context.item.id:currentFolderId)}>New scenario</button>
      {context.item?.type==='folder'&&<><button type="button" onClick={()=>renameFolder(context.item)}>Rename folder</button><button type="button" onClick={()=>deleteFolder(context.item)}>Delete empty folder</button></>}
      {context.item?.type==='file'&&<><button type="button" onClick={()=>{setScenarioAnalysis(null);setActivePersonIndex(0);setEditor({...context.item});setContext(null);}}>Open</button><button type="button" onClick={()=>renameScenario(context.item)}>Rename</button><button type="button" onClick={()=>deleteScenario(context.item)}>Delete</button></>}
    </div>}
  </div>;
}
