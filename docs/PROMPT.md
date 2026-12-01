# Prompt for a Frontier Code Model

> Copy everything below the line into a frontier coding model (e.g. Claude, GPT, Gemini). It specifies the complete simulation program, its German UI, the simulated frontier-LLM access, the training loop, the inference pipeline and the repository deliverables (README, GitHub instructions).

---

You are a senior AI/ML engineer and full-stack developer with deep knowledge of clinical haemostasis (Gerinnung/Hämostaseologie), clinical NLP in German, MLOps and medical-software safety. Build a **complete, runnable, self-contained simulation program** that demonstrates an end-to-end AI pipeline for **automated generation of coagulation diagnoses** from two JSON inputs (Anamnese-JSON, Labordaten-JSON). The program must be publishable on GitHub as-is.

## 1. Context and goal

In a haemostasis department, lab values and patient information are first turned into a preliminary diagnosis by clerical staff, then reviewed and amended by a physician. The system to be simulated **supports** this process by proposing diagnoses. It must never replace the physician: every output is a *draft* that is routed to human review.

Real data are **not available**. The program therefore has to:
1. **Generate synthetic (fictional) patient cases** exactly in the input format described below, including realistic data-quality problems;
2. **Train itself** on those cases – with a real, inspectable learning component (not a fake progress bar) – and use **simulated calls to a configurable frontier LLM API** at clearly defined pipeline stages and in the training loop (error-analysis agent, prompt-optimisation agent);
3. After training, **accept an unknown case** (new JSONs, editable by the user), run it through every pipeline stage visibly, and output a **German free-text diagnosis in medical German** with explicit diagnostic-certainty wording, limitations and recommendations;
4. Provide a **German-language UI** that shows and explains every step in detail (what happens, why, intermediate results, every LLM call with prompt/response/tokens/latency/cost);
5. Ship with a `README.md` (German, with an English abstract) and a step-by-step **GitHub upload guide for a beginner**.

**Languages:** UI, physician reference diagnoses, internal intermediate language, prompts to the LLM and final texts are **German with correct German medical terminology**. Code identifiers and comments may be English or German; documentation files in German (README) plus this English prompt.

## 2. Input data format (must be reproduced exactly)

**Anamnese-JSON**
```json
{ "fall_id": "F-000123", "patient_id": "P-00045", "alter": 54, "geschlecht": "w",
  "gewicht_kg": 72.5, "bekannte_gerinnungsstoerung": false }
```
Dirty-data variants to simulate: `gewicht_kg` as string ("72 kg") or null; `bekannte_gerinnungsstoerung` as "ja"/"nein"/null.

**Labordaten-JSON**
```json
{ "fall_id": "F-000123", "laborwerte": [
  { "laborwertname": "Aktivierte partielle Thromboplastinzeit", "messwert": 48.2, "einheit": "s",
    "messdatum": "2023-05-12", "abnormal_flag": true, "datentyp": "numerisch" },
  { "laborwertname": "Faktor VIII", "messwert": "<1", "einheit": "%",
    "messdatum": "2023-05-12", "abnormal_flag": null, "datentyp": "freitext" } ] }
```
Requirements: ~110 different coagulation parameters exist (catalogue below); the number measured varies per patient (typically 4–25); **multiple measurements per parameter with different dates**; `messwert` mostly numeric but sometimes free text (`"48,2"` German decimal comma, `"<1"`, `">200"`, `"nicht bestimmbar"`, `"hämolytisch"`, `"Probe geronnen"`, `"s. Kommentar"`, value with unit inside the string); **name variants/synonyms** as in real LIS exports (e.g. "PTT", "aPTT", "Partielle Thromboplastinzeit"); **unit variants** requiring conversion (Fibrinogen g/l vs mg/dl, platelets G/l vs /µl, D-dimer mg/l FEU vs ng/ml FEU); occasionally missing `abnormal_flag` (null). Several cases may belong to the same `patient_id` (~15–20 %).

