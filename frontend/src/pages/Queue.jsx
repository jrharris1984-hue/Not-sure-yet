import StudioLoading from "@/components/StudioLoading";
import QueueConnectionStatus from "@/components/QueueConnectionStatus";
import { useMemo } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Activity, Ban, CheckCircle2, Clock3, History, ListChecks, Loader2, RefreshCw, RotateCcw, Trash2, XCircle } from "lucide-react";
import { toast } from "sonner";
import { endpoints } from "@/lib/api";

const terminal = new Set(["done", "failed", "offline", "cancelled"]);

const statusMeta = {
  queued: { label: "Waiting", color: "text-amber-300 border-amber-500/30 bg-amber-500/10", icon: Clock3 },
  dispatching: { label: "Starting", color: "text-cyan-300 border-cyan-500/30 bg-cyan-500/10", icon: Loader2 },
  running: { label: "Rendering", color: "text-emerald-300 border-emerald-500/30 bg-emerald-500/10", icon: Loader2 },
  done: { label: "Complete", color: "text-emerald-300 border-emerald-500/30 bg-emerald-500/10", icon: CheckCircle2 },
  failed: { label: "Failed", color: "text-red-300 border-red-500/30 bg-red-500/10", icon: XCircle },
  offline: { label: "Comfy offline", color: "text-orange-300 border-orange-500/30 bg-orange-500/10", icon: XCircle },
  cancelled: { label: "Cancelled", color: "text-zinc-400 border-zinc-600 bg-zinc-800/50", icon: Ban },
};

