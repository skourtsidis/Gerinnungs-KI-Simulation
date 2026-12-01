import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import type { SimCase, LLMConfig } from './sim/types';
import { DEFAULT_LLM } from './sim/llm';
import type { TrainingState } from './sim/trainer';

export interface Settings {
  llm: LLMConfig;
  datasetSize: number;
  seed: number;
  dirtiness: number;
  hiddenInfoRate: number;
  k: number;
  roundsClassifier: number;
  speed: number;
}

interface Store {
  settings: Settings;
  setSettings: (s: Partial<Settings>) => void;
  dataset: SimCase[];
  setDataset: (d: SimCase[]) => void;
  training: TrainingState | null;
  setTraining: (t: TrainingState | null) => void;
  page: string;
  setPage: (p: string) => void;
}

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [settings, setS] = useState<Settings>({ llm: DEFAULT_LLM, datasetSize: 1500, seed: 42, dirtiness: 0.5, hiddenInfoRate: 1, k: 7, roundsClassifier: 6, speed: 1 });
  const [dataset, setDataset] = useState<SimCase[]>([]);
  const [training, setTraining] = useState<TrainingState | null>(null);
  const [page, setPage] = useState('uebersicht');
  const value = useMemo<Store>(() => ({ settings, setSettings: (p) => setS((s) => ({ ...s, ...p, llm: { ...s.llm, ...(p.llm ?? {}) } })), dataset, setDataset, training, setTraining, page, setPage }), [settings, dataset, training, page]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('StoreProvider fehlt');
  return s;
}
