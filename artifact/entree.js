// Point d'entrée de la version « page unique » (publiée sur claude.ai) : accueil + rubriques dans une seule page.
// Navigation par ancre : aucune ancre (ou #accueil) → accueil ; #poutre, #ba-dalle, #bois-poutre… → rubrique qui contient le module.
// Les composants sont ceux de l'application Next.js, sans modification.
import { createRoot } from "react-dom/client";
import { useEffect, useState } from "react";
import Accueil from "../app/page.js";
import Actions, { ONGLETS_ACTIONS } from "../app/actions/Actions.js";
import Calculs, { ONGLETS } from "../app/calculs/Calculs.js";
import Beton, { ONGLETS_BA } from "../app/beton/Beton.js";
import Fondations, { ONGLETS_FONDATIONS } from "../app/fondations/Fondations.js";
import Bois, { ONGLETS_BOIS } from "../app/bois/Bois.js";
import Hydraulique, { ONGLETS_HYDRAULIQUE } from "../app/hydraulique/Hydraulique.js";
import Prefabrique, { ONGLETS_PREFA } from "../app/prefabrique/Prefabrique.js";
import Modelisation, { ONGLETS_MODELISATION } from "../app/modelisation/Modelisation.js";
import css from "../app/calculs/calculs.css";

const RUBRIQUES = [
  { chemin: "/modelisation", onglets: ONGLETS_MODELISATION, Composant: Modelisation },
  { chemin: "/actions", onglets: ONGLETS_ACTIONS, Composant: Actions },
  { chemin: "/calculs", onglets: ONGLETS, Composant: Calculs },
  { chemin: "/beton", onglets: ONGLETS_BA, Composant: Beton },
  { chemin: "/fondations", onglets: ONGLETS_FONDATIONS, Composant: Fondations },
  { chemin: "/bois", onglets: ONGLETS_BOIS, Composant: Bois },
  { chemin: "/prefabrique", onglets: ONGLETS_PREFA, Composant: Prefabrique },
  { chemin: "/hydraulique", onglets: ONGLETS_HYDRAULIQUE, Composant: Hydraulique },
];
import { ALIAS_MODULES } from "../app/domaines-data.js";
const rubriqueDe = h => RUBRIQUES.find(r => r.onglets.some(o => o.id === (ALIAS_MODULES[h] ?? h))) ?? null;

function App() {
  const [rub, setRub] = useState(() => rubriqueDe(location.hash.slice(1)));

  useEffect(() => {
    const suivre = () => { setRub(rubriqueDe(location.hash.slice(1))); window.scrollTo({ top: 0 }); };
    window.addEventListener("hashchange", suivre);
    return () => window.removeEventListener("hashchange", suivre);
  }, []);

  // Les liens de l'application pointent vers /<rubrique>#module : ici, on ne garde que l'ancre.
  // Un lien sans ancre ouvre le premier onglet de la rubrique.
  const suivreLien = e => {
    const a = e.target.closest("a[href^='/']");
    if (!a) return;
    const [chemin, ancre] = a.getAttribute("href").split("#");
    const r = RUBRIQUES.find(x => x.chemin === chemin);
    if (!r && chemin !== "/") return;
    e.preventDefault();
    location.hash = ancre || (r ? r.onglets[0].id : "accueil");
  };

  if (!rub) return <div onClick={suivreLien}><Accueil /></div>;
  const { Composant } = rub;
  return (
    <div onClick={suivreLien}>
      <style dangerouslySetInnerHTML={{ __html: css }} />
      <Composant key={rub.chemin} accueil="#accueil" />
    </div>
  );
}

createRoot(document.getElementById("app")).render(<App />);
