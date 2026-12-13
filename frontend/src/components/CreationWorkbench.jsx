import {Children,Fragment,isValidElement,useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {SlidersHorizontal,Shuffle,Image as Picture,ScanFace,ChevronDown,ChevronLeft,ChevronRight,Play} from 'lucide-react';
import useTabPreference from '@/hooks/useTabPreference';
import {useLocation} from 'react-router-dom';
import SettingFinder from './SettingFinder';
import './CreationWorkbench.css';

// Select the applicable workflow controls before mounting expensive library and preview panels.
export function workflowControls(nodes, kind) {
  return Children.toArray(nodes).flatMap(node=>{
    if(!isValidElement(node))return [];
    if(node.props['data-mobile-tools'])return node.props['data-mobile-tools']===kind?[node]:[];
    return node.type===Fragment || node.props['data-mobile-tools-container'] ? workflowControls(node.props.children,kind):[];
  });
}
const pages=[['design','Design',ScanFace],['random','Randomize',Shuffle],['output','Settings',SlidersHorizontal],['preview','Preview',Picture]];
const guidedPages=[['design','Customize',ScanFace],['review','Review',SlidersHorizontal],['preview','Results',Picture]];
export default function CreationWorkbench({compact=false,section,sections,stages,onSection,onFind,name,onName,onSave,onReset,saving,saveError,people,subjectSwitcher,subjectCount=1,expectedSubjectCount=1,editor,random,settings,preview,renderStatus,workflow,workflows=[],workflowId,onWorkflow,count,onGenerate,busy,issues,ready,mode,onMode,onDashboard,promptPositive='',promptNegative=''}) {
  const [saved,setPage]=useTabPreference('ultra:creation-workbench-page','design');
  const guided=mode!=='advanced';
  const visiblePages=guided?guidedPages:pages;
  const page=visiblePages.some(([key])=>key===saved)?saved:'design';
  useEffect(()=>{if(!guided && page==='review')setPage('design');},[guided,page,setPage]);
  const pane=useRef(null);
  // Keep each workspace at its beginning when changing tabs, including on phones.
  useEffect(()=>{if(pane.current)pane.current.scrollTop=0;},[page]);
  const location=useLocation();
  const [designView,setDesignView]=useState(()=>location.pathname.includes('/s/')?'editor':'dashboard');
  // Navigation-only session state: scoped to the creation route, never character DNA.
  const navigationKey='ultra:workbench-navigation:'+location.pathname.replace(/\/s\/[^/]+$/, '');
  const [categoryMemory,setCategoryMemory]=useState(()=>{
    try {
      const saved=JSON.parse(window.sessionStorage.getItem(navigationKey)||'{}');
      return {key:navigationKey,sections:saved&&typeof saved.sections==='object'&&!Array.isArray(saved.sections)?saved.sections:{}};
    } catch {return {key:navigationKey,sections:{}};}
  });
  const lastSectionByCategory=categoryMemory.key===navigationKey?categoryMemory.sections:{};
  const setLastSectionByCategory=useCallback(update=>setCategoryMemory(previous=>{
    const current=previous.key===navigationKey?previous.sections:{};
    const sections=typeof update==='function'?update(current):update;
    return previous.key===navigationKey && sections===current ? previous : {key:navigationKey,sections};
  }),[navigationKey]);
  useEffect(()=>{
    if(categoryMemory.key!==navigationKey)return;
    try {window.sessionStorage.setItem(navigationKey,JSON.stringify({sections:categoryMemory.sections}));}catch{/* Navigation persistence is optional. */}
  },[navigationKey,categoryMemory]);
  const [dashboardSearch,setDashboardSearch]=useState('');
  const [group,setGroup]=useState('Workflow');
  const [workflowOpen,setWorkflowOpen]=useState(false);
  const [workflowSearch,setWorkflowSearch]=useState('');
  const [desktopPreviewOpen,setDesktopPreviewOpen]=useState(false);
  const [generationStarted,setGenerationStarted]=useState(false);
  const [submittedRender,setSubmittedRender]=useState(false);
  const renderPhase=String(renderStatus||'').toLowerCase();
  const renderFailed=/fail|error|cancel|reject/.test(renderPhase);
  const renderFinished=/complete|success|finish|done/.test(renderPhase);
  const renderPending=busy||/queue|pending|run|process|generat|start/.test(renderPhase);
  const startGeneration=()=>{if(busy||!ready)return;setSubmittedRender(true);setGenerationStarted(true);setPage('preview');if(!compact)setDesktopPreviewOpen(true);onGenerate();};
  const [mobileCategoryOpen,setMobileCategoryOpen]=useState(false);
  const workflowMenu=useRef(null);
  const matchingWorkflows=workflows.filter(item=>(item.name || item.title || item.id || '').toLowerCase().includes(workflowSearch.toLowerCase()));
  const currentWorkflow=workflows.find(item=>item.id===workflowId);
  const [workflowFavorites,setWorkflowFavorites]=useState(()=>{
    try {
      const stored=JSON.parse(window.localStorage.getItem('ultra:favorite-generation-workflows')||'[]');
      return Array.isArray(stored)?stored.filter(id=>typeof id==='string'):[];
    } catch { return []; }
  });
  const [workflowFavoritesOnly,setWorkflowFavoritesOnly]=useState(false);
  useEffect(()=>{try{window.localStorage.setItem('ultra:favorite-generation-workflows',JSON.stringify(workflowFavorites));}catch{/* Storage unavailable; keep session favorites. */}},[workflowFavorites]);
  const displayedWorkflows=matchingWorkflows.filter(item=>!workflowFavoritesOnly||workflowFavorites.includes(item.id));
  useEffect(()=>{if(!workflowOpen)return;const onPointer=e=>{if(workflowMenu.current && !workflowMenu.current.contains(e.target))setWorkflowOpen(false);};document.addEventListener('pointerdown',onPointer);return()=>document.removeEventListener('pointerdown',onPointer);},[workflowOpen]);
  useEffect(()=>{if(pane.current)pane.current.scrollTop=0;},[page,section,group]);
  useEffect(()=>{setMobileCategoryOpen(false);},[section]);
  useEffect(()=>{if(compact)setDesignView(location.pathname.includes('/s/')?'editor':'dashboard');},[compact,location.pathname]);
  // Generate opens the preview; completed renders must not force navigation away from editing.
  const groups=stages.filter(s=>s.sections?.length);
  const custom=sections.filter(s=>!groups.some(g=>g.sections.includes(s.key)));
  const category=sections.find(s=>s.key===section)?.title;
  const currentIndex=sections.findIndex(s=>s.key===section);
  const previous=sections[currentIndex-1];
  const next=sections[currentIndex+1];
  const mobileSteps=[...groups.map(g=>({key:g.key||g.id,title:g.title,sections:g.sections.filter(key=>sections.some(item=>item.key===key))})).filter(g=>g.sections.length),...(custom.length?[{key:'more',title:'More',sections:custom.map(item=>item.key)}]:[])];
  const activeMobileStep=Math.max(0,mobileSteps.findIndex(g=>g.sections.includes(section)));
  const mobileStep=mobileSteps[activeMobileStep];
  const mobileStepSections=mobileStep?.sections.map(key=>sections.find(item=>item.key===key)).filter(Boolean)||[];
  const journeyStages=[...stages.filter(item=>item.id!=='create'&&item.sections?.length),{id:'create',title:'Review & Generate',detail:'Check the prompt, model, and output settings'}];
  const activeJourneyIndex=page==='review'||page==='preview'?journeyStages.length-1:Math.max(0,journeyStages.findIndex(item=>item.sections.includes(section)));
  const chooseJourneyStage=(stage,index)=>{
    if(stage.id==='create'){setPage('review');return;}
    setPage('design');
    if(compact)setDesignView('dashboard');
    onSection(stage.sections[0]);
    if(index===0 && compact)setMobileCategoryOpen(false);
  };
  // Guided mode groups the same underlying sections into a few approachable choices.
  // Advanced mode keeps the original categories and every editor available.
  const guidedCategories=useMemo(()=>{
    const definitions=[
      {key:'person',title:'Person & Appearance',description:'Identity, face, body and hair',keys:['scenario','identity','physique','feet','face','skin','hair']},
      {key:'outfit',title:'Clothing & Accessories',description:'Choose an outfit and accessories',keys:['wardrobe']},
      {key:'framing',title:'Pose & Camera',description:'Position, framing and viewpoint',keys:['pose','camera']},
      {key:'environment',title:'Scene & Lighting',description:'Background, lighting and style',keys:['scene','lighting','style']},
    ];
    const assigned=new Set(definitions.flatMap(item=>item.keys));
    const result=definitions.map(item=>({...item,items:item.keys.map(key=>sections.find(section=>section.key===key)).filter(Boolean)})).filter(item=>item.items.length);
    const extras=sections.filter(item=>!assigned.has(item.key));
    if(extras.length)result.push({key:'additional',title:'More Customization',description:'Additional settings and options',items:extras});
    return result;
  },[sections]);
  const categories=useMemo(()=>{
    const definitions=[
      {key:'identity',title:'Identity',description:'People and presets',keys:['scenario','identity']},
      {key:'appearance',title:'Appearance',description:'Body, face and skin',keys:['physique','feet','face','skin']},
      {key:'hair',title:'Hair',description:'Styles and colors',keys:['hair']},
      {key:'wardrobe',title:'Wardrobe',description:'Clothing and accessories',keys:['wardrobe']},
      {key:'pose',title:'Pose',description:'Position and framing',keys:['pose']},
      {key:'scene',title:'Scene',description:'Setting, lighting and style',keys:['scene','lighting','style']},
      {key:'camera',title:'Camera',description:'Angles and composition',keys:['camera']},
      {key:'advanced',title:'Advanced',description:'Additional character controls',keys:['intimate','watersports']},
    ];
    const assigned=new Set(definitions.flatMap(item=>item.keys));
    const unmatched=sections.filter(item=>!assigned.has(item.key));
    const result=definitions.map(item=>({...item,items:item.keys.map(key=>sections.find(section=>section.key===key)).filter(Boolean)})).filter(item=>item.items.length);
    if(unmatched.length)result.push({key:'more',title:'More',description:'Other available settings',items:unmatched});
    return result;
  },[sections]);
  const visibleCategories=useMemo(()=>guided?guidedCategories:categories,[guided,guidedCategories,categories]);
  // Remember the current section even when users arrive via Back, Next, or a deep link.
  useEffect(()=>{
    const owner=visibleCategories.find(item=>item.items.some(entry=>entry.key===section));
    if(owner)setLastSectionByCategory(previous=>previous[owner.key]===section?previous:{...previous,[owner.key]:section});
  },[section,visibleCategories,setLastSectionByCategory]);
  const openCategory=(item)=>{const target=item.items.find(x=>x.key===lastSectionByCategory[item.key])||item.items[0];if(!target)return;setDesignView('editor');onSection(target.key);};
  const selectSection=(key)=>{const owner=visibleCategories.find(item=>item.items.some(x=>x.key===key));if(owner)setLastSectionByCategory(previous=>({...previous,[owner.key]:key}));onSection(key);};
  const backToDashboard=()=>{setDesignView('dashboard');onDashboard?.();};
  const activeCategory=visibleCategories.find(item=>item.items.some(entry=>entry.key===section));
  const categorySections=activeCategory?.items || [];
  const categoryIndex=categorySections.findIndex(item=>item.key===section);
  const categoryPrevious=categorySections[categoryIndex-1];
  const categoryNext=categorySections[categoryIndex+1];
  const utilities=<><SettingFinder sections={sections} onSelect={onFind}/><label>Controls<select aria-label="Controls" value={mode} onChange={e=>onMode(e.target.value)}><option value="simple">Essentials</option><option value="advanced">All details</option></select></label></>;
  return <section className="creation-bench redesign-v2" data-mode={guided?'guided':'advanced'} aria-label="Creation workspace">
    <header className="bench-title"><div><small>CREATION STUDIO</small><input aria-label="Character name" value={name} placeholder="Untitled character" onChange={e=>onName(e.target.value)}/></div><div className="bench-title-actions">{onReset&&<button type="button" onClick={onReset} disabled={saving} aria-label="Reset current character to defaults">Reset</button>}<button type="button" onClick={onSave} disabled={saving}>{saving?'Saving…':saveError?'Retry save':'Save character'}</button></div></header>
    <nav className="bench-nav" aria-label="Creation tasks">{visiblePages.map(([key,label,Icon])=><button key={key} aria-current={key===page?'page':undefined} onClick={()=>setPage(key)}><Icon size={17}/>{label}</button>)}</nav>
    <div role="region" className="bench-scroll" ref={pane} aria-label={(visiblePages.find(p=>p[0]===page)?.[1]||pages.find(p=>p[0]===page)?.[1]||'Creation')+' workspace'}>
      {guided && <nav className="bench-journey-rail" aria-label="Creation journey">
        <div className="bench-journey-heading"><div><small>CREATION JOURNEY</small><strong>Build it in order, then generate</strong></div><span>{activeJourneyIndex+1} / {journeyStages.length}</span></div>
        <div className="bench-journey-tabs" role="list">
          {journeyStages.map((stage,index)=><button type="button" role="listitem" key={stage.id} aria-current={index===activeJourneyIndex?'step':undefined} onClick={()=>chooseJourneyStage(stage,index)}>
            <span className="bench-journey-number">{index+1}</span><span className="bench-journey-copy"><strong>{stage.title}</strong><small>{stage.detail}</small></span>
          </button>)}
        </div>
      </nav>}
      {guided && page==='review' && <div className="bench-guided-review" aria-label="Review before generation">
        <h1>Ready to create?</h1>
        <p className="bench-hint">Your character choices are preserved. Review the generation setup before starting.</p>
        <dl><dt>Character</dt><dd>{name||'Untitled character'}</dd><dt>Editing category</dt><dd>{category||'Character design'}</dd><dt>Workflow</dt><dd>{currentWorkflow?.name||currentWorkflow?.title||workflow||'Not selected'}</dd><dt>Images</dt><dd>{count||1}</dd></dl>
        <details className="bench-prompt-review" open={!!promptPositive}>
          <summary>Prompt that will be sent</summary>
          <p>Review the model-ready wording before you generate. Your selections remain editable.</p>
          <label>Positive prompt<textarea aria-label="Final positive prompt" readOnly value={promptPositive||'Choose character and scene details to build the prompt.'} rows={6}/></label>
          {promptNegative&&<label>Negative prompt<textarea aria-label="Final negative prompt" readOnly value={promptNegative} rows={4}/></label>}
        </details>
        {issues?.length>0 && <p role="status">{issues[0]}</p>}
        <button type="button" onClick={()=>{setPage('design');if(compact)setDesignView('dashboard');}}>Continue customizing</button>
        <button type="button" disabled={busy||!ready} onClick={startGeneration}>{busy?'Queuing…':'Generate now'}</button>
      </div>}
      {page==='design' && compact && designView==='dashboard'?<div className="bench-dashboard" data-testid="character-category-dashboard">
        <h1>Design your character</h1><p className="bench-hint">{guided?"Choose what you want to change, or continue with the defaults. Your selections are saved as you move between sections.":"Choose a category to customize. Your existing selections are preserved."}</p>
        <label className="bench-dashboard-search">Find a category or setting<input type="search" value={dashboardSearch} onChange={e=>setDashboardSearch(e.target.value)} placeholder="Search character settings" /></label>
        <div className="bench-dashboard-grid">{visibleCategories.filter(item=>`${item.title} ${item.description} ${item.items.map(x=>x.title).join(' ')}`.toLowerCase().includes(dashboardSearch.toLowerCase())).map(item=><button type="button" className="bench-dashboard-card" key={item.key} onClick={()=>openCategory(item)}><strong>{item.title}</strong><span>{item.description}</span><small>{item.items.length} {item.items.length===1?'section':'sections'}</small></button>)}</div>
        {!visibleCategories.some(item=>`${item.title} ${item.description} ${item.items.map(x=>x.title).join(' ')}`.toLowerCase().includes(dashboardSearch.toLowerCase()))&&<p>No matching categories.</p>}
        <button type="button" className="bench-dashboard-review" onClick={()=>setPage(guided?'review':'output')}>{guided?'Review & generate':'Review generation settings'}</button>
      </div>:page==='design'?<>
        {compact && <div className="bench-dashboard-return"><button type="button" onClick={backToDashboard}><ChevronLeft size={17}/> {guided?'All categories':'Back to Categories'}</button><span>{guided?activeCategory?.title||category:category}</span></div>}
        {compact && subjectSwitcher && <div className="bench-subject-switcher bench-mobile-subject-switcher" aria-label="Edit individual subjects">{subjectSwitcher}</div>}
        {compact && guided && <div className="bench-guided-location" aria-live="polite"><strong>{category||'Character settings'}</strong><span>{categoryIndex+1} of {categorySections.length} in {activeCategory?.title||'Customization'}</span></div>}
        {compact && <div className="bench-editor-actions" aria-label="Character editor actions"><label>Editing mode<select aria-label="Editing detail level" value={mode} onChange={e=>onMode(e.target.value)}><option value="simple">Essentials</option><option value="advanced">All details</option></select></label></div>}
        {!compact && <div className="bench-context"><label className="bench-desktop-category">Category<select aria-label="Category" value={section} onChange={e=>onSection(e.target.value)}>{sections.map(item=><option key={item.key} value={item.key}>{item.title}</option>)}</select></label>{utilities}</div>}
        {!compact && <details className="bench-people"><summary>People &amp; presets <ChevronDown size={15}/></summary>{people}</details>}
        {!compact && subjectSwitcher && <div className="bench-subject-switcher" aria-label="Edit individual subjects">{subjectSwitcher}</div>}
        {compact && !guided && <div className="bench-focused-navigation" aria-label="Current editing category">
          <label>Category<select aria-label="Choose editing category" value={activeCategory?.key || ''} onChange={e=>{const chosen=visibleCategories.find(item=>item.key===e.target.value);if(chosen)openCategory(chosen);}}>{visibleCategories.map(item=><option key={item.key} value={item.key}>{item.title}</option>)}</select></label>
          {categorySections.length>1 && <label>Section<select aria-label="Choose section within category" value={section} onChange={e=>selectSection(e.target.value)}>{categorySections.map(item=><option key={item.key} value={item.key}>{item.title}</option>)}</select></label>}
          <span className="bench-focused-counter">{categorySections.length?categoryIndex+1:0} of {categorySections.length} in {activeCategory?.title || 'category'}</span>
        </div>}
        {!compact && <nav className="bench-category-quicknav" aria-label="Jump to editing category">
          {groups.map(g=><div className="bench-category-group" key={g.key||g.id}>
            <span className="bench-category-group-title">{g.title}</span>
            <div className="bench-category-group-items">{g.sections.map(key=>sections.find(item=>item.key===key)).filter(Boolean).map(item=><button key={item.key} type="button" aria-current={section===item.key?'step':undefined} onClick={()=>onSection(item.key)}>{item.title}</button>)}</div>
          </div>)}
          {custom.length>0 && <div className="bench-category-group"><span className="bench-category-group-title">More</span><div className="bench-category-group-items">{custom.map(item=><button key={item.key} type="button" aria-current={section===item.key?'step':undefined} onClick={()=>onSection(item.key)}>{item.title}</button>)}</div></div>}
        </nav>}
        <div className="bench-category-navigation bench-desktop-navigation" aria-label="Category navigation">
          <button type="button" disabled={!previous} onClick={()=>selectSection(previous.key)}><ChevronLeft size={17}/> Previous</button>
          <span>{currentIndex+1} of {sections.length}</span>
          <button type="button" disabled={!next} onClick={()=>selectSection(next.key)}>Next<ChevronRight size={17}/></button>
        </div>
        <article className={section==='wardrobe' ? 'bench-wardrobe-editor' : undefined} aria-label={category+' choices'}>{editor}</article>
        {compact && <div className="bench-mobile-bottom-navigation" aria-label="Continue category">
          <button type="button" disabled={!categoryPrevious} onClick={()=>selectSection(categoryPrevious.key)}><ChevronLeft size={17}/> Previous</button>
          <span aria-label={`Section ${categoryIndex+1} of ${categorySections.length}`}>{categoryIndex+1} / {categorySections.length}</span>
          {categoryNext?<button type="button" onClick={()=>selectSection(categoryNext.key)}>Next <ChevronRight size={17}/></button>:<button type="button" onClick={backToDashboard}>{guided?'Finish category':'Categories'} <ChevronRight size={17}/></button>}
        </div>}
        {compact && generationStarted && <button type="button" className="bench-view-preview" onClick={()=>setPage('preview')}>View generation preview</button>}
        {compact && !guided && <details className="bench-mobile-extras"><summary>Additional options</summary>
          <div className="bench-mobile-mode" role="group" aria-label="Editing detail level"><button type="button" aria-pressed={mode==='simple'} onClick={()=>onMode('simple')}>Essentials</button><button type="button" aria-pressed={mode==='advanced'} onClick={()=>onMode('advanced')}>All details</button></div>
          <details className="bench-mobile-find"><summary>Find a setting</summary><SettingFinder sections={sections} onSelect={onFind}/></details>
          <details className="bench-mobile-presets"><summary>Character presets and people options</summary>{people}</details>
        </details>}
      </>:page==='random'?<><h1>Randomize</h1><p className="bench-hint">Choose what to change. Generate when you like the selection.</p>{random}</>:page==='preview'?<><div className="bench-preview-heading"><div><h1>{guided?'Your creation':'Generation preview'}</h1><p className="bench-hint" role="status" aria-live="polite">{renderFailed?'Generation did not complete. Your character settings are still available.':renderPending?'Your image is being generated. You can return to editing while it runs.':renderFinished?'Generation finished. Review your result below.':submittedRender?'Check the render queue for the latest status.':'Your latest preview appears below when available.'}</p>{renderStatus&&<small>Render status: {renderStatus}</small>}</div><button type="button" onClick={()=>setPage('design')}>Back to editing</button></div>{renderFailed&&<div className="bench-render-recovery" role="alert"><p>Review your workflow and settings, then try again.</p><button type="button" onClick={()=>setPage('review')}>Review & retry</button></div>}{preview}</>:<><h1>Generation settings</h1><label className="bench-setting-label">Settings menu<select aria-label="Settings menu" value={group} onChange={e=>setGroup(e.target.value)}>{Object.keys(settings).map(k=><option key={k}>{k}</option>)}</select></label>{typeof settings[group]==="function"?settings[group](()=>setPage("design")):settings[group]}</>}
    </div>
    {!compact && page==='design' && !generationStarted && <aside className="bench-live-design-preview" aria-label="Character preview and setup">
      <div className="bench-live-design-preview-header"><strong>Preview &amp; setup</strong><span>Reference image</span></div>
      <div className="bench-live-design-preview-content">{preview}</div>
      <dl className="bench-live-design-preview-summary"><div><dt>Character</dt><dd>{name||'Untitled character'}</dd></div><div><dt>Editing</dt><dd>{category||'Character design'}</dd></div><div><dt>Workflow</dt><dd>{currentWorkflow?.name||currentWorkflow?.title||workflow||'Not selected'}</dd></div><div><dt>Images</dt><dd>{count||1}</dd></div></dl>
    </aside>}
    {!compact && generationStarted && desktopPreviewOpen && <aside className="bench-desktop-preview" aria-label="Generated image preview">
      <div className="bench-desktop-preview-header"><strong>Generation preview</strong><div className="bench-desktop-preview-actions"><button type="button" className="bench-back-to-edit" onClick={()=>{setPage("design");setDesktopPreviewOpen(false);}}>← Back to Edit</button><button type="button" onClick={()=>setDesktopPreviewOpen(false)} aria-label="Close preview">Close</button></div></div>
      <div className="bench-desktop-preview-content">{preview}</div>
    </aside>}
    <footer className="bench-footer"><div className="bench-footer-workflow">
      <label htmlFor="bench-workflow-select">Generation workflow</label>
      <div className="bench-workflow-picker" ref={workflowMenu}>
        <button id="bench-workflow-select" type="button" className="bench-workflow-trigger" aria-label="Generation workflow" aria-expanded={workflowOpen} aria-controls="bench-workflow-options" disabled={busy || !onWorkflow || workflows.length===0} onClick={()=>{setWorkflowOpen(open=>!open);setWorkflowSearch('');}}>
          <span>{currentWorkflow?.name || currentWorkflow?.title || workflow || 'Choose a workflow'}</span><ChevronDown size={16}/>
        </button>
        {workflowOpen && <div id="bench-workflow-options" className="bench-workflow-popover">
          <input aria-label="Search workflows" placeholder="Search workflows…" value={workflowSearch} onChange={e=>setWorkflowSearch(e.target.value)} onKeyDown={e=>{if(e.key==='Escape')setWorkflowOpen(false);}}/>
          <div className="bench-workflow-filter"><button type="button" aria-pressed={!workflowFavoritesOnly} onClick={()=>setWorkflowFavoritesOnly(false)}>All workflows</button><button type="button" aria-pressed={workflowFavoritesOnly} onClick={()=>setWorkflowFavoritesOnly(true)}>Favorites ({workflowFavorites.length})</button></div>
          <div className="bench-workflow-options" role="listbox" aria-label="Available workflows">
            {displayedWorkflows.map(item=><div className="bench-workflow-row" key={item.id}><button type="button" role="option" aria-selected={item.id===workflowId} onClick={()=>{onWorkflow(item.id);setWorkflowOpen(false);}}>{item.name || item.title || item.id}</button><button type="button" className="bench-workflow-star" aria-label={`${workflowFavorites.includes(item.id)?"Remove":"Add"} favorite ${item.name || item.title || item.id}`} aria-pressed={workflowFavorites.includes(item.id)} onClick={()=>setWorkflowFavorites(current=>current.includes(item.id)?current.filter(id=>id!==item.id):[...current,item.id])}>{workflowFavorites.includes(item.id)?"★":"☆"}</button></div>)}
            {!displayedWorkflows.length && <p>{workflowFavoritesOnly?"No favorite workflows yet":"No matching workflows"}</p>}
          </div>
        </div>}
      </div>
      {issues?.[0] && <small role="status">{issues[0]}</small>}
      {renderStatus && <small>Render: {renderStatus}</small>}
    </div>{!compact && generationStarted && !desktopPreviewOpen && <button type="button" onClick={()=>setDesktopPreviewOpen(true)}>Show preview</button>}<button type="button" disabled={busy||((!guided||page==='review')&&!ready)} onClick={()=>{if(guided && page!=='review'){setPage('review');return;}startGeneration();}}><Play size={16}/>{guided && page!=='review'?'Review & generate':busy?'Queuing…':count>1?`Generate (${count})`:'Generate'}</button></footer>
  </section>
}
