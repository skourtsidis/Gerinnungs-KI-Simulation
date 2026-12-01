// Stufe 1–3 der Pipeline: Schema-Validierung, Bereinigung/Normalisierung, Feature-Engineering.

import { LAB_BY_ID, LAB_PARAMETERS } from '../data/labParameters';
import { NAME_VARIANTS } from './generator';
import type { AnamneseJSON, FeatureVector, LabordatenJSON, LaborwertJSON, NormalizedLab } from './types';

// Synonym-Lexikon: Name (normalisiert) → Parameter-ID
const NAME_INDEX: Record<string, string> = {};
function norm(s: string): string {
  return s.toLowerCase().replace(/[\s\-_.()/:,]+/g, '').replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss');
}
LAB_PARAMETERS.forEach((p) => {
  NAME_INDEX[norm(p.name)] = p.id;
  NAME_INDEX[norm(p.abbr)] = p.id;
});
Object.entries(NAME_VARIANTS).forEach(([id, vars]) => vars.forEach((v) => (NAME_INDEX[norm(v)] = id)));

const UNIT_FACTORS: Record<string, Record<string, number>> = {
  fib_clauss: { 'g/l': 1, 'mg/dl': 0.01 },
  fib_antigen: { 'g/l': 1, 'mg/dl': 0.01 },
  plt: { 'g/l': 1, '/nl': 1, '/µl': 0.001, '/ul': 0.001 },
  ddimer: { 'mg/l feu': 1, 'µg/ml feu': 1, 'ng/ml feu': 0.001, 'mg/l': 1 },
};

export interface ValidationReport {
  ok: boolean;
  errors: string[];
  warnings: string[];
  nRaw: number;
  nFreetext: number;
  nUnmapped: number;
  nMissingFlag: number;
  unmappedNames: string[];
}

export function validateSchema(anam: AnamneseJSON, labor: LabordatenJSON): ValidationReport {
  const errors: string[] = [];
  const warnings: string[] = [];
  if (!anam || typeof anam !== 'object') errors.push('Anamnese-JSON fehlt oder ist kein Objekt.');
  if (!labor || !Array.isArray(labor.laborwerte)) errors.push('Labordaten-JSON: Feld „laborwerte“ fehlt oder ist kein Array.');
  if (anam && labor && anam.fall_id !== labor.fall_id) errors.push(`fall_id stimmt nicht überein (${anam.fall_id} ≠ ${labor.fall_id}).`);
  if (anam && (typeof anam.alter !== 'number' || anam.alter < 0 || anam.alter > 120)) warnings.push('Alter fehlt oder unplausibel.');
  if (anam && !['m', 'w', 'd'].includes(anam.geschlecht)) warnings.push('Geschlecht nicht im Wertebereich {m, w, d}.');
  if (anam && (anam.gewicht_kg === null || typeof anam.gewicht_kg === 'string')) warnings.push(`Gewicht unsauber („${anam.gewicht_kg}“) → wird geparst/imputiert.`);
  if (anam && typeof anam.bekannte_gerinnungsstoerung !== 'boolean') warnings.push(`bekannte_gerinnungsstoerung ist kein Boolean („${anam.bekannte_gerinnungsstoerung}“) → Mapping ja/nein/null.`);
  const lw = labor?.laborwerte ?? [];
  const nFreetext = lw.filter((l) => typeof l.messwert !== 'number').length;
  const nMissingFlag = lw.filter((l) => l.abnormal_flag === null || l.abnormal_flag === undefined).length;
  const unmapped = lw.filter((l) => !NAME_INDEX[norm(l.laborwertname)]).map((l) => l.laborwertname);
  if (unmapped.length) warnings.push(`${unmapped.length} Laborwertname(n) nicht im Katalog: ${Array.from(new Set(unmapped)).slice(0, 3).join(', ')}`);
  if (lw.length === 0) errors.push('Keine Laborwerte vorhanden.');
  return { ok: errors.length === 0, errors, warnings, nRaw: lw.length, nFreetext, nUnmapped: unmapped.length, nMissingFlag, unmappedNames: Array.from(new Set(unmapped)) };
}

