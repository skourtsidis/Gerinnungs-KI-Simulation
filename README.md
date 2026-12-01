# Gerinnungs-KI-Simulation

# GerinnungsKI – Simulation eines End-to-End-KI-Systems zur automatisierten Erstellung von Gerinnungsdiagnosen

> **English abstract.** Browser-based simulation of a complete AI pipeline that turns two JSON inputs (patient history, coagulation lab values) into a German free-text diagnosis proposal. It demonstrates data ingestion and cleaning of messy laboratory data, feature engineering, retrieval of similar cases, guideline-based rules, a genuinely trained and calibrated multi-label classifier, simulated access to configurable frontier-LLM agents (parsing, report generation, verification, error analysis, prompt optimisation), evaluation and human-in-the-loop routing. All data are synthetic; all LLM calls are simulated and fully logged. University assignment, not a medical device.

## Zweck

Universitätsaufgabe (AI Engineering): *„Beschreiben Sie Ihren End-to-End-Ansatz von den Rohdaten bis zum produktiven Betrieb des Systems und begründen Sie die wichtigsten Architekturentscheidungen.“*
Dieses Repository enthält (1) das **Designdokument** (`docs/DESIGN.md`), (2) eine **lauffähige Simulation** des Designs mit deutscher Benutzeroberfläche, (3) den **englischen Prompt**, mit dem ein Frontier-Code-Modell die Simulation erzeugen kann (`docs/PROMPT.md`), und (4) eine **GitHub-Anleitung** für Einsteiger (`docs/GITHUB_ANLEITUNG.md`).

## Funktionen

- **Synthetische Rohdaten** exakt im Aufgabenformat (Anamnese-JSON, Labordaten-JSON) mit realistischen Datenqualitätsproblemen: Freitext in numerischen Feldern („<1“, „48,2“, „hämolytisch“), Namens- und Einheitenvarianten, fehlende Abnormal-Flags, Mehrfachmessungen, Mehrfachfälle pro Patient.
- **Hidden Information** wird modelliert: ärztliche Diagnosen, die auf Medikation, Klinik, Schwangerschaft oder Familienanamnese beruhen (nicht in den JSONs) – inklusive Label-Swaps bei laborchemisch identischen Mustern (Vitamin-K-Mangel ↔ VKA-Therapie, Thrombozytopathie ↔ ASS-Effekt).
- **Katalog mit ~110 Gerinnungslaborwerten** (exakte deutsche Bezeichnung, Einheit, Referenzbereich, klinische Bedeutung) und **33 Diagnosen** mit ICD-10-GM, Laborsignatur, Differenzialdiagnosen und Empfehlungen.
- **Terminologie der Diagnosesicherheit** (gesichert / a.e. / V.a. / DD / kein Anhalt für / Z.n.) strikt gekoppelt an kalibrierte Wahrscheinlichkeit und Regelbestätigung.
- **10-stufige Pipeline** mit Live-Visualisierung: Ingestion → Bereinigung (inkl. LLM-Parser) → Feature-Engineering → Retrieval → Regeln → Klassifikator → Fusion → LLM-Befundgenerierung → Verifikations-Agent → Routing/Human-in-the-Loop.
- **Echtes Lernen**: inkrementell trainierter Multi-Label-Naive-Bayes, Temperatur-Kalibrierung, agentengestützte Schwellen- und Prompt-Optimierung, Test-Evaluation (Micro-/Macro-F1, Precision, Recall, ECE, Textähnlichkeit, Anteil nicht ableitbarer Diagnoseinhalte).
- **Konfigurierbare Frontier-LLM-API** (Anthropic, OpenAI, Google, Mistral, On-Premise) – simuliert, aber mit Prompt, Antwort, Token, Latenz und Kosten protokolliert.

## Schnellstart

Voraussetzung: Node.js ≥ 18

```bash
npm install
npm run dev      # Entwicklung: http://localhost:5173
npm run build    # Produktions-Build nach dist/
```

Empfohlener Ablauf in der Anwendung: **1 · Rohdaten generieren → 2 · Training starten → 3 · Inferenz mit neuem Fall**.

## Architektur (Kurzfassung)

