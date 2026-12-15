import { useEffect, useRef, useState } from "react";
import { endpoints } from "@/lib/api";
import { formatStrength, summarizeWorkflow } from "@/lib/workflowSummary";

const fileName = (value) => String(value || "").replace(/^.*[\\/]/, "");
const PREFLIGHT_KEY = "ultra-studio-workflow-preflight-v1";
const fingerprint = (workflow) => {
  const text = `${workflow?.id || "unknown"}:${workflow?.json_str || ""}`;
  let hash = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return `${workflow?.id || "unknown"}:${(hash >>> 0).toString(16)}`;
};
const readPreflight = (key) => {
  try {
    const records = JSON.parse(window.localStorage.getItem(PREFLIGHT_KEY) || "{}");
    return records && typeof records === "object" && !Array.isArray(records) ? records[key] || null : null;
  } catch {
    return null;
  }
};
const writePreflight = (key, value) => {
  try {
    const records = JSON.parse(window.localStorage.getItem(PREFLIGHT_KEY) || "{}");
    const next = records && typeof records === "object" && !Array.isArray(records) ? records : {};
    next[key] = value;
    window.localStorage.setItem(PREFLIGHT_KEY, JSON.stringify(next));
  } catch { /* private browsing can deny storage */ }
};
const checkedTime = (value) => {
  if (!value) return "";
  try { return new Date(value).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }); } catch { return ""; }
};

