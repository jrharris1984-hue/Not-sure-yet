import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { MessageCircle, Send, Sparkles, X, RotateCcw, Loader2 } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { endpoints } from '@/lib/api';
import { readStudioAssistantContext, studioAssistantContextEventName } from '@/lib/studioAssistantContext';

const ASSISTANT_POSITION_KEY = 'ultra-studio-assistant-position';
const ASSISTANT_POSITIONS = {
  'bottom-right': { label: 'Bottom right', button: 'right-3 bottom-[5.25rem] md:bottom-[5.5rem]', panel: 'right-3 bottom-[9rem] md:bottom-[9.25rem]' },
  'bottom-left': { label: 'Bottom left', button: 'left-3 bottom-[5.25rem] md:bottom-[5.5rem]', panel: 'left-3 bottom-[9rem] md:bottom-[9.25rem]' },
  'top-right': { label: 'Top right', button: 'right-3 top-[10rem]', panel: 'right-3 top-[14rem]' },
  'top-left': { label: 'Top left', button: 'left-3 top-[10rem]', panel: 'left-3 top-[14rem]' },
};
function readAssistantPosition(fallback = 'bottom-right') {
  try {
    const saved = window.localStorage.getItem(ASSISTANT_POSITION_KEY);
    return Object.hasOwn(ASSISTANT_POSITIONS, saved) ? saved : fallback;
  } catch { return fallback; }
}

