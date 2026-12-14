import WardrobeOverview from "@/components/WardrobeOverview";
import ScenarioFileExplorer from "@/components/ScenarioFileExplorer";
import {useEffect, useMemo, useRef, useState} from 'react';
import {Link, useLocation, useNavigate} from 'react-router-dom';
import {ImagePlus, Images, UsersRound, WandSparkles, SlidersHorizontal, Layers, Settings, ListOrdered, Menu, Plus, Shuffle, ChevronRight, Download, Maximize2, Minimize2, Camera, Clapperboard, Video, Type} from 'lucide-react';
import {Dialog, DialogContent, DialogTitle, DialogDescription} from '@/components/ui/dialog';
import {endpoints} from '@/lib/api';
import {mediaUrl} from '@/lib/media';
import {STUDIO_CHARACTER_SECTIONS,STUDIO_SCENE_SECTIONS,studioCategoryDirectory,STUDIO_SECTION_NAMES,INTIMATE_DETAIL_GROUPS,studioFeatureSection,studioFeatureOptions} from '@/lib/studioFeatures';
import {previewPerson} from '@/lib/workspacePreview';
import {BODY_GROUPS, workspaceFieldLocked, wardrobeFieldDisabled} from '@/lib/workspaceFields';
import {wardrobeGroups} from '@/lib/wardrobeLayout';
import {sizeControlSummary, physiqueControlStatus} from '@/lib/physiqueControlPriority';
import {loadStudioDraft, saveStudioDraft, clearStudioDraft, loadStudioReference, saveStudioReference, clearStudioReference} from '@/lib/studioDraft';
import {matchingWorkspaceFields} from '@/lib/workspaceNavigation';
import {applyWorkspaceRelationship, editWorkspaceRelationshipFeature} from '@/lib/workspaceGeneration';
import {useWorkspaceGeneration} from '@/hooks/useWorkspaceGeneration';
import {useComfyWs} from '@/hooks/useComfyWs';
import RandomizerSuites from '@/components/RandomizerSuites';
import UniversalLoraPicker from '@/components/UniversalLoraPicker';
import CreativeInspirationPanel from '@/components/CreativeInspirationPanel';
import './StudioWorkspace.css';

const characterSections = STUDIO_CHARACTER_SECTIONS;
const sceneSections = STUDIO_SCENE_SECTIONS;
const sectionNames = STUDIO_SECTION_NAMES;
const modes = [{id:'character',label:'Character'},{id:'describe',label:'Text to image'},{id:'image',label:'Image edit'}];
const castRelationships = [
  {value:'Choose later',label:'Choose later'},
  {value:'twins',label:'Twins'},
  {value:'identical twins',label:'Identical twins'},
  {value:'sisters',label:'Adult sisters · family portrait'},
  {value:'best friends',label:'Best friends'},
  {value:'couple',label:'Adult couple'},
  {value:'colleagues',label:'Colleagues'},
  {value:'roommates',label:'Roommates'},
  {value:'mother and daughter',label:'Adult mother and daughter · family portrait'},
  {value:'stepmom and stepdaughter',label:'Adult stepmother and stepdaughter · family portrait'},
  {value:'aunt and niece',label:'Adult aunt and niece · family portrait'},
  {value:'grandma and granddaughter',label:'Adult grandmother and granddaughter · family portrait'},
  {value:'triplets',label:'Triplets · family portrait'},
  {value:'grandmother, mother and daughter',label:'Three generations · family portrait'},
];
const pairingSubjectCount = value => ['triplets','grandmother, mother and daughter'].includes(value) ? 3 : value && value !== 'Choose later' ? 2 : 1;
const BATCH_COUNTS=[1,2,4,8,12,20,40];
const normalizeBatchCount=value=>{const parsed=Math.round(Number(value));return BATCH_COUNTS.includes(parsed)?parsed:1;};
const relationshipFromPeople = people => {
  const value=people?.[0]?.dna?.scenario?.cast_type;
  return value && value !== 'none' ? value : 'Choose later';
};
const subjectLetter = index => String.fromCharCode(65 + index);
const guidedSteps = [
  {id:'people',label:'People',short:'Cast',icon:UsersRound,description:'Choose the people and how they are connected.'},
  {id:'look',label:'Look',short:'Character',icon:WandSparkles,description:'Edit each character’s identity and appearance.'},
  {id:'scene',label:'Scene',short:'Setting',icon:Camera,description:'Choose the setting, pose, lighting, and camera.'},
  {id:'output',label:'Output',short:'Render',icon:SlidersHorizontal,description:'Select the workflow, LoRA, seed, and image count.'},
];
const castPresets = [
  {id:'solo',label:'Solo',description:'One adult',relationship:'Choose later'},
  {id:'twins',label:'Twins',description:'Two matched adults',relationship:'twins'},
  {id:'sisters',label:'Sisters',description:'Two related adults',relationship:'sisters'},
  {id:'mother-daughter',label:'Mother + daughter',description:'Two adult generations',relationship:'mother and daughter'},
  {id:'three-generations',label:'Three generations',description:'Grandmother · mother · daughter',relationship:'grandmother, mother and daughter'},
];
const navigation = [
  {to:'/projects',label:'Dashboard',icon:Layers}, {to:'/library',label:'Library',icon:Images},
  {to:'/queue',label:'Queue',icon:ListOrdered},
  {to:'/tools',label:'Tools',icon:WandSparkles}, {to:'/settings',label:'Settings',icon:Settings},
];
const sectionFor = studioFeatureSection;
const IDEA_CAST_CATEGORIES = ['Uncategorized','Solo','Two people','Twins','Three or more'];
const SAVED_IDEAS_PAGE_SIZE = 20;
const DEFAULT_IDEA_TAXONOMY = {groups:[
  {id:'cast',name:'Cast',options:IDEA_CAST_CATEGORIES},
  {id:'relationship',name:'Relationship',options:['Friends','Romantic couple','Lesbian couple','Gay couple','Adult family members']},
  {id:'age',name:'Adult age group',options:['Adult peers','Mature adults','Adult age-gap pair','Adult twins']},
  {id:'style',name:'Style & heritage',options:['Bollywood','African American','Japanese']},
]};
const splitIdeaTags = value => [...new Set(String(value || '').split(',').map(tag=>tag.trim()).filter(Boolean))].slice(0,24);
const CREATE_TEMPLATES_KEY='ultra-studio:create-templates:v1';
const loadCreateTemplates=()=>{
  try { const parsed=JSON.parse(window.localStorage.getItem(CREATE_TEMPLATES_KEY) || '[]'); return Array.isArray(parsed)?parsed:[]; }
  catch { return []; }
};
const persistCreateTemplates=templates=>{try{window.localStorage.setItem(CREATE_TEMPLATES_KEY,JSON.stringify(templates));}catch{/* Storage may be unavailable in private browsing. */}};
const savedScenarioFolderPath = (folders,id) => {
  const path=[];let current=folders.find(folder=>folder.id===id);let guard=0;
  while(current&&guard++<30){path.unshift(current.name);current=folders.find(folder=>folder.id===current.parent_id);}
  return path.join(' / ') || 'My scenarios';
};

