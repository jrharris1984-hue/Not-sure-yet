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
export default function CreationWorkbench({compact=false,section,sections,stages,onSection,onFind,name,onName,onSave,onReset,saving,saveError,people,subjectSwitcher,subjectCount=1,expectedSubjectCount=1,editor,random,settings,preview,renderStatus,workflow,workflows=[],workflowId,onWorkflow,count,onGenerate,busy,issues,ready,mode,onMode,onDashboard}) {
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
  useEffect(()=>{try{window.localStorage.setItem('ultra:favorite-gene