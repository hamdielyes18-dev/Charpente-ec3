// Point d'entrée de la version « page unique » (publiée sur claude.ai) : accueil + rubriques dans une seule page.
// Navigation par ancre : aucune ancre (ou #accueil) → accueil ; #poutre, #poteau, … → charpente métallique ;
// #ba-poutre, … → béton armé. Les composants sont ceux de l'application Next.js, sans modification.
import { createRoot } from "react-dom/client";
import { useEffect, useState } from "react";
import Accueil from "../app/page.js";
import Calculs, { ONGLETS } from "../app/calculs/Calculs.js";
import Beton, { ONGLETS_BA } from "../app/beton/Beton.js";
import css from "../app/calculs/calculs.css";

const vueDe = h => ONGLETS.some(o => o.id === h) ? "calculs" : ONGLETS_BA.some(o => o.id === h) ? "beton" : "accueil";

function App() {
  const [vue, setVue] = useState(() => vueDe(location.hash.slice(1)));

  useEffect(() => {
    const suivre = () => setVue(vueDe(location.hash.slice(1)));
    window.addEventListener("hashchange", suivre);
    return () => window.removeEventListener("hashchange", suivre);
  }, []);

  // Les liens de l'application pointent vers /calculs#module ou /beton#module : ici, on ne garde que l'ancre.
  // Un lien sans ancre (/calculs, /beton) ouvre le premier onglet de la rubrique.
  const suivreLien = e => {
    const a = e.target.closest("a[href^='/calculs'], a[href^='/beton']");
    if (!a) return;
    e.preventDefault();
    const [chemin, ancre] = a.getAttribute("href").split("#");
    location.hash = ancre || (chemin === "/beton" ? ONGLETS_BA[0].id : ONGLETS[0].id);
  };

  if (vue === "accueil") return <div onClick={suivreLien}><Accueil /></div>;
  return (
    <div onClick={suivreLien}>
      <style dangerouslySetInnerHTML={{ __html: css }} />
      {vue === "calculs" ? <Calculs accueil="#accueil" /> : <Beton accueil="#accueil" />}
    </div>
  );
}

createRoot(document.getElementById("app")).render(<App />);
