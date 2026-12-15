import { act } from "react";
import { createRoot } from "react-dom/client";
import GenerationWorkflowPicker from "./GenerationWorkflowPicker";
let container, root;
beforeEach(() => { global.IS_REACT_ACT_ENVIRONMENT = true; window.localStorage.clear(); container = document.createElement("div"); document.body.appendChild(container); root = createRoot(container); });
afterEach(() => { act(() => root.unmount()); container.remove(); window.localStorage.clear(); });
const workflows = [{ id: "a", name: "Model A", kind: "image", notes: "Quick preview" }, { id: "b", name: "Model B", kind: "video", notes: "Animate a photograph" }];
const render = (props) => act(() => root.render(<GenerationWorkflowPicker workflows={workflows} value="a" {...props} />));
const open = () => act(() => container.querySelector('[aria-label="Choose generation model"]').click());
const search = (value) => act(() => {
  const input = container.querySelector("input");
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
});

test("search finds workflows by notes and selection returns the workflow ID", () => {
  const onChange = jest.fn();
  render({ onChange });
  expect(container.textContent).toContain("Quick preview");
  open();
  search("animate photograph");
  const options = container.querySelectorAll('[aria-label="Available generation models"] button');
  expect(options.length).toBe(1);
  expect(options[0].textContent).toContain("Model B");
  act(() => options[0].click());
  expect(onChange).toHaveBeenCalledWith("b");
  expect(container.querySelector("input")).toBeNull();
  expect(document.activeElement).toBe(container.querySelector('[aria-label="Choose generation model"]'));
});

test("empty lists and searches explain what to do without changing the selection", () => {
  const onChange = jest.fn();
  render({ onChange, workflows: [] });
  open();
  expect(container.querySelector('[role="status"]').textContent).toContain("Settings");
  render({ onChange });
  search("missing model");
  expect(container.querySelector('[role="status"]').textContent).toContain("No workflows match");
  expect(onChange).not.toHaveBeenCalled();
  act(() => container.querySelector("input").dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })));
  expect(container.querySelector("input")).toBeNull();
});

test("selected state follows external model changes and busy blocks options", () => {
  render({});
  open();
  expect(container.querySelector('[aria-pressed="true"]').textContent).toContain("Model A");
  render({ value: "b", busy: true });
  expect(container.querySelector('[aria-pressed="true"]').textContent).toContain("Model B");
  expect([...container.querySelectorAll("button")].every((button) => button.disabled)).toBe(true);
  expect(container.querySelector("input").disabled).toBe(true);
});

test("favorites persist and filter the workflow list", () => {
  render({});
  act(() => container.querySelector('[aria-label="Save selected workflow as favorite"]').click());
  expect(container.textContent).toContain("★ Saved");
  open();
  act(() => container.querySelector('[aria-label="Filter workflows by saved"]').click());
  expect(container.querySelector('[role="status"]').textContent).toContain("1 available workflow");
  expect(container.querySelectorAll('[aria-label="Available generation models"] button')).toHaveLength(1);
  expect(JSON.parse(window.localStorage.getItem("ultra-studio-workflow-favorites-v1"))).toEqual(["a"]);
});

test("search includes saved graph recipe filenames", () => {
  const recipe = { id: "moss", name: "Stardust workload", kind: "image", json_str: JSON.stringify({
    "1": { class_type: "UNETLoader", inputs: { unet_name: "stardust.safetensors" } },
    "10": { class_type: "LoraLoader", inputs: { lora_name: "MOSS\\megaracks.safetensors", strength_model: 0.7 } },
  }) };
  act(() => root.render(<GenerationWorkflowPicker workflows={[...workflows, recipe]} value="a" />));
  open();
  search("megaracks");
  const options = container.querySelectorAll('[aria-label="Available generation models"] button');
  expect(options).toHaveLength(1);
  expect(options[0].textContent).toContain("Stardust workload");
});
