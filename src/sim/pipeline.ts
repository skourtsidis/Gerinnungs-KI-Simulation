// Inferenz-Pipeline: Rohdaten (JSON) → Befundtext. Jede Stufe protokolliert, was sie tut und warum.

import { DIAGNOSES, DIAG_BY_ID } from '../data/diagnoses';
import { LAB_BY_ID } from '../data/labParameters';
import { certaintyForProbability, PROBABILITY_WORDS } from '../data/terminology';
import { predictProba, topFeaturesFor, type NBModel } from './classifier';
import { callLLM, SYSTEM_PROMPTS } from './llm';
import { buildFeatures, normalizeLabs, parseAnamnese, validateSchema } from './preprocess';
import { applyRules, contextWarnings } from './rules';
import type { AnamneseJSON, DiagnosisCandidate, FeatureVector, LabordatenJSON, LLMConfig, NormalizedLab, PipelineResult, PipelineStep } from './types';

export interface RetrievalIndex { items: { id: string; bins: Set<string>; labels: string[]; text: string }[] }

export function buildIndex(samples: { id: string; f: FeatureVector; labels: string[]; text: string }[]): RetrievalIndex {
  return { items: samples.map((s) => ({ id: s.id, bins: new Set(Object.entries(s.f.bins).filter(([, v]) => v !== 'missing').map(([k, v]) => `${k}=${v}`)), labels: s.labels, text: s.text })) };
}

export function retrieve(index: RetrievalIndex, f: FeatureVector, k: number): { id: string; sim: number; labels: string[]; text: string }[] {
  const q = new Set(Object.entries(f.bins).filter(([, v]) => v !== 'missing').map(([k2, v]) => `${k2}=${v}`));
  const scored = index.items.map((it) => {
    let inter = 0; q.forEach((x) => { if (it.bins.has(x)) inter++; });
    const union = q.size + it.bins.size - inter;
    return { id: it.id, sim: union ? inter / union : 0, labels: it.labels, text: it.text };
  });
  return scored.sort((a, b) => b.sim - a.sim).slice(0, k);
}

export interface PipelineOptions {
  llm: LLMConfig;
  k: number;
  promptVersion: 1 | 2 | 3;
  speed: number; // 0 = keine Wartezeit
  onStep?: (steps: PipelineStep[]) => void;
}

const PROB_WORD = (p: number) => PROBABILITY_WORDS.find((w) => p >= w.p[0] && p <= w.p[1])?.words[0] ?? 'unklar';

function fmtNum(v: number, id: string) { return v.toFixed(LAB_BY_ID[id]?.decimals ?? 1).replace('.', ','); }

export function describeAbnormal(labs: Record<string, NormalizedLab>, f: FeatureVector): string[] {
  const out: string[] = [];
  for (const [id, l] of Object.entries(labs)) {
    const p = LAB_BY_ID[id]; if (!p) continue;
    if (p.kind === 'categorical') { if (l.latestCat && l.latestCat !== p.categories![0]) out.push(`${p.abbr}: ${l.latestCat}`); continue; }
    if (l.latest === null) continue;
    const b = f.bins[id];
    if (b === 'normal') continue;
    const dir = b.includes('low') ? (p.unit === 's' ? 'verkürzt' : 'erniedrigt') : (p.unit === 's' || p.unit === 'min' ? 'verlängert' : 'erhöht');
    const ref = `Ref. ${fmtNum(p.low, id)}–${fmtNum(p.high, id)}`;
    out.push(`${p.abbr} ${dir} (${l.censored ?? ''}${fmtNum(l.latest, id)} ${p.unit}; ${ref}${l.trend && l.trend !== 'stabil' ? `, im Verlauf ${l.trend}` : ''})`.replace('  ', ' '));
  }
  return out;
}