export interface ParsedValue { value: number | null; cat: string | null; censored: '<' | '>' | null; issue: string | null; needsLLM: boolean }

// Regelbasierter Parser für "unsaubere" Messwerte. Liefert needsLLM=true, wenn Freitext nicht regelbasiert interpretierbar ist.
export function parseMesswert(raw: number | string, labId: string): ParsedValue {
  const p = LAB_BY_ID[labId];
  if (p?.kind === 'categorical') return { value: null, cat: String(raw), censored: null, issue: null, needsLLM: false };
  if (typeof raw === 'number') return { value: raw, cat: null, censored: null, issue: null, needsLLM: false };
  let s = String(raw).trim();
  let censored: '<' | '>' | null = null;
  if (s.startsWith('<')) { censored = '<'; s = s.slice(1); }
  if (s.startsWith('>')) { censored = '>'; s = s.slice(1); }
  s = s.replace(',', '.').replace(/[^0-9.]+$/, '').trim();
  const num = parseFloat(s);
  if (!isNaN(num)) return { value: num, cat: null, censored, issue: censored ? `Zensierter Wert (${censored}${num})` : 'Dezimalkomma/Einheit im Wertfeld bereinigt', needsLLM: false };
  const low = String(raw).toLowerCase();
  if (/(nicht bestimmbar|unzureichend|geronnen|hämolytisch|haemolytisch)/.test(low)) return { value: null, cat: null, censored: null, issue: `Präanalytik-Freitext „${raw}“ → als fehlend behandelt`, needsLLM: false };
  return { value: null, cat: null, censored: null, issue: `Nicht interpretierbarer Freitext „${raw}“`, needsLLM: true };
}

export function mapLabName(name: string): string | null {
  return NAME_INDEX[norm(name)] ?? null;
}

export function normalizeLabs(labor: LabordatenJSON): { labs: Record<string, NormalizedLab>; issues: string[]; llmParsed: string[] } {
  const groups: Record<string, LaborwertJSON[]> = {};
  const issues: string[] = [];
  const llmParsed: string[] = [];
  for (const l of labor.laborwerte) {
    const id = mapLabName(l.laborwertname);
    if (!id) { issues.push(`Unbekannter Laborwertname „${l.laborwertname}“ → ignoriert (Kandidat für Katalogerweiterung)`); continue; }
    (groups[id] ??= []).push(l);
  }
  const labs: Record<string, NormalizedLab> = {};
  for (const [id, arr] of Object.entries(groups)) {
    const p = LAB_BY_ID[id];
    const sorted = [...arr].sort((a, b) => a.messdatum.localeCompare(b.messdatum));
    const values: { v: number; d: string }[] = [];
    let cat: string | null = null;
    let censored: '<' | '>' | null = null;
    const rawIssues: string[] = [];
    let abnormal: boolean | null = null;
    for (const m of sorted) {
      const parsed = parseMesswert(m.messwert, id);
      if (parsed.issue) rawIssues.push(parsed.issue);
      if (parsed.needsLLM) llmParsed.push(`${p.abbr}: „${m.messwert}“`);
      if (parsed.cat !== null) cat = parsed.cat;
      if (parsed.value !== null) {
        let v = parsed.value;
        const uf = UNIT_FACTORS[id];
        const u = (m.einheit || '').toLowerCase().trim();
        if (uf && uf[u] !== undefined && uf[u] !== 1) { v = v * uf[u]; rawIssues.push(`Einheit ${m.einheit} → ${p.unit} umgerechnet`); }
        values.push({ v, d: m.messdatum });
        censored = parsed.censored;
      }
      if (m.abnormal_flag === null) rawIssues.push('Abnormal-Flag fehlt → aus Referenzbereich rekonstruiert');
      abnormal = m.abnormal_flag;
    }
    const latest = values.length ? values[values.length - 1].v : null;
    if (latest !== null && p.kind === 'numeric') abnormal = latest < p.low || latest > p.high;
    let trend: NormalizedLab['trend'] = null;
    if (values.length >= 2) {
      const first = values[0].v; const last = values[values.length - 1].v;
      const rel = first === 0 ? 0 : (last - first) / Math.abs(first);
      trend = rel > 0.15 ? 'steigend' : rel < -0.15 ? 'fallend' : 'stabil';
    }
    labs[id] = {
      id, latest, latestCat: cat, min: values.length ? Math.min(...values.map((x) => x.v)) : null, max: values.length ? Math.max(...values.map((x) => x.v)) : null,
      n: arr.length, trend, abnormal, censored, rawIssues: Array.from(new Set(rawIssues)),
    };
    issues.push(...Array.from(new Set(rawIssues)).map((r) => `${p.abbr}: ${r}`));
  }
  return { labs, issues, llmParsed };
}

