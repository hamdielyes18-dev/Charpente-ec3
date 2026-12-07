"use client";

// Rubrique Charpente métallique : onglets gérés par React (mise en page commune dans commun/Rubrique.js). Chaque module est un composant React ;
// ses calculs sont des fonctions pures dans lib/ec3/ (testées dans tests/).
import Rubrique from "./commun/Rubrique.js";
import ModulePoutre from "./poutre/ModulePoutre.js";
import ModulePoteau from "./poteau/ModulePoteau.js";
import ModuleAssemblage from "./assemblage/ModuleAssemblage.js";
import ModulePontRoulant from "./pont/ModulePontRoulant.js";
import ModulePortique from "./portique/ModulePortique.js";
import ModuleTreillis from "./treillis/ModuleTreillis.js";
import ModulePlancher from "./plancher/ModulePlancher.js";
import ModuleCornieres from "./cornieres/ModuleCornieres.js";
import ModuleSoudure from "./soudure/ModuleSoudure.js";
import ModulePiedPoteau from "./pied/ModulePiedPoteau.js";
import ModuleProfilsATM from "./atm/ModuleProfilsATM.js";
import ModuleCouverture from "./couverture/ModuleCouverture.js";

export const ONGLETS = [
  { id: "poutre", titre: "Poutre", Module: ModulePoutre },
  { id: "poteau", titre: "Poteau", Module: ModulePoteau },
  { id: "assemblage", titre: "Assemblage boulonné", Module: ModuleAssemblage },
  { id: "cornieres", titre: "Doubles cornières", Module: ModuleCornieres },
  { id: "soudure", titre: "Soudures", Module: ModuleSoudure },
  { id: "pied", titre: "Pied de poteau", Module: ModulePiedPoteau },
  { id: "pont", titre: "Ponts roulants", Module: ModulePontRoulant },
  { id: "portique", titre: "Portique", Module: ModulePortique },
  { id: "treillis", titre: "Treillis", Module: ModuleTreillis },
  { id: "plancher", titre: "Plancher", Module: ModulePlancher },
  { id: "couverture", titre: "Couverture et bardage", Module: ModuleCouverture },
  { id: "profils", titre: "Profilés standard", Module: ModuleProfilsATM },
];
export default function Calculs({ accueil = "/" }) {
  return (
    <Rubrique onglets={ONGLETS} titre="Charpente métallique" accueil={accueil}
      sousTitre={<>Eurocode 3 (EN 1993-1-1 / 1-8 / 1-6) — annexes nationales françaises (γM0 = γM1 = 1,00 ; γM2 = 1,25).
        Outil d'essai, à valider avant tout usage professionnel.</>} />
  );
}
