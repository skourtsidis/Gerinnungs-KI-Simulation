import { useMemo, useState } from 'react';
import { useStore } from '../store';
import { generateDataset, HIDDEN_LABELS } from '../sim/generator';
import { DIAG_BY_ID } from '../data/diagnoses';
import { PageHeader } from './Layout';
import { Badge, Button, Callout, Card, Collapsible, JsonView, Stat } from './ui';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';

export function Daten() {
  const { settings, dataset, setDataset, setTraining } = useStore();
  const [sel, setSel] = useState(0);
  const [busy, setBusy] = useState(false);

  const gen = () => {
    setBusy(true);
    setTimeout(() => {
      setDataset(generateDataset({ n: settings.datasetSize, seed: settings.seed, dirtiness: settings.dirtiness, hiddenInfoRate: settings.hiddenInfoRate, maxDiagnoses: 3 }));
      setTraining(null); setSel(0); setBusy(false);
    }, 30);
  };

  const stats = useMemo(() => {
    if (!dataset.length) return null;
    const diagCount: Record<string, number> = {};
    let labs = 0, freetext = 0, nullFlags = 0, multi = 0, hidden = 0, swaps = 0;
    const patients = new Set<string>();
    const split = { train: 0, val: 0, test: 0 };
    for (const c of dataset) {
      c.trueDiagnoses.forEach((d) => (diagCount[d] = (diagCount[d] ?? 0) + 1));
      labs += c.labor.laborwerte.length;
      freetext += c.labor.laborwerte.filter((l) => l.datentyp === 'freitext').length;
      nullFlags += c.labor.laborwerte.filter((l) => l.abnormal_flag === null).length;
      const names = new Set(c.labor.laborwerte.map((l) => l.laborwertname));
      if (names.size < c.labor.laborwerte.length) multi++;
      hidden += c.hiddenDiagnoses.filter((h) => !h.startsWith('swap:')).length;
      swaps += c.hiddenDiagnoses.filter((h) => h.startsWith('swap:')).length;
      patients.add(c.anamnese.patient_id);
      split[c.split]++;
    }
    const dist = Object.entries(diagCount).map(([id, n]) => ({ name: DIAG_BY_ID[id].name.slice(0, 38), n })).sort((a, b) => b.n - a.n);
    return { dist, labs, freetext, nullFlags, multi, hidden, swaps, patients: patients.size, split, avgLabs: labs / dataset.length };
  }, [dataset]);

  const c = dataset[sel];

  return (
    <div className="space-y-6">
      <PageHeader title="1 · Rohdaten: Anamnese-JSON & Labordaten-JSON" lead="Der Generator erzeugt synthetische Fälle nach dem in der Aufgabenstellung beschriebenen Schema. Er bildet reale Probleme bewusst nach: variable Anzahl gemessener Parameter, Mehrfachmessungen pro Laborwert, Freitextwerte in numerischen Feldern, Namens- und Einheitenvarianten, fehlende Abnormal-Flags, Mehrfachfälle pro Patient – und ärztliche Diagnosen, die auf Informationen außerhalb der JSONs beruhen (Hidden Information)." />
      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={gen} disabled={busy}>{busy ? 'Generiere …' : dataset.length ? 'Datensatz neu generieren' : `Datensatz generieren (${settings.datasetSize} Fälle)`}</Button>
        <span className="text-xs text-slate-500">Seed {settings.seed} · Unsauberkeit {settings.dirtiness} · Hidden-Info-Rate {settings.hiddenInfoRate} (änderbar unter Einstellungen)</span>
      </div>

      {!dataset.length && <Callout tone="blue">Noch kein Datensatz vorhanden. Klicken Sie auf „Datensatz generieren“. In der realen Aufgabe wären dies ca. 20.000 historische Fälle mit ärztlich erstellten Diagnosen.</Callout>}

      {stats && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="Fälle / Patienten" value={`${dataset.length} / ${stats.patients}`} hint="Mehrfachfälle → patientenbasierter Split" />
            <Stat label="Split train / val / test" value={`${stats.split.train} / ${stats.split.val} / ${stats.split.test}`} hint="70 / 15 / 15 nach Patient" />
            <Stat label="Ø Laborwerte je Fall" value={stats.avgLabs.toFixed(1)} hint={`${stats.labs} Messungen gesamt`} />
            <Stat label="Freitext-Messwerte" value={`${((stats.freetext / stats.labs) * 100).toFixed(1)} %`} hint={`${stats.nullFlags} fehlende Abnormal-Flags`} />
          </div>
          <div className="grid gap-4 lg:grid-cols-3">
            <Card title="Diagnoseverteilung (Zielvariable, normalisiert)" subtitle="Long-Tail: seltene Diagnosen haben wenige Beispiele → Regeln + Few-Shot nötig." className="lg:col-span-2">
              <div className="h-80">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={stats.dist} layout="vertical" margin={{ left: 10, right: 20 }}>
                    <XAxis type="number" tick={{ fontSize: 10 }} />
                    <YAxis type="category" dataKey="name" width={230} tick={{ fontSize: 10 }} interval={0} />
                    <Tooltip />
                    <Bar dataKey="n" fill="#0f766e" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
            <Card title="Hidden Information im Datensatz" subtitle="Warum das Modell nie 100 % erreichen kann">
              <div className="space-y-3 text-sm">
                <div className="flex justify-between"><span>Diagnosezusätze ohne Datengrundlage</span><b>{stats.hidden}</b></div>
                <div className="flex justify-between"><span>Label-Swaps durch Medikationswissen</span><b>{stats.swaps}</b></div>
                <div className="flex justify-between"><span>Fälle mit Mehrfachmessungen</span><b>{stats.multi}</b></div>
                <p className="text-xs text-slate-500">Beispiele: „unter ASS 100 mg“, „Z.n. TVT“, „bestehende Schwangerschaft“ – der Arzt kennt sie aus Akte/Gespräch, das Modell nicht. Ein Label-Swap bedeutet: identisches Labormuster, aber der Arzt kodiert z. B. „VKA-Therapie“ statt „Vitamin-K-Mangel“, weil er die Medikation kennt.</p>
              </div>
            </Card>
          </div>

          <Card title="Fall-Browser" subtitle="Rohdaten eines Falls exakt im Eingabeformat – inklusive Datenqualitätsproblemen." right={
            <div className="flex items-center gap-2 text-xs">
              <Button variant="secondary" onClick={() => setSel(Math.max(0, sel - 1))}>←</Button>
              <input type="number" className="w-24 rounded border border-slate-300 px-2 py-1 text-sm" value={sel + 1} min={1} max={dataset.length} onChange={(e) => setSel(Math.min(dataset.length - 1, Math.max(0, Number(e.target.value) - 1)))} />
              <span className="text-slate-500">/ {dataset.length}</span>
              <Button variant="secondary" onClick={() => setSel(Math.min(dataset.length - 1, sel + 1))}>→</Button>
            </div>
          }>
            {c && (
              <div className="grid gap-4 lg:grid-cols-2">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2"><Badge tone="blue">{c.id}</Badge><Badge>{c.anamnese.patient_id}</Badge><Badge tone="violet">Split: {c.split}</Badge></div>
                  <div><div className="mb-1 text-xs font-semibold text-slate-600">Anamnese-JSON</div><JsonView data={c.anamnese} maxHeight={160} /></div>
                  <div><div className="mb-1 text-xs font-semibold text-slate-600">Labordaten-JSON ({c.labor.laborwerte.length} Messungen)</div><JsonView data={c.labor} maxHeight={360} /></div>
                </div>
                <div className="space-y-3">
                  <div>
                    <div className="mb-1 text-xs font-semibold text-slate-600">Zielvariable: ärztlich erstellte Diagnose (Freitext)</div>
                    <pre className="whitespace-pre-wrap rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs leading-relaxed text-emerald-950">{c.physicianText}</pre>
                  </div>
                  <Collapsible title="Ground Truth der Simulation (in Realität unbekannt)" defaultOpen>
                    <div className="space-y-2 text-xs">
                      <div><b>Aus den Daten ableitbare Diagnosen:</b> {c.trueDiagnoses.map((d) => DIAG_BY_ID[d].name).join('; ')}</div>
                      {c.hiddenDiagnoses.length > 0 && (
                        <div className="rounded bg-amber-50 p-2 text-amber-900"><b>Hidden Information:</b> {c.hiddenDiagnoses.map((h) => h.startsWith('swap:') ? `Label-Swap (${h.replace('swap:', '').split('->').map((x) => DIAG_BY_ID[x]?.name.slice(0, 30)).join(' → ')}) durch Medikationswissen` : HIDDEN_LABELS[h]).join('; ')}</div>
                      )}
                      <div className="text-slate-500">Datenqualität: {c.labor.laborwerte.filter((l) => l.datentyp === 'freitext').length} Freitextwerte, {c.labor.laborwerte.filter((l) => l.abnormal_flag === null).length} fehlende Flags, {new Set(c.labor.laborwerte.map((l) => l.laborwertname)).size} verschiedene Parameter.</div>
                    </div>
                  </Collapsible>
                </div>
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
