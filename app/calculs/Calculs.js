"use client";

// Page des calculs : onglets gérés par React.
// - Poutre, Poteau, Charges neige / vent, Assemblage boulonné, Eaux pluviales : composants React (calculs dans lib/ec3/).
// - Autres modules : balisage d'origine (app/calculs/legacy/*.html) piloté par le script d'origine
//   public/legacy/ec3.js, en attendant leur migration.
import { useEffect, useRef, useState } from "react";
import ModulePoutre from "./poutre/ModulePoutre.js";
import ModulePoteau from "./poteau/ModulePoteau.js";
import ModuleCharges from "./charges/ModuleCharges.js";
import ModuleAssemblage from "./assemblage/ModuleAssemblage.js";
import ModulePluvial from "./pluvial/ModulePluvial.js";

export const ONGLETS = [
  { id: "poutre", titre: "Poutre" },
  { id: "poteau", titre: "Poteau" },
  { id: "charges", titre: "Charges neige / vent" },
  { id: "assemblage", titre: "Assemblage boulonné" },
  { id: "pluvial", titre: "Eaux pluviales" },
  { id: "silo", titre: "Silo rectangulaire" },
];
const ongletValide = id => ONGLETS.some(o => o.id === id);
const MODULES_REACT = { poutre: ModulePoutre, poteau: ModulePoteau, charges: ModuleCharges, assemblage: ModuleAssemblage, pluvial: ModulePluvial };

// Charge le script d'origine une seule fois, puis l'initialise sur le balisage posé dans la page.
function lancerScriptOrigine() {
  if (window.initEc3) { window.initEc3(); return; }
  const script = document.createElement("script");
  script.src = "/legacy/ec3.js";
  script.onload = () => window.initEc3();
  document.body.appendChild(script);
}

export default function Calculs({ fragments, accueil = "/" }) {
  const [onglet, setOnglet] = useState("poutre");
  const conteneurs = useRef({});
  const refOnglets = useRef(null);

  useEffect(() => {
    // Le balisage d'origine est posé ici, hors de React : React ne le réécrit jamais ensuite
    // (sinon il effacerait les résultats et les écouteurs posés par le script d'origine).
    for (const [id, el] of Object.entries(conteneurs.current)) el.innerHTML = fragments[id];
    lancerScriptOrigine();
    const lireAncre = () => {
      const id = location.hash.slice(1);
      if (ongletValide(id)) { setOnglet(id); window.scrollTo({ top: 0 }); }   // l'onglet s'ouvre en haut de page
    };
    lireAncre();
    window.addEventListener("hashchange", lireAncre);
    return () => window.removeEventListener("hashchange", lireAncre);
  }, [fragments]);

  // Sur petit écran, garde l'onglet actif visible dans la barre défilante.
  useEffect(() => {
    const barre = refOnglets.current, actif = barre?.querySelector("button.active");
    if (actif) barre.scrollLeft = actif.offsetLeft - (barre.clientWidth - actif.offsetWidth) / 2;   // sans défiler la page
  }, [onglet]);

  const choisir = id => {
    setOnglet(id);
    history.replaceState(history.state, "", `#${id}`);
    window.EC3_CALC?.[id]?.();   // recalcule un module d'origine à son affichage
    if (window.scrollY > 0) window.scrollTo({ top: 0 });
  };

  return (
    <>
      <header className="entete">
        <div className="entete-in">
          <div className="entete-haut">
            <a className="marque" href={accueil}><img src="/assets/logo-atm-bandeau.webp" alt="ATM Conception industrielle" width="92" height="38" /></a>
            <h1>Calculs de charpente métallique - Version 2</h1>
            <a className="lien-accueil" href={accueil}>← Accueil</a>
          </div>
          <nav className="tabs" ref={refOnglets} aria-label="Modules de calcul">
            {ONGLETS.map(o => (
              <button key={o.id} data-tab={o.id} className={onglet === o.id ? "active" : ""} aria-current={onglet === o.id ? "page" : undefined}
                onClick={() => choisir(o.id)}>
                {o.titre}
              </button>
            ))}
          </nav>
        </div>
      </header>

      <main className="wrap">
        <div className="sub">
          Eurocode 3 (EN 1993-1-1 / 1-8) et Eurocodes 1 — annexes nationales françaises (γM0 = γM1 = 1,00 ; γM2 = 1,25).
          Outil d'essai, à valider avant tout usage professionnel.
        </div>

        {Object.entries(MODULES_REACT).map(([id, Module]) => (
          <div key={id} hidden={onglet !== id}><Module /></div>
        ))}
        {ONGLETS.filter(o => !MODULES_REACT[o.id]).map(o => (
          <div key={o.id} hidden={onglet !== o.id} ref={el => { if (el) conteneurs.current[o.id] = el; }} />
        ))}
      </main>
    </>
  );
}
