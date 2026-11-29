const EMPTY_LATENT_TYPES = new Set(['EmptyFlux2LatentImage', 'EmptyLatentImage']);

function workflowNodes(graph) {
  if (Array.isArray(graph?.nodes)) {
    return graph.nodes.filter(node => node && typeof node === 'object').map(node => [String(node.id), node]);
  }
  if (!graph || typeof graph !== 'object') return [];
  return Object.entries(graph).filter(([, node]) => node && typeof node === 'object' && !Array.isArray(node));
}

function nodeType(node) {
  return node?.class_type || node?.type || '';
}

function inputValue(node, key, widgetIndex) {
  if (node?.class_type && Object.prototype.hasOwnProperty.call(node.inputs || {}, key)) {
    return node.inputs[key];
  }
  if (Object.prototype.hasOwnProperty.call(node?.widgets_values_named || {}, key)) {
    return node.widgets_values_named[key];
  }
  return Array.isArray(node?.widgets_values) ? node.widgets_values[widgetIndex] : undefined;
}

function linkedNodeId(graph, node, inputName) {
  if (node?.class_type) {
    const value = node.inputs?.[inputName];
    return Array.isArray(value) ? String(value[0]) : null;
  }
  const input = node?.inputs?.find(item => item?.name === inputName);
  if (input?.link == null) return null;
  const link = graph.links?.find(item => Array.isArray(item) && String(item[0]) === String(input.link));
  return link ? String(link[1]) : null;
}

// Read the base generation pass. MOSS Beauty graphs can include a second
// KSampler for a high-resolution pass; its latent comes from VAE encoding and
// must not replace the original canvas or sampling defaults.
export function mossWorkflowSettings(workflow) {
  if (workflow?.prompt_style !== 'moss_image') return null;
  try {
    const graph = JSON.parse(workflow.json_str);
    const entries = workflowNodes(graph);
    const byId = new Map(entries);
    const latents = entries.filter(([, node]) => EMPTY_LATENT_TYPES.has(nodeType(node)));
    const samplers = entries.filter(([, node]) => nodeType(node) === 'KSampler');
    if (!samplers.length || !latents.length) return null;

    const basePasses = samplers.map(([samplerId, sampler]) => {
      const latentId = linkedNodeId(graph, sampler, 'latent_image');
      const latent = latentId ? byId.get(latentId) : null;
      return latent && EMPTY_LATENT_TYPES.has(nodeType(latent))
        ? {sampler, latent}
        : null;
    }).filter(Boolean);

    let selected;
    if (basePasses.length === 1) selected = basePasses[0];
    else if (samplers.length === 1 && latents.length === 1) selected = {sampler:samplers[0][1], latent:latents[0][1]};
    else return null;

    const sampler = selected.sampler;
    const latent = selected.latent;
    const result = {
      width: inputValue(latent, 'width', 0),
      height: inputValue(latent, 'height', 1),
      batchSize: inputValue(latent, 'batch_size', 2),
      steps: inputValue(sampler, 'steps', 2),
      cfg: inputValue(sampler, 'cfg', 3),
      sampler: inputValue(sampler, 'sampler_name', 4),
      scheduler: inputValue(sampler, 'scheduler', 5),
    };
    if (['width','height','batchSize','steps','cfg'].some(key => typeof result[key] !== 'number' || !Number.isFinite(result[key])) ||
      typeof result.sampler !== 'string' || typeof result.scheduler !== 'string') return null;
    if (['width','height'].some(key => result[key] < 256 || result[key] > 2048 || result[key] % 16) ||
      result.steps < 1 || result.steps > 100 || !Number.isInteger(result.steps) || result.cfg < 0 || result.cfg > 30 ||
      result.batchSize < 1 || result.batchSize > 8 || !Number.isInteger(result.batchSize) ||
      !result.sampler.trim() || !result.scheduler.trim()) return null;
    return result;
  } catch { return null; }
}
