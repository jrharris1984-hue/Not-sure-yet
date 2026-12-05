import AppearanceSettings from "@/components/AppearanceSettings";
import { Link } from "react-router-dom";
import { useEffect, useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Save, KeyRound, Server, CheckCircle2, XCircle, Plus, Trash2, Download, ChevronDown, ChevronRight, Wand2, ArrowUp, ArrowDown } from "lucide-react";
import { toast } from "sonner";
import { endpoints } from "@/lib/api";
import WebResearchSettings from '@/components/WebResearchSettings';
import { promptAssistantChoices } from "@/lib/promptAssistantModels";
import { workflowCatalog } from "@/lib/workflowCatalog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

const KIND_OPTIONS = [
  { value: "image", label: "Image (T2I)" },
  { value: "video", label: "Video / I2V" },
  { value: "edit", label: "Edit (needs image)" },
  { value: "face", label: "Face-preserved" },
];

const SETTINGS_AREAS = [
  { id: "appearance", label: "Appearance", description: "Theme and visual options." },
  { id: "prompts", label: "Prompt library", description: "Prompt categories, labels, and keywords." },
  { id: "comfyui", label: "ComfyUI", description: "Server connection, GPU memory, and queue behavior." },
  { id: "media-library", label: "Media Library", description: "Media server connection." },
  { id: "workflows", label: "Workflows", description: "Workflow list, defaults, and builder visibility." },
  { id: "ai-assist", label: "AI Assist", description: "AI provider, Ollama models, and research." },
];

const SETTINGS_SHORTCUTS = [
  { label: "Studio theme", terms: "theme appearance colors accent", area: "appearance" },
  { label: "Edit prompt library", terms: "prompt library categories keywords wording", area: "prompts" },
  { label: "ComfyUI server URL", terms: "comfyui server url connection address", area: "comfyui", target: "input-comfyui-url" },
  { label: "GPU queue policy", terms: "gpu vram memory queue pause dispatch", area: "comfyui", target: "input-pause-high-vram" },
  { label: "Media server URL", terms: "media library server url connection", area: "media-library", target: "input-media-library-url" },
  { label: "Workflow visibility and defaults", terms: "workflow builder visible hidden default", area: "workflows" },
  { label: "Find or edit a workflow", terms: "workflow model sampler nodes json", area: "workflows", target: "settings-workflow-search" },
  { label: "AI provider", terms: "ai assist provider venice ollama", area: "ai-assist" },
  { label: "Ollama server and models", terms: "ollama local server model prompt vision", area: "ai-assist" },
  { label: "Venice API key", terms: "venice api key credentials", area: "ai-assist", target: "input-openrouter-key" },
  { label: "Prompt research", terms: "web research prompt sources assistant", area: "ai-assist" },
];

