// Trainings-Orchestrierung: inkrementelles Lernen, Kalibrierung, Agenten-gestützte Schwellen- und
// Prompt-Optimierung, abschließende Evaluation auf dem Test-Split.

import { DIAGNOSES, DIAG_BY_ID } from '../data/diagnoses';
import { certaintyForProbability } from '../data/terminology';
import { calibrate, createModel, optimizeThresholds, trainIncremental, type NBModel } from './classifier';
import { callLLM, SYSTEM_PROMPTS } from './llm';
import { computeMetrics, tokenF1, type EvalItem } from './metrics';
import { buildBefundText, buildIndex, describeAbnormal, quickPredict, type RetrievalIndex } from './pipeline';
import { buildFeatures, normalizeLabs } from './preprocess';
import { applyRules, contextWarnings } from './rules';
import type { DiagnosisCandidate, FeatureVector, LLMCall, LLMConfig, Metrics, SimCase, TrainingRound } from './types';

export interface PreparedCase { c: SimCase; f: FeatureVector; abnormal: string[] }

export function prepare(cases: SimCase[]): PreparedCase[] {
  return cases.map((c) => { const { labs } = normalizeLabs(c.labor); const f = buildFeatures(c.anamnese, labs); return { c, f, abnormal: describeAbnormal(labs, f) }; });
}

export function quickText(p: PreparedCase, model: NBModel, index: RetrievalIndex | null, k: number, version: 1 | 2 | 3): { text: string; ids: string[]; probs: Record<string, number> } {
  const { ids, probs } = quickPredict(p.f, model, index, k, p.c.anamnese.geschlecht);
  const rules = applyRules(p.f);
  const cands: DiagnosisCandidate[] = ids.map((id) => { const d = DIAG_BY_ID[id]; const r = rules[id]; const cert = certaintyForProbability(probs[id], r.confirmed); return { id, name: d.name, icd10: d.icd10, pRaw: probs[id], pCal: probs[id], ruleConfirmed: r.confirmed, ruleHints: r.hints, retrievalSupport: 0, certaintyCode: cert.code, certaintyPhrase: cert.phrases[0], severity: d.severity ? d.severity(p.f.numeric) : null, evidence: r.evidence }; });
  const hidden = ids.filter((i) => i !== 'normal').map((i) => `Nicht in den Daten dokumentiert: ${DIAG_BY_ID[i].hiddenInfoHint.split(" – ")[0]}.`).slice(0, 2);
  return { text: buildBefundText(p.c.anamnese, cands, p.abnormal, contextWarnings(p.f), version, hidden), ids, probs };
}

export function evaluate(set: PreparedCase[], model: NBModel, index: RetrievalIndex | null, k: number, version: 1 | 2 | 3, withText = true): Metrics {
  const items: EvalItem[] = set.map((p) => {
    const { text, ids, probs } = quickText(p, model, index, k, version);
    return { truth: p.c.trueDiagnoses, pred: ids, probs, textSim: withText ? tokenF1(p.c.physicianText, text) : 0, hiddenCount: p.c.hiddenDiagnoses.length };
  });
  return computeMetrics(items, DIAGNOSES.map((d) => d.id));
}

export interface TrainingState {
  rounds: TrainingRound[];
  model: NBModel;
  index: RetrievalIndex | null;
  promptVersion: 1 | 2 | 3;
  testMetrics: Metrics | null;
  llmCalls: LLMCall[];
  status: string;
  done: boolean;
}

export interface TrainOptions { llm: LLMConfig; k: number; roundsClassifier: number; onProgress: (s: TrainingState) => void }

const yieldUI = () => new Promise((r) => setTimeout(r, 0));