export function buildBefundText(anam: AnamneseJSON, cands: DiagnosisCandidate[], abnormal: string[], warnings: string[], version: 1 | 2 | 3, hiddenNotes: string[]): string {
  const a = parseAnamnese(anam);
  const selected = cands.filter((c) => c.certaintyCode !== 'A');
  const excluded = cands.filter((c) => c.certaintyCode === 'A' && c.id !== 'normal').slice(0, 3);
  const L: string[] = [];
  // v1: nacktes Label-Listing (Baseline) · v2: ärztliche Struktur (Evidenz, ICD, DD, Empfehlung) · v3: + Kontext, Unsicherheit, Einschränkungen
  if (version >= 3) {
    L.push(`Hämostaseologische Beurteilung (KI-Entwurf) – ${a.age} J., ${a.sex === 'w' ? 'weiblich' : a.sex === 'm' ? 'männlich' : 'divers'}${a.known ? ', bekannte Gerinnungsstörung' : ''}${abnormal.length ? `; ${abnormal.length} pathologische Parameter` : '; alle Parameter im Referenzbereich'}.`);
  }
  L.push(version === 1 ? 'Diagnosen (KI-Vorschlag):' : 'Diagnosen:');
  if (!selected.length) L.push('1. Kein Anhalt für eine plasmatische oder thrombozytäre Gerinnungsstörung im untersuchten Umfang.');
  selected.forEach((c, i) => {
    const d = DIAG_BY_ID[c.id];
    let line: string;
    if (c.id === 'normal') line = version === 1 ? `${i + 1}. Kein Anhalt für Gerinnungsstörung.` : `${i + 1}. Kein Anhalt für eine relevante plasmatische oder thrombozytäre Gerinnungsstörung${version >= 3 ? ` (Konfidenz ${Math.round(c.pCal * 100)} %)` : ''}.`;
    else if (version === 1) line = `${i + 1}. ${d.name}`;
    else {
      const prefix = c.certaintyCode === 'G' ? 'Laborchemisch gesicherte ' : c.certaintyCode === 'AE' ? 'A.e. ' : c.certaintyCode === 'V' ? 'V.a. ' : 'DD ';
      const sev = c.severity ? `, ${c.severity}` : '';
      const ev = c.evidence.length ? ` – ${c.evidence.slice(0, 3).join(', ')}` : '';
      const conf = version >= 3 ? ` [${PROB_WORD(c.pCal)}, p≈${Math.round(c.pCal * 100)} %]` : '';
      line = `${i + 1}. ${prefix}${d.name}${sev} (ICD-10-GM ${d.icd10})${ev}${conf}.`;
    }
    L.push(line);
    if (version >= 3 && c.ruleHints.length && c.id !== 'normal') L.push(`   Hinweis: ${c.ruleHints[0]}`);
  });
  if (version >= 2 && excluded.length) L.push(`Kein Anhalt für: ${excluded.map((c) => DIAG_BY_ID[c.id].name).join('; ')}.`);
  const dd = selected.find((c) => c.id !== 'normal');
  if (version >= 2 && dd) L.push(`DD: ${DIAG_BY_ID[dd.id].differential.slice(0, 2).join('; ')}.`);
  if (version >= 2 && dd) L.push(`Empfehlung: ${DIAG_BY_ID[dd.id].empfehlung}`);
  if (version >= 3) {
    const lim = [...warnings.slice(0, 1), ...hiddenNotes.slice(0, 1)];
    if (lim.length) L.push(`Einschränkung: ${lim.join(' ')}`);
    L.push('Kontrolle in 3 Monaten empfohlen; Bestätigung in einer zweiten Probe erforderlich.');
  }
  return L.join('\n');
}

const CONTRADICTIONS: [string, string][] = [['vitk', 'vka'], ['thrombopenie', 'pseudothrombopenie'], ['thrombopathie', 'ass'], ['fvl', 'fvl_hom'], ['normal', '*']];
const HIGH_RISK = ['ttp', 'erwHaemA', 'hit', 'dic', 'hyperfibrinolyse'];