function Status({ value }) {
  const meta = statusMeta[value] || statusMeta.queued;
  const Icon = meta.icon;
  const spins = value === "dispatching" || value === "running";
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-mono uppercase tracking-widest ${meta.color}`}>
      <Icon className={`h-3 w-3 ${spins ? "animate-spin" : ""}`} />
      {meta.label}
    </span>
  );
}

function when(value) {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleString();
}

function BatchGroup({ jobs, onCancel, cancelling, renderJob }) {
  const first = jobs[0] || {};
  const total = Math.max(Number(first.batch_total) || jobs.length, jobs.length);
  const complete = jobs.filter((job) => job.status === "done").length;
  const attention = jobs.filter((job) => ["failed", "offline"].includes(job.status)).length;
  const active = jobs.filter((job) => !terminal.has(job.status)).length;
  const percent = Math.min(100, Math.round((complete / total) * 100));
  const label = first.batch_label || `${total}-image photo set`;
  const status = active ? `${active} still processing` : attention ? `${attention} need attention` : "Set complete";
  const ordered = jobs.slice().sort((a, b) =>
    (Number(a.batch_index ?? 999) - Number(b.batch_index ?? 999)) ||
    String(a.created_at || "").localeCompare(String(b.created_at || ""))
  );

  return (
    <details className="pane overflow-hidden" data-testid={`queue-batch-${first.batch_id}`}>
      <summary className="cursor-pointer list-none p-4 sm:p-5 [&::-webkit-details-marker]:hidden">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center rounded-full border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-1 text-[10px] font-mono uppercase tracking-widest text-cyan-200">Photo set</span>
              <span className="text-xs font-mono text-zinc-400">{complete} / {total} complete</span>
            </div>
            <h2 className="mt-2 truncate font-display font-bold text-zinc-100">{label}</h2>
            <p className="mt-1 text-xs text-zinc-400">{status} · added {when(first.created_at)}</p>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/10" role="progressbar" aria-label={`${label} progress`} aria-valuemin="0" aria-valuemax="100" aria-valuenow={percent}>
              <div className="h-full rounded-full bg-cyan-300 transition-[width] duration-500" style={{ width: `${percent}%` }} />
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {active > 0 && <button type="button" disabled={cancelling} onClick={(event) => { event.preventDefault(); event.stopPropagation(); onCancel(first.batch_id); }}
              className="inline-flex items-center gap-2 rounded-lg border border-red-500/30 px-3 py-2 text-xs font-semibold text-red-300 hover:bg-red-500/10 disabled:opacity-40">
              <Ban className="h-4 w-4" /> {cancelling ? "Cancelling…" : "Cancel set"}
            </button>}
            <span className="rounded-lg border hairline px-3 py-2 text-xs font-semibold text-zinc-300">View images</span>
          </div>
        </div>
      </summary>
      <div className="space-y-3 border-t hairline p-3 sm:p-4">{ordered.map(renderJob)}</div>
    </details>
  );
}

export default function Queue() {
  const qc = useQueryClient();
  const { data: jobs = [], isLoading, isFetching, isError, refetch } = useQuery({
    queryKey: ["render-queue"],
    queryFn: endpoints.listQueue,
    refetchInterval: 2000,
  });

  const connection = useQuery({ queryKey: ["comfy-health"], queryFn: endpoints.comfyHealth,
    refetchInterval: 5000, retry: false });

  const active = useMemo(() => jobs.filter((job) => !terminal.has(job.status)), [jobs]);
  const history = useMemo(() => jobs.filter((job) => terminal.has(job.status)), [jobs]);
  const waiting = useMemo(() => jobs.filter((job) => job.status === "queued"), [jobs]);
  const rendering = useMemo(() => jobs.filter((job) => ["dispatching", "running"].includes(job.status)), [jobs]);
  const failed = useMemo(() => jobs.filter((job) => ["failed", "offline"].includes(job.status)), [jobs]);
  const batches = useMemo(() => {
    const grouped = new Map();
    jobs.filter((job) => job.batch_id).forEach((job) => {
      const group = grouped.get(job.batch_id) || [];
      group.push(job);
      grouped.set(job.batch_id, group);
    });
    return [...grouped.values()];
  }, [jobs]);
  const activeBatches = useMemo(() => batches.filter((group) => group.some((job) => !terminal.has(job.status))), [batches]);
  const historyBatches = useMemo(() => batches.filter((group) => group.every((job) => terminal.has(job.status))), [batches]);
  const activeSingles = useMemo(() => active.filter((job) => !job.batch_id), [active]);
  const historySingles = useMemo(() => history.filter((job) => !job.batch_id), [history]);

  const cancel = useMutation({
    mutationFn: endpoints.cancelRender,
    onSuccess: () => { toast.success("Queue job cancelled"); qc.invalidateQueries({ queryKey: ["render-queue"] }); },
    onError: (e) => toast.error(e?.response?.data?.detail || "Could not cancel job"),
  });
  const cancelBatch = useMutation({
    mutationFn: endpoints.cancelQueueBatch,
    onSuccess: (data) => { toast.success(`Cancelled ${data.cancelled || 0} images in the photo set`); qc.invalidateQueries({ queryKey: ["render-queue"] }); },
    onError: (e) => toast.error(e?.response?.data?.detail || "Could not cancel the photo set"),
  });
  const retry = useMutation({
    mutationFn: endpoints.retryQueueJob,
    onSuccess: () => { toast.success("Added back to the queue"); qc.invalidateQueries({ queryKey: ["render-queue"] }); },
    onError: (e) => toast.error(e?.response?.data?.detail || "Could not retry job"),
  });
  const dispatchAnyway = useMutation({
    mutationFn: endpoints.dispatchQueueJobAnyway,
    onSuccess: () => { toast.success("Dispatch override added"); qc.invalidateQueries({ queryKey: ["render-queue"] }); },
    onError: (e) => toast.error(e?.response?.data?.detail || "Could not override GPU scheduling"),
  });
  const clear = useMutation({
    mutationFn: endpoints.clearCompletedQueue,
    onSuccess: (data) => { toast.success(`Cleared ${data.deleted || 0} finished jobs`); qc.invalidateQueries({ queryKey: ["render-queue"] }); },
    onError: () => toast.error("Could not clear queue history"),
  });

  const Job = ({ job }) => (
    <article data-testid={`queue-job-${job.id}`} className="pane p-4 sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Status value={job.status} />
            {job.status === "queued" && job.queue_position && (
              <span className="text-xs font-mono text-amber-200">position #{job.queue_position}</span>
            )}
          </div>
          <h2 className="mt-2 truncate font-display font-bold text-zinc-100">{job.workflow_name || job.workflow_type || "Render"}</h2>
          {job.shoot_id && <Link to={`/shoot/${job.shoot_id}`} className="mt-1 inline-block text-xs text-cyan-200">Photo shoot · frame {Number(job.shoot_frame_index) + 1} →</Link>}
          {job.video_sequence_id && <p className="mt-1 text-xs text-cyan-200" data-testid={`video-sequence-${job.id}`}>
            {job.video_sequence_label || "Video sequence"} · clip {Number(job.video_clip_index || 0) + 1}: {job.video_clip_label || "Untitled clip"}
            {Number(job.video_frames) > 0 && Number(job.video_fps) > 0 ? ` · ${((Number(job.video_frames) - 1) / Number(job.video_fps)).toFixed(1)} sec` : ""}
          </p>}
          <div className="mt-1 text-[11px] font-mono text-zinc-500">
            Added {when(job.created_at)}
            {job.attempts > 0 ? ` · retry ${job.attempts}` : ""}
          </div>
          {job.connection_error && <p className="mt-2 text-sm text-amber-200">{job.connection_error}</p>}
          {job.gpu_wait_reason && <p className="mt-2 text-sm text-amber-200">{job.gpu_wait_reason}</p>}
          {job.recovery_attempts > 0 && <p className="mt-1 text-xs text-zinc-400">Recovered after ComfyUI lost its prompt · original seed retained.</p>}
          {(job.setup_notes || []).map(note => <p key={note} className="mt-2 text-sm text-amber-200">{note}</p>)}
          {job.error && <p className="mt-2 text-sm text-red-300">{job.error}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          {!terminal.has(job.status) && (
            <button type="button" disabled={cancel.isPending} onClick={() => cancel.mutate(job.id)}
              className="inline-flex items-center gap-2 rounded-lg border border-red-500/30 px-3 py-2 text-xs font-semibold text-red-300 hover:bg-red-500/10">
              <Ban className="h-4 w-4" /> Cancel
            </button>
          )}
          {job.status === "queued" && job.gpu_wait && <button type="button" disabled={dispatchAnyway.isPending}
            onClick={() => dispatchAnyway.mutate(job.id)} data-testid={`btn-dispatch-anyway-${job.id}`}
            className="inline-flex items-center gap-2 rounded-lg border border-cyan-500/40 px-3 py-2 text-xs font-semibold text-cyan-100 disabled:opacity-40">
            Dispatch anyway
          </button>}
          {["failed", "offline", "cancelled"].includes(job.status) && (
            <button type="button" disabled={retry.isPending} onClick={() => retry.mutate(job.id)}
              className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-3 py-2 text-xs font-semibold text-black hover:bg-amber-400">
              <RotateCcw className="h-4 w-4" /> Retry
            </button>
          )}
          {job.status === "done" && (
            <a href={`/gallery?render=${encodeURIComponent(job.render_id || job.id)}`} className="inline-flex items-center gap-2 rounded-lg border hairline px-3 py-2 text-xs font-semibold text-zinc-200 hover:bg-white/5">
              View in Gallery
            </a>
          )}
        </div>
      </div>
    </article>
  );

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 pb-28 sm:px-6">
      <div className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="section-label !text-amber-300">Render Queue</div>
          <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight sm:text-4xl">Production line</h1>
          <p className="mt-2 text-sm text-zinc-400">Jobs are saved and sent to ComfyUI one at a time—even if this page is closed.</p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => refetch()} className="inline-flex items-center gap-2 rounded-lg border hairline px-3 py-2 text-xs text-zinc-300 hover:bg-white/5">
            <RefreshCw className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`} /> Refresh
          </button>
          <button type="button" disabled={!history.length || clear.isPending} onClick={() => clear.mutate()}
            className="inline-flex items-center gap-2 rounded-lg border hairline px-3 py-2 text-xs text-zinc-300 hover:bg-white/5 disabled:opacity-40">
            <Trash2 className="h-4 w-4" /> Clear finished
          </button>
        </div>
      </div>

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Queue summary">
        {[
          ["Active", active.length, Activity, "text-cyan-200", "border-cyan-500/25 bg-cyan-500/5"],
          ["Waiting", waiting.length, Clock3, "text-amber-200", "border-amber-500/25 bg-amber-500/5"],
          ["Rendering", rendering.length, ListChecks, "text-emerald-200", "border-emerald-500/25 bg-emerald-500/5"],
          ["Needs attention", failed.length, History, "text-rose-200", "border-rose-500/25 bg-rose-500/5"],
        ].map(([label, value, Icon, color, surface]) => <div key={label} className={`rounded-xl border p-3 ${surface}`} data-testid={`queue-summary-${String(label).toLowerCase().replace(/\s+/g, "-")}`}>
          <div className="flex items-center justify-between gap-2"><span className="text-[10px] font-mono uppercase tracking-widest text-zinc-500">{label}</span><Icon className={`h-4 w-4 ${color}`} /></div>
          <div className={`mt-1 font-display text-2xl font-bold ${color}`}>{value}</div>
        </div>)}
      </div>

      <QueueConnectionStatus health={connection.data} backendError={isError}
        checking={connection.isFetching || isFetching} onReconnect={() => { connection.refetch(); refetch(); }} />
      {isError && <p role="alert" className="mb-4 text-sm text-rose-200">Could not refresh the queue. Previously loaded jobs remain visible.</p>}
      {isLoading ? (
        <StudioLoading label="Loading saved jobs…" cards={3} />
      ) : !isError && jobs.length === 0 ? (
        <div className="pane py-20 text-center">
          <Clock3 className="mx-auto h-8 w-8 text-zinc-600" />
          <h2 className="mt-3 font-display text-xl font-bold">The queue is empty</h2>
          <p className="mt-1 text-sm text-zinc-500">Start a render from Create or Tools and the job will appear here.</p>
        </div>
      ) : (
        <div className="space-y-7">
          <section>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="section-label !text-amber-300">Active · {active.length}</h2>
            </div>
            <div className="space-y-3">
              {active.length ? <>
                {activeBatches.map((group) => <BatchGroup key={group[0].batch_id} jobs={group} onCancel={(id) => cancelBatch.mutate(id)} cancelling={cancelBatch.isPending} renderJob={(job) => <Job key={job.id} job={job} />} />)}
                {activeSingles.slice().reverse().map((job) => <Job key={job.id} job={job} />)}
              </> : (
                <div className="rounded-xl border hairline p-5 text-sm text-zinc-500">Nothing is waiting or rendering.</div>
              )}
            </div>
          </section>
          <section>
            <h2 className="mb-3 section-label">History · {history.length}</h2>
            <div className="space-y-3">
              {historyBatches.map((group) => <BatchGroup key={group[0].batch_id} jobs={group} onCancel={() => {}} cancelling={false} renderJob={(job) => <Job key={job.id} job={job} />} />)}
              {historySingles.map((job) => <Job key={job.id} job={job} />)}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
