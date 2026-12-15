import {SECTIONS, DEFAULT_DNA} from './dna';
import {catalogSections, catalogDna, customCatalogPrompt, getPromptCatalog, setPromptCatalog, editableSection, editableLibrarySection, exportPromptLibrary, applyCatalogRules, validateCatalogDraft, promptLibrarySections, sharedPoseGroups} from './promptCatalog';
import {compileModelPrompts} from './modelPromptCompilers';
const custom={key:'custom_atmosphere',title:'Atmosphere',fields:[{key:'custom_weather',label:'Weather details',type:'chips_multi',options:[{value:'custom_mist',label:'Morning mist',keywords:'a thin layer of morning mist over the ground',group:'Outdoors'}]}]};
afterEach(() => setPromptCatalog({sections:[]}));
test('exact field lists survive builder, editor and export without restoring omitted controls', () => {
  const base=SECTIONS.find(section => section.key==='hair');
  const saved={...editableSection(base),exact_fields:true};
  saved.fields=saved.fields.filter(field => field.key==='color');
  saved.fields[0].options=saved.fields[0].options.slice(0,1);
  const config={sections:[saved]};
  expect(catalogSections([base],config)[0].fields.map(field => field.key)).toEqual(['color']);
  expect(editableLibrarySection(base,saved)).toEqual(saved);
  expect(exportPromptLibrary([base],config).sections[0].fields.map(field => field.key)).toEqual(['color']);
  expect(exportPromptLibrary([base],config).sections[0].exact_fields).toBe(true);
  const dna={hair:{color:saved.fields[0].options[0].value,length:'long'}};
  expect(catalogDna(dna,config,true).hair).not.toHaveProperty('length');
  expect(catalogDna(dna,config,true)._catalogSelections.hair).not.toHaveProperty('length');
  expect(dna.hair.length).toBe('long');
  expect(catalogDna({hair:{color:'removed_builtin_choice'}},config).hair.color).toBe('');
  expect(catalogDna({hair:{color:'removed_builtin_choice'}},config,true)._catalogSelections.hair.color).toBe('');
  expect(() => validateCatalogDraft({sections:[{...saved,exact_fields:'yes'}]})).toThrow('true or false');
});
test('ordinary libraries still gain newly shipped fields', () => {
  const base=SECTIONS.find(section => section.key==='hair');
  const saved=editableSection(base);saved.fields=saved.fields.slice(0,1);
  expect(editableLibrarySection(base,saved).fields).toHaveLength(base.fields.length);
  expect(catalogSections([base],{sections:[saved]})[0].fields).toHaveLength(base.fields.length);
});
test('the shared-pose library ships forty new boudoir and editorial group compositions',()=>{
  const pairs=sharedPoseGroups(2,{sections:[]}).flatMap(group=>group.poses);
  const groups=sharedPoseGroups(4,{sections:[]}).flatMap(group=>group.poses);
  expect(pairs).toHaveLength(45);
  expect(groups).toHaveLength(28);
  expect(pairs.filter(pose=>/^(two adults|one adult)/i.test(pose.value))).toHaveLength(20);
  expect(groups.filter(pose=>/three or four adults/i.test(pose.value))).toHaveLength(20);
  expect(new Set([...pairs,...groups].map(pose=>pose.value)).size).toBe(72);
});
test('category and selection names can change without mutating built-ins or stored option IDs', () => {
  const hair=editableSection(SECTIONS.find(section => section.key==='hair'));
  hair.title='Hair styling';const field=hair.fields.find(field => field.key==='color');field.options[0].label='Black hair';
  const sections=catalogSections(SECTIONS,{sections:[hair,custom]});
  expect(sections.find(section => section.key==='hair').title).toBe('Hair styling');
  expect(sections.find(section => section.key==='hair').fields.find(field => field.key==='color').optionLabels['jet black']).toBe('Black hair');
  expect(SECTIONS.find(section => section.key==='hair').title).toBe('Hair');
  expect(sections.at(-1).key).toBe('custom_atmosphere');
});
test.each(['qwen_image','qwen_rapid','chroma','zimage','krea2'])('%s includes selected custom keywords, not internal IDs', promptStyle => {
  setPromptCatalog({sections:[custom]});
  const dna={...JSON.parse(JSON.stringify(DEFAULT_DNA)),custom_atmosphere:{custom_weather:['custom_mist']}};
  const result=compileModelPrompts({dna,promptStyle,workflowKind:'image'});
  expect(result.positive).toContain('a thin layer of morning mist over the ground');
  expect(result.positive).not.toContain('custom_mist');
  expect(dna.custom_atmosphere.custom_weather).toEqual(['custom_mist']);
});
test('built-in choice keyword override resolves before compiling, while blank keywords keep original mappings', () => {
  const hair=editableSection(SECTIONS.find(section => section.key==='hair'));
  hair.fields.find(field => field.key==='color').options.find(option => option.value==='jet black').keywords='natural black hair with subtle highlights';
  const dna={hair:{color:'jet black'}};
  expect(catalogDna(dna,{sections:[hair]}).hair.color).toBe('natural black hair with subtle highlights');
  expect(dna.hair.color).toBe('jet black');
  expect(catalogDna({hair:{length:'long'}},{sections:[hair]}).hair.length).toBe('long');
});
test('removed custom options omit stale IDs and new custom fields use display name when keywords are blank', () => {
  const hair=editableSection(SECTIONS.find(section => section.key==='hair'));
  hair.fields.push({key:'custom_accessory',label:'Hair accessory',type:'chips',options:[{value:'custom_pin',label:'Silver hairpin',keywords:'',group:''}]});
  expect(customCatalogPrompt({hair:{custom_accessory:'custom_pin'}},{sections:[hair]})).toBe('Silver hairpin');
  expect(catalogDna({hair:{color:'custom_deleted'}},{sections:[hair]}).hair.color).toBe('');
});
test('multiple subjects retain separate custom choices', () => {
  setPromptCatalog({sections:[custom]});
  const dna=JSON.parse(JSON.stringify(DEFAULT_DNA));
  const result=compileModelPrompts({promptStyle:'qwen_image',workflowKind:'image',subjects:[{label:'A',dna:{...dna,custom_atmosphere:{custom_weather:['custom_mist']}}},{label:'B',dna}]});
  expect(result.positive).toContain('Subject A: a thin layer of morning mist');
  expect(result.positive).not.toContain('Subject B: a thin layer');
});

