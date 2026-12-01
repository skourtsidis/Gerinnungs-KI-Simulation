# End-to-End-Ansatz: Automatisierte Erstellung von Gerinnungsdiagnosen

**Von den Rohdaten (Anamnese-JSON, Labordaten-JSON) bis zum produktiven Betrieb – mit begründeten Architekturentscheidungen**

> Dieses Dokument beantwortet die offene Einstiegsfrage der Aufgabe. Es ist so aufgebaut, dass jeder Abschnitt einer Stufe der begleitenden Simulation entspricht. Zitierte Zahlen (Referenzbereiche, Preise, Risikofaktoren) sind Größenordnungen aus öffentlich zugänglichen Leistungsverzeichnissen deutscher Gerinnungslabore, ISTH-Empfehlungen und aktueller Literatur; sie müssen vor einem realen Einsatz laborindividuell validiert werden.

---

## 0. Zusammenfassung (Executive Summary)

Das Ziel ist **kein autonomes Diagnosesystem**, sondern ein **Vorschlagssystem**, das den Schritt „Schreibkraft erstellt Erstdiagnose“ beschleunigt und standardisiert, während der Arzt die Freigabe behält. Die empfohlene Architektur ist ein **Hybrid aus drei Komponenten**:

1. **Deterministische, auditierbare Regeln** (Leitlinienkriterien, Ausschlüsse, Kontextwarnungen) als Sicherheitsnetz,
2. ein **kalibrierter Multi-Label-Klassifikator**, der aus den ca. 20.000 historischen Fällen die statistischen Zusammenhänge lernt,
3. **Frontier-LLM-Agenten** an genau definierten Stellen: (a) Normalisierung historischer Freitextdiagnosen zu einem kontrollierten Katalog (Label-Extraktion), (b) Parsing unsauberer Freitext-Messwerte, (c) Formulierung des deutschen Befundtextes aus validierten, strukturierten Kandidaten, (d) unabhängige Verifikation (LLM-as-a-Judge), (e) Fehleranalyse und Prompt-Optimierung im Training.

Die zentrale Erkenntnis der Problemanalyse: **Die Inputs reichen nicht vollständig aus.** Ein relevanter Teil ärztlicher Diagnosen beruht auf Medikation, Klinik, Familien- und Blutungsanamnese, die in den JSONs fehlen. Dieses Defizit wird (1) quantifiziert, (2) im Befund als Einschränkung ausgewiesen und (3) als Änderungsantrag an den Data Contract zurückgespielt – es wird nicht durch „ein größeres Modell“ gelöst.

---

## 1. Problemdefinition vor Technologieauswahl

### 1.1 Fragen, die vor dem ersten Code zu klären sind

| Frage | Warum entscheidend | Arbeitsannahme in der Simulation |
|---|---|---|
| **Was ist ein „Fall“?** Eine Einsendung/Visite, eine Überweisung oder das Gesamtbild eines Patienten? | Bestimmt die Aggregationsebene der Zeitreihen, den Split (Fall vs. Patient) und ob Vorbefunde genutzt werden dürfen. | Fall = eine Einsendung mit allen Messungen bis zum Befunddatum; Patient kann mehrere Fälle haben (~18 %). |
| **Zu welchem Zeitpunkt entsteht der Vorschlag?** | Legt das „Information Cut-off“ fest; spätere Nachforderungen dürfen nicht in die Features (Leakage). | Vorschlag beim Eingang des letzten Messwerts des Falls. |
| **Welche Informationen liegen zu diesem Zeitpunkt vor?** | Nur diese dürfen Features sein. | Nur Anamnese-JSON + Labordaten-JSON. |
| **Sind die Diagnosen die finalen, ärztlich validierten Fassungen?** | Erstdiagnose der Schreibkraft ≠ Arztfreigabe. Trainingsziel muss die freigegebene Version sein. | Ja – Text nach Arztfreigabe. |
| **Enthalten Diagnosen Sicherheit, Verdacht, Ausschluss, Empfehlungen?** | Dann ist das Ziel kein reines Label, sondern (Label × Sicherheitsstufe × Zusatztext). | Ja – explizit modelliert (G/AE/V/DD/A/Z/K). |
| **Wie viele verschiedene Patienten stecken in den 20.000 Fällen?** | Patientenbasierter Split ist Pflicht, sonst Überschätzung der Leistung. | ~82 % Patienten / 18 % Wiederholer. |
| **Welche Fehler gelten für die Ärzt:innen als gefährlichst?** | Bestimmt Metrik-Gewichtung (Recall für TTP/erworbene Hämophilie/HIT vs. Precision bei Normalbefunden). | Übersehene Hochrisiko-Diagnosen > Überdiagnostik. |
| **Wie uneinheitlich formulieren die Ärzt:innen?** (Inter-Rater-Variabilität) | Setzt die Obergrenze jeder Textmetrik. | Stilvarianz im Generator eingebaut. |
| **Wie alt sind die Daten, haben sich Testverfahren/Referenzbereiche geändert?** | Drift (z. B. VWF:RCo → VWF:GPIbM, neue DOAK-Spiegel). | Mehrere Jahre, Namensvarianten. |
| **Gibt es pädiatrische Fälle?** | Altersabhängige Referenzbereiche („developmental hemostasis“). | Ja – Kontextwarnung. |

