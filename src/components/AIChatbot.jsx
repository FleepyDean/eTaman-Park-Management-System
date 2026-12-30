import React, { useEffect, useRef, useState } from 'react';
import { Bot, X, Send, Sparkles, Languages, ShieldCheck, MapPin } from 'lucide-react';
import { apiJson } from '../api';

const copy = {
  en: {
    publicTitle: 'eTaman Park Assistant', publicSub: 'Ask about parks and recorded facilities.',
    adminTitle: 'eTaman Import Assistant', adminSub: 'Ask about your uploaded park data and import issues.',
    placeholder: 'Ask a question...', send: 'Send', thinking: 'Analysing...',
    greetingPublic: 'Hello! I can help you find park information, facilities, districts and PBT details from eTaman records.',
    greetingAdmin: 'Hello! Upload a park Excel/CSV file first, then ask me to explain its parsing results and data issues.',
    noImport: 'No recent import analysis is available yet. Upload a file using the Import button first.',
    publicHints: ['Find parks in Johor Bahru', 'Does Taman Merdeka have a playground?', 'Which facilities are recorded?', 'Tell me about this park'],
    adminHints: ['Analyse my uploaded file', 'Explain the import errors', 'Which fields need attention?', 'How can I fix the data?'],
    failed: 'I could not get an AI response. Please check the backend AI setup and try again.',
  },
  ms: {
    publicTitle: 'Pembantu Maklumat Taman eTaman', publicSub: 'Tanya tentang taman dan kemudahan yang direkodkan.',
    adminTitle: 'Pembantu Import eTaman', adminSub: 'Tanya tentang data taman yang dimuat naik dan isu import.',
    placeholder: 'Taip soalan anda...', send: 'Hantar', thinking: 'Sedang menganalisis...',
    greetingPublic: 'Hai! Saya boleh membantu mencari maklumat taman, kemudahan, daerah dan PBT berdasarkan rekod eTaman.',
    greetingAdmin: 'Hai! Muat naik fail Excel/CSV taman dahulu, kemudian tanya saya tentang hasil bacaan dan isu data.',
    noImport: 'Tiada analisis import terkini. Muat naik fail melalui butang Import terlebih dahulu.',
    publicHints: ['Senaraikan taman di Johor Bahru', 'Adakah Taman Merdeka ada taman permainan?', 'Apakah kemudahan yang direkodkan?', 'Terangkan tentang taman ini'],
    adminHints: ['Analisis fail yang dimuat naik', 'Terangkan ralat import', 'Medan mana perlu diperiksa?', 'Bagaimana membetulkan data?'],
    failed: 'Saya tidak dapat menerima jawapan AI. Sila semak tetapan AI backend dan cuba lagi.',
  },
};