**Target variable**: one or more diagnoses as German free text written by a physician, containing certainty markers (gesichert, a.e., V.a., DD, kein Anhalt für, Z.n.), severity, supporting lab values, sometimes ICD-10-GM codes, differential diagnoses and recommendations. Historic dataset size to emulate: ~20,000 cases (the simulation may scale down to 1,000–5,000 for speed but must state this).

## 3. Lab-parameter catalogue (use exact German names)

Implement a catalogue with id, exact German name, abbreviation, unit, adult reference range, category, kind (numeric/categorical) and a clinical note. Include at least these ~110 parameters:

*Globaltests:* Thromboplastinzeit nach Quick (Quick-Wert) %, International Normalized Ratio (INR), Aktivierte partielle Thromboplastinzeit (aPTT) s, Thrombinzeit (TZ) s, Reptilasezeit (Batroxobinzeit) s, Fibrinogen nach Clauss g/l, Fibrinogen (abgeleitet), Fibrinogen-Antigen, Blutungszeit in vivo (Ivy), PFA-200 Verschlusszeit Kollagen/Epinephrin, PFA-200 Kollagen/ADP, PFA-200 P2Y, Aktivierte Gerinnungszeit (ACT), Ecarin-Gerinnungszeit (ECT), Plasmatauschversuch/aPTT-Mischtest (Rosner-Index).
*Gerinnungsfaktoren:* Faktor II (Prothrombin), Faktor V (Proakzelerin), Faktor VII (Prokonvertin), Faktor VIII-Aktivität koagulometrisch (FVIII:C), Faktor VIII chromogen, Faktor IX (Christmas-Faktor), Faktor X (Stuart-Prower), Faktor XI, Faktor XII (Hageman), Faktor XIII-Aktivität, Faktor XIII-Antigen, Präkallikrein (Fletcher), Hochmolekulares Kininogen (Fitzgerald).
*Hemmkörper:* Faktor VIII-Hemmkörper (Bethesda, Nijmegen-Modifikation) BE/ml, Faktor IX-Hemmkörper, Faktor V-Hemmkörper, Faktor XIII-Hemmkörper.
*Von-Willebrand-Diagnostik:* VWF:Ag, VWF:RCo, VWF:GPIbM (Aktivität), VWF:CB, VWF:FVIIIB, VWF-Propeptid, Quotient VWF:RCo/VWF:Ag, RIPA niedrig dosiert, VWF-Multimeranalyse (categorical).
*Thrombophilie/Inhibitoren:* Antithrombin-Aktivität, Antithrombin-Antigen, Protein C chromogen, Protein C koagulometrisch, Protein C-Antigen, Protein S-Aktivität, freies Protein S-Antigen, Gesamt-Protein S-Antigen, APC-Resistenz (Ratio), Heparin-Cofaktor II, Homocystein, Lipoprotein(a), persistierend erhöhter Faktor VIII.
*Antiphospholipid:* dRVVT Screen, dRVVT Ratio, Lupus-sensitive aPTT (SCT), LA-aPTT Ratio, Lupusantikoagulans Gesamtbeurteilung (categorical), Anti-Cardiolipin IgG/IgM, Anti-β2-Glykoprotein-I IgG/IgM.
*Fibrinolyse:* Plasminogen, α2-Antiplasmin, PAI-1 Aktivität, PAI-1 Antigen, t-PA-Antigen, TAFI, Euglobulin-Lysezeit.
*Aktivierungsmarker:* D-Dimere, Fibrinmonomere, Fibrin(ogen)-Spaltprodukte, Thrombin-Antithrombin-Komplex, Prothrombinfragment F1+2, Plasmin-α2-Antiplasmin-Komplex, β-Thromboglobulin, Plättchenfaktor 4.
*Thrombozyten:* Thrombozytenzahl (EDTA), Thrombozytenzahl im Citratblut, MPV, Immature Platelet Fraction, Thrombozytenaggregation nach Born mit ADP / Kollagen / Arachidonsäure / Epinephrin / Ristocetin hoch dosiert / TRAP-6, Multiplate ASPItest / ADPtest / TRAPtest, Glykoprotein-Durchflusszytometrie (categorical), ATP-Sekretion (Lumiaggregometrie), HIT-Antikörper PF4/Heparin-ELISA (OD), HIPA-Test (categorical).
*Antikoagulanzien-Monitoring:* Anti-Xa UFH, Anti-Xa NMH, Anti-Xa Fondaparinux, Rivaroxaban-, Apixaban-, Edoxaban-Spiegel, Dabigatran-Spiegel (dTT/Hemoclot), Argatroban-Spiegel, aPTT-Ratio unter Heparin.
*Viskoelastische Verfahren:* ROTEM EXTEM CT/CFT/MCF/ML, INTEM CT, FIBTEM MCF, HEPTEM CT, APTEM ML, TEG R, TEG MA, TEG LY30.
*Molekulargenetik (categorical: Wildtyp/heterozygot/homozygot etc.):* Faktor-V-Leiden (F5 c.1601G>A), Prothrombin-Mutation G20210A, MTHFR C677T (note: no longer recommended), PAI-1 4G/5G, F8-Genanalyse, VWF-Genanalyse.
*Sonstige:* ADAMTS13-Aktivität, ADAMTS13-Inhibitor, Thrombingenerierung ETP, Peak-Thrombin, Hämoglobin, Hämatokrit, CRP, AB0-Blutgruppe, PIVKA-II.