test('enabled rules apply only to their scope and unsupported negative conditioning stays empty', () => {
  const config={sections:[],rules:[
    {key:'custom_photo',label:'Natural detail',text:'subtle natural photographic texture',kind:'positive',scope:'image',enabled:true},
    {key:'custom_no_blur',label:'Avoid blur',text:'motion blur',kind:'negative',scope:'image',enabled:true},
    {key:'custom_disabled',label:'Disabled',text:'illustrated style',kind:'positive',scope:'all',enabled:false},
  ]};
  expect(applyCatalogRules({positive:'Portrait',negative:'watermark'},'image',config)).toMatchObject({positive:'Portrait; subtle natural photographic texture',negative:'watermark, motion blur'});
  expect(applyCatalogRules({positive:'Pan left',negative:''},'video',config).positive).toBe('Pan left');
  expect(applyCatalogRules({positive:'Portrait',negative:''},'pony',config).positive).toContain('subtle natural photographic texture');
  expect(applyCatalogRules({positive:'Portrait',negative:'',negativeStrategy:'zeroed'},'image',config).negative).toBe('');
});
test('malformed imports and blank rule wording fail validation', () => {
  expect(() => validateCatalogDraft({sections:[{key:'custom_bad',title:'Bad',fields:[{key:'custom_choice',label:'Choice',type:'chips',options:[null]}]}]})).toThrow('valid choice');
  expect(() => validateCatalogDraft({sections:[],rules:[{key:'custom_rule',label:'Rule',text:'',kind:'positive',scope:'all',enabled:true}]})).toThrow('wording');
});
test('saved rules reach Qwen compiled and freeform dispatch prompts, while disabled rules stay out', () => {
  const {freeformPayload}=require('./freeformGeneration');
  setPromptCatalog({sections:[],rules:[
    {key:'custom_detail',label:'Natural detail',text:'subtle natural texture',kind:'positive',scope:'image',enabled:true},
    {key:'custom_no_blur',label:'No blur',text:'blur',kind:'negative',scope:'image',enabled:true},
    {key:'custom_off',label:'Off',text:'watercolor appearance',kind:'positive',scope:'all',enabled:false},
  ]});
  const result=compileModelPrompts({dna:DEFAULT_DNA,promptStyle:'qwen_rapid',workflowKind:'image'});
  expect(result.positive).toContain('subtle natural texture');
  expect(result.positive).not.toContain('watercolor appearance');
  expect(result.negative).toBe('');
  const payload=freeformPayload({mode:'image',workflow:{id:'q',kind:'image',prompt_style:'qwen_image'},prompt:'Portrait photograph'});
  expect(payload.prompt_positive).toBe('Portrait photograph; subtle natural texture');
  expect(payload.prompt_negative).toBe('blur');
});


