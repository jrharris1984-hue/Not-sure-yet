import axios from "axios";
import { getAssistantResearch, researchableRequest, updateAssistantResearch } from "./assistantResearch";

const configuredBackend = (process.env.REACT_APP_BACKEND_URL || "").replace(/\/$/, "");
const browserOrigin = typeof window !== "undefined" ? window.location.origin : "";
// An HTTPS-installed PWA cannot call an HTTP backend (mixed content). In that
// case use the app's own origin; the frontend proxy forwards /api to FastAPI.
const BACKEND_URL =
  typeof window !== "undefined" && window.location.protocol === "https:" && configuredBackend.startsWith("http:")
    ? browserOrigin
    : configuredBackend || browserOrigin;
export const API_BASE = `${BACKEND_URL}/api`;

export const api = axios.create({
  baseURL: API_BASE,
  headers: { "Content-Type": "application/json" },
  // FastAPI expects repeated query params for List types: ?tag=a&tag=b
  paramsSerializer: {
    serialize: (params) => {
      const usp = new URLSearchParams();
      Object.entries(params).forEach(([k, v]) => {
        if (v === undefined || v === null || v === "") return;
        if (Array.isArray(v)) v.forEach((x) => usp.append(k, x));
        else usp.append(k, v);
      });
      return usp.toString();
    },
  },
});

api.interceptors.request.use(config => {
  const research = getAssistantResearch();
  if (config.method === 'post' && researchableRequest(config.url)) {
    if (research.enabled) config.headers['X-Ultra-Web-Research'] = '1';
    else delete config.headers['X-Ultra-Web-Research'];
  }
  return config;
});

api.interceptors.response.use(response => {
  if (response.config?.method !== 'post' || !researchableRequest(response.config.url)) return response;
  const encoded = response.headers?.['x-ultra-research-result'];
  let research = null;
  if (typeof encoded === 'string' && encoded.length <= 20000) {
    try {
      const decoded = JSON.parse(atob(encoded));
      if (Array.isArray(decoded.sources)) research = { sources: decoded.sources };
    } catch { /* Optional metadata must not discard a successful assistant response. */ }
  }
  if (research && response.data && typeof response.data === 'object' && !Array.isArray(response.data)) {
    response.data = { ...response.data, research };
  }
  if (getAssistantResearch().enabled) updateAssistantResearch({ result: research });
  return response;
});

