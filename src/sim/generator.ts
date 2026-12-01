// Generator synthetischer Fälle: erzeugt Anamnese-JSON, Labordaten-JSON (absichtlich "unsauber")
// und einen ärztlich formulierten Diagnosetext als Zielvariable. Die Simulation bildet bewusst ab,
// dass Ärzt:innen Informationen nutzen, die NICHT in den JSONs enthalten sind (Hidden Information).

import { DIAGNOSES, DIAG_BY_ID, type DiagnosisDef, type Effect } from '../data/diagnoses';
import { LAB_BY_ID, LAB_PARAMETERS } from '../data/labParameters';
import { RNG } from './rng';
import type { AnamneseJSON, LabordatenJSON, LaborwertJSON, SimCase } from './types';

// Namensvarianten, wie sie in realen Laborsystemen (LIS) vorkommen
export const NAME_VARIANTS: Record<string, string[]> = {
  aptt: ['aPTT', 'PTT', 'Partielle Thromboplastinzeit', 'APTT (Actin FS)'],
  quick: ['Quick', 'TPZ', 'Prothrombinzeit (Quick)', 'Quick-Wert'],
  inr: ['INR', 'INR (berechnet)'],
  tz: ['TZ', 'Thrombinzeit', 'Thrombin-Zeit'],
  fib_clauss: ['Fibrinogen', 'Fibrinogen (Clauss)', 'Fibrinogen funkt.'],
  plt: ['Thrombozyten', 'Thrombozytenzahl', 'PLT', 'Thrombos'],
  f8: ['Faktor VIII', 'F VIII', 'FVIII:C', 'Faktor VIII Aktivität'],
  f9: ['Faktor IX', 'F IX'],
  vwf_ag: ['vWF-Antigen', 'VWF:Ag', 'von Willebrand Faktor Antigen'],
  vwf_ac: ['vWF-Aktivität', 'VWF:Ac', 'VWF Aktivität (GPIbM)'],
  ddimer: ['D-Dimer', 'D-Dimere', 'DDIM'],
  at: ['Antithrombin', 'AT III', 'Antithrombin III'],
  apcr: ['APC-Resistenz', 'APC-Ratio', 'APC Resistenz (Ratio)'],
  pc_act: ['Protein C', 'Protein C Aktivität', 'Prot. C'],
  ps_free: ['Protein S frei', 'freies Protein S', 'Prot. S frei Ag'],
};

// Einheitenvarianten mit Umrechnungsfaktor in die Referenzeinheit
const UNIT_VARIANTS: Record<string, { unit: string; factor: number }[]> = {
  fib_clauss: [{ unit: 'g/l', factor: 1 }, { unit: 'mg/dl', factor: 100 }],
  fib_antigen: [{ unit: 'g/l', factor: 1 }, { unit: 'mg/dl', factor: 100 }],
  plt: [{ unit: 'G/l', factor: 1 }, { unit: '/nl', factor: 1 }, { unit: '/µl', factor: 1000 }],
  aptt: [{ unit: 's', factor: 1 }, { unit: 'sek', factor: 1 }, { unit: 'Sek.', factor: 1 }],
  tz: [{ unit: 's', factor: 1 }, { unit: 'sek', factor: 1 }],
  ddimer: [{ unit: 'mg/l FEU', factor: 1 }, { unit: 'µg/ml FEU', factor: 1 }, { unit: 'ng/ml FEU', factor: 1000 }],
  homocystein: [{ unit: 'µmol/l', factor: 1 }, { unit: 'umol/l', factor: 1 }],
};

const BASIS_PANEL = ['quick', 'inr', 'aptt', 'tz', 'fib_clauss', 'plt'];