test('Prompt Library ordering starts with Scenario then Identity and adds Shared Poses after Pose', () => {
  const sections=promptLibrarySections(SECTIONS);
  expect(sections.slice(0,2).map(section=>section.key)).toEqual(['scenario','identity']);
  expect(sections.findIndex(section=>section.key==='shared_poses')).toBe(sections.findIndex(section=>section.key==='pose')+1);
});

test('scenario source review adds reusable locations, lighting recipes and camera placement', () => {
  const scene = SECTIONS.find(section => section.key === 'scene');
  const lighting = SECTIONS.find(section => section.key === 'lighting');
  const camera = SECTIONS.find(section => section.key === 'camera');
  const pose = SECTIONS.find(section => section.key === 'pose');
  expect(scene.fields.find(field => field.key === 'environment').options).toContain('Tokyo apartment');
  expect(lighting.fields.find(field => field.key === 'signature').options).toContain('warm dusk light');
  expect(camera.fields.find(field => field.key === 'position').options).toContain('through a doorway');
  expect(camera.fields.find(field => field.key === 'lens').options).toContain('105mm');
  expect(pose.fields.find(field => field.key === 'distance').options).toContain('head to knee');

  const saved = {sections: [
    {key:'camera',title:'Camera',fields:[{key:'position',label:'Placement',type:'chips',options:[]}]},
    {key:'scene',title:'Scene',fields:[{key:'environment',label:'Environment',type:'chips',options:[]}]},
  ]};
  const merged = catalogSections(SECTIONS, saved);
  expect(merged.find(section => section.key === 'camera').fields.find(field => field.key === 'position').options).toContain('through a doorway');
  expect(merged.find(section => section.key === 'scene').fields.find(field => field.key === 'environment').options).toContain('Tokyo apartment');
  expect(getPromptCatalog().sections.find(section => section.key === 'custom_scene_frame').fields.find(field => field.key === 'custom_setting').options.map(option => option.value)).toContain('Prague apartment bathroom');

  const dna = {
    ...DEFAULT_DNA,
    scene: {...DEFAULT_DNA.scene, environment:'Tokyo apartment'},
    lighting: {...DEFAULT_DNA.lighting, signature:'warm dusk light'},
    camera: {...DEFAULT_DNA.camera, position:'through a doorway'},
    pose: {...DEFAULT_DNA.pose, distance:'head to knee'},
  };
  const prompt = compileModelPrompts({dna,promptStyle:'qwen_image',promptCatalog:{sections:[]}}).positive;
  expect(prompt).toContain('small Tokyo apartment');
  expect(prompt).toContain('warm dusk light');
  expect(prompt).toContain('camera positioned outside the doorway');
  expect(prompt).toContain('head-to-knee framing');
});

test('shared pose metadata is editable without becoming a character DNA section', () => {
  const config={sections:[{key:'shared_poses',title:'Shared Poses',exact_fields:true,fields:[{key:'two_people',label:'2 people',type:'pose_chips',options:[
    {value:'side by side',label:'Editorial Pair',keywords:'close editorial pairing',group:'Custom'},
  ]}]}]};
  const groups=sharedPoseGroups(2,config);
  expect(groups[0]).toMatchObject({label:'Custom',poses:[{value:'side by side',label:'Editorial Pair',prompt:'close editorial pairing'}]});
  expect(catalogSections(SECTIONS,config).some(section=>section.key==='shared_poses')).toBe(false);
});