export async function train(cases: SimCase[], opts: TrainOptions): Promise<TrainingState> {
  const state: TrainingState = { rounds: [], model: createModel(), index: null, promptVersion: 1, testMetrics: null, llmCalls: [], status: 'Vorbereitung (Bereinigung + Feature-Engineering aller Fälle) …', done: false };
  opts.onProgress({ ...state });
  await yieldUI();
  const prepared = prepare(cases);
  const train = prepared.filter((p) => p.c.split === 'train');
  const val = prepared.filter((p) => p.c.split === 'val');
  const test = prepared.filter((p) => p.c.split === 'test');
  const trainSamples = train.map((p) => ({ id: p.c.id, f: p.f, labels: p.c.trueDiagnoses, text: p.c.physicianText }));
  const valSamples = val.map((p) => ({ f: p.f, labels: p.c.trueDiagnoses }));
  let cost = 0;

  // Phase A: inkrementelles Training des Klassifikators
  const R = opts.roundsClassifier;
  const chunk = Math.ceil(train.length / R);
  for (let r = 0; r < R; r++) {
    state.status = `Runde ${r + 1}/${R}: Klassifikator lernt aus ${Math.min(train.length, (r + 1) * chunk)} Fällen …`;
    opts.onProgress({ ...state }); await yieldUI();
    state.model = trainIncremental(state.model, trainSamples.slice(r * chunk, (r + 1) * chunk));
    const m = evaluate(val, state.model, null, opts.k, 1, r === R - 1);
    state.rounds.push({ round: state.rounds.length + 1, phase: 'Klassifikator', nTrain: state.model.trainedOn, microF1: m.microF1, precision: m.precision, recall: m.recall, hamming: m.hamming, textSim: m.textSim, ece: m.ece, note: `Validierung auf ${val.length} Fällen (patientenbasierter Split)`, llmCalls: 0, costUSD: 0 });
    opts.onProgress({ ...state }); await yieldUI();
  }

  // Retrieval-Index
  state.status = 'Erzeuge Retrieval-Index über Trainingsfälle …'; opts.onProgress({ ...state }); await yieldUI();
  state.index = buildIndex(trainSamples);

  // Phase B: Kalibrierung
  state.status = 'Temperatur-Kalibrierung auf Validierungsdaten …'; opts.onProgress({ ...state }); await yieldUI();
  const cal = calibrate(state.model, valSamples);
  state.model = cal.model;
  let m = evaluate(val, state.model, state.index, opts.k, 1, true);
  state.rounds.push({ round: state.rounds.length + 1, phase: 'Kalibrierung', nTrain: state.model.trainedOn, microF1: m.microF1, precision: m.precision, recall: m.recall, hamming: m.hamming, textSim: m.textSim, ece: m.ece, note: `T=${cal.bestT} (Log-Loss ${cal.lossBefore.toFixed(3)} → ${cal.lossAfter.toFixed(3)}); Retrieval-Index aktiviert (k=${opts.k})`, llmCalls: 0, costUSD: 0 });
  opts.onProgress({ ...state }); await yieldUI();

  // Phase C: Agent-gestützte Fehleranalyse → Schwellen
  state.status = 'Fehleranalyse-Agent (Frontier-LLM) analysiert Precision/Recall pro Diagnose …'; opts.onProgress({ ...state }); await yieldUI();
  const worst = m.perDiagnosis.filter((d) => d.support > 2).sort((a, b) => a.f1 - b.f1).slice(0, 6);
  const opt = optimizeThresholds(state.model, valSamples);
  const call = await callLLM(opts.llm, { task: 'Fehleranalyse & Schwellenvorschlag', systemPrompt: SYSTEM_PROMPTS.errorAnalysis, userPrompt: `Schwächste Diagnosen (F1/Prec/Rec/Support):\n${worst.map((d) => `${d.name}: ${d.f1.toFixed(2)}/${d.precision.toFixed(2)}/${d.recall.toFixed(2)}/${d.support}`).join('\n')}`, responder: () => ({ text: `Analyse: ${worst.slice(0, 3).map((d) => `${d.name} leidet unter ${d.precision < d.recall ? 'falsch-positiven (Schwelle anheben)' : 'falsch-negativen (Schwelle senken)'} Vorhersagen`).join('; ')}.\nVorgeschlagene Schwellen:\n${opt.changes.slice(0, 8).map((c) => `- ${DIAG_BY_ID[c.id].name}: ${c.from.toFixed(2)} → ${c.to.toFixed(2)} (Val-F1 ${c.f1.toFixed(2)})`).join('\n')}\nKlinischer Hinweis: Diagnosen mit hoher Abhängigkeit von Medikationsinformation (VKA vs. Vitamin-K-Mangel, ASS vs. Thrombozytopathie) sind aus den JSON-Daten prinzipiell nicht trennbar – hier ist keine Schwelle optimal; Empfehlung: Medikationsfeld in den Data Contract aufnehmen.` }) }, 0);
  state.llmCalls.push(call); cost += call.costUSD;
  state.model = opt.model;
  m = evaluate(val, state.model, state.index, opts.k, 1, true);
  state.rounds.push({ round: state.rounds.length + 1, phase: 'Schwellen-Optimierung (Agent)', nTrain: state.model.trainedOn, microF1: m.microF1, precision: m.precision, recall: m.recall, hamming: m.hamming, textSim: m.textSim, ece: m.ece, note: `${opt.changes.length} Schwellen angepasst (Agent-Vorschlag, auf Val-F1 optimiert)`, llmCalls: 1, costUSD: call.costUSD });
  opts.onProgress({ ...state }); await yieldUI();

  // Phase D: Prompt-Optimierung (Textähnlichkeit)
  for (const v of [2, 3] as const) {
    state.status = `Prompt-Optimierungs-Agent: Vergleich generierter Texte mit ärztlichen Referenzen (Version ${v}) …`; opts.onProgress({ ...state }); await yieldUI();
    const sample = val.slice(0, 3).map((p) => ({ ref: p.c.physicianText.slice(0, 200), gen: quickText(p, state.model, state.index, opts.k, (v - 1) as 1 | 2 | 3).text.slice(0, 200) }));
    const pc = await callLLM(opts.llm, { task: `Prompt-Optimierung v${v}`, systemPrompt: SYSTEM_PROMPTS.promptOptimizer, userPrompt: JSON.stringify(sample, null, 1), responder: () => ({ text: v === 2 ? 'Beobachtung: Ärztliche Referenztexte nennen Sicherheitsstufe (gesichert/V.a./DD), Evidenz-Laborwerte, ICD-10-GM-Codes, Differenzialdiagnosen und eine Empfehlung. Vorschlag: Prompt-Template v2 mit genau dieser Struktur; Evidenzwerte je Diagnose nennen; „Kein Anhalt für“ für geprüfte Ausschlüsse ergänzen. Erwartung: deutliche Steigerung der Textähnlichkeit.' : 'Beobachtung: Referenztexte enthalten KEINE expliziten Einschränkungen (fehlende Medikation, Akute-Phase) und keine numerische Konfidenz – das ist eine Sicherheitslücke der historischen Praxis, kein Vorbild. Vorschlag v3: knappe Kopfzeile, verbale Wahrscheinlichkeit je Diagnose, eine Zeile „Einschränkung“ und Kontrollempfehlung ergänzen. Hinweis: Die Token-Ähnlichkeit zur Referenz wird dadurch SINKEN; das ist beabsichtigt (Sicherheitsinformation > Metrik, Goodhart-Effekt vermeiden). Ärztliche Bewertung (LLM-as-a-Judge-Rubrik) statt reiner Textmetrik als Zielgröße empfohlen.' }) }, 0);
    state.llmCalls.push(pc); cost += pc.costUSD;
    state.promptVersion = v;
    const before = m.textSim;
    m = evaluate(val, state.model, state.index, opts.k, v, true);
    const delta = ((m.textSim - before) * 100).toFixed(1);
    state.rounds.push({ round: state.rounds.length + 1, phase: 'Prompt-Optimierung (Agent)', nTrain: state.model.trainedOn, microF1: m.microF1, precision: m.precision, recall: m.recall, hamming: m.hamming, textSim: m.textSim, ece: m.ece, note: v === 2 ? `Prompt-Template v2 (ärztliche Struktur) aktiviert: Textähnlichkeit ${Number(delta) >= 0 ? '+' : ''}${delta} Pkt.` : `Prompt-Template v3 (Sicherheit: Konfidenz + Einschränkungen) aktiviert: Textähnlichkeit ${Number(delta) >= 0 ? '+' : ''}${delta} Pkt. – bewusster Trade-off zugunsten klinischer Sicherheit`, llmCalls: 1, costUSD: pc.costUSD });
    opts.onProgress({ ...state }); await yieldUI();
  }

  // Abschluss: Test-Evaluation (einmalig, unberührter Split)
  state.status = 'Abschließende Evaluation auf dem Test-Split …'; opts.onProgress({ ...state }); await yieldUI();
  state.testMetrics = evaluate(test, state.model, state.index, opts.k, state.promptVersion, true);
  state.status = `Training abgeschlossen. Test-Micro-F1 ${(state.testMetrics.microF1 * 100).toFixed(1)} % · Text-Ähnlichkeit ${(state.testMetrics.textSim * 100).toFixed(1)} % · Gesamtkosten LLM $${cost.toFixed(4)}`;
  state.done = true;
  opts.onProgress({ ...state });
  return state;
}
