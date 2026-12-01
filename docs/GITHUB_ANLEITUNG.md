# GitHub-Anleitung für Einsteiger (Schritt für Schritt)

Diese Anleitung bringt das Projekt in ein öffentliches GitHub-Repository und optional als Live-Demo auf GitHub Pages – ohne Vorkenntnisse.

## 1. Voraussetzungen (einmalig)

1. **GitHub-Konto** anlegen: <https://github.com/signup>
2. **Git installieren**
   - Windows: <https://git-scm.com/download/win> (Standardeinstellungen übernehmen; „Git Bash“ wird mitinstalliert)
   - macOS: Terminal öffnen, `git --version` eingeben – bei Bedarf wird die Installation angeboten (oder `brew install git`)
   - Linux (Debian/Ubuntu): `sudo apt install git`
3. **Node.js ≥ 18** installieren: <https://nodejs.org> (LTS-Version)
4. Git einmalig konfigurieren (Terminal / Git Bash):
   ```bash
   git config --global user.name "Vorname Nachname"
   git config --global user.email "ihre-email@beispiel.de"
   ```

## 2. Projekt lokal testen

```bash
cd pfad/zum/projektordner
npm install
npm run dev      # öffnet http://localhost:5173
npm run build    # muss ohne Fehler durchlaufen
```

## 3. Repository auf GitHub anlegen

1. Auf <https://github.com/new> gehen.
2. **Repository name:** z. B. `gerinnungs-ki-simulation`
3. **Public** auswählen (für GitHub Pages kostenlos nötig).
4. **Keine** Häkchen bei „Add a README“, „.gitignore“ oder „license“ setzen – diese Dateien existieren bereits im Projekt.
5. „Create repository“ klicken. GitHub zeigt nun eine Adresse wie `https://github.com/IHR-NAME/gerinnungs-ki-simulation.git` – diese wird gleich gebraucht.

## 4. Projekt hochladen (erstes Mal)

Im Projektordner (Terminal / Git Bash):

```bash
git init
git add .
git commit -m "Initial commit: Gerinnungsdiagnose-KI Simulation"
git branch -M main
git remote add origin https://github.com/IHR-NAME/gerinnungs-ki-simulation.git
git push -u origin main
```

**Anmeldung beim Push:** GitHub akzeptiert kein Konto-Passwort mehr. Beim ersten `git push` erscheint entweder ein Browser-Login (Git Credential Manager, Windows/macOS) oder die Aufforderung nach Benutzername + Passwort. Als „Passwort“ einen **Personal Access Token** verwenden:
GitHub → Profilbild → *Settings* → *Developer settings* → *Personal access tokens* → *Tokens (classic)* → *Generate new token* → Haken bei `repo` → Token kopieren und als Passwort einfügen.

Die Datei `.gitignore` sorgt dafür, dass `node_modules/` und `dist/` **nicht** hochgeladen werden (das ist korrekt so).

## 5. Live-Demo mit GitHub Pages (optional, empfohlen)

Das Projekt enthält bereits den Workflow `.github/workflows/deploy.yml`.

1. Im Repository auf GitHub: *Settings* → *Pages* → unter **Build and deployment** bei *Source* **„GitHub Actions“** wählen.
2. Beim nächsten `git push` baut GitHub die Anwendung automatisch. Unter *Actions* kann man zusehen.
3. Nach 1–2 Minuten ist die Demo erreichbar unter
   `https://IHR-NAME.github.io/gerinnungs-ki-simulation/`
4. Wichtig: Der Repository-Name muss zum `base`-Pfad passen. Der Workflow setzt dafür automatisch die Umgebungsvariable `VITE_BASE=/<repository-name>/`. Falls der Name später geändert wird, einfach erneut pushen.

## 6. Spätere Änderungen hochladen

```bash
git add .
git commit -m "Kurze Beschreibung der Änderung"
git push
```

## 7. Häufige Probleme

| Problem | Lösung |
|---|---|
| `fatal: not a git repository` | Sie sind nicht im Projektordner – `cd` in den richtigen Ordner. |
| `remote origin already exists` | `git remote set-url origin https://github.com/IHR-NAME/REPO.git` |
| `Authentication failed` | Personal Access Token statt Passwort verwenden (siehe Abschnitt 4). |
| `Updates were rejected because the remote contains work` | Beim Anlegen wurde doch eine README erzeugt: `git pull origin main --allow-unrelated-histories`, Konflikte lösen, erneut pushen. |
| Seite auf GitHub Pages ist weiß | Unter *Settings → Pages* muss „GitHub Actions“ gewählt sein; in *Actions* prüfen, ob der Build grün ist. |
| `npm run build` meldet TypeScript-Fehler | Fehlermeldung lesen, betroffene Datei korrigieren, erneut bauen. |

## 8. Alternative ohne Kommandozeile: GitHub Desktop

1. <https://desktop.github.com> installieren und mit dem GitHub-Konto anmelden.
2. *File → Add local repository* → Projektordner wählen (falls kein Git-Repo: „create a repository“ bestätigen).
3. Unten links Commit-Nachricht eingeben → *Commit to main*.
4. Oben *Publish repository* → Haken „Keep this code private“ **entfernen** → *Publish*.
5. Später: Änderungen committen → *Push origin*.

## 9. Empfohlene Repository-Beschreibung

> Simulation eines End-to-End-KI-Systems zur automatisierten Erstellung von Gerinnungsdiagnosen (Anamnese-/Labordaten-JSON → deutscher Befundtext) mit Regeln, kalibriertem Multi-Label-Klassifikator und simulierten Frontier-LLM-Agenten. Universitätsprojekt, synthetische Daten, kein Medizinprodukt.

Themen (Topics): `machine-learning`, `clinical-nlp`, `haemostasis`, `llm-agents`, `mlops`, `react`, `typescript`, `simulation`
