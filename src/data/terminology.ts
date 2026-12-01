// Terminologie der Diagnosesicherheit, Abkürzungen und sprachliche Muster ärztlicher Gerinnungsbefunde.
// Grundlage: Konventionen deutschsprachiger Arztbriefe, ICD-10-GM-Zusatzkennzeichen zur Diagnosesicherheit
// (ambulante Kodierung: G = gesichert, V = Verdacht auf, A = Ausschluss, Z = Zustand nach) sowie
// die Kalibrierungsliteratur zu verbaler Wahrscheinlichkeit („words of estimative probability“).

export interface CertaintyLevel {
  code: 'G' | 'V' | 'A' | 'Z' | 'DD' | 'AE' | 'K';
  label: string;
  abbreviations: string[];
  pMin: number; // Modell-Wahrscheinlichkeit, ab der dieser Ausdruck verwendet wird
  pMax: number;
  phrases: string[]; // menschensprachliche Formulierungen
  erklaerung: string;
}

export const CERTAINTY_LEVELS: CertaintyLevel[] = [
  {
    code: 'G', label: 'Gesicherte Diagnose', abbreviations: ['gesichert', 'Dg.', 'ED (Erstdiagnose)', 'ICD-Zusatz „G“'], pMin: 0.85, pMax: 1.0,
    phrases: ['gesichert', 'laborchemisch gesichert', 'nachgewiesen', 'bestätigt', 'eindeutig', 'Befund vereinbar mit … und durch Bestätigungstest gesichert'],
    erklaerung: 'Diagnose durch spezifischen Bestätigungstest (z. B. Faktoraktivität, Genotyp, Bethesda-Titer) belegt. Modell: hohe kalibrierte Wahrscheinlichkeit UND regelbasierte Bestätigung.'
  },
  {
    code: 'AE', label: 'Am ehesten (wahrscheinlichste Erklärung)', abbreviations: ['a.e.', 'am ehesten', 'hochwahrscheinlich'], pMin: 0.65, pMax: 0.85,
    phrases: ['am ehesten', 'hochgradig wahrscheinlich', 'das Befundmuster spricht in erster Linie für', 'gut vereinbar mit', 'mit hoher Wahrscheinlichkeit'],
    erklaerung: 'Laborkonstellation passt überwiegend, aber ein Bestätigungstest fehlt oder eine relevante DD ist nicht ausgeschlossen.'
  },
  {
    code: 'V', label: 'Verdacht auf', abbreviations: ['V.a.', 'Verdacht auf', 'ICD-Zusatz „V“', 'fraglich', 'möglich'], pMin: 0.4, pMax: 0.65,
    phrases: ['Verdacht auf', 'hinweisend auf', 'möglich', 'nicht auszuschließen', 'differenzialdiagnostisch zu erwägen', 'kontrollbedürftig'],
    erklaerung: 'Hinweise vorhanden, Diagnose jedoch nicht gesichert; Zusatzdiagnostik oder Verlaufskontrolle erforderlich.'
  },
  {
    code: 'DD', label: 'Differenzialdiagnose', abbreviations: ['DD', 'DD:', 'differenzialdiagnostisch'], pMin: 0.2, pMax: 0.4,
    phrases: ['DD', 'differenzialdiagnostisch kommt in Betracht', 'alternativ zu erwägen', 'abzugrenzen von'],
    erklaerung: 'Alternative Erklärung mit relevanter Restwahrscheinlichkeit; wird genannt, um die weitere Abklärung zu steuern.'
  },
  {
    code: 'A', label: 'Ausschluss', abbreviations: ['Ausschluss', 'ausgeschlossen', 'kein Anhalt für', 'o.B. (ohne Befund)', 'ICD-Zusatz „A“'], pMin: 0.0, pMax: 0.1,
    phrases: ['kein Anhalt für', 'ausgeschlossen', 'laborchemisch nicht nachweisbar', 'unauffällig', 'im Normbereich', 'nicht bestätigt'],
    erklaerung: 'Gezielt untersuchte Diagnose mit negativem Ergebnis. Wichtig: Ein Ausschluss ist nur so gut wie die Sensitivität des eingesetzten Tests (z. B. VWS Typ 1 bei Akute-Phase maskiert).'
  },
  {
    code: 'Z', label: 'Zustand nach', abbreviations: ['Z.n.', 'St.n.', 'anamnestisch', 'ICD-Zusatz „Z“'], pMin: 0, pMax: 1,
    phrases: ['Zustand nach', 'anamnestisch bekannt', 'vorbekannt', 'bekannte'],
    erklaerung: 'Zurückliegendes Ereignis bzw. vorbekannte Erkrankung (z. B. „bekannte Gerinnungsstörung: ja“ aus der Anamnese-JSON).'
  },
  {
    code: 'K', label: 'Kontext-/Bewertungseinschränkung', abbreviations: ['eingeschränkt beurteilbar', 'nicht verwertbar', 'unter Therapie', 'Präanalytik'], pMin: 0, pMax: 1,
    phrases: ['eingeschränkt beurteilbar', 'unter laufender Antikoagulation nicht verwertbar', 'präanalytisch bedingt möglich', 'Kontrolle empfohlen', 'im Verlauf zu kontrollieren'],
    erklaerung: 'Markiert Befunde, deren Aussagekraft durch Medikation, Akute-Phase, Schwangerschaft oder Präanalytik eingeschränkt ist – zentral für ehrliche Unsicherheitskommunikation.'
  },
];