### 1.2 Reichen die Inputs aus? – Analyse der Informationslücke

Die Anamnese liefert nur vier Merkmale (Alter, Geschlecht, Gewicht, bekannte Gerinnungsstörung ja/nein). Historische Diagnosen stützen sich jedoch häufig auf:

- **Medikation**, insbesondere Antikoagulanzien (VKA, DOAK, Heparine) und Thrombozytenaggregationshemmer (ASS, P2Y12-Inhibitoren), außerdem Östrogene. Konsequenz: Das Labormuster „Vitamin-K-abhängige Faktoren ↓, FV normal, INR ↑“ ist **laborchemisch identisch** für Vitamin-K-Mangel und VKA-Therapie; „Arachidonsäure-Aggregation aufgehoben“ ist identisch für ASS-Effekt und hereditären Aspirin-like-Defekt.
- **Symptome, Blutungs- und Thromboseanamnese** (ISTH-BAT-Score, provozierte/unprovozierte VTE): entscheiden, ob „Low VWF“ eine Diagnose ist, und steuern therapeutische Konsequenzen.
- **Familienanamnese**: X-chromosomaler Erbgang bei Hämophilie, familiäre Thrombophilie.
- **Schwangerschaft / hormonelle Kontrazeption**: senken Protein S, erhöhen VWF/FVIII, erzeugen erworbene APC-Resistenz → häufigste Ursache falsch-positiver Thrombophiliebefunde.
- **Andere Erkrankungen**: Leber, Niere (nephrotisches Syndrom → AT-Verlust), Malignom, Sepsis, Autoimmunerkrankungen.
- **Überweisungsgrund / Fragestellung**: präoperativ vs. Thromboseabklärung vs. Blutungsabklärung.
- **Vorbefunde und frühere klinische Einschätzungen**: Persistenzkriterium (≥ 12 Wochen) beim Antiphospholipid-Syndrom.

**Folgerung:** Ein Teil der Zielvariable ist aus den verfügbaren Daten **prinzipiell nicht vorhersagbar** (irreduzibler Fehler, „Bayes-Fehler“ des Problems). Maßnahmen:

1. **Quantifizieren:** Während der Label-Extraktion (Abschnitt 3) wird jede Diagnoseaussage markiert, ob sie aus den JSON-Daten herleitbar ist. Die Kennzahl „Anteil nicht ableitbarer Diagnoseinhalte“ (in der Simulation je nach Hidden-Information-Rate ca. 15–30 %) wird berichtet und setzt eine realistische Zielmarke.
2. **Kommunizieren:** Der Befundtext enthält einen Abschnitt „Einschränkungen der Beurteilbarkeit“ mit den fehlenden Informationen (z. B. „Medikation nicht dokumentiert – VKA-Effekt vs. Vitamin-K-Mangel nicht unterscheidbar“).
3. **Zurückspielen:** Änderungsantrag an den Data Contract: Medikationsliste, Schwangerschaftsstatus, Fragestellung, ISTH-BAT-Score als Pflichtfelder künftiger Einsendungen. Das ist die wirksamste „Modellverbesserung“.
4. **Nicht überanpassen:** Ein Modell, das trotzdem „VKA-Therapie“ aus dem Alter rät, lernt Konfounder. Solche Entscheidungen bleiben beim Arzt.

