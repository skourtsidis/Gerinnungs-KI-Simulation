import { useStore } from '../store';
import { PageHeader } from './Layout';
import { Button, Callout, Card, Stat } from './ui';
import { DIAGNOSES } from '../data/diagnoses';
import { LAB_PARAMETERS } from '../data/labParameters';

const STAGES = [
  { n: 1, t: 'Ingestion & Schema-Validierung', d: 'JSON-Schema, Data Contract, fall_id-Join', tech: 'pydantic / JSON-Schema' },
  { n: 2, t: 'Bereinigung & Normalisierung', d: 'Synonyme, Einheiten, Freitext-Parsing, Zensierung', tech: 'Regeln + LLM-Parser (strukturierter Output)' },
  { n: 3, t: 'Feature-Engineering', d: 'Letzter Wert, Trend, Diskretisierung, Missingness', tech: 'pandas / Feature Store' },
  { n: 4, t: 'Retrieval ähnlicher Fälle', d: 'k-NN über Merkmalsvektor / Embeddings', tech: 'pgvector / FAISS' },
  { n: 5, t: 'Leitlinien-Regeln (Guardrails)', d: 'Bestätigungs-/Ausschlusskriterien, Kontextwarnungen', tech: 'Regel-Engine (auditierbar)' },
  { n: 6, t: 'Multi-Label-Klassifikator', d: 'Wahrscheinlichkeit pro Diagnose + Kalibrierung', tech: 'LightGBM / NB (Sim.) + Temperature Scaling' },
  { n: 7, t: 'Evidenzfusion & Entscheidung', d: 'Schwellen, Widerspruchsauflösung, Sicherheitsstufe', tech: 'deterministische Logik' },
  { n: 8, t: 'Befundgenerierung (LLM-Agent)', d: 'Deutscher Fachtext aus validierten Kandidaten', tech: 'Frontier-LLM-API (konfigurierbar)' },
  { n: 9, t: 'Verifikations-Agent', d: 'Halluzinations-/Konsistenzprüfung', tech: 'LLM-as-a-Judge' },
  { n: 10, t: 'Routing & Human-in-the-Loop', d: 'Priorisierte Arztprüfung, Feedback, Monitoring', tech: 'Befundsystem / MLOps' },
];