export function certaintyForProbability(p: number, confirmed: boolean): CertaintyLevel {
  if (confirmed && p >= 0.75) return CERTAINTY_LEVELS[0];
  if (p >= 0.85) return CERTAINTY_LEVELS[1]; // ohne Bestätigungstest max. "am ehesten"
  for (const c of CERTAINTY_LEVELS) {
    if (c.code === 'Z' || c.code === 'K') continue;
    if (p >= c.pMin && p < c.pMax) return c;
  }
  return CERTAINTY_LEVELS[4];
}

export interface Abbreviation { abbr: string; long: string; alltag: string }

export const ABBREVIATIONS: Abbreviation[] = [
  { abbr: 'V.a.', long: 'Verdacht auf', alltag: 'vermutet, aber noch nicht bewiesen' },
  { abbr: 'Z.n. / St.n.', long: 'Zustand nach / Status nach', alltag: 'bereits durchgemachtes Ereignis' },
  { abbr: 'DD', long: 'Differenzialdiagnose', alltag: 'weitere mögliche Erklärungen' },
  { abbr: 'a.e.', long: 'am ehesten', alltag: 'die wahrscheinlichste Erklärung' },
  { abbr: 'o.B.', long: 'ohne Befund', alltag: 'unauffällig' },
  { abbr: 'ED', long: 'Erstdiagnose', alltag: 'erstmals festgestellt' },
  { abbr: 'Dg.', long: 'Diagnose', alltag: 'festgestellte Erkrankung' },
  { abbr: 'i.R.', long: 'im Rahmen', alltag: 'als Folge von / im Zusammenhang mit' },
  { abbr: 'bds.', long: 'beidseits', alltag: 'beide Seiten' },
  { abbr: 'VWS / vWS', long: 'Von-Willebrand-Syndrom', alltag: 'häufigste angeborene Blutungsneigung' },
  { abbr: 'VWF', long: 'Von-Willebrand-Faktor', alltag: 'Trägerprotein des FVIII, vermittelt Plättchenadhäsion' },
  { abbr: 'APS', long: 'Antiphospholipid-Syndrom', alltag: 'Autoimmun-Thrombophilie' },
  { abbr: 'LA', long: 'Lupusantikoagulans', alltag: 'Autoantikörper, verlängert aPTT in vitro, Thromboserisiko in vivo' },
  { abbr: 'APC-R', long: 'Resistenz gegen aktiviertes Protein C', alltag: 'Funktionstest für Faktor-V-Leiden' },
  { abbr: 'FVL', long: 'Faktor-V-Leiden-Mutation', alltag: 'häufigste erbliche Thromboseneigung' },
  { abbr: 'HIT', long: 'Heparininduzierte Thrombozytopenie', alltag: 'Immunreaktion auf Heparin mit Thromboserisiko' },
  { abbr: 'DIC / DIG', long: 'Disseminierte intravasale Gerinnung', alltag: 'Verbrauchskoagulopathie' },
  { abbr: 'TTP', long: 'Thrombotisch-thrombozytopenische Purpura', alltag: 'ADAMTS13-Mangel, Notfall' },
  { abbr: 'ITP', long: 'Immunthrombozytopenie', alltag: 'Autoimmun bedingter Plättchenmangel' },
  { abbr: 'VKA', long: 'Vitamin-K-Antagonist', alltag: 'Phenprocoumon (Marcumar®), Warfarin' },
  { abbr: 'DOAK / NOAK', long: 'Direkte (neue) orale Antikoagulanzien', alltag: 'Rivaroxaban, Apixaban, Edoxaban, Dabigatran' },
  { abbr: 'NMH / UFH', long: 'Niedermolekulares / unfraktioniertes Heparin', alltag: 'Heparinpräparate' },
  { abbr: 'VTE / TVT / LE', long: 'Venöse Thromboembolie / tiefe Venenthrombose / Lungenembolie', alltag: 'Blutgerinnsel in Vene bzw. Lunge' },
  { abbr: 'BE', long: 'Bethesda-Einheiten', alltag: 'Maß für Hemmkörperstärke' },
  { abbr: 'ISTH-BAT', long: 'ISTH Bleeding Assessment Tool', alltag: 'standardisierter Blutungsfragebogen (Score ≥ 4 Männer / ≥ 6 Frauen auffällig)' },
  { abbr: '4T-Score', long: 'Thrombozytopenie, Timing, Thrombose, oTher causes', alltag: 'klinischer HIT-Wahrscheinlichkeitsscore' },
  { abbr: 'ISTH-DIC-Score', long: 'Score der International Society on Thrombosis and Haemostasis', alltag: 'Plättchen, D-Dimer, Quick, Fibrinogen → overt DIC ≥ 5' },
  { abbr: 'ICD-10-GM', long: 'Internationale Klassifikation der Krankheiten, German Modification', alltag: 'amtlicher Diagnoseschlüssel (BfArM)' },
  { abbr: 'GenDG', long: 'Gendiagnostikgesetz', alltag: 'Einwilligung vor genetischer Untersuchung erforderlich' },
  { abbr: 'MDR', long: 'Medical Device Regulation (EU 2017/745)', alltag: 'Regulierung von Software als Medizinprodukt' },
];