const HIDDEN_ITEMS: { id: string; text: string; sex?: 'w'; minAge?: number; maxAge?: number }[] = [
  { id: 'zn_vte', text: 'Z.n. tiefer Beinvenenthrombose' },
  { id: 'schwangerschaft', text: 'bestehende Schwangerschaft', sex: 'w', minAge: 18, maxAge: 45 },
  { id: 'ass_medik', text: 'unter Thrombozytenaggregationshemmung mit ASS 100 mg' },
  { id: 'famanamnese', text: 'positive Familienanamnese für thromboembolische Ereignisse' },
  { id: 'menorrhagie', text: 'Hypermenorrhoe', sex: 'w', minAge: 14, maxAge: 52 },
  { id: 'oak', text: 'unter oraler Antikoagulation (Apixaban 2×5 mg)' },
  { id: 'malignom', text: 'bei bekanntem Malignom', minAge: 45 },
  { id: 'praeop', text: 'präoperative Abklärung vor elektivem Eingriff' },
  { id: 'kontrazeption', text: 'unter kombinierter hormoneller Kontrazeption', sex: 'w', minAge: 15, maxAge: 50 },
];

export const HIDDEN_LABELS: Record<string, string> = Object.fromEntries(HIDDEN_ITEMS.map((h) => [h.id, h.text]));

function valueForEffect(rng: RNG, labId: string, effect: Effect): number {
  const p = LAB_BY_ID[labId];
  const span = p.high - p.low || p.high || 1;
  let v: number;
  // Wirkstoffspiegel / Anti-Xa: "normal" = kein Medikament → nahe 0
  const drugLevel = p.category === 'Antikoagulanzien-Monitoring' && p.id !== 'heparin_aptt_ratio';
  switch (effect) {
    case 'normal': v = drugLevel ? rng.range(0, 0.08 * p.high) : rng.range(p.low + 0.1 * span, p.high - 0.1 * span); break;
    case 'low': v = rng.range(Math.max(0, p.low - 0.6 * span), p.low - 0.05 * span); break;
    case 'verylow': v = rng.range(0, Math.max(0.5, p.low - 0.6 * span)); break;
    case 'high': v = rng.range(p.high + 0.05 * span, p.high + 0.8 * span); break;
    case 'veryhigh': v = rng.range(p.high + 0.8 * span, p.high + 3 * span); break;
  }
  if (p.id === 'quick' && effect === 'verylow') v = rng.range(8, 30);
  if (p.id === 'inr' && effect === 'veryhigh') v = rng.range(2.5, 6);
  if (p.id === 'inr' && effect === 'high') v = rng.range(1.2, 2.4);
  return Math.max(0, v);
}

function fmt(v: number, labId: string): number {
  const d = LAB_BY_ID[labId].decimals ?? 1;
  return Number(v.toFixed(d));
}