export async function runPipeline(anam: AnamneseJSON, labor: LabordatenJSON, model: NBModel, index: RetrievalIndex | null, opts: PipelineOptions): Promise<PipelineResult> {
  const steps: PipelineStep[] = [];
  const emit = () => opts.onStep?.([...steps.map((s) => ({ ...s }))]);
  const t0 = performance.now();
  let totalCost = 0; let totalLatency = 0;
  const mk = (id: string, title: string, description: string): PipelineStep => { const s: PipelineStep = { id, title, description, status: 'running', durationMs: 0, warnings: [] }; steps.push(s); emit(); return s; };
  const finish = async (s: PipelineStep, output: unknown, status: PipelineStep['status'] = 'done') => { s.output = output; s.status = status; s.durationMs = Math.round(performance.now() - t0); emit(); if (opts.speed > 0) await new Promise((r) => setTimeout(r, 180 / opts.speed)); };

  // 1 Ingestion & Schema-Validierung
  let s = mk('ingest', '1 · Ingestion & Schema-Validierung', 'Die beiden JSON-Dateien werden eingelesen, gegen ein JSON-Schema geprüft (Pflichtfelder, Typen, Wertebereiche) und über die fall_id verknüpft. Fehler stoppen die Verarbeitung, Warnungen werden protokolliert (Data Contract).');
  const report = validateSchema(anam, labor);
  s.warnings.push(...report.warnings);
  await finish(s, report, report.ok ? (report.warnings.length ? 'warning' : 'done') : 'error');
  if (!report.ok) return { caseId: anam?.fall_id ?? '?', steps, candidates: [], finalText: 'Verarbeitung abgebrochen: ' + report.errors.join(' '), predictedIds: [], reviewRequired: true, reviewReasons: report.errors, totalCostUSD: 0, totalLatencyMs: 0 };

  // 2 Bereinigung & Normalisierung
  s = mk('clean', '2 · Bereinigung & Normalisierung', 'Laborwertnamen werden über ein Synonym-Lexikon auf den Katalog (~110 Parameter) gemappt, Einheiten in Referenzeinheiten umgerechnet, Dezimalkommas und Zensierungen („<1 %“) geparst, Präanalytik-Freitexte („hämolytisch“) als fehlend markiert und fehlende Abnormal-Flags aus dem Referenzbereich rekonstruiert. Nicht regelbasiert interpretierbarer Freitext geht an einen LLM-Parser (strukturierter JSON-Output).');
  const { labs, issues, llmParsed } = normalizeLabs(labor);
  const an = parseAnamnese(anam);
  s.warnings.push(...an.issues);
  if (llmParsed.length) {
    const call = await callLLM(opts.llm, { task: 'Freitext-Parsing', systemPrompt: SYSTEM_PROMPTS.parser, userPrompt: `Interpretiere folgende Freitext-Messwerte:\n${llmParsed.join('\n')}`, responder: () => ({ text: JSON.stringify(llmParsed.map((x) => ({ eingabe: x, wert: null, zensiert: null, qualitaet: 'unklar', begruendung: 'Kein numerischer Wert extrahierbar – als fehlend behandelt.' })), null, 1) }) }, opts.speed);
    s.llmCall = call; totalCost += call.costUSD; totalLatency += call.latencyMs;
  }
  await finish(s, { normalisiert: Object.keys(labs).length, protokoll: issues.slice(0, 30), llmParsed }, issues.length ? 'warning' : 'done');

  // 3 Feature-Engineering
  s = mk('features', '3 · Feature-Engineering', 'Aus Zeitreihen pro Laborwert werden der letzte Wert, Min/Max, Trend und Messanzahl abgeleitet; numerische Werte werden relativ zum Referenzbereich diskretisiert (verylow/low/normal/high/veryhigh), kategoriale Genotypen übernommen, fehlende Parameter explizit als „missing“ kodiert (Missingness ist informativ: was angefordert wurde, verrät die klinische Fragestellung). Anamnese: Alter, Geschlecht, Gewicht, bekannte Gerinnungsstörung.');
  const f = buildFeatures(anam, labs);
  const abnormal = describeAbnormal(labs, f);
  await finish(s, { merkmale: Object.keys(f.bins).length, gemessen: Object.keys(f.numeric).length + Object.keys(f.cats).length, fehlend: f.missing.length, pathologisch: abnormal });

  // 4 Retrieval
  s = mk('retrieval', '4 · Retrieval ähnlicher historischer Fälle (RAG)', 'Der Merkmalsvektor wird gegen einen Index der Trainingsfälle verglichen (hier: Jaccard-Ähnlichkeit der Merkmalsbins; in Produktion: Embeddings + Vektordatenbank). Die k nächsten Fälle liefern (a) empirische Diagnose-Häufigkeiten als zweites Signal und (b) ärztliche Formulierungsbeispiele als Few-Shot-Kontext für das LLM. Achtung: schlechtes Retrieval kann ablenken (Literatur: MedDistractQA) → nur bei hoher Ähnlichkeit genutzt.');
  const neigh = index ? retrieve(index, f, opts.k) : [];
  const support: Record<string, number> = {};
  if (neigh.length) { const wsum = neigh.reduce((a, n) => a + n.sim, 0) || 1; for (const n of neigh) for (const l of n.labels) support[l] = (support[l] ?? 0) + n.sim / wsum; }
  await finish(s, { k: opts.k, nachbarn: neigh.map((n) => ({ fall: n.id, aehnlichkeit: Number(n.sim.toFixed(3)), diagnosen: n.labels.map((l) => DIAG_BY_ID[l]?.name ?? l) })) }, index ? 'done' : 'warning');
  if (!index) s.warnings.push('Kein Index vorhanden (Training noch nicht durchgeführt) – Retrieval übersprungen.');

  // 5 Regeln
  s = mk('rules', '5 · Leitlinien-Regeln & Plausibilität (Guardrails)', 'Deterministische, auditierbare Regeln prüfen Bestätigungskriterien (z. B. FVIII < 40 % bei normalem VWF → Hämophilie A; Genotyp heterozygot → FV-Leiden; ISTH-DIC-Score) und harte Ausschlüsse. Nur regelbestätigte Diagnosen dürfen als „gesichert“ formuliert werden. Zusätzlich Kontextwarnungen (Antikoagulation, Akute-Phase, Pädiatrie, Präanalytik).');
  const rules = applyRules(f);
  const ctxWarn = contextWarnings(f);
  s.warnings.push(...ctxWarn);
  await finish(s, { bestaetigt: Object.entries(rules).filter(([, r]) => r.confirmed).map(([id]) => DIAG_BY_ID[id].name), ausgeschlossen: Object.entries(rules).filter(([, r]) => r.excluded).map(([id]) => DIAG_BY_ID[id].name), kontext: ctxWarn });

  // 6 Klassifikator
  s = mk('classifier', '6 · Multi-Label-Klassifikator', 'Trainiertes Modell (Simulation: Binary-Relevance Naive Bayes; Produktion: Gradient Boosting / tabularer Transformer) schätzt für jede der Katalogdiagnosen eine Wahrscheinlichkeit; anschließend Temperatur-Kalibrierung, damit „80 %“ auch empirisch 80 % bedeutet. Erklärbarkeit über Merkmalsbeiträge (Log-Likelihood-Ratios).');
  const probs = predictProba(model, f);
  const topExpl = Object.entries(probs.cal).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([id, p]) => ({ diagnose: DIAG_BY_ID[id].name, p: Number(p.toFixed(3)), beitraege: topFeaturesFor(model, id, f, 4).map((t) => `${t.feature}=${t.value} (${t.weight > 0 ? '+' : ''}${t.weight.toFixed(2)})`) }));
  await finish(s, { trainiertAuf: model.trainedOn, temperatur: model.temperature, top: topExpl }, model.trainedOn ? 'done' : 'warning');
  if (!model.trainedOn) s.warnings.push('Modell untrainiert – Wahrscheinlichkeiten sind Prior-Schätzungen.');

  // 7 Fusion & Entscheidung
  s = mk('fusion', '7 · Evidenzfusion & Entscheidungslogik', 'Kalibrierte Modellwahrscheinlichkeit, Retrieval-Unterstützung und Regelergebnis werden fusioniert: Regel-Bestätigung hebt auf ≥ 0,9, harter Ausschluss senkt auf ≤ 0,05. Die Entscheidung nutzt diagnosespezifische Schwellen (auf Validierungsdaten optimiert). Jeder Kandidat erhält eine Diagnosesicherheitsstufe (gesichert / a.e. / V.a. / DD / kein Anhalt) nach der Terminologie-Tabelle.');
  const candidates: DiagnosisCandidate[] = DIAGNOSES.map((d) => {
    const r = rules[d.id];
    let p = probs.cal[d.id];
    if (index) p = 0.75 * p + 0.25 * (support[d.id] ?? 0);
    if (r.confirmed) p = Math.max(p, 0.9);
    if (r.excluded) p = Math.min(p, 0.05);
    if (d.sex && d.sex !== an.sex) p = Math.min(p, 0.1);
    const cert = certaintyForProbability(p, r.confirmed);
    return { id: d.id, name: d.name, icd10: d.icd10, pRaw: probs.raw[d.id], pCal: p, ruleConfirmed: r.confirmed, ruleHints: r.hints, retrievalSupport: support[d.id] ?? 0, certaintyCode: cert.code, certaintyPhrase: cert.phrases[0], severity: d.severity ? d.severity(f.numeric) : null, evidence: r.evidence };
  });
  let predicted = candidates.filter((c) => c.ruleConfirmed || c.pCal >= (model.thresholds[c.id] ?? 0.5));
  // Widersprüche auflösen
  const contradictionNotes: string[] = [];
  for (const [x, y] of CONTRADICTIONS) {
    if (y === '*') { if (predicted.some((c) => c.id === 'normal') && predicted.length > 1) { predicted = predicted.filter((c) => c.id !== 'normal'); contradictionNotes.push('„Normalbefund“ entfernt, da pathologische Diagnose vorliegt.'); } continue; }
    const a = predicted.find((c) => c.id === x); const b = predicted.find((c) => c.id === y);
    if (a && b) { const drop = a.pCal >= b.pCal ? b : a; predicted = predicted.filter((c) => c !== drop); contradictionNotes.push(`Widerspruch ${DIAG_BY_ID[x].name} ↔ ${DIAG_BY_ID[y].name}: niedriger bewertete Diagnose als DD geführt.`); drop.certaintyCode = 'DD'; }
  }
  if (!predicted.length) { const nrm = candidates.find((c) => c.id === 'normal')!; predicted = [nrm]; }
  predicted.sort((a, b) => b.pCal - a.pCal);
  // Kandidaten für Text: vorhergesagte + relevante DDs
  const ddCands = candidates.filter((c) => !predicted.includes(c) && c.pCal >= 0.2 && c.pCal < 0.4 && c.id !== 'normal').slice(0, 2).map((c) => ({ ...c, certaintyCode: 'DD' }));
  const exclCands = candidates.filter((c) => c.certaintyCode === 'A' && !predicted.includes(c) && rules[c.id].excluded && Object.keys(f.numeric).length).slice(0, 3);
  const textCands = [...predicted, ...ddCands, ...exclCands];
  await finish(s, { vorhergesagt: predicted.map((c) => `${c.name} (${c.certaintyCode}, p=${c.pCal.toFixed(2)})`), dd: ddCands.map((c) => c.name), widersprueche: contradictionNotes }, contradictionNotes.length ? 'warning' : 'done');
  s.warnings.push(...contradictionNotes);

  // 8 LLM-Generierung
  s = mk('generate', '8 · Befundgenerierung durch Frontier-LLM (Agent)', 'Das LLM erhält NUR strukturierte, bereits validierte Kandidaten (Diagnose, Konfidenzstufe, Evidenz, Hinweise), die pathologischen Laborwerte und Formulierungsbeispiele aus dem Retrieval. Es formuliert den deutschen Fachtext – es entscheidet NICHT selbst über Diagnosen (Grounding). Strukturierter Output + Temperatur 0,1 für Reproduzierbarkeit.');
  const hiddenNotes = predicted.filter((c) => c.id !== 'normal').map((c) => `Nicht in den Daten dokumentiert: ${DIAG_BY_ID[c.id].hiddenInfoHint.split(" – ")[0]}.`).slice(0, 2);
  const draft = buildBefundText(anam, textCands, abnormal, ctxWarn, opts.promptVersion, hiddenNotes);
  const genCall = await callLLM(opts.llm, { task: 'Befundgenerierung', systemPrompt: SYSTEM_PROMPTS.diagnosis, userPrompt: JSON.stringify({ anamnese: an, pathologisch: abnormal, kandidaten: textCands.map((c) => ({ diagnose: c.name, icd10: c.icd10, stufe: c.certaintyCode, p: Number(c.pCal.toFixed(2)), evidenz: c.evidence, hinweise: c.ruleHints })), kontextwarnungen: ctxWarn, beispiele: neigh.slice(0, 2).map((n) => n.text.slice(0, 160)) }, null, 1), responder: () => ({ text: draft }) }, opts.speed);
  s.llmCall = genCall; totalCost += genCall.costUSD; totalLatency += genCall.latencyMs;
  await finish(s, { promptVersion: opts.promptVersion, zeichen: draft.length });

  // 9 Kritiker
  s = mk('critic', '9 · Verifikations-Agent (LLM-as-a-Judge)', 'Ein zweiter, unabhängiger LLM-Aufruf prüft den Entwurf: Halluzinationscheck (jeder genannte Laborwert/ICD-Code muss im Input existieren), Konsistenz von Sicherheitsformulierung und Konfidenz, Widersprüche, Vollständigkeit der Einschränkungen. Bei Beanstandung: Regeneration oder Eskalation an den Arzt.');
  const mentionedAbbr = Object.values(LAB_BY_ID).filter((p) => draft.includes(p.abbr + ' ')).map((p) => p.abbr);
  const hallucinated = mentionedAbbr.filter((ab) => !Object.keys(labs).some((id) => LAB_BY_ID[id].abbr === ab));
  const certOk = textCands.every((c) => c.certaintyCode !== 'G' || c.ruleConfirmed);
  const criticFindings = [`${mentionedAbbr.length} Laborwert-Nennungen geprüft, ${hallucinated.length} nicht im Input (Halluzination)`, certOk ? 'Sicherheitsformulierungen konsistent mit Regelbestätigung' : 'Sicherheitsstufe „gesichert“ ohne Regelbestätigung → korrigiert', ...contradictionNotes];
  const criticCall = await callLLM(opts.llm, { task: 'Verifikation', systemPrompt: SYSTEM_PROMPTS.critic, userPrompt: `ENTWURF:\n${draft}\n\nINPUT-LABORWERTE: ${Object.keys(labs).map((id) => LAB_BY_ID[id].abbr).join(', ')}`, responder: () => ({ text: JSON.stringify({ bestanden: hallucinated.length === 0 && certOk, befunde: criticFindings, korrekturen: hallucinated.length ? ['Nicht belegte Laborwerte entfernen'] : [] }, null, 1) }) }, opts.speed);
  s.llmCall = criticCall; totalCost += criticCall.costUSD; totalLatency += criticCall.latencyMs;
  await finish(s, { bestanden: hallucinated.length === 0 && certOk, befunde: criticFindings }, hallucinated.length ? 'warning' : 'done');

  // 10 Routing / Human-in-the-Loop
  s = mk('route', '10 · Ausgabe, Konfidenz-Routing & Human-in-the-Loop', 'Der Vorschlag wird als ENTWURF in das Befundsystem geschrieben. Routing: hohe Konfidenz → Standardprüfung durch Arzt; Graubereich (0,4–0,75), Widersprüche oder Hochrisiko-Diagnosen (TTP, erworbene Hämophilie, HIT, DIC) → priorisierte Prüfung. Ärztliche Korrekturen werden als Feedback gespeichert (Active Learning, Drift-Monitoring). Das System entscheidet nie allein (Unterstützungssystem, MDR-Klasse IIa/IIb-Diskussion).');
  const reasons: string[] = [];
  const grey = predicted.filter((c) => c.pCal >= 0.4 && c.pCal < 0.75 && !c.ruleConfirmed);
  if (grey.length) reasons.push(`Graubereich-Konfidenz: ${grey.map((c) => c.name).join(', ')}`);
  const risk = predicted.filter((c) => HIGH_RISK.includes(c.id));
  if (risk.length) reasons.push(`Hochrisiko-Diagnose: ${risk.map((c) => c.name).join(', ')} → sofortige ärztliche Sichtung`);
  if (contradictionNotes.length) reasons.push('Widersprüchliche Kandidaten');
  if (hallucinated.length) reasons.push('Kritiker-Agent meldet unbelegte Angaben');
  if (report.nUnmapped > 0) reasons.push(`${report.nUnmapped} unbekannte Laborwertnamen ignoriert`);
  const reviewRequired = true; // Immer ärztliche Freigabe – Priorität variiert
  await finish(s, { prioritaet: reasons.length ? 'HOCH (priorisierte Arztprüfung)' : 'Standard (ärztliche Freigabe)', gruende: reasons, kostenUSD: Number(totalCost.toFixed(5)), llmLatenzMs: totalLatency }, reasons.length ? 'warning' : 'done');

  return { caseId: anam.fall_id, steps, candidates: candidates.sort((a, b) => b.pCal - a.pCal), finalText: draft, predictedIds: predicted.map((c) => c.id), reviewRequired, reviewReasons: reasons, totalCostUSD: totalCost, totalLatencyMs: totalLatency };
}

