// Stufe 6: Multi-Label-Klassifikator. In der Simulation: Binary-Relevance Naive Bayes über diskretisierte
// Merkmale (bins). Dies ist ein ECHTES Lernverfahren (keine Attrappe) – es lernt aus den synthetischen Fällen.
// Zusätzlich: Temperatur-Kalibrierung (Platt-ähnlich) und diagnosespezifische Entscheidungsschwellen.
// In der Produktion würde hier z. B. Gradient Boosting (LightGBM/CatBoost) oder ein tabularer Transformer stehen.

import { DIAGNOSES } from '../data/diagnoses';
import type { FeatureVector } from './types';

export interface NBModel {
  labels: string[];
  featureNames: string[];
  // counts[label][featureName][value] = {pos, neg}
  counts: Record<string, Record<string, Record<string, [number, number]>>>;
  nPos: Record<string, number>;
  nTotal: number;
  temperature: number; // Kalibrierung
  thresholds: Record<string, number>; // Entscheidungsschwellen pro Diagnose
  trainedOn: number;
}

export function createModel(): NBModel {
  const labels = DIAGNOSES.map((d) => d.id);
  return { labels, featureNames: [], counts: Object.fromEntries(labels.map((l) => [l, {}])), nPos: Object.fromEntries(labels.map((l) => [l, 0])), nTotal: 0, temperature: 1, thresholds: Object.fromEntries(labels.map((l) => [l, 0.5])), trainedOn: 0 };
}

export function trainIncremental(model: NBModel, samples: { f: FeatureVector; labels: string[] }[]): NBModel {
  const m: NBModel = { ...model, counts: JSON.parse(JSON.stringify(model.counts)), nPos: { ...model.nPos } };
  const fnames = new Set(m.featureNames);
  for (const s of samples) {
    m.nTotal++;
    const labelSet = new Set(s.labels);
    for (const label of m.labels) {
      const isPos = labelSet.has(label);
      if (isPos) m.nPos[label]++;
      const c = m.counts[label];
      for (const [fn, val] of Object.entries(s.f.bins)) {
        fnames.add(fn);
        const row = (c[fn] ??= {});
        const cell = (row[val] ??= [0, 0]);
        cell[isPos ? 0 : 1]++;
      }
    }
  }
  m.featureNames = Array.from(fnames);
  m.trainedOn = m.nTotal;
  return m;
}

const ALPHA = 0.5; // Laplace/Lidstone-Glättung

export function predictRaw(model: NBModel, f: FeatureVector): Record<string, number> {
  const out: Record<string, number> = {};
  for (const label of model.labels) {
    const nPos = model.nPos[label];
    const nNeg = model.nTotal - nPos;
    if (model.nTotal === 0) { out[label] = 0.05; continue; }
    let logit = Math.log((nPos + ALPHA) / (nNeg + ALPHA));
    const c = model.counts[label];
    for (const [fn, val] of Object.entries(f.bins)) {
      const row = c[fn];
      if (!row) continue;
      const k = Object.keys(row).length + 1;
      const cell = row[val] ?? [0, 0];
      const pPos = (cell[0] + ALPHA) / (nPos + ALPHA * k);
      const pNeg = (cell[1] + ALPHA) / (nNeg + ALPHA * k);
      logit += Math.log(pPos) - Math.log(pNeg);
    }
    out[label] = logit;
  }
  return out;
}

export function sigmoid(x: number): number { return 1 / (1 + Math.exp(-x)); }

export function predictProba(model: NBModel, f: FeatureVector): { raw: Record<string, number>; cal: Record<string, number> } {
  const logits = predictRaw(model, f);
  const raw: Record<string, number> = {};
  const cal: Record<string, number> = {};
  for (const [l, z] of Object.entries(logits)) {
    raw[l] = sigmoid(z);
    cal[l] = sigmoid(z / model.temperature);
  }
  return { raw, cal };
}

// Temperatur-Skalierung: wählt T, das den Log-Loss auf dem Validierungsset minimiert
export function calibrate(model: NBModel, val: { f: FeatureVector; labels: string[] }[]): { model: NBModel; bestT: number; lossBefore: number; lossAfter: number } {
  const logitsList = val.map((v) => ({ z: predictRaw(model, v.f), labels: new Set(v.labels) }));
  const loss = (T: number) => {
    let s = 0; let n = 0;
    for (const { z, labels } of logitsList) {
      for (const l of model.labels) {
        const p = Math.min(1 - 1e-6, Math.max(1e-6, sigmoid(z[l] / T)));
        s += labels.has(l) ? -Math.log(p) : -Math.log(1 - p);
        n++;
      }
    }
    return s / n;
  };
  const lossBefore = loss(1);
  let bestT = 1; let best = lossBefore;
  for (const T of [1, 1.5, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25, 30]) {
    const L = loss(T);
    if (L < best) { best = L; bestT = T; }
  }
  return { model: { ...model, temperature: bestT }, bestT, lossBefore, lossAfter: best };
}

// Schwellenoptimierung pro Diagnose (maximiert F1 auf Validierungsset) – in der Pipeline als "Agenten-Vorschlag" verpackt
export function optimizeThresholds(model: NBModel, val: { f: FeatureVector; labels: string[] }[]): { model: NBModel; changes: { id: string; from: number; to: number; f1: number }[] } {
  const probs = val.map((v) => ({ p: predictProba(model, v.f).cal, labels: new Set(v.labels) }));
  const thresholds = { ...model.thresholds };
  const changes: { id: string; from: number; to: number; f1: number }[] = [];
  for (const l of model.labels) {
    let bestT = thresholds[l]; let bestF1 = -1;
    for (let t = 0.2; t <= 0.9; t += 0.05) {
      let tp = 0, fp = 0, fn = 0;
      for (const { p, labels } of probs) {
        const pred = p[l] >= t; const truth = labels.has(l);
        if (pred && truth) tp++; else if (pred && !truth) fp++; else if (!pred && truth) fn++;
      }
      const f1 = tp === 0 ? 0 : (2 * tp) / (2 * tp + fp + fn);
      if (f1 > bestF1 + 1e-9) { bestF1 = f1; bestT = Number(t.toFixed(2)); }
    }
    if (bestF1 > 0 && Math.abs(bestT - thresholds[l]) > 0.01) changes.push({ id: l, from: thresholds[l], to: bestT, f1: bestF1 });
    if (bestF1 > 0) thresholds[l] = bestT;
  }
  return { model: { ...model, thresholds }, changes };
}

export function topFeaturesFor(model: NBModel, label: string, f: FeatureVector, k = 5): { feature: string; value: string; weight: number }[] {
  const c = model.counts[label];
  const nPos = model.nPos[label]; const nNeg = model.nTotal - nPos;
  const out: { feature: string; value: string; weight: number }[] = [];
  for (const [fn, val] of Object.entries(f.bins)) {
    const row = c?.[fn]; if (!row) continue;
    const kk = Object.keys(row).length + 1; const cell = row[val] ?? [0, 0];
    const w = Math.log((cell[0] + ALPHA) / (nPos + ALPHA * kk)) - Math.log((cell[1] + ALPHA) / (nNeg + ALPHA * kk));
    out.push({ feature: fn, value: val, weight: w });
  }
  return out.sort((a, b) => Math.abs(b.weight) - Math.abs(a.weight)).slice(0, k);
}
