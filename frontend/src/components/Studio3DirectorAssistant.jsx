import {useEffect,useRef,useState} from 'react';
import {endpoints} from '@/lib/api';
import {SHOT_CATALOG} from '@/lib/shootPlanner';
import {directorContinuityNotes3,directorFrameFromShot3,directorPlanningBatches3,directorFramesToPlan3} from '@/lib/studio3Director';
import {STUDIO3_CAMERAS,STUDIO3_POSES,STUDIO3_VIEWS} from '@/components/ShotStoryboard3';
import ShotStoryboard3 from '@/components/ShotStoryboard3';

const textToImageKinds=new Set(['image','txt2img','text_to_image']);
const CREATIVE_SPARKS=[
 {key:"velvet-hour",label:"Velvet hour · boutique hotel",brief:"Create a polished adult boudoir editorial in a moody boutique hotel suite: deep teal velvet, warm brass, a window with city lights, and a lived-in bed. Style the adult subject in a coordinated satin or lace look with a robe. Build visual variety with 85mm intimate portraits, 50mm seated and full-length frames, mirror details, confident standing and relaxed reclining poses, warm practical lamps, and a cool window rim light. Keep the set and color story coherent while varying framing and camera height."},
 {key:"sunlit-suite",label:"Slow morning · sunlit suite",brief:"Create a natural, candid adult editorial in a bright apartment bedroom with cream linen, sheer curtains, and soft morning light. Use a robe or coordinated lingerie styling, relaxed movement, a window-side seated portrait, a walking frame, and a few close details. Favor 50mm and 85mm lenses, gentle side light, warm neutral color, and believable unposed expressions. Vary the camera distance and angle while keeping the same adult subject and room."},
 {key:"art-deco",label:"Afterglow · art deco glamour",brief:"Create an adult fashion editorial in an art deco suite with geometric screens, dark wood, antique gold, and a dramatic mirror. Style the adult subject in a structured black or jewel-tone evening look with satin accents. Use symmetrical wide frames, 50mm three-quarter portraits, a few 85mm beauty close-ups, strong side light, gold practicals, and a narrow rim light. Mix poised standing, seated, and over-the-shoulder poses; keep the lighting and palette consistent."},
 {key:"retro-pinup",label:"Playful flash · retro pin-up",brief:"Create a playful adult pin-up inspired fashion shoot in a colorful vintage dressing room with a checkerboard floor, pastel props, and a clean magazine aesthetic. Use a coordinated retro lingerie set or playful fitted outfit, tasteful styling, expressive poses, and direct-flash energy. Alternate 35mm environmental frames with 50mm portraits, eye-level and slightly low viewpoints, bright key light, crisp shadows, and a bold but coordinated palette. Keep every subject clearly adult and the tone playful rather than explicit."},
 {key:"hosiery-heels",label:"Form & movement · hosiery and heels",brief:"Create a sophisticated adult hosiery and heels editorial on a plum seamless studio set with a glossy floor and sculptural chair. Style the adult subject in a coordinated lingerie look, sheer or patterned stockings, and elegant high heels. Combine full-length fashion frames, seated poses, side profiles, floor-level heel details, and a few macro accessory shots. Use 50mm for full looks, 85mm for portraits, and macro for details, with directional softbox light and a crisp rim highlight."},
 {key:"noir-mirror",label:"Noir dressing room · mirror study",brief:"Create an adult editorial backstage in a cinematic dressing room with a large vanity mirror, warm bulb reflections, dark walls, and a velvet chair. Style the adult subject in a robe over a coordinated lingerie set. Vary direct mirror portraits, over-the-shoulder views, profile frames, and seated compositions. Use 50mm and 85mm lenses, warm practical bulbs, controlled low-key shadows, and a subtle cool fill. Keep reflections plausible and the same character recognizable in every frame."},
 {key:"coastal-dusk",label:"Blue hour · coastal suite",brief:"Create a romantic adult fashion editorial on a private coastal-suite balcony at dusk, with gauzy curtains, pale stone, and a distant ocean horizon. Style the adult subject in flowing silk layered over a coordinated lingerie look. Use 85mm portraits, 50mm full-length compositions, breeze-caught fabric, relaxed standing and seated poses, warm sunset edge light against cool blue-hour fill, and a restrained natural palette."},
 {key:"barefoot-study",label:"Soft study · barefoot fine art",brief:"Create a tasteful non-explicit adult fine-art editorial in a minimal loft with textured plaster, soft linen, and one broad patch of window light. Style the adult subject in a robe or simple draped fabric and keep the composition elegant. Alternate full-length and seated frames with a small number of graceful barefoot and footwear-free detail shots. Use 50mm and 85mm lenses, low and eye-level camera positions, gentle shadow, natural skin texture, and a quiet neutral palette."},
];
export default function Studio3DirectorAssistant({characterId,workflow,plan,lockScenario,outfitOptions=[],onApply}){
 const [brief,setBrief]=useState('');
 const [sparkKey,setSparkKey]=useState('');
 const [proposal,setProposal]=useState(null);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [warnings,setWarnings]=useState([]);
 const [completedIndexes,setCompletedIndexes]=useState([]);
 const [partial,setPartial]=useState(false);
 const [progress,setProgress]=useState(null);
 const requestId=useRef(0);
 const contextKey=`${characterId||''}|${workflow?.id||''}|${JSON.stringify(plan||{})}`;
 useEffect(()=>{
  requestId.current+=1;setProposal(null);setError('');setWarnings([]);setBusy(false);setCompletedIndexes([]);setPartial(false);setProgress(null);
  return()=>{requestId.current+=1;};
 },[contextKey]);
 const compatible=!!characterId&&!!workflow?.id&&textToImageKinds.has(workflow.kind);
 const enabledIndexes=(plan?.shots||[]).map((shot,index)=>shot.enabled?index:-1).filter(index=>index>=0);
 const canRequest=compatible&&!!brief.trim()&&enabledIndexes.length>0&&(plan?.shots?.length||0)<=120;
 const generate=async()=>{
  if(!canRequest)return;
  const id=++requestId.current;
  const resume=partial&&proposal;
  const startingPlan=proposal||plan;
  const requestedIndexes=(startingPlan?.shots||[]).map((shot,index)=>shot.enabled?index:-1).filter(index=>index>=0);
  const targetIndexes=resume?requestedIndexes.filter(index=>!completedIndexes.includes(index)):requestedIndexes;
  const batches=directorPlanningBatches3(startingPlan,targetIndexes,20);
  const alreadyCompleted=resume?completedIndexes:[];
  let workingPlan=startingPlan;
  let completed=[...alreadyCompleted];
  let nextWarnings=resume?[...warnings]:[];
  setBusy(true);setError('');setProgress({done:completed.length,total:requestedIndexes.length,chapter:'Preparing chapters'});
  if(!resume){setProposal(null);setCompletedIndexes([]);setWarnings([]);}
  try{
   let batchNumber=0;
   for(const batch of batches){
    batchNumber+=1;
    if(id!==requestId.current)return;
    const firstIndex=batch.indexes[0];
    const ordinal=requestedIndexes.indexOf(firstIndex)+1;
    const priorIndexes=requestedIndexes.filter(index=>index<firstIndex).slice(-3);
    const continuity=directorContinuityNotes3(workingPlan,priorIndexes).slice(-2300);
    setProgress({done:completed.length,total:requestedIndexes.length,chapter:batch.chapter,batch:batchNumber,batches:batches.length});
    const result=await endpoints.aiShootPlan({character_id:characterId,workflow_id:workflow.id,instruction:brief.trim(),count:batch.indexes.length,
     // The endpoint numbers cards per request; global position and continuity use separate fields.
     shot_numbers:batch.indexes.map((_,index)=>index+1),lock_scenario:!!lockScenario,catalog:SHOT_CATALOG,
     chapter:batch.chapter,chapter_position:ordinal,total_shots:requestedIndexes.length,continuity_context:continuity,
     current_frames:batch.indexes.map(index=>directorFrameFromShot3(workingPlan.shots[index]))});
    if(id!==requestId.current)return;
    if(!Array.isArray(result?.frames)||result.frames.length!==batch.indexes.length)throw new Error(`The assistant returned an incomplete plan for ${batch.chapter}. The completed chapters are saved as a draft.`);
    workingPlan=directorFramesToPlan3(workingPlan,result.frames,{shotIndexes:batch.indexes,choices:{poses:STUDIO3_POSES,views:STUDIO3_VIEWS,cameras:STUDIO3_CAMERAS,framings:SHOT_CATALOG.framing,expressions:SHOT_CATALOG.expression,lenses:SHOT_CATALOG.lens,outfits:outfitOptions}});
    completed=[...new Set([...completed,...batch.indexes])];
    nextWarnings=[...new Set([...nextWarnings,...(result.warnings||[])])];
    setProposal(workingPlan);setCompletedIndexes(completed);setWarnings(nextWarnings);
    setProgress({done:completed.length,total:requestedIndexes.length,chapter:batch.chapter,batch:batchNumber,batches:batches.length});
   }
   if(id!==requestId.current)return;
   setProposal(workingPlan);setCompletedIndexes(requestedIndexes);setPartial(false);
  }catch(e){if(id===requestId.current){setPartial(completed.length>0);setError(e?.response?.data?.detail||e.message||'Could not draft the shot plan. Check the assistant settings and try again.');}}
  finally{if(id===requestId.current){setBusy(false);setProgress(null);}}
 };
 const useCreativeSpark=()=>{const spark=CREATIVE_SPARKS.find(item=>item.key===sparkKey);if(!spark)return;setBrief(spark.brief);setProposal(null);setError('');setWarnings([]);setPartial(false);setCompletedIndexes([]);};
 return <section className="pane p-4 space-y-3" aria-label="AI Creative Director" data-testid="studio3-ai-director">
  <div><h3 className="font-semibold">AI Creative Director</h3><p className="text-xs text-zinc-400">Ask the configured assistant for structured suggestions. Long shoots are planned chapter by chapter, with preceding shots carried forward for continuity. Review and edit the draft before applying it; planning does not render images.</p></div>
  <div className="rounded-lg border border-cyan-500/20 bg-cyan-950/10 p-3"><label className="block text-sm">Need an idea to start?<select aria-label="Creative direction starter" value={sparkKey} onChange={event=>setSparkKey(event.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-zinc-700 bg-zinc-900 p-2"><option value="">Choose a creative spark…</option>{CREATIVE_SPARKS.map(spark=><option key={spark.key} value={spark.key}>{spark.label}</option>)}</select></label><button type="button" className="chip mt-2" aria-label="Use creative direction" disabled={!sparkKey||busy} onClick={useCreativeSpark}>Use this direction</button><p className="mt-2 text-xs text-zinc-400">Each idea includes a setting, styling, lens, pose, and lighting direction. It fills the editable brief; Ollama can turn it into a shot-by-shot plan.</p></div>
  <label className="block text-sm">Shoot brief<textarea value={brief} maxLength={3000} rows={3} onChange={event=>setBrief(event.target.value)} placeholder="A warm editorial shoot in a loft, with varied poses and camera angles." className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-900 p-3"/></label>
  {!compatible&&<p className="text-xs text-amber-200">Choose a saved character and text-to-image workflow to draft suggestions.</p>}
  {(plan?.shots?.length||0)>120&&<p className="text-xs text-amber-200">AI planning supports up to 120 shots per shoot.</p>}
  {lockScenario&&<p className="text-xs text-zinc-400">Location is locked; the assistant will preserve the current environment.</p>}
  <button type="button" className="chip active" disabled={!canRequest||busy} onClick={generate}>{busy?'Planning…':partial?`Continue remaining shots (${Math.max(0,enabledIndexes.length-completedIndexes.length)})`:proposal?'Revise all suggestions':enabledIndexes.length<=20?'Draft suggestions':`Draft ${enabledIndexes.length} suggestions by chapter`}</button>
  {progress&&<p role="status" className="text-xs text-cyan-200">Planning {progress.chapter} · {progress.done} of {progress.total} shots reviewed across {progress.batches||0} chapter batches. This can take a few minutes for a long shoot.</p>}
  {error&&<p role="alert" className="text-sm text-red-300">{error}</p>}{warnings.map(warning=><p key={warning} className="text-xs text-amber-200">{warning}</p>)}
  {proposal&&!busy&&<><ShotStoryboard3 plan={proposal} onChange={setProposal} outfitOptions={outfitOptions}/><div className="flex flex-wrap gap-2"><button type="button" className="chip active" onClick={()=>{onApply(proposal);setProposal(null);setPartial(false);setCompletedIndexes([]);}}>Apply reviewed suggestions</button><button type="button" className="chip" onClick={()=>{setProposal(null);setPartial(false);setCompletedIndexes([]);}}>Discard draft</button></div></>}
 </section>;
}