Ein ähnliches Argument gilt für die **Missingness**: Welche Parameter angefordert wurden, verrät die klinische Fragestellung (Thrombophilieprofil vs. Blutungsabklärung). Das ist ein legitimes, aber zu dokumentierendes Signal („informative Missingness“).

---

## 2. Datenverständnis und Datenaufbereitung (Stufen 1–3)

### 2.1 Ingestion & Data Contract (Stufe 1)
- JSON-Schema für beide Dateien (Pflichtfelder, Typen, Wertebereiche, Enumerationen); Validierung mit *pydantic* / *jsonschema*; Verknüpfung über `fall_id`.
- Fehler (fehlende Datei, kein Join) stoppen; Warnungen (Gewicht als String, Flag null) werden protokolliert und als Qualitätsmetriken je Einsender/Zeitraum überwacht.
- Alles wird unveränderlich versioniert (Raw-Zone → Bronze/Silver/Gold-Schichten, z. B. in einem Data Lakehouse), damit jeder Vorschlag auf exakt die Rohdaten zurückführbar ist (Audit).

### 2.2 Bereinigung & Normalisierung (Stufe 2)
- **Kontrolliertes Vokabular von ~110 Gerinnungslaborwerten** (siehe Katalog in der Anwendung) mit Synonym-Lexikon: „PTT“, „aPTT“, „Partielle Thromboplastinzeit“ → `aptt`. Unbekannte Namen landen in einer Review-Queue zur Katalogpflege.
- **Einheiten**: Umrechnung in Referenzeinheiten (Fibrinogen mg/dl → g/l, Thrombozyten /µl → G/l, D-Dimer ng/ml → mg/l FEU).
- **Freitext in numerischen Feldern**: Regelparser für Dezimalkomma („48,2“), Zensierung („<1 %“, „>200“), Einheit im Wertfeld; Präanalytik-Begriffe („hämolytisch“, „Probe geronnen“, „Material unzureichend“) → Wert fehlt, aber Flag „Präanalytik“. Nur für den Rest: **LLM-Parser mit strukturiertem JSON-Output** (Schema erzwungen, Temperatur 0, keine Erfindung von Werten, stichprobenartige menschliche Prüfung).
- **Abnormal-Flag** fehlt → Rekonstruktion aus Referenzbereich (alters-/geschlechts-/blutgruppenabhängig, wo bekannt).
- **Mehrfachmessungen**: Zeitreihe je Parameter bleibt erhalten (nicht nur letzter Wert).

### 2.3 Feature-Engineering (Stufe 3)
- Je Parameter: letzter Wert, Min, Max, Anzahl, Trend, Zensierungsflag, Zeit seit letzter Messung.
- **Diskretisierung relativ zum Referenzbereich** (verylow/low/normal/high/veryhigh) – robust gegen Laborwechsel und verständlich für Regeln und Erklärungen.
- **Abgeleitete klinische Quotienten**: VWF-Aktivität/VWF:Ag (< 0,7 → Typ 2), Fibrinogen funktionell/Antigen (< 0,7 → Dysfibrinogenämie), VWFpp/VWF:Ag, FVIII/VWF:Ag, aPTT-Ratio, vereinfachter ISTH-DIC-Score.
- Kategoriale Genotypen (FV-Leiden, Prothrombin-Mutation, Multimere, HIPA) als Kategorien.
- Anamnese: Altersgruppen (Säugling/Kind/jung/mittel/alt), Geschlecht, Gewichtsklasse (Dosierung, Adipositas), bekannte Gerinnungsstörung (ja/nein/unbekannt).
- Explizite **Missing-Indikatoren** je Parameter.
- Alle Transformationen im Feature Store versioniert; identischer Code für Training und Inferenz (keine Training-Serving-Skew).

