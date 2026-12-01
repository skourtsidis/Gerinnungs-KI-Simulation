// Simulierter Zugriff auf Frontier-LLM-APIs. In der Produktion würde hier ein echter HTTP-Client
// (OpenAI / Anthropic / Google / Mistral / On-Premise vLLM) mit strukturiertem Output (JSON-Schema),
// Retry/Backoff, Timeout, Audit-Logging und PII-Filter stehen. Hier: deterministische Simulation,
// die Token, Latenz und Kosten realistisch schätzt und den Aufruf vollständig protokolliert.

import type { LLMCall, LLMConfig, Provider } from './types';
import { RNG, hashString } from './rng';

export interface ProviderInfo {
  id: Provider;
  label: string;
  models: string[];
  inputPer1M: number; // USD (Größenordnung, Stand 2025/26 – für die Simulation)
  outputPer1M: number;
  baseLatencyMs: number;
  msPerToken: number;
  dataResidency: string;
  note: string;
}

export const PROVIDERS: ProviderInfo[] = [
  { id: 'anthropic', label: 'Anthropic Claude', models: ['claude-opus-4', 'claude-sonnet-4.5', 'claude-haiku-4.5'], inputPer1M: 3, outputPer1M: 15, baseLatencyMs: 900, msPerToken: 18, dataResidency: 'USA / EU-Region via Bedrock/Vertex', note: 'Starke Instruktionsbefolgung, strukturierte Ausgaben, lange Kontexte.' },
  { id: 'openai', label: 'OpenAI GPT', models: ['gpt-5', 'gpt-4.1', 'o3'], inputPer1M: 2.5, outputPer1M: 10, baseLatencyMs: 800, msPerToken: 15, dataResidency: 'USA / EU Data Residency (Azure OpenAI)', note: 'Breit verfügbar; Azure OpenAI mit EU-Datenverarbeitung.' },
  { id: 'google', label: 'Google Gemini', models: ['gemini-2.5-pro', 'gemini-2.5-flash'], inputPer1M: 1.25, outputPer1M: 10, baseLatencyMs: 700, msPerToken: 12, dataResidency: 'Vertex AI, EU-Regionen wählbar', note: 'Sehr lange Kontexte, günstige Flash-Variante für Vorverarbeitung.' },
  { id: 'mistral', label: 'Mistral AI', models: ['mistral-large-latest', 'mistral-medium'], inputPer1M: 2, outputPer1M: 6, baseLatencyMs: 600, msPerToken: 12, dataResidency: 'EU (Frankreich)', note: 'Europäischer Anbieter – DSGVO-freundlich, On-Prem-Lizenz verfügbar.' },
  { id: 'onprem', label: 'On-Premise (vLLM)', models: ['Llama-3.3-70B-Instruct', 'Qwen2.5-72B-Instruct', 'Mistral-Small-3.1'], inputPer1M: 0.3, outputPer1M: 0.3, baseLatencyMs: 1500, msPerToken: 35, dataResidency: 'Klinik-Rechenzentrum (keine Datenübermittlung)', note: 'Maximale Datenhoheit; geringere Leistung als Frontier-Modelle; Betriebskosten = GPU-Infrastruktur.' },
];

export const DEFAULT_LLM: LLMConfig = { provider: 'anthropic', model: 'claude-sonnet-4.5', temperature: 0.1, maxTokens: 1200, simulateLatency: true };

export function estimateTokens(text: string): number {
  // Deutsch: ca. 3,6 Zeichen/Token
  return Math.max(1, Math.round(text.length / 3.6));
}

export interface CallRequest {
  task: string;
  systemPrompt: string;
  userPrompt: string;
  responder: (rng: RNG) => { text: string; structured?: unknown };
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function callLLM(cfg: LLMConfig, req: CallRequest, speed = 1): Promise<LLMCall> {
  const prov = PROVIDERS.find((p) => p.id === cfg.provider) ?? PROVIDERS[0];
  const rng = new RNG(hashString(req.task + req.userPrompt + cfg.model));
  const { text, structured } = req.responder(rng);
  const promptTokens = estimateTokens(req.systemPrompt + req.userPrompt);
  const completionTokens = Math.min(cfg.maxTokens, estimateTokens(text));
  const latencyMs = Math.round((prov.baseLatencyMs + completionTokens * prov.msPerToken) * rng.range(0.8, 1.3));
  const costUSD = (promptTokens * prov.inputPer1M + completionTokens * prov.outputPer1M) / 1e6;
  if (cfg.simulateLatency && speed > 0) await sleep(Math.min(1500, latencyMs / (8 * speed)));
  return {
    provider: cfg.provider, model: cfg.model, task: req.task,
    promptPreview: `[system]\n${req.systemPrompt}\n\n[user]\n${req.userPrompt}`,
    responsePreview: text, promptTokens, completionTokens, latencyMs, costUSD, structuredOutput: structured,
  };
}

export const SYSTEM_PROMPTS = {
  parser: 'Du bist ein Parser für Labordaten aus einem Gerinnungslabor. Wandle Freitext-Messwerte in ein JSON-Schema {wert: number|null, zensiert: "<"|">"|null, qualitaet: "ok"|"praeanalytik"|"unklar"} um. Erfinde keine Werte. Antworte ausschließlich mit JSON.',
  diagnosis: 'Du bist ein hämostaseologischer Facharzt-Assistent. Du erhältst strukturierte Kandidatendiagnosen mit kalibrierten Wahrscheinlichkeiten, regelbasierten Bestätigungen und ähnlichen Vorfällen. Formuliere einen deutschen Befundtext in ärztlicher Fachsprache. Verwende die Diagnosesicherheits-Terminologie (gesichert / a.e. / V.a. / DD / kein Anhalt für) strikt gemäß der übergebenen Konfidenzstufe. Nenne NUR Laborwerte, die im Input enthalten sind. Erfinde keine Diagnosen, die nicht als Kandidat übergeben wurden. Markiere Einschränkungen (fehlende Medikation, Akute-Phase).',
  critic: 'Du bist ein unabhängiger Prüf-Agent (LLM-as-a-Judge). Prüfe den Befundentwurf gegen die strukturierten Eingabedaten: (1) Jeder genannte Laborwert muss im Input existieren (Halluzinationsprüfung). (2) Die Sicherheitsformulierung muss der Konfidenzstufe entsprechen. (3) Widersprüche zwischen Diagnosen erkennen. (4) Fehlende Kontextwarnungen ergänzen. Antworte als JSON {bestanden: boolean, befunde: string[], korrekturen: string[]}.',
  errorAnalysis: 'Du bist ein ML-Engineering-Agent. Analysiere die Fehlermatrix eines Multi-Label-Klassifikators (Precision/Recall pro Diagnose) und schlage angepasste Entscheidungsschwellen sowie zusätzliche Regeln vor. Begründe jeden Vorschlag klinisch und statistisch.',
  promptOptimizer: 'Du bist ein Prompt-Optimierungs-Agent. Vergleiche generierte Befundtexte mit ärztlichen Referenztexten und schlage Änderungen an Satzbausteinen/Struktur vor, die die Übereinstimmung erhöhen, ohne klinische Korrektheit zu gefährden.',
};