export interface SeverityScale { diagnosis: string; scale: string[] }

export const SEVERITY_SCALES: SeverityScale[] = [
  { diagnosis: 'Hämophilie A / B', scale: ['schwer: Restaktivität < 1 %', 'mittelschwer: 1–5 %', 'leicht: > 5–40 %'] },
  { diagnosis: 'Von-Willebrand-Syndrom', scale: ['Typ 1 (quantitativ, VWF:Ag < 30 %)', '„Low VWF“ (30–50 % + Blutungsscore)', 'Typ 2A/2B/2M/2N (qualitativ, Aktivität/Antigen < 0,7)', 'Typ 3 (VWF nicht nachweisbar)'] },
  { diagnosis: 'Thrombozytopenie', scale: ['leicht: 100–150 G/l', 'mittelgradig: 50–100 G/l', 'schwer: < 50 G/l', 'kritisch: < 20 G/l (spontane Blutung)'] },
  { diagnosis: 'Hemmkörper (Bethesda)', scale: ['Low-Responder: < 5 BE/ml', 'High-Responder: ≥ 5 BE/ml'] },
  { diagnosis: 'Faktor-V-Leiden', scale: ['heterozygot: Risiko ×3–7', 'homozygot: Risiko ×20–80', 'compound mit PT-G20210A: Risiko ×20'] },
  { diagnosis: 'Antiphospholipid-Antikörper', scale: ['niedrigtitrig: < 40 U', 'mittel-/hochtitrig: ≥ 40 U', 'Triple-positiv: LA + aCL + aβ2GPI (höchstes Risiko)'] },
  { diagnosis: 'INR unter VKA', scale: ['subtherapeutisch: < 2,0', 'therapeutisch: 2,0–3,0 (mechan. Klappe 2,5–3,5)', 'supratherapeutisch: > 3,0', 'Blutungsrisiko deutlich erhöht: > 4,5'] },
  { diagnosis: 'ISTH-DIC-Score', scale: ['< 5: non-overt / nicht hinweisend', '≥ 5: overt DIC'] },
];

