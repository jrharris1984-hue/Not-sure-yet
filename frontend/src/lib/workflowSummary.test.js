import { formatStrength, summarizeWorkflow, workflowRecipeLabel } from "./workflowSummary";

const combinedGraph = require("../../../backend/seed_workflows/moss_stardust_thick_body_megaracks_nsfw_experimental.json");

test("summarizes the combined Stardust workload in graph order", () => {
  const summary = summarizeWorkflow({ json_str: JSON.stringify(combinedGraph) });
  expect(summary.graphParseable).toBe(true);
  expect(summary.baseModel).toBe("loxsStardustMixMoss_v10_bf16.safetensors");
  expect(summary.loras.map((lora) => [lora.name, lora.strengthModel])).toEqual([
    ["MOSS\\MOSS-Image-NSFW-Uncensored-LoRA-ComfyUI.safetensors", 0.8],
    ["MOSS\\thick-body-moss-image-base-epoch-08.safetensors", 0.7],
    ["MOSS\\megaracks-moss-image-base-epoch-10.safetensors", 0.7],
  ]);
  expect(summary.sampling).toMatchObject({ steps: 25, cfg: 3, sampler: "er_sde", scheduler: "simple" });
  expect(summary.canvas).toEqual({ width: 1024, height: 1024 });
});

test("handles missing or invalid graph metadata without breaking the picker", () => {
  const summary = summarizeWorkflow({ json_str: "not json" });
  expect(summary.graphParseable).toBe(false);
  expect(summary.baseModel).toBeUndefined();
  expect(summary.loras).toEqual([]);
  expect(workflowRecipeLabel({ name: "Older workflow" })).toContain("Graph details unavailable");
  expect(formatStrength(0.7)).toBe("0.7");
  expect(formatStrength(null)).toBe("—");
});