export default function AIChatbot({ userRole, importContext }) {
  const isAdminInterface = userRole === 'JLNJ_ADMIN' || userRole === 'PBT';
  const [open, setOpen] = useState(false);
  const [language, setLanguage] = useState('ms');
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState([]);
  const scrollRef = useRef(null);
  const t = copy[language];

  useEffect(() => {
    setMessages([{ role: 'assistant', content: isAdminInterface ? t.greetingAdmin : t.greetingPublic }]);
  }, [isAdminInterface, language]);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages, busy, open]);

  const send = async (raw) => {
    const question = String(raw || '').trim();
    if (!question || busy) return;
    const next = [...messages, { role: 'user', content: question }];
    setMessages(next);
    setInput('');
    setBusy(true);
    try {
      const history = next.slice(-8).map(({ role, content }) => ({ role, content }));
      const result = await apiJson(isAdminInterface ? '/api/ai/admin-chat/' : '/api/ai/public-chat/', {
        method: 'POST',
        json: { message: question, language, history, import_context: isAdminInterface ? (importContext || {}) : undefined },
      });
      setMessages((prev) => [...prev, { role: 'assistant', content: result.answer || t.failed }]);
    } catch (error) {
      setMessages((prev) => [...prev, { role: 'assistant', content: `${t.failed}\n${error.message}` }]);
    } finally {
      setBusy(false);
    }
  };

  const hints = isAdminInterface ? t.adminHints : t.publicHints;
  return (
    <div className="fixed bottom-6 right-6 z-[70] flex flex-col items-end gap-2 text-slate-900">
      {open && <section className="flex w-[min(92vw,430px)] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <header className={`flex items-center justify-between px-4 py-3 text-white ${isAdminInterface ? 'bg-slate-800' : 'bg-blue-700'}`}>
          <div className="flex items-center gap-2.5">
            <span className="rounded-full bg-white/15 p-2"><Bot size={19}/></span>
            <div><h3 className="text-sm font-semibold">{isAdminInterface ? t.adminTitle : t.publicTitle}</h3><p className="text-[11px] text-white/75">{isAdminInterface ? t.adminSub : t.publicSub}</p></div>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" title="Switch language" onClick={() => setLanguage(v => v === 'ms' ? 'en' : 'ms')} className="flex items-center gap-1 rounded-lg bg-white/15 px-2 py-1 text-xs"><Languages size={14}/>{language.toUpperCase()}</button>
            <button type="button" aria-label="Close chatbot" onClick={() => setOpen(false)} className="rounded-full p-1.5 hover:bg-white/15"><X size={19}/></button>
          </div>
        </header>
        {isAdminInterface && <div className="flex items-center gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2 text-xs text-slate-600"><ShieldCheck size={15}/>{importContext?.file_name ? `Import context: ${importContext.file_name}` : t.noImport}</div>}
        <div ref={scrollRef} className="flex max-h-[min(58vh,480px)] min-h-[260px] flex-col gap-3 overflow-y-auto bg-slate-50 p-4">
          {messages.map((message, index) => <div key={index} className={`max-w-[92%] whitespace-pre-wrap rounded-2xl px-3.5 py-3 text-sm leading-6 ${message.role === 'user' ? 'self-end bg-blue-700 text-white' : 'self-start border border-slate-200 bg-white text-slate-800'}`}>{message.content}</div>)}
          {busy && <div className="self-start rounded-2xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-500">{t.thinking}</div>}
        </div>
        <div className="border-t border-slate-200 bg-white p-3">
          <div className="mb-2 flex flex-wrap gap-1.5">{hints.map(hint => <button key={hint} type="button" disabled={busy} onClick={() => send(hint)} className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] text-slate-600 hover:border-blue-300 hover:bg-blue-50">{hint}</button>)}</div>
          <form onSubmit={e => { e.preventDefault(); send(input); }} className="flex gap-2">
            <input value={input} onChange={e => setInput(e.target.value)} placeholder={t.placeholder} maxLength={3000} disabled={busy} className="min-w-0 flex-1 rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100" />
            <button type="submit" disabled={busy || !input.trim()} className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 px-3.5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50"><Send size={15}/>{t.send}</button>
          </form>
          <p className="mt-2 text-[10px] text-slate-400">{isAdminInterface ? 'AI suggestions do not change or import records automatically.' : 'Answers are based on information recorded in eTaman.'}</p>
        </div>
      </section>}
      <button type="button" onClick={() => setOpen(v => !v)} aria-label="Open eTaman AI assistant" className={`inline-flex items-center gap-2 rounded-full px-4 py-3 text-sm font-semibold text-white shadow-xl ${isAdminInterface ? 'bg-slate-800 hover:bg-slate-900' : 'bg-blue-600 hover:bg-blue-700'}`}>
        {isAdminInterface ? <ShieldCheck size={19}/> : <MapPin size={19}/>}<span>{isAdminInterface ? 'AI Import Assistant' : 'AI Park Assistant'}</span><Sparkles size={15}/>
      </button>
    </div>
  );
}
