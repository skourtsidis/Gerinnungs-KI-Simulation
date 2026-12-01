// Datenmodelle der Simulation – entsprechen den in der Aufgabenstellung beschriebenen JSON-Strukturen.

export interface AnamneseJSON {
  fall_id: string;
  patient_id: string;
  alter: number;
  geschlecht: 'm' | 'w' | 'd';
  gewicht_kg: number | string | null; // "unsauber": gelegentlich String oder null
  bekannte_gerinnungsstoerung: boolean | 'ja' | 'nein' | null;
}

export interface LaborwertJSON {
  laborwertname: string; // kann Synonyme/Varianten enthalten
  messwert: number | string; // numerisch; vereinzelt Freitext ("<1", "nicht bestimmbar", "48,2")
  einheit: string;
  messdatum: string; // ISO-Datum
  abnormal_flag: boolean | null;
  datentyp: 'numerisch' | 'freitext';
}

export interface LabordatenJSON {
  fall_id: string;
  laborwerte: LaborwertJSON[];
}

export interface SimCase {
  id: string;
  anamnese: AnamneseJSON;
  labor: LabordatenJSON;
  // Ground Truth (nur in der Simulation bekannt!)
  trueDiagnoses: string[]; // Diagnose-IDs, die aus den Daten ableitbar sind
  hiddenDiagnoses: string[]; // Diagnosen/Zusätze, die auf nicht verfügbaren Informationen beruhen (Label-Rauschen)
  physicianText: string; // ärztlich erstellte Diagnose (Freitext, Zielvariable)
  split: 'train' | 'val' | 'test';
}

// Normalisierte Repräsentation nach Bereinigung
export interface NormalizedLab {
  id: string; // LabParameter.id
  latest: number | null; // letzter numerischer Wert (in Referenzeinheit)
  latestCat: string | null; // kategorialer Wert
  min: number | null;
  max: number | null;
  n: number; // Anzahl Messungen
  trend: 'steigend' | 'fallend' | 'stabil' | null;
  abnormal: boolean | null;
  censored: '<' | '>' | null; // Zensierung ("<1 %")
  rawIssues: string[]; // Protokoll der Bereinigung
}

export interface FeatureVector {
  bins: Record<string, string>; // feature-name → diskretisierter Wert (für Naive Bayes)
  numeric: Record<string, number>; // Rohwerte für Regeln
  cats: Record<string, string>;
  missing: string[];
}

export type Provider = 'openai' | 'anthropic' | 'google' | 'mistral' | 'onprem';

export interface LLMConfig {
  provider: Provider;
  model: string;
  temperature: number;
  maxTokens: number;
  simulateLatency: boolean;
}

export interface LLMCall {
  provider: Provider;
  model: string;
  task: string;
  promptPreview: string;
  responsePreview: string;
  promptTokens: number;
  completionTokens: number;
  latencyMs: number;
  costUSD: number;
  structuredOutput?: unknown;
}

export interface PipelineStep {
  id: string;
  title: string;
  description: string; // was passiert hier und warum
  status: 'pending' | 'running' | 'done' | 'warning' | 'error';
  durationMs: number;
  output?: unknown; // Zwischenergebnis (für UI)
  llmCall?: LLMCall;
  warnings: string[];
}

export interface DiagnosisCandidate {
  id: string;
  name: string;
  icd10: string;
  pRaw: number; // unkalibrierte Modellwahrscheinlichkeit
  pCal: number; // kalibriert
  ruleConfirmed: boolean;
  ruleHints: string[];
  retrievalSupport: number; // Anteil ähnlicher Fälle mit dieser Diagnose
  certaintyCode: string;
  certaintyPhrase: string;
  severity: string | null;
  evidence: string[]; // Laborwerte, die dafür sprechen
}

export interface PipelineResult {
  caseId: string;
  steps: PipelineStep[];
  candidates: DiagnosisCandidate[];
  finalText: string;
  predictedIds: string[];
  reviewRequired: boolean;
  reviewReasons: string[];
  totalCostUSD: number;
  totalLatencyMs: number;
}

export interface TrainingRound {
  round: number;
  phase: 'Klassifikator' | 'Kalibrierung' | 'Schwellen-Optimierung (Agent)' | 'Prompt-Optimierung (Agent)';
  nTrain: number;
  microF1: number;
  precision: number;
  recall: number;
  hamming: number;
  textSim: number; // Token-F1 zwischen generiertem und ärztlichem Text
  ece: number; // Expected Calibration Error
  note: string;
  llmCalls: number;
  costUSD: number;
}

export interface Metrics {
  microF1: number;
  macroF1: number;
  precision: number;
  recall: number;
  hamming: number;
  exactMatch: number;
  textSim: number;
  ece: number;
  perDiagnosis: { id: string; name: string; f1: number; precision: number; recall: number; support: number }[];
  hiddenInfoMissRate: number; // Anteil ärztlicher Diagnosen, die prinzipiell nicht aus JSON ableitbar waren
}