---

## 3. Zielvariable: vom Freitext zum kontrollierten Katalog („Label-Extraktion“)

Freitext direkt als Zielvariable zu lernen (Seq2Seq) ist attraktiv, aber **nicht evaluierbar und nicht sicher**: Textmetriken (BLEU/ROUGE) messen keine medizinische Korrektheit, und Modelle lernen Stil statt Inhalt. Daher:

1. **Ein Frontier-LLM extrahiert aus jedem historischen Diagnosetext** strukturierte Aussagen: `{diagnose_katalog_id, icd10, sicherheitsstufe ∈ {G, AE, V, DD, A, Z}, schweregrad, begründende_laborwerte, zusatzinformation_ausserhalb_json: bool}` – mit JSON-Schema, Few-Shot-Beispielen und einem Glossar der Abkürzungen (V.a., Z.n., DD, a.e., o.B.).
2. **Qualitätssicherung**: 300–500 zufällige Fälle werden von zwei Hämostaseolog:innen doppelt annotiert; Inter-Rater-Übereinstimmung (Cohen’s κ) wird berichtet und bildet die Obergrenze der Modellleistung. Das LLM wird gegen diesen Goldstandard evaluiert (Ziel: κ ≥ 0,8), Diskrepanzen iterativ im Prompt behoben.
3. **Katalogpflege**: Long-Tail-Diagnosen (< 20 Fälle) werden zu Oberklassen zusammengefasst oder ausschließlich regelbasiert behandelt.
4. Ergebnis: pro Fall eine **Menge von (Katalogdiagnose, Sicherheitsstufe)**-Paaren + Freitext als Referenz für die Textgenerierung.

Damit wird das Problem zu einer **Multi-Label-Klassifikation mit Sicherheitsstufen** plus einer **kontrollierten Textgenerierung** – beides ist messbar.

---

## 4. Modellierung (Stufen 4–7)

### 4.1 Warum nicht „nur ein LLM“?
- LLMs sind hervorragende **Sprach-** und **Normalisierungs**-Werkzeuge, aber als Entscheider schlecht kalibriert, nicht deterministisch, anfällig für Ablenkung durch irrelevante Information (MedDistractQA, 2025: bis zu −17,9 % Genauigkeit; RAG und medizinisches Fine-Tuning halfen nicht und verschlechterten teils) und nicht auditierbar.
- Tabellarische Daten mit 20.000 Beispielen sind die Domäne von Gradient Boosting (LightGBM/CatBoost/XGBoost) oder tabularen Deep-Learning-Modellen – schnell, kalibrierbar, erklärbar (SHAP).
- Regulatorisch (MDR, EU AI Act) muss das Entscheidungsverhalten dokumentier- und testbar sein.

### 4.2 Retrieval ähnlicher Fälle (Stufe 4)
- Index über Merkmalsvektoren der Trainingsfälle (Simulation: Jaccard über Merkmalsbins; Produktion: Embeddings + pgvector/FAISS).
- Nutzen: zweites, nicht-parametrisches Signal (empirische Diagnosehäufigkeit unter k Nachbarn) und **Few-Shot-Formulierungsbeispiele** für das LLM.
- Risiko: schlechtes Retrieval lenkt ab → nur bei Ähnlichkeit über Schwelle, nie als alleinige Evidenz.

### 4.3 Regeln als Guardrails (Stufe 5)
- Bestätigungskriterien (Beispiele): FVIII:C < 40 % bei normalem VWF und männlichem Geschlecht → Hämophilie A; VWF:Ag < 30 % → VWS Typ 1; Aktivität/Antigen < 0,7 → VWS Typ 2; Genotyp heterozygot → FV-Leiden; dRVVT-Ratio > 1,2 oder LA „positiv“ → Lupusantikoagulans; ADAMTS13 < 10 % → TTP; ISTH-DIC-Score ≥ 5 → overt DIC; HIPA positiv → HIT.
- Harte Ausschlüsse (z. B. FVIII ≥ 50 % → keine Hämophilie A).
- Kontextwarnungen: Antikoagulanzien-Effekt (funktionelle Tests nicht verwertbar), Akute-Phase (CRP ↑), Frau im gebärfähigen Alter (Schwangerschaft/Östrogene), Pädiatrie (Referenzbereiche), Hämatokrit > 55 % (Citratfehler), Blutgruppe 0 (VWF niedriger).
- **Nur regelbestätigte Diagnosen dürfen als „gesichert“ formuliert werden.** Regeln sind versioniert, von Fachärzt:innen freigegeben und unit-getestet.

