import { useState } from 'react';
import { useStore } from '../store';
import { generateSingleCase, HIDDEN_LABELS } from '../sim/generator';
import { runPipeline } from '../sim/pipeline';
import { createModel } from '../sim/classifier';
import { DIAG_BY_ID } from '../data/diagnoses';
import { CERTAINTY_LEVELS } from '../data/terminology';
import type { AnamneseJSON, LabordatenJSON, PipelineResult, PipelineStep, SimCase } from '../sim/types';
import { PageHeader } from './Layout';
import { Badge, Button, Callout, Card, Collapsible, JsonView } from './ui';
import { tokenF1 } from '../sim/metrics';

const STATUS_TONE: Record<PipelineStep['status'], 'slate' | 'green' | 'amber' | 'red' | 'blue'> = { pending: 'slate', running: 'blue', done: 'green', warning: 'amber', error: 'red' };
const STATUS_LABEL: Record<PipelineStep['status'], string> = { pending: 'wartet', running: 'läuft', done: 'ok', warning: 'Hinweis', error: 'Fehler' };

export function Inferenz() {
  const { settings, training, setPage } = useStore();
  const [seed, setSeed] = useState(90001);
  const [c, setC] = useState<SimCase | null>(null);
  const [anamText, setAnamText] = useState('');
  const [labText, setLabText] = useState('');
  const [steps, setSteps] = useState<PipelineStep[]>([]);
  const [result, setResult] = useState<PipelineResult | null>(null);
  const [running, setRunning] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const newCase = () => {
    const s = seed + 1; setSeed(s);
    const nc = generateSingleCase(s, settings.dirtiness);
    nc.id = `F-NEU-${s}`; nc.anamnese.fall_id = nc.id; nc.labor.fall_id = nc.id;
    setC(nc); setAnamText(JSON.stringify(nc.anamnese, null, 2)); setLabText(JSON.stringify(nc.labor, null, 2)); setResult(null); setSteps([]); setErr(null);
  };

  const run = async () => {
    setErr(null);
    let a: AnamneseJSON; let l: LabordatenJSON;
    try { a = JSON.parse(anamText); l = JSON.parse(labText); } catch (e) { setErr('JSON ungültig: ' + (e as Error).message); return; }
    setRunning(true); setResult(null); setSteps([]);
    const model = training?.model ?? createModel();
    const r = await runPipeline(a, l, model, training?.index ?? null, { llm: settings.llm, k: settings.k, promptVersion: training?.promptVersion ?? 1, speed: settings.speed, onStep: setSteps });
    setResult(r); setRunning(false);
  };

  return (
    <div className="space-y-6">
      <PageHeader title="3 · Inferenz: unbekannter Fall → Befundvorschlag" lead="Ein neuer, dem Modell unbekannter Fall durchläuft live alle zehn Pipeline-Stufen. Jede Stufe zeigt, was sie tut, warum, welches Zwischenergebnis entsteht und – wo zutreffend – den vollständigen Aufruf an das Frontier-LLM. Am Ende steht ein deutscher Befundtext mit Diagnosesicherheitsstufen, Einschränkungen und Empfehlung, der zur ärztlichen Freigabe geroutet wird." />

      {!training?.done && <Callout tone="amber">Das Modell ist noch nicht trainiert – die Pipeline läuft dann nur mit Regeln und Prior-Wahrscheinlichkeiten. Für aussagekräftige Ergebnisse zuerst <Button variant="ghost" onClick={() => setPage('training')}>Training durchführen →</Button></Callout>}

      <div className="flex flex-wrap items-center gap-3">
        <Button variant="secondary" onClick={newCase}>Neuen unbekannten Fall erzeugen</Button>
        <Button onClick={run} disabled={!anamText || running}>{running ? 'Pipeline läuft …' : 'Pipeline ausführen'}</Button>
        <span className="text-xs text-slate-500">Die JSON-Felder sind editierbar – ändern Sie Werte, um das Verhalten zu testen.</span>
      </div>
      {err && <Callout tone="red">{err}</Callout>}

      {c && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card title="Anamnese-JSON (Eingabe)"><textarea className="h-44 w-full rounded-lg bg-slate-900 p-3 font-mono text-[11px] text-slate-100" value={anamText} onChange={(e) => setAnamText(e.target.value)} /></Card>
          <Card title="Labordaten-JSON (Eingabe)"><textarea className="h-44 w-full rounded-lg bg-slate-900 p-3 font-mono text-[11px] text-slate-100" value={labText} onChange={(e) => setLabText(e.target.value)} /></Card>
        </div>
      )}

      {steps.length > 0 && (
        <Card title="Pipeline-Ablauf" subtitle="Stufen mit Erläuterung, Zwischenergebnis und ggf. LLM-Interaktion.">
          <ol className="space-y-2">
            {steps.map((s) => (
              <li key={s.id}>
                <Collapsible key={`${s.id}-${s.status}`} defaultOpen={s.status === 'warning' || s.status === 'error' || !!s.llmCall} title={<span className="flex items-center gap-2"><span className={`h-2 w-2 rounded-full ${s.status === 'running' ? 'animate-pulse bg-sky-500' : s.status === 'done' ? 'bg-emerald-500' : s.status === 'warning' ? 'bg-amber-500' : s.status === 'error' ? 'bg-rose-500' : 'bg-slate-300'}`} />{s.title}</span>} badge={<><Badge tone={STATUS_TONE[s.status]}>{STATUS_LABEL[s.status]}</Badge>{s.llmCall && <Badge tone="violet">LLM</Badge>}<span className="text-[11px] text-slate-400">{s.durationMs} ms</span></>}>
                  <p className="mb-3 text-xs leading-relaxed text-slate-600">{s.description}</p>
                  {s.warnings.length > 0 && <div className="mb-3 space-y-1">{s.warnings.map((w, i) => <div key={i} className="rounded bg-amber-50 px-2 py-1 text-[11px] text-amber-900">⚠ {w}</div>)}</div>}
                  {s.llmCall && (
                    <div className="mb-3 rounded-lg border border-violet-200 bg-violet-50 p-3">
                      <div className="mb-2 flex flex-wrap items-center gap-2 text-[11px] text-violet-900"><b>API-Aufruf:</b> {s.llmCall.provider} / {s.llmCall.model} · Aufgabe: {s.llmCall.task} · {s.llmCall.promptTokens} Prompt- + {s.llmCall.completionTokens} Ausgabe-Token · {s.llmCall.latencyMs} ms · ${s.llmCall.costUSD.toFixed(5)}</div>
                      <div className="grid gap-2 md:grid-cols-2">
                        <div><div className="text-[10px] font-semibold text-violet-700">PROMPT</div><JsonView data={s.llmCall.promptPreview} maxHeight={200} /></div>
                        <div><div className="text-[10px] font-semibold text-violet-700">ANTWORT</div><JsonView data={s.llmCall.responsePreview} maxHeight={200} /></div>
                      </div>
                    </div>
                  )}
                  {s.output !== undefined && <div><div className="mb-1 text-[10px] font-semibold text-slate-500">ZWISCHENERGEBNIS</div><JsonView data={s.output} maxHeight={240} /></div>}
                </Collapsible>
              </li>
            ))}
          </ol>
        </Card>
      )}

      {result && (
        <>
          <div className="grid gap-4 lg:grid-cols-5">
            <Card title="Befundvorschlag (Ausgabe in ärztlicher Fachsprache)" className="lg:col-span-3" right={<Badge tone={result.reviewReasons.length ? 'amber' : 'green'}>{result.reviewReasons.length ? 'Priorisierte Arztprüfung' : 'Standard-Freigabe'}</Badge>}>
              <pre className="whitespace-pre-wrap rounded-lg border border-teal-200 bg-teal-50 p-4 text-[13px] leading-relaxed text-slate-900">{result.finalText}</pre>
              {result.reviewReasons.length > 0 && <div className="mt-3 text-xs text-amber-900"><b>Gründe für Priorisierung:</b> {result.reviewReasons.join(' · ')}</div>}
              <div className="mt-3 flex flex-wrap gap-2">
                <Button variant="secondary">✓ Ärztlich freigeben (Feedback: korrekt)</Button>
                <Button variant="secondary">✎ Korrigieren & freigeben (Feedback: Korrektur)</Button>
                <Button variant="ghost">✗ Verwerfen</Button>
              </div>
              <p className="mt-2 text-[11px] text-slate-500">Jede ärztliche Aktion wird als Feedback-Datensatz gespeichert (Active Learning, Drift-Monitoring, Audit-Trail). Kosten dieses Falls: ${result.totalCostUSD.toFixed(5)} · LLM-Latenz {result.totalLatencyMs} ms.</p>
            </Card>
            <Card title="Kandidaten & Konfidenz" className="lg:col-span-2" subtitle="Kalibrierte Wahrscheinlichkeit, Regelbestätigung, Sicherheitsstufe.">
              <div className="space-y-2">
                {result.candidates.filter((k) => k.pCal >= 0.08 || result.predictedIds.includes(k.id)).slice(0, 10).map((k) => {
                  const lvl = CERTAINTY_LEVELS.find((l) => l.code === k.certaintyCode);
                  const pred = result.predictedIds.includes(k.id);
                  return (
                    <div key={k.id} className={`rounded-lg border p-2 ${pred ? 'border-teal-300 bg-teal-50/40' : 'border-slate-200'}`}>
                      <div className="flex items-start justify-between gap-2 text-xs">
                        <span className={pred ? 'font-medium' : 'text-slate-600'}>{k.name}</span>
                        <span className="shrink-0 font-mono">{(k.pCal * 100).toFixed(0)} %</span>
                      </div>
                      <div className="mt-1 h-1.5 w-full rounded bg-slate-100"><div className={`h-1.5 rounded ${pred ? 'bg-teal-600' : 'bg-slate-400'}`} style={{ width: `${k.pCal * 100}%` }} /></div>
                      <div className="mt-1 flex flex-wrap gap-1">
                        {pred && <Badge tone="green">{lvl?.label ?? k.certaintyCode}</Badge>}
                        {k.ruleConfirmed && <Badge tone="blue">Regel bestätigt</Badge>}
                        {k.retrievalSupport > 0.3 && <Badge tone="violet">Retrieval {(k.retrievalSupport * 100).toFixed(0)} %</Badge>}
                        {k.severity && <Badge>{k.severity}</Badge>}
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          </div>

          {c && (
            <Card title="Vergleich mit der (simulierten) ärztlichen Referenz" subtitle="In der Realität entsteht diese Referenz erst nach der ärztlichen Prüfung – hier dient sie der Veranschaulichung.">
              <div className="grid gap-4 lg:grid-cols-2">
                <div>
                  <div className="mb-1 text-xs font-semibold text-slate-600">Ärztlicher Referenztext</div>
                  <pre className="whitespace-pre-wrap rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs leading-relaxed">{c.physicianText}</pre>
                </div>
                <div className="space-y-2 text-xs">
                  <div><b>Referenz-Diagnosen:</b> {c.trueDiagnoses.map((d) => DIAG_BY_ID[d].name).join('; ')}</div>
                  <div><b>Vorgeschlagen:</b> {result.predictedIds.map((d) => DIAG_BY_ID[d].name).join('; ')}</div>
                  <div><b>Label-Übereinstimmung:</b> {c.trueDiagnoses.filter((d) => result.predictedIds.includes(d)).length} / {c.trueDiagnoses.length} getroffen, {result.predictedIds.filter((d) => !c.trueDiagnoses.includes(d)).length} zusätzlich</div>
                  <div><b>Text-Ähnlichkeit (Token-F1):</b> {(tokenF1(c.physicianText, result.finalText) * 100).toFixed(1)} %</div>
                  {c.hiddenDiagnoses.length > 0 && <div className="rounded bg-amber-50 p-2 text-amber-900"><b>Nicht ableitbar (Hidden Information):</b> {c.hiddenDiagnoses.map((h) => h.startsWith('swap:') ? `Label-Swap durch Medikationswissen (${h.replace('swap:', '')})` : HIDDEN_LABELS[h]).join('; ')} – diese Inhalte kann kein Modell aus den JSONs vorhersagen.</div>}
                </div>
              </div>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
