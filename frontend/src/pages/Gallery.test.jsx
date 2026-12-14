import { act } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { endpoints } from "@/lib/api";
import Gallery from "./Gallery";

jest.mock("@/lib/api", () => ({ API_BASE: "/api", endpoints: {
  saveSceneFeedback: jest.fn(), deleteRender: jest.fn(), deleteRenders: jest.fn(), deleteQcFlaggedRenders: jest.fn(), downloadRenderBatch: jest.fn(), aiEditPrompt: jest.fn(), prepareRenderReference: jest.fn(), recoverRenderImage: jest.fn(), listRenders: jest.fn(), getRender: jest.fn(), getRenderVersions: jest.fn(), getRenderRecipe: jest.fn(),
} }));
jest.mock("sonner", () => ({ toast: { error: jest.fn(), success: jest.fn() } }));

let mockUrl = "/gallery";
const mockNavigate = jest.fn();
jest.mock("react-router-dom", () => ({
  useNavigate: () => mockNavigate,
  useLocation: () => ({ state: null }),
  useSearchParams: () => [new URLSearchParams(mockUrl.split("?")[1] || "")],
  Link: ({ to, children, ...props }) => <a href={to} {...props}>{children}</a>,
}), { virtual: true });

let container, root, client;
const records = [
  { id: "a", workflow_name: "Chroma", status: "done", prompt_positive: "Blue dress", output_files: ["a.png"], created_at: "2026-10-04T12:00:00Z" },
  { id: "b", workflow_name: "Krea2", status: "done", prompt_positive: "Red coat", output_files: ["b.png"], created_at: "2026-10-03T12:00:00Z" },
];
beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  jest.clearAllMocks();
  endpoints.listRenders.mockResolvedValue(records);
  endpoints.getRender.mockImplementation(async (id) => records.find((record) => record.id === id));
  endpoints.getRenderVersions.mockResolvedValue([]);
  endpoints.getRenderRecipe.mockResolvedValue({ recipe: {} });
  container = document.createElement("div"); document.body.appendChild(container);
  root = createRoot(container);
  client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
});
afterEach(() => { act(() => root.unmount()); client.clear(); container.remove(); });
async function render(url = "/gallery") {
  mockUrl = url;
  await act(async () => {
    root.render(<QueryClientProvider client={client}><Gallery /></QueryClientProvider>);
    await new Promise((resolve) => setTimeout(resolve, 20));
  });
  await act(async () => { await new Promise((resolve) => setTimeout(resolve, 20)); });
}
function inputSearch(value) {
  act(() => {
    const input = document.querySelector('[aria-label="Search Gallery"]');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}
test("search narrows cards and offers a useful no-match state", async () => {
  await render();
  expect(document.querySelectorAll('[data-testid^="gallery-thumb-"]').length).toBe(2);
  inputSearch("blue");
  expect(document.querySelectorAll('[data-testid^="gallery-thumb-"]').length).toBe(1);
  inputSearch("unmatched");
  expect(container.textContent).toContain("No images match these filters");
  act(() => Array.from(document.querySelectorAll("button")).find((node) => node.textContent === "Clear search & filters").click());
  expect(document.querySelectorAll('[data-testid^="gallery-thumb-"]').length).toBe(2);
});
test("model filtering combines with search and sorting", async () => {
  await render();
  act(() => {
    const select = document.querySelector('[aria-label="Filter Gallery model"]');
    select.value = "Krea2";
    select.dispatchEvent(new Event("change", { bubbles: true }));
  });
  expect(document.querySelector('[data-testid="gallery-use-recipe-a"]')).toBeNull();
  expect(document.querySelector('[data-testid="gallery-use-recipe-b"]')).not.toBeNull();
  inputSearch("blue");
  expect(document.querySelectorAll('[data-testid^="gallery-thumb-"]').length).toBe(0);
});
test("using a card recipe retrieves the saved recipe without dispatching a render", async () => {
  await render();
  await act(async () => { document.querySelector('[data-testid="gallery-use-recipe-a"]').click(); });
  expect(endpoints.getRenderRecipe).toHaveBeenCalledWith("a");
  expect(mockNavigate).toHaveBeenCalledWith("/character/new", { state: { renderRecipe: { recipe: {} }, renderRecipeMode: "exact" } });
});
test("direct Gallery links retrieve a render absent from the current list", async () => {
  endpoints.getRender.mockResolvedValue({ ...records[0], id: "older" });
  await render("/gallery?render=older");
  expect(endpoints.getRender).toHaveBeenCalledWith("older");
  expect(document.querySelector('[data-testid="gallery-lightbox"]')).not.toBeNull();
});
test("backend failure is shown as an error rather than an empty gallery", async () => {
  endpoints.listRenders.mockRejectedValue(new Error("offline"));
  await render();
  expect(container.textContent).toContain("Could not refresh Gallery");
  expect(container.textContent).not.toContain("No renders yet");
});
test("newly completed renders appear after a refresh without reopening Gallery", async () => {
  endpoints.listRenders.mockResolvedValueOnce([{ ...records[0], status: "running", output_files: [] }]);
  await render();
  expect(document.querySelector('[data-testid="gallery-inflight"]')).not.toBeNull();
  await act(async () => { await client.refetchQueries({ queryKey: ["renders"] }); });
  await act(async () => { await new Promise((resolve) => setTimeout(resolve, 20)); });
  expect(document.querySelectorAll('[data-testid^="gallery-thumb-"]').length).toBe(2);
  expect(document.querySelector('[data-testid="gallery-inflight"]')).toBeNull();
});
test("a failed refresh keeps previously loaded images available", async () => {
  await render();
  endpoints.listRenders.mockRejectedValue(new Error("offline"));
  await act(async () => { await client.refetchQueries({ queryKey: ["renders"] }); });
  await act(async () => { await new Promise((resolve) => setTimeout(resolve, 20)); });
  expect(container.textContent).toContain("Your last loaded images remain available");
  expect(document.querySelectorAll('[data-testid^="gallery-thumb-"]').length).toBe(2);
});

test("lightbox puts image changes first and collapses secondary tools", async () => {
  await render("/gallery?render=a");
  const tools = document.querySelector('[data-testid="gallery-other-tools"]');
  expect(tools.open).toBe(false);
  expect(tools.querySelector('[data-testid="gallery-improve-render"]')).not.toBeNull();
  expect(document.querySelector('[data-testid="image-recovery-panel"]').closest("details")).toBeNull();
  expect(document.querySelector('[data-testid="btn-lightbox-download"]').closest("details")).toBeNull();
  expect(document.querySelector('[data-testid="btn-lightbox-copy-prompt"]').closest("details")).toBeNull();
  act(() => tools.querySelector("summary").click());
  expect(tools.open).toBe(true);
});
test("Gallery clarifies the change and carries reviewed wording into Qwen Edit", async () => {
  endpoints.aiEditPrompt.mockResolvedValue({ prompt: "Change the dress to blue; preserve unmentioned details." });
  endpoints.prepareRenderReference.mockResolvedValue({ name: "a.png" });
  await render("/gallery?render=a");
  act(() => document.querySelector('[data-testid="recovery-small_variation"]').click());
  act(() => {
    const textarea = document.querySelector('[data-testid="recovery-instruction"]');
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set.call(textarea, "blue dress");
    textarea.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await act(async () => document.querySelector('[data-testid="recovery-improve-instruction"]').click());
  expect(endpoints.aiEditPrompt).toHaveBeenCalledWith("blue dress", true, "variation");
  expect(endpoints.recoverRenderImage).not.toHaveBeenCalled();
  await act(async () => document.querySelector('[data-testid="recovery-open-edit"]').click());
  expect(mockNavigate).toHaveBeenCalledWith("/character/new", { state: expect.objectContaining({
    targetKind: "edit", editInstruction: "Change the dress to blue; preserve unmentioned details.",
  }) });
});

test('recipe shortcuts have one label and the action guide distinguishes generation from image editing', async () => {
  await render('/gallery?render=a');
  expect(document.querySelector('[data-testid="gallery-use-recipe-a"]').textContent.trim()).toBe('Open exact recipe');
  const guide = document.querySelector('[data-testid="gallery-action-guide"]');
  expect(guide.textContent).toContain('The card shortcut does the same thing');
  expect(guide.textContent).toContain('This is a new generation, not an edit');
  expect(guide.textContent).toContain('Uses this image to guide facial identity');
});

test('Copy prompt copies the saved prompt and reports clipboard failures', async () => {
  const writeText = jest.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
  await render('/gallery?render=a');
  const button = document.querySelector('[data-testid="btn-lightbox-copy-prompt"]');
  await act(async () => button.click());
  expect(writeText).toHaveBeenCalledWith('Blue dress');
  writeText.mockRejectedValueOnce(new Error('denied'));
  await act(async () => button.click());
  expect(require('sonner').toast.error).toHaveBeenCalledWith(expect.stringContaining('Could not copy'));
});

test('mobile options start collapsed, can close, and retain filter values', async () => {
  await render();
  const toggle = document.querySelector('[data-testid="btn-gallery-options"]');
  const panel = document.querySelector('[data-testid="gallery-options"]');
  expect(toggle.getAttribute('aria-expanded')).toBe('false');
  expect(panel.classList.contains('hidden')).toBe(true);
  expect(panel.classList.contains('sm:block')).toBe(true);
  expect(panel.contains(document.querySelector('[aria-label="Search Gallery"]'))).toBe(true);
  expect(panel.contains(document.querySelector('[data-testid="gallery-album-filter"]'))).toBe(true);
  expect(panel.contains(document.querySelector('[data-testid="gallery-thumbnail-size"]'))).toBe(true);
  act(() => toggle.click());
  expect(toggle.getAttribute('aria-expanded')).toBe('true');
  expect(panel.classList.contains('hidden')).toBe(false);
  inputSearch('blue');
  act(() => Array.from(panel.querySelectorAll('button')).find(node => node.textContent === 'Done').click());
  expect(panel.classList.contains('hidden')).toBe(true);
  expect(document.querySelectorAll('[data-testid^="gallery-thumb-"]').length).toBe(1);
  act(() => toggle.click());
  expect(document.querySelector('[aria-label="Search Gallery"]').value).toBe('blue');
});

test('defaults to 24 images per page and paginates without skipping images', async () => {
  endpoints.listRenders.mockResolvedValue(Array.from({ length: 30 }, (_, i) => ({ ...records[0], id: `image-${i}`, output_files: [`image-${i}.png`] })));
  await render();
  expect(document.querySelector('[data-testid="gallery-page-size-24"]').getAttribute('aria-pressed')).toBe('true');
  expect(document.querySelectorAll('[data-testid^="gallery-thumb-"]').length).toBe(24);
  const pages = document.querySelector('[aria-label="Gallery pages"]');
  act(() => Array.from(pages.querySelectorAll('button')).find(node => node.textContent === 'Next').click());
  expect(document.querySelectorAll('[data-testid^="gallery-thumb-"]').length).toBe(6);
  expect(document.querySelector('[data-testid="gallery-thumb-24"]')).not.toBeNull();
  act(() => document.querySelector('[data-testid="gallery-page-size-12"]').click());
  expect(document.querySelectorAll('[data-testid^="gallery-thumb-"]').length).toBe(12);
  expect(document.querySelector('[data-testid="gallery-thumb-0"]')).not.toBeNull();
});

test('photo sets filter completed images and select the whole set', async () => {
  endpoints.listRenders.mockResolvedValue([
    { ...records[0], id: "set-a-1", output_files: ["set-a-1.png"], render_recipe: { batch_id: "set-a", batch_label: "2-image photo set", batch_total: 2 } },
    { ...records[1], id: "set-a-2", output_files: ["set-a-2.png"], render_recipe: { batch_id: "set-a", batch_label: "2-image photo set", batch_total: 2 } },
    { ...records[0], id: "solo", output_files: ["solo.png"] },
  ]);
  await render();
  expect(document.querySelector('[data-testid="gallery-photo-set-set-a"]')).not.toBeNull();
  act(() => document.querySelector('[data-testid="gallery-photo-set-set-a"]').click());
  expect(document.querySelectorAll('[data-testid^="gallery-thumb-"]').length).toBe(2);
  act(() => document.querySelector('[data-testid="btn-gallery-options"]').click());
  act(() => document.querySelector('[data-testid="btn-gallery-select"]').click());
  expect(document.querySelector('[data-testid="btn-gallery-select-photo-set"]')).not.toBeNull();
  act(() => document.querySelector('[data-testid="btn-gallery-select-photo-set"]').click());
  expect(container.textContent).toContain("2 selected");
});

test('selection returns to the images and its tools remain reachable', async () => {
  await render();
  const toggle = document.querySelector('[data-testid="btn-gallery-options"]');
  act(() => toggle.click());
  act(() => document.querySelector('[data-testid="btn-gallery-select"]').click());
  expect(toggle.getAttribute('aria-expanded')).toBe('false');
  const card = document.querySelector('[data-testid="gallery-thumb-0"]');
  act(() => card.querySelector('[aria-label="Select render"]').click());
  expect(container.textContent).toContain('1 selected');
  act(() => toggle.click());
  expect(document.querySelector('[data-testid="btn-gallery-delete-selected"]')).not.toBeNull();
});

test('fullscreen Delete permanently deletes without a disk checkbox', async () => {
  const confirm = jest.spyOn(window, 'confirm').mockReturnValue(true);
  endpoints.deleteRender.mockResolvedValue({ deleted: 1, files_deleted: 1 });
  try {
    await render('/gallery?render=a');
    expect(document.querySelector('[data-testid="toggle-delete-gallery-files"]')).toBeNull();
    expect(document.querySelector('[data-testid="toggle-delete-gallery-files-lightbox"]')).toBeNull();
    const button = document.querySelector('[data-testid="btn-lightbox-delete-fullscreen"]');
    expect(button).not.toBeNull();
    await act(async () => { button.click(); await new Promise(resolve => setTimeout(resolve, 20)); });
    expect(confirm).toHaveBeenCalledWith(expect.stringContaining('Permanently delete'));
    expect(endpoints.deleteRender).toHaveBeenCalledWith('a');
  } finally { confirm.mockRestore(); }
});

 test("character gallery requests only that character and offers return links", async () => {
  endpoints.listRenders.mockResolvedValue([{ ...records[0], character_id: "char a" }]);
  await render("/gallery?character=char%20a&name=Alice");
  expect(endpoints.listRenders).toHaveBeenCalledWith({ character_id: "char a" });
  expect(container.textContent).toContain("Alice · Gallery");
  expect(document.querySelector('a[href="/gallery"]')).not.toBeNull();
  expect(document.querySelector('a[href="/character/char%20a"]')).not.toBeNull();
});
 test("a foreign render deep link cannot open inside a character gallery", async () => {
  endpoints.listRenders.mockResolvedValue([]);
  endpoints.getRender.mockResolvedValue({ ...records[0], character_id: "other" });
  await render("/gallery?character=alice&render=a");
  expect(document.querySelector('[data-testid="btn-lightbox-open-character"]')).toBeNull();
});

test("Gallery saves feedback against the opened render and retains it when reopened", async () => {
  const feedback={ratings:{pose:'matched'},notes:'',updated_at:'2026-10-16T12:00:00Z'};
  endpoints.saveSceneFeedback.mockResolvedValue(feedback);
  // Keep background refetches representative of the server after saving.
  endpoints.saveSceneFeedback.mockImplementation(async id => {
    endpoints.listRenders.mockResolvedValue(records.map(record=>record.id===id?{...record,scene_feedback:feedback}:record));
    return feedback;
  });
  await render('/gallery?render=a');
  act(()=>document.querySelector('[aria-label="Scene result feedback"] summary').click());
  act(()=>{const select=document.querySelector('[aria-label="Pose result"]');Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(select,'matched');select.dispatchEvent(new Event('change',{bubbles:true}));});
  await act(async()=>[...document.querySelectorAll('button')].find(button=>button.textContent==='Save feedback').click());
  expect(endpoints.saveSceneFeedback).toHaveBeenCalledWith('a',{ratings:{pose:'matched'},notes:''});
  expect(document.querySelector('[aria-label="Scene result feedback"] [role="status"]')?.textContent).toContain('Feedback saved.');
  act(()=>document.querySelector('[data-testid="btn-lightbox-close"]').click());
  act(()=>document.querySelector('[data-testid="gallery-thumb-0"] .gallery-poster-open').click());
  expect(document.querySelector('[aria-label="Pose result"]').value).toBe('matched');
});

test("mobile Gallery exposes Animate without opening Details and transfers the image", async () => {
  endpoints.prepareRenderReference.mockResolvedValue({name:"a.png"});
  await render("/gallery?render=a");
  const animate = document.querySelector('[data-testid="btn-lightbox-animate-mobile"]');
  expect(animate).not.toBeNull();
  expect(document.querySelector('[data-testid="btn-lightbox-animate"]')).not.toBeNull();
  await act(async () => animate.click());
  expect(endpoints.prepareRenderReference).toHaveBeenCalledWith("a", "a.png");
  expect(mockNavigate).toHaveBeenCalledWith("/create/video", {
    state: expect.objectContaining({sourceRenderId:"a", galleryReference:{name:"a.png"}}),
  });
});

test('selected image stays centered in a fixed viewer without scrolling the gallery behind it',async()=>{
  await render('/gallery?render=a');
  const dialog=document.querySelector('[data-testid="gallery-lightbox"]');
  const content=document.querySelector('[data-testid="gallery-lightbox-content"]');
  expect(dialog.getAttribute('role')).toBe('dialog');
  expect(dialog.getAttribute('aria-modal')).toBe('true');
  expect(dialog.parentElement).toBe(document.documentElement);
  expect(dialog.style.position).toBe("fixed");
  expect(dialog.style.width).toBe("100vw");
  expect(content.className).toContain('h-full');
  expect(content.className).toContain('min-h-0');
  expect(document.body.style.overflow).toBe('hidden');
  act(()=>document.querySelector('[data-testid="btn-lightbox-close"]').click());
  expect(document.body.style.overflow).toBe('');
});
