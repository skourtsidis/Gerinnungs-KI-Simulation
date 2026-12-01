// Diagnosekatalog der Simulation. Jede Diagnose besitzt eine "Laborsignatur", mit der synthetische
// Fälle erzeugt werden, sowie Metadaten (ICD-10-GM, Differenzialdiagnosen, Abhängigkeit von Informationen,
// die NICHT in den JSON-Eingaben enthalten sind → Label-Rauschen / "Hidden Information").

export type Effect = 'low' | 'verylow' | 'high' | 'veryhigh' | 'normal';

export interface LabSignature {
  lab: string; // LabParameter.id
  effect: Effect;
  prob?: number; // Wahrscheinlichkeit, dass der Wert überhaupt gemessen wurde (Default 0.9)
  cat?: string; // kategorialer Zielwert
}

export type DiagnosisGroup =
  | 'Hämorrhagische Diathese'
  | 'Thrombophilie'
  | 'Medikamenteneffekt'
  | 'Erworbene Koagulopathie'
  | 'Thrombozytäre Störung'
  | 'Artefakt / Normalbefund';

export interface DiagnosisDef {
  id: string;
  name: string; // kanonische deutsche Bezeichnung
  icd10: string; // ICD-10-GM
  group: DiagnosisGroup;
  weight: number; // relative Häufigkeit im synthetischen Datensatz
  sex?: 'm' | 'w';
  signature: LabSignature[];
  extraLabs?: string[]; // zusätzlich häufig mitbestimmte (meist normale) Parameter
  differential: string[]; // typische DD
  hiddenInfoDependency: number; // 0..1: Anteil der Fälle, in denen der Arzt Informationen außerhalb der JSONs nutzte
  hiddenInfoHint: string; // welche Information fehlt typischerweise
  severity?: (labs: Record<string, number>) => string | null;
  empfehlung: string;
}