function WorkflowRow({ w, isDefault, isFallback, isFirst, isLast, onSetDefault, onDelete, onSave, onMoveUp, onMoveDown, onValidate, builderVisible, onBuilderVisibility }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(w);
  const [validation, setValidation] = useState(null);
  const [validating, setValidating] = useState(false);
  useEffect(() => setForm(w), [w]);
  const dirty = JSON.stringify(form) !== JSON.stringify(w);
  const validate = async () => {
    setValidating(true);
    try { setValidation(await onValidate(w.id)); }
    catch (error) { setValidation({ error: error?.response?.data?.detail || "Could not reach ComfyUI for validation." }); }
    finally { setValidating(false); }
  };

  return (
    <div className="border hairline rounded-lg overflow-hidden bg-elevated/60" data-testid={`workflow-row-${w.id}`}>
      <div className="flex items-center gap-1 px-2 py-2">
        <div className="flex flex-col -space-y-0.5">
          <button
            onClick={(e) => { e.stopPropagation(); onMoveUp(w.id); }}
            disabled={isFirst}
            data-testid={`btn-workflow-up-${w.id}`}
            className="h-4 w-6 grid place-items-center rounded text-zinc-400 hover:bg-white/5 disabled:opacity-25"
            title="Move up"
          >
            <ArrowUp className="h-3 w-3" />
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); onMoveDown(w.id); }}
            disabled={isLast}
            data-testid={`btn-workflow-down-${w.id}`}
            className="h-4 w-6 grid place-items-center rounded text-zinc-400 hover:bg-white/5 disabled:opacity-25"
            title="Move down"
          >
            <ArrowDown className="h-3 w-3" />
          </button>
        </div>
        <button
          onClick={() => setOpen((v) => !v)}
          className="flex-1 flex items-center gap-3 px-2 py-1.5 text-left hover:bg-white/5 rounded"
        >
          {open ? <ChevronDown className="h-4 w-4 text-zinc-400" /> : <ChevronRight className="h-4 w-4 text-zinc-400" />}
          <span className="text-[10px] uppercase tracking-widest font-mono text-amber-300 min-w-[52px]">{w.kind}</span>
          <span className="font-display font-semibold text-sm truncate flex-1">{w.name}</span>
          <span className="text-[10px] font-mono text-zinc-500 hidden sm:inline">pos:{w.positive_node_id || "—"} · neg:{w.negative_node_id || "—"}</span>
          {isDefault && <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-500/10 text-amber-300 border border-amber-500/40">default</span>}
          {!isDefault && isFallback && <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-300 border border-emerald-500/40">fallback</span>}
        </button>
      </div>
      {onBuilderVisibility && <label className="flex items-center gap-2 px-4 pb-3 text-xs text-zinc-300">
        <input type="checkbox" aria-label={`Show ${w.name} in character builder`} checked={builderVisible} onChange={event => onBuilderVisibility(w.id, event.target.checked)} />Show in character builder
      </label>}
      {open && (
        <div className="p-3 space-y-3 border-t hairline">
          <div className="grid sm:grid-cols-2 gap-2">
            <label className="text-xs space-y-1">
              <span className="uppercase tracking-widest text-zinc-500 font-mono">Name</span>
              <Input data-testid={`input-workflow-name-${w.id}`} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="bg-obsidian border-hairline" />
            </label>
            <label className="text-xs space-y-1">
              <span className="uppercase tracking-widest text-zinc-500 font-mono">Kind</span>
              <select
                data-testid={`select-workflow-kind-${w.id}`}
                value={form.kind}
                onChange={(e) => setForm({ ...form, kind: e.target.value })}
                className="w-full bg-obsidian border border-hairline rounded-md px-3 py-2 text-sm text-zinc-100"
              >
                {KIND_OPTIONS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
              </select>
            </label>
            <label className="text-xs space-y-1">
              <span className="uppercase tracking-widest text-zinc-500 font-mono">Positive node id</span>
              <Input data-testid={`input-workflow-pos-${w.id}`} value={form.positive_node_id || ""} onChange={(e) => setForm({ ...form, positive_node_id: e.target.value })} className="bg-obsidian border-hairline font-mono" />
            </label>
            <label className="text-xs space-y-1">
              <span className="uppercase tracking-widest text-zinc-500 font-mono">Negative node id (optional)</span>
              <Input data-testid={`input-workflow-neg-${w.id}`} value={form.negative_node_id || ""} onChange={(e) => setForm({ ...form, negative_node_id: e.target.value })} className="bg-obsidian border-hairline font-mono" />
            </label>
          </div>
          <label className="text-xs space-y-1 block">
            <span className="uppercase tracking-widest text-zinc-500 font-mono">Workflow JSON (API/prompt format)</span>
            <Textarea
              data-testid={`textarea-workflow-json-${w.id}`}
              rows={7}
              value={form.json_str || ""}
              onChange={(e) => setForm({ ...form, json_str: e.target.value })}
              className="bg-obsidian border-hairline font-mono text-[11px]"
            />
          </label>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={validate}
              disabled={validating || dirty || !w.json_str?.trim()}
              data-testid={`btn-workflow-validate-${w.id}`}
              className="inline-flex items-center gap-1.5 rounded-md border border-cyan-500/40 text-cyan-200 hover:bg-cyan-500/10 disabled:opacity-40 text-xs font-semibold px-3 py-1.5"
              title={dirty ? "Save the workflow before validating its saved graph." : "Check this graph against the connected ComfyUI node schema."}
            >
              {validating ? "Checking ComfyUI…" : "Check compatibility"}
            </button>
            <button
              onClick={() => onSave({ ...form, auto_detect: true })}
              disabled={!dirty}
              data-testid={`btn-workflow-save-${w.id}`}
              className="inline-flex items-center gap-1.5 rounded-md bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-black text-xs font-semibold px-3 py-1.5"
            >
              <Save className="h-3.5 w-3.5" /> Save
            </button>
            <button
              onClick={() => onSave({ ...form, auto_detect: true, positive_node_id: "", negative_node_id: "" })}
              data-testid={`btn-workflow-redetect-${w.id}`}
              className="inline-flex items-center gap-1.5 rounded-md border border-amber-500/40 text-amber-200 hover:bg-amber-500/10 text-xs font-semibold px-3 py-1.5"
            >
              <Wand2 className="h-3.5 w-3.5" /> Re-detect nodes
            </button>
            {!isDefault && (
              <button
                onClick={() => onSetDefault(w.id)}
                data-testid={`btn-workflow-default-${w.id}`}
                className="inline-flex items-center gap-1.5 rounded-md border hairline text-zinc-200 hover:bg-white/5 text-xs font-semibold px-3 py-1.5"
              >
                Set as default
              </button>
            )}
            {isDefault && (
              <button
                onClick={() => onSetDefault("")}
                data-testid={`btn-workflow-clear-default-${w.id}`}
                className="inline-flex items-center gap-1.5 rounded-md border border-amber-500/40 text-amber-200 hover:bg-amber-500/10 text-xs font-semibold px-3 py-1.5"
              >
                Clear default
              </button>
            )}
            <div className="flex-1" />
            <button
              onClick={() => window.confirm(`Delete workflow "${w.name}"?`) && onDelete(w.id)}
              data-testid={`btn-workflow-delete-${w.id}`}
              className="inline-flex items-center gap-1.5 rounded-md border hairline text-zinc-300 hover:bg-red-500/10 hover:text-red-300 hover:border-red-500/40 text-xs font-semibold px-3 py-1.5"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
          {validation && <div className={`rounded-md border p-3 text-xs space-y-1 ${validation.error || !validation.compatible ? "border-amber-500/40 bg-amber-500/5 text-amber-100" : "border-emerald-500/40 bg-emerald-500/5 text-emerald-100"}`} role="status" data-testid={`workflow-validation-${w.id}`}>
            {validation.error ? <p>{validation.error}</p> : <>
              <p className="font-semibold">{validation.compatible ? `Graph compatible · ${validation.checked_nodes} nodes checked` : `Graph needs attention · ${validation.checked_nodes} nodes checked`}</p>
              {validation.schema_source && <p className="text-[10px] opacity-70">Checked against {validation.schema_source}. Exposed choices can be checked, but a match does not guarantee the model will load or render successfully.</p>}
              {validation.issues?.slice(0, 8).map((issue, index) => <p key={`${issue.code}-${issue.node_id || "graph"}-${index}`}>Node {issue.node_id ? `${issue.node_id}: ` : ""}{issue.message}</p>)}
              {(validation.issues?.length || 0) > 8 && <p>And {validation.issues.length - 8} more issue(s).</p>}
            </>}</div>}
        </div>
      )}
    </div>
  );
}

export default function Settings() {
  const qc = useQueryClient();
  const { data: settings } = useQuery({ queryKey: ["settings"], queryFn: endpoints.settings });
  const { data: workflows = [] } = useQuery({ queryKey: ["workflows"], queryFn: endpoints.listWorkflows });
  const catalog = useMemo(() => workflowCatalog(workflows, settings?.default_workflow_id), [workflows, settings?.default_workflow_id]);
  const [showSupportingWorkflows, setShowSupportingWorkflows] = useState(false);
  const [mobileArea, setMobileArea] = useState(() => {
    const requested = window.location.hash.slice(1);
    return SETTINGS_AREAS.some((area) => area.id === requested) ? requested : "appearance";
  });
  const [settingsSearch, setSettingsSearch] = useState("");
  const [workflowSearch, setWorkflowSearch] = useState("");
  const visibleWorkflows = showSupportingWorkflows
    ? [...catalog.primary, ...catalog.internal, ...catalog.redundant] : catalog.primary;
  const queryTerms = (value) => value.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const matchesTerms = (value, query) => queryTerms(query).every((term) => value.toLowerCase().includes(term));
  const filteredWorkflows = visibleWorkflows.filter((workflow) =>
    matchesTerms(`${workflow.name} ${workflow.kind} ${workflow.catalogReason || ""}`, workflowSearch)
  );
  const matchingSettings = settingsSearch.trim()
    ? SETTINGS_SHORTCUTS.filter((item) => matchesTerms(`${item.label} ${item.terms} ${SETTINGS_AREAS.find((area) => area.id === item.area)?.description || ""}`, settingsSearch))
    : [];
  const openSettingsShortcut = (item) => {
    setMobileArea(item.area);
    if (item.area === "workflows" && item.label === "Find or edit a workflow") {
      setWorkflowSearch(settingsSearch);
    }
    if (item.target) {
      window.setTimeout(() => {
        const target = document.querySelector(`[data-testid="${item.target}"]`);
        target?.scrollIntoView?.({ block: "center", behavior: "smooth" });
        target?.focus?.({ preventScroll: true });
      }, 40);
    }
  };
  const { data: health } = useQuery({ queryKey: ["comfy-health"], queryFn: endpoints.comfyHealth, refetchInterval: 10000 });
  const comfyResources = useQuery({ queryKey: ["comfy-resources"], queryFn: endpoints.comfyResources, refetchInterval: 30000, enabled: !!settings });
  const { data: ollama, refetch: checkOllama } = useQuery({ queryKey: ["ollama-models", settings?.ollama_url], queryFn: endpoints.ollamaModels, enabled: !!settings });

  const mediaHealth = useQuery({ queryKey: ["media-library-health"], queryFn: endpoints.mediaLibraryHealth });
  const [form, setForm] = useState(null);
  useEffect(() => { if (settings && !form) setForm(settings); }, [settings, form]);
  useEffect(() => {
    const syncHash = () => {
      const requested = window.location.hash.slice(1);
      if (SETTINGS_AREAS.some((area) => area.id === requested)) setMobileArea(requested);
    };
    window.addEventListener("hashchange", syncHash);
    return () => window.removeEventListener("hashchange", syncHash);
  }, []);

  const saveSettings = useMutation({
    mutationFn: (payload) => {const {builder_prompt_format, ...patch}=payload || form;return endpoints.updateSettings(patch);},
    onSuccess: () => { toast.success("Settings saved"); qc.invalidateQueries({ queryKey: ["settings"] }); qc.invalidateQueries({ queryKey: ["comfy-health"] }); qc.invalidateQueries({ queryKey: ["comfy-resources"] }); qc.invalidateQueries({ queryKey: ["ollama-models"] }); qc.invalidateQueries({ queryKey: ["media-library-health"] }); qc.invalidateQueries({ queryKey: ["media-library"] }); },
    onError: (e) => toast.error(e?.response?.data?.detail || "Save failed"),
  });

  const upsertWf = useMutation({
    mutationFn: (body) => endpoints.upsertWorkflow(body),
    onSuccess: () => { toast.success("Workflow saved"); qc.invalidateQueries({ queryKey: ["workflows"] }); qc.invalidateQueries({ queryKey: ["settings"] }); },
    onError: (e) => toast.error(e?.response?.data?.detail || "Save failed"),
  });
  const deleteWf = useMutation({
    mutationFn: (id) => endpoints.deleteWorkflow(id),
    onSuccess: () => { toast.success("Deleted"); qc.invalidateQueries({ queryKey: ["workflows"] }); qc.invalidateQueries({ queryKey: ["settings"] }); },
  });
  const seedWf = useMutation({
    mutationFn: () => endpoints.seedWorkflows(),
    onSuccess: (r) => {
      toast.success(`Bundled workflows refreshed`, {
        description: `${r.updated || 0} updated · ${r.added || 0} added · ${r.removed || 0} removed`,
      });
      qc.invalidateQueries({ queryKey: ["workflows"] });
      qc.invalidateQueries({ queryKey: ["settings"] });
    },
  });
  const reorderWf = useMutation({
    mutationFn: (order) => endpoints.reorderWorkflows(order),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["workflows"] }),
  });

  const move = (id, dir) => {
    const idx = workflows.findIndex((w) => w.id === id);
    if (idx < 0) return;
    const visibleIndex = visibleWorkflows.findIndex((w) => w.id === id);
    const neighbor = visibleWorkflows[visibleIndex + dir];
    if (!neighbor) return;
    const target = workflows.findIndex((w) => w.id === neighbor.id);
    const next = [...workflows];
    [next[idx], next[target]] = [next[target], next[idx]];
    qc.setQueryData(["workflows"], next);
    reorderWf.mutate(next.map((w) => w.id));
  };

  if (!form) return <div className="p-10 text-zinc-500">Loading settings…</div>;
  const set = (k, v) => setForm({ ...form, [k]: v });

  return (
    <div className="mx-auto max-w-[900px] px-4 sm:px-6 py-6 sm:py-10 space-y-6">
      <div>
        <div className="section-label">Settings</div>
        <h1 className="font-display font-extrabold text-3xl sm:text-4xl mt-1">Studio configuration</h1>
      </div>

      <div className="md:hidden pane p-3 space-y-3" data-testid="mobile-settings-navigation">
        <label className="block text-xs font-semibold text-zinc-300">
          Find a setting
          <Input
            type="search"
            value={settingsSearch}
            onChange={(event) => setSettingsSearch(event.target.value)}
            placeholder="Try GPU, workflow, theme, Ollama…"
            className="mt-2 min-h-11 bg-elevated border-hairline"
            aria-label="Find a setting"
          />
        </label>
        {matchingSettings.length > 0 && <div className="space-y-1" role="listbox" aria-label="Matching settings" data-testid="settings-search-results">
          {matchingSettings.map((item) => <button
            type="button"
            key={item.label}
            role="option"
            aria-selected="false"
            onClick={() => openSettingsShortcut(item)}
            className="flex min-h-11 w-full items-center justify-between gap-3 rounded-lg border hairline bg-elevated px-3 py-2 text-left text-sm"
          >
            <span>{item.label}</span>
            <span className="shrink-0 text-xs text-zinc-500">{SETTINGS_AREAS.find((area) => area.id === item.area)?.label}</span>
          </button>)}
        </div>}
        {settingsSearch.trim() && !matchingSettings.length && <p role="status" className="text-xs text-zinc-400">No matching setting found. Try a broader word such as “workflow” or “model”.</p>}
        <label className="block text-xs font-semibold text-zinc-300">
          Settings area
          <select className="sheet-category-select mt-2 w-full" value={mobileArea} onChange={(event) => setMobileArea(event.target.value)} aria-label="Settings area">
            {SETTINGS_AREAS.map((area) => <option key={area.id} value={area.id}>{area.label}</option>)}
          </select>
        </label>
      </div>

      <nav className="pane hidden gap-2 overflow-x-auto p-2 scroll-fade md:flex" aria-label="Settings sections" data-testid="settings-section-nav">
        {[
          ["appearance", "Appearance"],
          ["prompts", "Prompt library"],
          ["comfyui", "ComfyUI"],
          ["media-library", "Media Library"],
          ["workflows", "Workflows"],
          ["ai-assist", "AI Assist"],
        ].map(([id, label]) => <a key={id} href={`#${id}`} className="chip shrink-0">{label}</a>)}
      </nav>

      <div id="appearance" className={`${mobileArea === "appearance" ? "block" : "hidden md:block"} scroll-mt-24`}><AppearanceSettings /></div>

      <Link id="prompts" to="/settings/prompts" className={`${mobileArea === "prompts" ? "block" : "hidden md:block"} pane scroll-mt-24 p-5 text-cyan-200`}>Edit Prompt Library →<span className="mt-1 block text-xs text-zinc-400">Customize categories, selection labels and prompt keywords without coding.</span></Link>

      <section id="comfyui" className={`${mobileArea === "comfyui" ? "block" : "hidden md:block"} pane scroll-mt-24 p-5 space-y-4`}>
        <div className="flex items-center gap-2">
          <Server className="h-4 w-4 text-amber-400" />
          <div className="section-label">ComfyUI</div>
          {health && (() => {
            const state = health.state || (health.online ? "connected" : "unreachable");
            const ok = ["connected", "busy", "slow"].includes(state);
            const label = state === "busy" ? "rendering" : state === "slow" ? "slow" : ok ? "online" : "offline";
            return (
              <span className={`ml-auto inline-flex items-center gap-1 text-xs font-mono ${ok ? "text-emerald-300" : "text-red-400"}`}>
                {ok ? <CheckCircle2 className="h-3.5 w-3.5" /> : <XCircle className="h-3.5 w-3.5" />}
                {label}
              </span>
            );
          })()}
        </div>
        <label className="block space-y-1">
          <span className="text-xs uppercase tracking-widest text-zinc-500 font-mono">Server URL</span>
          <Input
            data-testid="input-comfyui-url"
            value={form.comfyui_url}
            onChange={(e) => set("comfyui_url", e.target.value)}
            className="bg-elevated border-hairline font-mono"
          />
        </label>
        <div className="flex justify-end">
          <button
            data-testid="btn-save-server"
            onClick={() => saveSettings.mutate({ comfyui_url: form.comfyui_url })}
            className="inline-flex items-center gap-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-black text-sm font-semibold px-3 py-2"
          >
            <Save className="h-4 w-4" /> Save server
          </button>
        </div>
        <div className="rounded-lg border hairline bg-elevated/40 p-4 space-y-3" data-testid="comfy-resource-panel">
          <div className="flex items-center gap-2">
            <div className="text-xs font-semibold uppercase tracking-widest text-zinc-300">GPU memory & queue</div>
            <button type="button" onClick={() => comfyResources.refetch()} className="ml-auto text-xs text-cyan-200 underline" data-testid="btn-refresh-comfy-resources">Refresh</button>
          </div>
          {comfyResources.data?.devices?.length ? <div className="grid sm:grid-cols-2 gap-2">
            {comfyResources.data.devices.map((device) => <div key={`${device.type}-${device.index}`} className="rounded-md border hairline p-3 space-y-2">
              <div className="flex items-start justify-between gap-2"><span className="text-sm text-zinc-100">{device.name}</span>
                <span className={`text-[10px] uppercase tracking-wider ${device.pressure === "high" ? "text-rose-300" : device.pressure === "elevated" ? "text-amber-200" : "text-emerald-300"}`}>{device.pressure === "unknown" ? "memory unknown" : `${device.pressure} pressure`}</span></div>
              {device.vram_total ? <>
                <progress className="w-full h-2 accent-cyan-400" max="100" value={device.vram_used_percent || 0} aria-label={`${device.name} VRAM usage`} />
                <p className="text-[11px] font-mono text-zinc-400">{(device.vram_used / 1024 ** 3).toFixed(1)} GB used · {(device.vram_free / 1024 ** 3).toFixed(1)} GB free · {(device.vram_total / 1024 ** 3).toFixed(1)} GB total</p>
              </> : <p className="text-[11px] text-zinc-500">ComfyUI did not report VRAM totals for this device.</p>}
            </div>)}
          </div> : <p className="text-xs text-zinc-500">{comfyResources.isFetching ? "Reading ComfyUI device status…" : "No GPU device details were reported by ComfyUI."}</p>}
          <p className="text-xs text-zinc-400">Ultra Studio dispatches one queued job at a time. Current free VRAM is a snapshot and cannot predict a workflow’s peak memory or force ComfyUI to use a specific GPU.</p>
          <label className="flex items-start gap-2 rounded-md border hairline p-3 text-xs text-zinc-300">
            <input type="checkbox" className="mt-0.5 accent-cyan-400" checked={!!form.queue_pause_high_vram} data-testid="input-pause-high-vram"
              onChange={event => set("queue_pause_high_vram", event.target.checked)} />
            <span><strong className="block text-zinc-100">Pause dispatch when every GPU reports high pressure</strong>
              Leave off for current behavior. This signal is approximate; cached ComfyUI models can use VRAM and still render successfully. A waiting job can be overridden individually from the Queue.</span>
          </label>
          <div className="flex justify-end"><button type="button" disabled={saveSettings.isPending}
            onClick={() => saveSettings.mutate({ queue_pause_high_vram: !!form.queue_pause_high_vram })}
            className="inline-flex items-center gap-2 rounded-lg border hairline px-3 py-2 text-xs text-cyan-100 disabled:opacity-40" data-testid="btn-save-gpu-scheduling">
            <Save className="h-3.5 w-3.5"/> Save queue policy</button></div>
          {comfyResources.data?.queue && <p className="text-[11px] font-mono text-zinc-500">Queue: {comfyResources.data.queue.active_jobs} active · {comfyResources.data.queue.queued_jobs} waiting</p>}
          {comfyResources.isError && <p className="text-xs text-amber-200">GPU status is unavailable. Check that ComfyUI is online, then refresh.</p>}
        </div>
      </section>

      <section id="media-library" className={`${mobileArea === "media-library" ? "block" : "hidden md:block"} pane scroll-mt-24 p-5 space-y-4`} data-testid="media-library-connection">
        <div className="section-label">Media Library connection</div>
        <label className="block space-y-1">
          <span className="text-xs text-zinc-400 font-mono">Media server URL</span>
          <Input data-testid="input-media-library-url" value={form.media_library_url || ""}
            onChange={(event) => set("media_library_url", event.target.value)} className="bg-elevated border-hairline font-mono" />
        </label>
        <p className="text-xs text-zinc-400">Use the address of the computer running AI Media Library. Its API must be running and reachable from Ultra Studio.</p>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => saveSettings.mutate({ media_library_url: form.media_library_url })}
            className="rounded-lg bg-amber-500 px-3 py-2 text-sm font-semibold text-black" data-testid="btn-save-media-library">Save media server</button>
          <button type="button" onClick={() => mediaHealth.refetch()}
            className="rounded-lg border hairline px-3 py-2 text-sm" data-testid="btn-test-media-library">Test saved connection</button>
          <span className="text-xs text-zinc-400">{mediaHealth.isFetching ? "Checking…" : mediaHealth.data?.online ? "Connected" : "Unavailable"}</span>
        </div>
        {mediaHealth.data?.error && <p className="text-xs text-amber-200 break-words">{mediaHealth.data.error}</p>}
      </section>

      <section id="workflows" className={`${mobileArea === "workflows" ? "block" : "hidden md:block"} pane scroll-mt-24 p-4 sm:p-5 space-y-4`}>
        <div className="flex items-center gap-2 flex-wrap">
          <div className="section-label">Workflow library</div>
          <span className="text-xs text-zinc-500 font-mono">{catalog.primary.length} standalone workflow{catalog.primary.length === 1 ? "" : "s"}</span>
          <div className="flex-1" />
          <button
            onClick={() => seedWf.mutate()}
            data-testid="btn-seed-workflows"
            className="inline-flex items-center gap-1.5 rounded-md border hairline text-zinc-200 hover:bg-white/5 text-xs font-semibold px-3 py-1.5"
          >
            <Download className="h-3.5 w-3.5" /> Refresh bundled workflows
          </button>
          <button
            onClick={() => upsertWf.mutate({ name: "New workflow", kind: "image", json_str: "", auto_detect: false })}
            data-testid="btn-add-workflow"
            className="inline-flex items-center gap-1.5 rounded-md bg-amber-500 hover:bg-amber-400 text-black text-xs font-semibold px-3 py-1.5"
          >
            <Plus className="h-3.5 w-3.5" /> Add workflow
          </button>
        </div>
        {(catalog.internal.length > 0 || catalog.redundant.length > 0) && <div className="space-y-2 text-xs text-zinc-400">
          <p>{catalog.internal.length} internal stages and {catalog.redundant.length} duplicate or legacy presets are kept outside the main catalog. Saved recipes remain available.</p>
          <button type="button" data-testid="btn-show-supporting-workflows" onClick={() => setShowSupportingWorkflows((shown) => !shown)} className="rounded-lg border hairline px-3 py-2 text-zinc-200">
            {showSupportingWorkflows ? "Hide internal and legacy workflows" : "Show internal and legacy workflows"}
          </button>
        </div>}
        <p className="text-xs text-zinc-400">Choose which workflows appear in the character builder dropdown, then Save workflow choices. Hidden workflows remain installed and available through saved recipes and dedicated image tools.</p>
        <label className="block text-xs font-semibold text-zinc-300">
          Find a workflow
          <Input id="settings-workflow-search" data-testid="settings-workflow-search" type="search" value={workflowSearch}
            onChange={(event) => setWorkflowSearch(event.target.value)} placeholder="Search by workflow name or type…"
            className="mt-2 min-h-11 bg-elevated border-hairline" />
        </label>
        <div className="flex flex-wrap gap-2">
          <button type="button" data-testid="btn-save-builder-workflows" disabled={saveSettings.isPending} className="rounded-lg border hairline px-3 py-2 text-xs text-cyan-200 disabled:opacity-40" onClick={() => saveSettings.mutate({builder_hidden_workflow_ids: form.builder_hidden_workflow_ids || []})}>Save workflow choices</button>
          <button type="button" className="rounded-lg border hairline px-3 py-2 text-xs" onClick={() => set("builder_hidden_workflow_ids", [])}>Show all in builder</button>
          <button type="button" className="rounded-lg border hairline px-3 py-2 text-xs" onClick={() => set("builder_hidden_workflow_ids", catalog.primary.map(w => w.id))}>Hide all in builder</button>
        </div>
        <div className="space-y-2">
          {filteredWorkflows.map((w) => (
            <div key={w.id}>
            {w.catalogReason && <p className="mb-1 px-2 text-xs text-zinc-500">{w.catalogReason}</p>}
            <WorkflowRow
              key={w.id}
              w={w}
              builderVisible={!(form.builder_hidden_workflow_ids || []).includes(w.id)}
              onBuilderVisibility={catalog.primary.some(item => item.id === w.id) && !["pose", "refine", "krea_style"].includes(w.kind) ? (id, shown) => set("builder_hidden_workflow_ids", shown ? (form.builder_hidden_workflow_ids || []).filter(value => value !== id) : [...new Set([...(form.builder_hidden_workflow_ids || []), id])]) : undefined}
              isDefault={form.default_workflow_id === w.id}
              isFallback={workflows[0]?.id === w.id && !form.default_workflow_id}
              isFirst={visibleWorkflows.findIndex((item) => item.id === w.id) === 0}
              isLast={visibleWorkflows.findIndex((item) => item.id === w.id) === visibleWorkflows.length - 1}
              onMoveUp={(id) => move(id, -1)}
              onMoveDown={(id) => move(id, 1)}
              onSetDefault={(id) => {
                set("default_workflow_id", id);
                saveSettings.mutate({ default_workflow_id: id });
              }}
              onDelete={(id) => deleteWf.mutate(id)}
              onSave={(payload) => upsertWf.mutate(payload)}
              onValidate={endpoints.validateWorkflow}
            />
            </div>
          ))}
          <p className="text-[11px] text-zinc-500 pt-1">
            Top of the list is the fallback used when no default is set. Use the up/down arrows to reorder.
          </p>
          {visibleWorkflows.length > 0 && filteredWorkflows.length === 0 && <p role="status" className="text-sm text-zinc-400">No workflows match that search.</p>}
          {workflows.length === 0 && (
            <div className="text-sm text-zinc-500 text-center py-6">No workflows yet. Tap "Refresh bundled workflows" or "Add workflow".</div>
          )}
        </div>
      </section>

      <section id="ai-assist" className={`${mobileArea === "ai-assist" ? "block" : "hidden md:block"} pane scroll-mt-24 p-4 sm:p-5 space-y-4`}>
        <div className="flex items-center gap-2">
          <KeyRound className="h-4 w-4 text-amber-400" />
          <div className="section-label">AI Assist</div>
        </div>
        <div className="flex flex-wrap gap-2 text-sm">
          {["ollama", "venice"].map((provider) => <button key={provider} type="button" onClick={() => set("ai_provider", provider)}
            aria-pressed={form.ai_provider === provider} className={`rounded-lg border px-3 py-2 ${form.ai_provider === provider ? "border-amber-400 text-amber-200" : "hairline text-zinc-400"}`}>
            {provider === "ollama" ? "Local Ollama" : "Venice API"}</button>)}
        </div>
        {form.ai_provider === "ollama" && <div className="space-y-3">
          <label className="block space-y-1"><span className="text-xs text-zinc-400">Ollama URL from the backend container</span>
            <Input value={form.ollama_url || ""} onChange={(e) => set("ollama_url", e.target.value)} placeholder="http://host.docker.internal:11434" className="bg-elevated border-hairline font-mono" /></label>
          <div className="text-xs text-zinc-400">{ollama?.online ? `${ollama.models.length} installed models found` : `Ollama unavailable${ollama?.error ? `: ${ollama.error}` : ""}`}
            <button type="button" onClick={() => checkOllama()} className="ml-2 text-amber-300 underline">Check again</button></div>
          {[ ["ollama_text_model", "Prompt assistant model"], ["ollama_vision_model", "Image review model"] ].map(([key, label]) =>
            <label key={key} className="block space-y-1"><span className="text-xs text-zinc-400">{label}</span>
              <select aria-label={label} value={form[key] || ""} onChange={(e) => set(key, e.target.value)} className="w-full rounded-lg border hairline bg-elevated p-2 text-zinc-100">
                <option value="">Auto detect installed model</option>
                {(key === "ollama_text_model" ? promptAssistantChoices(ollama?.models)
                  : (ollama?.models || []).map((name) => ({ name, label: name })))
                  .map((model) => <option key={model.name} value={model.name} disabled={model.disabled}>{model.label}</option>)}
                {form[key] && !ollama?.models?.includes(form[key]) && !(key === "ollama_text_model" && promptAssistantChoices(ollama?.models).some((model) => model.name === form[key])) && <option value={form[key]}>{form[key]} (saved)</option>}
              </select></label>)}
          <p className="text-xs text-zinc-500">For NeuralDaredevil or Dark Champion, run <code>scripts/install-llama-prompt-assistants.bat</code>, then Check again. NeuralDaredevil is 8B; Dark Champion is an 18.4B MoE model. Gemma choices remain available via <code>scripts/install-gemma-prompt-assistants.bat</code>. These assistants unload after each response to free memory for ComfyUI; the next request reloads the model.</p>
          <p className="text-xs text-zinc-500">Choose a vision capable model for image review. On Docker Desktop, host.docker.internal reaches Ollama running on Windows.</p>
        </div>}
        {form.ai_provider !== "ollama" && <>
        <div className="text-[11px] text-zinc-400 leading-relaxed">
          AI Assist is powered by <code className="text-amber-300">Venice.AI</code> (uncensored, NSFW-permissive).
          The API key and model are read from <code>backend/.env</code>:
          <code className="block mt-1 text-zinc-500">VENICE_API_KEY, VENICE_MODEL (default: venice-uncensored)</code>
          <span className="block mt-2 text-zinc-500">
            Get a key at <a href="https://venice.ai" target="_blank" rel="noreferrer" className="text-amber-300 underline">venice.ai</a>.
            The legacy key field below is a fallback if the env var isn't set.
          </span>
        </div>
        <label className="block space-y-1">
          <span className="text-xs uppercase tracking-widest text-zinc-500 font-mono">Fallback API key (optional)</span>
          <Input
            data-testid="input-openrouter-key"
            type="password"
            value={form.openrouter_api_key}
            onChange={(e) => set("openrouter_api_key", e.target.value)}
            placeholder="only used if VENICE_API_KEY env var is missing"
            className="bg-elevated border-hairline font-mono"
          />
        </label>
        </>}
        <div className="flex justify-end">
          <button
            data-testid="btn-save-settings"
            onClick={() => saveSettings.mutate({ ai_provider: form.ai_provider, ollama_url: form.ollama_url, ollama_text_model: form.ollama_text_model, ollama_vision_model: form.ollama_vision_model, openrouter_api_key: form.openrouter_api_key, openrouter_model: form.openrouter_model })}
            disabled={saveSettings.isPending}
            className="inline-flex items-center gap-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-black text-sm font-semibold px-4 py-2.5 disabled:opacity-40"
          >
            <Save className="h-4 w-4" /> Save AI settings
          </button>
        </div>
        <WebResearchSettings />
      </section>
    </div>
  );
}