## 4. Diagnosis catalogue (controlled vocabulary, German, with ICD-10-GM)

At least 30 diagnoses, each with a lab "signature" used by the generator, differential diagnoses, a recommendation sentence and a **hidden-information dependency** (probability that the physician used information absent from the JSONs). Include: Kein Anhalt für Gerinnungsstörung (Z01.7); Hämophilie A (D66, male, severity by FVIII <1/1–5/5–40 %); Hämophilie B (D67); Von-Willebrand-Syndrom Typ 1 (D68.0, VWF:Ag <30 %, "Low VWF" 30–50 %); VWS Typ 2 (ratio <0.7, multimers); Faktor-VII-Mangel; Faktor-XIII-Mangel (normal global tests!); Erworbene Hämophilie A (D68.31, inhibitor); Thrombozytopathie (D69.1); ASS-Effekt (arachidonic-acid aggregation abolished); Thrombozytopenie (D69.6, severity by count); EDTA-Pseudothrombozytopenie (artefact, citrate count normal); HIT Typ II (D75.82); DIC (D65, simplified ISTH score); Koagulopathie bei Lebersynthesestörung (FV low); Vitamin-K-Mangel (FV normal); VKA-Therapie (identical lab pattern to vitamin-K deficiency → only medication distinguishes!); DOAK-Effekt (FXa-Inhibitor); Dabigatran-Effekt (TZ very high, reptilase normal); Heparineffekt; FV-Leiden heterozygot (D68.51) / homozygot; Prothrombin-Mutation (D68.52); Antithrombin-Mangel; Protein-C-Mangel; Protein-S-Mangel (frequent false positives in pregnancy/oestrogen); Antiphospholipid-Syndrom (D68.61, LA positive); persistierend erhöhter FVIII; Hyperhomocysteinämie (E72.1); Lipoprotein(a)-Erhöhung (E78.4); Faktor-XII-Mangel (no bleeding tendency); Dysfibrinogenämie; Hyperfibrinolyse; TTP (M31.1, ADAMTS13 <10 %).

## 5. Diagnostic-certainty terminology (must be implemented as a table and used consistently)

| Code | Label | Abbreviations / phrases | Model probability band |
|---|---|---|---|
| G | gesichert | gesichert, laborchemisch gesichert, nachgewiesen, ICD-Zusatz "G" | p ≥ 0.85 **and** rule-based confirmation test positive |
| AE | am ehesten | a.e., hochgradig wahrscheinlich, gut vereinbar mit | 0.65–0.85 (or ≥0.85 without confirmation) |
| V | Verdacht auf | V.a., hinweisend auf, möglich, nicht auszuschließen | 0.40–0.65 |
| DD | Differenzialdiagnose | DD, differenzialdiagnostisch zu erwägen | 0.20–0.40 |
| A | Ausschluss | kein Anhalt für, ausgeschlossen, o.B., unauffällig | < 0.10 |
| Z | Zustand nach | Z.n., St.n., anamnestisch bekannt | context |
| K | Einschränkung | eingeschränkt beurteilbar, unter Antikoagulation nicht verwertbar, Kontrolle empfohlen | context |

