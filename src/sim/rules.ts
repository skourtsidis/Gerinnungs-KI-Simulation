// Stufe 5: Regelbasierte Plausibilitäts- und Bestätigungsschicht (leitlinienorientierte Entscheidungsregeln).
// Ergebnis pro Diagnose: confirmed (Bestätigungstest positiv), excluded (harter Ausschluss) und Hinweise.
// Begründung der Architektur: Ein lernendes Modell darf in der Medizin eine "gesicherte" Diagnose nur aussprechen,
// wenn ein nachvollziehbares, auditierbares Kriterium erfüllt ist → Regeln als Sicherheitsnetz (Guardrails).

import type { FeatureVector } from './types';

export interface RuleResult { confirmed: boolean; excluded: boolean; hints: string[]; evidence: string[] }

type Rule = (f: FeatureVector) => RuleResult;

const n = (f: FeatureVector, id: string) => f.numeric[id];
const has = (f: FeatureVector, id: string) => f.numeric[id] !== undefined;
const bin = (f: FeatureVector, id: string) => f.bins[id];

function res(confirmed = false, excluded = false, hints: string[] = [], evidence: string[] = []): RuleResult {
  return { confirmed, excluded, hints, evidence };
}

export const RULES: Record<string, Rule> = {
  haemA: (f) => {
    const ev: string[] = [];
    if (has(f, 'f8') && n(f, 'f8') < 40) ev.push(`FVIII:C ${n(f, 'f8')} % (< 40 %)`);
    if (bin(f, 'aptt') === 'high' || bin(f, 'aptt') === 'veryhigh') ev.push('aPTT verlängert');
    const vwfNormal = !has(f, 'vwf_ag') || bin(f, 'vwf_ag') === 'normal' || bin(f, 'vwf_ag') === 'high';
    const hints: string[] = [];
    if (f.bins.sex === 'w') hints.push('Weibliches Geschlecht: Konduktorin oder VWS Typ 2N erwägen');
    if (!vwfNormal) hints.push('VWF ebenfalls erniedrigt → VWS wahrscheinlicher als Hämophilie A');
    if (has(f, 'f8_inh') && n(f, 'f8_inh') > 0.6) { hints.push('Hemmkörper nachweisbar → erworbene Hämophilie / Hemmkörperhämophilie'); return res(false, false, hints, ev); }
    return res(has(f, 'f8') && n(f, 'f8') < 40 && vwfNormal, has(f, 'f8') && n(f, 'f8') >= 50, hints, ev);
  },
  haemB: (f) => res(has(f, 'f9') && n(f, 'f9') < 40 && bin(f, 'f2') !== 'low' && bin(f, 'f7') !== 'low', has(f, 'f9') && n(f, 'f9') >= 60, [], has(f, 'f9') && n(f, 'f9') < 40 ? [`FIX ${n(f, 'f9')} %`] : []),
  vws1: (f) => {
    const ag = n(f, 'vwf_ag'); const ac = n(f, 'vwf_ac') ?? n(f, 'vwf_rco');
    const ev: string[] = [];
    if (ag !== undefined && ag < 50) ev.push(`VWF:Ag ${ag} %`);
    if (ac !== undefined && ac < 50) ev.push(`VWF-Aktivität ${ac} %`);
    const ratioOk = ag === undefined || ac === undefined || ag === 0 || ac / ag >= 0.7;
    const hints: string[] = [];
    if (ag !== undefined && ag >= 30 && ag < 50) hints.push('VWF:Ag 30–50 %: „Low VWF“ – Diagnose nur mit auffälligem Blutungsscore (ISTH-BAT), der nicht in den Daten vorliegt');
    if (f.cats.blutgruppe === '0') hints.push('Blutgruppe 0: physiologisch niedrigere VWF-Spiegel berücksichtigen');
    return res(ag !== undefined && ag < 30 && ratioOk, ag !== undefined && ag >= 60 && (ac === undefined || ac >= 60), hints, ev);
  },
  vws2: (f) => {
    const ag = n(f, 'vwf_ag'); const ac = n(f, 'vwf_ac') ?? n(f, 'vwf_rco');
    const ratio = ag && ac !== undefined ? ac / ag : undefined;
    const ev = ratio !== undefined && ratio < 0.7 ? [`VWF-Aktivität/Antigen-Quotient ${ratio.toFixed(2)} (< 0,7)`] : [];
    const mult = f.cats.vwf_multimer;
    if (mult && mult !== 'normale Multimerverteilung') ev.push(`Multimere: ${mult}`);
    return res(ratio !== undefined && ratio < 0.7 && ac !== undefined && ac < 50, ratio !== undefined && ratio >= 0.8, [], ev);
  },
  f7def: (f) => res(has(f, 'f7') && n(f, 'f7') < 50 && bin(f, 'f2') !== 'low' && bin(f, 'f10') !== 'low' && bin(f, 'f5') !== 'low', has(f, 'f7') && n(f, 'f7') >= 70, bin(f, 'f2') === 'low' ? ['FII ebenfalls erniedrigt → Vitamin-K-Mangel/VKA wahrscheinlicher'] : [], has(f, 'f7') && n(f, 'f7') < 50 ? [`FVII ${n(f, 'f7')} %`] : []),
  f13def: (f) => res(has(f, 'f13') && n(f, 'f13') < 50, has(f, 'f13') && n(f, 'f13') >= 70, [], has(f, 'f13') && n(f, 'f13') < 70 ? [`FXIII ${n(f, 'f13')} %`] : []),
  erwHaemA: (f) => res(has(f, 'f8_inh') && n(f, 'f8_inh') > 0.6 && has(f, 'f8') && n(f, 'f8') < 40, has(f, 'f8_inh') && n(f, 'f8_inh') <= 0.6, [], has(f, 'f8_inh') && n(f, 'f8_inh') > 0.6 ? [`FVIII-Hemmkörper ${n(f, 'f8_inh')} BE/ml`, 'Mischtest ohne Korrektur'] : []),
  thrombopathie: (f) => {
    const low = ['lta_adp', 'lta_coll', 'lta_epi'].filter((k) => bin(f, k) === 'low' || bin(f, k) === 'verylow');
    const ev = low.map((k) => `${k.replace('lta_', 'LTA ').toUpperCase()} vermindert`);
    const hints = ['Medikamentenanamnese (ASS/NSAR/SSRI) nicht in den Daten → medikamentöse Ursache nicht abgrenzbar'];
    return res(low.length >= 2 && bin(f, 'plt') !== 'low', low.length === 0 && has(f, 'lta_adp'), hints, ev);
  },
  ass: (f) => res((bin(f, 'lta_aa') === 'verylow' || bin(f, 'lta_aa') === 'low') && bin(f, 'lta_adp') !== 'low', has(f, 'lta_aa') && bin(f, 'lta_aa') === 'normal', ['Einnahme von ASS nicht dokumentiert – Muster (Arachidonsäure-Aggregation aufgehoben, PFA-EPI verlängert, PFA-ADP normal) ist typisch'], bin(f, 'lta_aa') === 'verylow' ? ['Arachidonsäure-induzierte Aggregation aufgehoben'] : []),
  thrombopenie: (f) => {
    const plt = n(f, 'plt'); const cit = n(f, 'plt_citrat');
    const pseudo = cit !== undefined && cit >= 150;
    return res(plt !== undefined && plt < 150 && !pseudo, plt !== undefined && plt >= 150, pseudo ? ['Citrat-Thrombozyten normal → Pseudothrombozytopenie'] : [], plt !== undefined && plt < 150 ? [`Thrombozyten ${plt} G/l`] : []);
  },
  pseudothrombopenie: (f) => { const plt = n(f, 'plt'); const cit = n(f, 'plt_citrat'); return res(plt !== undefined && plt < 150 && cit !== undefined && cit >= 150, cit !== undefined && cit < 150, [], cit !== undefined && cit >= 150 && plt !== undefined && plt < 150 ? [`EDTA ${plt} G/l vs. Citrat ${cit} G/l`] : []); },
  hit: (f) => res(f.cats.hipa === 'positiv' || (has(f, 'hit_elisa') && n(f, 'hit_elisa') > 1.0 && bin(f, 'plt') === 'low'), has(f, 'hit_elisa') && n(f, 'hit_elisa') <= 0.4, ['Heparinexposition und 4T-Score klinisch zu erheben (nicht in den Daten)'], has(f, 'hit_elisa') && n(f, 'hit_elisa') > 0.4 ? [`HIT-ELISA OD ${n(f, 'hit_elisa')}`] : []),
  dic: (f) => {
    // vereinfachter ISTH-DIC-Score
    let score = 0; const ev: string[] = [];
    const plt = n(f, 'plt'); if (plt !== undefined) { if (plt < 50) score += 2; else if (plt < 100) score += 1; }
    const dd = n(f, 'ddimer'); if (dd !== undefined) { if (dd > 4) score += 3; else if (dd > 0.5) score += 2; }
    const q = n(f, 'quick'); if (q !== undefined) { if (q < 40) score += 2; else if (q < 60) score += 1; }
    const fib = n(f, 'fib_clauss'); if (fib !== undefined && fib < 1.0) score += 1;
    if (score > 0) ev.push(`ISTH-DIC-Score (vereinfacht) = ${score}`);
    return res(score >= 5, score <= 2 && plt !== undefined && dd !== undefined, score >= 5 ? ['Score ≥ 5 → overt DIC; Grunderkrankung nicht in den Daten'] : [], ev);
  },
  leber: (f) => res(bin(f, 'f5') === 'low' && (bin(f, 'quick') === 'low' || bin(f, 'quick') === 'verylow') && bin(f, 'f7') === 'low', bin(f, 'f5') === 'normal' && bin(f, 'quick') === 'normal', ['FV erniedrigt (nicht Vitamin-K-abhängig) spricht für Synthesestörung'], bin(f, 'f5') === 'low' ? ['FV erniedrigt', 'Quick erniedrigt'] : []),
  vitk: (f) => res(bin(f, 'f7') === 'low' && bin(f, 'f2') === 'low' && bin(f, 'f5') === 'normal' && bin(f, 'inr') !== 'veryhigh', bin(f, 'quick') === 'normal', ['Muster laborchemisch NICHT von VKA-Therapie unterscheidbar – Medikation fehlt in den Daten'], bin(f, 'f7') === 'low' && bin(f, 'f5') === 'normal' ? ['Vitamin-K-abhängige Faktoren ↓, FV normal'] : []),
  vka: (f) => res(bin(f, 'inr') === 'veryhigh' && bin(f, 'f5') === 'normal' && (bin(f, 'f7') === 'verylow' || bin(f, 'f7') === 'low'), bin(f, 'quick') === 'normal', ['INR im therapeutischen Bereich spricht für VKA; Medikation nicht dokumentiert'], bin(f, 'inr') === 'veryhigh' ? [`INR ${n(f, 'inr')}`] : []),
  doak: (f) => { const lvl = n(f, 'riva') ?? n(f, 'apix') ?? n(f, 'edox'); return res(lvl !== undefined && lvl > 30, lvl !== undefined && lvl <= 20, lvl === undefined ? ['Substanzspiegel nicht gemessen → Effekt nur indirekt (Quick ↓/aPTT ↑/dRVVT ↑) vermutbar'] : [], lvl !== undefined && lvl > 30 ? [`Anti-Xa-Spiegel ${lvl} ng/ml`] : []); },
  dabigatran: (f) => res((bin(f, 'tz') === 'veryhigh' && bin(f, 'reptilase') === 'normal' && (n(f, 'dabi') ?? 0) > 30) || (has(f, 'dabi') && n(f, 'dabi') > 30), bin(f, 'tz') === 'normal', [], bin(f, 'tz') === 'veryhigh' ? ['Thrombinzeit stark verlängert'] : []),
  heparin: (f) => res(bin(f, 'tz') === 'veryhigh' && bin(f, 'reptilase') === 'normal' && (has(f, 'axa_ufh') ? n(f, 'axa_ufh') > 0.1 : true) && !has(f, 'dabi'), bin(f, 'tz') === 'normal' && bin(f, 'aptt') === 'normal', ['Reptilasezeit normal bei verlängerter TZ = Heparin (oder Dabigatran)'], bin(f, 'tz') === 'veryhigh' && bin(f, 'reptilase') === 'normal' ? ['TZ ↑ bei normaler Reptilasezeit'] : []),
  fvl: (f) => res(f.cats.fvl === 'heterozygot', f.cats.fvl === 'Wildtyp' || f.cats.fvl === 'homozygot' || (has(f, 'apcr') && n(f, 'apcr') >= 2.5), !f.cats.fvl && has(f, 'apcr') && n(f, 'apcr') < 2 ? ['APC-Ratio erniedrigt ohne Genotyp → Bestätigung molekulargenetisch erforderlich (GenDG-Einwilligung!)'] : [], f.cats.fvl === 'heterozygot' ? ['FV-Leiden heterozygot'] : has(f, 'apcr') && n(f, 'apcr') < 2 ? [`APC-Ratio ${n(f, 'apcr')}`] : []),
  fvl_hom: (f) => res(f.cats.fvl === 'homozygot', f.cats.fvl !== undefined && f.cats.fvl !== 'homozygot', [], f.cats.fvl === 'homozygot' ? ['FV-Leiden homozygot'] : []),
  ptmut: (f) => res(f.cats.pt_mut === 'heterozygot' || f.cats.pt_mut === 'homozygot', f.cats.pt_mut === 'Wildtyp', [], f.cats.pt_mut && f.cats.pt_mut !== 'Wildtyp' ? [`Prothrombin-Mutation ${f.cats.pt_mut}`] : []),
  atdef: (f) => res(has(f, 'at') && n(f, 'at') < 70, has(f, 'at') && n(f, 'at') >= 80, ['Erworbene Ursachen (Heparin, Leber, nephrotisches Syndrom) nicht ausschließbar; Bestätigung in zweiter Probe'], has(f, 'at') && n(f, 'at') < 80 ? [`Antithrombin ${n(f, 'at')} %`] : []),
  pcdef: (f) => res(has(f, 'pc_act') && n(f, 'pc_act') < 60 && bin(f, 'f7') !== 'low' && bin(f, 'quick') !== 'low', has(f, 'pc_act') && n(f, 'pc_act') >= 70, bin(f, 'f7') === 'low' ? ['Gleichzeitig FVII ↓ → VKA/Vitamin-K-Mangel; Protein C nicht verwertbar'] : [], has(f, 'pc_act') && n(f, 'pc_act') < 70 ? [`Protein C ${n(f, 'pc_act')} %`] : []),
  psdef: (f) => res(has(f, 'ps_free') && n(f, 'ps_free') < 50 && bin(f, 'crp') !== 'high', has(f, 'ps_free') && n(f, 'ps_free') >= 60, ['Schwangerschaft/Östrogene/Akute-Phase als Ursache nicht ausschließbar – Kontrolle zwingend'], has(f, 'ps_free') && n(f, 'ps_free') < 60 ? [`freies Protein S ${n(f, 'ps_free')} %`] : []),
  aps: (f) => {
    const la = f.cats.la_result === 'positiv' || (has(f, 'la_drvvt_ratio') && n(f, 'la_drvvt_ratio') > 1.2);
    const ab = (n(f, 'acl_igg') ?? 0) > 40 || (n(f, 'ab2gp1_igg') ?? 0) > 40;
    const ev: string[] = []; if (la) ev.push('Lupusantikoagulans positiv'); if (ab) ev.push('aCL/aβ2GPI IgG mittel-/hochtitrig');
    const hints = ['Persistenz über ≥ 12 Wochen und klinisches Kriterium erforderlich (nicht in den Daten); DOAK-Interferenz prüfen'];
    if (f.cats.la_result === 'nicht beurteilbar (Antikoagulation)') hints.push('LA unter Antikoagulation nicht beurteilbar');
    return res(la, f.cats.la_result === 'negativ' && !ab, hints, ev);
  },
  f8high: (f) => res(has(f, 'f8') && n(f, 'f8') > 150 && bin(f, 'crp') === 'normal' && (n(f, 'f8_persist') ?? 999) > 150, has(f, 'f8') && n(f, 'f8') <= 150, bin(f, 'crp') === 'high' || !has(f, 'crp') ? ['Akute-Phase nicht ausgeschlossen (CRP ↑ oder fehlt) → Kontrolle in 3 Monaten'] : [], has(f, 'f8') && n(f, 'f8') > 150 ? [`FVIII:C ${n(f, 'f8')} %`] : []),
  hyperhcy: (f) => res(has(f, 'homocystein') && n(f, 'homocystein') > 15, has(f, 'homocystein') && n(f, 'homocystein') <= 12, [], has(f, 'homocystein') && n(f, 'homocystein') > 12 ? [`Homocystein ${n(f, 'homocystein')} µmol/l`] : []),
  lpa: (f) => res(has(f, 'lpa') && n(f, 'lpa') > 125, has(f, 'lpa') && n(f, 'lpa') <= 75, [], has(f, 'lpa') && n(f, 'lpa') > 75 ? [`Lp(a) ${n(f, 'lpa')} nmol/l`] : []),
  f12def: (f) => res(has(f, 'f12') && n(f, 'f12') < 40 && bin(f, 'f8') !== 'low' && bin(f, 'f9') !== 'low', has(f, 'f12') && n(f, 'f12') >= 70, ['Keine Blutungsneigung – wichtig zur Vermeidung präoperativer Fehlinterpretation der aPTT'], has(f, 'f12') && n(f, 'f12') < 40 ? [`FXII ${n(f, 'f12')} %`, 'aPTT isoliert verlängert'] : []),
  dysfib: (f) => { const fn = n(f, 'fib_clauss'); const ag = n(f, 'fib_antigen'); const q = fn !== undefined && ag ? fn / ag : undefined; return res(q !== undefined && q < 0.7 && bin(f, 'reptilase') === 'high', q !== undefined && q >= 0.8, [], q !== undefined && q < 0.7 ? [`Fibrinogen funktionell/Antigen ${q.toFixed(2)}`] : []); },
  hyperfibrinolyse: (f) => res(bin(f, 'extem_ml') === 'veryhigh' || (bin(f, 'a2ap') === 'low' && bin(f, 'ddimer') === 'veryhigh'), bin(f, 'extem_ml') === 'normal', [], bin(f, 'extem_ml') === 'veryhigh' ? [`EXTEM ML ${n(f, 'extem_ml')} %`] : []),
  ttp: (f) => res(has(f, 'adamts13') && n(f, 'adamts13') < 10, has(f, 'adamts13') && n(f, 'adamts13') >= 40, ['NOTFALL – sofortige hämatologische Vorstellung'], has(f, 'adamts13') && n(f, 'adamts13') < 10 ? [`ADAMTS13 ${n(f, 'adamts13')} %`] : []),
  normal: (f) => {
    const abnormal = Object.keys(f.numeric).filter((k) => f.bins[k] !== 'normal');
    return res(abnormal.length === 0 && Object.keys(f.numeric).length >= 4, abnormal.length >= 2, [], abnormal.length === 0 ? ['Alle gemessenen Parameter im Referenzbereich'] : []);
  },
};

