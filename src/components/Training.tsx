import { useState } from 'react';
import { useStore } from '../store';
import { train } from '../sim/trainer';
import { PageHeader } from './Layout';
import { Badge, Button, Callout, Card, Collapsible, JsonView, Stat } from './ui';
import { LineChart, Line, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer, CartesianGrid } from 'recharts';

export function Training() {
  const { settings, dataset, training, setTraining, setPage } = useStore();
  const [running, setRunning] = useState(false);

  const start = async () => {
    setRunning(true);
    await train(dataset, { llm: settings.llm, k: settings.k, roundsClassifier: settings.roundsClassifier, onProgress: (s) => setTraining({ ...s }) });
    setRunning(false);
  };

  const chart = training?.rounds.map((r) => ({ name: `R${r.round}`, 'Micro-F1': +(r.microF1 * 100).toFixed(1), Precision: +(r.precision * 100).toFixed(1), Recall: +(r.recall * 100).toFixed(1), 'Text-Ähnlichkeit': +(r.textSim * 100).toFixed(1), 'ECE (×10)': +(r.ece * 1000).toFixed(1) })) ?? [];
  const tm = training?.testMetrics;

  return (
    <div className="space-y-6">
      <PageHeader title="2 · Training, Kalibrierung & agentengestützte Optimierung" lead="Das System lernt aus den historischen Fällen in mehreren Phasen: (A) inkrementelles Training des Multi-Label-Klassifikators mit Lernkurve, (B) Temperatur-Kalibrierung der Wahrscheinlichkeiten, (C) ein Fehleranalyse-Agent (Frontier-LLM) schlägt diagnosespezifische Entscheidungsschwellen vor, (D) ein Prompt-Optimierungs-Agent verbessert das Befund-Template anhand ärztlicher Referenztexte. Abschließend erfolgt EINE Evaluation auf dem unberührten Test-Split." />

      {!dataset.length ? (
        <Callout tone="amber">Bitte zuerst unter „1 · Rohdaten“ einen Datensatz generieren. <Button variant="ghost" onClick={() => setPage('daten')}>Zu den Rohdaten →</Button></Callout>
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          <Button onClick={start} disabled={running}>{running ? 'Training läuft …' : training?.done ? 'Training wiederholen' : 'Training starten'}</Button>
          <span className="text-xs text-slate-500">{dataset.filter((c) => c.split === 'train').length} Trainings-, {dataset.filter((c) => c.split === 'val').length} Validierungs-, {dataset.filter((c) => c.split === 'test').length} Testfälle · LLM: {settings.llm.model}</span>
        </div>
      )}

      {training && (
        <>
          <Card title="Status">
            <div className="flex items-center gap-3 text-sm">
              <span className={`h-2.5 w-2.5 rounded-full ${training.done ? 'bg-emerald-500' : 'animate-pulse bg-amber-500'}`} />
              <span>{training.status}</span>
            </div>
          </Card>

          <div className="grid gap-4 lg:grid-cols-3">
            <Card title="Lernkurve (Validierungs-Split)" subtitle="Runden 1–n: Klassifikator; danach Kalibrierung, Agenten-Schwellen, Prompt-Versionen 2 und 3." className="lg:col-span-2">
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chart} margin={{ left: -10, right: 10 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} domain={[0, 100]} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Line type="monotone" dataKey="Micro-F1" stroke="#0f766e" strokeWidth={2} dot />
                    <Line type="monotone" dataKey="Precision" stroke="#2563eb" strokeWidth={1.5} dot={false} />
                    <Line type="monotone" dataKey="Recall" stroke="#7c3aed" strokeWidth={1.5} dot={false} />
                    <Line type="monotone" dataKey="Text-Ähnlichkeit" stroke="#d97706" strokeWidth={2} dot />
                    <Line type="monotone" dataKey="ECE (×10)" stroke="#dc2626" strokeWidth={1} strokeDasharray="4 2" dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </Card>
            <Card title="Was die Metriken bedeuten">
              <ul className="space-y-2 text-xs text-slate-600">
                <li><b>Micro-F1:</b> harmonisches Mittel aus Precision und Recall über alle Diagnose-Labels – Hauptmetrik für Multi-Label.</li>
                <li><b>Precision:</b> Anteil korrekter unter den vorgeschlagenen Diagnosen (falsch-positive = Überdiagnostik).</li>
                <li><b>Recall:</b> Anteil gefundener unter den tatsächlichen Diagnosen (falsch-negative = Übersehen – klinisch meist gefährlicher).</li>
                <li><b>Text-Ähnlichkeit:</b> Token-F1 (≈ ROUGE-1) zwischen generiertem und ärztlichem Text. Obergrenze durch Hidden Information & Stilvarianz.</li>
                <li><b>ECE:</b> Expected Calibration Error – Abweichung zwischen gesagter und tatsächlicher Wahrscheinlichkeit; Basis für „V.a.“ vs. „gesichert“.</li>
              </ul>
            </Card>
          </div>

          <Card title="Trainingsprotokoll" subtitle="Jede Runde mit Phase, Datenmenge, Kennzahlen und Begründung.">
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead><tr className="border-b text-left text-slate-500"><th className="py-1 pr-3">#</th><th className="pr-3">Phase</th><th className="pr-3">n Train</th><th className="pr-3">Micro-F1</th><th className="pr-3">Prec.</th><th className="pr-3">Rec.</th><th className="pr-3">Text-Sim</th><th className="pr-3">ECE</th><th className="pr-3">LLM</th><th>Notiz</th></tr></thead>
                <tbody>
                  {training.rounds.map((r) => (
                    <tr key={r.round} className="border-b border-slate-100">
                      <td className="py-1.5 pr-3">{r.round}</td>
                      <td className="pr-3"><Badge tone={r.phase === 'Klassifikator' ? 'blue' : r.phase === 'Kalibrierung' ? 'violet' : 'amber'}>{r.phase}</Badge></td>
                      <td className="pr-3">{r.nTrain}</td><td className="pr-3 font-medium">{(r.microF1 * 100).toFixed(1)} %</td><td className="pr-3">{(r.precision * 100).toFixed(1)}</td><td className="pr-3">{(r.recall * 100).toFixed(1)}</td><td className="pr-3">{(r.textSim * 100).toFixed(1)} %</td><td className="pr-3">{r.ece.toFixed(3)}</td><td className="pr-3">{r.llmCalls ? `${r.llmCalls} ($${r.costUSD.toFixed(4)})` : '–'}</td>
                      <td className="text-slate-500">{r.note}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          {training.llmCalls.length > 0 && (
            <Card title="Protokoll der Agenten-Aufrufe im Training" subtitle="Vollständige Transparenz: Prompt, Antwort, Token, Latenz, Kosten.">
              <div className="space-y-2">
                {training.llmCalls.map((c, i) => (
                  <Collapsible key={i} title={<span>{c.task} <span className="text-slate-400">· {c.provider}/{c.model}</span></span>} badge={<Badge>{c.promptTokens}+{c.completionTokens} Tok · {c.latencyMs} ms · ${c.costUSD.toFixed(4)}</Badge>}>
                    <div className="grid gap-3 md:grid-cols-2">
                      <div><div className="mb-1 text-[11px] font-semibold text-slate-500">PROMPT</div><JsonView data={c.promptPreview} maxHeight={220} /></div>
                      <div><div className="mb-1 text-[11px] font-semibold text-slate-500">ANTWORT</div><JsonView data={c.responsePreview} maxHeight={220} /></div>
                    </div>
                  </Collapsible>
                ))}
              </div>
            </Card>
          )}

          {tm && (
            <>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                <Stat label="Test Micro-F1" value={`${(tm.microF1 * 100).toFixed(1)} %`} hint={`Macro-F1 ${(tm.macroF1 * 100).toFixed(1)} %`} />
                <Stat label="Precision / Recall" value={`${(tm.precision * 100).toFixed(0)} / ${(tm.recall * 100).toFixed(0)} %`} hint="auf Diagnose-Labels" />
                <Stat label="Exact-Match" value={`${(tm.exactMatch * 100).toFixed(1)} %`} hint="alle Labels eines Falls korrekt" />
                <Stat label="Text-Ähnlichkeit" value={`${(tm.textSim * 100).toFixed(1)} %`} hint="Token-F1 zu Arzttext" />
                <Stat label="Nicht ableitbare Inhalte" value={`${(tm.hiddenInfoMissRate * 100).toFixed(1)} %`} hint="Anteil ärztl. Diagnoseinhalte ohne Datengrundlage" />
              </div>
              <Card title="Leistung pro Diagnose (Test-Split)" subtitle="Diagnosen mit Medikationsabhängigkeit (VKA/Vitamin-K, ASS/Thrombozytopathie) zeigen die strukturelle Grenze der Inputs.">
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead><tr className="border-b text-left text-slate-500"><th className="py-1 pr-3">Diagnose</th><th className="pr-3">F1</th><th className="pr-3">Precision</th><th className="pr-3">Recall</th><th>Support</th></tr></thead>
                    <tbody>
                      {tm.perDiagnosis.filter((d) => d.support > 0).sort((a, b) => b.f1 - a.f1).map((d) => (
                        <tr key={d.id} className="border-b border-slate-100">
                          <td className="py-1 pr-3">{d.name}</td>
                          <td className="pr-3"><div className="flex items-center gap-2"><div className="h-1.5 w-24 rounded bg-slate-100"><div className="h-1.5 rounded bg-teal-600" style={{ width: `${d.f1 * 100}%` }} /></div>{(d.f1 * 100).toFixed(0)} %</div></td>
                          <td className="pr-3">{(d.precision * 100).toFixed(0)} %</td><td className="pr-3">{(d.recall * 100).toFixed(0)} %</td><td>{d.support}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
              <Callout tone="green" title="Modell einsatzbereit">Das trainierte Modell, der Retrieval-Index und Prompt-Template v{training.promptVersion} stehen nun für die Inferenz bereit. <Button variant="ghost" onClick={() => setPage('inferenz')}>Zur Inferenz →</Button></Callout>
            </>
          )}
        </>
      )}
    </div>
  );
}