test('older libraries retain edits and expose newly shipped controls', () => {
  const {editableLibrarySection}=require('./promptCatalog');
  const base=SECTIONS.find(section=>section.key==='wardrobe');
  const saved={key:'wardrobe',title:'My outfits',fields:[{key:'outfit_set',label:'My sets',type:'chips',options:[]}]};
  const result=editableLibrarySection(base,saved);
  expect(result.fields.find(field=>field.key==='exposure_mode').options).toHaveLength(41);
  expect(result.fields.find(field=>field.key==='outfit_set').options).toEqual([]);
  expect(result.title).toBe('My outfits');
});
test('older prompt libraries gain shipped coverage choices while preserving edits and custom options',()=>{
  const base=SECTIONS.find(section=>section.key==='wardrobe');
  const wardrobe=editableSection(base);
  const field=wardrobe.fields.find(item=>item.key==='exposure_mode');
  const legacy={...field,options:field.options.slice(0,22).map(option=>({...option,keywords:option.label==='topless'?'my preferred wording':''}))};
  legacy.options.push({value:'custom_coverage_mine',label:'My custom look',keywords:'custom styling',group:'My looks',coverage_mode:'use selected outfit'});
  const saved={sections:[{key:'wardrobe',title:'My wardrobe',fields:[legacy]}]};
  const merged=catalogSections([base],saved)[0].fields.find(item=>item.key==='exposure_mode');
  expect(merged.options).toHaveLength(42);
  expect(merged.optionLabels['custom_coverage_high_neckline']).toBe('high neckline');
  expect(merged.optionLabels.custom_coverage_mine).toBe('My custom look');
  expect(merged.groups.map(group=>group.name)).toContain('Necklines & coverage');
  expect(merged.optionLabels.custom_coverage_topless).toBe('topless');
  const exact={sections:[{key:'wardrobe',exact_fields:true,fields:[{...legacy,options:legacy.options.slice(0,1)}]}]};
  expect(catalogSections([base],exact)[0].fields[0].options).toEqual(['custom_coverage_topless']);
});
test('full backup includes built-in wording without turning defaults into overrides', () => {
  const {exportPromptLibrary}=require('./promptCatalog');
  const full=exportPromptLibrary(promptLibrarySections(SECTIONS),{sections:[]});
  validateCatalogDraft(full);
  expect(JSON.stringify(full).length).toBeLessThan(500000);
  const option=full.sections.find(section=>section.key==='wardrobe').fields.find(field=>field.key==='exposure_mode').options[0];
  expect(option.label).toBe('topless');
  expect(option.keywords).toBe('top removed, bare breasts, bottoms still on');
  expect(full.sections.find(section=>section.key==='wardrobe').fields.find(field=>field.key==='exposure_mode').options).toHaveLength(41);
  const dna={...DEFAULT_DNA,wardrobe:{exposure_mode:option.value,top:'blouse',bottom:'jeans'}};
  expect(compileModelPrompts({dna,promptStyle:'qwen_image',promptCatalog:full}).positive).toBe(compileModelPrompts({dna,promptStyle:'qwen_image',promptCatalog:{sections:[]}}).positive);
});
test.each(['qwen_image','chroma','zimage','pony','sdxl','wan_t2v'])('%s applies coverage wording without changing coverage behavior', promptStyle => {
  const base=SECTIONS.find(section=>section.key==='wardrobe');
  const wardrobe=editableSection(base);
  wardrobe.fields.find(field=>field.key==='exposure_mode').options.push({value:'revealing outfit',label:'Legacy revealing outfit',keywords:'',group:''});
  wardrobe.fields.find(field=>field.key==='exposure_mode').options.find(option=>option.value==='revealing outfit').keywords='custom draped clothing with bare shoulders';
  const config={sections:[wardrobe]};
  const dna={...DEFAULT_DNA,wardrobe:{exposure_mode:'revealing outfit',top:'blouse'}};
  const translated=catalogDna(dna,config,true);
  expect(translated.wardrobe.exposure_mode).toBe('revealing outfit');
  const prompt=compileModelPrompts({dna,promptStyle,promptCatalog:config}).positive;
  expect(prompt).toContain('custom draped clothing with bare shoulders');
  expect(prompt).not.toContain('[object Object]');
  expect(dna.wardrobe._exposurePrompt).toBeUndefined();
});

test.each(['qwen_image','pony'])('%s uses compact coverage wording when requested', promptStyle => {
  const wardrobe=editableSection(SECTIONS.find(section=>section.key==='wardrobe'));
  wardrobe.fields.find(field=>field.key==='exposure_mode').options.push({value:'revealing outfit',label:'Legacy revealing outfit',keywords:'',group:''});
  wardrobe.fields.find(field=>field.key==='exposure_mode').options.find(option=>option.value==='revealing outfit').short='draped outfit, bare shoulders';
  const positive=compileModelPrompts({dna:{...DEFAULT_DNA,wardrobe:{exposure_mode:'revealing outfit'}},promptStyle,promptFormat:'compact',promptCatalog:{sections:[wardrobe]}}).positive;
  expect(positive).toContain('draped outfit, bare shoulders');
});
