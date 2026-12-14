const MODEL_NODE_TYPES = new Set([
  "unetloader",
  "unetloadergguf",
  "checkpointloadersimple",
  "checkpointloader",
  "diffusionmodelloader",
]);

const asNumber = (value) => {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value))) return Number(value);
  return null;
};

const firstValue = (inputs, keys) => keys.map((key) => inputs?.[key]).find((value) => typeof value === "string" && value.trim());

export function parseWorkflowGraph(workflow) {
  const raw = workflow?.json_str;
  if (raw && typeof raw === "object" && !Array.isArray(raw)) return raw;
  if (typeof raw !== "string" || !raw.trim()) return null;
  try {
    const graph = JSON.parse(raw);
    return graph && typeof graph === "object" && !Array.isArray(graph) ? graph : null;
  } catch {
    return null;
  }
}

export function summarizeWorkflow(workflow) {
  const graph = parseWorkflowGraph(workflow);
  const nodes = graph ? Object.entries(graph).sort(([a], [b]) => Number(a) - Number(b) || a.localeCompare(b)) : [];
  const baseNode = nodes.find(([, node]) => MODEL_NODE_TYPES.has(String(node?.class_type || "").toLowerCase())
    || /unetloader|checkpointloader|diffusionmodelloader/i.test(String(node?.class_type || "")));
  const loras = nodes
    .filter(([, node]) => /lora/i.test(String(node?.class_type || "")))
    .map(([nodeId, node]) => {
      const inputs = node?.inputs || {};
      const name = firstValue(inputs, ["lora_name", "adapter_name", "model_name"]);
      if (!name) return null;
      return {
        nodeId,
        name,
        strengthModel: asNumber(inputs.strength_model ?? inputs.strength ?? inputs.weight),
        strengthClip: asNumber(inputs.strength_clip),
      };
    })
    .filter(Boolean);
  const samplerNode = nodes.find(([, node]) => /ksampler/i.test(String(node?.class_type || "")));
  const sampler = samplerNode?.[1]?.inputs || {};
  const latentNode = nodes.find(([, node]) => {
    const type = String(node?.class_type || "").toLowerCase();
    return /latent|empty.*image/i.test(type) && asNumber(node?.inputs?.width) && asNumber(node?.inputs?.height);
  });
  const width = asNumber(latentNode?.[1]?.inputs?.width);
  const height = asNumber(latentNode?.[1]?.inputs?.height);

  return {
    graphParseable: Boolean(graph),
    baseModel: firstValue(baseNode?.[1]?.inputs, ["unet_name", "ckpt_name", "model_name", "checkpoint"]),
    loras,
    sampling: {
      steps: asNumber(sampler.steps),
      cfg: asNumber(sampler.cfg),
      sampler: typeof sampler.sampler_name === "string" ? sampler.sampler_name : "",
      scheduler: typeof sampler.scheduler === "string" ? sampler.scheduler : "",
    },
    canvas: width && height ? { width, height } : null,
  };
}

export function formatStrength(value) {
  if (value == null) return "—";
  return Number.isInteger(value) ? String(value) : String(Number(value.toFixed(2)));
}

export function workflowRecipeLabel(workflow) {
  const summary = summarizeWorkflow(workflow);
  const loraText = summary.loras.length ? `${summary.loras.length} LoRA${summary.loras.length === 1 ? "" : "s"}` : "No baked-in LoRAs";
  return [summary.baseModel || "Graph details unavailable", loraText].join(" · ");
}