// Schnelle (synchrone) Vorhersage für Evaluation ohne Protokollierung/LLM-Latenz
export function quickPredict(f: FeatureVector, model: NBModel, index: RetrievalIndex | null, k: number, sex: string): { ids: string[]; probs: Record<string, number> } {
  const probs = predictProba(model, f).cal;
  const rules = applyRules(f);
  const neigh = index ? retrieve(index, f, k) : [];
  const support: Record<string, number> = {};
  if (neigh.length) { const wsum = neigh.reduce((a, n) => a + n.sim, 0) || 1; for (const n of neigh) for (const l of n.labels) support[l] = (support[l] ?? 0) + n.sim / wsum; }
  const out: Record<string, number> = {};
  for (const d of DIAGNOSES) {
    let p = probs[d.id];
    if (index) p = 0.75 * p + 0.25 * (support[d.id] ?? 0);
    if (rules[d.id].confirmed) p = Math.max(p, 0.9);
    if (rules[d.id].excluded) p = Math.min(p, 0.05);
    if (d.sex && d.sex !== sex) p = Math.min(p, 0.1);
    out[d.id] = p;
  }
  let ids = DIAGNOSES.filter((d) => rules[d.id].confirmed || out[d.id] >= (model.thresholds[d.id] ?? 0.5)).map((d) => d.id);
  for (const [x, y] of CONTRADICTIONS) {
    if (y === '*') { if (ids.includes('normal') && ids.length > 1) ids = ids.filter((i) => i !== 'normal'); continue; }
    if (ids.includes(x) && ids.includes(y)) ids = ids.filter((i) => i !== (out[x] >= out[y] ? y : x));
  }
  if (!ids.length) ids = ['normal'];
  return { ids, probs: out };
}