Also implement a verbal-probability scale (≥95 % praktisch sicher; 85–95 % sehr wahrscheinlich; 65–85 % wahrscheinlich/a.e.; 40–65 % möglich/V.a.; 20–40 % nicht auszuschließen; 5–20 % unwahrscheinlich; <5 % kein Anhalt), severity scales (haemophilia, VWS types, thrombocytopenia grades, Bethesda low/high responder, FV-Leiden risk multipliers, APS titres/triple positivity, INR bands, ISTH-DIC score), a glossary of abbreviations (V.a., Z.n., DD, a.e., o.B., ED, VWS, LA, APS, HIT, DIC, TTP, VKA, DOAK, NMH/UFH, BE, ISTH-BAT, 4T-Score, ICD-10-GM, GenDG, MDR) and standard German sentence building blocks for findings, limitations and recommendations.

## 6. Synthetic data generator (must be deterministic with a seed)

- Draw 1–3 diagnoses per case (weighted, sex constraints, incompatible combinations excluded); generate lab values from the signatures relative to reference ranges (verylow/low/normal/high/veryhigh), add random extra normal parameters, borderline cases (~12 %), random outliers (~4 %), blood group 0 lowering VWF, multiple measurements over time, dirty-data injection controlled by a `dirtiness` parameter.
- **Hidden information**: with probability = diagnosis.hiddenInfoDependency × `hiddenInfoRate`, add physician-only statements to the reference text (e.g. "unter ASS 100 mg", "Z.n. tiefer Beinvenenthrombose", "bestehende Schwangerschaft", "positive Familienanamnese", "Hypermenorrhoe", "unter Apixaban", "bei bekanntem Malignom", "präoperative Abklärung", "unter hormoneller Kontrazeption") and perform **label swaps** for pairs that are indistinguishable from labs alone (Vitamin-K-Mangel ↔ VKA-Therapie; Thrombozytopathie ↔ ASS-Effekt). Store these as ground truth so the UI can show which parts are not derivable from the inputs.
- Physician reference text in German, varied style, with certainty prefixes, severities, evidence values, optional ICD codes, DD and recommendation.
- **Patient-based split** 70/15/15 (train/val/test) so cases of the same patient never cross splits.

## 7. Pipeline (10 stages; each stage logs title, German explanation, status, duration, warnings, intermediate output, optional LLM call)

