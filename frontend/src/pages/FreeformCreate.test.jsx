import { updateAssistantResearch } from '@/lib/assistantResearch';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import FreeformCreate from './FreeformCreate';
import { endpoints } from '@/lib/api';
jest.mock('react-router-dom', () => ({ useLocation: () => ({ state: null, key: 'test' }), Link: ({to,children,...props}) => <a href={to} {...props}>{children}</a> }), {virtual:true});
jest.mock('@/lib/api', () => ({ endpoints: {comfyLoras:jest.fn(),loraLibrary:jest.fn(),settings:jest.fn(),listWorkflows:jest.fn(),aiImproveGeneratedPrompt:jest.fn(),aiVideoPrompt:jest.fn(),dispatchRender:jest.fn(),uploadReferenceImage:jest.fn(),listRenders:jest.fn(),prepareRenderReference:jest.fn()} }));
let container, root;
beforeEach(() => {
  updateAssistantResearch({enabled:false,focus:'',result:null});
  localStorage.clear();
  global.IS_REACT_ACT_ENVIRONMENT=true; jest.clearAllMocks();
  endpoints.comfyLoras.mockResolvedValue({loras:[]});
  endpoints.loraLibrary.mockResolvedValue({loras:[]});
  endpoints.settings.mockResolvedValue({ai_provider:'ollama'});
  endpoints.listWorkflows.mockResolvedValue([{id:'image',name:'Image',kind:'image',prompt_style:'chroma'},{id:'video',name:'Animate',kind:'video'},{id:'text_video',name:'Video',kind:'text_video'}]);
  endpoints.dispatchRender.mockResolvedValue({id:'job',status:'queued'});
  container=document.createElement('div'); root=createRoot(container);
});
afterEach(() => act(() => root.unmount()));
const button = text => [...container.querySelectorAll('button')].find(b => b.textContent===text);
const enter = async text => { await act(async () => {
  const input=container.querySelector('[aria-label="Your prompt"]');
  Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(input,text);
  input.dispatchEvent(new Event('input',{bubbles:true}));
}); };
test('AI suggestion is reviewable and only applied explicitly; generation has no DNA', async () => {
  await act(async () => root.render(<FreeformCreate/>)); await enter('watercolor forest');
  endpoints.aiImproveGeneratedPrompt.mockResolvedValue({positive:'Watercolor forest at dawn',negative:'blur'});
  await act(async () => button('Refine with Ollama').click());
  expect(endpoints.aiImproveGeneratedPrompt).toHaveBeenCalledWith('watercolor forest','','chroma','Image',true);
  expect(container.querySelector('[aria-label="Your prompt"]').value).toBe('watercolor forest');
  expect(endpoints.dispatchRender).not.toHaveBeenCalled();
  await act(async () => button('Apply suggestion').click());
  await act(async () => button('Generate').click());
  expect(endpoints.dispatchRender.mock.calls[0][0]).toMatchObject({workflow_id:'image',prompt_positive:'Watercolor forest at dawn',prompt_negative:'blur'});
  expect(endpoints.dispatchRender.mock.calls[0][0]).not.toHaveProperty('dna');
  expect(container.textContent).toContain('Queued.');
});
test.each([['video','image'],['text_video','text']])('%s uses the correct AI mode and upload requirement', async (mode, aiMode) => {
  await act(async () => root.render(<FreeformCreate mode={mode}/>)); await enter('Camera moves left');
  endpoints.aiVideoPrompt.mockResolvedValue({prompt:'Slow camera pan left'});
  await act(async () => button('Refine with Ollama').click());
  expect(endpoints.aiVideoPrompt).toHaveBeenCalledWith('Camera moves left',aiMode);
  expect(!!container.querySelector('[aria-label="Starting image"]')).toBe(mode==='video');
  expect(button('Generate').disabled).toBe(mode==='video');
  if(mode==='text_video') {
    await act(async () => button('Generate').click());
    expect(endpoints.dispatchRender.mock.calls[0][0].video_instruction).toBe('Camera moves left');
    expect(endpoints.dispatchRender.mock.calls[0][0]).not.toHaveProperty('reference_image');
  }
});
test('AI failure preserves the user prompt', async () => {
  await act(async () => root.render(<FreeformCreate/>)); await enter('forest');
  endpoints.aiImproveGeneratedPrompt.mockRejectedValue(new Error('Assistant offline'));
  await act(async () => button('Refine with Ollama').click());
  expect(container.querySelector('[role="alert"]').textContent).toBe('Assistant offline');
  expect(container.querySelector('[aria-label="Your prompt"]').value).toBe('forest');
});
test('uploaded starting frame enables animation and is sent with the motion prompt', async () => {
  URL.createObjectURL=jest.fn(() => 'blob:preview'); URL.revokeObjectURL=jest.fn();
  endpoints.uploadReferenceImage.mockResolvedValue({name:'start.png',subfolder:'refs'});
  await act(async () => root.render(<FreeformCreate mode="video"/>)); await enter('Wind moves the trees');
  const input=container.querySelector('[aria-label="Starting image"]');
  const file=new File(['image'],'start.png',{type:'image/png'});
  Object.defineProperty(input,'files',{value:[file]});
  await act(async () => input.dispatchEvent(new Event('change',{bubbles:true})));
  expect(endpoints.uploadReferenceImage).toHaveBeenCalledWith(file);
  expect(button('Generate').disabled).toBe(false);
  await act(async () => button('Generate').click());
  expect(endpoints.dispatchRender.mock.calls[0][0]).toMatchObject({reference_image:'refs/start.png',video_instruction:'Wind moves the trees',workflow_id:'video'});
  act(() => button('Remove image').click());
  expect(button('Generate').disabled).toBe(true);
});

