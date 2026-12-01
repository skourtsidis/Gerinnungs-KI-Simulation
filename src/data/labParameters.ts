// Katalog der Gerinnungslaborwerte (ca. 110 Parameter) mit exakter deutscher Bezeichnung.
// Referenzbereiche sind typische Erwachsenen-Referenzbereiche (laborabhängig!) nach
// Leistungsverzeichnissen deutscher Gerinnungslabore (z. B. COAGUMED Gerinnungszentrum Berlin,
// Labor Wisplinghoff) sowie ISTH-Empfehlungen. Sie dienen hier ausschließlich der Simulation.

export type LabCategory =
  | 'Globaltests'
  | 'Gerinnungsfaktoren'
  | 'Hemmkörper'
  | 'Von-Willebrand-Diagnostik'
  | 'Thrombophilie / Inhibitoren'
  | 'Antiphospholipid-Diagnostik'
  | 'Fibrinolyse'
  | 'Aktivierungsmarker'
  | 'Thrombozyten'
  | 'Antikoagulanzien-Monitoring'
  | 'Viskoelastische Verfahren'
  | 'Molekulargenetik'
  | 'Sonstige';

export interface LabParameter {
  id: string;
  name: string; // exakte deutsche Bezeichnung
  abbr: string;
  unit: string;
  low: number; // untere Referenzgrenze
  high: number; // obere Referenzgrenze
  category: LabCategory;
  kind: 'numeric' | 'categorical';
  categories?: string[]; // bei kategorialen (molekulargenetischen) Befunden
  note: string; // klinische Bedeutung
  decimals?: number;
}