### 4.4 Multi-Label-Klassifikator (Stufe 6)
- **Simulation:** Binary-Relevance Naive Bayes über diskretisierte Merkmale (echtes Lernen im Browser, inkrementell).
- **Produktion:** je Diagnose ein Gradient-Boosting-Modell (oder ein Multi-Output-Modell), Klassen-Gewichtung für seltene Diagnosen, Hyperparameter via patientenbasierter Kreuzvalidierung.
- **Kalibrierung:** Temperature Scaling / isotonische Regression auf dem Validierungs-Split; Metrik ECE. Ohne Kalibrierung sind „V.a.“ und „gesichert“ bedeutungslos.
- **Erklärbarkeit:** SHAP-Werte (Produktion) bzw. Log-Likelihood-Beiträge (Simulation) je Diagnose – fließen in den Befund („FVIII 12 %, aPTT 62 s“).

### 4.5 Evidenzfusion und Entscheidung (Stufe 7)
- p_final = Fusion aus kalibrierter Modellwahrscheinlichkeit, Retrieval-Support und Regelergebnis (Bestätigung → ≥ 0,9; Ausschluss → ≤ 0,05).
- **Diagnosespezifische Schwellen**, optimiert auf dem Validierungs-Split; Hochrisiko-Diagnosen erhalten niedrigere Schwellen (Recall-Priorität).
- Widerspruchsauflösung (Thrombozytopenie vs. Pseudothrombozytopenie; Vitamin-K-Mangel vs. VKA; Normalbefund vs. pathologisch).
- Zuordnung der **Sicherheitsstufe**: gesichert (p ≥ 0,85 UND Regel), a.e. (0,65–0,85), V.a. (0,40–0,65), DD (0,20–0,40), kein Anhalt (< 0,10).

---

## 5. Textgenerierung und Verifikation (Stufen 8–9)

### 5.1 Befundgenerierung durch Frontier-LLM (Stufe 8)
- Input: **ausschließlich** strukturierte, validierte Kandidaten (Diagnose, ICD-10-GM, Sicherheitsstufe, Evidenz, Hinweise), pathologische Laborwerte mit Referenzbereichen, Kontextwarnungen, 1–2 Formulierungsbeispiele aus dem Retrieval, Terminologie-Glossar.
- Systemprompt verbietet: neue Diagnosen, nicht übergebene Laborwerte, Abweichung der Sicherheitsformulierung von der übergebenen Stufe.
- Strukturierter Output (Abschnitte: Patientenkontext, pathologische Befunde, Diagnosen, kein Anhalt für, DD, Einschränkungen, Empfehlung), Temperatur ≤ 0,2, Seed falls verfügbar.
- Anbieterwahl konfigurierbar (OpenAI/Azure, Anthropic, Google Vertex, Mistral, On-Premise vLLM). Produktionsanforderungen: EU-Datenresidenz oder On-Premise, Auftragsverarbeitungsvertrag, Pseudonymisierung (keine Namen/IDs im Prompt), Rate-Limits, Retry/Backoff, Timeout mit Fallback auf Template-Text, vollständiges Prompt/Response-Logging.

### 5.2 Verifikations-Agent (Stufe 9)
- Zweiter, unabhängiger Aufruf (idealerweise anderes Modell): Halluzinationsprüfung (jeder Laborwert/ICD-Code muss im Input existieren), Konsistenz Sicherheitsstufe ↔ Formulierung, Widersprüche, Vollständigkeit der Einschränkungen.
- Zusätzlich **deterministische Prüfungen** (Regex-Abgleich der Laborwertnennungen, ICD-Code-Whitelist) – LLM-Judge ergänzt, ersetzt aber nicht.
- Bei Beanstandung: eine Regeneration, danach Eskalation an den Arzt mit Markierung.