export default function WorkflowRecipeSummary({ workflow, busy = false }) {
  const [checking, setChecking] = useState(false);
  const [validation, setValidation] = useState(null);
  const summary = summarizeWorkflow(workflow);
  const preflightKey = fingerprint(workflow);
  const currentKey = useRef(preflightKey);

  useEffect(() => {
    currentKey.current = preflightKey;
    setChecking(false);
    setValidation(readPreflight(preflightKey));
  }, [preflightKey]);

  if (!workflow) return null;

  const checkFiles = async () => {
    if (!workflow.id || checking || busy) return;
    const requestKey = preflightKey;
    setChecking(true);
    setValidation(null);
    try {
      const result = await endpoints.validateWorkflow(workflow.id);
      const issues = Array.isArray(result?.issues) ? result.issues : [];
      const next = {
        ok: Boolean(result?.compatible),
        checkedNodes: result?.checked_nodes,
        issues: issues.slice(0, 10),
        issueCount: issues.length,
        checkedAt: new Date().toISOString(),
      };
      if (currentKey.current === requestKey) {
        writePreflight(requestKey, next);
        setValidation(next);
      }
    } catch (error) {
      if (currentKey.current === requestKey) setValidation({ error: error?.response?.data?.detail || "Could not reach ComfyUI for a preflight check." });
    } finally {
      if (currentKey.current === requestKey) setChecking(false);
    }
  };

  const preflightLabel = checking ? "Checking…" : validation?.error ? "Unavailable" : validation ? validation.ok ? "Passed" : "Issues found" : "Not checked";
  const preflightClass = checking || !validation ? "border-zinc-400/30 bg-zinc-400/10 text-zinc-300" : validation.error || !validation.ok ? "border-amber-400/30 bg-amber-400/10 text-amber-200" : "border-emerald-400/30 bg-emerald-400/10 text-emerald-200";

  return <section className="mt-2 rounded-xl border border-cyan-400/20 bg-cyan-400/[.04] p-3 text-xs" data-testid="workflow-recipe-summary" aria-label="Workflow recipe">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div>
        <span className="block text-[10px] font-semibold uppercase tracking-[.16em] text-cyan-300">Workflow recipe</span>
        <span className="mt-1 block text-[11px] text-zinc-400">The graph below is dispatched with this workload.</span>
      </div>
      <div className="flex flex-wrap justify-end gap-1.5">
        <span className={`rounded-full border px-2 py-1 text-[10px] ${summary.graphParseable ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-200" : "border-amber-400/30 bg-amber-400/10 text-amber-200"}`}>
          {summary.graphParseable ? "Graph loaded" : "Recipe details unavailable"}
        </span>
        <span className={`rounded-full border px-2 py-1 text-[10px] ${preflightClass}`} data-testid="workflow-preflight-status">Preflight: {preflightLabel}</span>
      </div>
    </div>
    <dl className="mt-3 grid gap-2 sm:grid-cols-2">
      <div className="min-w-0 rounded-lg border hairline bg-black/15 p-2">
        <dt className="text-[10px] uppercase tracking-wide text-zinc-500">Base model</dt>
        <dd className="mt-1 break-all font-medium text-zinc-200" title={summary.baseModel || "Not exposed in graph"}>{summary.baseModel || "Not exposed in graph"}</dd>
      </div>
      <div className="min-w-0 rounded-lg border hairline bg-black/15 p-2">
        <dt className="text-[10px] uppercase tracking-wide text-zinc-500">Sampling</dt>
        <dd className="mt-1 break-words font-medium text-zinc-200">
          {summary.sampling.steps != null ? `${summary.sampling.steps} steps · CFG ${formatStrength(summary.sampling.cfg)}` : "Workflow defaults"}
          {summary.sampling.sampler && ` · ${summary.sampling.sampler}`}
          {summary.canvas && ` · ${summary.canvas.width}×${summary.canvas.height}`}
        </dd>
      </div>
    </dl>
    <div className="mt-2 rounded-lg border hairline bg-black/15 p-2">
      <div className="text-[10px] uppercase tracking-wide text-zinc-500">Baked-in LoRAs</div>
      {summary.loras.length ? <div className="mt-2 space-y-1.5">
        {summary.loras.map((lora) => <div key={`${lora.nodeId}-${lora.name}`} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-zinc-200">
          <span className="min-w-0 break-all" title={lora.name}>{fileName(lora.name)}</span>
          <span className="shrink-0 text-[11px] text-cyan-200">model {formatStrength(lora.strengthModel)}{lora.strengthClip != null ? ` · CLIP ${formatStrength(lora.strengthClip)}` : ""}</span>
        </div>)}
      </div> : <p className="mt-1 text-zinc-500">None detected in this graph.</p>}
    </div>
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <button type="button" onClick={checkFiles} disabled={checking || busy || !workflow.id} className="min-h-9 rounded-lg border border-cyan-400/30 px-3 text-[11px] font-semibold text-cyan-200 transition hover:border-cyan-300/70 disabled:opacity-50" aria-label="Run workflow preflight">
        {checking ? "Checking ComfyUI…" : validation ? "Run preflight again" : "Run ComfyUI preflight"}
      </button>
      {validation?.ok && <span role="status" className="text-[11px] text-emerald-200">ComfyUI schema passed · {validation.checkedNodes ?? "the"} nodes{checkedTime(validation.checkedAt) ? ` · ${checkedTime(validation.checkedAt)}` : ""}</span>}
      {validation && !validation.ok && !validation.error && <span role="status" className="text-[11px] text-amber-200">Preflight found {validation.issueCount ?? validation.issues?.length ?? 0} issue{(validation.issueCount ?? validation.issues?.length ?? 0) === 1 ? "" : "s"}</span>}
      {validation?.error && <span role="status" className="text-[11px] text-amber-200">{validation.error}</span>}
      {!validation && !checking && <span role="status" className="text-[11px] text-zinc-500">Not checked against the connected ComfyUI instance.</span>}
    </div>
    {validation?.issues?.length > 0 && <ul className="mt-2 space-y-1 border-t hairline pt-2 text-[11px] text-amber-100">
      {validation.issues.slice(0, 3).map((issue, index) => <li key={`${issue.code || "issue"}-${index}`}>{issue.message || "ComfyUI reported a workflow issue."}</li>)}
      {validation.issues.length > 3 && <li className="text-zinc-500">Showing the first 3 issues. Open Settings for full workflow validation.</li>}
    </ul>}
    <p className="mt-2 text-[10px] leading-relaxed text-zinc-500">Preflight checks saved node types and model choices in ComfyUI. It does not guarantee render quality, available VRAM, or image output.</p>
    {workflow.notes && <details className="mt-2 border-t hairline pt-2">
      <summary className="cursor-pointer text-[11px] font-semibold text-cyan-200">Show workflow notes</summary>
      <p className="mt-1 break-words leading-relaxed text-zinc-400">{workflow.notes}</p>
    </details>}
  </section>;
}
