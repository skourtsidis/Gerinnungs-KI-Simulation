// Evaluation: Multi-Label-Metriken, Textähnlichkeit (Token-F1 ≈ ROUGE-1-F) und Kalibrierung (ECE).

import { DIAG_BY_ID } from '../data/diagnoses';
import type { Metrics } from './types';

export function tokenize(s: string): string[] {
  return s.toLowerCase().replace(/[^a-zäöüß0-9%:.,\-\s]/g, ' ').split(/\s+/).filter((t) => t.length > 1);
}

export function tokenF1(a: string, b: string): number {
  const ta = tokenize(a); const tb = tokenize(b);
  if (!ta.length || !tb.length) return 0;
  const counts = new Map<string, number>();
  ta.forEach((t) => counts.set(t, (counts.get(t) ?? 0) + 1));
  let overlap = 0;
  tb.forEach((t) => { const c = counts.get(t) ?? 0; if (c > 0) { overlap++; counts.set(t, c - 1); } });
  if (!overlap) return 0;
  const p = overlap / tb.length; const r = overlap / ta.length;
  return (2 * p * r) / (p + r);
}

export interface EvalItem { truth: string[]; pred: string[]; probs: Record<string, number>; textSim: number; hiddenCount: number }

export function computeMetrics(items: EvalItem[], labels: string[]): Metrics {
  let tp = 0, fp = 0, fn = 0, hammingErr = 0, exact = 0;
  const per: Record<string, { tp: number; fp: number; fn: number }> = Object.fromEntries(labels.map((l) => [l, { tp: 0, fp: 0, fn: 0 }]));
  const binsECE = Array.from({ length: 10 }, () => ({ conf: 0, acc: 0, n: 0 }));
  let textSum = 0; let hiddenTotal = 0; let labelTotal = 0;
  for (const it of items) {
    const T = new Set(it.truth); const P = new Set(it.pred);
    let allOk = true;
    for (const l of labels) {
      const t = T.has(l); const p = P.has(l);
      if (t && p) { tp++; per[l].tp++; } else if (!t && p) { fp++; per[l].fp++; allOk = false; hammingErr++; } else if (t && !p) { fn++; per[l].fn++; allOk = false; hammingErr++; }
      const pr = it.probs[l] ?? 0;
      const b = Math.min(9, Math.floor(pr * 10));
      binsECE[b].conf += pr; binsECE[b].acc += t ? 1 : 0; binsECE[b].n++;
    }
    if (allOk) exact++;
    textSum += it.textSim;
    hiddenTotal += it.hiddenCount; labelTotal += it.truth.length + it.hiddenCount;
  }
  const precision = tp + fp ? tp / (tp + fp) : 0;
  const recall = tp + fn ? tp / (tp + fn) : 0;
  const microF1 = precision + recall ? (2 * precision * recall) / (precision + recall) : 0;
  const perDiagnosis = labels.map((l) => {
    const { tp, fp, fn } = per[l];
    const p = tp + fp ? tp / (tp + fp) : 0; const r = tp + fn ? tp / (tp + fn) : 0;
    return { id: l, name: DIAG_BY_ID[l]?.name ?? l, f1: p + r ? (2 * p * r) / (p + r) : 0, precision: p, recall: r, support: tp + fn };
  });
  const withSupport = perDiagnosis.filter((d) => d.support > 0);
  const macroF1 = withSupport.length ? withSupport.reduce((a, d) => a + d.f1, 0) / withSupport.length : 0;
  const N = items.length * labels.length;
  let ece = 0;
  for (const b of binsECE) if (b.n) ece += (b.n / N) * Math.abs(b.acc / b.n - b.conf / b.n);
  return { microF1, macroF1, precision, recall, hamming: N ? hammingErr / N : 0, exactMatch: items.length ? exact / items.length : 0, textSim: items.length ? textSum / items.length : 0, ece, perDiagnosis, hiddenInfoMissRate: labelTotal ? hiddenTotal / labelTotal : 0 };
}