export function binOf(labId: string, v: number): string {
  const p = LAB_BY_ID[labId];
  const span = p.high - p.low || p.high || 1;
  if (v < p.low - 0.6 * span) return 'verylow';
  if (v < p.low) return 'low';
  if (v > p.high + 0.8 * span) return 'veryhigh';
  if (v > p.high) return 'high';
  return 'normal';
}

export function parseAnamnese(anam: AnamneseJSON): { age: number; sex: string; weight: number | null; known: boolean | null; issues: string[] } {
  const issues: string[] = [];
  let weight: number | null = null;
  if (typeof anam.gewicht_kg === 'number') weight = anam.gewicht_kg;
  else if (typeof anam.gewicht_kg === 'string') { const n = parseFloat(anam.gewicht_kg.replace(',', '.')); weight = isNaN(n) ? null : n; issues.push('Gewicht aus String geparst'); }
  else issues.push('Gewicht fehlt → Missing-Indikator gesetzt');
  let known: boolean | null = null;
  if (typeof anam.bekannte_gerinnungsstoerung === 'boolean') known = anam.bekannte_gerinnungsstoerung;
  else if (anam.bekannte_gerinnungsstoerung === 'ja') known = true;
  else if (anam.bekannte_gerinnungsstoerung === 'nein') known = false;
  else issues.push('bekannte_gerinnungsstoerung unbekannt (null)');
  return { age: anam.alter, sex: anam.geschlecht, weight, known, issues };
}

export function buildFeatures(anam: AnamneseJSON, labs: Record<string, NormalizedLab>): FeatureVector {
  const a = parseAnamnese(anam);
  const bins: Record<string, string> = {};
  const numeric: Record<string, number> = {};
  const cats: Record<string, string> = {};
  const missing: string[] = [];
  bins['sex'] = a.sex;
  bins['age'] = a.age < 2 ? 'saeugling' : a.age < 18 ? 'kind' : a.age < 45 ? 'erw_jung' : a.age < 65 ? 'erw_mittel' : 'erw_alt';
  bins['weight'] = a.weight === null ? 'missing' : a.weight < 50 ? 'niedrig' : a.weight > 100 ? 'hoch' : 'normal';
  bins['known'] = a.known === null ? 'unbekannt' : a.known ? 'ja' : 'nein';
  for (const p of LAB_PARAMETERS) {
    const l = labs[p.id];
    if (!l) { bins[p.id] = 'missing'; missing.push(p.id); continue; }
    if (p.kind === 'categorical') { const c = l.latestCat ?? 'missing'; bins[p.id] = c; cats[p.id] = c; continue; }
    if (l.latest === null) { bins[p.id] = 'missing'; missing.push(p.id); continue; }
    numeric[p.id] = l.latest;
    bins[p.id] = binOf(p.id, l.latest);
    if (l.trend) bins[p.id + '_trend'] = l.trend;
  }
  return { bins, numeric, cats, missing };
}
