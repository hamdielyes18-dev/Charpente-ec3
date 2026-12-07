"use client";

// Rubrique Béton armé : onglets gérés par React (mise en page commune dans calculs/commun/Rubrique.js).
// Les calculs sont des fonctions pures dans lib/ba/ (testées dans tests/). Modules livrés un par un.
import Rubrique from "../calculs/commun/Rubrique.js";
import ModuleAncrageBA from "./ancrage/ModuleAncrageBA.js";
import ModuleEnrobageBA from "./enrobage/ModuleEnrobageBA.js";
import ModuleEscalierBA from "./escalier/ModuleEscalierBA.js";
import ModuleBalconBA from "./balcon/ModuleBalconBA.js";
import ModuleCorbeauBA from "./corbeau/ModuleCorbeauBA.js";
import ModuleLinteauBA from "./linteau/ModuleLinteauBA.js";
import ModuleContreventementBA from "./contreventement/ModuleContreventementBA.js";
import ModulePoteauCirculaireBA from "./poteau/ModulePoteauCirculaireBA.js";
import ModulePoutreBA from "./poutre/ModulePoutreBA.js";
import ModuleSectionTeBA from "./te/ModuleSectionTeBA.js";
import ModulePoutreContinueBA from "./continue/ModulePoutreContinueBA.js";
import ModulePoteauBA from "./poteau/ModulePoteauBA.js";
import ModuleDalleBA from "./dalle/ModuleDalleBA.js";
import ModulePoinconnementBA from "./poinconnement/ModulePoinconnementBA.js";
import ModuleVoileBA from "./voile/ModuleVoileBA.js";
import ModuleVoileOuverturesBA from "./voile-ouvertures/ModuleVoileOuverturesBA.js";
import ModuleFluageBA from "./fluage/ModuleFluageBA.js";
import ModuleFeuBA from "./feu/ModuleFeuBA.js";
import ModuleReservoirBA from "./reservoir/ModuleReservoirBA.js";
import ModulePrefaBA from "./prefa/ModulePrefaBA.js";

export const ONGLETS_BA = [
  { id: "ba-poutre", titre: "Poutre", Module: ModulePoutreBA },
  { id: "ba-continue", titre: "Poutre continue", Module: ModulePoutreContinueBA },
  { id: "ba-te", titre: "Section en Té", Module: ModuleSectionTeBA },
  { id: "ba-poteau", titre: "Poteau", Module: ModulePoteauBA },
  { id: "ba-poteau-circ", titre: "Poteau circulaire", Module: ModulePoteauCirculaireBA },
  { id: "ba-dalle", titre: "Dalle", Module: ModuleDalleBA },
  { id: "ba-prefa", titre: "Planchers préfabriqués", Module: ModulePrefaBA },
  { id: "ba-poinconnement", titre: "Poinçonnement", Module: ModulePoinconnementBA },
  { id: "ba-escalier", titre: "Escalier", Module: ModuleEscalierBA },
  { id: "ba-balcon", titre: "Balcon", Module: ModuleBalconBA },
  { id: "ba-corbeau", titre: "Corbeau", Module: ModuleCorbeauBA },
  { id: "ba-linteau", titre: "Linteau", Module: ModuleLinteauBA },
  { id: "ba-voile", titre: "Voile", Module: ModuleVoileBA },
  { id: "ba-voile-ouvertures", titre: "Voile à ouvertures", Module: ModuleVoileOuverturesBA },
  { id: "ba-contreventement", titre: "Contreventement", Module: ModuleContreventementBA },
  { id: "ba-reservoir", titre: "Réservoir", Module: ModuleReservoirBA },
  { id: "ba-feu", titre: "Résistance au feu", Module: ModuleFeuBA },
  { id: "ba-fluage", titre: "Fluage et retrait", Module: ModuleFluageBA },
  { id: "ba-ancrage", titre: "Ancrages", Module: ModuleAncrageBA },
  { id: "ba-enrobage", titre: "Enrobage", Module: ModuleEnrobageBA },
];

export default function Beton({ accueil = "/" }) {
  return (
    <Rubrique onglets={ONGLETS_BA} titre="Béton armé" accueil={accueil}
      sousTitre={<>Eurocode 2 (NF EN 1992-1-1) — annexe nationale française (γ<sub>c</sub> = 1,50 ; γ<sub>s</sub> = 1,15 ; α<sub>cc</sub> = 1).
        Outil d'essai, à valider avant tout usage professionnel.</>} />
  );
}
