import type { ReactNode } from 'react';
import { useStore } from '../store';
import { cn } from '../utils/cn';

export const NAV: { id: string; label: string; group: string; icon: string }[] = [
  { id: 'uebersicht', label: 'Übersicht & Architektur', group: 'System', icon: '◈' },
  { id: 'einstellungen', label: 'Einstellungen (LLM-API)', group: 'System', icon: '⚙' },
  { id: 'daten', label: '1 · Rohdaten & Generierung', group: 'Pipeline', icon: '▤' },
  { id: 'training', label: '2 · Training & Evaluation', group: 'Pipeline', icon: '↗' },
  { id: 'inferenz', label: '3 · Inferenz (neuer Fall)', group: 'Pipeline', icon: '▶' },
  { id: 'labor', label: 'Laborparameter-Katalog', group: 'Wissensbasis', icon: '⚗' },
  { id: 'terminologie', label: 'Diagnose-Terminologie', group: 'Wissensbasis', icon: '¶' },
  { id: 'design', label: 'End-to-End-Designdokument', group: 'Dokumentation', icon: '≡' },
  { id: 'prompt', label: 'Prompt (EN) für Code-Modell', group: 'Dokumentation', icon: '❯' },
  { id: 'github', label: 'GitHub & README', group: 'Dokumentation', icon: '⌥' },
];

export function Layout({ children }: { children: ReactNode }) {
  const { page, setPage, training, dataset } = useStore();
  const groups = Array.from(new Set(NAV.map((n) => n.group)));
  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-800">
      <aside className="sticky top-0 hidden h-screen w-72 shrink-0 flex-col border-r border-slate-200 bg-white lg:flex">
        <div className="border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-700 text-white">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2}><path d="M12 2v20M2 12h20" /><circle cx="12" cy="12" r="9" /></svg>
            </div>
            <div>
              <div className="text-sm font-semibold leading-tight">GerinnungsKI</div>
              <div className="text-[11px] text-slate-500">Diagnose-Assistenz · Simulation</div>
            </div>
          </div>
        </div>
        <nav className="flex-1 overflow-y-auto px-3 py-3">
          {groups.map((g) => (
            <div key={g} className="mb-3">
              <div className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">{g}</div>
              {NAV.filter((n) => n.group === g).map((n) => (
                <button key={n.id} onClick={() => setPage(n.id)} className={cn('mb-0.5 flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[13px] transition', page === n.id ? 'bg-teal-50 font-medium text-teal-800' : 'text-slate-600 hover:bg-slate-100')}>
                  <span className="w-4 text-center text-slate-400">{n.icon}</span>
                  {n.label}
                </button>
              ))}
            </div>
          ))}
        </nav>
        <div className="border-t border-slate-200 px-5 py-3 text-[11px] text-slate-500">
          <div className="flex items-center justify-between"><span>Datensatz</span><span className={cn('font-medium', dataset.length ? 'text-emerald-700' : 'text-slate-400')}>{dataset.length ? `${dataset.length} Fälle` : 'leer'}</span></div>
          <div className="flex items-center justify-between"><span>Modell</span><span className={cn('font-medium', training?.done ? 'text-emerald-700' : training ? 'text-amber-600' : 'text-slate-400')}>{training?.done ? 'trainiert' : training ? 'läuft …' : 'untrainiert'}</span></div>
        </div>
      </aside>
      <main className="min-w-0 flex-1">
        <div className="sticky top-0 z-10 flex items-center gap-2 overflow-x-auto border-b border-slate-200 bg-white px-3 py-2 lg:hidden">
          {NAV.map((n) => (
            <button key={n.id} onClick={() => setPage(n.id)} className={cn('whitespace-nowrap rounded-md px-2.5 py-1 text-xs', page === n.id ? 'bg-teal-700 text-white' : 'bg-slate-100 text-slate-600')}>{n.label}</button>
          ))}
        </div>
        <div className="mx-auto max-w-6xl px-4 py-6 lg:px-8">{children}</div>
      </main>
    </div>
  );
}

export function PageHeader({ title, lead }: { title: string; lead: string }) {
  return (
    <div className="mb-6">
      <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{title}</h1>
      <p className="mt-1 max-w-3xl text-sm leading-relaxed text-slate-600">{lead}</p>
    </div>
  );
}
