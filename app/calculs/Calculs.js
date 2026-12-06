"use client";

// Page des calculs : onglets gérés par React. Chaque module est un composant React ;
// ses calculs sont des fonctions pures dans lib/ec3/ (testées dans tests/).
import { useEffect, useRef, useState } from "react";
import ModulePoutre from "./poutre/ModulePoutre.js";
import ModulePoteau from "./poteau/ModulePoteau.js";
import ModuleCharges from "./charges/ModuleCharges.js";
import ModuleAssemblage from "./assemblage/ModuleAssemblage.js";
import ModulePluvial from "./pluvial/ModulePluvial.js";
import ModulePontRoulant from "./pont/ModulePontRoulant.js";

export const ONGLETS = [
  { id: "poutre", titre: "Poutre", Module: ModulePoutre },
  { id: "poteau", titre: "Poteau", Module: ModulePoteau },
  { id: "charges", titre: "Charges neige / vent", Module: ModuleCharges },
  { id: "assemblage", titre: "Assemblage boulonné", Module: ModuleAssemblage },
  { id: "pluvial", titre: "Eaux pluviales", Module: ModulePluvial },
  { id: "pont", titre: "Ponts roulants", Module: ModulePontRoulant },
];
const ongletValide = id => ONGLETS.some(o => o.id === id);

export default function Calculs({ accueil = "/" }) {
  const [onglet, setOnglet] = useState("poutre");
  const refOnglets = useRef(null);

  useEffect(() => {
    const lireAncre = () => {
      const id = location.hash.slice(1);
      if (ongletValide(id)) { setOnglet(id); window.scrollTo({ top: 0 }); }   // l'onglet s'ouvre en haut de page
    };
    lireAncre();
    window.addEventListener("hashchange", lireAncre);
    return () => window.removeEventListener("hashchange", lireAncre);
  }, []);

  // Sur petit écran, garde l'onglet actif visible dans la barre défilante.
  useEffect(() => {
    const barre = refOnglets.current, actif = barre?.querySelector("button.active");
    if (actif) barre.scrollLeft = actif.offsetLeft - (barre.clientWidth - actif.offsetWidth) / 2;   // sans défiler la page
  }, [onglet]);

  const choisir = id => {
    setOnglet(id);
    history.replaceState(history.state, "", `#${id}`);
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

        {ONGLETS.map(({ id, Module }) => (
          <div key={id} hidden={onglet !== id}><Module /></div>
        ))}
      </main>
    </>
  );
}