// Verbale Wahrscheinlichkeit → numerische Spanne (angelehnt an Sherman Kent / IPCC-Kalibrierungsskalen,
// adaptiert auf deutsche klinische Sprache). Dient der konsistenten Verbalisierung der Modellkonfidenz.
export const PROBABILITY_WORDS: { range: string; p: [number, number]; words: string[] }[] = [
  { range: '≥ 95 %', p: [0.95, 1], words: ['gesichert', 'praktisch sicher', 'eindeutig'] },
  { range: '85–95 %', p: [0.85, 0.95], words: ['sehr wahrscheinlich', 'hochgradig wahrscheinlich'] },
  { range: '65–85 %', p: [0.65, 0.85], words: ['wahrscheinlich', 'am ehesten', 'gut vereinbar mit'] },
  { range: '40–65 %', p: [0.4, 0.65], words: ['möglich', 'Verdacht auf', 'hinweisend auf'] },
  { range: '20–40 %', p: [0.2, 0.4], words: ['nicht auszuschließen', 'differenzialdiagnostisch zu erwägen'] },
  { range: '5–20 %', p: [0.05, 0.2], words: ['unwahrscheinlich', 'wenig wahrscheinlich'] },
  { range: '< 5 %', p: [0, 0.05], words: ['kein Anhalt für', 'ausgeschlossen (im Rahmen der Testsensitivität)'] },
];

// Standard-Satzbausteine deutscher Gerinnungsbefunde (Schreibkraft-/Arztsprache)
export const TEXT_PATTERNS = {
  befundEinleitung: [
    'Zusammenfassende Beurteilung der hämostaseologischen Diagnostik:',
    'Beurteilung:',
    'Hämostaseologische Beurteilung:',
  ],
  laborBeschreibung: {
    high: ['erhöht', 'verlängert', 'über dem Referenzbereich', 'pathologisch erhöht'],
    low: ['erniedrigt', 'vermindert', 'unter dem Referenzbereich', 'deutlich reduziert'],
    normal: ['im Referenzbereich', 'unauffällig', 'normwertig'],
  },
  einschraenkung: [
    'Die Beurteilung erfolgt unter dem Vorbehalt fehlender Angaben zur aktuellen Medikation.',
    'Eine Akute-Phase-Reaktion zum Abnahmezeitpunkt kann nicht ausgeschlossen werden.',
    'Präanalytische Einflüsse (Abnahmetechnik, Hämatokrit, Transportzeit) sind nicht beurteilbar.',
  ],
  empfehlungEinleitung: ['Empfehlung:', 'Prozedere:', 'Weiteres Vorgehen:'],
  kontrolle: ['Kontrolle in 3 Monaten empfohlen.', 'Bestätigung in einer zweiten, unabhängigen Probe erforderlich.', 'Verlaufskontrolle außerhalb einer Akute-Phase-Reaktion.'],
};