export default function StudioWorkspace() {
  const location=useLocation(), navigate=useNavigate();
  const [initialDraft]=useState(loadStudioDraft);
  const startParams=new URLSearchParams(location.search);
  const startMode=({build:'character',character:'character',describe:'describe',image:'image'})[startParams.get('start')];
  const requestedCharacterId=startParams.get('character');
  const requestedSection=startParams.get('section');
  const requestedPanel=sceneSections.includes(requestedSection)?'scene':'character';
  const recipeNavigation=location.state?.renderRecipe;
  const incomingRecipe=useMemo(()=>recipeNavigation?.recipe || {},[recipeNavigation?.recipe]);
  const exactImageRecipe=location.state?.renderRecipeMode==='exact' &&
    (incomingRecipe.workflow_type || recipeNavigation?.workflow_type)==='image' && incomingRecipe.operation!=='edit';
  const [showStart,setShowStart]=useState(()=>!startMode && !location.state?.studioAssistantDraft && !exactImageRecipe);
  const [draftSaved,setDraftSaved]=useState(!!initialDraft), [hasDraft,setHasDraft]=useState(!!initialDraft), [draftClearVersion,setDraftClearVersion]=useState(0);
  const [mode,setMode]=useState(exactImageRecipe?'describe':location.state?.studioAssistantDraft?'character':startMode || initialDraft?.mode || 'character');
  const [people,setPeople]=useState(()=>initialDraft?.people || [previewPerson()]), [active,setActive]=useState(()=>Number.isInteger(initialDraft?.active) && initialDraft.active>=0 && initialDraft.active<initialDraft.people.length?initialDraft.active:0);
  const [relationship,setRelationship]=useState(initialDraft?.relationship || relationshipFromPeople(initialDraft?.people) || 'Choose later');
  const [description,setDescription]=useState(exactImageRecipe?String(incomingRecipe.prompt_positive || ''):initialDraft?.description || ''), [instruction,setInstruction]=useState(initialDraft?.instruction || '');
  const [preserveFace,setPreserveFace]=useState(initialDraft?.preserveFace ?? true);
  const [count,setCount]=useState(()=>normalizeBatchCount(initialDraft?.count)), [shape,setShape]=useState(['Portrait','Square','Landscape'].includes(initialDraft?.shape)?initialDraft.shape:'Portrait');
  const [file,setFile]=useState(null), [sourceUrl,setSourceUrl]=useState('');
  const [referenceSource,setReferenceSource]=useState(null), [openingEdit,setOpeningEdit]=useState(false);
  const [panel,setPanel]=useState(exactImageRecipe?'prompt':requestedSection?requestedPanel:initialDraft?.panel || (initialDraft?.mode && initialDraft.mode!=='character'?'prompt':'character')), [category,setCategory]=useState(sectionFor(requestedSection)?requestedSection:sectionFor(initialDraft?.category)?initialDraft.category:'identity');
  const [bodyGroup,setBodyGroup]=useState(initialDraft?.bodyGroup || 'build'), [outfitGroup,setOutfitGroup]=useState(initialDraft?.outfitGroup || 'outfit'), [intimateGroup,setIntimateGroup]=useState(initialDraft?.intimateGroup || 'grooming');
  const [showInactiveWardrobe,setShowInactiveWardrobe]=useState(initialDraft?.showInactiveWardrobe || false);
  const [detailQuery,setDetailQuery]=useState(''), [dialog,setDialog]=useState(null);
  const [query,setQuery]=useState(''), [choiceGroup,setChoiceGroup]=useState('All'), [searchOpen,setSearchOpen]=useState(false);
  const [canvasExpanded,setCanvasExpanded]=useState(false);
  const [returnToInspector,setReturnToInspector]=useState(false);
  const [advancedOpen,setAdvancedOpen]=useState(initialDraft?.advancedOpen || false);
  const [characters,setCharacters]=useState([]), [libraryState,setLibraryState]=useState('');
  const [error,setError]=useState(''), [selectedOutput,setSelectedOutput]=useState(initialDraft?.selectedOutput || '');
  const [ideaAssistant,setIdeaAssistant]=useState({busy:false,suggestion:null,error:''});
  const [veniceChangeRequest,setVeniceChangeRequest]=useState('');
  const [poseVariationEnabled,setPoseVariationEnabled]=useState(false),[poseVariationCount,setPoseVariationCount]=useState(5),[poseVariationBusy,setPoseVariationBusy]=useState(false),[poseVariationError,setPoseVariationError]=useState(''),[poseVariationPlan,setPoseVariationPlan]=useState(null),[poseVariationNotice,setPoseVariationNotice]=useState('');
  const [savedIdeas,setSavedIdeas]=useState([]), [savedIdeaState,setSavedIdeaState]=useState('idle');
  const [savedIdeaName,setSavedIdeaName]=useState(''), [savedIdeaBusy,setSavedIdeaBusy]=useState(false);
  const [templates,setTemplates]=useState(loadCreateTemplates), [templateName,setTemplateName]=useState('');
  const [savedIdeaCategory,setSavedIdeaCategory]=useState('Uncategorized'), [savedIdeaTags,setSavedIdeaTags]=useState(''); const [ideaFolders,setIdeaFolders]=useState([]), [savedIdeaFolderId,setSavedIdeaFolderId]=useState('');
  const [savedIdeaFolderFilter,setSavedIdeaFolderFilter]=useState(''), [savedIdeasPage,setSavedIdeasPage]=useState(0), [selectedSavedIdeaId,setSelectedSavedIdeaId]=useState(''); const [ideaFolderMenu,setIdeaFolderMenu]=useState(null);
  const [editingSavedIdeaId,setEditingSavedIdeaId]=useState(''), [editingSavedIdeaCategory,setEditingSavedIdeaCategory]=useState(''), [editingSavedIdeaTags,setEditingSavedIdeaTags]=useState('');
  const [editingSavedIdeaName,setEditingSavedIdeaName]=useState(''), [editingSavedIdeaDescription,setEditingSavedIdeaDescription]=useState('');
  const [editingSavedPromptId,setEditingSavedPromptId]=useState(''), [savedIdeaChangeRequest,setSavedIdeaChangeRequest]=useState('');
  const [savedIdeaPromptBusy,setSavedIdeaPromptBusy]=useState(false), [savedIdeaPromptError,setSavedIdeaPromptError]=useState(''), [savedIdeaPromptSuggestion,setSavedIdeaPromptSuggestion]=useState('');
  const [ideaTaxonomy,setIdeaTaxonomy]=useState(DEFAULT_IDEA_TAXONOMY), [ideaTaxonomyDraft,setIdeaTaxonomyDraft]=useState(DEFAULT_IDEA_TAXONOMY);
  const [ideaTaxonomyBusy,setIdeaTaxonomyBusy]=useState(false), [showIdeaTaxonomy,setShowIdeaTaxonomy]=useState(false);
  const [sceneName,setSceneName]=useState(initialDraft?.sceneName || 'Use current scene');
  const [sceneOverrides,setSceneOverrides]=useState(initialDraft?.sceneOverrides || {});
  const ideaCastCategories=[...new Set([...(ideaTaxonomy.groups.find(group=>group.id==='cast')?.options || IDEA_CAST_CATEGORIES),...savedIdeas.map(idea=>idea.cast_category).filter(Boolean)])];
  const filteredSavedIdeas=savedIdeas.filter(idea=>{const searchable=[idea.name,idea.description,idea.cast_category,...(idea.tags||[])].map(value=>String(value||'').toLowerCase()).join(' ');const [groupId,folderOption]=savedIdeaFolderFilter.split('::');const inFolder=!savedIdeaFolderFilter || (groupId==='cast'?(idea.cast_category || 'Uncategorized')===folderOption:(idea.tags || []).includes(folderOption));return inFolder && searchable.includes(query.toLowerCase());});
  const visibleSavedIdeas=filteredSavedIdeas.slice(savedIdeasPage*SAVED_IDEAS_PAGE_SIZE,(savedIdeasPage+1)*SAVED_IDEAS_PAGE_SIZE);
  const selectedSavedIdea=visibleSavedIdeas.find(idea=>idea.id===selectedSavedIdeaId) || visibleSavedIdeas[0] || null;
  const legacySceneDetails=Object.entries(sceneOverrides).filter(([key])=>key.includes('.')).map(([key,value])=>{const [section,field]=key.split('.');const label=section==='shared_poses'?({two_people:'Two-person composition',group:'Group composition'}[field]||field):(sectionFor(section)?.fields.find(item=>item.key===field)?.label || field);const selected=typeof value==='object'&&value!==null?(value.prompt||value.value||''):Array.isArray(value)?value.join(', '):value;return selected?`${label}: ${selected}.`:'';});
  const sharedSceneDetails=Object.entries(sceneOverrides.shared||{}).map(([key,value])=>{const [section,field]=key.split('.');const label=section==='shared_poses'?({two_people:'Two-person composition',group:'Group composition'}[field]||field):(sectionFor(section)?.fields.find(item=>item.key===field)?.label || field);const selected=typeof value==='object'&&value!==null?(value.prompt||value.value||''):Array.isArray(value)?value.join(', '):value;return selected?`${label}: ${selected}.`:'';});
  const personSceneDetails=(sceneOverrides.people||[]).flatMap(person=>Object.entries(person.details||{}).map(([key,value])=>{const [section,field]=key.split('.');const label=section==='shared_poses'?({two_people:'Two-person composition',group:'Group composition'}[field]||field):(sectionFor(section)?.fields.find(item=>item.key===field)?.label || field);const selected=typeof value==='object'&&value!==null?(value.prompt||value.value||''):Array.isArray(value)?value.join(', '):value;return selected?`${person.label||'Person'} · ${label}: ${selected}.`:'';}));
  const effectiveDescription=[description,...legacySceneDetails,...sharedSceneDetails,...personSceneDetails].filter(Boolean).join(' ');
  const fileUrl=useRef(''), mounted=useRef(true), appliedAssistantDraft=useRef(''), appliedCharacterId=useRef(''), appliedRenderRecipe=useRef(''), clearNextDraft=useRef(false);
  const editInstruction=mode==='image' && preserveFace && instruction.trim()
    ? `Keep the adult subject's face, identity, hair, expression, and camera framing unchanged. Make only this requested edit: ${instruction.trim()}`
    : instruction;
  const generation=useWorkspaceGeneration({mode,people,relationship,description:effectiveDescription,instruction:editInstruction,file,referenceSource,count,shape,sceneName,initialDraft});
  const clearGenerationResults=generation.clearResults;
  const locked=generation.busy==='Saving';
  const person=people[active] || people[0];
  const outputs=generation.renders.flatMap(render=>(render.output_files || []).map(url=>({url,id:render.id})));
  const activeRender=generation.renders.find(render=>render.status==='running') || generation.renders.find(render=>render.status==='dispatching') || generation.renders.find(render=>render.status==='queued');
  const liveProgress=useComfyWs(activeRender?.render_id,{enabled:activeRender?.status==='running' && !!activeRender?.render_id});
  const hasRenderProgress=liveProgress.max>0 || Number(activeRender?.progress)>0;
  const renderProgress=liveProgress.max>0
    ? Math.max(0,Math.min(100,Math.round((Number(liveProgress.progress)||0)*100)))
    : Math.max(0,Math.min(100,Math.round((Number(activeRender?.progress)||0)*100)));
  const renderStatus=activeRender?.status==='running'?`Rendering${hasRenderProgress?` · ${renderProgress}%`:''}`:activeRender?.status==='dispatching'?'Sending to ComfyUI…':activeRender?.status==='queued'?`Waiting in queue${activeRender.queue_position?` · position ${activeRender.queue_position}`:''}`:'';
  const activeRenderCount=generation.renders.filter(render=>['queued','dispatching','running'].includes(render.status)).length;
  const completedRenderCount=generation.renders.filter(render=>render.status==='done').length;
  const output=outputs.find(item=>item.url===selectedOutput) || outputs[0];
  const selectedRender=generation.renders.find(render=>render.id===output?.id);
  const reference=mode==='image'?sourceUrl:mode==='character'?person.thumbnail:'';
  const canvasImage=output?.url || reference;
  const title=mode==='character'?person.name:mode==='image'?'Image edit':'Image idea';
  const ready=!!generation.workflow && !generation.loading && !generation.promptError &&
    (mode==='character' || (mode==='describe'?!!description.trim():!!(file || referenceSource) && !!instruction.trim()));

  useEffect(()=>{void loadIdeaTaxonomy();},[]);
  useEffect(()=>{
    if(!exactImageRecipe || generation.loading || appliedRenderRecipe.current===location.key)return;
    appliedRenderRecipe.current=location.key;
    const recipe=incomingRecipe;
    setMode('describe');setPanel('prompt');setShowStart(false);
    setDescription(String(recipe.prompt_positive || ''));setSceneOverrides({});setSceneName('Use current scene');
    setShape(Number(recipe.width)>Number(recipe.height)?'Landscape':Number(recipe.width)===Number(recipe.height)?'Square':'Portrait');
    setCount(normalizeBatchCount(recipe.batch_size));
    generation.setNegative(String(recipe.prompt_negative || ''));
    generation.setSeed(recipe.seed==null?'':String(recipe.seed));
    if(recipe.workflow_id)generation.chooseWorkflow(recipe.workflow_id);
    const savedLora=Array.isArray(recipe.selected_loras)?recipe.selected_loras[0]:null;
    generation.setLora(savedLora?{name:savedLora.name || '',strength:Number(savedLora.strength ?? 0.8),triggerWords:savedLora.triggers || []}:{name:'',strength:0.8,triggerWords:[]});
    generation.clearResults();setSelectedOutput('');setError('');
    setIdeaAssistant({busy:false,suggestion:null,error:''});
  },[exactImageRecipe,generation.loading,location.key,generation,incomingRecipe]);
  useEffect(()=>{
    mounted.current=true;
    let cancelled=false;
    if(initialDraft?.mode==='image')loadStudioReference().then(restored=>{
      if(cancelled || !mounted.current || fileUrl.current || !restored)return;
      fileUrl.current=URL.createObjectURL(restored);setFile(restored);setSourceUrl(fileUrl.current);
    });
    return()=>{cancelled=true;mounted.current=false;if(fileUrl.current)URL.revokeObjectURL(fileUrl.current);};
  },[initialDraft?.mode]);
  useEffect(()=>{
    const draft=location.state?.studioAssistantDraft;
    if(!draft || !Array.isArray(draft.subjects) || !draft.subjects.length || appliedAssistantDraft.current===location.key)return;
    appliedAssistantDraft.current=location.key;
    const mergeIntoCurrent=draft.mergeIntoCurrent===true && people.length>0;
    const subjectUpdates=Array.isArray(draft.subjectUpdates)?draft.subjectUpdates:[];
    let nextPeople=draft.subjects.map((subject,index)=>{
      const current=mergeIntoCurrent?people[index]:null;
      if(!current)return {...previewPerson(subject),name:subject.dna?.identity?.name || `Person ${index+1}`};
      const updates=subjectUpdates[index]?.dna || {},dna={...current.dna},selections={...(current.dna?._catalogSelections || {})};
      for(const [section,fields] of Object.entries(updates)){
        if(!dna[section] || !fields || typeof fields!=='object' || Array.isArray(fields) || current.locks?.[section])continue;
        const nextFields={...dna[section]},nextSelections={...(selections[section] || {})};
        for(const [field,value] of Object.entries(fields)){
          if(!(field in nextFields) || current.field_locks?.[section]?.[field] || value===null || value==='')continue;
          nextFields[field]=value;nextSelections[field]=value;
        }
        dna[section]=nextFields;selections[section]=nextSelections;
      }
      dna._catalogSelections=selections;
      return {...current,dna};
    });
    if(mergeIntoCurrent && people.length>draft.subjects.length)nextPeople=[...nextPeople,...people.slice(draft.subjects.length)];
    const incomingDescription=String(draft.description || '').trim(),currentDescription=String(description || '').trim();
    const nextDescription=mergeIntoCurrent && currentDescription && incomingDescription
      ? currentDescription.toLowerCase().includes(incomingDescription.toLowerCase())?currentDescription:`${currentDescription}\n\n${incomingDescription}`
      : incomingDescription || currentDescription;
    setPeople(nextPeople);setActive(0);
    if(!mergeIntoCurrent)setRelationship(relationshipFromPeople(nextPeople));
    setDescription(nextDescription);
    setMode('character');setPanel('character');setShowStart(false);clearGenerationResults();
    navigate({pathname:location.pathname,search:location.search},{replace:true,state:null});
  },[description,clearGenerationResults,location.key,location.pathname,location.search,location.state,navigate,people]);
  useEffect(()=>{
    if(!requestedCharacterId){appliedCharacterId.current='';return;}
    if(appliedCharacterId.current===requestedCharacterId)return;
    appliedCharacterId.current=requestedCharacterId;
    let cancelled=false;
    endpoints.getCharacter(requestedCharacterId).then(character=>{
      if(cancelled || !mounted.current)return;
      const subjects=Array.isArray(character.subjects) && character.subjects.length
        ? character.subjects.map((subject,index)=>previewPerson({name:subject.name || `Person ${index+1}`,dna:subject.dna,subjects:[subject],thumbnail:character.thumbnail,locks:character.locks}))
        : [previewPerson(character)];
      setPeople(subjects);setActive(0);setRelationship(relationshipFromPeople(subjects));setMode('character');setPanel('character');setShowStart(false);
      clearGenerationResults();setSelectedOutput('');
      const next=new URLSearchParams(location.search);next.delete('character');
      navigate({pathname:'/create',search:next.toString()?`?${next.toString()}`:''},{replace:true,state:null});
    }).catch(()=>{
      if(cancelled || !mounted.current)return;
      appliedCharacterId.current='';setError('Could not load that saved character. Open it from Library and try again.');
    });
    return()=>{cancelled=true;};
  },[clearGenerationResults,location.search,navigate,requestedCharacterId]);
  useEffect(()=>{
    if(clearNextDraft.current){clearNextDraft.current=false;clearStudioDraft();setDraftSaved(false);setHasDraft(false);return;}
    const ok=saveStudioDraft({
      mode,people,relationship,description,instruction,preserveFace,count,shape,sceneOverrides,
      sceneName,active,panel,category,bodyGroup,outfitGroup,intimateGroup,showInactiveWardrobe,advancedOpen,
      workflowId:generation.workflow?.id || '',negative:generation.negative || '',seed:generation.seed ?? '',lora:generation.lora || {name:'',strength:0.8,triggerWords:[]},renders:generation.renders.slice(-8),selectedOutput,
    });
    setDraftSaved(ok);setHasDraft(ok);
  },[mode,people,relationship,description,instruction,preserveFace,count,shape,sceneOverrides,sceneName,active,panel,category,bodyGroup,outfitGroup,intimateGroup,showInactiveWardrobe,advancedOpen,generation.workflow?.id,generation.negative,generation.seed,generation.lora,generation.renders,selectedOutput,draftClearVersion]);
  const open = value => {
    setQuery('');setChoiceGroup('All');setSearchOpen(false);
    setReturnToInspector(dialog?.type==='inspector' && ['field','library','new','categories'].includes(value.type));
    setDialog(value);
  };
  const closeDialog = () => {
    if(returnToInspector){setDialog({type:'inspector',title:panel==='character'?'Character':panel==='scene'?'Scene':'Output'});setReturnToInspector(false);}
    else setDialog(null);
  };
  const changeField = (section,field,value) => {
    setPeople(current=>editWorkspaceRelationshipFeature(current,relationship,active,section,field,value));
    if(mode==='describe' && sceneSections.includes(section))setSceneOverrides(current=>({...current,[`${section}.${field}`]:value}));
  };
  const changeRelationship = value => {
    const nextRelationship=value || 'Choose later';
    setRelationship(nextRelationship);
    setPeople(current=>{
      let next=[...current];
      const target=pairingSubjectCount(nextRelationship);
      while(next.length<target && next.length<4)next=[...next,previewPerson()];
      return applyWorkspaceRelationship(next,nextRelationship);
    });
  };
  const applyCastPreset = preset => {
    const target=pairingSubjectCount(preset.relationship);
    if(target<people.length && !window.confirm(`This preset uses ${target} ${target===1?'person':'people'}. Remove the extra character settings?`))return;
    setRelationship(preset.relationship);
    setPeople(current=>{
      let next=current.slice(0,target);
      while(next.length<target && next.length<4)next=[...next,previewPerson()];
      return applyWorkspaceRelationship(next,preset.relationship);
    });
    setActive(0);setPanel('character');setCategory('scenario');setDetailQuery('');
  };
  function openSaveTemplate() {
    const pairing=castRelationships.find(option=>option.value===relationship)?.label;
    setTemplateName(`${pairing && pairing!=='Choose later'?pairing:'Character'} setup`.slice(0,80));
    open({type:'save_template',title:'Save setup template'});
  }
  function saveCreateTemplate() {
    const name=templateName.trim();
    if(!name){setError('Give this template a name before saving it.');return;}
    const template={
      id:`template-${Date.now()}-${Math.random().toString(36).slice(2,8)}`,
      name,created_at:new Date().toISOString(),mode,people:JSON.parse(JSON.stringify(people)),relationship,
      description,instruction,preserveFace,count,shape,sceneOverrides,sceneName,active,panel,category,bodyGroup,outfitGroup,intimateGroup,
      advancedOpen,workflowId:generation.workflow?.id || '',negative:generation.negative || '',seed:generation.seed ?? '',
      lora:generation.lora || {name:'',strength:0.8,triggerWords:[]},
    };
    const next=[template,...templates.filter(item=>item.name.toLowerCase()!==name.toLowerCase())].slice(0,24);
    setTemplates(next);persistCreateTemplates(next);setError('');closeDialog();
  }
  function applyCreateTemplate(template) {
    const nextPeople=Array.isArray(template.people) && template.people.length?JSON.parse(JSON.stringify(template.people)):[previewPerson()];
    const savedWorkflow=generation.workflows.find(workflow=>workflow.id===template.workflowId);
    setPeople(nextPeople);setActive(Math.min(Number(template.active)||0,nextPeople.length-1));setRelationship(template.relationship || relationshipFromPeople(nextPeople));
    setDescription(template.description || '');setInstruction(template.instruction || '');setPreserveFace(template.preserveFace ?? true);
    setCount(normalizeBatchCount(template.count));setShape(['Portrait','Square','Landscape'].includes(template.shape)?template.shape:'Portrait');
    setSceneOverrides(template.sceneOverrides || {});setSceneName(template.sceneName || 'Use current scene');setPanel('character');setCategory('scenario');setBodyGroup(template.bodyGroup || 'build');setOutfitGroup(template.outfitGroup || 'outfit');setIntimateGroup(template.intimateGroup || 'grooming');setAdvancedOpen(!!template.advancedOpen);
    generation.setNegative(template.negative || '');generation.setSeed(template.seed==null?'':String(template.seed));generation.setLora(template.lora || {name:'',strength:0.8,triggerWords:[]});
    if(savedWorkflow)generation.chooseWorkflow(savedWorkflow.id);
    setMode(template.mode==='describe'?'describe':'character');setShowStart(false);setSelectedOutput('');setError(template.workflowId && !savedWorkflow?'The saved workflow is no longer available. Choose another workflow under Output.':'');generation.clearResults();setDetailQuery('');setIdeaAssistant({busy:false,suggestion:null,error:''});closeDialog();
  }
  function deleteCreateTemplate(template) {
    if(!window.confirm(`Delete the “${template.name}” template?`))return;
    const next=templates.filter(item=>item.id!==template.id);setTemplates(next);persistCreateTemplates(next);
  }
  function openTemplates() { open({type:'templates',title:'Saved setup templates'}); }
  async function improveImageIdea(provider='ollama') {
    const source=(mode==='image'?instruction:description).trim();
    const ideaLabel=mode==='image'?'edit instruction':'image idea';
    if(!source){setIdeaAssistant({busy:false,suggestion:null,error:`Add a rough ${ideaLabel} first, then ask ${provider==='venice'?'Venice':'Ollama'} to improve it.`});return;}
    if(provider==='ollama' && generation.settings?.ai_provider!=='ollama'){setIdeaAssistant({busy:false,suggestion:null,error:'Select Ollama in Settings → AI Assist to use local prompt improvement.'});return;}
    if(provider==='venice' && mode!=='describe'){setIdeaAssistant({busy:false,suggestion:null,error:'Venice prompt structuring is available for a new text-to-image idea.'});return;}
    setIdeaAssistant({busy:true,suggestion:null,error:'',provider});
    try {
      const result=provider==='venice'
        ? await endpoints.aiImproveImageIdeaVenice(source,generation.workflow?.name || 'Text to image')
        : mode==='image'
          ? await endpoints.aiImproveEditOllama(source,generation.workflow?.name || 'Image edit',preserveFace)
          : await endpoints.aiImproveImageIdeaOllama(source,generation.workflow?.name || 'Text to image');
      const positive=String(result.instruction || result.positive || '').trim();
      if(result.accepted===false)throw new Error(result.reason || `${provider==='venice'?'Venice':'Ollama'} could not safely improve this prompt.`);
      if(!positive)throw new Error(`${provider==='venice'?'Venice':'Ollama'} returned an empty suggestion. Try again.`);
      if(mounted.current)setIdeaAssistant({busy:false,suggestion:{positive,source,mode,provider},error:''});
    } catch(error) {
      if(mounted.current)setIdeaAssistant({busy:false,suggestion:null,error:error?.response?.data?.detail || error.message || `${provider==='venice'?'Venice':'Ollama'} could not improve this prompt.`});
    } finally {
      if(mounted.current)setIdeaAssistant(current=>({...current,busy:false}));
    }
  }
  async function reviseImageIdeaWithVenice() {
    const source=description.trim(),changeRequest=veniceChangeRequest.trim();
    if(!source){setIdeaAssistant({busy:false,suggestion:null,error:'Write or load a scenario first, then describe the change.'});return;}
    if(!changeRequest){setIdeaAssistant({busy:false,suggestion:null,error:'Describe the small change you want Venice to make.'});return;}
    setIdeaAssistant({busy:true,suggestion:null,error:'',provider:'venice',task:'revision'});
    try {
      const result=await endpoints.aiEditSavedImageIdeaVenice(source,changeRequest,generation.workflow?.name || 'Text to image');
      const positive=String(result?.positive || '').trim();
      if(!positive)throw new Error('Venice returned an empty revision.');
      if(mounted.current)setIdeaAssistant({busy:false,suggestion:{positive,source,mode:'describe',provider:'venice',task:'revision',revision:true},error:''});
    } catch(error) {
      if(mounted.current)setIdeaAssistant({busy:false,suggestion:null,error:error?.response?.data?.detail || error.message || 'Venice could not revise this scenario.'});
    }
  }
  async function preparePoseVariations(){
    const source=description.trim();
    if(!source){setPoseVariationError('Write or load a scenario first.');return;}
    setPoseVariationBusy(true);setPoseVariationError('');setPoseVariationNotice('');setPoseVariationPlan(null);
    try{
      const result=await endpoints.aiPoseVariationsVenice(source,poseVariationCount,generation.workflow?.name||'Text to image');
      const variants=Array.isArray(result?.variants)?result.variants:[];
      if(variants.length!==poseVariationCount)throw new Error('Venice returned an incomplete pose set. Try again.');
      setPoseVariationPlan({source,workflowId:generation.workflow?.id||'',variants:variants.map((item,index)=>({...item,id:index}))});
    }catch(error){setPoseVariationError(error?.response?.data?.detail||error.message||'Venice could not plan pose variations.');}
    finally{setPoseVariationBusy(false);}
  }
  function queuePoseVariations(){
    if(!poseVariationPlan)return;
    if(poseVariationPlan.source!==description.trim()){setPoseVariationError('The scenario changed after planning. Rebuild the pose set first.');return;}
    if(poseVariationPlan.workflowId!==(generation.workflow?.id||'')){setPoseVariationError('The selected workflow changed. Rebuild the pose set for this workflow.');return;}
    const prompts=poseVariationPlan.variants.map(item=>String(item.positive||'').trim()).filter(Boolean);
    if(prompts.length!==poseVariationCount){setPoseVariationError('Each pose needs a prompt before it can be queued.');return;}
    const added=generation.queuePromptBatch(prompts);
    if(added){setPoseVariationNotice(`Queued ${prompts.length} pose variations with the selected workflow.`);setPoseVariationPlan(null);setPoseVariationError('');}
  }
  async function editOriginalImage() {
    const sourceRenderId=location.state?.sourceRenderId;
    const sourceOutputUrl=location.state?.sourceOutputUrl;
    if(!sourceRenderId || !sourceOutputUrl){setError('The original Gallery image is unavailable. Open it from Gallery again.');return;}
    setOpeningEdit(true);setError('');
    try {
      const source=await endpoints.prepareRenderReference(sourceRenderId,sourceOutputUrl);
      if(fileUrl.current){URL.revokeObjectURL(fileUrl.current);fileUrl.current='';}
      setReferenceSource(source);setFile(null);setSourceUrl(sourceOutputUrl);setInstruction('');
      setMode('image');setPanel('prompt');setShowStart(false);setSelectedOutput('');
      setIdeaAssistant({busy:false,suggestion:null,error:''});generation.clearResults();
    } catch(error) {
      setError(error?.response?.data?.detail || error.message || 'Could not prepare the original image for editing.');
    } finally {setOpeningEdit(false);}
  }
  function applyImprovedIdea() {
    const suggestion=ideaAssistant.suggestion;
    if(!suggestion)return;
    const currentSource=(suggestion.mode==='image'?instruction:description).trim();
    if(suggestion.source!==currentSource){setIdeaAssistant(current=>({...current,error:'Your text changed after this suggestion. Improve it again before applying.'}));return;}
    if(suggestion.mode==='image')setInstruction(suggestion.positive);
    else setDescription(suggestion.positive);
    if(suggestion.revision)setVeniceChangeRequest('');
    setIdeaAssistant({busy:false,suggestion:null,error:''});
  }
  const addPerson = () => {
    setPeople(current=>applyWorkspaceRelationship([...current,previewPerson()],relationship));
    setActive(people.length);
  };
  function selectPanel(next) {
    setPanel(next);setDetailQuery('');setCategory(next==='scene'?'scene':'identity');
  }
  function selectMode(next) {
    if(locked)return;
    setShowStart(false);
    setMode(next);generation.clearResults();setSelectedOutput('');setError('');
    selectPanel(next==='character'?'character':'prompt');
  }
  function upload(event) {
    const next=event.target.files?.[0];event.target.value='';if(!next)return;
    if(!['image/jpeg','image/png','image/webp'].includes(next.type) || !next.size || next.size>20*1024*1024){setError('Choose a JPG, PNG or WebP image under 20 MB.');return;}
    if(fileUrl.current)URL.revokeObjectURL(fileUrl.current);
    if(fileUrl.current)URL.revokeObjectURL(fileUrl.current);fileUrl.current=URL.createObjectURL(next);setSourceUrl(fileUrl.current);setFile(next);setReferenceSource(null);void saveStudioReference(next);setError('');generation.clearResults();
  }
  async function loadCharacters() {
    open({type:'library',title:'Your characters'});setLibraryState('loading');
    try {const rows=await endpoints.listCharacters();if(mounted.current){setCharacters(rows);setLibraryState('ready');}}
    catch {if(mounted.current)setLibraryState('error');}
  }
  async function loadSavedIdeas() {
    setSavedIdeaState('loading');
    try {const items=await endpoints.listImageIdeas();if(mounted.current){setSavedIdeas(Array.isArray(items)?items:[]);setSavedIdeaState('ready');}}
    catch {if(mounted.current)setSavedIdeaState('error');}
  }
  async function loadIdeaTaxonomy() {
    try {const taxonomy=await endpoints.getImageIdeaTaxonomy();if(mounted.current && Array.isArray(taxonomy?.groups))setIdeaTaxonomy(taxonomy);}
    catch {}
  }
  function openIdeaCategoryManager() {
    setIdeaTaxonomyDraft(JSON.parse(JSON.stringify(ideaTaxonomy)));
    setShowIdeaTaxonomy(true);
  }
  function updateIdeaTaxonomyGroup(index,patch) {
    setIdeaTaxonomyDraft(current=>({...current,groups:current.groups.map((group,i)=>i===index?{...group,...patch}:group)}));
  }
  function toggleIdeaTag(current,setter,option) {
    const values=splitIdeaTags(current);
    setter(values.includes(option)?values.filter(value=>value!==option).join(', '):splitIdeaTags([...values,option].join(', ')).join(', '));
  }
  async function saveIdeaTaxonomy() {
    const groups=(ideaTaxonomyDraft.groups || []).map(group=>({...group,name:String(group.name||'').trim(),options:(group.options || []).map(option=>String(option||'').trim()).filter(Boolean)})).filter(group=>group.name && group.options.length);
    if(!groups.some(group=>group.id==='cast' && group.options.some(option=>option.toLowerCase()==='uncategorized'))){setError('Keep the “Uncategorized” option in the Cast group.');return;}
    setIdeaTaxonomyBusy(true);setError('');
    try {const saved=await endpoints.saveImageIdeaTaxonomy({groups});setIdeaTaxonomy(saved);setShowIdeaTaxonomy(false);}
    catch(error){setError(error?.response?.data?.detail || error.message || 'Could not save categories.');}
    finally {setIdeaTaxonomyBusy(false);}
  }
  function openSavedIdeas() {
    open({type:'saved_ideas',title:'Scenario files'});
    setQuery('');setSavedIdeaFolderFilter('');setSavedIdeasPage(0);setSelectedSavedIdeaId('');setEditingSavedIdeaId('');setEditingSavedPromptId('');setShowIdeaTaxonomy(false);
    void loadSavedIdeas();void loadIdeaTaxonomy();
  }
  async function createIdeaFolder() {
    const name=window.prompt('Name this folder');
    const folder=name?.trim();
    if(!folder)return;
    if(ideaCastCategories.some(value=>value.toLowerCase()===folder.toLowerCase())){setError('A folder with that name already exists.');return;}
    const groups=(ideaTaxonomy.groups || []).map(group=>group.id==='cast'?{...group,options:[...(group.options || []),folder]}:group);
    setIdeaTaxonomyBusy(true);setError('');
    try {
      const saved=await endpoints.saveImageIdeaTaxonomy({groups});
      setIdeaTaxonomy(saved);setIdeaTaxonomyDraft(saved);
      setSavedIdeaFolderFilter('cast::'+folder);setSavedIdeasPage(0);setSelectedSavedIdeaId('');
    } catch(error) {setError(error?.response?.data?.detail || error.message || 'Could not create this folder.');}
    finally {setIdeaTaxonomyBusy(false);}
  }
  async function loadScenarioFolders() {
    try {const folders=await endpoints.listImageIdeaFolders();setIdeaFolders(folders || []);return folders || [];}
    catch(error){setError(error?.response?.data?.detail || error.message || 'Could not load scenario folders.');return [];}
  }
  function openSaveIdea() {
    const firstLine=description.trim().split(/[\r\n.!?]/).find(part=>part.trim()) || '';
    setSavedIdeaName(firstLine.trim().slice(0,80));
    setSavedIdeaCategory('Uncategorized');setSavedIdeaTags('');setSavedIdeaFolderId('');void loadScenarioFolders().then(folders=>{const first=folders.find(folder=>!folder.parent_id);if(first)setSavedIdeaFolderId(first.id);});
    open({type:'save_idea',title:'Save scenario to a folder'});
  }
  async function saveImageIdea() {
    const name=savedIdeaName.trim();
    if(!name){setError('Give this idea a name before saving.');return;}
    if(!description.trim()){setError('Write an image idea before saving it.');return;}
    setSavedIdeaBusy(true);setError('');
    try {
      const saved=await endpoints.createImageIdea({
        name,description:description.trim(),cast_category:savedIdeaCategory,folder_id:savedIdeaFolderId,tags:splitIdeaTags(savedIdeaTags),scene_overrides:sceneOverrides,
        workflow_id:generation.workflow?.id || '',workflow_name:generation.workflow?.name || '',
        count:Number(count),shape,scene_name:sceneName,negative_prompt:generation.negative || '',
        seed:generation.seed!=='' && Number.isSafeInteger(Number(generation.seed))?Number(generation.seed):null,
        selected_lora:generation.lora?.name?generation.lora:{},
      });
      setSavedIdeas(current=>[saved,...current.filter(item=>item.id!==saved.id)]);
      setSavedIdeaState('ready');closeDialog();
    } catch(error) {
      setError(error?.response?.data?.detail || error.message || 'Could not save this image idea.');
    } finally {setSavedIdeaBusy(false);}
  }
  function applySavedIdea(idea) {
    const savedWorkflow=generation.workflows.find(workflow=>workflow.id===idea.workflow_id);
    setDescription(idea.description || '');
    setSceneOverrides(idea.scene_overrides || {});
    setCount(normalizeBatchCount(idea.count));
    setShape(['Portrait','Square','Landscape'].includes(idea.shape)?idea.shape:'Portrait');
    setSceneName(idea.scene_name || 'Use current scene');
    generation.setNegative(idea.negative_prompt || '');
    generation.setSeed(idea.seed==null?'':String(idea.seed));
    generation.setLora(idea.selected_lora || {name:'',strength:0.8,triggerWords:[]});
    if(savedWorkflow)generation.chooseWorkflow(savedWorkflow.id);
    setMode('describe');setPanel('prompt');setShowStart(false);setSelectedOutput('');generation.clearResults();
    setError(idea.workflow_id && !savedWorkflow?'The saved workflow is no longer available. Choose another workflow under Output.':'');
    setIdeaAssistant({busy:false,suggestion:null,error:''});closeDialog();
  }
  function editSavedIdeaLabels(idea) {
    setEditingSavedPromptId('');
    setEditingSavedIdeaId(idea.id);
    setEditingSavedIdeaName(idea.name || '');
    setEditingSavedIdeaDescription(idea.description || '');
    setEditingSavedIdeaCategory(ideaCastCategories.includes(idea.cast_category)?idea.cast_category:'Uncategorized');
    setEditingSavedIdeaTags((idea.tags || []).join(', '));
  }
  async function saveSavedIdeaLabels(idea) {
    const name=editingSavedIdeaName.trim(), description=editingSavedIdeaDescription.trim();
    if(!name || !description){setError('Add both an idea name and prompt before saving.');return;}
    setSavedIdeaBusy(true);setError('');
    try {
      const updated=await endpoints.updateImageIdea(idea.id,{...idea,name,description,cast_category:editingSavedIdeaCategory,tags:splitIdeaTags(editingSavedIdeaTags)});
      setSavedIdeas(current=>current.map(item=>item.id===updated.id?updated:item));
      setEditingSavedIdeaId('');
    } catch(error) {
      setError(error?.response?.data?.detail || error.message || 'Could not update this saved idea.');
    } finally {setSavedIdeaBusy(false);}
  }
  function editSavedIdeaPrompt(idea) {
    setEditingSavedIdeaId('');
    setEditingSavedPromptId(idea.id);
    setSavedIdeaChangeRequest('');
    setSavedIdeaPromptSuggestion('');
    setSavedIdeaPromptError('');
  }
  async function requestSavedIdeaPromptEdit(idea) {
    const changeRequest=savedIdeaChangeRequest.trim();
    if(!changeRequest){setSavedIdeaPromptError('Describe the change you want Venice to make.');return;}
    setSavedIdeaPromptBusy(true);setSavedIdeaPromptError('');setSavedIdeaPromptSuggestion('');
    try {
      const result=await endpoints.aiEditSavedImageIdeaVenice(idea.description || '',changeRequest,idea.workflow_name || '');
      const positive=String(result?.positive || '').trim();
      if(!positive)throw new Error('Venice returned an empty prompt.');
      setSavedIdeaPromptSuggestion(positive);
    } catch(error) {
      setSavedIdeaPromptError(error?.response?.data?.detail || error.message || 'Could not revise this saved idea with Venice.');
    } finally {setSavedIdeaPromptBusy(false);}
  }
  async function saveSavedIdeaPrompt(idea) {
    const description=savedIdeaPromptSuggestion.trim();
    if(!description){setSavedIdeaPromptError('Review the revised prompt before saving it.');return;}
    setSavedIdeaPromptBusy(true);setSavedIdeaPromptError('');
    try {
      const updated=await endpoints.updateImageIdea(idea.id,{...idea,description});
      setSavedIdeas(current=>current.map(item=>item.id===updated.id?updated:item));
      setEditingSavedPromptId('');setSavedIdeaPromptSuggestion('');setSavedIdeaChangeRequest('');
    } catch(error) {
      setSavedIdeaPromptError(error?.response?.data?.detail || error.message || 'Could not save the revised idea.');
    } finally {setSavedIdeaPromptBusy(false);}
  }
  async function deleteSavedIdea(idea) {
    if(!window.confirm('Delete "' + idea.name + '" from Saved ideas?'))return;
    setSavedIdeaBusy(true);
    try {await endpoints.deleteImageIdea(idea.id);setSavedIdeas(current=>current.filter(item=>item.id!==idea.id));}
    catch(error){setError(error?.response?.data?.detail || error.message || 'Could not delete this saved idea.');}
    finally {setSavedIdeaBusy(false);}
  }
  function chooseCharacter(character) {
    setPeople(current=>current.map((p,index)=>index===active?previewPerson(character):p));
    generation.clearResults();closeDialog();selectPanel('character');
  }
  function resetCharacter() {
    setPeople(current=>current.map((p,index)=>index===active?previewPerson():p));generation.clearResults();closeDialog();
  }
  function resetWorkspace() {
    clearNextDraft.current=true;setDraftClearVersion(version=>version+1);void clearStudioReference();
    if(fileUrl.current)URL.revokeObjectURL(fileUrl.current);
    fileUrl.current='';setFile(null);setSourceUrl('');
    setMode('character');setPeople([previewPerson()]);setActive(0);setRelationship('Choose later');
    setDescription('');setInstruction('');setPreserveFace(true);setCount(1);setShape('Portrait');setReferenceSource(null);setOpeningEdit(false);
    setSceneName('Use current scene');setSceneOverrides({});setPanel('character');setCategory('scenario');
    setBodyGroup('build');setOutfitGroup('outfit');setIntimateGroup('grooming');setShowInactiveWardrobe(false);
    setAdvancedOpen(false);setDetailQuery('');setSelectedOutput('');setError('');
    setIdeaAssistant({busy:false,suggestion:null,error:''});setShowStart(true);
    generation.resetControls();generation.clearResults();setDialog(null);setReturnToInspector(false);
  }
  const choiceField=dialog?.type==='field'?sectionFor(dialog.section)?.fields.find(field=>field.key===dialog.field):null;
  const savedChoice=sceneOverrides[`${dialog?.section}.${dialog?.field}`];
  const choiceValue=mode==='describe' && !Object.prototype.hasOwnProperty.call(sceneOverrides,`${dialog?.section}.${dialog?.field}`)?undefined:typeof savedChoice==='object'&&savedChoice!==null?savedChoice.value:person.dna[dialog?.section]?.[dialog?.field];
  const [sliderDraft,setSliderDraft]=useState('');
  useEffect(()=>{if(dialog?.type==='field' && choiceField?.type==='slider')setSliderDraft(String(choiceValue ?? choiceField.defaultValue ?? choiceField.min));},[dialog?.type,dialog?.section,dialog?.field,choiceField?.type,choiceField?.defaultValue,choiceField?.min,choiceValue]);
  const choices=choiceField?studioFeatureOptions(dialog.section,dialog.field).filter(option=>option.label.toLowerCase().includes(query.toLowerCase()) &&
    (choiceGroup==='All' || choiceField.groups?.find(group=>group.name===choiceGroup)?.options.includes(option.value))):[];

  function renderField(section,field) {
    const value=person.dna[section]?.[field.key];
    const summary=section==='physique'?sizeControlSummary(field.key,person.dna.physique):null;
    const text=summary || (Array.isArray(value)?value.map(v=>field.optionLabels?.[v] || v).join(', '):field.optionLabels?.[value] || value);
    const disabled=!!person.locks[section] || !!person.field_locks[section]?.[field.key] ||
      (section==='wardrobe' && field.key!=='outfit_set' && wardrobeFieldDisabled(field.key,person.dna.wardrobe));
    const suffix=section==='physique' && ['bust_scale','butt_scale','hip_scale','thigh_scale','waist_scale'].includes(field.key)?' · slider':'';
    return <button key={`${section}.${field.key}`} type="button" className="cs-field" disabled={disabled} onClick={()=>open({type:'field',section,field:field.key,title:field.label})}>
      <span><small>{field.label}{suffix}</small><strong>{mode==='describe' && !Object.prototype.hasOwnProperty.call(sceneOverrides,`${section}.${field.key}`)?'Use prompt description':text===0?'0':text || 'Not selected'}</strong></span>
      <span className="cs-field-action">{disabled?(person.locks[section] || person.field_locks[section]?.[field.key]?'Locked':'Change mode'): <ChevronRight size={15}/>}</span>
    </button>;
  }
  const allowed=panel==='scene'?sceneSections:characterSections;
  const groups=category==='physique'?BODY_GROUPS:category==='intimate'?INTIMATE_DETAIL_GROUPS:category==='wardrobe'?wardrobeGroups(sectionFor('wardrobe').fields).filter(group=>showInactiveWardrobe || group.fields.some(field=>!wardrobeFieldDisabled(field.key,person.dna.wardrobe))):[];
  const groupKey=category==='physique'?bodyGroup:category==='intimate'?intimateGroup:groups.some(group=>group.key===outfitGroup)?outfitGroup:groups[0]?.key;
  const activeFields=(sectionFor(category)?.fields || []).filter(field=>
    category==='identity'?field.key!=='name':category==='physique'?BODY_GROUPS.find(group=>group.key===bodyGroup)?.fields.includes(field.key):
    category==='intimate'?INTIMATE_DETAIL_GROUPS.find(group=>group.key===intimateGroup)?.fields.includes(field.key):category==='wardrobe'?field.key!=='outfit_mode' && (showInactiveWardrobe || !wardrobeFieldDisabled(field.key,person.dna.wardrobe)) && groups.find(group=>group.key===groupKey)?.fields.some(f=>f.key===field.key):true);
  const matched=matchingWorkspaceFields(allowed.map(key=>({...sectionFor(key),title:sectionNames[key]})),detailQuery).filter(item=>item.section!=='identity' || item.field.key!=='name');
  const directory=studioCategoryDirectory().filter(item=>mode==='character' || item.panel==='scene');
  const guidedStep=mode==='character'?(panel==='output'?'output':panel==='scene'?'scene':category==='scenario'?'people':'look'):null;
  const guidedStepIndex=guidedSteps.findIndex(step=>step.id===guidedStep);
  const guidedStepInfo=guidedSteps[guidedStepIndex] || guidedSteps[0];
  const goToGuidedStep=step=>{
    setDetailQuery('');
    if(step==='people'){setPanel('character');setCategory('scenario');return;}
    if(step==='look'){setPanel('character');setCategory('identity');return;}
    if(step==='scene'){setPanel('scene');setCategory('scene');return;}
    if(step==='output'){setPanel('output');}
  };
  const navigationContent=<nav className="cs-navigation" aria-label="Studio navigation">{navigation.map(item=><Link key={item.to} to={item.to} aria-current={item.to==='/create'?'page':undefined}><item.icon size={21} strokeWidth={1.7}/><span>{item.label}</span></Link>)}</nav>;
  const castTabs=<div className="cs-cast-tabs" role="tablist" aria-label="Edit each character">{people.map((p,index)=><button key={index} type="button" role="tab" aria-selected={active===index} className={`cs-cast-tab${active===index?' is-active':''}`} onClick={()=>setActive(index)}><span className="cs-cast-letter">{subjectLetter(index)}</span><span><strong>Character {subjectLetter(index)}</strong><small>{p.name || 'New character'}</small></span></button>)}</div>;
  const castTypeSelect=<label className="cs-label cs-cast-type-select">Cast type<select aria-label="Cast type" value={relationship} onChange={event=>changeRelationship(event.target.value)}>{castRelationships.map(option=><option key={option.value} value={option.value}>{option.label}</option>)}</select></label>;

  const inspectorContent=<>
    <div className="cs-inspector-heading"><span className="cs-eyebrow">WORKSPACE</span><h2>{panel==='output'?'Output settings':panel==='scene'?'Build the scene':panel==='prompt'?(mode==='image'?'Describe the edit':'Describe your image'):'Your character'}</h2></div>
    {mode==='character' && <section className="cs-guided-flow" aria-label="Guided create steps"><div className="cs-guided-flow-heading"><div><span className="cs-eyebrow">GUIDED CREATE · {guidedStepIndex+1} / {guidedSteps.length}</span><h3>{guidedStepInfo.label}</h3><p>{guidedStepInfo.description}</p></div><span className="cs-guided-flow-status">{guidedStepInfo.short}</span></div><div className="cs-guided-steps" role="tablist" aria-label="Create steps">{guidedSteps.map((step,index)=>{const Icon=step.icon;return <button key={step.id} type="button" role="tab" aria-selected={guidedStep===step.id} aria-label={`${index+1}. ${step.label}`} onClick={()=>goToGuidedStep(step.id)}><span className="cs-guided-step-number">{index+1}</span><Icon size={14}/><span>{step.label}</span></button>;})}</div><div className="cs-guided-advance">{guidedStepIndex>0 && <button type="button" className="cs-text-button" onClick={()=>goToGuidedStep(guidedSteps[guidedStepIndex-1].id)}>Back</button>}{guidedStepIndex<guidedSteps.length-1 && <button type="button" className="cs-guided-next" onClick={()=>goToGuidedStep(guidedSteps[guidedStepIndex+1].id)}>Continue to {guidedSteps[guidedStepIndex+1].label}<ChevronRight size={14}/></button>}{guidedStep==='output' && <span className="cs-guided-ready">Review your setup, then generate below.</span>}</div></section>}
    {(generation.busy==='Generating' || generation.pending) && <p className="cs-live-edit-note" role="status">Your current render keeps the settings it was submitted with. Changes here are ready for the next render.</p>}
    <fieldset disabled={locked} className="cs-controls">
      {mode==='character' && panel!=='character' && <section className="cs-cast-strip" aria-label="Current cast"><div className="cs-cast-strip-heading"><div><span className="cs-eyebrow">CURRENT CAST</span><strong>{people.length} {people.length===1?'person':'people'}</strong></div><span className="cs-note">Select a character to edit</span></div>{castTabs}{castTypeSelect}</section>}
      {panel==='character' && <>
        <div className="cs-person-editor">
          <div className="cs-person-editor-heading"><div><span className="cs-eyebrow">EDIT EACH CHARACTER</span><strong>{people.length>1?`Character A · Character ${subjectLetter(people.length-1)}`:'Character A'}</strong></div><span className="cs-cast-count">{people.length} {people.length===1?'person':'people'}</span></div>
          {castTabs}
          <select className="cs-sr-only" aria-label="Selected person" value={active} onChange={event=>setActive(Number(event.target.value))}>{people.map((p,index)=><option key={index} value={index}>Character {subjectLetter(index)} · {p.name}</option>)}</select>
          <div className="cs-person-actions">{people.length<4 && <button type="button" className="cs-square" aria-label="Add another person" title="Add another person (up to 4)" onClick={addPerson}><Plus size={18}/><span>Add person</span></button>}{people.length>1 && <button type="button" className="cs-text-button" onClick={()=>{setPeople(current=>current.filter((_,index)=>index!==active));setActive(Math.max(0,active===people.length-1?active-1:active));}}>Remove Character {subjectLetter(active)}</button>}</div>
        </div>
        <label className="cs-label">Character name<input value={person.name} onChange={event=>setPeople(current=>current.map((p,index)=>index===active?{...p,name:event.target.value}:p))}/></label>
        <div className="cs-inline-actions"><button type="button" onClick={loadCharacters}>Use saved character</button><button type="button" onClick={()=>open({type:'new',title:'Start a new character?'})}>Start fresh</button></div>
        {people.length>1 && category!=='scenario' && <label className="cs-label">How are they connected?<select aria-label="Relationship" value={relationship} onChange={event=>changeRelationship(event.target.value)}>{castRelationships.map(option=><option key={option.value} value={option.value}>{option.label}</option>)}</select><small className="cs-note">{['twins','identical twins','sisters','mother and daughter','stepmom and stepdaughter','aunt and niece','grandma and granddaughter'].includes(relationship)?'Family preset aligns heritage, skin tone, hair color and texture, and key facial traits. Edit a linked trait on any subject to update the others. Ages and expressions stay individual unless you change an age.':'This guides their shared composition and relationship cues. Each person keeps separate appearance settings.'}</small></label>}
      </>}
      {panel==='prompt' && <>
        {mode==='image' && <label className="cs-upload"><ImagePlus size={24}/><strong>{file?.name || (referenceSource?.name?'Original Gallery image':'Choose a starting image')}</strong><span>{referenceSource?.name?'Using the selected Gallery render as the source image.':'JPG, PNG or WebP · up to 20 MB'}</span><input aria-label="Starting image" type="file" accept="image/jpeg,image/png,image/webp" onChange={upload}/></label>}
        {mode==='image' && <label className="cs-preserve-toggle"><input type="checkbox" checked={preserveFace} onChange={event=>setPreserveFace(event.target.checked)}/><span><strong>Keep face and identity consistent</strong><small>Ultra Studio adds this instruction to your edit. Results depend on the selected model.</small></span></label>}
        <label className="cs-label">{mode==='image'?'What should change?':'Your image idea'}<textarea aria-label="Image description" rows={7} value={mode==='image'?instruction:description} onChange={event=>mode==='image'?setInstruction(event.target.value):setDescription(event.target.value)} placeholder={mode==='image'?'Change the jacket to navy. Keep everything else.':'A relaxed portrait in a bright studio, soft daylight…'}/></label>
        {mode==='describe' && <div className="cs-saved-idea-actions" aria-label="Saved image idea actions">
          <button type="button" onClick={openSaveIdea} disabled={!description.trim() || savedIdeaBusy}>Save this idea</button>
          <button type="button" onClick={openSavedIdeas} disabled={savedIdeaBusy}>Saved ideas{savedIdeas.length?' (' + savedIdeas.length + ')':''}</button>
          {exactImageRecipe && <button type="button" onClick={editOriginalImage} disabled={openingEdit || locked}>{openingEdit?'Preparing original…':'Edit this original image'}</button>}
        </div>}
        {['describe','image'].includes(mode) && <section className="cs-ai-idea" aria-label={mode==='image'?'Improve image edit with Ollama':'Improve image idea with Ollama'}>
          <div><strong>{mode==='image'?'Need help shaping the edit?':'Need help shaping the idea?'}</strong><p className="cs-note">{mode==='image'?'Ollama can make your edit instruction clearer while preserving the source details you did not ask to change. Review it before applying.':'Venice can structure a rough idea or make a requested change to an existing scenario. Review the result before using it; it won’t start a render.'}</p></div>
          <div className="cs-inline-actions">
            {generation.settings?.ai_provider==='ollama' && <button type="button" disabled={ideaAssistant.busy || locked} onClick={()=>improveImageIdea('ollama')}>
              {ideaAssistant.busy && ideaAssistant.provider==='ollama'?'Improving…':mode==='image'?'Improve edit with Ollama':'Improve idea with Ollama'}
            </button>}
            {mode==='describe' && <>
              <label className="cs-label cs-venice-change-label">Small changes for Venice<textarea rows={2} maxLength={3000} value={veniceChangeRequest} onChange={event=>setVeniceChangeRequest(event.target.value)} placeholder="Change her outfit to a red sari; keep the same people, pose, and lighting."/></label>
              <button type="button" disabled={ideaAssistant.busy || locked || !description.trim()} onClick={reviseImageIdeaWithVenice}>{ideaAssistant.busy && ideaAssistant.provider==='venice'&&ideaAssistant.task==='revision'?'Revising…':'Revise scenario with Venice'}</button>
              <button type="button" disabled={ideaAssistant.busy || locked} onClick={()=>improveImageIdea('venice')}>
                {ideaAssistant.busy && ideaAssistant.provider==='venice'&&!ideaAssistant.suggestion?.revision?'Structuring…':'Structure idea with Venice'}
              </button>
            </>}
            {mode==='image' && generation.settings?.ai_provider!=='ollama' && <Link to="/settings" className="cs-text-button">Choose Ollama in Settings</Link>}
          </div>
          {ideaAssistant.error && <p className="cs-error" role="alert">{ideaAssistant.error}</p>}
          {ideaAssistant.suggestion && <div className="cs-ai-suggestion">
            <label className="cs-label">{ideaAssistant.suggestion.mode==='image'?'Suggested edit instruction':ideaAssistant.suggestion.revision?'Suggested scenario revision':'Suggested image idea'}<textarea aria-label={ideaAssistant.suggestion.mode==='image'?'Ollama improved edit instruction':ideaAssistant.suggestion.revision?'Venice revised scenario':'Improved image idea'} rows={6} value={ideaAssistant.suggestion.positive} onChange={event=>setIdeaAssistant(current=>({...current,suggestion:{...current.suggestion,positive:event.target.value}}))}/></label>
            {ideaAssistant.suggestion.source!==(ideaAssistant.suggestion.mode==='image'?instruction:description).trim() && <p className="cs-note" role="status">Your text changed after this suggestion. Ask the selected assistant again to refresh it.</p>}
            <div className="cs-inline-actions"><button type="button" disabled={ideaAssistant.suggestion.source!==(ideaAssistant.suggestion.mode==='image'?instruction:description).trim() || !ideaAssistant.suggestion.positive.trim()} onClick={applyImprovedIdea}>{ideaAssistant.suggestion.mode==='image'?'Use improved edit':ideaAssistant.suggestion.revision?'Use revised scenario':'Use improved idea'}</button><button type="button" className="cs-text-button" onClick={()=>setIdeaAssistant({busy:false,suggestion:null,error:''})}>Discard</button></div>
          </div>}
          {mode==='describe' && <section className={`cs-pose-variation-panel${poseVariationEnabled?' is-active':''}`}>
            <div><strong>Pose variations with Venice</strong><p>Keep the scenario and selected workflow. Venice changes the pose direction for each image; review the set before queueing.</p></div>
            <label className="cs-pose-variation-toggle">
              <input type="checkbox" checked={poseVariationEnabled} onChange={event=>{setPoseVariationEnabled(event.target.checked);setPoseVariationPlan(null);setPoseVariationError('');setPoseVariationNotice('');}}/>
              <span><strong>Enable pose variation batch</strong><small>When active, Venice prepares separate pose prompts. Review them before any images are queued.</small></span>
              <b>{poseVariationEnabled?'ACTIVE':'OFF'}</b>
            </label>
            {poseVariationEnabled && <>
              <label className="cs-label">Number of images<select value={poseVariationCount} onChange={event=>{setPoseVariationCount(Number(event.target.value));setPoseVariationPlan(null);setPoseVariationError('');}}><option value={5}>5 images</option><option value={10}>10 images</option><option value={15}>15 images</option><option value={20}>20 images</option></select></label>
              <button type="button" disabled={locked||poseVariationBusy||!description.trim()} onClick={preparePoseVariations}>{poseVariationBusy?'Planning poses with Venice…':'Create pose set with Venice'}</button>
              {poseVariationError&&<p className="cs-error" role="alert">{poseVariationError}</p>}
              {poseVariationNotice&&<p className="cs-note" role="status">{poseVariationNotice}</p>}
              {poseVariationPlan&&<div className="cs-pose-variation-review">
              <strong>Review {poseVariationPlan.variants.length} prompts</strong>
              {poseVariationPlan.source!==description.trim()&&<p className="cs-note">The scenario changed after planning. Create a new pose set to match it.</p>}
              {poseVariationPlan.workflowId!==(generation.workflow?.id||'')&&<p className="cs-note">The selected workflow changed. Create a new pose set for it.</p>}
              {poseVariationPlan.variants.map((item,index)=><details key={item.id}><summary>{String(index+1).padStart(2,'0')} · {item.pose}</summary><textarea rows={4} value={item.positive} onChange={event=>setPoseVariationPlan(current=>({...current,variants:current.variants.map((variant,i)=>i===index?{...variant,positive:event.target.value}:variant)}))}/></details>)}
              <div className="cs-inline-actions"><button type="button" disabled={locked||poseVariationBusy||poseVariationPlan.source!==description.trim()||poseVariationPlan.workflowId!==(generation.workflow?.id||'')} onClick={queuePoseVariations}>Queue {poseVariationPlan.variants.length} images</button><button type="button" className="cs-text-button" onClick={()=>setPoseVariationPlan(null)}>Discard set</button></div>
            </div>}
            </>}
          </section>}
        </section>}
        <CreativeInspirationPanel mode={mode==='image'?'edit':'image'} value={mode==='image'?instruction:description} disabled={locked} onChange={value=>mode==='image'?setInstruction(value):setDescription(value)}/>
        <p className="cs-note">{mode==='image'?'Describe exactly what should change. For body or wardrobe edits, name the feature and preserve pose and framing. Face consistency varies by workflow.':'Your words go to the selected workflow. Scene choices can add a coordinated setting.'}</p>
      </>}
      {(panel==='character' || panel==='scene') && <>
        {panel==='scene' && mode==='character' && <CreativeInspirationPanel mode="character" value={description} disabled={locked} onChange={setDescription}/>}
        <button type="button" className="cs-category-browser" onClick={()=>open({type:'categories',title:'All character and scene controls'})}><span className="cs-category-browser-title">Browse all controls</span><span>{directory.length} categories · every setting →</span></button>
        {category==='scenario' && <section className="cs-casting-summary"><div className="cs-casting-summary-heading"><div><h3>People &amp; casting</h3><p className="cs-note">Start with a preset or choose a custom cast type.</p></div><span className="cs-cast-count">{people.length} {people.length===1?'person':'people'}</span></div><div className="cs-template-bar"><div><strong>Saved setups</strong><small>{templates.length?`${templates.length} reusable template${templates.length===1?'':'s'}`:'Save a finished setup for later'}</small></div><button type="button" onClick={openTemplates}>{templates.length?'Manage templates':'Browse templates'}</button></div>{templates.length>0 && <div className="cs-template-list" aria-label="Quick saved templates">{templates.slice(0,3).map(template=><button key={template.id} type="button" onClick={()=>applyCreateTemplate(template)}><strong>{template.name}</strong><small>{template.people?.length || 1} {template.people?.length===1?'person':'people'} · {castRelationships.find(option=>option.value===template.relationship)?.label || 'custom'}</small></button>)}</div>}<div className="cs-cast-presets" aria-label="Quick cast presets">{castPresets.map(preset=><button key={preset.id} type="button" className="cs-cast-preset" aria-pressed={relationship===preset.relationship && people.length===pairingSubjectCount(preset.relationship)} onClick={()=>applyCastPreset(preset)}><strong>{preset.label}</strong><small>{preset.description}</small></button>)}</div>{castTypeSelect}<p className="cs-note">Choosing Twins, Sisters, or another pair automatically adds Character B when needed. Each character keeps separate controls for name, age, hair, face, body, outfit, and skin.</p>{people.length>1 && <div className="cs-casting-status"><span>Current pairing</span><strong>{castRelationships.find(option=>option.value===relationship)?.label || relationship}</strong></div>}</section>}
        {mode==='describe' && <p className="cs-note">Only details you change here are added to your prompt. {Object.keys(sceneOverrides).length>0 && <button type="button" className="cs-text-button" onClick={()=>setSceneOverrides({})}>Use prompt only</button>}</p>}
        <label className="cs-search"><span className="cs-sr-only">Find a detail</span><input type="search" aria-label="Find a detail" placeholder="Find a detail…" value={detailQuery} onChange={event=>setDetailQuery(event.target.value)}/></label>
        {!detailQuery && <>
          <div className="cs-category-grid" role="group" aria-label="Detail categories">{allowed.map(key=><button type="button" key={key} className={['physique','intimate'].includes(key)?'cs-feature-category':''} aria-pressed={category===key} onClick={()=>setCategory(key)}>{sectionNames[key]}</button>)}</div>
          {['physique','intimate'].includes(category)?<section className="cs-feature-groups" aria-label={`${sectionNames[category]} categories`}><h3>{sectionNames[category]}</h3><p className="cs-note">{category==='physique'?'Choose a body region to edit presets, shape and size sliders.':'Grooming and non-explicit anatomy details. Clothing coverage still controls which details enter the image prompt.'}</p><div role="group" aria-label="Feature groups">{groups.map(group=><button type="button" key={group.key} aria-pressed={groupKey===group.key} onClick={()=>category==='physique'?setBodyGroup(group.key):setIntimateGroup(group.key)}>{group.label}</button>)}</div></section>:!!groups.length && <label className="cs-label">Wardrobe category<select value={groupKey} onChange={event=>setOutfitGroup(event.target.value)}>{groups.map(group=><option key={group.key} value={group.key}>{group.label}</option>)}</select></label>}
          {category==='wardrobe' && <WardrobeOverview value={person.dna.wardrobe} fields={sectionFor('wardrobe').fields} disabled={locked || !!person.locks.wardrobe || !!person.field_locks.wardrobe?.outfit_mode}
            onModeChange={value=>changeField('wardrobe','outfit_mode',value)} showInactive={showInactiveWardrobe} onShowInactive={setShowInactiveWardrobe}/>}
        </>}
        <div className="cs-field-list">{detailQuery?matched.length?matched.map(item=>renderField(item.section,item.field)):<p className="cs-note" role="status">No matching details. Try another word.</p>:activeFields.map(field=>renderField(category,field))}</div>
      </>}
      {panel==='output' && <>
        {mode==='character' && <section className="cs-review-card" aria-label="Setup review"><div className="cs-review-heading"><div><span className="cs-eyebrow">SETUP REVIEW</span><h3>Ready to generate</h3></div><span className="cs-review-check">✓</span></div><div className="cs-review-chips"><span>{people.length} {people.length===1?'adult':'adults'}</span><span>{castRelationships.find(option=>option.value===relationship)?.label || 'Solo'}</span><span>{person?.dna?.scene?.environment || 'Prompt-led setting'}</span><span>{shape}</span></div><div className="cs-review-subjects">{people.map((subject,index)=><div key={index}><strong>Character {subjectLetter(index)}</strong><span>{subject.name || 'New character'} · age {subject.dna?.identity?.age || '—'}</span></div>)}</div><div className="cs-review-actions"><button type="button" onClick={()=>goToGuidedStep('people')}>Edit people</button><button type="button" onClick={()=>goToGuidedStep('look')}>Edit look</button><button type="button" onClick={()=>goToGuidedStep('scene')}>Edit scene</button><button type="button" onClick={openSaveTemplate}>Save template</button></div></section>}
        <section className="cs-model-picker" aria-label="Generation model controls">
          <div className="cs-model-picker-heading"><div><span className="cs-eyebrow">MODEL &amp; STYLE</span><h3>Choose your workflow</h3></div><span className="cs-model-picker-count">{generation.workflows.length} available</span></div>
          <label className="cs-label">Workflow<select aria-label="Workflow" value={generation.workflow?.id || ''} onChange={event=>generation.chooseWorkflow(event.target.value)}>{generation.workflows.map(workflow=><option key={workflow.id} value={workflow.id}>{workflow.name}</option>)}</select></label>
          <p className="cs-note">This controls the model, sampler, canvas, and compatible LoRA families used for the render.</p>
        </section>
        <section className="cs-batch-panel" aria-label="Photo set controls"><div className="cs-batch-heading"><div><span className="cs-eyebrow">PHOTO SET</span><h3>{count===1?'Single image':`${count}-image set`}</h3></div><span className="cs-batch-count">{count} queue {count===1?'entry':'entries'}</span></div><p className="cs-note">Each image gets its own seed and appears separately in Queue and Gallery. Keep editing while the set is being submitted.</p><div className="cs-two-columns"><label className="cs-label">Images in set<select aria-label="Images in set" value={count} onChange={event=>setCount(normalizeBatchCount(event.target.value))}>{BATCH_COUNTS.map(value=><option key={value} value={value}>{value===1?'1 · single image':`${value} images`}</option>)}</select></label><label className="cs-label">Shape<select value={shape} disabled={mode==='image'} onChange={event=>setShape(event.target.value)}>{['Portrait','Square','Landscape'].map(value=><option key={value}>{value}</option>)}</select></label></div></section>
        <p className="cs-note">{mode==='image'?"Image edits retain the selected workflow’s canvas.":count>4?`Generate will queue ${count} separate renders using the same reviewed setup.`:'Each image uses a different seed and is saved to Gallery.'}</p>
        {mode!=='image' && generation.workflow && <UniversalLoraPicker workflow={generation.workflow} value={generation.lora} onChange={generation.setLora}/>}
        <details className="cs-advanced" open={advancedOpen} onToggle={event=>setAdvancedOpen(event.currentTarget.open)}><summary>Advanced controls</summary>{advancedOpen && <div className="cs-advanced-content"><label className="cs-label">Seed · blank for random<input value={generation.seed} onChange={event=>generation.setSeed(event.target.value)}/></label><label className="cs-label">Negative prompt<textarea rows={3} value={generation.negative} onChange={event=>generation.setNegative(event.target.value)}/></label>
          <label className="cs-label">Final prompt<textarea aria-label="Final prompt" readOnly rows={5} value={generation.prompt.positive}/></label><p className="cs-note">Sampling settings come from the selected workflow.</p>{generation.saved?.id && <Link to={`/create?start=build&character=${encodeURIComponent(generation.saved.id)}`}>Reopen this character in Create</Link>}</div>}</details>
      </>}
    </fieldset>
  </>;
  const panelOptions=mode==='character'?[['character','Character',UsersRound],['scene','Scene',Layers],['output','Output',SlidersHorizontal]]:
    [['prompt',mode==='image'?'Edit':'Prompt',ImagePlus],...(mode==='describe'?[['scene','Scene',Layers]]:[]),['output','Output',SlidersHorizontal]];
  const panelTabs=<div className="cs-panel-tabs" role="group" aria-label="Editing panels">{panelOptions.map(([id,label,Icon])=><button key={id} type="button" aria-pressed={panel===id} onClick={()=>selectPanel(id)}><Icon size={16}/>{label}</button>)}</div>;
  const mobilePanelOptions=mode==='character'?[['people','People',UsersRound],['look','Look',WandSparkles],['scene','Scene',Layers],['output','Output',SlidersHorizontal]]:panelOptions;
  const mobilePanelId=mode==='character'?guidedStep:panel;
  const openMobilePanel=id=>{
    if(mode==='character' && ['people','look'].includes(id))goToGuidedStep(id);else selectPanel(id);
    open({type:'inspector',title:id==='people'?'People':id==='look'?'Look':id==='scene'?'Scene':id==='output'?'Output':id==='prompt'?(mode==='image'?'Edit':'Prompt'):id});
  };

  return <div className={`canvas-studio ${canvasExpanded?'cs-canvas-expanded':'cs-canvas-compact'}${showStart?' cs-starting':''}`} data-mode={mode}>
    <a className="cs-skip" href="#studio-canvas">Skip to canvas</a>
    <aside className="cs-rail"><Link to="/create" className="cs-mark" aria-label="Ultra Studio home">U<span>•</span></Link>{navigationContent}<span className="cs-rail-caption">ULTRA</span></aside>
    <header className="cs-header"><div className="cs-header-title"><button type="button" className="cs-mobile-menu cs-square" aria-label="Open studio navigation" onClick={()=>open({type:'navigation',title:'Ultra Studio'})}><Menu size={20}/></button><div><span className="cs-eyebrow">ULTRA STUDIO · CREATE</span><h1>{showStart?'Studio workspace':title}</h1></div><span className="cs-draft">{generation.saved?'Copy saved':draftSaved?'Draft saved in this browser':'Working draft'}</span></div><div className="cs-header-actions">{!showStart && <><button type="button" className="cs-icon-label" aria-label="All workflows" onClick={()=>setShowStart(true)}><Layers size={17}/><span>All workflows</span></button><button type="button" className="cs-icon-label cs-reset-draft" aria-label="Reset draft" title="Reset draft" onClick={()=>open({type:'reset',title:'Reset this draft?'})}><span>Reset draft</span></button></>}{!showStart && mode==='character' && <><button type="button" className="cs-icon-label" disabled={locked} onClick={()=>open({type:'randomizers',title:'Randomize'})}><Shuffle size={17}/><span>Randomize</span></button><button type="button" className="cs-save" disabled={locked} onClick={generation.save}>{generation.busy==='Saving'?'Saving…':'Save a copy'}</button></>}</div></header>
    {showStart ? <main id="studio-canvas" tabIndex={-1} className="cs-start-hub">
      <div className="cs-start-intro"><span className="cs-eyebrow">ONE WORKSPACE · EVERY WORKFLOW</span><h2>What are we creating?</h2><p>Start with a person, an image, or a video. You can refine the details as you go.</p>{hasDraft && <button type="button" className="cs-resume" onClick={()=>setShowStart(false)}>Resume your saved draft <ChevronRight size={16}/></button>}</div>
      <div className="cs-start-grid" aria-label="Choose a creation workflow">
        <section className="cs-start-group cs-start-featured" aria-labelledby="cs-start-people">
          <div className="cs-start-group-heading"><span className="cs-start-icon"><UsersRound size={22}/></span><div><h3 id="cs-start-people">Create a character</h3><p>Build their look, then carry it into a guided photoshoot.</p></div></div>
          <button type="button" className="cs-start-action cs-start-action-primary" onClick={()=>selectMode('character')}>Build a character in Studio <ChevronRight size={17}/></button>
          <Link className="cs-start-action" to="/shoots">Plan with a saved character <ChevronRight size={17}/></Link>
        </section>
        <section className="cs-start-group" aria-labelledby="cs-start-image">
          <div className="cs-start-group-heading"><span className="cs-start-icon"><Images size={22}/></span><div><h3 id="cs-start-image">Create or edit an image</h3><p>Describe a new image or make a controlled change to a photo.</p></div></div>
          <button type="button" className="cs-start-action" onClick={()=>selectMode('describe')}><span><Type size={16}/>Text to image</span><ChevronRight size={17}/></button>
          <button type="button" className="cs-start-action" onClick={()=>selectMode('image')}><span><ImagePlus size={16}/>Edit a personal photo</span><ChevronRight size={17}/></button>
        </section>
        <section className="cs-start-group" aria-labelledby="cs-start-video">
          <div className="cs-start-group-heading"><span className="cs-start-icon"><Clapperboard size={22}/></span><div><h3 id="cs-start-video">Create a video</h3><p>Start from a written scene or animate an existing image.</p></div></div>
          <Link className="cs-start-action" to="/create/text-video"><span><Type size={16}/>Text to video</span><ChevronRight size={17}/></Link>
          <Link className="cs-start-action" to="/create/video"><span><Video size={16}/>Animate an image</span><ChevronRight size={17}/></Link>
        </section>
      </div>
      <div className="cs-start-footer"><span>One workspace includes every character, scene, wardrobe, and camera control.</span></div>
    </main> : <>
    <main id="studio-canvas" tabIndex={-1} className="cs-canvas-area">
      <div className="cs-canvas-toolbar"><div className="cs-modes" role="group" aria-label="Creation mode">{modes.map(item=><button key={item.id} type="button" disabled={locked} aria-pressed={mode===item.id} onClick={()=>selectMode(item.id)}>{item.label}</button>)}<Link className="cs-mode-video" to="/create/video" title="Animate an image"><Video size={14}/><span>Image to video</span></Link></div><div className="cs-canvas-toolbar-actions"><span className="cs-canvas-meta">{mode==='image'?'Reference edit':shape}</span>{mode==='character'&&<button type="button" className="cs-canvas-size-toggle" aria-label={canvasExpanded?'Use compact preview':'Expand preview'} onClick={()=>setCanvasExpanded(value=>!value)}>{canvasExpanded?<Minimize2 size={15}/>:<Maximize2 size={15}/>}<span>{canvasExpanded?'Compact preview':'Expand preview'}</span></button>}</div></div>
      {mode==='character' && <div className="cs-workflow-strip" data-testid="guided-workflow-strip" aria-label="Guided create workflow">
        <div className="cs-workflow-strip-label"><span className="cs-eyebrow">WORKFLOW</span><strong>{guidedStepIndex+1} / {guidedSteps.length} · {guidedStepInfo.label}</strong></div>
        <div className="cs-workflow-strip-steps" role="tablist" aria-label="Guided creation steps">{guidedSteps.map((step,index)=>{const Icon=step.icon;return <button key={step.id} type="button" role="tab" aria-selected={guidedStep===step.id} aria-label={`${index+1}. ${step.label}`} onClick={()=>goToGuidedStep(step.id)}><span className="cs-workflow-step-number">{index+1}</span><Icon size={14}/><span>{step.label}</span></button>;})}</div>
        {guidedStepIndex<guidedSteps.length-1 && <button type="button" className="cs-workflow-strip-next" onClick={()=>goToGuidedStep(guidedSteps[guidedStepIndex+1].id)}>Next: {guidedSteps[guidedStepIndex+1].label}<ChevronRight size={14}/></button>}
      </div>}
      <div className="cs-stage">
        {canvasImage?<figure className="cs-image-frame"><img src={mediaUrl(canvasImage)} alt={output?'Generated result':'Selected reference'}/>{!output && <figcaption>Reference image · edits appear after generation</figcaption>}</figure>:<div className="cs-empty"><span className="cs-empty-symbol"><WandSparkles size={32} strokeWidth={1.3}/></span><span className="cs-eyebrow">YOUR NEXT CREATION</span><h2>Make something<br/>uniquely yours.</h2><p>{mode==='character'?'Shape a character in the panel. Your image will take center stage.':mode==='describe'?'Describe an image in the editing panel, then generate.':'Choose a starting image and describe the change.'}</p>{mode==='character' && <button type="button" className="cs-empty-action" disabled={locked} onClick={loadCharacters}><UsersRound size={17}/>Use a saved character<ChevronRight size={16}/></button>}</div>}
        {(generation.pending || generation.busy==='Generating') && <div className="cs-generating" role="status" data-testid="workspace-render-status"><span/><div><strong>{renderStatus || (generation.busy==='Generating'?'Preparing render request…':'Render queued or in progress')}</strong><small>{activeRenderCount} render{activeRenderCount===1?'':'s'} active{completedRenderCount?` · ${completedRenderCount} complete`:''}. Keep editing; each queue click saves these settings for a later render.</small>{activeRender?.status==='running' && <div className={`cs-render-progress${hasRenderProgress?'':' cs-render-progress-indeterminate'}`} role="progressbar" aria-label="Render progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={hasRenderProgress?renderProgress:undefined} aria-valuetext={hasRenderProgress?`Render ${renderProgress}% complete`:'Render in progress'}><i style={hasRenderProgress?{width:`${renderProgress}%`}:undefined}/></div>}{generation.queuedSetups>0 && <small>{generation.queuedSetups} edited setup{generation.queuedSetups===1?'':'s'} waiting to submit</small>}</div></div>}
      </div>
      <div className="cs-canvas-bottom"><span>{output?'Last result · edits apply on Generate':canvasImage?'Reference':'Canvas ready'}{outputs.length?` · ${outputs.length} result${outputs.length>1?'s':''}`:''}</span>{canvasImage && <div><button type="button" aria-label="Enlarge image" onClick={()=>open({type:'image',title:output?'Generated image':'Reference image'})}><Maximize2 size={17}/></button>{output && <a href={mediaUrl(output.url)} target="_blank" rel="noreferrer" aria-label="Open image to download"><Download size={17}/></a>}</div>}</div>
      {output && <div className="cs-result-actions"><span>Seed {selectedRender?.seed_used ?? '—'}</span><button type="button" disabled={!!generation.seedRetryingId || locked} onClick={()=>generation.tryNewSeed(selectedRender?.render_id || selectedRender?.id || output.id)} data-testid="workspace-try-new-seed"><Shuffle size={15}/>{generation.seedRetryingId===(selectedRender?.render_id || selectedRender?.id || output.id)?'Queuing…':'Try a new seed'}</button></div>}
      {!!outputs.length && <div className="cs-filmstrip" aria-label="Generated images">{outputs.map((item,index)=><button type="button" key={`${item.id}-${index}`} aria-label={`View result ${index+1}`} aria-pressed={output?.url===item.url} onClick={()=>setSelectedOutput(item.url)}><img src={mediaUrl(item.url)} alt=""/></button>)}</div>}
      {(error || generation.error || generation.promptError || generation.pollError) && <p className="cs-error" role="alert">{error || generation.error || generation.promptError || generation.pollError}</p>}
      {generation.saved && <p className="cs-save-status" role="status">Copy saved. <Link to={`/character/${generation.saved.id}`}>Open saved character</Link>{mode==='character' && <> · <Link to={`/shoot/new/${generation.saved.id}`}>Plan their photoshoot</Link></>}</p>}
      {generation.renders.some(render=>['failed','offline','cancelled'].includes(render.status)) && <div className="cs-error" role="alert">{generation.renders.filter(render=>['failed','offline','cancelled'].includes(render.status)).map(render=><p key={render.id}>{render.error || `Image ${render.status}`}</p>)}<Link to="/queue">Open queue</Link></div>}
    </main>
    <aside className="cs-inspector" aria-label="Editing inspector">{panelTabs}<div className="cs-inspector-scroll">{inspectorContent}</div></aside>
    <footer className="cs-generate-bar"><div className="cs-model-summary"><span className="cs-ready-dot"/><span>{generation.loading?'Loading workflows…':generation.workflow?.name || 'Select a compatible workflow'}</span>{!generation.loading && !generation.workflow && <button type="button" onClick={generation.load}>Retry</button>}</div><div className="cs-generate-actions"><span>{count} image{count>1?'s':''}</span><button type="button" className="cs-generate" disabled={locked || !ready} title={generation.busy==='Generating'?'Queue these settings after the current submission':generation.pending?'Add this setup to the render queue':'Generate with current settings'} onClick={generation.generate}><WandSparkles size={17}/>{generation.busy==='Saving'?'Saving…':generation.busy==='Generating'?'Add to queue':generation.pending?'Queue more':'Generate'}</button></div></footer>
    <div className="cs-mobile-panels" role="group" aria-label="Editing panels">{mobilePanelOptions.map(([id,label,Icon])=><button type="button" key={id} aria-pressed={mobilePanelId===id} onClick={()=>openMobilePanel(id)}><Icon size={18}/><span>{label}</span></button>)}</div>
    </>}
    <Dialog open={!!dialog} onOpenChange={value=>{if(!value)closeDialog();}}><DialogContent tabIndex={-1} onOpenAutoFocus={event=>{event.preventDefault();event.currentTarget.focus({preventScroll:true});}} className={`cs-dialog ${dialog?.type==='inspector'?'cs-sheet':''} ${dialog?.type==='randomizers'?'cs-randomizers-dialog':''} ${dialog?.type==='saved_ideas'?'cs-ideas-database-dialog':''} ${['save_template','templates'].includes(dialog?.type)?'cs-template-dialog':''}`}><DialogTitle>{dialog?.title || 'Choose a detail'}</DialogTitle><DialogDescription>{dialog?.type==='inspector'?'Edit your setup. Choices update the draft.':dialog?.type==='randomizers'?'Preview a coherent variation before applying.':dialog?.type==='library'?'Use a saved character without changing the original.':dialog?.type==='new'?'Replace the selected person’s unsaved draft with a fresh character.':dialog?.type==='reset'?'Clear this workspace’s saved selections and start a fresh draft? Queued renders will continue.':dialog?.type==='image'?'Your selected image.':dialog?.type==='save_idea'?'Save this text-to-image setup in the shared Studio library.':dialog?.type==='save_template'?'Save the full cast, character, scene, and output setup for reuse.':dialog?.type==='templates'?'Choose a saved setup to reopen or remove it.':dialog?.type==='saved_ideas'?'Browse your folders and open scenario documents to edit their prompts.':choiceField?.type==='chips_multi'?'Choose any that apply.':'Choose one option.'}</DialogDescription>
      {dialog?.type==='inspector'?<>{panelTabs}{inspectorContent}</>:dialog?.type==='save_idea'?<div className="cs-dialog-actions cs-save-idea-form"><label className="cs-label">Scenario name<input maxLength={80} value={savedIdeaName} onChange={event=>setSavedIdeaName(event.target.value)} placeholder="e.g. Rooftop portrait at golden hour"/></label><label className="cs-label">Save in folder<select value={savedIdeaFolderId} onChange={event=>setSavedIdeaFolderId(event.target.value)}>{ideaFolders.map(folder=><option key={folder.id} value={folder.id}>{savedScenarioFolderPath(ideaFolders,folder.id)}</option>)}</select></label><div><button type="button" disabled={savedIdeaBusy || !savedIdeaName.trim() || !description.trim()} onClick={saveImageIdea}>{savedIdeaBusy?'Saving…':'Save scenario'}</button><button type="button" disabled={savedIdeaBusy} onClick={closeDialog}>Cancel</button></div></div>:dialog?.type==='save_template'?<div className="cs-dialog-actions cs-template-form"><label className="cs-label">Template name<input maxLength={80} value={templateName} onChange={event=>setTemplateName(event.target.value)} placeholder="e.g. Bollywood sisters studio set"/></label><p className="cs-note">Templates are stored in this browser and include your cast, appearance, scene, workflow, LoRA, seed, and image count.</p><div><button type="button" disabled={!templateName.trim()} onClick={saveCreateTemplate}>Save template</button><button type="button" onClick={closeDialog}>Cancel</button></div></div>:dialog?.type==='templates'?<div className="cs-template-manager">{templates.length?<div className="cs-template-manager-list">{templates.map(template=><div className="cs-template-manager-row" key={template.id}><div><strong>{template.name}</strong><small>{template.people?.length || 1} {template.people?.length===1?'person':'people'} · {castRelationships.find(option=>option.value===template.relationship)?.label || 'custom'}</small></div><div><button type="button" onClick={()=>applyCreateTemplate(template)}>Use</button><button type="button" className="cs-text-button" onClick={()=>deleteCreateTemplate(template)}>Delete</button></div></div>)}</div>:<p className="cs-note">No saved setup templates yet. Save one from the Output review card.</p>}<button type="button" className="cs-save" onClick={closeDialog}>Close</button></div>:dialog?.type==='saved_ideas'?<ScenarioFileExplorer ideas={savedIdeas} onIdeasChange={setSavedIdeas} onLoadIdea={applySavedIdea} onClose={closeDialog}/>:dialog?.type==='categories'?<div className="cs-category-directory">{['character','scene'].filter(group=>directory.some(item=>item.panel===group)).map(group=><section key={group}><h3>{group==='character'?'Character & appearance':'Scene & photography'}</h3>{directory.filter(item=>item.panel===group && `${item.label}`.toLowerCase().includes(query.toLowerCase())).map(item=><button type="button" key={item.key} onClick={()=>{selectPanel(item.panel);setCategory(item.key);if(returnToInspector){setDialog({type:'inspector',title:item.panel==='scene'?'Scene':'Character'});setReturnToInspector(false);}else setDialog(null);}}><span>{item.label}</span><small>{item.fields} detail controls</small><ChevronRight size={16}/></button>)}</section>)}</div>:dialog?.type==='navigation'?navigationContent:dialog?.type==='randomizers'?<RandomizerSuites people={people} active={active} busy={locked} onApply={next=>{setPeople(applyWorkspaceRelationship(next,relationship));setSceneName('Use current scene');}}/>:dialog?.type==='reset'?<div className="cs-dialog-actions"><button type="button" onClick={resetWorkspace}>Reset draft</button><button type="button" onClick={closeDialog}>Keep editing</button></div>:dialog?.type==='new'?<div className="cs-dialog-actions"><button type="button" disabled={locked} onClick={resetCharacter}>Start fresh</button><button type="button" onClick={closeDialog}>Keep editing</button></div>:dialog?.type==='image'?<img className="cs-expanded-image" src={mediaUrl(canvasImage)} alt={output?'Generated result':'Selected reference'}/>:dialog?.type==='library'?<><input type="search" aria-label="Find saved character" placeholder="Search characters…" value={query} onChange={event=>setQuery(event.target.value)}/>{libraryState==='loading'?<p role="status">Loading characters…</p>:libraryState==='error'?<p role="alert">Could not load characters. <button type="button" onClick={loadCharacters}>Try again</button></p>:<div className="cs-library-grid">{characters.filter(item=>(item.name || '').toLowerCase().includes(query.toLowerCase())).map(item=><button type="button" key={item.id} onClick={()=>chooseCharacter(item)}>{item.thumbnail?<img src={mediaUrl(item.thumbnail)} alt=""/>:<UsersRound size={30}/>}<strong>{item.name || 'Untitled'}</strong></button>)}{!characters.some(item=>(item.name || '').toLowerCase().includes(query.toLowerCase())) && <p>No matching characters. You can build a new one in the inspector.</p>}</div>}</>:choiceField && <fieldset disabled={locked} className="cs-choice-controls">
        {['slider','text'].includes(choiceField.type)?choiceField.type==='slider'?<div className="cs-label">{choiceField.label}<input aria-label={choiceField.label} type="range" min={choiceField.min} max={choiceField.max} step={choiceField.step || 1} value={choiceValue ?? choiceField.defaultValue ?? choiceField.min} onChange={event=>{setSliderDraft(event.target.value);changeField(dialog.section,dialog.field,Number(event.target.value));}}/><div className="cs-slider-entry"><output>{choiceValue ?? choiceField.defaultValue ?? choiceField.min}</output><div><span>Type a value</span><input className="cs-slider-value" aria-label={`${choiceField.label} value`} type="number" min={choiceField.min} max={choiceField.max} step={choiceField.step || 1} value={sliderDraft} onChange={event=>setSliderDraft(event.target.value)} onBlur={()=>{const raw=String(sliderDraft).trim();const parsed=raw===''?Number(choiceValue ?? choiceField.defaultValue ?? choiceField.min):Number(raw);const safe=Number.isFinite(parsed)?Math.round(Math.min(choiceField.max,Math.max(choiceField.min,parsed))):Number(choiceValue ?? choiceField.defaultValue ?? choiceField.min);setSliderDraft(String(safe));changeField(dialog.section,dialog.field,safe);}} onKeyDown={event=>{if(event.key==='Enter'){event.preventDefault();event.currentTarget.blur();}}}/></div></div></div>:<label className="cs-label">{choiceField.label}<input aria-label={choiceField.label} value={choiceValue || ''} onChange={event=>changeField(dialog.section,dialog.field,event.target.value)}/></label>:<><div className="cs-choice-search">{searchOpen?<><input type="search" aria-label="Find an option" placeholder="Search options…" value={query} onChange={event=>setQuery(event.target.value)}/><button type="button" className="cs-save" onClick={()=>{setSearchOpen(false);document.activeElement?.blur();}}>Hide search</button></>:<button type="button" className="cs-save" onClick={()=>setSearchOpen(true)}>Search options</button>}</div>{!!choiceField.groups?.length && <label className="cs-label">Collection<select aria-label="Option collection" value={choiceGroup} onChange={event=>setChoiceGroup(event.target.value)}><option>All</option>{choiceField.groups.map(group=><option key={group.name}>{group.name}</option>)}</select></label>}<div className="cs-option-list">{choices.map(option=><button type="button" key={option.value} disabled={workspaceFieldLocked(person,dialog.section,dialog.field,option.value)} aria-pressed={Array.isArray(choiceValue)?choiceValue.includes(option.value):choiceValue===option.value} onClick={()=>{const value=choiceField.type==='chips_multi'?(Array.isArray(choiceValue)?choiceValue.includes(option.value)?choiceValue.filter(item=>item!==option.value):[...choiceValue,option.value]:[option.value]):option.value;changeField(dialog.section,dialog.field,value);if(choiceField.type!=='chips_multi')closeDialog();else document.activeElement?.blur();}}>{option.label}<span>{(Array.isArray(choiceValue)?choiceValue.includes(option.value):choiceValue===option.value)?'✓':''}</span></button>)}{!choices.length && <p>No matching options. Try another search.</p>}</div></>}
        {choiceField.help && <p className="cs-note">{choiceField.help}</p>}{dialog.section==='physique' && physiqueControlStatus(dialog.field,person.dna.physique)?.text && <p className="cs-note">{physiqueControlStatus(dialog.field,person.dna.physique).text}</p>}<button type="button" className="cs-save" onClick={closeDialog}>Done</button>
      </fieldset>}
    </DialogContent></Dialog>
  </div>;
}
