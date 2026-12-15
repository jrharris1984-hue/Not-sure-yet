import { useId, useMemo, useRef, useState } from "react";
import WorkflowRecipeSummary from "@/components/WorkflowRecipeSummary";
import { summarizeWorkflow, workflowRecipeLabel } from "@/lib/workflowSummary";

const KIND_LABELS = { image: "Create an image", edit: "Edit an image", variation: "Image variations", video: "Image to video", text_video: "Text to video", enhance: "Enhance an image" };
const normalize = (value) => String(value || "").toLowerCase().replace(/[_-]+/g, " ").trim();
const FAVORITES_KEY = "ultra-studio-workflow-favorites-v1";
const RECENT_KEY = "ultra-studio-workflow-recent-v1";
const VIDEO_KINDS = new Set(["video", "text_video"]);
const readIds = (key) => {
  try {
    const value = JSON.parse(window.localStorage.getItem(key) || "[]");
    return Array.isArray(value) ? value.filter((item) => typeof item === "string") : [];
  } catch {
    return [];
  }
};
const writeIds = (key, value) => {
  try { window.localStorage.setItem(key, JSON.stringify(value)); } catch { /* private browsing can deny storage */ }
};

export default function GenerationWorkflowPicker({ workflows = [], value, onChange, busy = false }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [favorites, setFavorites] = useState(() => readIds(FAVORITES_KEY));
  const [recent, setRecent] = useState(() => readIds(RECENT_KEY));
  const panelId = useId();
  const trigger = useRef(null);
  const selected = workflows.find((workflow) => workflow.id === value);
  const terms = normalize(query).split(/\s+/).filter(Boolean);
  const searchRows = useMemo(() => workflows.map((workflow) => {
    const summary = summarizeWorkflow(workflow);
    return {
      workflow,
      text: normalize([workflow.name, KIND_LABELS[workflow.kind], workflow.description, workflow.notes, summary.baseModel, ...summary.loras.map((lora) => lora.name)].filter(Boolean).join(" ")),
    };
  }), [workflows]);
  const stillCount = workflows.filter((workflow) => !VIDEO_KINDS.has(workflow.kind)).length;
  const videoCount = workflows.length - stillCount;
  const filterOptions = [
    { id: "all", label: "All", count: workflows.length },
    { id: "favorites", label: "Saved", count: workflows.filter((workflow) => favorites.includes(workflow.id)).length },
    { id: "recent", label: "Recent", count: workflows.filter((workflow) => recent.includes(workflow.id)).length },
    { id: "still", label: "Still", count: stillCount },
    { id: "video", label: "Video", count: videoCount },
  ];
  const activeFilter = filterOptions.find((option) => option.id === filter) || filterOptions[0];
  const matches = searchRows.filter(({ workflow, text }) => {
    const inFilter = filter === "favorites" ? favorites.includes(workflow.id)
      : filter === "recent" ? recent.includes(workflow.id)
        : filter === "video" ? VIDEO_KINDS.has(workflow.kind)
          : filter === "still" ? !VIDEO_KINDS.has(workflow.kind) : true;
    return inFilter && terms.every((term) => text.includes(term));
  }).map(({ workflow }) => workflow);
  const close = () => { setOpen(false); trigger.current?.focus(); };
  const selectWorkflow = (workflowId) => {
    onChange?.(workflowId);
    setRecent((current) => {
      const next = [workflowId, ...current.filter((id) => id !== workflowId)].slice(0, 8);
      writeIds(RECENT_KEY, next);
      return next;
    });
    close();
  };
  const toggleFavorite = () => {
    if (!selected) return;
    setFavorites((current) => {
      const next = current.includes(selected.id) ? current.filter((id) => id !== selected.id) : [selected.id, ...current];
      writeIds(FAVORITES_KEY, next);
      return next;
    });
  };
  return <div className="min-w-0" data-testid="generation-workflow-picker">
    <div className="text-xs text-zinc-400">Model</div>
    <button type="button" ref={trigger} aria-label="Choose generation model" aria-expanded={open} aria-controls={panelId}
      disabled={busy} onClick={() => setOpen((current) => !current)}
      className="mt-1 flex min-h-11 w-full items-center justify-between gap-3 rounded-lg border hairline bg-elevated px-3 py-2 text-left text-sm text-white disabled:opacity-40">
      <span className="min-w-0 break-words">{selected?.name || (value ? "Current workflow is outside this list" : "Choose a model")}</span>
      <span className="shrink-0 text-xs text-cyan-300">{open ? "Close" : "Browse"}</span>
    </button>
    {selected && <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
      <p className="text-[11px] text-zinc-500">{KIND_LABELS[selected.kind] || "Custom workflow"}</p>
      <button type="button" disabled={busy} onClick={toggleFavorite} aria-label={favorites.includes(selected.id) ? "Remove selected workflow from favorites" : "Save selected workflow as favorite"}
        className="min-h-8 rounded-md border border-amber-300/20 px-2 text-[11px] text-amber-200 transition hover:border-amber-300/60 disabled:opacity-40">
        {favorites.includes(selected.id) ? "★ Saved" : "☆ Save"}
      </button>
    </div>}
    {open && <div id={panelId} className="mt-2 space-y-2 rounded-xl border hairline bg-black/20 p-3"
      onKeyDown={(event) => { if (event.key === "Escape") { event.preventDefault(); close(); } }}>
      <input type="search" aria-label="Search generation models" placeholder="Search models or workflow notes…"
        value={query} disabled={busy} onChange={(event) => setQuery(event.target.value)}
        className="min-h-11 w-full rounded-lg border hairline bg-elevated px-3 text-sm text-white focus:border-cyan-400 focus:outline-none disabled:opacity-40" />
      <div className="flex gap-1 overflow-x-auto pb-1" role="group" aria-label="Workflow filters">
        {filterOptions.map((option) => <button key={option.id} type="button" disabled={busy} aria-label={`Filter workflows by ${option.label.toLowerCase()}`} data-active={filter === option.id}
          onClick={() => setFilter(option.id)} className={`min-h-8 shrink-0 rounded-full border px-2.5 text-[11px] transition disabled:opacity-40 ${filter === option.id ? "border-cyan-300/70 bg-cyan-400/15 text-cyan-100" : "hairline text-zinc-400 hover:border-cyan-400/40"}`}>
          {option.label} <span className="text-[10px] opacity-70">{option.count}</span>
        </button>)}
      </div>
      <p role="status" className="text-xs text-zinc-400">{!workflows.length ? "No visible workflows. Choose which workflows to show in Settings." : !matches.length ? (activeFilter.id === "favorites" ? "No saved workflows yet. Choose a workflow and select Save." : activeFilter.id === "recent" ? "No recent workflow selections yet." : "No workflows match. Try another name or clear your search.") : `${matches.length} available workflow${matches.length === 1 ? "" : "s"}`}</p>
      <div className="grid max-h-72 gap-2 overflow-y-auto sm:grid-cols-2" aria-label="Available generation models">
        {matches.map((workflow) => <button key={workflow.id} type="button" disabled={busy}
          aria-pressed={workflow.id === value} onClick={() => selectWorkflow(workflow.id)}
          className={`min-h-16 rounded-xl border px-3 py-2 text-left disabled:opacity-40 ${workflow.id === value ? "border-cyan-400/60 bg-cyan-400/10 text-cyan-100" : "hairline text-zinc-200 hover:border-cyan-400/40"}`}>
          <span className="block break-words text-xs font-semibold">{workflow.name}</span>
          <span className="mt-1 block text-[11px] text-zinc-400">{KIND_LABELS[workflow.kind] || "Custom workflow"}{workflow.id === value ? " · Selected" : ""}{favorites.includes(workflow.id) ? " · ★ Saved" : ""}</span>
          {workflow.description && <span className="mt-1 block line-clamp-2 text-[11px] text-zinc-500">{workflow.description}</span>}
          <span className="mt-1 block line-clamp-2 text-[11px] text-cyan-200/70">{workflowRecipeLabel(workflow)}</span>
        </button>)}
      </div>
    </div>}
    {(selected?.description || selected?.notes) && <details className="mt-2 text-xs text-zinc-400">
      <summary className="min-h-8 cursor-pointer py-1 text-cyan-300">About this workflow</summary>
      <p className="mt-1 break-words leading-relaxed">{selected.description || selected.notes}</p>
    </details>}
    <WorkflowRecipeSummary workflow={selected} busy={busy} />
  </div>;
}