export default function StudioAssistant() {
  const location = useLocation();
  const { data: settings } = useQuery({ queryKey: ['settings'], queryFn: endpoints.settings });
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState(() => readAssistantPosition(location.pathname.startsWith('/character') ? 'top-right' : 'bottom-right'));
  const placement = ASSISTANT_POSITIONS[position] || ASSISTANT_POSITIONS['bottom-right'];
  const changePosition = event => {
    const next = event.target.value;
    if (!Object.hasOwn(ASSISTANT_POSITIONS, next)) return;
    setPosition(next);
    try { window.localStorage.setItem(ASSISTANT_POSITION_KEY, next); } catch {}
  };
  const { data: workflows = [] } = useQuery({ queryKey: ['workflows'], queryFn: endpoints.listWorkflows, enabled: open });
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState([]);
  const [context, setContext] = useState(readStudioAssistantContext);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const ollamaSelected = settings?.ai_provider === 'ollama';
  const activeContext = context.pathname === location.pathname ? context : {};
  const contextPage = String(activeContext.page || '').toLowerCase();
  const quickPrompts = contextPage.includes('gallery') && activeContext.render_id
    ? [
      'Compare this image with its prompt and saved scene review. What clearly matched, and what appears to be missing?',
      'Explain the AI image review in plain language and suggest the smallest useful correction.',
      'Use my saved rating and notes to suggest one change for the next render of this workflow.',
    ]
    : contextPage.includes('shoot')
    ? [
      'Review my shoot setup. Do the sample shots have clear pose, camera, outfit, and scene variety?',
      'Suggest how to make this shoot feel cohesive without repeating the same background or moment.',
      'What should I check in this shoot setup before I start rendering?',
    ]
    : contextPage.includes('builder')
      ? [
        'Explain the current prompt in plain language and point out any selected details that may compete or be lost by this workflow.',
        'Check whether my outfit, coverage, pose, and camera selections are stated clearly in the current prompt. Tell me what is present or missing.',
        'Suggest one way to make the scene feel more like a coherent visual story while keeping my current selections.',
      ]
      : [
        'Explain what this screen is for and what I should do next.',
        'What should I check before I render?',
      ];

  useEffect(() => {
    const update = event => setContext(event.detail || {});
    window.addEventListener(studioAssistantContextEventName(), update);
    return () => window.removeEventListener(studioAssistantContextEventName(), update);
  }, []);

  const sendMessage = async value => {
    const text = String(value || '').trim();
    if (!text || busy || !ollamaSelected) return;
    const userMessage = { role: 'user', content: text };
    const history = messages.slice(-8);
    const workflowId = activeContext.workflow_id || workflows.find(item => item.name === activeContext.workflow)?.id || '';
    setMessages(current => [...current, userMessage]);
    setQuestion('');
    setError('');
    setBusy(true);
    try {
      const result = await endpoints.aiStudioAssistant({
        message: text,
        history,
        context: { page: location.pathname, ...activeContext, workflow_id: workflowId },
      });
      setMessages(currentMessages => [...currentMessages, {
        role: 'assistant',
        content: result.reply,
        feedbackExamples: Number(result.feedback_examples) || 0,
      }]);
    } catch (failure) {
      setError(failure?.response?.data?.detail || failure.message || 'Ollama could not answer right now.');
    } finally {
      setBusy(false);
    }
  };

  const send = event => {
    event.preventDefault();
    void sendMessage(question);
  };

  return <>
    {open && <section aria-label="Ultra Studio AI assistant" className={`fixed ${placement.panel} z-[70] flex max-h-[calc(100dvh-15rem)] w-[min(26rem,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-2xl border border-violet-300/30 bg-[#11151e] shadow-2xl`}>
      <header className="flex items-center gap-2 border-b border-white/10 bg-violet-500/10 p-3">
        <Sparkles size={17} className="text-violet-200" aria-hidden="true" />
        <div className="min-w-0 flex-1"><h2 className="text-sm font-semibold">Studio AI assistant</h2><p className="text-[11px] text-zinc-400">Local Ollama · suggestions only</p></div>
        <label className="sr-only" htmlFor="studio-assistant-position">Move AI assistant button</label>
        <select id="studio-assistant-position" aria-label="Move AI assistant button" value={position} onChange={changePosition} className="h-10 max-w-28 rounded-lg border border-white/10 bg-[#191d29] px-2 text-xs text-zinc-200">
          {Object.entries(ASSISTANT_POSITIONS).map(([key, item]) => <option key={key} value={key}>{item.label}</option>)}
        </select>
        <button type="button" aria-label="Clear assistant conversation" title="Clear conversation" onClick={() => { setMessages([]); setError(''); }} className="grid h-10 w-10 place-items-center rounded-lg border border-white/10 text-zinc-300"><RotateCcw size={15}/></button>
        <button type="button" aria-label="Close assistant" onClick={() => setOpen(false)} className="grid h-10 w-10 place-items-center rounded-lg border border-white/10 text-zinc-300"><X size={17}/></button>
      </header>
      <div className="max-h-[42dvh] min-h-36 space-y-3 overflow-y-auto p-3 text-sm md:max-h-[48dvh]">
        {!ollamaSelected && <p className="rounded-lg border border-amber-400/20 bg-amber-400/5 p-3 text-xs text-amber-100">Select Ollama in <Link className="underline" to="/settings">Settings → AI Assist</Link> to use this local assistant.</p>}
        {messages.length === 0 && <>
          <p className="text-xs leading-relaxed text-zinc-400">Ask about the current workflow, prompt selections, or how to shape an image idea. In the character builder, I can see the current compiled prompt. I won’t change settings or start a render.</p>
          <div className="space-y-2" aria-label="Suggested questions">
            {quickPrompts.map(prompt => <button key={prompt} type="button" disabled={!ollamaSelected || busy}
              onClick={() => void sendMessage(prompt)}
              className="block min-h-10 w-full rounded-lg border border-violet-300/20 bg-violet-400/[0.06] px-3 py-2 text-left text-xs leading-relaxed text-violet-100 hover:bg-violet-400/10 disabled:opacity-40">
              <Sparkles size={13} className="mr-2 inline-block align-[-2px] text-violet-300" aria-hidden="true" />{prompt}
            </button>)}
          </div>
        </>}
        {messages.map((message, index) => <div key={`${index}-${message.role}`} className={`whitespace-pre-wrap break-words rounded-xl p-3 ${message.role === 'user' ? 'ml-5 bg-violet-500/15 text-violet-50' : 'mr-3 border border-white/10 bg-white/[0.03] text-zinc-200'}`}><span className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-zinc-500">{message.role === 'user' ? 'You' : 'Ollama'}</span>{message.content}{message.feedbackExamples > 0 && <p className="mt-2 border-t border-white/10 pt-2 text-[10px] text-violet-200">Used {message.feedbackExamples} saved Gallery feedback record{message.feedbackExamples === 1 ? '' : 's'} for this workflow. This guides suggestions; it does not train Ollama.</p>}</div>)}
        {busy && <p role="status" className="flex items-center gap-2 text-xs text-cyan-200"><Loader2 size={14} className="animate-spin"/>Thinking…</p>}
        {error && <p role="alert" className="text-xs text-rose-300">{error}</p>}
      </div>
      <form onSubmit={send} className="border-t border-white/10 p-3">
        <label className="sr-only" htmlFor="studio-assistant-question">Ask Ollama</label>
        <div className="flex items-end gap-2">
          <textarea id="studio-assistant-question" value={question} onChange={event => setQuestion(event.target.value)} maxLength={3000} rows={2} disabled={!ollamaSelected || busy} placeholder="What are you trying to create?" className="min-h-11 flex-1 resize-y rounded-xl border border-white/10 bg-black/20 p-3 text-base text-zinc-100 outline-none focus:border-violet-300/50 disabled:opacity-50 md:text-sm" />
          <button type="submit" aria-label="Send question to Ollama" disabled={!question.trim() || busy || !ollamaSelected} className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-violet-300 text-slate-950 disabled:opacity-40">{busy ? <Loader2 size={17} className="animate-spin"/> : <Send size={17}/>}</button>
        </div>
        <p className="mt-2 text-[10px] text-zinc-500">Your question and active prompt context are sent to your configured local Ollama server.</p>
      </form>
    </section>}
    <button type="button" aria-label={open ? 'Close Studio AI assistant' : 'Open Studio AI assistant'} aria-expanded={open} onClick={() => setOpen(value => !value)} className={`fixed ${placement.button} z-[69] inline-flex min-h-11 items-center gap-2 rounded-full border border-violet-200/40 bg-violet-300 px-4 text-sm font-semibold text-slate-950 shadow-lg`}>
      {open ? <X size={16}/> : <MessageCircle size={16}/>} <span>AI assistant</span>
    </button>
  </>;
}
