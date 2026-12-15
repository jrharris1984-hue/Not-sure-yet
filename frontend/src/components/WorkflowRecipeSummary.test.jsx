import { act } from "react";
import { createRoot } from "react-dom/client";
import WorkflowRecipeSummary from "./WorkflowRecipeSummary";
import { endpoints } from "@/lib/api";

jest.mock("@/lib/api", () => ({ endpoints: { validateWorkflow: jest.fn() } }));

const workflow = { id: "recipe-1", name: "Recipe", json_str: JSON.stringify({
  "1": { class_type: "UNETLoader", inputs: { unet_name: "base.safetensors" } },
  "2": { class_type: "LoraLoader", inputs: { lora_name: "MOSS\\detail.safetensors", strength_model: 0.7 } },
}) };
let root, container;
beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  window.localStorage.clear();
  endpoints.validateWorkflow.mockReset();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); container.remove(); window.localStorage.clear(); });
const render = () => act(() => root.render(<WorkflowRecipeSummary workflow={workflow} />));

test("shows an explicit unchecked state and remembers a passed preflight", async () => {
  render();
  expect(container.querySelector('[data-testid="workflow-preflight-status"]').textContent).toContain("Not checked");
  endpoints.validateWorkflow.mockResolvedValueOnce({ compatible: true, checked_nodes: 2, issues: [] });
  await act(async () => { container.querySelector('[aria-label="Run workflow preflight"]').click(); });
  expect(container.querySelector('[data-testid="workflow-preflight-status"]').textContent).toContain("Passed");
  expect(container.textContent).toContain("ComfyUI schema passed");
  const records = JSON.parse(window.localStorage.getItem("ultra-studio-workflow-preflight-v1"));
  expect(Object.values(records)[0].ok).toBe(true);
  render();
  expect(container.querySelector('[data-testid="workflow-preflight-status"]').textContent).toContain("Passed");
});

test("reports schema issues without calling them a guaranteed render failure", async () => {
  render();
  endpoints.validateWorkflow.mockResolvedValueOnce({ compatible: false, checked_nodes: 2, issues: [{ code: "missing_node_type", message: "Missing node type." }] });
  await act(async () => { container.querySelector('[aria-label="Run workflow preflight"]').click(); });
  expect(container.querySelector('[data-testid="workflow-preflight-status"]').textContent).toContain("Issues found");
  expect(container.textContent).toContain("Preflight found 1 issue");
  expect(container.textContent).toContain("does not guarantee render quality");
});
