"use client";

// Rubrique Bois (Eurocode 5) : calculs dans lib/bois/ (testés dans tests/bois.test.js).
import Rubrique from "../calculs/commun/Rubrique.js";
import ModulePoutreBois from "./poutre/ModulePoutreBois.js";
import ModulePoteauBois from "./poteau/ModulePoteauBois.js";

export const ONGLETS_BOIS = [
  { id: "bois-poutre", titre: "Poutre, solive, panne", Module: ModulePoutreBois },
  { id: "bois-poteau", titre: "Poteau, arbalétrier", Module: ModulePoteauBois },
];

export default function Bois({ accueil = "/" }) {
  return (
    <Rubrique onglets={ONGLETS_BOIS} titre="Charpente bois" accueil={accueil}
      sousTitre={<>Eurocode 5 (NF EN 1995-1-1) — bois massif EN 338, lamellé-collé EN 14080 ; γ<sub>M</sub> = 1,3 (massif) et 1,25 (lamellé-collé).
        Outil d'essai, à valider avant tout usage professionnel.</>} />
  );
}