1. **Ingestion & Schema-Validierung** – JSON schema, join on `fall_id`, errors vs warnings (data contract).
2. **Bereinigung & Normalisierung** – synonym lexicon → catalogue id; unit conversion; parse decimal comma, censoring ("<", ">"), unit-in-value; pre-analytic phrases → missing; reconstruct missing abnormal flags; uninterpretable free text → **LLM parser call** (JSON-schema output, no invented values).
3. **Feature-Engineering** – last value, min/max, count, trend, discretised bins relative to reference ranges, clinical ratios (VWF activity/antigen, fibrinogen functional/antigen, simplified ISTH-DIC score), categorical genotypes, anamnesis bins, explicit missing indicators.
4. **Retrieval ähnlicher Fälle (RAG)** – k-NN over feature bins (Jaccard) or embeddings; returns diagnosis support and 1–2 physician formulation examples; warn that poor retrieval can distract.
5. **Leitlinien-Regeln (Guardrails)** – deterministic confirmation/exclusion rules per diagnosis (e.g. FVIII <40 % with normal VWF and male → Hämophilie A; VWF:Ag <30 % → VWS 1; activity/antigen <0.7 → VWS 2; genotype heterozygot → FV-Leiden; dRVVT ratio >1.2 → LA; ADAMTS13 <10 % → TTP; ISTH-DIC ≥5; HIPA positive → HIT) plus context warnings (anticoagulant effect, acute phase, woman of child-bearing age, paediatric reference ranges, haematocrit >55 %, blood group 0).
6. **Multi-Label-Klassifikator** – a real learner (binary-relevance Naive Bayes or logistic regression implemented from scratch, or scikit-learn if Python) with incremental training, **temperature calibration** on the validation split and per-prediction feature contributions for explainability.
7. **Evidenzfusion & Entscheidung** – fuse calibrated probability, retrieval support and rules (confirmation → ≥0.9, exclusion → ≤0.05), per-diagnosis thresholds, contradiction resolution, assign certainty code.
8. **Befundgenerierung (Frontier-LLM-Agent)** – LLM receives only structured validated candidates + pathological values + context warnings + retrieval examples; system prompt forbids new diagnoses/values and enforces certainty wording; produces the German report (sections: Patientenkontext, pathologische Befunde, Diagnosen with ICD-10-GM, kein Anhalt für, DD, Einschränkungen der Beurteilbarkeit, Empfehlung).
9. **Verifikations-Agent (LLM-as-a-Judge)** – independent call: hallucination check (every lab value/ICD code must exist in input), certainty-wording consistency, contradictions, completeness of limitations; plus deterministic regex checks.
10. **Routing & Human-in-the-Loop** – draft status; priority routing for grey-zone confidence (0.40–0.75), contradictions, high-risk diagnoses (TTP, erworbene Hämophilie, HIT, DIC, Hyperfibrinolyse), unknown lab names; buttons "ärztlich freigeben / korrigieren / verwerfen" that record feedback (active learning); show cost and latency.

## 8. Simulated frontier-LLM API (configurable in settings)

- Providers: Anthropic Claude (claude-opus-4, claude-sonnet-4.5, claude-haiku-4.5), OpenAI (gpt-5, gpt-4.1, o3), Google (gemini-2.5-pro/flash), Mistral (mistral-large), On-Premise vLLM (Llama-3.3-70B, Qwen2.5-72B). Settings: provider, model, temperature, max tokens, simulated latency on/off, masked API key field (never used), data-residency note, price per 1M tokens.
- `callLLM(config, {task, systemPrompt, userPrompt, responder})` returns a log record with provider, model, task, full prompt preview, response preview, prompt/completion tokens (≈ chars/3.6 for German), latency, cost in USD, optional structured output. Responses are produced deterministically by task-specific responders (templates) – clearly labelled as simulated. Architecture must allow swapping in a real HTTP client later (interface + one adapter per provider, retries, timeouts, fallback to template text).
- System prompts (German) for: Freitext-Parser, Befundgenerierung, Kritiker, Fehleranalyse-Agent, Prompt-Optimierungs-Agent.

## 9. Training loop (visible, with learning curves)

Phases: (A) incremental classifier training in N rounds with validation metrics after each round; (B) temperature calibration (report T and log-loss before/after) and retrieval-index build; (C) **Fehleranalyse-Agent** – LLM call receives per-diagnosis precision/recall and proposes thresholds; actual thresholds are optimised on validation F1 (honest implementation) and the agent's clinical commentary explains structural limits (medication-dependent pairs); (D) **Prompt-Optimierungs-Agent** – two rounds that upgrade the report template (v1 → v2 adds patient context, evidence values, DD, recommendation; v3 adds limitations section, verbal probability, control recommendation) and measure text similarity (token-F1 ≈ ROUGE-1) against physician texts; (E) one final evaluation on the untouched test split.

Metrics: micro-/macro-F1, precision, recall, Hamming loss, exact match, text similarity, ECE (expected calibration error), per-diagnosis table, and **share of physician diagnosis content not derivable from the inputs** (hidden-information miss rate). Show a line chart of the learning curve and a full training log table plus every agent call (prompt/response/tokens/cost).

## 10. UI (German) – pages

