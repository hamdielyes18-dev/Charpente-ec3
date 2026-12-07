"use client";

// Rubrique Charpente métallique : onglets gérés par React (mise en page commune dans commun/Rubrique.js). Chaque module est un composant React ;
// ses calculs sont des fonctions pures dans lib/ec3/ (testées dans tests/).
import Rubrique from "./commun/Rubrique.js";
import ModulePoutre from "./poutre/ModulePoutre.js";
import ModulePoteau from "./poteau/ModulePoteau.js";
import ModuleCharges from "./charges/ModuleCharges.js";
import ModuleAssemblage from "./assemblage/ModuleAssemblage.js";
import ModulePluvial from "./pluvial/ModulePluvial.js";
import ModulePontRoulant from "./pont/ModulePontRoulant.js";
import ModulePortique from "./portique/ModulePortique.js";
import ModuleTreillis from "./treillis/ModuleTreillis.js";
import ModulePlancher from "./plancher/ModulePlancher.js";

export const ONGLETS = [
  { id: "poutre", titre: "Poutre", Module: ModulePoutre },
  { id: "poteau", titre: "Poteau", Module: ModulePoteau },
  { id: "charges", titre: "Charges neige / vent", Module: ModuleCharges },
  { id: "assemblage", titre: "Assemblage boulonné", Module: ModuleAssemblage },
  { id: "pluvial", titre: "Eaux pluviales", Module: ModulePluvial },
  { id: "pont", titre: "Ponts roulants", Module: ModulePontRoulant },
  { id: "portique", titre: "Portique", Module: ModulePortique },
  { id: "treillis", titre: "Treillis", Module: ModuleTreillis },
  { id: "plancher", titre: "Plancher", Module: ModulePlancher },
];
export default function Calculs({ accueil = "/", beton = "/beton" }) {
  return (
    <Rubrique onglets={ONGLETS} titre="Calculs de charpente métallique - Version 2" accueil={accueil}
      autre={{ href: beton, libelle: "Béton armé →" }}
      sousTitre={<>Eurocode 3 (EN 1993-1-1 / 1-8) et Eurocodes 1 — annexes nationales françaises (γM0 = γM1 = 1,00 ; γM2 = 1,25).
        Outil d'essai, à valider avant tout usage professionnel.</>} />
  );
}