---

## 6. Evaluation

| Ebene | Metriken | Hinweis |
|---|---|---|
| Diagnose-Labels | Micro-/Macro-F1, Precision, Recall, Hamming-Loss, Exact-Match; pro Diagnose; Recall-Ziel ≥ 0,95 für Hochrisiko-Diagnosen | patientenbasierter Split 70/15/15; zusätzlich **zeitlicher Split** (Training ≤ Jahr X, Test > X) für Drift |
| Sicherheitsstufen | Übereinstimmung der Stufe (gewichteter κ), Kalibrierung (ECE, Reliability-Diagramm) | „gesichert“ ohne Regel = kritischer Fehler |
| Text | ROUGE-L/Token-F1, BERTScore mit deutschem klinischem Encoder; **LLM-as-a-Judge** mit Rubrik (Korrektheit, Vollständigkeit, Sicherheit, Stil) | immer stichprobenweise durch Ärzt:innen validiert. **Achtung Goodhart-Effekt:** Historische Texte enthalten oft keine Einschränkungen/Konfidenzen; ein Template, das diese Sicherheitsinformation ergänzt, verliert Textähnlichkeit – die Simulation zeigt das in Prompt-Version 3 bewusst. Textmetriken sind daher Hilfs-, nicht Zielgrößen. |
| Klinische Sicherheit | Rate übersehener Hochrisiko-Diagnosen, Rate halluzinierter Werte (Ziel 0), Rate widersprüchlicher Befunde | Stop-Kriterien für den Rollout |
| Fairness/Robustheit | Leistung nach Alter, Geschlecht, Einsender; Störungstests (Einheitenwechsel, fehlende Werte) | Subgruppenberichte |
| Prozess | Zeitersparnis je Befund, Korrekturquote der Ärzt:innen, Akzeptanz | Nutzen im Betrieb |

Fehleranalyse getrennt nach **(a) reduzierbar** (Modell/Regel/Prompt) und **(b) irreduzibel** (Hidden Information, Inter-Rater-Variabilität).

---

## 7. Produktiver Betrieb (Stufe 10) und MLOps

- **Integration:** Dienst mit REST-API (FastAPI), angebunden an das Laborinformationssystem (HL7 FHIR: `Observation`, `DiagnosticReport`, `Condition`), schreibt Vorschläge als **Entwurf** in das Befundsystem.
- **Human-in-the-Loop:** Keine Freigabe ohne Arzt. **Konfidenz-Routing:** hohe Konfidenz → Standardprüfung; Graubereich, Widersprüche, Hochrisiko → priorisierte Prüfung; Pipeline-Fehler → manuelle Erstellung.
- **Feedback-Schleife:** Jede Freigabe/Korrektur wird gespeichert (Diff zwischen Vorschlag und Freigabe) → Active Learning, Neu-Training in definierten Zyklen, Katalog-/Regelpflege.
- **Monitoring:** Datendrift (Verteilung der Merkmale, neue Laborwertnamen, Anteil Freitext), Konzeptdrift (Korrekturquote steigt), Modell-/Prompt-/Katalog-Version je Vorschlag, Latenz, Kosten, LLM-Verfügbarkeit (Fallback-Template).
- **Reproduzierbarkeit:** Versionierung von Daten (DVC/Lakehouse), Features, Modellen (MLflow-Registry), Prompts (Git), Regeln (Git, Review durch Fachärzt:innen). Jeder Vorschlag speichert Hashes aller Komponenten.
- **Sicherheit & Datenschutz:** Pseudonymisierung vor jedem externen Aufruf, EU-Hosting/On-Prem, Rollen- und Rechtekonzept, vollständiger Audit-Trail, Löschkonzept.
- **Regulatorik:** Software mit Diagnoseunterstützung = Medizinprodukt (MDR Regel 11, voraussichtlich Klasse IIa/IIb), Qualitätsmanagement (ISO 13485), Risikomanagement (ISO 14971), Software-Lebenszyklus (IEC 62304), Gebrauchstauglichkeit (IEC 62366), EU AI Act (Hochrisiko: Daten-Governance, Protokollierung, menschliche Aufsicht, Genauigkeit/Robustheit). Für den universitären Prototyp: Dokumentation der Einstufung und der Maßnahmen.
- **Rollout:** Schattenbetrieb (Vorschläge unsichtbar, Vergleich mit Arzt) → Pilot mit wenigen Ärzt:innen → gestufter Rollout; vorab definierte Abbruchkriterien.

