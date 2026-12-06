import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { MessageCircle, Send, Sparkles, X, RotateCcw, Loader2 } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { endpoints } from '@/lib/api';
import { readStudioAssistantContext, studioAssistantContextEventName } from '@/lib/studioAssistantContext';

export default function StudioAssistant() {
  const location = useLocation();
  const { data: settings } = useQuery({ queryKey: ['settings'], queryFn: endpoints.settings });
  const [open, setOpen] = useState(false);
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState([]);
  const [context, setContext] = useState(readStudioAssistantContext);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const ollamaSelected = settings?.ai_provider === 'ollama';

  useEffect(() => {
    const update = event => setContext(event.detail || {});
    window.addEventListener(studioAssistantContextEventName(), update);
    return () => window.removeEventListener(studioAssistantContextEventName(), update);
  }, []);

  const send = async event => {
    event.preventDefault();
    const text = question.trim();
    if (!text || busy || !ollamaSelected) return;
    const userMessage = { role: 'user', content: text };
    const history = messages.slice(-8);
    setMessages(current => [...current, userMessage]);
    setQuestion('');
    setError('');
    setBusy(true);
    try {
      const current = context.pathname === location.pathname ? context : {};
      const result = await endpoints.aiStudioAssistant({
        message: text,
        history,
        context: { page: location.pathname, ...current },
      });
      setMessages(currentMessages => [...currentMessages, { role: 'assistant', content: result.reply }]);
    } catch (failure) {
      setError(failure?.response?.data?.detail || failure.message || 'Ollama could not answer right now.');
    } finally {
      setBusy(false);
    }
  };

  return <>
    {open && <section aria-label="Ultra Studio AI assistant" className="fixed bottom-[5.25rem] right-3 z-[70] flex w-[min(26rem,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-2xl border border-violet-300/30 bg-[#11151e] shadow-2xl md:bottom-20">
      <header className="flex items-center gap-2 border-b border-white/10 bg-violet-500/10 p-3">
        <Sparkles size={17} className="text-violet-200" aria-hidden="true" />
        <div className="min-w-0 flex-1"><h2 className="text-sm font-semibold">Studio AI assistant</h2><p className="text-[11px] text-zinc-400">Local Ollama · suggestions only</p></div>
        <button type="button" aria-label="Clear assistant conversation" title="Clear conversation" onClick={() => { setMessages([]); setError(''); }} className="grid h-10 w-10 place-items-center rounded-lg border border-white/10 text-zinc-300"><RotateCcw size={15}/></button>
        <button type="button" aria-label="Close assistant" onClick={() => setOpen(false)} className="grid h-10 w-10 place-items-center rounded-lg border border-white/10 text-zinc-300"><X size={17}/></button>
      </header>
      <div className="max-h-[42dvh] min-h-36 space-y-3 overflow-y-auto p-3 text-sm md:max-h-[48dvh]">
        {!ollamaSelected && <p className="rounded-lg border border-amber-400/20 bg-amber-400/5 p-3 text-xs text-amber-100">Select Ollama in <Link className="underline" to="/settings">Settings → AI Assist</Link> to use this local assistant.</p>}
        {messages.length === 0 && <p className="text-xs leading-relaxed text-zinc-400">Ask about the current workflow, prompt selections, or how to shape an image idea. In the character builder, I can see the current compiled prompt. I won’t change settings or start a render.</p>}
        {messages.map((message, index) => <div key={`${index}-${message.role}`} className={`whitespace-pre-wrap break-words rounded-xl p-3 ${message.role === 'user' ? 'ml-5 bg-violet-500/15 text-violet-50' : 'mr-3 border border-white/10 bg-white/[0.03] text-zinc-200'}`}><span className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-zinc-500">{message.role === 'user' ? 'You' : 'Ollama'}</span>{message.content}</div>)}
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
    <button type="button" aria-label={open ? 'Close Studio AI assistant' : 'Open Studio AI assistant'} aria-expanded={open} onClick={() => setOpen(value => !value)} className="fixed bottom-[5.25rem] right-3 z-[69] inline-flex min-h-11 items-center gap-2 rounded-full border border-violet-200/40 bg-violet-300 px-4 text-sm font-semibold text-slate-950 shadow-lg md:bottom-5">
      {open ? <X size={16}/> : <MessageCircle size={16}/>} <span>AI assistant</span>
    </button>
  </>;
}
