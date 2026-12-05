// Point d'entrée de la version « page unique » (publiée sur claude.ai) : accueil + calculs dans une seule page.
// Navigation par ancre : aucune ancre (ou #accueil) → accueil ; #poutre, #poteau, … → calculs, onglet correspondant.
// Les composants sont ceux de l'application Next.js, sans modification.
import { createRoot } from "react-dom/client";
import { useEffect, useState } from "react";
import "../public/legacy/ec3.js";               // définit window.initEc3 (modules non encore migrés)
import Accueil from "../app/page.js";
import Calculs, { ONGLETS } from "../app/calculs/Calculs.js";
import css from "../app/calculs/calculs.css";
import charges from "../app/calculs/legacy/charges.html";
import assemblage from "../app/calculs/legacy/assemblage.html";
import pluvial from "../app/calculs/legacy/pluvial.html";
import silo from "../app/calculs/legacy/silo.html";

const fragments = { charges, assemblage, pluvial, silo };
const estCalcul = h => ONGLETS.some(o => o.id === h);

function App() {
  const [vue, setVue] = useState(() => estCalcul(location.hash.slice(1)) ? "calculs" : "accueil");

  useEffect(() => {
    const suivre = () => setVue(estCalcul(location.hash.slice(1)) ? "calculs" : "accueil");
    window.addEventListener("hashchange", suivre);
    return () => window.removeEventListener("hashchange", suivre);
  }, []);

  // Les liens de l'accueil pointent vers /calculs#module : ici, on ne garde que l'ancre.
  const versCalcul = e => {
    const a = e.target.closest("a[href^='/calculs#']");
    if (!a) return;
    e.preventDefault();
    location.hash = a.getAttribute("href").split("#")[1];
  };

  if (vue === "accueil") return <div onClick={versCalcul}><Accueil /></div>;
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: css + RETOUR_CSS }} />
      <a className="retour" href="#accueil">← Accueil</a>
      <Calculs fragments={fragments} />
    </>
  );
}

const RETOUR_CSS = `
.retour { display:inline-block; margin:14px 0 0; font-size:.88rem; color:var(--accent); text-decoration:none; }
.retour:hover { text-decoration:underline; }
@media (min-width:930px) { .retour { position:absolute; left:max(14px, calc(50% - 450px)); top:0; } }`;

createRoot(document.getElementById("app")).render(<App />);