---

## 8. Die wichtigsten Architekturentscheidungen – mit Begründung

| Entscheidung | Alternative | Begründung |
|---|---|---|
| **Hybrid (Regeln + Klassifikator + LLM)** statt End-to-End-LLM | Fine-Tuning eines LLM auf (JSON → Text) | Kalibrierung, Auditierbarkeit, Determinismus, Kosten; LLM-Entscheider sind ablenkbar und schlecht kalibriert |
| **Label-Extraktion zu Katalog** statt Freitext-Zielvariable | Seq2Seq direkt | Messbarkeit, Sicherheitsstufen, Long-Tail-Kontrolle, Inter-Rater-Analyse möglich |
| **Sicherheitsstufen an Kalibrierung + Regeln koppeln** | Modell formuliert frei | Verhindert Scheinsicherheit; „gesichert“ nur mit Bestätigungskriterium |
| **Hidden Information explizit modellieren und ausweisen** | ignorieren | Realistische Zielmarke, ehrliche Befunde, Data-Contract-Verbesserung |
| **Patientenbasierter + zeitlicher Split** | zufälliger Fall-Split | Leakage durch Mehrfachfälle; Drift sichtbar |
| **LLM nur mit strukturiertem Input und Verifikation** | LLM sieht Rohdaten | Grounding, Halluzinationskontrolle, Datenschutz (minimale Datenweitergabe) |
| **Konfigurierbarer Anbieter inkl. On-Premise** | ein fester Cloud-Anbieter | Datenschutz, Ausfallsicherheit, Kostensteuerung |
| **Immer Human-in-the-Loop mit Konfidenz-Routing** | Auto-Freigabe bei hoher Konfidenz | Regulatorik, Haftung, Hochrisiko-Diagnosen |
| **Gradient Boosting (Prod.) / Naive Bayes (Sim.)** | tiefes neuronales Netz | 20.000 tabellarische Fälle: Boosting ist Stand der Technik, erklärbar, schnell |

---

## 9. Risiken und Gegenmaßnahmen

| Risiko | Gegenmaßnahme |
|---|---|
| Label-Rauschen durch Hidden Information | Quantifizierung, Einschränkungsabschnitt, Data-Contract-Erweiterung |
| Seltene, gefährliche Diagnosen (TTP, erworbene Hämophilie) mit wenigen Beispielen | Regeln mit Vorrang, niedrige Schwellen, priorisiertes Routing |
| Halluzinierte Laborwerte im Text | strukturierter Input, deterministischer Abgleich, Judge-Agent, Null-Toleranz-Metrik |
| Drift durch neue Tests/Referenzbereiche | Katalog-Versionierung, Monitoring unbekannter Namen, regelmäßiges Re-Training |
| Automation Bias (Arzt übernimmt ungeprüft) | Entwurfsstatus, sichtbare Konfidenz/Einschränkungen, Stichprobenaudits, Schulung |
| Datenschutzverletzung durch externe API | Pseudonymisierung, EU/On-Prem, AVV, minimale Datenweitergabe |
| Falsch-positive Thrombophiliebefunde (Schwangerschaft, Östrogene, Akute-Phase) | Kontextwarnungen, „Kontrolle in zweiter Probe“ als Standardempfehlung |

---

## 10. Ausblick
Die größte Leistungssteigerung liegt nicht im Modell, sondern in **besseren Inputs** (Medikation, Fragestellung, Blutungsscore, Schwangerschaftsstatus). Zweitgrößter Hebel: **saubere Label-Extraktion mit ärztlichem Goldstandard**. Erst danach lohnen Modellvarianten (Boosting vs. tabulare Transformer) und aufwendigere Agentenorchestrierung.