test.each([['image', 'image'], ['video', 'image'], ['text_video', 'text']])('%s web refinement is opt-in and sources are reviewed before applying', async (mode, aiMode) => {
  const reply = {positive:'Researched forest',prompt:'Researched forest',negative:'blur',changes:['Clarified lighting'],sources:[{id:'S1',title:'Official guide',url:'https://author.example/guide',cited:true}]};
  endpoints.aiImproveGeneratedPrompt.mockResolvedValue(reply);
  endpoints.aiVideoPrompt.mockResolvedValue(reply);
  await act(async () => root.render(<FreeformCreate mode={mode}/>)); await enter('forest');
  expect(container.querySelector('[aria-label="Use internet with Ollama"]').checked).toBe(false);
  act(() => container.querySelector('[aria-label="Use internet with Ollama"]').click());
  await act(async () => button('Refine with Ollama').click());
  const options={use_web_research:true,research_focus:''};
  if(mode==='image') expect(endpoints.aiImproveGeneratedPrompt).toHaveBeenCalledWith('forest','','chroma','Image',true,options);
  else expect(endpoints.aiVideoPrompt).toHaveBeenCalledWith('forest',aiMode,options);
  expect(container.querySelector('[aria-label="Your prompt"]').value).toBe('forest');
  expect(container.querySelector('[aria-label="Prompt research notes"]').textContent).toContain('Clarified lighting');
  expect(container.querySelector('a[href="https://author.example/guide"]')).not.toBeNull();
  expect(endpoints.dispatchRender).not.toHaveBeenCalled();
  await act(async () => button('Apply suggestion').click());
  expect(container.querySelector('[aria-label="Your prompt"]').value).toBe('Researched forest');
});

test.each(['video','text_video'])('%s offers both video modes with Ollama assistance', async mode => {
  await act(async () => root.render(<FreeformCreate mode={mode}/>));
  const nav=container.querySelector('[aria-label="Video creation mode"]');
  expect(nav.querySelector('a[href="/create/video"]')).not.toBeNull();
  expect(nav.querySelector('a[href="/create/text-video"]')).not.toBeNull();
  expect(nav.querySelector('[aria-current="page"]').textContent).toContain(mode==='video'?'Image to video':'Text to video');
  expect(button('Refine with Ollama')).not.toBeUndefined();
});

test('Qwen freeform exposes two independent slots and dispatches them', async () => {
  endpoints.listWorkflows.mockResolvedValue([{id:'q',name:'Qwen Image',kind:'image',prompt_style:'qwen_image'},{id:'c',name:'Chroma',kind:'image',prompt_style:'chroma'}]);
  endpoints.comfyLoras.mockResolvedValue({loras:['Qwen_Image/portrait.safetensors','Qwen_Image/daylight.safetensors','Qwen_Edit/other.safetensors']});
  await act(async () => root.render(<FreeformCreate/>));
  act(() => button('Use clothed portrait test prompt').click());
  expect(container.querySelector('[aria-label="Your prompt"]').value).toContain('fully clothed');
  const pickers = () => [...container.querySelectorAll('[data-testid="universal-lora-picker"]')];
  const openPicker = picker => act(()=>[...picker.querySelectorAll('button')].find(item=>item.textContent==='Browse LoRAs').click());
  const choose = (picker, file) => picker.querySelector(`button[title="${file}"]`);
  openPicker(pickers()[0]);
  expect(choose(pickers()[0], 'Qwen_Edit/other.safetensors')).toBeNull();
  await act(async () => choose(pickers()[0], 'Qwen_Image/portrait.safetensors').click());
  await act(async () => button('Add second LoRA').click());
  openPicker(pickers()[1]);
  expect(choose(pickers()[1], 'Qwen_Image/portrait.safetensors')).toBeNull();
  await act(async () => choose(pickers()[1], 'Qwen_Image/daylight.safetensors').click());
  const strength = pickers()[1].querySelector('input[type="range"]');
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(strength,'0.5');
    strength.dispatchEvent(new Event('input',{bubbles:true}));
  });
  await act(async () => button('Generate').click());
  expect(endpoints.dispatchRender.mock.calls[0][0].selected_loras).toEqual([
    {name:'Qwen_Image/portrait.safetensors',strength:0.8,triggers:[]},
    {name:'Qwen_Image/daylight.safetensors',strength:0.5,triggers:[]},
  ]);
  await act(async () => button('Remove second LoRA').click());
  await act(async () => button('Generate').click());
  expect(endpoints.dispatchRender.mock.calls[1][0].selected_loras).toHaveLength(1);
  const workflow = container.querySelector('[aria-label="Workflow"]');
  await act(async () => {workflow.value='c'; workflow.dispatchEvent(new Event('change',{bubbles:true}));});
  await act(async () => button('Generate').click());
  expect(endpoints.dispatchRender.mock.calls[2][0]).not.toHaveProperty('selected_loras');
});