export function Uebersicht() {
  const { setPage, dataset, training } = useStore();
  return (
    <div className="space-y-6">
      <PageHeader title="Automatisierte Erstellung von Gerinnungsdiagnosen – End-to-End-Simulation" lead="Diese Anwendung simuliert den vollständigen Weg von den Rohdaten (Anamnese-JSON, Labordaten-JSON) über Bereinigung, Training eines Multi-Label-Modells, Zugriff auf Frontier-LLM-Agenten bis zum produktiven Betrieb mit ärztlicher Freigabe. Alle Daten sind synthetisch; alle LLM-Aufrufe werden simuliert, aber vollständig protokolliert (Prompt, Antwort, Token, Latenz, Kosten)." />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Laborparameter im Katalog" value={String(LAB_PARAMETERS.length)} hint="exakte deutsche Bezeichnungen" />
        <Stat label="Diagnosen im Katalog" value={String(DIAGNOSES.length)} hint="mit ICD-10-GM & Laborsignatur" />
        <Stat label="Synthetische Fälle" value={dataset.length ? String(dataset.length) : '–'} hint="realer Datensatz: ca. 20.000" />
        <Stat label="Modellstatus" value={training?.done ? 'trainiert' : training ? 'läuft' : 'untrainiert'} hint={training?.testMetrics ? `Test-Micro-F1 ${(training.testMetrics.microF1 * 100).toFixed(1)} %` : 'Training unter „2 · Training“'} />
      </div>

      <Card title="Empfohlener Ablauf der Demonstration" subtitle="Jede Seite erklärt ihren Schritt – die Reihenfolge entspricht dem End-to-End-Ansatz.">
        <ol className="grid gap-3 md:grid-cols-3">
          {[
            { p: 'daten', t: 'Rohdaten erzeugen', d: 'Synthetische Anamnese-/Labor-JSONs inkl. Datenqualitätsproblemen und „Hidden Information“.' },
            { p: 'training', t: 'Modell trainieren', d: 'Inkrementelles Lernen, Kalibrierung, Agenten-Runden (Schwellen, Prompts), Test-Evaluation.' },
            { p: 'inferenz', t: 'Neuen Fall befunden', d: 'Unbekannter Fall → 10 Pipeline-Stufen live → deutscher Befundtext mit Sicherheitsstufen.' },
          ].map((s, i) => (
            <li key={s.p} className="rounded-lg border border-slate-200 p-4">
              <div className="mb-1 text-xs font-semibold text-teal-700">Schritt {i + 1}</div>
              <div className="font-medium">{s.t}</div>
              <p className="mt-1 text-xs text-slate-500">{s.d}</p>
              <Button variant="ghost" className="mt-2 px-0" onClick={() => setPage(s.p)}>Öffnen →</Button>
            </li>
          ))}
        </ol>
      </Card>

      <Card title="Referenzarchitektur: 10 Stufen von den Rohdaten bis zum Betrieb" subtitle="Hybrid aus deterministischen Regeln (Sicherheit, Auditierbarkeit), lernendem Klassifikator (Statistik aus 20.000 Fällen) und Frontier-LLM-Agenten (Sprache, Parsing, Verifikation).">
        <div className="grid gap-2 md:grid-cols-2">
          {STAGES.map((s) => (
            <div key={s.n} className="flex gap-3 rounded-lg border border-slate-100 bg-slate-50 p-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-teal-700 text-xs font-bold text-white">{s.n}</div>
              <div className="min-w-0">
                <div className="text-sm font-medium">{s.t}</div>
                <div className="text-xs text-slate-500">{s.d}</div>
                <div className="mt-1 text-[11px] text-teal-700">{s.tech}</div>
              </div>
            </div>
          ))}
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Die wichtigsten Architekturentscheidungen (Kurzfassung)">
          <ul className="space-y-2 text-sm text-slate-700">
            <li><b>Hybrid statt „nur LLM“:</b> Das LLM formuliert, entscheidet aber nicht. Diagnoseentscheidungen kommen aus kalibriertem Klassifikator + Regeln – nachvollziehbar, testbar, auditierbar.</li>
            <li><b>Multi-Label-Klassifikation + Generierung:</b> Freitext-Diagnosen werden zunächst auf einen kontrollierten Katalog (ICD-10-GM) normalisiert („Label-Extraktion“ per LLM aus den 20.000 historischen Texten), dann als Klassifikation gelernt; erst danach erfolgt die Rückübersetzung in Fließtext.</li>
            <li><b>Sicherheitsstufen statt Scheinsicherheit:</b> „gesichert / a.e. / V.a. / DD / kein Anhalt für“ werden strikt an kalibrierte Wahrscheinlichkeit und Regelbestätigung gekoppelt.</li>
            <li><b>Hidden Information explizit modelliert:</b> Ärztliche Diagnosen beruhen teils auf Medikation, Klinik, Familienanamnese – nicht in den JSONs. Das System benennt diese Grenze im Befund, statt sie zu überspielen.</li>
            <li><b>Patientenbasierter Split & Zeitbezug:</b> Kein Leakage zwischen Train/Val/Test; nur Informationen, die zum Vorschlagszeitpunkt vorliegen.</li>
            <li><b>Human-in-the-Loop & MLOps:</b> Immer ärztliche Freigabe, Konfidenz-Routing, Feedback-Schleife, Drift-Monitoring, Versionierung (Modell, Prompt, Katalog).</li>
          </ul>
        </Card>
        <Card title="Was die Simulation absichtlich zeigt">
          <div className="space-y-3">
            <Callout tone="amber" title="Reichen die Inputs aus? – Nein, nicht vollständig.">
              Für Diagnosen wie „VKA-Therapie vs. Vitamin-K-Mangel“ oder „ASS-Effekt vs. Thrombozytopathie“ ist das Labormuster identisch; nur die (fehlende) Medikationsangabe trennt sie. Der Generator erzeugt solche Fälle gezielt → das Modell erreicht hier eine Fehlerobergrenze, die kein größeres Modell behebt. Die Kennzahl „Anteil nicht ableitbarer Diagnoseinhalte“ wird im Training ausgewiesen.
            </Callout>
            <Callout tone="blue" title="LLM-Zugriff an genau definierten Stellen">
              Stufe 2 (Freitext-Parser), Stufe 8 (Befundgenerierung), Stufe 9 (Verifikation) sowie im Training (Fehleranalyse-Agent, Prompt-Optimierungs-Agent). Anbieter/Modell sind unter „Einstellungen“ wählbar; jede Interaktion ist mit Prompt, Antwort, Token und Kosten einsehbar.
            </Callout>
          </div>
        </Card>
      </div>
    </div>
  );
}