1. **Übersicht & Architektur** – 10-stage diagram, key architecture decisions, what the simulation deliberately shows (input insufficiency).
2. **Einstellungen (LLM-API)** – provider/model/temperature/tokens/latency, simulation parameters (dataset size, seed, dirtiness, hidden-info rate, k, rounds, speed), privacy/regulatory note (DSGVO, MDR, EU AI Act).
3. **1 · Rohdaten & Generierung** – generate dataset, statistics (cases/patients, split, average labs, free-text share, missing flags, hidden-info counts, label swaps), diagnosis-distribution chart, case browser with both JSONs, physician text and simulation ground truth.
4. **2 · Training & Evaluation** – start training, live status, learning curve, training log, agent call log, test metrics, per-diagnosis performance.
5. **3 · Inferenz** – create new unknown case (editable JSON textareas), run pipeline with live step cards (explanation, warnings, LLM call, intermediate output), final German report, candidate list with probability bars/badges (certainty, rule-confirmed, retrieval support, severity), review buttons, comparison with simulated physician reference including hidden-information notice.
6. **Laborparameter-Katalog** – searchable/filterable table of all parameters.
7. **Diagnose-Terminologie** – certainty levels ↔ probability bands, verbal probability scale, severity scales, abbreviations, diagnosis catalogue with signatures/DD/hidden-info hints/recommendations, sentence building blocks.
8. **End-to-End-Designdokument** – render `docs/DESIGN.md` (German) describing the full approach, open questions, input sufficiency analysis, architecture decisions, evaluation, MLOps, regulation, risks.
9. **Prompt (EN)** – render this prompt with a copy button.
10. **GitHub & README** – render `docs/GITHUB_ANLEITUNG.md` and `README.md` with copy buttons.

Design: clean clinical look (white cards, slate text, teal accents), responsive, sidebar navigation with dataset/model status, monospace JSON viewers, collapsible step cards, badges for status.

## 11. Technical requirements

- Preferred stack: **React + TypeScript + Vite + Tailwind CSS** (single-page app, runs entirely in the browser, deployable on GitHub Pages) with `recharts` for charts and `react-markdown` for documents. (Alternative acceptable: Python/Streamlit with the same features.)
- Deterministic seeded RNG; no network access required; all simulated LLM calls clearly labelled.
- Clear module structure: `src/data` (catalogues, terminology), `src/sim` (rng, types, generator, preprocess, rules, classifier, llm, pipeline, trainer, metrics), `src/components` (pages), `docs/` (DESIGN.md, PROMPT.md, GITHUB_ANLEITUNG.md), `README.md`, `.gitignore`, MIT licence.
- `npm install && npm run dev` must work; `npm run build` must pass with zero TypeScript errors.
- Add a GitHub Actions workflow that builds and deploys to GitHub Pages (`vite.config` `base` configurable via env).
- Medical disclaimer in README and UI footer: research/teaching simulation, synthetic data, not a medical device.

## 12. README.md (German) must contain

Project title and English abstract; purpose and university context; screenshots placeholders; features; architecture overview (10 stages); how the simulation works (generator, learner, simulated LLM); quick start (Node ≥ 18, `npm install`, `npm run dev`, `npm run build`); configuration; project structure; evaluation metrics explanation; limitations and ethics (synthetic data, no medical device, hidden information); roadmap for a real deployment; licence; references (ISTH guidance, MedDistractQA 2025, CLIN-LLM 2025, ICD-10-GM, MDR/AI Act).

## 13. GitHub guide for a beginner (German, `docs/GITHUB_ANLEITUNG.md`)

Step-by-step: create GitHub account; install Git; configure name/email; create repository on github.com (public, no README since one exists); in the project folder: `git init`, `.gitignore` (node_modules, dist), `git add .`, `git commit -m "Initial commit"`, `git branch -M main`, `git remote add origin https://github.com/<user>/<repo>.git`, `git push -u origin main`; personal access token instead of password; enabling GitHub Pages via Actions; how to update later (`git add . && git commit -m "..." && git push`); common errors and fixes; alternative with GitHub Desktop.

Deliver the complete code of all files, then run the build and fix any errors. Explain briefly (in German) how each pipeline stage maps to the design document.