export const endpoints = {
  loraLibrary: () => api.get('/lora-library').then(r => r.data),
  scanLora: (name, online = false) => api.post('/lora-library/scan', {name, online}, {timeout:60000}).then(r => r.data),
  importLoraHashes: body => api.post('/lora-library/hashes', body).then(r => r.data),
  saveLoraProfile: (name, profile) => api.put('/lora-library/profile', {name, profile}).then(r => r.data),
  researchConfig: () => api.get('/ai/research/config').then(r => r.data),
  saveResearchKey: api_key => api.put('/ai/research/config', {api_key}).then(r => r.data),
  removeResearchKey: () => api.delete('/ai/research/config').then(r => r.data),
  aiResearch: (query, context = '') => api.post('/ai/research', {query, context}, {timeout:600000}).then(r => r.data),
  recoverRenderImage: (id, body) => api.post(`/renders/${id}/recover`, body).then((r) => r.data),
  mediaLibraryHealth: () => api.get("/media-library/health").then((r) => r.data),
  mediaLibraryStats: () => api.get("/media-library/stats").then((r) => r.data),
  mediaLibraryList: (params = {}) => api.get("/media-library/media", { params }).then((r) => r.data),
  mediaLibraryFolders: (params = {}) => api.get("/media-library/folders", { params }).then((r) => r.data),
  mediaLibraryItem: (id) => api.get(`/media-library/media/${id}`).then((r) => r.data),
  mediaLibraryTags: () => api.get("/media-library/tags").then(r => r.data),
  saveMediaCorrections: (id, body) => api.put(`/media-library/media/${id}/corrections`, body).then(r => r.data),
  reanalyzeMedia: (id) => api.post(`/media-library/media/${id}/reanalyze`, {}, { timeout: 600000 }).then(r => r.data),
  mediaLibraryThumbnailUrl: (id) => `${API_BASE}/media-library/media/${id}/thumbnail`,
  mediaLibraryOriginalUrl: (id) => `${API_BASE}/media-library/media/${id}/original`,
  settings: () => api.get("/settings").then((r) => r.data),
  ollamaModels: () => api.get("/ollama/models").then((r) => r.data),
  updateSettings: (body) => api.put("/settings", body).then((r) => r.data),
  comfyHealth: () => api.get("/comfyui/health").then((r) => r.data),
  comfyResources: () => api.get("/comfyui/resources").then((r) => r.data),
  listCharacters: (params = {}) => api.get("/characters", { params }).then((r) => r.data),
  getImageIdeaTaxonomy: () => api.get("/image-idea-taxonomy").then((r) => r.data),
  saveImageIdeaTaxonomy: (body) => api.put("/image-idea-taxonomy", body).then((r) => r.data),
  listImageIdeas: () => api.get("/image-ideas").then((r) => r.data),
  listImageIdeaFolders: () => api.get("/image-idea-folders").then((r) => r.data),
  createImageIdeaFolder: (body) => api.post("/image-idea-folders", body).then((r) => r.data),
  renameImageIdeaFolder: (id, body) => api.patch(`/image-idea-folders/${id}`, body).then((r) => r.data),
  deleteImageIdeaFolder: (id) => api.delete(`/image-idea-folders/${id}`).then((r) => r.data),
  createImageIdea: (body) => api.post("/image-ideas", body).then((r) => r.data),
  updateImageIdea: (id, body) => api.put(`/image-ideas/${id}`, body).then((r) => r.data),
  deleteImageIdea: (id) => api.delete(`/image-ideas/${id}`).then((r) => r.data),
  listCharacterTags: () => api.get("/characters/tags").then((r) => r.data),
  createCharacter: (body) => api.post("/characters", body).then((r) => r.data),
  characterShootContext: (id) => api.get(`/characters/${id}/shoot-context`).then((r) => r.data),
  getCharacter: (id) => api.get(`/characters/${id}`).then((r) => r.data),
  updateCharacter: (id, body) => api.patch(`/characters/${id}`, body).then((r) => r.data),
  deleteCharacter: (id) => api.delete(`/characters/${id}`).then((r) => r.data),
  duplicateCharacter: (id) => api.post(`/characters/${id}/duplicate`).then((r) => r.data),
  characterRenders: (id) => api.get(`/characters/${id}/renders`).then((r) => r.data),
  listRenders: async ({ character_id } = {}) => {
    const results = [];
    const pageSize = 200;
    for (let skip = 0; ; skip += pageSize) {
      const batch = (await api.get("/renders", { params: { limit: pageSize, skip, ...(character_id ? { character_id } : {}) } })).data;
      results.push(...batch);
      if (batch.length < pageSize) return results;
    }
  },
  listQueue: () => api.get("/queue").then((r) => r.data),
  cancelQueueBatch: (id) => api.post(`/queue/batch/${encodeURIComponent(id)}/cancel`).then((r) => r.data),
  retryQueueJob: (id) => api.post(`/queue/${id}/retry`).then((r) => r.data),
  dispatchQueueJobAnyway: (id) => api.post(`/queue/${id}/dispatch-anyway`).then((r) => r.data),
  clearCompletedQueue: () => api.delete("/queue/completed").then((r) => r.data),
  deleteRender: (id) => api.delete(`/renders/${id}`).then((r) => r.data),
  clearCancelledRenders: () => api.delete("/renders/cancelled").then((r) => r.data),
  deleteRenders: (ids) => api.post("/renders/delete-bulk", { ids }).then((r) => r.data),
  downloadRenderBatch: (id) => api.get(`/renders/batch/${encodeURIComponent(id)}/download`, { responseType: "blob" }).then((r) => r.data),
  deleteQcFlaggedRenders: () => api.post("/renders/delete-qc-flagged").then((r) => r.data),
  setRenderAlbum: (id, album) => api.patch(`/renders/${id}/album`, { album }).then((r) => r.data),
  setRenderAlbumBulk: (ids, album) => api.post("/renders/albums/bulk", { ids, album }).then((r) => r.data),
  getRenderVersions: (id) => api.get(`/renders/${id}/versions`).then((r) => r.data),
  dispatchRender: (body) => api.post("/renders/dispatch", body).then((r) => r.data),
  compareWorkflow: (id, workflow_id) => api.post(`/renders/${id}/compare-workflow`, { workflow_id }).then((r) => r.data),
  recreateRender: (id, variation = false) => api.post(`/renders/${id}/recreate`, null, { params: { variation } }).then((r) => r.data),
  prepareRenderReference: (id, outputUrl) => api.post(`/renders/${id}/prepare-reference`, { output_url: outputUrl }).then((r) => r.data),
  getRender: (id) => api.get(`/renders/${id}`).then((r) => r.data),
  getRenderRecipe: (id) => api.get(`/renders/${id}/recipe`).then((r) => r.data),
  comparisonOptions: (id) => api.get(`/renders/${id}/comparison-options`).then(r => r.data),
  createComparison: (body) => api.post('/learning/comparisons', body).then(r => r.data),
  renderComparisons: (id) => api.get('/learning/comparisons', {params:{source_render_id:id}}).then(r => r.data),
  getComparison: (id) => api.get(`/learning/comparisons/${id}`).then(r => r.data),
  saveComparisonPreference: (id, body) => api.put(`/learning/comparisons/${id}/preference`, body).then(r => r.data),
  learningHistory: (body) => api.post(`/learning/history`, body).then(r => r.data),
  learningDecision: (id, body) => api.post(`/learning/recommendations/${id}/decision`, body).then(r => r.data),
  saveSceneFeedback: (id, body) => api.put(`/renders/${id}/scene-feedback`, body).then((r) => r.data),
  reviewRenderAlignment: (id) => api.post(`/renders/${id}/alignment`).then((r) => r.data),
  rateRenderQuality: (id, rating, note = "") => api.put(`/renders/${id}/quality-rating`, { rating, note }).then((r) => r.data),
  previewMissingDetails: (id, indices) => api.post(`/renders/${id}/retry-missing/preview`, { indices }).then((r) => r.data),
  retryMissingDetails: ({ id, indices }) => api.post(`/renders/${id}/retry-missing`, { indices }).then((r) => r.data),
  previewImprovedRender: ({ id, source_prompt, instruction }) => api.post(`/renders/${id}/improve/preview`, { source_prompt, instruction }).then((r) => r.data),
  queueImprovedRender: ({ id, prompt_positive, prompt_negative }) => api.post(`/renders/${id}/improve`, { prompt_positive, prompt_negative }).then((r) => r.data),
  uploadReferenceImage: (file, sourceRenderId = "") => {
    const form = new FormData();
    form.append("image", file);
    if (sourceRenderId) form.append("source_render_id", sourceRenderId);
    return api.post("/reference-images/upload", form, {
      headers: { "Content-Type": "multipart/form-data" },
    }).then((r) => r.data);
  },
  pollRender: (id) => api.post(`/renders/${id}/poll`).then((r) => r.data),
  cancelRender: (id) => api.post(`/renders/${id}/cancel`).then((r) => r.data),
  listWorkflows: () => api.get("/workflows").then((r) => r.data),
  validateWorkflow: (id) => api.post(`/workflows/${id}/validate`).then((r) => r.data),
  upsertWorkflow: (body) => api.post("/workflows", body).then((r) => r.data),
  deleteWorkflow: (id) => api.delete(`/workflows/${id}`).then((r) => r.data),
  seedWorkflows: () => api.post("/workflows/seed").then((r) => r.data),
  poseAssistStatus: () => api.get("/pose-assist/status").then((r) => r.data),
  krea2Status: () => api.get("/krea2/status").then((r) => r.data),
  reorderWorkflows: (order) => api.post("/workflows/reorder", { order }).then((r) => r.data),
  workflowLoras: (id) => api.get(`/workflows/${id}/loras`).then((r) => r.data),
  comfyLoras: () => api.get("/comfyui/loras").then((r) => r.data),
  aiCompileOllama: (positive, signal, context = {}) => api.post("/ai/compile-ollama", {positive, workflow_name:context.workflowName || "", prompt_style:context.promptStyle || ""}, {signal, timeout:130000}).then(r => r.data),
  aiImproveEditOllama: (instruction, workflowName = "", preserveIdentity = true) =>
    api.post("/ai/improve-edit-ollama", {instruction, workflow_name:workflowName, preserve_identity:preserveIdentity}, {timeout:130000}).then(r => r.data),
  aiImproveImageIdeaOllama: (idea, workflowName = "") =>
    api.post("/ai/improve-image-idea-ollama", {idea, workflow_name:workflowName}, {timeout:130000}).then(r => r.data),
  aiImproveImageIdeaVenice: (idea, workflowName = "") =>
    api.post("/ai/improve-image-idea-venice", {idea, workflow_name:workflowName}, {timeout:100000}).then(r => r.data),
  aiEditSavedImageIdeaVenice: (idea, changeRequest, workflowName = "") =>
    api.post("/ai/edit-saved-image-idea-venice", {idea, change_request:changeRequest, workflow_name:workflowName}, {timeout:100000}).then(r => r.data),
  aiPoseVariationsVenice: (idea, count, workflowName = "") =>
    api.post("/ai/pose-variations-venice", {idea, count, workflow_name:workflowName}, {timeout:180000}).then(r => r.data),
  aiStudioAssistant: (body) => api.post("/ai/studio-assistant", body, {timeout:130000}).then(r => r.data),
  aiPromptLibrary: (body) => api.post("/ai/prompt-library", body, {timeout:600000}).then(r => r.data),
  aiFreeform: (text) => api.post("/ai/freeform", { text }).then((r) => r.data),
  aiShootPlan: (body) => api.post("/ai/shoot-plan", body, { timeout: 600000 }).then((r) => r.data),
  aiSceneDraft: (text) => api.post("/ai/scene-draft", { text }).then((r) => r.data),
  aiAnalyzeScenarioPrompt: (body) => api.post("/ai/scenario-analyze", body, {timeout:130000}).then((r) => r.data),
  aiSceneIdea: (selectedContext, currentDirection = "", workflowName = "", selectedControls = {}, availableChoices = {}) =>
    api.post("/ai/scene-idea", { selected_context: selectedContext, current_direction: currentDirection, workflow_name: workflowName, selected_controls: selectedControls, available_choices: availableChoices }, { timeout: 130000 }).then((r) => r.data),
  aiShootScenes: (body) => api.post("/ai/shoot-scenes", body, { timeout: 600000 }).then((r) => r.data),
  aiCharacterPreset: (description, catalog) =>
    api.post("/ai/character-preset", { description, catalog }).then((r) => r.data),
  aiRefine: (dna, instruction) => api.post("/ai/refine", { dna, instruction }).then((r) => r.data),
  aiEditPrompt: (instruction, preserveUnmentioned = true, workflowKind = "edit") =>
    api.post("/ai/edit-prompt", {
      instruction,
      preserve_unmentioned: preserveUnmentioned,
      workflow_kind: workflowKind,
    }).then((r) => r.data),
  aiImproveGeneratedPrompt: (positive, negative, promptStyle, workflowName, freeform = false, research = {}) =>
    api.post("/ai/improve-generated-prompt", {
      positive,
      negative,
      prompt_style: promptStyle,
      workflow_name: workflowName,
      freeform,
      ...research,
    }).then((r) => r.data),
  aiVideoPrompt: (instruction, mode = "image", research = {}) =>
    api.post("/ai/video-prompt", { instruction, mode, ...research }).then((r) => r.data),
  aiAnalyzeVideoImage: (referenceImage, instruction = "") =>
    api.post("/ai/analyze-video-image", {
      reference_image: referenceImage,
      instruction,
    }).then((r) => r.data),
  aiAnalyzePoseReference: (referenceImage) =>
    api.post("/ai/analyze-pose-reference", { reference_image: referenceImage }).then((r) => r.data),
  aiAnalyzeRepairImage: (referenceImage, targets = [], instruction = "") =>
    api.post("/ai/analyze-repair-image", {
      reference_image: referenceImage,
      targets,
      instruction,
    }).then((r) => r.data),
  aiSuggest: (section, dna) => api.post("/ai/suggest", { section, dna }).then((r) => r.data),
  // Photo Shoots
  createShoot: (body) => api.post("/shoots", body).then((r) => r.data),
  listShoots: (params = {}) => api.get("/shoots", { params }).then((r) => r.data),
  getShoot: (id) => api.get(`/shoots/${id}`).then((r) => r.data),
  setShootCover: (id, frameIndex) => api.patch(`/shoots/${id}/cover`, { frame_index: frameIndex }).then((r) => r.data),
  downloadShootFrames: (id, frames) => api.post(`/shoots/${id}/download`, { frames }, { responseType: "blob" }).then((r) => r.data),
  deleteShoot: (id) => api.delete(`/shoots/${id}`).then((r) => r.data),
  retryShootFrame: (id, index, body = {}) => api.post(`/shoots/${id}/retry/${index}`, body).then((r) => r.data),
  // Kink presets
  listKinkPresets: () => api.get("/kink_presets").then((r) => r.data),
  createKinkPreset: (body) => api.post("/kink_presets", body).then((r) => r.data),
  deleteKinkPreset: (id) => api.delete(`/kink_presets/${id}`).then((r) => r.data),
  // Original descriptions shared between devices.
  listSavedDescriptions: () => api.get("/saved_descriptions").then((r) => r.data),
  createSavedDescription: (body) => api.post("/saved_descriptions", body).then((r) => r.data),
  deleteSavedDescription: (id) => api.delete(`/saved_descriptions/${id}`).then((r) => r.data),
  // Reusable full-character presets
  listRandomizerPresets: () => api.get('/randomizer-presets').then(r => r.data),
  saveRandomizerPreset: (body, id) => (id ? api.put(`/randomizer-presets/${id}`, body) : api.post('/randomizer-presets', body)).then(r => r.data),
  deleteRandomizerPreset: id => api.delete(`/randomizer-presets/${id}`).then(r => r.data),
  listCharacterPresets: () => api.get("/character_presets").then((r) => r.data),
  createCharacterPreset: (body) => api.post("/character_presets", body).then((r) => r.data),
  deleteCharacterPreset: (id) => api.delete(`/character_presets/${id}`).then((r) => r.data),
};