export const DIAGNOSES: DiagnosisDef[] = [
  {
    id: 'normal', name: 'Kein Anhalt für eine plasmatische oder thrombozytäre Gerinnungsstörung', icd10: 'Z01.7', group: 'Artefakt / Normalbefund', weight: 18,
    signature: [], extraLabs: ['quick', 'inr', 'aptt', 'tz', 'fib_clauss', 'plt', 'vwf_ag', 'vwf_ac', 'f8', 'f13', 'pfa_epi', 'pfa_adp'],
    differential: ['leichte Thrombozytopathie (nicht ausgeschlossen)', 'VWS Typ 1 bei Akute-Phase maskiert'],
    hiddenInfoDependency: 0.1, hiddenInfoHint: 'Blutungsanamnese (ISTH-BAT-Score) zur Einordnung der klinischen Relevanz',
    empfehlung: 'Bei persistierender klinischer Blutungsneigung Wiederholung der Diagnostik außerhalb einer Akute-Phase-Reaktion.'
  },
  {
    id: 'haemA', name: 'Hämophilie A (hereditärer Faktor-VIII-Mangel)', icd10: 'D66', group: 'Hämorrhagische Diathese', weight: 6, sex: 'm',
    signature: [
      { lab: 'aptt', effect: 'high' }, { lab: 'f8', effect: 'verylow' }, { lab: 'f8_chrom', effect: 'verylow', prob: 0.6 },
      { lab: 'vwf_ag', effect: 'normal' }, { lab: 'vwf_ac', effect: 'normal' }, { lab: 'quick', effect: 'normal' }, { lab: 'f9', effect: 'normal', prob: 0.7 }, { lab: 'f8_inh', effect: 'normal', prob: 0.5 },
    ],
    differential: ['Von-Willebrand-Syndrom Typ 2N', 'erworbene Hämophilie A', 'Konduktorinnenstatus'],
    hiddenInfoDependency: 0.25, hiddenInfoHint: 'Familienanamnese (X-chromosomal), Gelenkblutungen, Substitutionstherapie',
    severity: (l) => l.f8 === undefined ? null : l.f8 < 1 ? 'schwere Form (FVIII:C < 1 %)' : l.f8 < 5 ? 'mittelschwere Form (FVIII:C 1–5 %)' : 'leichte Form (FVIII:C 5–40 %)',
    empfehlung: 'Anbindung an ein Hämophiliezentrum, Notfallausweis, Genetik (F8) inkl. Konduktorinnendiagnostik.'
  },
  {
    id: 'haemB', name: 'Hämophilie B (hereditärer Faktor-IX-Mangel)', icd10: 'D67', group: 'Hämorrhagische Diathese', weight: 2, sex: 'm',
    signature: [{ lab: 'aptt', effect: 'high' }, { lab: 'f9', effect: 'verylow' }, { lab: 'f8', effect: 'normal' }, { lab: 'quick', effect: 'normal' }, { lab: 'f9_inh', effect: 'normal', prob: 0.4 }],
    differential: ['Vitamin-K-Mangel (dann auch FII/VII/X ↓)', 'Hämophilie A'],
    hiddenInfoDependency: 0.25, hiddenInfoHint: 'Familienanamnese, Blutungsereignisse',
    severity: (l) => l.f9 === undefined ? null : l.f9 < 1 ? 'schwere Form' : l.f9 < 5 ? 'mittelschwere Form' : 'leichte Form',
    empfehlung: 'Hämophiliezentrum, Notfallausweis, molekulargenetische Sicherung (F9).'
  },
  {
    id: 'vws1', name: 'Von-Willebrand-Syndrom Typ 1', icd10: 'D68.0', group: 'Hämorrhagische Diathese', weight: 9,
    signature: [
      { lab: 'vwf_ag', effect: 'low' }, { lab: 'vwf_ac', effect: 'low' }, { lab: 'vwf_rco', effect: 'low', prob: 0.6 }, { lab: 'vwf_ratio', effect: 'normal', prob: 0.7 },
      { lab: 'f8', effect: 'low' }, { lab: 'pfa_epi', effect: 'high', prob: 0.8 }, { lab: 'pfa_adp', effect: 'high', prob: 0.6 }, { lab: 'aptt', effect: 'high', prob: 0.5 }, { lab: 'blutgruppe', effect: 'normal', cat: '0', prob: 0.6 },
    ],
    differential: ['Low VWF (30–50 %)', 'physiologisch niedriger VWF bei Blutgruppe 0', 'VWS Typ 2'],
    hiddenInfoDependency: 0.3, hiddenInfoHint: 'ISTH-BAT-Blutungsscore, Menorrhagie, Östrogeneinnahme (hebt VWF an), Familienanamnese',
    severity: (l) => l.vwf_ag === undefined ? null : l.vwf_ag < 30 ? 'VWF:Ag < 30 % (gesichert)' : 'VWF:Ag 30–50 % („Low VWF“, Blutungsscore entscheidend)',
    empfehlung: 'Desmopressin-Testung (DDAVP), Wiederholungsmessung (VWF ist Akute-Phase-Protein), Aufklärung Notfallausweis.'
  },
  {
    id: 'vws2', name: 'Von-Willebrand-Syndrom Typ 2 (qualitativer Defekt)', icd10: 'D68.0', group: 'Hämorrhagische Diathese', weight: 3,
    signature: [
      { lab: 'vwf_ag', effect: 'low' }, { lab: 'vwf_ac', effect: 'verylow' }, { lab: 'vwf_rco', effect: 'verylow', prob: 0.7 }, { lab: 'vwf_cb', effect: 'verylow', prob: 0.6 }, { lab: 'vwf_ratio', effect: 'low' },
      { lab: 'vwf_multimer', effect: 'normal', cat: 'Verlust großer Multimere', prob: 0.6 }, { lab: 'f8', effect: 'low', prob: 0.7 }, { lab: 'pfa_epi', effect: 'veryhigh' }, { lab: 'pfa_adp', effect: 'high' },
    ],
    differential: ['VWS Typ 2A vs. 2B (RIPA)', 'VWS Typ 2M', 'Plättchentyp-VWS'],
    hiddenInfoDependency: 0.2, hiddenInfoHint: 'Thrombozytopenie-Episoden (Typ 2B), Familienanamnese',
    empfehlung: 'Multimeranalyse und RIPA zur Subtypisierung, VWF-Genetik, Desmopressin bei Typ 2B kontraindiziert.'
  },
  {
    id: 'f7def', name: 'Hereditärer Faktor-VII-Mangel', icd10: 'D68.2', group: 'Hämorrhagische Diathese', weight: 1.5,
    signature: [{ lab: 'quick', effect: 'low' }, { lab: 'inr', effect: 'high' }, { lab: 'aptt', effect: 'normal' }, { lab: 'f7', effect: 'verylow' }, { lab: 'f2', effect: 'normal', prob: 0.7 }, { lab: 'f10', effect: 'normal', prob: 0.7 }, { lab: 'f5', effect: 'normal', prob: 0.6 }],
    differential: ['beginnender Vitamin-K-Mangel (FVII fällt zuerst)', 'Lebersynthesestörung'],
    hiddenInfoDependency: 0.2, hiddenInfoHint: 'Medikation (VKA), Ernährung, Lebererkrankung',
    empfehlung: 'Blutungsneigung korreliert schlecht mit FVII-Aktivität; perioperatives Management mit rFVIIa je nach Eingriff.'
  },
  {
    id: 'f13def', name: 'Faktor-XIII-Mangel', icd10: 'D68.2', group: 'Hämorrhagische Diathese', weight: 2,
    signature: [{ lab: 'f13', effect: 'verylow' }, { lab: 'f13_ag', effect: 'low', prob: 0.5 }, { lab: 'quick', effect: 'normal' }, { lab: 'aptt', effect: 'normal' }, { lab: 'fib_clauss', effect: 'normal' }, { lab: 'plt', effect: 'normal' }],
    differential: ['erworbener FXIII-Mangel (Sepsis, große OP, CED)', 'FXIII-Hemmkörper'],
    hiddenInfoDependency: 0.35, hiddenInfoHint: 'Wundheilungsstörungen, Nachblutungen, Aborte, Nabelschnurblutung, OP-Anamnese',
    empfehlung: 'Kontrolle im Intervall, bei < 30 % oder Blutungen FXIII-Substitution; Hemmkörperausschluss.'
  },
  {
    id: 'erwHaemA', name: 'Erworbene Hämophilie A (Faktor-VIII-Autoantikörper)', icd10: 'D68.31', group: 'Hämorrhagische Diathese', weight: 1,
    signature: [{ lab: 'aptt', effect: 'veryhigh' }, { lab: 'f8', effect: 'verylow' }, { lab: 'f8_inh', effect: 'veryhigh' }, { lab: 'aptt_mix', effect: 'high' }, { lab: 'vwf_ag', effect: 'normal' }, { lab: 'quick', effect: 'normal' }, { lab: 'la_result', effect: 'normal', cat: 'negativ', prob: 0.5 }],
    differential: ['Lupusantikoagulans (ebenfalls fehlende Korrektur im Mischtest)', 'hereditäre Hämophilie A'],
    hiddenInfoDependency: 0.3, hiddenInfoHint: 'Alter > 60, Postpartalperiode, Malignom, Autoimmunerkrankung, neu aufgetretene großflächige Hämatome',
    empfehlung: 'Notfall! Hämostaseologische Mitbetreuung, Bypass-Präparate (rFVIIa/aPCC) oder rekombinanter porciner FVIII, Immunsuppression.'
  },
  {
    id: 'thrombopathie', name: 'Thrombozytenfunktionsstörung (Thrombozytopathie)', icd10: 'D69.1', group: 'Thrombozytäre Störung', weight: 5,
    signature: [{ lab: 'pfa_epi', effect: 'high' }, { lab: 'pfa_adp', effect: 'high', prob: 0.7 }, { lab: 'lta_adp', effect: 'low' }, { lab: 'lta_coll', effect: 'low', prob: 0.8 }, { lab: 'lta_epi', effect: 'low', prob: 0.7 }, { lab: 'lta_aa', effect: 'normal', prob: 0.6 }, { lab: 'plt', effect: 'normal' }, { lab: 'vwf_ag', effect: 'normal' }, { lab: 'vwf_ac', effect: 'normal' }, { lab: 'aptt', effect: 'normal' }, { lab: 'quick', effect: 'normal' }],
    differential: ['medikamentös induzierte Thrombozytopathie (ASS, NSAR, SSRI)', 'Storage-Pool-Erkrankung', 'VWS'],
    hiddenInfoDependency: 0.5, hiddenInfoHint: 'Medikamentenanamnese (ASS/NSAR/SSRI innerhalb 10 Tagen vor Abnahme) – entscheidend, aber nicht in den JSONs enthalten!',
    empfehlung: 'Medikamentenkarenz und Wiederholung der Aggregometrie; ggf. Sekretionsdiagnostik und Durchflusszytometrie.'
  },
  {
    id: 'ass', name: 'Thrombozytenfunktionshemmung durch Acetylsalicylsäure (medikamentöser Effekt)', icd10: 'D69.1 / Y44.2', group: 'Medikamenteneffekt', weight: 4,
    signature: [{ lab: 'pfa_epi', effect: 'high' }, { lab: 'pfa_adp', effect: 'normal' }, { lab: 'lta_aa', effect: 'verylow' }, { lab: 'mp_aspi', effect: 'verylow', prob: 0.6 }, { lab: 'lta_adp', effect: 'normal', prob: 0.6 }, { lab: 'plt', effect: 'normal' }],
    differential: ['hereditäre Thrombozytopathie (Aspirin-like-Defekt)'],
    hiddenInfoDependency: 0.7, hiddenInfoHint: 'ASS-Einnahme nicht in JSON – das Modell kann den Effekt nur aus dem Labormuster (AA-Aggregation aufgehoben) inferieren',
    empfehlung: 'Dokumentation als Medikamenteneffekt; Kontrolle nach 10-tägiger Karenz, falls klinisch vertretbar.'
  },
  {
    id: 'thrombopenie', name: 'Thrombozytopenie', icd10: 'D69.6', group: 'Thrombozytäre Störung', weight: 5,
    signature: [{ lab: 'plt', effect: 'low' }, { lab: 'plt_citrat', effect: 'low', prob: 0.5 }, { lab: 'mpv', effect: 'high', prob: 0.6 }, { lab: 'ipf', effect: 'high', prob: 0.4 }, { lab: 'quick', effect: 'normal' }, { lab: 'aptt', effect: 'normal' }, { lab: 'fib_clauss', effect: 'normal' }],
    differential: ['Immunthrombozytopenie (ITP)', 'Pseudothrombozytopenie', 'medikamentös', 'hepatisch (Hypersplenismus)', 'hereditäre Makrothrombozytopenie'],
    hiddenInfoDependency: 0.5, hiddenInfoHint: 'Medikation (Heparin, Chemotherapie), Infekte, Lebererkrankung, Blutausstrich',
    severity: (l) => l.plt === undefined ? null : l.plt < 20 ? 'schwer (< 20 G/l, spontane Blutungsgefahr)' : l.plt < 50 ? 'mittelgradig (20–50 G/l)' : 'leichtgradig (50–150 G/l)',
    empfehlung: 'Blutausstrich, Ausschluss Pseudothrombozytopenie, hämatologische Abklärung.'
  },
  {
    id: 'pseudothrombopenie', name: 'EDTA-induzierte Pseudothrombozytopenie (Artefakt)', icd10: 'R72 (Z03.8)', group: 'Artefakt / Normalbefund', weight: 2,
    signature: [{ lab: 'plt', effect: 'low' }, { lab: 'plt_citrat', effect: 'normal' }, { lab: 'mpv', effect: 'high', prob: 0.5 }],
    differential: ['echte Thrombozytopenie'],
    hiddenInfoDependency: 0.1, hiddenInfoHint: 'Blutausstrich (Aggregate) – Befund ggf. nur als Freitext',
    empfehlung: 'Kein Krankheitswert; Thrombozytenbestimmung künftig im Citrat- oder ThromboExact-Röhrchen.'
  },
  {
    id: 'hit', name: 'Heparininduzierte Thrombozytopenie Typ II', icd10: 'D75.82', group: 'Thrombozytäre Störung', weight: 1.5,
    signature: [{ lab: 'plt', effect: 'low' }, { lab: 'hit_elisa', effect: 'veryhigh' }, { lab: 'hipa', effect: 'normal', cat: 'positiv', prob: 0.6 }, { lab: 'ddimer', effect: 'high', prob: 0.7 }, { lab: 'aptt', effect: 'high', prob: 0.5 }],
    differential: ['andere medikamentöse Thrombozytopenie', 'DIC', 'Pseudothrombozytopenie'],
    hiddenInfoDependency: 0.8, hiddenInfoHint: 'Heparinexposition, Zeitverlauf (Tag 5–10), Thrombose (4T-Score) – klinisch zwingend, nicht in JSON',
    empfehlung: 'Sofortiges Absetzen aller Heparine, alternative Antikoagulation (Argatroban/Fondaparinux/DOAK), HIT-Ausweis.'
  },
  {
    id: 'dic', name: 'Disseminierte intravasale Gerinnung (Verbrauchskoagulopathie)', icd10: 'D65', group: 'Erworbene Koagulopathie', weight: 2,
    signature: [{ lab: 'plt', effect: 'low' }, { lab: 'quick', effect: 'low' }, { lab: 'aptt', effect: 'high' }, { lab: 'fib_clauss', effect: 'low' }, { lab: 'ddimer', effect: 'veryhigh' }, { lab: 'at', effect: 'low' }, { lab: 'fibrinmonomere', effect: 'veryhigh', prob: 0.5 }, { lab: 'fsp', effect: 'high', prob: 0.4 }],
    differential: ['schwere Lebersynthesestörung', 'Hyperfibrinolyse', 'TTP/HUS'],
    hiddenInfoDependency: 0.6, hiddenInfoHint: 'Grunderkrankung (Sepsis, Malignom, Geburtshilfe, Trauma) – ISTH-DIC-Score benötigt Klinik',
    empfehlung: 'Therapie der Grunderkrankung; ISTH-DIC-Score; Substitution nur bei Blutung oder Intervention.'
  },
  {
    id: 'leber', name: 'Koagulopathie bei Lebersynthesestörung', icd10: 'D68.4', group: 'Erworbene Koagulopathie', weight: 4,
    signature: [{ lab: 'quick', effect: 'low' }, { lab: 'inr', effect: 'high' }, { lab: 'aptt', effect: 'high', prob: 0.7 }, { lab: 'f5', effect: 'low' }, { lab: 'f7', effect: 'low' }, { lab: 'f2', effect: 'low', prob: 0.7 }, { lab: 'at', effect: 'low' }, { lab: 'pc_act', effect: 'low', prob: 0.6 }, { lab: 'f8', effect: 'high', prob: 0.6 }, { lab: 'plt', effect: 'low', prob: 0.6 }, { lab: 'fib_clauss', effect: 'low', prob: 0.5 }],
    differential: ['Vitamin-K-Mangel (FV normal!)', 'DIC (D-Dimere stärker erhöht)'],
    hiddenInfoDependency: 0.5, hiddenInfoHint: 'Leberwerte, Zirrhose-Diagnose, Alkoholanamnese – nicht Teil der Gerinnungs-JSON',
    empfehlung: '„Rebalanced hemostasis“: INR überschätzt Blutungsrisiko; keine prophylaktische FFP-Gabe; Thrombingenerierung/ROTEM zur Steuerung.'
  },
  {
    id: 'vitk', name: 'Vitamin-K-Mangel-Koagulopathie', icd10: 'D68.4', group: 'Erworbene Koagulopathie', weight: 2.5,
    signature: [{ lab: 'quick', effect: 'low' }, { lab: 'inr', effect: 'high' }, { lab: 'f7', effect: 'low' }, { lab: 'f2', effect: 'low' }, { lab: 'f10', effect: 'low' }, { lab: 'f9', effect: 'low', prob: 0.6 }, { lab: 'f5', effect: 'normal' }, { lab: 'pc_act', effect: 'low', prob: 0.5 }, { lab: 'vitk', effect: 'veryhigh', prob: 0.4 }],
    differential: ['Vitamin-K-Antagonisten-Therapie (identisches Muster!)', 'Lebersynthesestörung', 'Malabsorption'],
    hiddenInfoDependency: 0.6, hiddenInfoHint: 'Medikation (Phenprocoumon, Antibiotika), Ernährung, Cholestase – Muster unter VKA ist laborchemisch identisch',
    empfehlung: 'Vitamin-K-Substitution und Kontrolle nach 24–48 h; Ursachensuche (Malabsorption, Antibiotika).'
  },
  {
    id: 'vka', name: 'Therapeutische Antikoagulation mit Vitamin-K-Antagonisten (Medikamenteneffekt)', icd10: 'Z92.1', group: 'Medikamenteneffekt', weight: 4,
    signature: [{ lab: 'quick', effect: 'verylow' }, { lab: 'inr', effect: 'veryhigh' }, { lab: 'f7', effect: 'verylow' }, { lab: 'f2', effect: 'low' }, { lab: 'f10', effect: 'low' }, { lab: 'f5', effect: 'normal' }, { lab: 'aptt', effect: 'high', prob: 0.5 }, { lab: 'pc_act', effect: 'low', prob: 0.5 }],
    differential: ['Vitamin-K-Mangel', 'hereditärer FVII-Mangel'],
    hiddenInfoDependency: 0.75, hiddenInfoHint: 'Medikationsliste – ohne diese ist VKA-Effekt von Vitamin-K-Mangel laborchemisch NICHT unterscheidbar',
    empfehlung: 'INR im Zielbereich? Protein C/S unter VKA nicht verwertbar – Thrombophiliediagnostik verschieben.'
  },
  {
    id: 'doak', name: 'Effekt eines direkten oralen Antikoagulans (Faktor-Xa-Inhibitor)', icd10: 'Z92.1', group: 'Medikamenteneffekt', weight: 5,
    signature: [{ lab: 'riva', effect: 'high', prob: 0.5 }, { lab: 'apix', effect: 'high', prob: 0.4 }, { lab: 'quick', effect: 'low', prob: 0.7 }, { lab: 'aptt', effect: 'high', prob: 0.5 }, { lab: 'tz', effect: 'normal' }, { lab: 'la_drvvt_screen', effect: 'high', prob: 0.4 }, { lab: 'la_result', effect: 'normal', cat: 'nicht beurteilbar (Antikoagulation)', prob: 0.4 }, { lab: 'apcr', effect: 'high', prob: 0.3 }],
    differential: ['Lupusantikoagulans (falsch-positiv unter DOAK!)', 'Faktorenmangel'],
    hiddenInfoDependency: 0.6, hiddenInfoHint: 'Medikation, Zeitpunkt der letzten Einnahme (Tal-/Spitzenspiegel)',
    empfehlung: 'Funktionelle Gerinnungstests (LA, APC-Resistenz, Protein S) unter DOAK nicht verwertbar; Diagnostik nach Pause oder DOAC-Stop-Adsorption.'
  },
  {
    id: 'dabigatran', name: 'Effekt eines direkten Thrombininhibitors (Dabigatran)', icd10: 'Z92.1', group: 'Medikamenteneffekt', weight: 1.5,
    signature: [{ lab: 'tz', effect: 'veryhigh' }, { lab: 'dabi', effect: 'high', prob: 0.6 }, { lab: 'ecarin', effect: 'high', prob: 0.4 }, { lab: 'aptt', effect: 'high' }, { lab: 'reptilase', effect: 'normal', prob: 0.5 }, { lab: 'fib_clauss', effect: 'low', prob: 0.4 }],
    differential: ['Heparineffekt (Reptilasezeit normal, TZ ↑)', 'Dysfibrinogenämie (Reptilasezeit ↑)'],
    hiddenInfoDependency: 0.6, hiddenInfoHint: 'Medikation',
    empfehlung: 'Normale TZ schließt relevante Dabigatranwirkung aus; Spiegel vor Eingriffen; Antidot Idarucizumab.'
  },
  {
    id: 'heparin', name: 'Heparineffekt (unfraktioniertes Heparin in der Probe)', icd10: 'Z92.1', group: 'Medikamenteneffekt', weight: 3,
    signature: [{ lab: 'aptt', effect: 'veryhigh' }, { lab: 'tz', effect: 'veryhigh' }, { lab: 'reptilase', effect: 'normal' }, { lab: 'axa_ufh', effect: 'high', prob: 0.6 }, { lab: 'quick', effect: 'normal' }, { lab: 'intem_ct', effect: 'high', prob: 0.3 }, { lab: 'heptem_ct', effect: 'normal', prob: 0.3 }],
    differential: ['Kontamination aus heparinisiertem Zugang (Präanalytik)', 'Dabigatran'],
    hiddenInfoDependency: 0.5, hiddenInfoHint: 'Abnahmebedingungen (ZVK, Dialyse), Medikation',
    empfehlung: 'Bei V. a. Kontamination: Abnahme aus peripherer Vene wiederholen.'
  },
  {
    id: 'fvl', name: 'Heterozygote Faktor-V-Leiden-Mutation (APC-Resistenz)', icd10: 'D68.51', group: 'Thrombophilie', weight: 7,
    signature: [{ lab: 'apcr', effect: 'low' }, { lab: 'fvl', effect: 'normal', cat: 'heterozygot' }, { lab: 'pt_mut', effect: 'normal', cat: 'Wildtyp', prob: 0.8 }, { lab: 'at', effect: 'normal' }, { lab: 'pc_act', effect: 'normal' }, { lab: 'ps_free', effect: 'normal' }, { lab: 'la_result', effect: 'normal', cat: 'negativ', prob: 0.7 }, { lab: 'ddimer', effect: 'normal', prob: 0.6 }],
    differential: ['erworbene APC-Resistenz (Schwangerschaft, Östrogene, LA)', 'homozygote Form'],
    hiddenInfoDependency: 0.4, hiddenInfoHint: 'Thromboseanamnese (provoziert/unprovoziert), Familienanamnese, Östrogene, Schwangerschaft – bestimmen die therapeutische Konsequenz',
    empfehlung: 'Keine Dauerantikoagulation allein aufgrund des Genotyps; Risikoberatung (Östrogene, Schwangerschaft, Immobilisation); Angehörigentestung nur bei Konsequenz.'
  },
  {
    id: 'fvl_hom', name: 'Homozygote Faktor-V-Leiden-Mutation', icd10: 'D68.51', group: 'Thrombophilie', weight: 0.7,
    signature: [{ lab: 'apcr', effect: 'verylow' }, { lab: 'fvl', effect: 'normal', cat: 'homozygot' }, { lab: 'at', effect: 'normal' }, { lab: 'pc_act', effect: 'normal' }, { lab: 'ps_free', effect: 'normal' }],
    differential: ['Compound-Heterozygotie FVL + Prothrombinmutation'],
    hiddenInfoDependency: 0.4, hiddenInfoHint: 'Thromboseanamnese, Familienanamnese',
    empfehlung: 'Hohes Thromboserisiko (×20–80): konsequente Prophylaxe in Risikosituationen, Östrogenkarenz, individuelle Entscheidung zur Langzeitantikoagulation nach VTE.'
  },
  {
    id: 'ptmut', name: 'Heterozygote Prothrombin-Mutation G20210A', icd10: 'D68.52', group: 'Thrombophilie', weight: 3,
    signature: [{ lab: 'pt_mut', effect: 'normal', cat: 'heterozygot' }, { lab: 'fvl', effect: 'normal', cat: 'Wildtyp', prob: 0.8 }, { lab: 'apcr', effect: 'normal', prob: 0.8 }, { lab: 'f2', effect: 'high', prob: 0.5 }, { lab: 'at', effect: 'normal' }, { lab: 'pc_act', effect: 'normal' }, { lab: 'ps_free', effect: 'normal' }],
    differential: ['Compound-Heterozygotie'],
    hiddenInfoDependency: 0.4, hiddenInfoHint: 'Thromboseanamnese, Familienanamnese, Östrogene',
    empfehlung: 'Milder Risikofaktor (×2–3); Beratung zu Risikosituationen; Östrogenkarenz empfohlen.'
  },
  {
    id: 'atdef', name: 'Antithrombin-Mangel', icd10: 'D68.59', group: 'Thrombophilie', weight: 1.5,
    signature: [{ lab: 'at', effect: 'low' }, { lab: 'at_ag', effect: 'low', prob: 0.5 }, { lab: 'pc_act', effect: 'normal' }, { lab: 'ps_free', effect: 'normal' }, { lab: 'quick', effect: 'normal' }, { lab: 'f5', effect: 'normal', prob: 0.5 }, { lab: 'heparin_aptt_ratio', effect: 'low', prob: 0.3 }],
    differential: ['erworbener AT-Mangel (Leber, nephrotisches Syndrom, Heparin, DIC, Asparaginase)', 'hereditär Typ I vs. II'],
    hiddenInfoDependency: 0.5, hiddenInfoHint: 'Heparintherapie zum Abnahmezeitpunkt (senkt AT), Proteinurie, Lebererkrankung',
    empfehlung: 'Bestätigung in zweiter Probe ohne Heparin; Heparinresistenz möglich; AT-Substitution perioperativ/peripartal erwägen; Familienuntersuchung.'
  },
  {
    id: 'pcdef', name: 'Protein-C-Mangel', icd10: 'D68.59', group: 'Thrombophilie', weight: 1.5,
    signature: [{ lab: 'pc_act', effect: 'low' }, { lab: 'pc_ag', effect: 'low', prob: 0.5 }, { lab: 'ps_free', effect: 'normal' }, { lab: 'at', effect: 'normal' }, { lab: 'quick', effect: 'normal' }, { lab: 'f7', effect: 'normal', prob: 0.6 }],
    differential: ['Vitamin-K-Mangel / VKA (dann auch FII/VII/X ↓)', 'Lebererkrankung'],
    hiddenInfoDependency: 0.5, hiddenInfoHint: 'VKA-Therapie zum Abnahmezeitpunkt macht Befund unverwertbar – Information fehlt im JSON',
    empfehlung: 'Bestätigung in zweiter Probe (ohne VKA ≥ 4 Wochen); Cumarin-Nekrose-Risiko bei VKA-Beginn beachten (überlappend heparinisieren).'
  },
  {
    id: 'psdef', name: 'Protein-S-Mangel', icd10: 'D68.59', group: 'Thrombophilie', weight: 2,
    signature: [{ lab: 'ps_free', effect: 'low' }, { lab: 'ps_act', effect: 'low', prob: 0.7 }, { lab: 'ps_total', effect: 'low', prob: 0.5 }, { lab: 'pc_act', effect: 'normal' }, { lab: 'at', effect: 'normal' }, { lab: 'crp', effect: 'normal', prob: 0.5 }],
    differential: ['erworbene PS-Erniedrigung (Schwangerschaft, Östrogene, Akute-Phase, VKA)'],
    hiddenInfoDependency: 0.6, hiddenInfoHint: 'Schwangerschaft, hormonelle Kontrazeption, Entzündung – sehr häufig falsch-positiv; Information fehlt im JSON',
    empfehlung: 'Zwingend Kontrolle außerhalb Schwangerschaft/Östrogentherapie/Akute-Phase vor Diagnosestellung; Familienuntersuchung bei Bestätigung.'
  },
  {
    id: 'aps', name: 'Antiphospholipid-Syndrom (Lupusantikoagulans positiv)', icd10: 'D68.61', group: 'Thrombophilie', weight: 3,
    signature: [{ lab: 'la_drvvt_screen', effect: 'high' }, { lab: 'la_drvvt_ratio', effect: 'high' }, { lab: 'la_aptt', effect: 'high', prob: 0.8 }, { lab: 'la_aptt_ratio', effect: 'high', prob: 0.7 }, { lab: 'la_result', effect: 'normal', cat: 'positiv' }, { lab: 'aptt', effect: 'high', prob: 0.7 }, { lab: 'aptt_mix', effect: 'high', prob: 0.6 }, { lab: 'acl_igg', effect: 'high', prob: 0.6 }, { lab: 'ab2gp1_igg', effect: 'high', prob: 0.5 }, { lab: 'acl_igm', effect: 'normal', prob: 0.5 }, { lab: 'plt', effect: 'low', prob: 0.3 }, { lab: 'f8', effect: 'normal', prob: 0.5 }],
    differential: ['transiente Antiphospholipid-Antikörper (Infekt)', 'DOAK-Interferenz', 'erworbene Hämophilie (Mischtest ebenfalls ohne Korrektur)'],
    hiddenInfoDependency: 0.6, hiddenInfoHint: 'Klinische Kriterien (Thrombose, Schwangerschaftskomplikationen), Antikoagulation zum Abnahmezeitpunkt, Vorbefund vor ≥ 12 Wochen',
    empfehlung: 'Bestätigung nach ≥ 12 Wochen (ISTH); bei Thrombose VKA (INR 2–3) bevorzugt, DOAK bei Triple-Positivität kontraindiziert; Schwangerschaftsberatung.'
  },
  {
    id: 'f8high', name: 'Persistierend erhöhte Faktor-VIII-Aktivität (Thromboserisikofaktor)', icd10: 'D68.59', group: 'Thrombophilie', weight: 2.5,
    signature: [{ lab: 'f8', effect: 'veryhigh' }, { lab: 'f8_persist', effect: 'veryhigh', prob: 0.5 }, { lab: 'vwf_ag', effect: 'high', prob: 0.6 }, { lab: 'crp', effect: 'normal' }, { lab: 'fib_clauss', effect: 'normal', prob: 0.7 }, { lab: 'aptt', effect: 'low', prob: 0.5 }],
    differential: ['Akute-Phase-Reaktion (CRP ↑, Fibrinogen ↑)', 'Schwangerschaft, Östrogene'],
    hiddenInfoDependency: 0.5, hiddenInfoHint: 'Entzündung/Infekt, Schwangerschaft, Hormontherapie zum Abnahmezeitpunkt',
    empfehlung: 'Kontrolle im Intervall (≥ 3 Monate) außerhalb einer Akute-Phase; Risikofaktor nur bei Persistenz > 150 %.'
  },
  {
    id: 'hyperhcy', name: 'Hyperhomocysteinämie', icd10: 'E72.1', group: 'Thrombophilie', weight: 2,
    signature: [{ lab: 'homocystein', effect: 'high' }, { lab: 'mthfr', effect: 'normal', cat: 'heterozygot', prob: 0.4 }, { lab: 'at', effect: 'normal', prob: 0.6 }],
    differential: ['Vitamin-B12-/Folsäuremangel', 'Niereninsuffizienz', 'homozygote MTHFR-Variante'],
    hiddenInfoDependency: 0.5, hiddenInfoHint: 'Nierenfunktion, Vitaminstatus, Ernährung, Medikation (Methotrexat)',
    empfehlung: 'Vitamin-B12-/Folsäure-/B6-Status; Substitution; Evidenz für Thromboseprävention durch Senkung gering.'
  },
  {
    id: 'lpa', name: 'Lipoprotein(a)-Erhöhung', icd10: 'E78.4', group: 'Thrombophilie', weight: 2,
    signature: [{ lab: 'lpa', effect: 'veryhigh' }],
    differential: ['familiäre Hypercholesterinämie'],
    hiddenInfoDependency: 0.3, hiddenInfoHint: 'Kardiovaskuläre Familienanamnese, LDL-Cholesterin',
    empfehlung: 'Kardiovaskuläre Risikostratifizierung, LDL-Optimierung, Familienscreening.'
  },
  {
    id: 'f12def', name: 'Faktor-XII-Mangel (ohne Blutungsneigung)', icd10: 'D68.2', group: 'Artefakt / Normalbefund', weight: 3,
    signature: [{ lab: 'aptt', effect: 'veryhigh' }, { lab: 'f12', effect: 'verylow' }, { lab: 'f8', effect: 'normal' }, { lab: 'f9', effect: 'normal' }, { lab: 'f11', effect: 'normal' }, { lab: 'aptt_mix', effect: 'normal', prob: 0.5 }, { lab: 'quick', effect: 'normal' }],
    differential: ['Präkallikrein-/HMWK-Mangel', 'Lupusantikoagulans'],
    hiddenInfoDependency: 0.1, hiddenInfoHint: 'Klinische Blutungsanamnese (typischerweise leer)',
    empfehlung: 'Keine Blutungsneigung, keine therapeutische Konsequenz; Dokumentation zur Vermeidung von Fehlinterpretationen der aPTT (z. B. präoperativ).'
  },
  {
    id: 'dysfib', name: 'Dysfibrinogenämie', icd10: 'D68.2', group: 'Hämorrhagische Diathese', weight: 1,
    signature: [{ lab: 'tz', effect: 'high' }, { lab: 'reptilase', effect: 'high' }, { lab: 'fib_clauss', effect: 'low' }, { lab: 'fib_antigen', effect: 'normal' }, { lab: 'fib_derived', effect: 'normal', prob: 0.6 }, { lab: 'quick', effect: 'low', prob: 0.4 }],
    differential: ['Hypofibrinogenämie', 'Heparin/Dabigatran (Reptilasezeit normal)', 'Lebererkrankung (erworbene Dysfibrinogenämie)'],
    hiddenInfoDependency: 0.3, hiddenInfoHint: 'Lebererkrankung, Familienanamnese (Blutung UND Thrombose möglich)',
    empfehlung: 'Quotient Fibrinogen funktionell/Antigen < 0,7; Genetik (FGA/FGB/FGG); Phänotyp variabel (asymptomatisch, Blutung, Thrombose).'
  },
  {
    id: 'hyperfibrinolyse', name: 'Hyperfibrinolyse', icd10: 'D65', group: 'Erworbene Koagulopathie', weight: 1,
    signature: [{ lab: 'extem_ml', effect: 'veryhigh' }, { lab: 'aptem_ml', effect: 'normal', prob: 0.6 }, { lab: 'ddimer', effect: 'veryhigh' }, { lab: 'fib_clauss', effect: 'low' }, { lab: 'a2ap', effect: 'low', prob: 0.6 }, { lab: 'pap', effect: 'veryhigh', prob: 0.4 }, { lab: 'elt', effect: 'low', prob: 0.3 }],
    differential: ['DIC', 'α2-Antiplasmin-Mangel', 'PAI-1-Mangel'],
    hiddenInfoDependency: 0.6, hiddenInfoHint: 'Klinische Situation (Trauma, Lebertransplantation, Prostata-OP, Lyse)',
    empfehlung: 'Tranexamsäure; Ursachenklärung.'
  },
  {
    id: 'ttp', name: 'Thrombotisch-thrombozytopenische Purpura (ADAMTS13-Mangel)', icd10: 'M31.1', group: 'Thrombozytäre Störung', weight: 0.5,
    signature: [{ lab: 'adamts13', effect: 'verylow' }, { lab: 'adamts13_inh', effect: 'high', prob: 0.7 }, { lab: 'plt', effect: 'verylow' }, { lab: 'quick', effect: 'normal' }, { lab: 'aptt', effect: 'normal' }, { lab: 'fib_clauss', effect: 'normal' }, { lab: 'ddimer', effect: 'high', prob: 0.5 }],
    differential: ['HUS', 'DIC', 'HELLP-Syndrom'],
    hiddenInfoDependency: 0.6, hiddenInfoHint: 'Hämolysezeichen (LDH, Fragmentozyten), Neurologie, Nierenfunktion – nicht in Gerinnungs-JSON',
    empfehlung: 'Notfall: Plasmapherese, Caplacizumab, Immunsuppression; sofortige hämatologische Vorstellung.'
  },
];

export const DIAG_BY_ID: Record<string, DiagnosisDef> = Object.fromEntries(DIAGNOSES.map((d) => [d.id, d]));
