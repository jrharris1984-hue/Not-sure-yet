import {useEffect,useMemo,useState} from 'react';
import {endpoints} from '@/lib/api';
import {SECTIONS} from '@/lib/dna';
import {expandPrompt} from '@/lib/promptMap';
import {studioFeatureSection} from '@/lib/studioFeatures';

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
];
function scenarioFieldSpec(section,key){return studioFeatureSection(section)?.fields.find(field=>field.key===key);}
function scenarioFieldOptions(spec){
  if(spec?.groups?.length)return spec.groups;
  return [{name:'',options:spec?.options||[]}];
}
function scenarioFieldSpec(section,key){return studioFeatureSection(section)?.fields.find(field=>field.key===key);}
function scenarioFieldLabel(section,key,catalog){
  const spec=scenarioFieldSpec(section,key);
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
  function newScenario(folderId=currentFolderId){setEditor({id:'',name:'Untitled scenario',description:'',folder_id:folderId,cast_category:'Uncategorized',tags:[],count:1,shape:'Portrait',scene_name:'Use current scene',negative_prompt:'',selected_lora:{},scene_overrides:{},workflow_id:'',workflow_name:'',seed:null});setSelectedId('');}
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
    ...SCENARIO_DETAIL_FIELDS.map(item=>{
      const key=item.section+'.'+item.field;
      const saved=editor.scene_overrides?.[key];
      const value=typeof saved==='object'&&saved!==null?(saved.prompt||saved.value||''):Array.isArray(saved)?saved.join(', '):saved;
      if(!String(value||'').trim())return '';
      return scenarioFieldLabel(item.section,item.field,promptCatalog)+': '+value+'.';
    })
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
        <details open className="mt-4 rounded-xl border hairline p-3">
          <summary className="cursor-pointer text-sm font-semibold text-cyan-200">Customize character and outfit</summary>
          <p className="mt-2 text-xs text-zinc-400">These selections stay with this scenario file and are applied when you open it in Create. Leave a choice blank to let the prompt or current setup decide.</p>
          {['Character','Clothing','Shoes','Stockings'].map(group=><section key={group} className="mt-4">
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-400">{group}</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              {SCENARIO_DETAIL_FIELDS.filter(item=>item.group===group).map(item=>{
                const spec=scenarioFieldSpec(item.section,item.field);
                if(!spec)return null;
                const key=item.section+'.'+item.field;
                const options=scenarioFieldOptions(item.section,item.field,promptCatalog);
                const saved=editor.scene_overrides?.[key];
                const value=typeof saved==='object'&&saved!==null?saved.value:(saved||'');
                const groups=[...new Set(options.map(option=>option.group||'Choices'))];
                return <label key={key} className="block text-xs text-zinc-300">{scenarioFieldLabel(item.section,item.field,promptCatalog)}
                  <select value={value} onChange={event=>{
                    const scene_overrides={...(editor.scene_overrides||{})};
                    const option=options.find(item=>item.value===event.target.value);
                    if(option)scene_overrides[key]={value:option.value,label:option.label,prompt:option.prompt};
                    else delete scene_overrides[key];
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
        {files.map(idea=><button type="button" key={idea.id} className={'cs-file-listing-row '+(selectedId===idea.id?'is-selected':'')} onClick={()=>setSelectedId(idea.id)} onDoubleClick={()=>{setSelectedId(idea.id);setEditor({...idea});}} onContextMenu={event=>openContext(event,{type:'file',...idea})}><span>📄 {idea.name}</span><span>Scenario</span><span>{idea.updated_at?new Date(idea.updated_at).toLocaleDateString():'—'}</span></button>)}
        {!visibleFolders.length&&!files.length&&<p className="cs-note">This folder is empty. Right-click here to add a folder or scenario.</p>}
        {(selected||selectedFolder)&&<div className="cs-file-selection-bar"><span>Selected: {selected?.name || selectedFolder?.name}</span>{selectedFolder&&<button type="button" onClick={()=>{setCurrentFolderId(selectedFolder.id);setSelectedId('');}}>Open folder</button>}{selected&&<><button type="button" onClick={()=>setEditor({...selected})}>Open / edit</button><button type="button" onClick={()=>onLoadIdea(selected)}>Open in Create</button></>}<button type="button" onClick={event=>openContext(event,selected?{type:'file',...selected}:{type:'folder',...selectedFolder})}>⋮ Options</button></div>}
      </div>}
    </section>
    {context&&<div className="cs-file-context-menu" style={{left:context.x,top:context.y}} onClick={event=>event.stopPropagation()}>
      <button type="button" onClick={()=>newFolder(context.item?.type==='folder'?context.item.id:currentFolderId)}>New folder</button>
      <button type="button" onClick={()=>newScenario(context.item?.type==='folder'?context.item.id:currentFolderId)}>New scenario</button>
      {context.item?.type==='folder'&&<><button type="button" onClick={()=>renameFolder(context.item)}>Rename folder</button><button type="button" onClick={()=>deleteFolder(context.item)}>Delete empty folder</button></>}
      {context.item?.type==='file'&&<><button type="button" onClick={()=>{setEditor({...context.item});setContext(null);}}>Open</button><button type="button" onClick={()=>renameScenario(context.item)}>Rename</button><button type="button" onClick={()=>deleteScenario(context.item)}>Delete</button></>}
    </div>}
  </div>;
}