export const LAB_PARAMETERS: LabParameter[] = [
  // ---------------- Globaltests ----------------
  { id: 'quick', name: 'Thromboplastinzeit nach Quick (Quick-Wert)', abbr: 'Quick', unit: '%', low: 70, high: 130, category: 'Globaltests', kind: 'numeric', note: 'Extrinsisches System (FVII, FX, FV, FII, Fibrinogen). Erniedrigt bei Vitamin-K-Mangel, Lebersynthesestörung, VKA-Therapie, Verbrauchskoagulopathie.' },
  { id: 'inr', name: 'International Normalized Ratio', abbr: 'INR', unit: '', low: 0.85, high: 1.15, category: 'Globaltests', kind: 'numeric', decimals: 2, note: 'Standardisierte Prothrombinzeit; Zielbereich unter Vitamin-K-Antagonisten meist 2,0–3,0.' },
  { id: 'aptt', name: 'Aktivierte partielle Thromboplastinzeit', abbr: 'aPTT', unit: 's', low: 25, high: 38, category: 'Globaltests', kind: 'numeric', note: 'Intrinsisches System (FXII, FXI, FIX, FVIII) und gemeinsame Endstrecke. Verlängert bei Hämophilie A/B, VWS, Lupusantikoagulans, Heparin, FXII-Mangel.' },
  { id: 'tz', name: 'Thrombinzeit', abbr: 'TZ', unit: 's', low: 14, high: 21, category: 'Globaltests', kind: 'numeric', note: 'Verlängert bei Heparin, Dabigatran, Hypo-/Dysfibrinogenämie, Fibrinspaltprodukten.' },
  { id: 'reptilase', name: 'Reptilasezeit (Batroxobinzeit)', abbr: 'RZ', unit: 's', low: 16, high: 22, category: 'Globaltests', kind: 'numeric', note: 'Heparin-unempfindlich; verlängert bei Dysfibrinogenämie. Differenzierung Heparineffekt vs. Fibrinogenstörung.' },
  { id: 'fib_clauss', name: 'Fibrinogen nach Clauss (funktionell)', abbr: 'Fibrinogen', unit: 'g/l', low: 1.8, high: 4.0, category: 'Globaltests', kind: 'numeric', decimals: 2, note: 'Akute-Phase-Protein. Erniedrigt bei Verbrauch, Leberzirrhose, Hyperfibrinolyse, kongenitaler A-/Hypofibrinogenämie.' },
  { id: 'fib_derived', name: 'Fibrinogen (abgeleitet aus der Thromboplastinzeit)', abbr: 'Fib. deriv.', unit: 'g/l', low: 1.8, high: 4.0, category: 'Globaltests', kind: 'numeric', decimals: 2, note: 'Optische Ableitung; bei Dysfibrinogenämie Diskrepanz zum Clauss-Fibrinogen.' },
  { id: 'fib_antigen', name: 'Fibrinogen-Antigen (immunologisch)', abbr: 'Fib.-Ag', unit: 'g/l', low: 1.8, high: 4.0, category: 'Globaltests', kind: 'numeric', decimals: 2, note: 'Quotient funktionell/Antigen < 0,7 spricht für Dysfibrinogenämie.' },
  { id: 'blutungszeit', name: 'Blutungszeit in vivo (nach Ivy)', abbr: 'BZ', unit: 'min', low: 2, high: 7, category: 'Globaltests', kind: 'numeric', note: 'Historischer Test der primären Hämostase; heute weitgehend durch PFA ersetzt.' },
  { id: 'pfa_epi', name: 'PFA-200 Verschlusszeit Kollagen/Epinephrin', abbr: 'PFA Col/EPI', unit: 's', low: 85, high: 165, category: 'Globaltests', kind: 'numeric', note: 'In-vitro-Blutungszeit. Verlängert bei VWS, Thrombozytopathie, ASS-Einnahme, Thrombozytopenie, Anämie.' },
  { id: 'pfa_adp', name: 'PFA-200 Verschlusszeit Kollagen/ADP', abbr: 'PFA Col/ADP', unit: 's', low: 70, high: 120, category: 'Globaltests', kind: 'numeric', note: 'ADP-abhängige Verschlusszeit; isoliert verlängerter EPI-Test spricht für ASS-Effekt.' },
  { id: 'pfa_p2y', name: 'PFA-200 Verschlusszeit P2Y (INNOVANCE P2Y)', abbr: 'PFA P2Y', unit: 's', low: 0, high: 106, category: 'Globaltests', kind: 'numeric', note: 'Nachweis eines P2Y12-Inhibitor-Effekts (Clopidogrel, Prasugrel, Ticagrelor).' },
  { id: 'act', name: 'Aktivierte Gerinnungszeit (Activated Clotting Time)', abbr: 'ACT', unit: 's', low: 90, high: 150, category: 'Globaltests', kind: 'numeric', note: 'Point-of-Care-Heparinmonitoring (HLM, ECMO).' },
  { id: 'ecarin', name: 'Ecarin-Gerinnungszeit', abbr: 'ECT', unit: 's', low: 20, high: 35, category: 'Globaltests', kind: 'numeric', note: 'Spezifisch für direkte Thrombininhibitoren (Dabigatran, Argatroban, Bivalirudin).' },
  { id: 'aptt_mix', name: 'Plasmatauschversuch (aPTT-Mischtest, Rosner-Index)', abbr: 'Mischtest', unit: '%', low: 0, high: 11, category: 'Globaltests', kind: 'numeric', note: 'Rosner-Index > 15 % = fehlende Korrektur → Inhibitor (Lupusantikoagulans, Hemmkörper); Korrektur → Faktorenmangel.' },

  // ---------------- Gerinnungsfaktoren ----------------
  { id: 'f2', name: 'Faktor II-Aktivität (Prothrombin)', abbr: 'FII', unit: '%', low: 70, high: 120, category: 'Gerinnungsfaktoren', kind: 'numeric', note: 'Vitamin-K-abhängig. Erniedrigt bei VKA, Lebererkrankung, seltenem hereditärem Mangel.' },
  { id: 'f5', name: 'Faktor V-Aktivität (Proakzelerin)', abbr: 'FV', unit: '%', low: 70, high: 120, category: 'Gerinnungsfaktoren', kind: 'numeric', note: 'Nicht Vitamin-K-abhängig; Marker der Lebersynthese. Mangel = Parahämophilie (Owren).' },
  { id: 'f7', name: 'Faktor VII-Aktivität (Prokonvertin)', abbr: 'FVII', unit: '%', low: 70, high: 120, category: 'Gerinnungsfaktoren', kind: 'numeric', note: 'Kürzeste Halbwertszeit; erster Abfall bei Vitamin-K-Mangel. Isolierter Mangel → isoliert erniedrigter Quick bei normaler aPTT.' },
  { id: 'f8', name: 'Faktor VIII-Aktivität (koagulometrisch, Einstufentest)', abbr: 'FVIII:C', unit: '%', low: 50, high: 150, category: 'Gerinnungsfaktoren', kind: 'numeric', note: 'Hämophilie A (schwer < 1 %, mittelschwer 1–5 %, leicht 5–40 %), VWS, erworbene Hämophilie. Erhöht bei Akute-Phase, Schwangerschaft; persistierend > 150 % = Thromboserisiko.' },
  { id: 'f8_chrom', name: 'Faktor VIII-Aktivität (chromogen, Zweistufentest)', abbr: 'FVIII chrom.', unit: '%', low: 50, high: 200, category: 'Gerinnungsfaktoren', kind: 'numeric', note: 'Bestätigungstest; Diskrepanz zum Einstufentest bei Hämophilie-A-Varianten und Emicizumab-Therapie.' },
  { id: 'f9', name: 'Faktor IX-Aktivität (Christmas-Faktor)', abbr: 'FIX', unit: '%', low: 65, high: 150, category: 'Gerinnungsfaktoren', kind: 'numeric', note: 'Hämophilie B. Vitamin-K-abhängig.' },
  { id: 'f10', name: 'Faktor X-Aktivität (Stuart-Prower-Faktor)', abbr: 'FX', unit: '%', low: 70, high: 120, category: 'Gerinnungsfaktoren', kind: 'numeric', note: 'Vitamin-K-abhängig; erworbener Mangel bei AL-Amyloidose.' },
  { id: 'f11', name: 'Faktor XI-Aktivität (Plasma-Thromboplastin-Antecedent)', abbr: 'FXI', unit: '%', low: 70, high: 120, category: 'Gerinnungsfaktoren', kind: 'numeric', note: 'Hämophilie C; Blutungsneigung korreliert schlecht mit Restaktivität.' },
  { id: 'f12', name: 'Faktor XII-Aktivität (Hageman-Faktor)', abbr: 'FXII', unit: '%', low: 70, high: 150, category: 'Gerinnungsfaktoren', kind: 'numeric', note: 'Mangel verlängert aPTT deutlich, aber OHNE Blutungsneigung – häufige Fehlinterpretation.' },
  { id: 'f13', name: 'Faktor XIII-Aktivität (fibrinstabilisierender Faktor)', abbr: 'FXIII', unit: '%', low: 70, high: 140, category: 'Gerinnungsfaktoren', kind: 'numeric', note: 'Globaltests normal! Nachblutungen, Wundheilungsstörungen, Aborte. Erworbener Mangel bei Sepsis, Leukämie, großen OPs.' },
  { id: 'f13_ag', name: 'Faktor XIII-Antigen (Untereinheit A)', abbr: 'FXIII-Ag', unit: '%', low: 70, high: 140, category: 'Gerinnungsfaktoren', kind: 'numeric', note: 'Differenzierung quantitativer vs. qualitativer FXIII-Mangel.' },
  { id: 'pkk', name: 'Präkallikrein-Aktivität (Fletcher-Faktor)', abbr: 'PKK', unit: '%', low: 60, high: 150, category: 'Gerinnungsfaktoren', kind: 'numeric', note: 'Kontaktphase; Mangel verlängert aPTT ohne Blutungsneigung.' },
  { id: 'hmwk', name: 'Hochmolekulares Kininogen (Fitzgerald-Faktor)', abbr: 'HMWK', unit: '%', low: 60, high: 150, category: 'Gerinnungsfaktoren', kind: 'numeric', note: 'Kontaktphase; klinisch asymptomatischer Mangel.' },

  // ---------------- Hemmkörper ----------------
  { id: 'f8_inh', name: 'Faktor VIII-Hemmkörper (Bethesda-Test, Nijmegen-Modifikation)', abbr: 'FVIII-Inhibitor', unit: 'BE/ml', low: 0, high: 0.6, category: 'Hemmkörper', kind: 'numeric', decimals: 1, note: 'Erworbene Hämophilie A oder Hemmkörperbildung bei substituierter Hämophilie A. Low-Responder < 5 BE, High-Responder ≥ 5 BE.' },
  { id: 'f9_inh', name: 'Faktor IX-Hemmkörper (Bethesda-Test)', abbr: 'FIX-Inhibitor', unit: 'BE/ml', low: 0, high: 0.6, category: 'Hemmkörper', kind: 'numeric', decimals: 1, note: 'Hemmkörper bei Hämophilie B; Risiko anaphylaktischer Reaktionen.' },
  { id: 'f5_inh', name: 'Faktor V-Hemmkörper', abbr: 'FV-Inhibitor', unit: 'BE/ml', low: 0, high: 0.6, category: 'Hemmkörper', kind: 'numeric', decimals: 1, note: 'Selten; nach bovinem Thrombin, Antibiotika, Autoimmunerkrankungen.' },
  { id: 'f13_inh', name: 'Faktor XIII-Hemmkörper', abbr: 'FXIII-Inhibitor', unit: 'BE/ml', low: 0, high: 0.6, category: 'Hemmkörper', kind: 'numeric', decimals: 1, note: 'Erworbener FXIII-Mangel durch Autoantikörper; lebensbedrohliche Blutungen.' },

  // ---------------- Von-Willebrand-Diagnostik ----------------
  { id: 'vwf_ag', name: 'Von-Willebrand-Faktor-Antigen', abbr: 'VWF:Ag', unit: '%', low: 50, high: 160, category: 'Von-Willebrand-Diagnostik', kind: 'numeric', note: 'Blutgruppe 0 physiologisch ca. 25 % niedriger. < 30 % = VWS Typ 1; 30–50 % = „Low VWF“.' },
  { id: 'vwf_rco', name: 'Von-Willebrand-Faktor-Ristocetin-Cofaktor-Aktivität', abbr: 'VWF:RCo', unit: '%', low: 50, high: 160, category: 'Von-Willebrand-Diagnostik', kind: 'numeric', note: 'Funktionelle Aktivität (Plättchenbindung). Quotient VWF:RCo/VWF:Ag < 0,7 → qualitativer Defekt (Typ 2A, 2B, 2M).' },
  { id: 'vwf_ac', name: 'Von-Willebrand-Faktor-Aktivität (GPIbM-Bindung)', abbr: 'VWF:GPIbM', unit: '%', low: 50, high: 160, category: 'Von-Willebrand-Diagnostik', kind: 'numeric', note: 'Ristocetin-unabhängiger Aktivitätstest (INNOVANCE VWF Ac); weniger störanfällig als VWF:RCo.' },
  { id: 'vwf_cb', name: 'Von-Willebrand-Faktor-Kollagenbindungsaktivität', abbr: 'VWF:CB', unit: '%', low: 50, high: 160, category: 'Von-Willebrand-Diagnostik', kind: 'numeric', note: 'Erfasst Verlust großer Multimere (Typ 2A/2B). VWF:CB/VWF:Ag < 0,7 pathologisch.' },
  { id: 'vwf_f8b', name: 'Von-Willebrand-Faktor-Faktor-VIII-Bindungskapazität', abbr: 'VWF:FVIIIB', unit: '%', low: 60, high: 150, category: 'Von-Willebrand-Diagnostik', kind: 'numeric', note: 'Erniedrigt bei VWS Typ 2N (Normandy) – DD zur milden Hämophilie A.' },
  { id: 'vwf_pp', name: 'Von-Willebrand-Faktor-Propeptid', abbr: 'VWFpp', unit: '%', low: 60, high: 160, category: 'Von-Willebrand-Diagnostik', kind: 'numeric', note: 'VWFpp/VWF:Ag-Quotient erhöht bei beschleunigter Clearance (Typ 1C Vicenza, erworbenes VWS).' },
  { id: 'vwf_ratio', name: 'Quotient VWF:RCo / VWF:Ag', abbr: 'RCo/Ag', unit: '', low: 0.7, high: 1.3, category: 'Von-Willebrand-Diagnostik', kind: 'numeric', decimals: 2, note: '< 0,7 spricht für qualitativen VWF-Defekt (Typ 2).' },
  { id: 'ripa', name: 'Ristocetin-induzierte Plättchenaggregation (niedrig dosiert, 0,5 mg/ml)', abbr: 'RIPA low', unit: '%', low: 0, high: 20, category: 'Von-Willebrand-Diagnostik', kind: 'numeric', note: 'Gesteigerte Aggregation bei niedriger Ristocetin-Dosis = VWS Typ 2B oder Plättchentyp-VWS.' },
  { id: 'vwf_multimer', name: 'Von-Willebrand-Faktor-Multimeranalyse', abbr: 'VWF-Multimere', unit: '', low: 0, high: 0, category: 'Von-Willebrand-Diagnostik', kind: 'categorical', categories: ['normale Multimerverteilung', 'Verlust großer Multimere', 'Verlust großer und mittlerer Multimere', 'Multimere nicht nachweisbar'], note: 'Gelelektrophoretische Typisierung (Typ 2A: Verlust großer/mittlerer; Typ 2B: Verlust großer; Typ 3: fehlend).' },

  // ---------------- Thrombophilie / Inhibitoren ----------------
  { id: 'at', name: 'Antithrombin-Aktivität (chromogen, Xa-basiert)', abbr: 'AT', unit: '%', low: 83, high: 128, category: 'Thrombophilie / Inhibitoren', kind: 'numeric', note: 'Hereditärer Mangel (Typ I quantitativ, Typ II qualitativ) = stärkster hereditärer Thromboserisikofaktor. Erworben: Leber, nephrotisches Syndrom, DIC, Heparin, Asparaginase.' },
  { id: 'at_ag', name: 'Antithrombin-Antigen', abbr: 'AT-Ag', unit: '%', low: 80, high: 120, category: 'Thrombophilie / Inhibitoren', kind: 'numeric', note: 'Differenzierung Typ I (Antigen und Aktivität ↓) vs. Typ II (nur Aktivität ↓).' },
  { id: 'pc_act', name: 'Protein C-Aktivität (chromogen)', abbr: 'PC', unit: '%', low: 70, high: 140, category: 'Thrombophilie / Inhibitoren', kind: 'numeric', note: 'Vitamin-K-abhängig; unter VKA nicht verwertbar. Homozygoter Mangel → Purpura fulminans neonatorum.' },
  { id: 'pc_koag', name: 'Protein C-Aktivität (koagulometrisch)', abbr: 'PC koag.', unit: '%', low: 70, high: 140, category: 'Thrombophilie / Inhibitoren', kind: 'numeric', note: 'Erfasst auch Typ-IIb-Defekte; störanfällig bei FV-Leiden, Lupusantikoagulans, DOAK.' },
  { id: 'pc_ag', name: 'Protein C-Antigen', abbr: 'PC-Ag', unit: '%', low: 70, high: 140, category: 'Thrombophilie / Inhibitoren', kind: 'numeric', note: 'Typisierung des Protein-C-Mangels.' },
  { id: 'ps_act', name: 'Protein S-Aktivität', abbr: 'PS-Akt.', unit: '%', low: 60, high: 140, category: 'Thrombophilie / Inhibitoren', kind: 'numeric', note: 'Erniedrigt in Schwangerschaft, unter Östrogenen, VKA, Akute-Phase, Lebererkrankung – häufig falsch-positiv; Kontrolle erforderlich.' },
  { id: 'ps_free', name: 'Freies Protein S-Antigen', abbr: 'PS frei', unit: '%', low: 60, high: 140, category: 'Thrombophilie / Inhibitoren', kind: 'numeric', note: 'Bevorzugter Screeningparameter (ISTH). Frauen physiologisch niedriger.' },
  { id: 'ps_total', name: 'Gesamt-Protein S-Antigen', abbr: 'PS gesamt', unit: '%', low: 60, high: 140, category: 'Thrombophilie / Inhibitoren', kind: 'numeric', note: 'Typisierung: Typ I (gesamt ↓, frei ↓), Typ II (nur Aktivität ↓), Typ III (gesamt normal, frei ↓).' },
  { id: 'apcr', name: 'APC-Resistenz (APC-Ratio, FV-Leiden-sensitiv)', abbr: 'APC-Ratio', unit: '', low: 2.0, high: 5.0, category: 'Thrombophilie / Inhibitoren', kind: 'numeric', decimals: 2, note: 'Ratio < 2,0 → V. a. Faktor-V-Leiden; Bestätigung molekulargenetisch. Erworbene APC-Resistenz bei Schwangerschaft, Östrogenen, Lupusantikoagulans.' },
  { id: 'hc2', name: 'Heparin-Cofaktor II-Aktivität', abbr: 'HCII', unit: '%', low: 65, high: 145, category: 'Thrombophilie / Inhibitoren', kind: 'numeric', note: 'Seltener Thrombophiliemarker von fraglicher Relevanz.' },
  { id: 'homocystein', name: 'Homocystein', abbr: 'Hcy', unit: 'µmol/l', low: 5, high: 12, category: 'Thrombophilie / Inhibitoren', kind: 'numeric', decimals: 1, note: 'Hyperhomocysteinämie: milder venöser/arterieller Risikofaktor; Vitamin-B12-/Folsäure-/B6-Mangel, Niereninsuffizienz.' },
  { id: 'lpa', name: 'Lipoprotein(a)', abbr: 'Lp(a)', unit: 'nmol/l', low: 0, high: 75, category: 'Thrombophilie / Inhibitoren', kind: 'numeric', note: 'Genetisch determiniert; > 125 nmol/l erhöhtes atherothrombotisches Risiko. Teil erweiterter Thrombophilieprofile.' },
  { id: 'f8_persist', name: 'Faktor VIII-Aktivität persistierend erhöht (Kontrollmessung im Intervall)', abbr: 'FVIII ↑ persist.', unit: '%', low: 50, high: 150, category: 'Thrombophilie / Inhibitoren', kind: 'numeric', note: 'FVIII > 150 % außerhalb Akute-Phase (CRP normal) in ≥ 2 Messungen = eigenständiger Thromboserisikofaktor.' },

  // ---------------- Antiphospholipid-Diagnostik ----------------
  { id: 'la_drvvt_screen', name: 'Lupusantikoagulans dRVVT Screen (dilute Russell’s Viper Venom Time)', abbr: 'dRVVT-S', unit: 's', low: 30, high: 44, category: 'Antiphospholipid-Diagnostik', kind: 'numeric', decimals: 1, note: 'Phospholipidarmer Suchtest. Störung durch DOAK/Heparin/VKA → Abnahme vor Antikoagulation oder nach DOAC-Stop-Adsorption.' },
  { id: 'la_drvvt_ratio', name: 'Lupusantikoagulans dRVVT Ratio (Screen/Confirm, normalisiert)', abbr: 'dRVVT-Ratio', unit: '', low: 0.8, high: 1.2, category: 'Antiphospholipid-Diagnostik', kind: 'numeric', decimals: 2, note: 'Ratio > 1,2 (laborabhängig) = Phospholipidabhängigkeit bestätigt → Lupusantikoagulans positiv.' },
  { id: 'la_aptt', name: 'Lupus-sensitive aPTT (LA-aPTT / Silica Clotting Time)', abbr: 'LA-aPTT', unit: 's', low: 28, high: 42, category: 'Antiphospholipid-Diagnostik', kind: 'numeric', decimals: 1, note: 'Zweites Testsystem gemäß ISTH-Kriterien (zwei unterschiedliche Prinzipien erforderlich).' },
  { id: 'la_aptt_ratio', name: 'Lupus-sensitive aPTT Ratio (Screen/Confirm)', abbr: 'LA-aPTT-Ratio', unit: '', low: 0.8, high: 1.2, category: 'Antiphospholipid-Diagnostik', kind: 'numeric', decimals: 2, note: 'Bestätigung der Phospholipidabhängigkeit im aPTT-System.' },
  { id: 'la_result', name: 'Lupusantikoagulans Gesamtbeurteilung (ISTH-Kriterien)', abbr: 'LA', unit: '', low: 0, high: 0, category: 'Antiphospholipid-Diagnostik', kind: 'categorical', categories: ['negativ', 'grenzwertig', 'positiv', 'nicht beurteilbar (Antikoagulation)'], note: 'Persistenz über ≥ 12 Wochen erforderlich für Diagnose Antiphospholipid-Syndrom.' },
  { id: 'acl_igg', name: 'Anti-Cardiolipin-Antikörper IgG', abbr: 'aCL IgG', unit: 'GPL-U/ml', low: 0, high: 10, category: 'Antiphospholipid-Diagnostik', kind: 'numeric', decimals: 1, note: 'Mittel-/hochtitrig (> 40 GPL) klinisch relevant (Sydney-Kriterien 2006 / ACR-EULAR 2023).' },
  { id: 'acl_igm', name: 'Anti-Cardiolipin-Antikörper IgM', abbr: 'aCL IgM', unit: 'MPL-U/ml', low: 0, high: 10, category: 'Antiphospholipid-Diagnostik', kind: 'numeric', decimals: 1, note: 'Geringere Spezifität als IgG; infektassoziiert transient positiv.' },
  { id: 'ab2gp1_igg', name: 'Anti-β2-Glykoprotein-I-Antikörper IgG', abbr: 'aβ2GPI IgG', unit: 'U/ml', low: 0, high: 10, category: 'Antiphospholipid-Diagnostik', kind: 'numeric', decimals: 1, note: 'Triple-Positivität (LA + aCL + aβ2GPI) = höchstes Thromboserisiko.' },
  { id: 'ab2gp1_igm', name: 'Anti-β2-Glykoprotein-I-Antikörper IgM', abbr: 'aβ2GPI IgM', unit: 'U/ml', low: 0, high: 10, category: 'Antiphospholipid-Diagnostik', kind: 'numeric', decimals: 1, note: 'Ergänzender Antiphospholipid-Antikörper.' },

  // ---------------- Fibrinolyse ----------------
  { id: 'plasminogen', name: 'Plasminogen-Aktivität', abbr: 'PLG', unit: '%', low: 75, high: 140, category: 'Fibrinolyse', kind: 'numeric', note: 'Mangel: ligneöse Konjunktivitis; erniedrigt bei Lyse-Therapie, DIC, Leberzirrhose.' },
  { id: 'a2ap', name: 'α2-Antiplasmin-Aktivität', abbr: 'α2-AP', unit: '%', low: 80, high: 120, category: 'Fibrinolyse', kind: 'numeric', note: 'Hereditärer Mangel → schwere Blutungsneigung bei normalen Globaltests. Erniedrigt bei Hyperfibrinolyse.' },
  { id: 'pai1_act', name: 'Plasminogen-Aktivator-Inhibitor-1-Aktivität', abbr: 'PAI-1 Akt.', unit: 'U/ml', low: 1, high: 15, category: 'Fibrinolyse', kind: 'numeric', decimals: 1, note: 'Zirkadian (morgens hoch). Mangel → verzögerte Nachblutungen; Erhöhung → Hypofibrinolyse, metabolisches Syndrom.' },
  { id: 'pai1_ag', name: 'Plasminogen-Aktivator-Inhibitor-1-Antigen', abbr: 'PAI-1 Ag', unit: 'ng/ml', low: 4, high: 43, category: 'Fibrinolyse', kind: 'numeric', decimals: 1, note: 'Ergänzung zur Aktivität.' },
  { id: 'tpa_ag', name: 'Gewebeplasminogenaktivator-Antigen', abbr: 't-PA Ag', unit: 'ng/ml', low: 1, high: 12, category: 'Fibrinolyse', kind: 'numeric', decimals: 1, note: 'Erhöht bei Endothelaktivierung, Hyperfibrinolyse.' },
  { id: 'tafi', name: 'Thrombin-aktivierbarer Fibrinolyse-Inhibitor', abbr: 'TAFI', unit: '%', low: 60, high: 140, category: 'Fibrinolyse', kind: 'numeric', note: 'Forschungsnaher Parameter; Hypofibrinolyse bei Erhöhung.' },
  { id: 'elt', name: 'Euglobulin-Lysezeit', abbr: 'ELT', unit: 'min', low: 90, high: 240, category: 'Fibrinolyse', kind: 'numeric', note: 'Verkürzt bei Hyperfibrinolyse (< 60 min).' },

  // ---------------- Aktivierungsmarker ----------------
  { id: 'ddimer', name: 'D-Dimere', abbr: 'D-Dimer', unit: 'mg/l FEU', low: 0, high: 0.5, category: 'Aktivierungsmarker', kind: 'numeric', decimals: 2, note: 'Hoher negativer prädiktiver Wert zum Ausschluss VTE (altersadjustierter Cut-off: Alter × 0,01 ab 50 J.). Unspezifisch erhöht bei Entzündung, Tumor, Schwangerschaft, postoperativ.' },
  { id: 'fibrinmonomere', name: 'Fibrinmonomere (lösliches Fibrin)', abbr: 'FM', unit: 'µg/ml', low: 0, high: 6, category: 'Aktivierungsmarker', kind: 'numeric', decimals: 1, note: 'Marker der intravasalen Thrombinbildung (DIC-Frühmarker).' },
  { id: 'fsp', name: 'Fibrin(ogen)-Spaltprodukte', abbr: 'FSP/FDP', unit: 'µg/ml', low: 0, high: 5, category: 'Aktivierungsmarker', kind: 'numeric', decimals: 1, note: 'Erhöht bei DIC, Hyperfibrinolyse, Lysetherapie; verlängern TZ.' },
  { id: 'tat', name: 'Thrombin-Antithrombin-Komplex', abbr: 'TAT', unit: 'µg/l', low: 1, high: 4.1, category: 'Aktivierungsmarker', kind: 'numeric', decimals: 1, note: 'Sensitiver Marker der Thrombinbildung; kurze Halbwertszeit, präanalytisch störanfällig.' },
  { id: 'f12_frag', name: 'Prothrombinfragment F1+2', abbr: 'F1+2', unit: 'pmol/l', low: 69, high: 229, category: 'Aktivierungsmarker', kind: 'numeric', note: 'Marker der In-vivo-Prothrombinaktivierung; erniedrigt unter effektiver Antikoagulation.' },
  { id: 'pap', name: 'Plasmin-α2-Antiplasmin-Komplex', abbr: 'PAP', unit: 'µg/l', low: 0, high: 514, category: 'Aktivierungsmarker', kind: 'numeric', note: 'Marker der Plasminbildung (Fibrinolyseaktivierung).' },
  { id: 'btg', name: 'β-Thromboglobulin', abbr: 'β-TG', unit: 'IU/ml', low: 0, high: 40, category: 'Aktivierungsmarker', kind: 'numeric', note: 'Thrombozytenaktivierungsmarker (α-Granula-Freisetzung).' },
  { id: 'pf4', name: 'Plättchenfaktor 4', abbr: 'PF4', unit: 'IU/ml', low: 0, high: 10, category: 'Aktivierungsmarker', kind: 'numeric', note: 'Thrombozytenaktivierung; Antigen des HIT-Komplexes.' },

  // ---------------- Thrombozyten ----------------
  { id: 'plt', name: 'Thrombozytenzahl (EDTA-Blut)', abbr: 'Thrombozyten', unit: 'G/l', low: 150, high: 400, category: 'Thrombozyten', kind: 'numeric', decimals: 0, note: 'Thrombozytopenie < 150 G/l; Blutungsrisiko relevant < 50 G/l, spontan < 20 G/l. Thrombozytose > 450 G/l.' },
  { id: 'plt_citrat', name: 'Thrombozytenzahl im Citratblut (Ausschluss EDTA-Pseudothrombozytopenie)', abbr: 'Thrombozyten Citrat', unit: 'G/l', low: 150, high: 400, category: 'Thrombozyten', kind: 'numeric', decimals: 0, note: 'Normale Citrat-Zahl bei niedriger EDTA-Zahl = Pseudothrombozytopenie (Artefakt, keine Erkrankung).' },
  { id: 'mpv', name: 'Mittleres Thrombozytenvolumen', abbr: 'MPV', unit: 'fl', low: 7, high: 12, category: 'Thrombozyten', kind: 'numeric', decimals: 1, note: 'Erhöht bei peripherem Verbrauch (ITP), Makrothrombozytopenien (MYH9, Bernard-Soulier); erniedrigt bei Wiskott-Aldrich.' },
  { id: 'ipf', name: 'Anteil unreifer Thrombozyten (Immature Platelet Fraction)', abbr: 'IPF', unit: '%', low: 1, high: 7, category: 'Thrombozyten', kind: 'numeric', decimals: 1, note: 'Hoch bei peripherem Umsatz (ITP), niedrig bei Bildungsstörung.' },
  { id: 'lta_adp', name: 'Thrombozytenaggregation nach Born – ADP (Lichttransmissionsaggregometrie)', abbr: 'LTA ADP', unit: '%', low: 60, high: 100, category: 'Thrombozyten', kind: 'numeric', decimals: 0, note: 'Vermindert bei P2Y12-Defekt/-Inhibitoren, Storage-Pool-Erkrankung, Thrombasthenie Glanzmann.' },
  { id: 'lta_coll', name: 'Thrombozytenaggregation nach Born – Kollagen', abbr: 'LTA Kollagen', unit: '%', low: 60, high: 100, category: 'Thrombozyten', kind: 'numeric', decimals: 0, note: 'Vermindert bei GPVI-Defekt, Sekretionsdefekt, ASS.' },
  { id: 'lta_aa', name: 'Thrombozytenaggregation nach Born – Arachidonsäure', abbr: 'LTA AA', unit: '%', low: 60, high: 100, category: 'Thrombozyten', kind: 'numeric', decimals: 0, note: 'Aufgehoben unter ASS (COX-1-Hemmung) und bei Aspirin-like-Defekt.' },
  { id: 'lta_epi', name: 'Thrombozytenaggregation nach Born – Epinephrin', abbr: 'LTA Epinephrin', unit: '%', low: 50, high: 100, category: 'Thrombozyten', kind: 'numeric', decimals: 0, note: 'Fehlende zweite Welle bei Sekretionsdefekten; genetisch variable Antwort.' },
  { id: 'lta_risto', name: 'Thrombozytenaggregation nach Born – Ristocetin (hoch dosiert, 1,2 mg/ml)', abbr: 'LTA Ristocetin', unit: '%', low: 60, high: 100, category: 'Thrombozyten', kind: 'numeric', decimals: 0, note: 'Aufgehoben bei Bernard-Soulier-Syndrom und schwerem VWS (Typ 3); nicht durch Normalplasma korrigierbar bei BSS.' },
  { id: 'lta_trap', name: 'Thrombozytenaggregation nach Born – TRAP-6', abbr: 'LTA TRAP', unit: '%', low: 60, high: 100, category: 'Thrombozyten', kind: 'numeric', decimals: 0, note: 'PAR-1-vermittelt; Globalmarker der Thrombozytenreaktivität.' },
  { id: 'mp_aspi', name: 'Impedanzaggregometrie (Multiplate) ASPItest', abbr: 'ASPI', unit: 'U', low: 71, high: 115, category: 'Thrombozyten', kind: 'numeric', decimals: 0, note: 'Nachweis ASS-Wirkung (< 40 U = ausreichende Hemmung).' },
  { id: 'mp_adp', name: 'Impedanzaggregometrie (Multiplate) ADPtest', abbr: 'ADPtest', unit: 'U', low: 57, high: 113, category: 'Thrombozyten', kind: 'numeric', decimals: 0, note: 'Nachweis P2Y12-Inhibitor-Wirkung (Clopidogrel/Prasugrel/Ticagrelor).' },
  { id: 'mp_trap', name: 'Impedanzaggregometrie (Multiplate) TRAPtest', abbr: 'TRAPtest', unit: 'U', low: 84, high: 128, category: 'Thrombozyten', kind: 'numeric', decimals: 0, note: 'Nachweis GPIIb/IIIa-Antagonisten; Kontrolle der Gesamtaggregabilität.' },
  { id: 'gp_flow', name: 'Thrombozytäre Glykoproteinexpression (Durchflusszytometrie GPIb/IX, GPIIb/IIIa)', abbr: 'GP-FACS', unit: '', low: 0, high: 0, category: 'Thrombozyten', kind: 'categorical', categories: ['unauffällig', 'GPIIb/IIIa vermindert', 'GPIb/IX vermindert', 'Granula-Sekretion vermindert'], note: 'Thrombasthenie Glanzmann (GPIIb/IIIa), Bernard-Soulier (GPIb/IX), Storage-Pool-Defekte (CD62P/CD63).' },
  { id: 'atp_release', name: 'Thrombozytäre ATP-Sekretion (Lumiaggregometrie)', abbr: 'ATP-Release', unit: 'nmol/10⁸ Plt', low: 0.5, high: 2.0, category: 'Thrombozyten', kind: 'numeric', decimals: 2, note: 'Vermindert bei δ-Storage-Pool-Erkrankung.' },
  { id: 'hit_elisa', name: 'HIT-Antikörper (PF4/Heparin-Komplex, IgG-ELISA)', abbr: 'HIT-ELISA', unit: 'OD', low: 0, high: 0.4, category: 'Thrombozyten', kind: 'numeric', decimals: 2, note: 'Hohe Sensitivität, mäßige Spezifität. OD > 2,0 = hohe Wahrscheinlichkeit; Interpretation stets mit 4T-Score.' },
  { id: 'hipa', name: 'Heparin-induzierter Plättchenaktivierungstest', abbr: 'HIPA', unit: '', low: 0, high: 0, category: 'Thrombozyten', kind: 'categorical', categories: ['negativ', 'positiv', 'nicht beurteilbar'], note: 'Funktioneller Bestätigungstest (Referenzlabor); positiv = HIT Typ II gesichert.' },

  // ---------------- Antikoagulanzien-Monitoring ----------------
  { id: 'axa_ufh', name: 'Anti-Xa-Aktivität (unfraktioniertes Heparin kalibriert)', abbr: 'Anti-Xa UFH', unit: 'IE/ml', low: 0, high: 0.7, category: 'Antikoagulanzien-Monitoring', kind: 'numeric', decimals: 2, note: 'Therapeutischer Bereich 0,3–0,7 IE/ml; Alternative zur aPTT bei Heparinresistenz/Lupusantikoagulans.' },
  { id: 'axa_nmh', name: 'Anti-Xa-Aktivität (niedermolekulares Heparin kalibriert, Spitzenspiegel)', abbr: 'Anti-Xa NMH', unit: 'IE/ml', low: 0, high: 1.0, category: 'Antikoagulanzien-Monitoring', kind: 'numeric', decimals: 2, note: 'Therapeutisch 0,5–1,0 IE/ml (1×/d: 1,0–2,0). Indikation: Niereninsuffizienz, Schwangerschaft, Adipositas, Kinder.' },
  { id: 'axa_fonda', name: 'Anti-Xa-Aktivität (Fondaparinux kalibriert)', abbr: 'Anti-Xa Fonda', unit: 'mg/l', low: 0, high: 1.5, category: 'Antikoagulanzien-Monitoring', kind: 'numeric', decimals: 2, note: 'Spiegelbestimmung bei HIT-Therapie mit Fondaparinux.' },
  { id: 'riva', name: 'Rivaroxaban-Spiegel (Anti-Xa, substanzkalibriert)', abbr: 'Rivaroxaban', unit: 'ng/ml', low: 0, high: 270, category: 'Antikoagulanzien-Monitoring', kind: 'numeric', decimals: 0, note: 'Talspiegel 20 mg: ca. 6–239 ng/ml; Spitzenspiegel 184–343 ng/ml. Relevant vor OP/Blutung.' },
  { id: 'apix', name: 'Apixaban-Spiegel (Anti-Xa, substanzkalibriert)', abbr: 'Apixaban', unit: 'ng/ml', low: 0, high: 230, category: 'Antikoagulanzien-Monitoring', kind: 'numeric', decimals: 0, note: 'Talspiegel 5 mg 2×/d: ca. 41–230 ng/ml.' },
  { id: 'edox', name: 'Edoxaban-Spiegel (Anti-Xa, substanzkalibriert)', abbr: 'Edoxaban', unit: 'ng/ml', low: 0, high: 250, category: 'Antikoagulanzien-Monitoring', kind: 'numeric', decimals: 0, note: 'Spiegelbestimmung bei Blutung, Notfall-OP, Interaktionen.' },
  { id: 'dabi', name: 'Dabigatran-Spiegel (verdünnte Thrombinzeit, Hemoclot)', abbr: 'Dabigatran', unit: 'ng/ml', low: 0, high: 200, category: 'Antikoagulanzien-Monitoring', kind: 'numeric', decimals: 0, note: 'Normale TZ schließt relevanten Dabigatranspiegel aus. Antidot Idarucizumab.' },
  { id: 'argatroban', name: 'Argatroban-Spiegel (verdünnte Thrombinzeit)', abbr: 'Argatroban', unit: 'µg/ml', low: 0, high: 1.5, category: 'Antikoagulanzien-Monitoring', kind: 'numeric', decimals: 2, note: 'HIT-Therapie bei Niereninsuffizienz; Steuerung über aPTT 1,5–3-fach oder dTT.' },
  { id: 'heparin_aptt_ratio', name: 'aPTT-Ratio unter Heparintherapie', abbr: 'aPTT-Ratio', unit: '', low: 0.8, high: 2.5, category: 'Antikoagulanzien-Monitoring', kind: 'numeric', decimals: 2, note: 'Therapeutisch 1,5–2,5-fach; Heparinresistenz bei AT-Mangel, FVIII ↑.' },

  // ---------------- Viskoelastische Verfahren ----------------
  { id: 'extem_ct', name: 'ROTEM EXTEM Gerinnungszeit (Clotting Time)', abbr: 'EXTEM CT', unit: 's', low: 38, high: 79, category: 'Viskoelastische Verfahren', kind: 'numeric', decimals: 0, note: 'Extrinsische Aktivierung; verlängert bei Faktorenmangel, VKA, DOAK.' },
  { id: 'extem_cft', name: 'ROTEM EXTEM Gerinnselbildungszeit (Clot Formation Time)', abbr: 'EXTEM CFT', unit: 's', low: 34, high: 159, category: 'Viskoelastische Verfahren', kind: 'numeric', decimals: 0, note: 'Verlängert bei Fibrinogen-/Thrombozytenmangel.' },
  { id: 'extem_mcf', name: 'ROTEM EXTEM maximale Gerinnselfestigkeit (Maximum Clot Firmness)', abbr: 'EXTEM MCF', unit: 'mm', low: 50, high: 72, category: 'Viskoelastische Verfahren', kind: 'numeric', decimals: 0, note: 'Gerinnselqualität (Fibrinogen + Thrombozyten + FXIII).' },
  { id: 'extem_ml', name: 'ROTEM EXTEM maximale Lyse (Maximum Lysis)', abbr: 'EXTEM ML', unit: '%', low: 0, high: 15, category: 'Viskoelastische Verfahren', kind: 'numeric', decimals: 0, note: 'ML > 15 % in 60 min = Hyperfibrinolyse → Tranexamsäure.' },
  { id: 'intem_ct', name: 'ROTEM INTEM Gerinnungszeit', abbr: 'INTEM CT', unit: 's', low: 100, high: 240, category: 'Viskoelastische Verfahren', kind: 'numeric', decimals: 0, note: 'Intrinsische Aktivierung; verlängert bei Heparin (Vergleich HEPTEM) und FVIII/IX-Mangel.' },
  { id: 'fibtem_mcf', name: 'ROTEM FIBTEM maximale Gerinnselfestigkeit', abbr: 'FIBTEM MCF', unit: 'mm', low: 9, high: 25, category: 'Viskoelastische Verfahren', kind: 'numeric', decimals: 0, note: 'Thrombozyten-unabhängiger Fibrinogenbeitrag; < 8–10 mm → Fibrinogensubstitution erwägen.' },
  { id: 'heptem_ct', name: 'ROTEM HEPTEM Gerinnungszeit (mit Heparinase)', abbr: 'HEPTEM CT', unit: 's', low: 100, high: 240, category: 'Viskoelastische Verfahren', kind: 'numeric', decimals: 0, note: 'INTEM CT verlängert, HEPTEM CT normal → Heparineffekt.' },
  { id: 'aptem_ml', name: 'ROTEM APTEM maximale Lyse (mit Aprotinin)', abbr: 'APTEM ML', unit: '%', low: 0, high: 15, category: 'Viskoelastische Verfahren', kind: 'numeric', decimals: 0, note: 'Normalisierung der Lyse im APTEM bestätigt Hyperfibrinolyse.' },
  { id: 'teg_r', name: 'Thrombelastographie (TEG) Reaktionszeit R', abbr: 'TEG R', unit: 'min', low: 5, high: 10, category: 'Viskoelastische Verfahren', kind: 'numeric', decimals: 1, note: 'Zeit bis Gerinnselbeginn (Faktorenaktivität).' },
  { id: 'teg_ma', name: 'Thrombelastographie (TEG) maximale Amplitude', abbr: 'TEG MA', unit: 'mm', low: 50, high: 70, category: 'Viskoelastische Verfahren', kind: 'numeric', decimals: 0, note: 'Gerinnselfestigkeit (Thrombozyten/Fibrinogen).' },
  { id: 'teg_ly30', name: 'Thrombelastographie (TEG) Lyse nach 30 Minuten', abbr: 'TEG LY30', unit: '%', low: 0, high: 8, category: 'Viskoelastische Verfahren', kind: 'numeric', decimals: 1, note: 'Hyperfibrinolyse > 3–8 %; Fibrinolyse-Shutdown < 0,8 %.' },

  // ---------------- Molekulargenetik ----------------
  { id: 'fvl', name: 'Faktor-V-Leiden-Mutation (F5 c.1601G>A, p.Arg534Gln; historisch G1691A)', abbr: 'FV-Leiden', unit: '', low: 0, high: 0, category: 'Molekulargenetik', kind: 'categorical', categories: ['Wildtyp', 'heterozygot', 'homozygot'], note: 'Häufigste hereditäre Thrombophilie (ca. 5 % der Mitteleuropäer heterozygot). Heterozygot: Risiko ×3–7; homozygot: ×20–80. Erfordert Einwilligung nach GenDG.' },
  { id: 'pt_mut', name: 'Prothrombin-Mutation (F2 c.*97G>A; historisch G20210A)', abbr: 'PT-G20210A', unit: '', low: 0, high: 0, category: 'Molekulargenetik', kind: 'categorical', categories: ['Wildtyp', 'heterozygot', 'homozygot'], note: 'Ca. 2 % Prävalenz; heterozygot Risiko ×2–3. Kombination mit FV-Leiden = Compound-Risiko.' },
  { id: 'mthfr', name: 'MTHFR-Polymorphismus C677T', abbr: 'MTHFR', unit: '', low: 0, high: 0, category: 'Molekulargenetik', kind: 'categorical', categories: ['Wildtyp', 'heterozygot', 'homozygot'], note: 'Nach aktueller Evidenz KEIN eigenständiger Thromboserisikofaktor; Bestimmung von Fachgesellschaften nicht mehr empfohlen (Homocystein messen).' },
  { id: 'pai1_4g5g', name: 'PAI-1-Promotor-Polymorphismus 4G/5G (−675)', abbr: 'PAI-1 4G/5G', unit: '', low: 0, high: 0, category: 'Molekulargenetik', kind: 'categorical', categories: ['5G/5G', '4G/5G', '4G/4G'], note: 'Schwache Evidenz; 4G/4G mit höherem PAI-1-Spiegel assoziiert.' },
  { id: 'f8_gen', name: 'F8-Genanalyse (Intron-22-/Intron-1-Inversion, Sequenzierung)', abbr: 'F8-Genetik', unit: '', low: 0, high: 0, category: 'Molekulargenetik', kind: 'categorical', categories: ['keine pathogene Variante', 'Intron-22-Inversion', 'Intron-1-Inversion', 'pathogene Punktmutation', 'Variante unklarer Signifikanz (VUS)'], note: 'Hämophilie A: Konduktorinnendiagnostik, Hemmkörperrisiko-Abschätzung.' },
  { id: 'vwf_gen', name: 'VWF-Genanalyse (Sequenzierung Exon 18–28)', abbr: 'VWF-Genetik', unit: '', low: 0, high: 0, category: 'Molekulargenetik', kind: 'categorical', categories: ['keine pathogene Variante', 'pathogene Variante Typ 2A', 'pathogene Variante Typ 2B', 'pathogene Variante Typ 2M', 'pathogene Variante Typ 2N', 'VUS'], note: 'Typisierung VWS Typ 2; DD Plättchentyp-VWS (GP1BA).' },

  // ---------------- Sonstige ----------------
  { id: 'adamts13', name: 'ADAMTS13-Aktivität', abbr: 'ADAMTS13', unit: '%', low: 40, high: 130, category: 'Sonstige', kind: 'numeric', decimals: 0, note: '< 10 % = thrombotisch-thrombozytopenische Purpura (TTP). Notfallparameter.' },
  { id: 'adamts13_inh', name: 'ADAMTS13-Inhibitor (Autoantikörper)', abbr: 'ADAMTS13-AK', unit: 'BE/ml', low: 0, high: 0.4, category: 'Sonstige', kind: 'numeric', decimals: 1, note: 'Erworbene (immunologische) TTP vs. kongenitale TTP (Upshaw-Schulman).' },
  { id: 'etp', name: 'Thrombingenerierung – endogenes Thrombinpotenzial', abbr: 'ETP', unit: 'nM·min', low: 1000, high: 2000, category: 'Sonstige', kind: 'numeric', decimals: 0, note: 'Globaler Funktionstest (CAT); Forschung/Spezialdiagnostik, nicht standardisiert.' },
  { id: 'thrombin_peak', name: 'Thrombingenerierung – Peak-Thrombin', abbr: 'Peak', unit: 'nM', low: 150, high: 400, category: 'Sonstige', kind: 'numeric', decimals: 0, note: 'Maximale Thrombinkonzentration; erniedrigt bei Hämophilie, erhöht bei Thrombophilie.' },
  { id: 'hb', name: 'Hämoglobin', abbr: 'Hb', unit: 'g/dl', low: 12, high: 17, category: 'Sonstige', kind: 'numeric', decimals: 1, note: 'Kontextparameter: Anämie als Folge chronischer Blutung, beeinflusst PFA-Verschlusszeit.' },
  { id: 'hkt', name: 'Hämatokrit', abbr: 'Hkt', unit: '%', low: 36, high: 50, category: 'Sonstige', kind: 'numeric', decimals: 1, note: 'Präanalytik: Hkt > 55 % → Citrat-Anpassung erforderlich, sonst falsch verlängerte Gerinnungszeiten.' },
  { id: 'crp', name: 'C-reaktives Protein', abbr: 'CRP', unit: 'mg/l', low: 0, high: 5, category: 'Sonstige', kind: 'numeric', decimals: 1, note: 'Kontextparameter zur Interpretation von Akute-Phase-Effekten (Fibrinogen, FVIII, VWF ↑; Protein S ↓).' },
  { id: 'blutgruppe', name: 'AB0-Blutgruppe', abbr: 'AB0', unit: '', low: 0, high: 0, category: 'Sonstige', kind: 'categorical', categories: ['0', 'A', 'B', 'AB'], note: 'Blutgruppe 0 hat physiologisch ca. 25–30 % niedrigere VWF-/FVIII-Spiegel → eigene Referenzbereiche.' },
  { id: 'vitk', name: 'PIVKA-II (Protein induced by Vitamin K absence)', abbr: 'PIVKA-II', unit: 'ng/ml', low: 0, high: 2, category: 'Sonstige', kind: 'numeric', decimals: 1, note: 'Direkter Nachweis eines Vitamin-K-Mangels (DD Lebersynthesestörung).' },
];

export const LAB_BY_ID: Record<string, LabParameter> = Object.fromEntries(LAB_PARAMETERS.map((p) => [p.id, p]));

export const LAB_CATEGORIES: LabCategory[] = Array.from(new Set(LAB_PARAMETERS.map((p) => p.category)));