function addDays(iso: string, days: number): string {
  const d = new Date(iso);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function makeLabEntries(rng: RNG, labId: string, value: number | string, date: string, dirty: number): LaborwertJSON[] {
  const p = LAB_BY_ID[labId];
  const nameVariants = NAME_VARIANTS[labId];
  const name = nameVariants && rng.bool(dirty * 0.6) ? rng.pick(nameVariants) : p.name;
  let unit = p.unit;
  let num = typeof value === 'number' ? value : null;
  const uv = UNIT_VARIANTS[labId];
  if (uv && num !== null && rng.bool(dirty * 0.5)) {
    const choice = rng.pick(uv);
    unit = choice.unit;
    num = fmt(num * choice.factor, labId);
    if (choice.factor !== 1) num = Number((value as number) * choice.factor).valueOf();
  }
  const entries: LaborwertJSON[] = [];
  const abnormal = p.kind === 'numeric' && typeof value === 'number' ? value < p.low || value > p.high : null;
  let messwert: number | string = num ?? (value as string);
  let datentyp: 'numerisch' | 'freitext' = typeof messwert === 'number' ? 'numerisch' : 'freitext';
  // "Unsaubere" Daten: Freitext, Komma, Zensierung, fehlende Flags
  if (typeof messwert === 'number' && rng.bool(dirty * 0.12)) {
    const r = rng.next();
    if (r < 0.35) messwert = String(messwert).replace('.', ',');
    else if (r < 0.55 && messwert < p.low) messwert = `<${fmt(Math.max(p.low * 0.1, 1), labId)}`;
    else if (r < 0.7 && messwert > p.high) messwert = `>${fmt(p.high * 1.5, labId)}`;
    else if (r < 0.85) messwert = rng.pick(['nicht bestimmbar', 'hämolytisch', 'Probe geronnen', 's. Kommentar', 'Material unzureichend']);
    else messwert = `${messwert} ${unit}`;
    datentyp = 'freitext';
  }
  const flag: boolean | null = rng.bool(dirty * 0.08) ? null : abnormal;
  entries.push({ laborwertname: name, messwert, einheit: unit, messdatum: date, abnormal_flag: flag, datentyp });
  // Mehrfachmessungen
  if (typeof value === 'number' && rng.bool(0.3)) {
    const n = rng.int(1, 2);
    for (let i = 1; i <= n; i++) {
      const prev = fmt(Math.max(0, value * rng.range(0.85, 1.15)), labId);
      entries.push({ laborwertname: name, messwert: prev, einheit: unit, messdatum: addDays(date, -rng.int(7, 400) * i), abnormal_flag: prev < p.low || prev > p.high, datentyp: 'numerisch' });
    }
  }
  return entries;
}

const SEVERITY_WORDS = ['leichtgradig', 'mittelgradig', 'ausgeprägt'];

function physicianText(rng: RNG, anam: AnamneseJSON, diags: DiagnosisDef[], labVals: Record<string, number>, hidden: string[], borderline: boolean): string {
  const lines: string[] = [];
  const intro = rng.pick(['Diagnosen:', 'Hämostaseologische Diagnosen:', 'Beurteilung/Diagnosen:']);
  lines.push(intro);
  diags.forEach((d, i) => {
    let prefix = '';
    const sev = d.severity ? d.severity(labVals) : null;
    if (d.id === 'normal') {
      lines.push(`${i + 1}. ${rng.pick(['Kein Anhalt für eine relevante plasmatische oder thrombozytäre Gerinnungsstörung.', 'Unauffällige hämostaseologische Diagnostik, kein Hinweis auf eine hämorrhagische Diathese oder Thrombophilie.', 'Aktuell kein laborchemischer Hinweis auf eine Gerinnungsstörung.'])}`);
      return;
    }
    if (borderline && rng.bool(0.5)) prefix = rng.pick(['V.a. ', 'a.e. ', 'DD ']);
    else if (rng.bool(0.15)) prefix = rng.pick(['Laborchemisch gesicherte ', 'Gesicherte ', 'Nachgewiesene ']);
    const sevTxt = sev ? `, ${sev}` : rng.bool(0.3) ? `, ${rng.pick(SEVERITY_WORDS)}` : '';
    const icd = rng.bool(0.5) ? ` (ICD-10-GM ${d.icd10})` : '';
    const ev = d.signature.filter((s) => s.effect !== 'normal' && labVals[s.lab] !== undefined).slice(0, 3)
      .map((s) => `${LAB_BY_ID[s.lab].abbr} ${fmt(labVals[s.lab], s.lab)} ${LAB_BY_ID[s.lab].unit}`.trim()).join(', ');
    lines.push(`${i + 1}. ${prefix}${d.name}${sevTxt}${icd}${ev && rng.bool(0.7) ? ` – ${ev}` : ''}.`);
  });
  // Hidden information → nicht aus JSON ableitbar
  hidden.forEach((h) => {
    if (h.startsWith('swap:')) return;
    const t = HIDDEN_LABELS[h];
    if (t) lines.push(`${lines.length}. ${t.charAt(0).toUpperCase() + t.slice(1)}.`);
  });
  if (anam.bekannte_gerinnungsstoerung === true || anam.bekannte_gerinnungsstoerung === 'ja') {
    if (rng.bool(0.6)) lines.push('Anamnestisch vorbekannte Gerinnungsstörung.');
  }
  // DD / Ausschluss
  const dd = diags.find((d) => d.differential.length > 0 && d.id !== 'normal');
  if (dd && rng.bool(0.5)) lines.push(`DD: ${rng.pick(dd.differential)}.`);
  // Empfehlung
  const main = diags.find((d) => d.id !== 'normal') ?? diags[0];
  if (rng.bool(0.8)) lines.push(`${rng.pick(['Empfehlung:', 'Prozedere:'])} ${main.empfehlung}`);
  if (rng.bool(0.3)) lines.push(rng.pick(['Kontrolle in 3 Monaten empfohlen.', 'Bestätigung in einer zweiten Probe erforderlich.', 'Wiedervorstellung mit Befunden in der Gerinnungsambulanz.']));
  return lines.join('\n');
}

export interface GeneratorOptions {
  n: number;
  seed: number;
  dirtiness: number; // 0..1
  hiddenInfoRate: number; // 0..1 Skalierung der hiddenInfoDependency
  maxDiagnoses: number;
}

export function generateDataset(opts: GeneratorOptions): SimCase[] {
  const rng = new RNG(opts.seed);
  const cases: SimCase[] = [];
  const nPatients = Math.max(1, Math.round(opts.n * 0.82)); // ~18 % Wiederholungsfälle desselben Patienten
  const patientSex: Record<string, 'm' | 'w'> = {};
  const patientAge: Record<string, number> = {};

  for (let i = 0; i < opts.n; i++) {
    const pid = `P-${String(rng.int(1, nPatients)).padStart(5, '0')}`;
    if (!patientSex[pid]) {
      patientSex[pid] = rng.bool(0.55) ? 'w' : 'm';
      patientAge[pid] = Math.round(Math.min(95, Math.max(1, rng.gauss(46, 20))));
    }
    const sex = patientSex[pid];
    const age = patientAge[pid];
    const fallId = `F-${String(i + 1).padStart(6, '0')}`;
    const date = `20${rng.int(19, 25)}-${String(rng.int(1, 12)).padStart(2, '0')}-${String(rng.int(1, 28)).padStart(2, '0')}`;

    // Diagnosen ziehen
    const eligible = DIAGNOSES.filter((d) => !d.sex || d.sex === sex);
    const nDiag = rng.weighted([1, 2, 3].slice(0, opts.maxDiagnoses), [0.62, 0.3, 0.08].slice(0, opts.maxDiagnoses));
    const chosen: DiagnosisDef[] = [];
    let guard = 0;
    while (chosen.length < nDiag && guard++ < 30) {
      const d = rng.weighted(eligible, eligible.map((e) => e.weight));
      if (chosen.includes(d)) continue;
      if (d.id === 'normal' && chosen.length > 0) continue;
      if (chosen.some((c) => c.id === 'normal')) break;
      // Inkompatible Kombinationen vermeiden
      if (chosen.some((c) => c.group === 'Medikamenteneffekt') && d.group === 'Medikamenteneffekt') continue;
      if ((d.id === 'fvl' && chosen.some((c) => c.id === 'fvl_hom')) || (d.id === 'fvl_hom' && chosen.some((c) => c.id === 'fvl'))) continue;
      chosen.push(d);
    }
    if (chosen.length === 0) chosen.push(DIAG_BY_ID.normal);

    // Laborwerte bestimmen
    const labVals: Record<string, number> = {};
    const labCats: Record<string, string> = {};
    const measured = new Set<string>();
    const effectOf: Record<string, Effect> = {};
    for (const d of chosen) {
      for (const s of d.signature) {
        if (!rng.bool(s.prob ?? 0.9)) continue;
        measured.add(s.lab);
        const prevEff = effectOf[s.lab];
        // Bei Kombinationen gewinnt der pathologische Effekt
        if (!prevEff || prevEff === 'normal') effectOf[s.lab] = s.effect;
        if (s.cat) labCats[s.lab] = s.cat;
      }
      d.extraLabs?.forEach((l) => rng.bool(0.8) && measured.add(l));
    }
    BASIS_PANEL.forEach((l) => rng.bool(0.9) && measured.add(l));
    // Zufällig weitere (meist normale) Parameter
    for (let k = 0; k < rng.int(1, 6); k++) measured.add(rng.pick(LAB_PARAMETERS).id);

    let borderline = false;
    const entries: LaborwertJSON[] = [];
    for (const labId of measured) {
      const p = LAB_BY_ID[labId];
      if (p.kind === 'categorical') {
        const cat = labCats[labId] ?? p.categories![0];
        labCats[labId] = cat;
        entries.push({ laborwertname: p.name, messwert: cat, einheit: '', messdatum: date, abnormal_flag: cat !== p.categories![0], datentyp: 'freitext' });
        continue;
      }
      let eff: Effect = effectOf[labId] ?? 'normal';
      // Rauschen: grenzwertige Fälle (realistische Überlappung)
      if (eff !== 'normal' && rng.bool(0.12)) { borderline = true; }
      let v = valueForEffect(rng, labId, eff);
      if (borderline && eff !== 'normal') v = (v + (eff.includes('low') ? p.low : p.high)) / 2;
      if (eff === 'normal' && rng.bool(0.04)) { v = valueForEffect(rng, labId, rng.pick(['low', 'high'] as Effect[])); } // Zufällige Ausreißer
      // Physiologie: Blutgruppe 0 senkt VWF
      if ((labId === 'vwf_ag' || labId === 'vwf_ac') && labCats.blutgruppe === '0') v *= 0.8;
      v = fmt(v, labId);
      labVals[labId] = v;
      entries.push(...makeLabEntries(rng, labId, v, date, opts.dirtiness));
    }

    // Hidden information (ärztliches Wissen außerhalb der JSONs)
    const hidden: string[] = [];
    let labelDiags = [...chosen];
    for (const d of chosen) {
      if (rng.bool(d.hiddenInfoDependency * opts.hiddenInfoRate)) {
        const cand = HIDDEN_ITEMS.filter((h) => (!h.sex || h.sex === sex) && (!h.minAge || age >= h.minAge) && (!h.maxAge || age <= h.maxAge));
        hidden.push(rng.pick(cand).id);
      }
    }
    // Label-Swap: identisches Labormuster, unterschiedliche Diagnose durch Medikationswissen
    const swaps: Record<string, string> = { vitk: 'vka', vka: 'vitk', thrombopathie: 'ass', ass: 'thrombopathie' };
    labelDiags = labelDiags.map((d) => {
      const t = swaps[d.id];
      if (t && rng.bool(0.3 * opts.hiddenInfoRate)) { hidden.push(`swap:${d.id}->${t}`); return DIAG_BY_ID[t]; }
      return d;
    });

    const anam: AnamneseJSON = {
      fall_id: fallId,
      patient_id: pid,
      alter: age,
      geschlecht: sex,
      gewicht_kg: rng.bool(opts.dirtiness * 0.05) ? null : rng.bool(opts.dirtiness * 0.05) ? `${Math.round(rng.gauss(76, 15))} kg` : Math.round(Math.min(160, Math.max(10, rng.gauss(age < 16 ? 35 : 77, 16))) * 10) / 10,
      bekannte_gerinnungsstoerung: rng.bool(opts.dirtiness * 0.1) ? rng.pick(['ja', 'nein', null] as const) : chosen.some((d) => d.group !== 'Artefakt / Normalbefund' && d.group !== 'Medikamenteneffekt') ? rng.bool(0.45) : rng.bool(0.08),
    };
    const labor: LabordatenJSON = { fall_id: fallId, laborwerte: rng.shuffle(entries) };
    const text = physicianText(rng, anam, labelDiags, labVals, hidden, borderline);
    cases.push({ id: fallId, anamnese: anam, labor, trueDiagnoses: Array.from(new Set(labelDiags.map((d) => d.id))), hiddenDiagnoses: hidden, physicianText: text, split: 'train' });
  }

  // Patientenbasierter Split (GroupSplit) → kein Leakage zwischen Train/Val/Test
  const pids = Array.from(new Set(cases.map((c) => c.anamnese.patient_id)));
  const shuffled = rng.shuffle(pids);
  const splitOf: Record<string, SimCase['split']> = {};
  shuffled.forEach((p, idx) => {
    const f = idx / shuffled.length;
    splitOf[p] = f < 0.7 ? 'train' : f < 0.85 ? 'val' : 'test';
  });
  cases.forEach((c) => (c.split = splitOf[c.anamnese.patient_id]));
  return cases;
}

export function generateSingleCase(seed: number, dirtiness = 0.5): SimCase {
  return generateDataset({ n: 1, seed, dirtiness, hiddenInfoRate: 1, maxDiagnoses: 3 })[0];
}