| Stufe | Aufgabe | Technik (Simulation / Produktion) |
|---|---|---|
| 1 | Ingestion & Schema-Validierung | JSON-Schema, Data Contract |
| 2 | Bereinigung & Normalisierung | Synonym-Lexikon, Einheiten, Regelparser, LLM-Parser (strukturierter Output) |
| 3 | Feature-Engineering | Zeitreihen → letzter Wert/Trend, Diskretisierung, Missingness |
| 4 | Retrieval ähnlicher Fälle | Jaccard-k-NN / Embeddings + Vektordatenbank |
| 5 | Leitlinien-Regeln | deterministische Bestätigungs-/Ausschlussregeln, Kontextwarnungen |
| 6 | Multi-Label-Klassifikator | Naive Bayes (Sim.) / Gradient Boosting (Prod.) + Kalibrierung |
| 7 | Evidenzfusion & Entscheidung | Schwellen, Widerspruchsauflösung, Sicherheitsstufe |
| 8 | Befundgenerierung | Frontier-LLM mit strukturiertem Input |
| 9 | Verifikation | LLM-as-a-Judge + deterministische Prüfungen |
| 10 | Routing & Human-in-the-Loop | Konfidenz-Routing, Feedback, Monitoring |

Ausführliche Begründung aller Entscheidungen: **`docs/DESIGN.md`** (auch in der App unter „End-to-End-Designdokument“).

## Projektstruktur

```
├─ docs/
│  ├─ DESIGN.md              # End-to-End-Ansatz (deutsch)
│  ├─ PROMPT.md              # Prompt für Frontier-Code-Modell (englisch)
│  └─ GITHUB_ANLEITUNG.md    # GitHub für Einsteiger
├─ src/
│  ├─ data/                  # Laborkatalog, Diagnosekatalog, Terminologie
│  ├─ sim/                   # Generator, Vorverarbeitung, Regeln, Klassifikator, LLM-Simulation, Pipeline, Training, Metriken
│  ├─ components/            # UI-Seiten (deutsch)
│  ├─ store.tsx              # Zustand (Einstellungen, Datensatz, Modell)
│  └─ App.tsx
├─ .github/workflows/deploy.yml   # Build + GitHub Pages
└─ README.md
```

## Metriken (Erklärung)

- **Micro-F1 / Precision / Recall** auf Diagnose-Labels (Multi-Label).
- **ECE** (Expected Calibration Error): Stimmen „80 %“ und tatsächliche Trefferquote überein? Grundlage für „V.a.“ vs. „gesichert“.
- **Textähnlichkeit** (Token-F1 ≈ ROUGE-1) zwischen generiertem und ärztlichem Text.
- **Anteil nicht ableitbarer Diagnoseinhalte**: Diagnoseaussagen der Ärzt:innen, die auf Informationen außerhalb der JSONs beruhen – die strukturelle Obergrenze jedes Modells.

## Grenzen & Ethik

- Alle Patientendaten sind **synthetisch**; Referenzbereiche sind Größenordnungen und laborabhängig.
- **Kein Medizinprodukt**, keine klinische Validierung; ausschließlich Lehr- und Forschungszwecke.
- Die Simulation zeigt bewusst, dass ein Teil der Zielvariable aus den verfügbaren Daten nicht vorhersagbar ist; ein reales System muss diese Lücke durch bessere Inputs (Medikation, Fragestellung, Blutungsscore) schließen – nicht durch größere Modelle.
- Realer Betrieb erfordert DSGVO-konforme Verarbeitung (Pseudonymisierung, EU/On-Prem), MDR-Konformität und EU-AI-Act-Anforderungen (Hochrisiko-System) sowie ärztliche Freigabe jedes Befundes.

## Roadmap für einen realen Einsatz

1. Data Contract erweitern (Medikation, Schwangerschaft, Fragestellung, ISTH-BAT).
2. Label-Extraktion aus 20.000 historischen Texten mit LLM + ärztlichem Goldstandard (κ ≥ 0,8).
3. Gradient-Boosting-Klassifikator + Kalibrierung, zeitlicher Split, Subgruppenanalyse.
4. Echte LLM-Adapter (EU-Hosting/On-Prem), Prompt-Versionierung, Judge-Agent.
5. Schattenbetrieb → Pilot → Rollout mit Monitoring und Feedback-Schleife.

## Referenzen (Auswahl)

- Leistungsverzeichnisse deutscher Gerinnungslabore (z. B. COAGUMED Gerinnungszentrum Berlin; Labor Wisplinghoff) – Parameter, Referenzbereiche.
- ISTH-SSC-Empfehlungen zu Lupusantikoagulans, VWS-Diagnostik, DIC-Score; ISTH-BAT.
- *Medical large language models are easily distracted* (MedDistractQA), arXiv 2504.01201, 2025.
- *CLIN-LLM: A Safety-Constrained Hybrid Framework for Clinical Diagnosis and Treatment Generation*, arXiv 2510.22609, 2025.
- BfArM: ICD-10-GM; Zusatzkennzeichen zur Diagnosesicherheit (G/V/A/Z).
- EU-Verordnung 2017/745 (MDR); EU AI Act (2024/1689).

## Lizenz

MIT – siehe `LICENSE`.
