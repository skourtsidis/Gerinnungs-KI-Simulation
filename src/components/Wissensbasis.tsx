import { useMemo, useState } from 'react';
import { LAB_CATEGORIES, LAB_PARAMETERS } from '../data/labParameters';
import { DIAGNOSES } from '../data/diagnoses';
import { ABBREVIATIONS, CERTAINTY_LEVELS, PROBABILITY_WORDS, SEVERITY_SCALES, TEXT_PATTERNS } from '../data/terminology';
import { PageHeader } from './Layout';
import { Badge, Card, Collapsible, inputCls } from './ui';

export function Laborkatalog() {
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('alle');
  const list = useMemo(() => LAB_PARAMETERS.filter((p) => (cat === 'alle' || p.category === cat) && (q === '' || (p.name + p.abbr + p.note).toLowerCase().includes(q.toLowerCase()))), [q, cat]);
  return (
    <div className="space-y-6">
      <PageHeader title={`Laborparameter-Katalog (${LAB_PARAMETERS.length} Gerinnungslaborwerte)`} lead="Kontrolliertes Vokabular der Pipeline: exakte deutsche Bezeichnung, Kurzform, Einheit, typischer Referenzbereich (laborabhängig!) und klinische Bedeutung. Dient (1) dem Synonym-Mapping bei der Bereinigung, (2) der Diskretisierung im Feature-Engineering, (3) den Leitlinien-Regeln und (4) als Grounding-Wissen für das LLM. Quellen: Leistungsverzeichnisse deutscher Gerinnungszentren (z. B. COAGUMED Berlin, Labor Wisplinghoff), ISTH-SSC-Empfehlungen, Fachliteratur Hämostaseologie." />
      <div className="flex flex-wrap gap-3">
        <input className={inputCls + ' max-w-sm'} placeholder="Suche (Name, Kürzel, Bedeutung) …" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className={inputCls + ' max-w-xs'} value={cat} onChange={(e) => setCat(e.target.value)}>
          <option value="alle">Alle Kategorien</option>
          {LAB_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </select>
        <span className="self-center text-xs text-slate-500">{list.length} Parameter</span>
      </div>
      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead><tr className="border-b text-left text-slate-500"><th className="py-1 pr-3">Exakte Bezeichnung</th><th className="pr-3">Kürzel</th><th className="pr-3">Einheit</th><th className="pr-3">Referenz</th><th className="pr-3">Kategorie</th><th>Klinische Bedeutung</th></tr></thead>
            <tbody>
              {list.map((p) => (
                <tr key={p.id} className="border-b border-slate-100 align-top">
                  <td className="py-1.5 pr-3 font-medium">{p.name}</td>
                  <td className="pr-3 font-mono">{p.abbr}</td>
                  <td className="pr-3">{p.unit || '–'}</td>
                  <td className="pr-3 whitespace-nowrap">{p.kind === 'categorical' ? <span className="text-slate-500">{p.categories?.join(' / ')}</span> : `${p.low}–${p.high}`}</td>
                  <td className="pr-3"><Badge>{p.category}</Badge></td>
                  <td className="text-slate-600">{p.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

export function Terminologie() {
  return (
    <div className="space-y-6">
      <PageHeader title="Diagnose-Terminologie & Verbalisierung von Unsicherheit" lead="Ärztliche Diagnosen sind keine binären Labels: Sie tragen Sicherheitsgrade (gesichert, a.e., V.a., DD, Ausschluss, Z.n.), Schweregrade und Kontexteinschränkungen. Das System koppelt diese Sprache strikt an kalibrierte Wahrscheinlichkeiten und Regelbestätigungen – so entsteht ehrliche, prüfbare Kommunikation statt Scheinsicherheit." />

      <Card title="Diagnosesicherheitsstufen → Modellkonfidenz" subtitle="Angelehnt an die ICD-10-GM-Zusatzkennzeichen (G/V/A/Z) der ambulanten Kodierung und an Arztbrief-Konventionen.">
        <div className="grid gap-3 md:grid-cols-2">
          {CERTAINTY_LEVELS.map((c) => (
            <div key={c.code} className="rounded-lg border border-slate-200 p-3">
              <div className="flex items-center justify-between"><span className="font-medium">{c.label}</span><Badge tone="blue">{c.code}</Badge></div>
              <div className="mt-1 text-[11px] text-slate-500">Kürzel: {c.abbreviations.join(', ')}</div>
              {c.code !== 'Z' && c.code !== 'K' && <div className="text-[11px] text-teal-700">Verwendet bei p ∈ [{Math.round(c.pMin * 100)} %, {Math.round(c.pMax * 100)} %){c.code === 'G' ? ' UND Regelbestätigung' : ''}</div>}
              <div className="mt-1 text-xs"><b>Formulierungen:</b> {c.phrases.join(' · ')}</div>
              <p className="mt-1 text-xs text-slate-600">{c.erklaerung}</p>
            </div>
          ))}
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Verbale Wahrscheinlichkeit (Kalibrierungsskala)" subtitle="Konsistente Zuordnung Wort ↔ Zahl (nach Sherman Kent / IPCC, adaptiert).">
          <table className="w-full text-xs">
            <thead><tr className="border-b text-left text-slate-500"><th className="py-1">Spanne</th><th>Formulierungen</th></tr></thead>
            <tbody>{PROBABILITY_WORDS.map((w) => <tr key={w.range} className="border-b border-slate-100"><td className="py-1 font-mono">{w.range}</td><td>{w.words.join(' · ')}</td></tr>)}</tbody>
          </table>
        </Card>
        <Card title="Schweregrade & Klassifikationen">
          <div className="space-y-2">
            {SEVERITY_SCALES.map((s) => (
              <div key={s.diagnosis} className="text-xs"><b>{s.diagnosis}:</b> {s.scale.join(' · ')}</div>
            ))}
          </div>
        </Card>
      </div>

      <Card title="Abkürzungen & Fachbegriffe" subtitle="Für Parser, Prompt-Glossar und Nutzerverständnis.">
        <div className="grid gap-x-6 gap-y-1 text-xs md:grid-cols-2">
          {ABBREVIATIONS.map((a) => <div key={a.abbr} className="flex gap-2 border-b border-slate-100 py-1"><span className="w-24 shrink-0 font-mono font-medium">{a.abbr}</span><span><b>{a.long}</b> <span className="text-slate-500">– {a.alltag}</span></span></div>)}
        </div>
      </Card>

      <Card title="Diagnosekatalog (kontrolliertes Vokabular der Zielvariable)" subtitle="Jede Diagnose mit ICD-10-GM, Differenzialdiagnosen, typischer Hidden-Information-Abhängigkeit und Standardempfehlung.">
        <div className="space-y-2">
          {DIAGNOSES.map((d) => (
            <Collapsible key={d.id} title={<span>{d.name} <span className="text-slate-400">· {d.icd10}</span></span>} badge={<><Badge>{d.group}</Badge><Badge tone={d.hiddenInfoDependency >= 0.5 ? 'amber' : 'slate'}>Hidden-Info {Math.round(d.hiddenInfoDependency * 100)} %</Badge></>}>
              <div className="space-y-1 text-xs">
                <div><b>Laborsignatur:</b> {d.signature.length ? d.signature.filter((s) => s.effect !== 'normal').map((s) => `${s.lab} ${s.effect === 'low' || s.effect === 'verylow' ? '↓' : '↑'}${s.cat ? ` (${s.cat})` : ''}`).join(', ') || 'Normalwerte als Ausschluss' : 'alle Parameter normwertig'}</div>
                <div><b>Differenzialdiagnosen:</b> {d.differential.join('; ')}</div>
                <div className="text-amber-900"><b>Fehlende Information:</b> {d.hiddenInfoHint}</div>
                <div><b>Empfehlung:</b> {d.empfehlung}</div>
              </div>
            </Collapsible>
          ))}
        </div>
      </Card>

      <Card title="Satzbausteine der Befundsprache">
        <div className="grid gap-3 text-xs md:grid-cols-2">
          <div><b>Einleitungen:</b> {TEXT_PATTERNS.befundEinleitung.join(' / ')}</div>
          <div><b>Laborbeschreibung:</b> ↑ {TEXT_PATTERNS.laborBeschreibung.high.join(', ')} · ↓ {TEXT_PATTERNS.laborBeschreibung.low.join(', ')} · = {TEXT_PATTERNS.laborBeschreibung.normal.join(', ')}</div>
          <div><b>Einschränkungen:</b> {TEXT_PATTERNS.einschraenkung.join(' ')}</div>
          <div><b>Kontrollempfehlungen:</b> {TEXT_PATTERNS.kontrolle.join(' ')}</div>
        </div>
      </Card>
    </div>
  );
}
