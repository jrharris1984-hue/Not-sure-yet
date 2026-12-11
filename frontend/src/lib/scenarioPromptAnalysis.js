const SCENARIO_PERSON_LIMIT=6;
const NUMBER_WORDS={one:1,two:2,three:3,four:4,five:5,six:6};
const normalize=value=>String(value||'').toLowerCase().replace(/[’']/g,"'").replace(/[^a-z0-9]+/g,' ').trim();
export function inferScenarioPeopleCount(text='',folderName='',category=''){
  const source=[folderName,category,text].join(' ').toLowerCase();
  const explicit=source.match(/\b([1-6])\s*(?:adult\s+)?(?:people|persons|subjects|women|men|characters|models)\b/);
  if(explicit)return {count:Number(explicit[1]),confidence:'explicit'};
  for(const [word,count] of Object.entries(NUMBER_WORDS)){
    if(new RegExp('\\b'+word+'\\s+(?:adult\\s+)?(?:people|persons|subjects|women|men|characters|models)\\b','i').test(source))return {count,confidence:'explicit'};
  }
  if(/\b(twins|twin sisters|twin brothers)\b/.test(source))return {count:2,confidence:'folder or scenario cue'};
  if(/\b(couple|duo|two people|two-person|mother and daughter|father and daughter|father and son|sisters|brothers|friends together)\b/.test(source))return {count:2,confidence:'relationship cue'};
  if(/\b(three or more|trio|group of four|group portrait|group scene)\b/.test(source))return {count:/four/.test(source)?4:3,confidence:'group cue'};
  return {count:1,confidence:'default'};
}
const markerIndex=sentence=>{
  const match=sentence.match(/\b(?:person|subject|model)\s*([a-f1-6])\b|\b(first|second|third|fourth|fifth|sixth)\s+(?:woman|man|person|subject|model)\b/i);
  if(!match)return null;
  if(match[1])return /^[1-6]$/.test(match[1])?Number(match[1])-1:match[1].toLowerCase().charCodeAt(0)-97;
  return ['first','second','third','fourth','fifth','sixth'].indexOf(match[2].toLowerCase());
};
export function analyzeScenarioPrompt({text='',folderName='',category='',fields=[]}={}){
  const countInfo=inferScenarioPeopleCount(text,folderName,category), count=Math.max(1,Math.min(SCENARIO_PERSON_LIMIT,countInfo.count));
  const sentences=String(text).split(/(?<=[.!?;])\s+|\n+/).filter(Boolean), matches=[], ambiguous=[];
  for(const item of fields){
    for(const option of item.options||[]){
      const terms=[option.label,option.value].filter(Boolean).map(normalize).filter(term=>term.length>=3);
      const sentence=sentences.find(part=>{const normalized=normalize(part);return terms.some(term=>(' '+normalized+' ').includes(' '+term+' '));});
      if(!sentence)continue;
      const shared=item.scope==='shared',personIndex=shared?null:count===1?0:markerIndex(sentence);
      const match={key:item.section+'.'+item.field,section:item.section,field:item.field,label:item.label||item.field,option,personIndex,scope:item.scope||'person',sentence};
      if(!shared&&(personIndex===null||personIndex>=count))ambiguous.push({...match,reason:'The scenario does not clearly identify which person this detail belongs to.'});
      else matches.push(match);
    }
  }
  const suggestions=[];
  const existing=new Set(fields.flatMap(item=>(item.options||[]).map(option=>normalize(option.label))));
  const candidatePatterns=[
    {section:'wardrobe',field:'outfit_preset',label:'Outfit',regex:/\b(?:wearing|dressed in|outfit is)\s+([^.;,\n]{3,70})/ig},
    {section:'hair',field:'style',label:'Hair',regex:/\b(?:hair (?:is|in|styled in)|hairstyle is)\s+([^.;,\n]{3,60})/ig},
    {section:'physique',field:'body_type',label:'Body type',regex:/\b(?:with a|has a|body type is)\s+((?:curvy|athletic|slim|petite|muscular|plus[- ]size|voluptuous|lean|stocky)[^.;,\n]{0,35})/ig},
    {section:'wardrobe',field:'footwear',label:'Footwear',regex:/\b(?:wearing|in)\s+((?:platform heels|high heels|stilettos|boots|sneakers|sandals|pumps)[^.;,\n]{0,35})/ig},
    {section:'wardrobe',field:'hosiery_type',label:'Hosiery',regex:/\b((?:fishnet|sheer|lace|opaque|seamed|thigh[- ]high|knee[- ]high)\s+(?:stockings|pantyhose|tights|socks))\b/ig}
  ];
  const seen=new Set();
  for(const pattern of candidatePatterns){
    let found;
    while((found=pattern.regex.exec(String(text)))){
      const label=found[1].trim().replace(/\s+/g,' ');
      const key=pattern.section+'.'+pattern.field+'|'+normalize(label);
      if(existing.has(normalize(label))||seen.has(key))continue;
      seen.add(key);suggestions.push({section:pattern.section,field:pattern.field,fieldLabel:pattern.label,label,keywords:label,group:'From scenarios'});
    }
  }
  const actionSentences=sentences.filter(sentence=>/\b(standing|sitting|seated|kneeling|lying|reclining|walking|running|dancing|embracing|hugging|holding|looking|posing|leaning|turning|wearing|smiling|kissing|talking|resting)\b/i.test(sentence)).slice(0,6);
  return {count,countConfidence:countInfo.confidence,matches,ambiguous,suggestions,actions:actionSentences};
}
