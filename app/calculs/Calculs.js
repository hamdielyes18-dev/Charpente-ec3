"use client";

// Page des calculs : onglets gérés par React.
// - Poutre et Poteau : composants React (calculs dans lib/ec3/).
// - Autres modules : balisage d'origine (app/calculs/legacy/*.html) piloté par le script d'origine
//   public/legacy/ec3.js, en attendant leur migration.
import { useEffect, useRef, useState } from "react";
import ModulePoutre from "./poutre/ModulePoutre.js";
import ModulePoteau from "./poteau/ModulePoteau.js";

export const ONGLETS = [
  { id: "poutre", titre: "Poutre" },
  { id: "poteau", titre: "Poteau" },
  { id: "charges", titre: "Charges neige / vent" },
  { id: "assemblage", titre: "Assemblage boulonné" },
  { id: "pluvial", titre: "Eaux pluviales" },
  { id: "silo", titre: "Silo rectangulaire" },
];
const ongletValide = id => ONGLETS.some(o => o.id === id);
const MODULES_REACT = { poutre: ModulePoutre, poteau: ModulePoteau };

// Charge le script d'origine une seule fois, puis l'initialise sur le balisage posé dans la page.
function lancerScriptOrigine() {
  if (window.initEc3) { window.initEc3(); return; }
  const script = document.createElement("script");
  script.src = "/legacy/ec3.js";
  script.onload = () => window.initEc3();
  document.body.appendChild(script);
}

export default function Calculs({ fragments }) {
  const [onglet, setOnglet] = useState("poutre");
  const conteneurs = useRef({});

  useEffect(() => {
    // Le balisage d'origine est posé ici, hors de React : React ne le réécrit jamais ensuite
    // (sinon il effacerait les résultats et les écouteurs posés par le script d'origine).
    for (const [id, el] of Object.entries(conteneurs.current)) el.innerHTML = fragments[id];
    lancerScriptOrigine();
    const lireAncre = () => {
      const id = location.hash.slice(1);
      if (ongletValide(id)) setOnglet(id);
    };
    lireAncre();
    window.addEventListener("hashchange", lireAncre);
    return () => window.removeEventListener("hashchange", lireAncre);
  }, [fragments]);

  const choisir = id => {
    setOnglet(id);
    history.replaceState(history.state, "", `#${id}`);
    window.EC3_CALC?.[id]?.();   // recalcule un module d'origine à son affichage
  };

  return (
    <div className="wrap">
      <h1>Calculs de charpente métallique - Version 2</h1>
      <div className="sub">
        Eurocode 3 (EN 1993-1-1 / 1-8) et Eurocodes 1 — annexes nationales françaises (γM0 = γM1 = 1,00 ; γM2 = 1,25).
        Outil d'essai, à valider avant tout usage professionnel.
      </div>

      <nav className="tabs">
        {ONGLETS.map(o => (
          <button key={o.id} data-tab={o.id} className={onglet === o.id ? "active" : ""} onClick={() => choisir(o.id)}>
            {o.titre}
          </button>
        ))}
      </nav>

      {Object.entries(MODULES_REACT).map(([id, Module]) => (
        <div key={id} hidden={onglet !== id}><Module /></div>
      ))}
      {ONGLETS.filter(o => !MODULES_REACT[o.id]).map(o => (
        <div key={o.id} hidden={onglet !== o.id} ref={el => { if (el) conteneurs.current[o.id] = el; }} />
      ))}
    </div>
  );
}
