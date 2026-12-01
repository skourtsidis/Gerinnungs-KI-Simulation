import { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import designMd from '../../docs/DESIGN.md?raw';
import promptMd from '../../docs/PROMPT.md?raw';
import githubMd from '../../docs/GITHUB_ANLEITUNG.md?raw';
import readmeMd from '../../README.md?raw';
import { PageHeader } from './Layout';
import { Button, Card } from './ui';

function Markdown({ text }: { text: string }) {
  return (
    <div className="prose-doc">
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{text}</ReactMarkdown>
    </div>
  );
}

function CopyButton({ text, label = 'In Zwischenablage kopieren' }: { text: string; label?: string }) {
  const [ok, setOk] = useState(false);
  return <Button variant="secondary" onClick={async () => { await navigator.clipboard.writeText(text); setOk(true); setTimeout(() => setOk(false), 1500); }}>{ok ? '✓ Kopiert' : label}</Button>;
}

function download(name: string, text: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/markdown' }));
  a.download = name; a.click();
}

export function Design() {
  return (
    <div className="space-y-4">
      <PageHeader title="End-to-End-Designdokument" lead="Die Antwort auf die Einstiegsfrage der Aufgabe: von der Problemdefinition über Datenaufbereitung, Label-Extraktion, Modellierung, Textgenerierung, Evaluation bis zum produktiven Betrieb – mit Begründung der Architekturentscheidungen. Quelle: docs/DESIGN.md im Repository." />
      <div className="flex gap-2"><CopyButton text={designMd} /><Button variant="secondary" onClick={() => download('DESIGN.md', designMd)}>Als Markdown herunterladen</Button></div>
      <Card><Markdown text={designMd} /></Card>
    </div>
  );
}

export function Prompt() {
  return (
    <div className="space-y-4">
      <PageHeader title="Prompt (Englisch) für ein Frontier-Code-Modell" lead="Dieser Prompt beschreibt das Simulationsprogramm vollständig und detailliert, sodass ein Frontier-Code-Modell es (neu) erzeugen kann: Datenformat, Laborkatalog, Diagnosekatalog, Terminologie, Generator, 10-stufige Pipeline, simulierte LLM-API, Trainingsschleife, deutsche UI, README und GitHub-Anleitung. Quelle: docs/PROMPT.md." />
      <div className="flex gap-2"><CopyButton text={promptMd} label="Prompt kopieren" /><Button variant="secondary" onClick={() => download('PROMPT.md', promptMd)}>Als Markdown herunterladen</Button></div>
      <Card><Markdown text={promptMd} /></Card>
    </div>
  );
}

export function Github() {
  const [tab, setTab] = useState<'anleitung' | 'readme'>('anleitung');
  return (
    <div className="space-y-4">
      <PageHeader title="GitHub-Anleitung & README" lead="Schritt-für-Schritt-Anleitung zum Hochladen des Projekts auf GitHub (inkl. Live-Demo über GitHub Pages) sowie die README.md des Repositories." />
      <div className="flex flex-wrap gap-2">
        <Button variant={tab === 'anleitung' ? 'primary' : 'secondary'} onClick={() => setTab('anleitung')}>GitHub-Anleitung</Button>
        <Button variant={tab === 'readme' ? 'primary' : 'secondary'} onClick={() => setTab('readme')}>README.md</Button>
        <CopyButton text={tab === 'anleitung' ? githubMd : readmeMd} />
        <Button variant="secondary" onClick={() => download(tab === 'anleitung' ? 'GITHUB_ANLEITUNG.md' : 'README.md', tab === 'anleitung' ? githubMd : readmeMd)}>Herunterladen</Button>
      </div>
      <Card><Markdown text={tab === 'anleitung' ? githubMd : readmeMd} /></Card>
    </div>
  );
}