export function applyRules(f: FeatureVector): Record<string, RuleResult> {
  const out: Record<string, RuleResult> = {};
  for (const [id, rule] of Object.entries(RULES)) out[id] = rule(f);
  return out;
}

// Globale Sicherheits-/Kontextwarnungen (unabhängig von Einzeldiagnosen)
export function contextWarnings(f: FeatureVector): string[] {
  const w: string[] = [];
  const doakLvl = f.numeric.riva ?? f.numeric.apix ?? f.numeric.edox;
  if ((doakLvl !== undefined && doakLvl > 30) || f.bins.inr === 'veryhigh' || f.bins.tz === 'veryhigh') w.push('Antikoagulanzien-Effekt wahrscheinlich: funktionelle Thrombophilie-Tests (LA, APC-Resistenz, Protein C/S) nur eingeschränkt verwertbar.');
  if (f.bins.crp === 'high' || f.bins.crp === 'veryhigh') w.push('Akute-Phase-Reaktion (CRP ↑): VWF, FVIII, Fibrinogen falsch hoch, Protein S falsch niedrig möglich.');
  if (f.bins.sex === 'w' && (f.bins.age === 'erw_jung')) w.push('Frau im gebärfähigen Alter: Schwangerschaft/hormonelle Kontrazeption (nicht in den Daten) beeinflussen VWF, FVIII, Protein S, APC-Ratio.');
  if (f.bins.age === 'saeugling' || f.bins.age === 'kind') w.push('Pädiatrischer Patient: altersabhängige Referenzbereiche („developmental hemostasis“) erforderlich – Erwachsenenreferenzen nur eingeschränkt gültig.');
  if (f.numeric.hkt !== undefined && f.numeric.hkt > 55) w.push('Hämatokrit > 55 %: Citratüberschuss → falsch verlängerte Gerinnungszeiten (Präanalytik).');
  return w;
}
