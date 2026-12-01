import { useStore } from '../store';
import { PROVIDERS } from '../sim/llm';
import { PageHeader } from './Layout';
import { Callout, Card, Field, inputCls } from './ui';
import type { Provider } from '../sim/types';

export function Einstellungen() {
  const { settings, setSettings } = useStore();
  const prov = PROVIDERS.find((p) => p.id === settings.llm.provider)!;
  return (
    <div className="space-y-6">
      <PageHeader title="Einstellungen – Frontier-LLM-API & Simulation" lead="Hier wird konfiguriert, welches Frontier-Modell die Pipeline an den vorgesehenen Stellen aufruft. In der Produktion stünde hier ein API-Schlüssel (Secret-Store), Endpunkt, Datenresidenz-Region und Rate-Limits. In der Simulation sind alle Aufrufe emuliert – Token, Latenz und Kosten werden nach Anbieterprofil geschätzt." />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="LLM-Anbieter & Modell">
          <div className="space-y-3">
            <Field label="Anbieter">
              <select className={inputCls} value={settings.llm.provider} onChange={(e) => { const p = PROVIDERS.find((x) => x.id === (e.target.value as Provider))!; setSettings({ llm: { ...settings.llm, provider: p.id, model: p.models[0] } }); }}>
                {PROVIDERS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
              </select>
            </Field>
            <Field label="Modell">
              <select className={inputCls} value={settings.llm.model} onChange={(e) => setSettings({ llm: { ...settings.llm, model: e.target.value } })}>
                {prov.models.map((m) => <option key={m}>{m}</option>)}
              </select>
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Temperatur" hint="niedrig = reproduzierbar (empfohlen 0–0,2)">
                <input type="number" step="0.1" min={0} max={1} className={inputCls} value={settings.llm.temperature} onChange={(e) => setSettings({ llm: { ...settings.llm, temperature: Number(e.target.value) } })} />
              </Field>
              <Field label="Max. Ausgabe-Token">
                <input type="number" step="100" min={200} max={4000} className={inputCls} value={settings.llm.maxTokens} onChange={(e) => setSettings({ llm: { ...settings.llm, maxTokens: Number(e.target.value) } })} />
              </Field>
            </div>
            <Field label="API-Schlüssel (simuliert)" hint="Wird in der Simulation nicht verwendet; in Produktion: Secret-Manager, nie im Code/Repo.">
              <input type="password" className={inputCls} value="sk-simuliert-••••••••••••" readOnly />
            </Field>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={settings.llm.simulateLatency} onChange={(e) => setSettings({ llm: { ...settings.llm, simulateLatency: e.target.checked } })} /> Netzwerklatenz simulieren</label>
            <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
              <div><b>Datenresidenz:</b> {prov.dataResidency}</div>
              <div><b>Preis (Größenordnung):</b> ${prov.inputPer1M}/1M Input · ${prov.outputPer1M}/1M Output</div>
              <div className="mt-1">{prov.note}</div>
            </div>
          </div>
        </Card>
        <Card title="Simulationsparameter">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Anzahl synthetischer Fälle" hint="real: ~20.000; hier skaliert für den Browser">
              <input type="number" min={200} max={6000} step={100} className={inputCls} value={settings.datasetSize} onChange={(e) => setSettings({ datasetSize: Number(e.target.value) })} />
            </Field>
            <Field label="Zufalls-Seed" hint="Reproduzierbarkeit">
              <input type="number" className={inputCls} value={settings.seed} onChange={(e) => setSettings({ seed: Number(e.target.value) })} />
            </Field>
            <Field label="Datenunsauberkeit (0–1)" hint="Freitext, Einheiten, fehlende Flags">
              <input type="number" min={0} max={1} step={0.1} className={inputCls} value={settings.dirtiness} onChange={(e) => setSettings({ dirtiness: Number(e.target.value) })} />
            </Field>
            <Field label="Hidden-Information-Rate (0–1)" hint="Anteil ärztlichen Wissens außerhalb der JSONs">
              <input type="number" min={0} max={1} step={0.1} className={inputCls} value={settings.hiddenInfoRate} onChange={(e) => setSettings({ hiddenInfoRate: Number(e.target.value) })} />
            </Field>
            <Field label="k (Retrieval-Nachbarn)">
              <input type="number" min={1} max={25} className={inputCls} value={settings.k} onChange={(e) => setSettings({ k: Number(e.target.value) })} />
            </Field>
            <Field label="Trainingsrunden (Klassifikator)">
              <input type="number" min={2} max={12} className={inputCls} value={settings.roundsClassifier} onChange={(e) => setSettings({ roundsClassifier: Number(e.target.value) })} />
            </Field>
            <Field label="Animationsgeschwindigkeit" hint="0 = ohne Wartezeiten">
              <input type="number" min={0} max={5} step={0.5} className={inputCls} value={settings.speed} onChange={(e) => setSettings({ speed: Number(e.target.value) })} />
            </Field>
          </div>
        </Card>
      </div>
      <Callout tone="amber" title="Datenschutz & Regulatorik (Produktionshinweis)">
        Patientendaten dürfen nur pseudonymisiert und auf Basis einer Auftragsverarbeitung (DSGVO Art. 28) bzw. innerhalb der EU an externe LLM-APIs übermittelt werden; bevorzugt On-Premise- oder EU-Hosting. Software, die Diagnosen vorschlägt, fällt unter die EU-MDR (Medizinprodukt, Regel 11) und den EU AI Act (Hochrisiko-System) – Dokumentation, Risikomanagement (ISO 14971), klinische Bewertung und Post-Market-Surveillance sind Teil des produktiven Betriebs.
      </Callout>
    </div>
  );
}
