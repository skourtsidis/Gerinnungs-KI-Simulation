import { StoreProvider, useStore } from './store';
import { Layout } from './components/Layout';
import { Uebersicht } from './components/Uebersicht';
import { Einstellungen } from './components/Einstellungen';
import { Daten } from './components/Daten';
import { Training } from './components/Training';
import { Inferenz } from './components/Inferenz';
import { Laborkatalog, Terminologie } from './components/Wissensbasis';
import { Design, Github, Prompt } from './components/Dokumente';

function Router() {
  const { page } = useStore();
  switch (page) {
    case 'einstellungen': return <Einstellungen />;
    case 'daten': return <Daten />;
    case 'training': return <Training />;
    case 'inferenz': return <Inferenz />;
    case 'labor': return <Laborkatalog />;
    case 'terminologie': return <Terminologie />;
    case 'design': return <Design />;
    case 'prompt': return <Prompt />;
    case 'github': return <Github />;
    default: return <Uebersicht />;
  }
}

export default function App() {
  return (
    <StoreProvider>
      <Layout>
        <Router />
        <footer className="mt-10 border-t border-slate-200 pt-4 text-[11px] leading-relaxed text-slate-400">
          Lehr- und Forschungssimulation mit ausschließlich synthetischen Daten. Kein Medizinprodukt, keine klinische Validierung, keine Diagnose- oder Therapieempfehlung. Alle LLM-Aufrufe sind simuliert. Referenzbereiche sind Größenordnungen und laborabhängig.
        </footer>
      </Layout>
    </StoreProvider>
  );
}