test('unclassified installed LoRA can be assigned its documented family; saved triggers survive reopening', async () => {
  const name='local_portrait.safetensors';
  endpoints.listWorkflows.mockResolvedValue([{id:'q',name:'Qwen Image',kind:'image',prompt_style:'qwen_image'}]);
  endpoints.comfyLoras.mockResolvedValue({loras:[name]});
  await act(async () => root.render(<FreeformCreate/>));
  act(()=>[...container.querySelectorAll('[data-testid="universal-lora-picker"] button')].find(item=>item.textContent==='Browse LoRAs').click());
  expect(container.querySelector(`button[title="${name}"]`)).toBeNull();
  [...container.querySelectorAll('summary')].find(item=>item.textContent.includes('Set its model family'))?.closest('details')?.setAttribute('open','');
  const family=container.querySelector(`[aria-label="Model family for ${name}"]`);
  await act(async () => {family.value='qwen_image'; family.dispatchEvent(new Event('change',{bubbles:true}));});
  await act(async () => container.querySelector(`button[title="${name}"]`).click());
  const triggers=container.querySelector('[data-testid="lora-trigger-words"]');
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(triggers,'portrait style, soft daylight');
    triggers.dispatchEvent(new Event('input',{bubbles:true}));
  });
  await act(async () => button('Save trigger words').click());
  expect(container.textContent).toContain('Trigger words saved in this browser.');
  await act(async () => root.unmount()); root=createRoot(container);
  await act(async () => root.render(<FreeformCreate/>));
  act(()=>[...container.querySelectorAll('[data-testid="universal-lora-picker"] button')].find(item=>item.textContent==='Browse LoRAs').click());
  await act(async () => container.querySelector(`button[title="${name}"]`).click());
  expect(container.querySelector('[data-testid="lora-trigger-words"]').value).toBe('portrait style, soft daylight');
  await enter('Portrait photograph');
  await act(async () => button('Generate').click());
  expect(endpoints.dispatchRender.mock.calls[0][0].selected_loras[0]).toMatchObject({name,triggers:['portrait style','soft daylight']});
});

test('prompt-only creation returns to the unified Create hub', async () => {
  await act(async () => root.render(<FreeformCreate/>));
  expect(container.querySelector('a[href="/create"]').textContent).toContain('All workflows');
});


test('switching creation mode rejects a late suggestion from the previous mode', async () => {
  let resolve;
  endpoints.aiImproveGeneratedPrompt.mockReturnValue(new Promise(r=>{resolve=r;}));
  await act(async () => root.render(<FreeformCreate mode="image"/>)); await enter('forest');
  act(() => button('Refine with Ollama').click());
  await act(async () => root.render(<FreeformCreate mode="text_video"/>));
  await enter('Slow camera pan');
  await act(async () => resolve({positive:'Old image suggestion',negative:''}));
  expect(container.querySelector('[aria-label="AI suggestion"]')).toBeNull();
  expect(container.querySelector('[aria-label="Your prompt"]').value).toBe('Slow camera pan');
  await act(async () => button('Generate').click());
  expect(endpoints.dispatchRender.mock.calls[0][0]).toMatchObject({workflow_id:'text_video',video_instruction:'Slow camera pan'});
});
test('a late upload cannot leak an object URL into a different creation mode', async () => {
  let resolve;
  URL.createObjectURL=jest.fn();
  endpoints.uploadReferenceImage.mockReturnValue(new Promise(r=>{resolve=r;}));
  await act(async () => root.render(<FreeformCreate mode="video"/>));
  const input=container.querySelector('[aria-label="Starting image"]');
  Object.defineProperty(input,'files',{value:[new File(['image'],'frame.png',{type:'image/png'})]});
  act(() => input.dispatchEvent(new Event('change',{bubbles:true})));
  await act(async () => root.render(<FreeformCreate mode="image"/>));
  await act(async () => resolve({name:'frame.png'}));
  expect(URL.createObjectURL).not.toHaveBeenCalled();
  expect(container.querySelector('img[alt="Starting frame"]')).toBeNull();
});

test('image-to-video Gallery picker excludes completed video files', async () => {
  endpoints.listRenders.mockResolvedValue([
    {id:'photo',status:'done',output_files:['photo.png']},
    {id:'movie',status:'done',output_files:['clip.mp4']},
    {id:'movie-query',status:'done',output_files:['clip.webm?download=1']},
  ]);
  await act(async () => root.render(<FreeformCreate mode="video"/>));
  await act(async () => button('Choose from Gallery').click());
  expect(container.querySelectorAll('img[alt="Gallery render"]')).toHaveLength(1);
});
