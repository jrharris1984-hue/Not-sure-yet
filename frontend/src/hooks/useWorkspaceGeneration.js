import {useCallback,useEffect,useRef,useState} from 'react';
import {endpoints} from '@/lib/api';
import {workspaceWorkflows,workspacePrompt,workspacePayload,workspaceSubjects} from '@/lib/workspaceGeneration';
import {smartPhotoshootVariation} from '@/lib/batchSmartPhotoshoot';
import {batchSeed} from '@/lib/batchSeeds';
const terminal=r=>['done','failed','offline','cancelled'].includes(r.status);
const message=e=>{const detail=e?.response?.data?.detail || e.message;return typeof detail==='string'?detail:'The request failed. Please try again.';};
const newBatchId=()=>`photo-set-${Date.now().toString(36)}-${Math.random().toString(36).slice(2,8)}`;
export function useWorkspaceGeneration(values) {
  const draft=values.initialDraft || {};
  const [rows,setRows]=useState([]),[settings,setSettings]=useState({}),[workflowId,setWorkflowId]=useState(draft.workflowId || '');
  const [loading,setLoading]=useState(true),[error,setError]=useState(''),[busy,setBusy]=useState(''),[queuedSetups,setQueuedSetups]=useState(0);
  const [renders,setRenders]=useState(()=>Array.isArray(draft.renders)?draft.renders:[]),[pollError,setPollError]=useState(''),[saved,setSaved]=useState(null),[seedRetryingId,setSeedRetryingId]=useState('');
  const [negative,setNegative]=useState(draft.negative || ''),[seed,setSeed]=useState(draft.seed ?? ''),[lora,setLora]=useState(draft.lora || {name:'',strength:0.8,triggerWords:[]});
  const live=useRef(true),operation=useRef(false),sourceCache=useRef(null),submissionQueue=useRef([]),drainingQueue=useRef(false),lastGenerate=useRef({key:'',at:0});
  useEffect(()=>{live.current=true;return()=>{live.current=false;};},[]);
  const load=useCallback(async()=>{
    setLoading(true);setError('');
    try {const [list,config]=await Promise.all([endpoints.listWorkflows(),endpoints.settings()]);if(live.current){setRows(list);setSettings(config);}}
    catch(e){if(live.current)setError(message(e));}finally{if(live.current)setLoading(false);}
  },[]);
  useEffect(()=>{load();},[load]);
  useEffect(()=>{setSaved(null);},[values.people,values.relationship]);
  const workflows=workspaceWorkflows(rows,settings,values.mode);
  const workflow=workflows.find(w=>w.id===workflowId) || workflows.find(w=>w.id===settings.default_workflow_id) || workflows[0];
  const chooseWorkflow=id=>{setWorkflowId(id);setLora({name:'',strength:0.8,triggerWords:[]});};
  const resetControls=()=>{setWorkflowId('');setNegative('');setSeed('');setLora({name:'',strength:0.8,triggerWords:[]});setSaved(null);setError('');setPollError('');};
  let prompt={positive:'',negative:''},promptError='';
  try {if(values.mode && (values.mode!=='describe' || values.description.trim()))prompt=workspacePrompt({...values,workflow,settings,negative,lora});}
  catch(e){promptError=message(e);}
  const pending=renders.some(r=>!terminal(r));
  useEffect(()=>{
    if(!pending)return;
    let stopped=false,polling=false;
    const timer=setInterval(async()=>{
      if(polling)return;polling=true;
      try {const updates=await Promise.all(renders.map(r=>terminal(r)?r:endpoints.pollRender(r.id)));
        if(!stopped){const byId=new Map(updates.map(render=>[render.id,render]));setRenders(current=>current.map(render=>byId.get(render.id) || render));setPollError('');}}
      catch{if(!stopped)setPollError('Connection interrupted. Retrying progress updates; your queued images are kept.');}
      finally{polling=false;}
    },2500);
    return()=>{stopped=true;clearInterval(timer);};
  },[pending,renders]);
  async function submitGeneration(job){
    const {values:jobValues,workflow:jobWorkflow,prompt:jobPrompt,seed:jobSeed,lora:jobLora,negative:jobNegative,promptError:jobPromptError,settings:jobSettings,batchId}=job;
    const queued=[];
    try {
      if(jobPromptError)throw new Error(jobPromptError);
      // Validate before uploading and before queuing any jobs.
      const preliminary={...jobValues,workflow:jobWorkflow,prompt:jobPrompt,seed:jobSeed,lora:jobLora,negative:jobNegative,source:jobValues.mode==='image'?{name:'pending-upload'}:null};
      workspacePayload(preliminary);
      if(jobValues.mode==='character' && jobValues.people.some(p=>p.likeness?.enabled)) {
        const result=await endpoints.workflowLoras(jobWorkflow.id);
        for(const person of jobValues.people.filter(p=>p.likeness?.enabled)) {
          if(!(result.loras || []).some(node=>node.dedicated_likeness && String(node.node_id)===String(person.likeness.node_id)))
            throw new Error('This character uses a likeness LoRA that is not mapped to this workflow. Open the saved character in the full editor to configure it.');
        }
      }
      let source=null;
      if(jobValues.mode==='image'){
        if(jobValues.referenceSource?.name)source=jobValues.referenceSource;
        else {
          if(!jobValues.file)throw new Error('Choose a starting image.');
          if(sourceCache.current?.file===jobValues.file)source=sourceCache.current.source;
          else {source=await endpoints.uploadReferenceImage(jobValues.file);sourceCache.current={file:jobValues.file,source};}
        }
      }
      const base=workspacePayload({...preliminary,source});
      const firstSeed=jobSeed===''?Math.floor(Math.random()*2147483647):Number(jobSeed);
      const batchTotal=Number(jobValues.count) || 1;
      for(let i=0;i<jobValues.count;i++){
        const smartShoot=jobValues.smartShootEnabled && jobValues.mode==='character'
          ? smartPhotoshootVariation({subjects:jobValues.people,promptCatalog:jobValues.promptCatalog,index:i,
              seed:jobValues.smartPlanSeed || 1,options:jobValues.smartShootOptions,preset:jobValues.smartPreset,
              plan:jobValues.smartPlan,strength:jobValues.smartStrength})
          : null;
        const shotPrompt=smartShoot
          ? workspacePrompt({...jobValues,people:smartShoot.subjects,workflow:jobWorkflow,settings:jobSettings,negative:jobNegative,lora:jobLora})
          : jobPrompt;
        const shotPayload=smartShoot
          ? workspacePayload({...preliminary,people:smartShoot.subjects,prompt:shotPrompt,source})
          : base;
        const result=await endpoints.dispatchRender({...shotPayload,seed:batchSeed(firstSeed,i,smartShoot?'smart':'nearby'),...(batchId?{
          batch_id:batchId,
          batch_label:`${batchTotal}-image photo set`,
          batch_index:i,
          batch_total:batchTotal,
        }: {})});
        if(!result.id || ['failed','offline'].includes(result.status))throw new Error(result.error || 'Generation could not start. Check ComfyUI and the selected workflow.');
        queued.push(result);if(live.current)setRenders(current=>[...current,...queued.filter(item=>!current.some(existing=>existing.id===item.id))]);
      }
    }catch(e){if(live.current)setError(`${queued.length?`${queued.length} of ${jobValues.count} images queued. `:''}${message(e)}`);}
  }
  function drainSubmissionQueue(){
    if(drainingQueue.current)return;
    drainingQueue.current=true;operation.current=true;setBusy('Generating');
    void (async()=>{
      try {
        while(submissionQueue.current.length){
          const job=submissionQueue.current.shift();
          if(live.current)setQueuedSetups(submissionQueue.current.length);
          if(live.current)setError('');
          await submitGeneration(job);
        }
      } finally {
        drainingQueue.current=false;operation.current=false;
        if(live.current){setQueuedSetups(0);setBusy('');}
      }
    })();
  }
  function generate(){
    if(busy==='Saving')return;
    const key=[values.mode,values.count,values.shape,prompt.positive,prompt.negative,seed,negative,lora?.name||'',values.file?.name||values.referenceSource?.name||''].join('\u001f');
    const now=Date.now();
    if(drainingQueue.current && lastGenerate.current.key===key && now-lastGenerate.current.at<800)return;
    lastGenerate.current={key,at:now};
    submissionQueue.current.push({values:{...values},workflow,prompt,seed,lora:{...lora},negative,promptError,settings:{...settings},batchId:Number(values.count)>1?newBatchId():''});
    if(live.current)setQueuedSetups(submissionQueue.current.length);
    drainSubmissionQueue();
  }
  function queuePromptBatch(prompts=[]){
    const cleanPrompts=prompts.map(item=>String(item||'').trim()).filter(Boolean);
    if(busy==='Saving'||cleanPrompts.length===0)return false;
    cleanPrompts.forEach(positive=>submissionQueue.current.push({
      values:{...values,count:1,smartShootEnabled:false},workflow,
      prompt:{positive,negative:prompt.negative||''},seed:'',
      lora:{...lora},negative,promptError:'',settings:{...settings},
    }));
    if(live.current)setQueuedSetups(submissionQueue.current.length);
    drainSubmissionQueue();
    return true;
  }
  async function tryNewSeed(renderId){
    if(!renderId || seedRetryingId)return;
    setSeedRetryingId(renderId);setError('');
    try {
      const result=await endpoints.recreateRender(renderId,true);
      if(!result?.id)throw new Error('The new-seed render could not be added to the queue.');
      if(live.current)setRenders(current=>current.some(render=>render.id===result.id)?current:[...current,result]);
    }catch(e){if(live.current)setError(message(e));}
    finally{if(live.current)setSeedRetryingId('');}
  }
  async function save(){
    if(operation.current)return;operation.current=true;setBusy('Saving');setError('');setSaved(null);
    try{
      const subjects=workspaceSubjects(values.people,values.relationship),first=values.people[0];
      const result=await endpoints.createCharacter({name:values.people.map(p=>p.name).join(' & '),dna:subjects[0].dna,subjects,
        active_subject_id:subjects[0].id,field_locks:first.field_locks,locks:first.locks,
        prompt_positive:prompt.positive,prompt_negative:prompt.negative});
      if(live.current)setSaved(result);
    }catch(e){if(live.current)setError(message(e));}finally{operation.current=false;if(live.current)setBusy('');}
  }
  const clearResults=useCallback(()=>{if(!operation.current && !pending){setRenders([]);setSaved(null);setError('');setPollError('');}},[pending]);
  return {clearResults,workflow,workflows,chooseWorkflow,resetControls,loading,load,error,promptError,busy,pending,renders,pollError,prompt,settings,
    negative,setNegative,seed,setSeed,lora,setLora,generate,queuePromptBatch,save,saved,queuedSetups,tryNewSeed,seedRetryingId};
}
