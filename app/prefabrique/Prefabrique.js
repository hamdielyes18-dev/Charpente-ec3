"use client";

// Rubrique Préfabriqué : planchers (poutrelles, prédalles, dalles alvéolées), poutres précontraintes, poteaux, prémurs, appuis, levage, fabricants.
// Calculs dans lib/prefa/ (testés dans tests/prefa-couverture.test.js et tests/prefabrique.test.js).
import Rubrique from "../calculs/commun/Rubrique.js";
import { ModulePoutrelles, ModulePredalle, ModuleAlveolaire } from "./planchers/ModulePlancherPrefa.js";
import ModulePoutrePrecontrainte from "./poutre/ModulePoutrePrecontrainte.js";
import ModulePoteauPrefa from "./poteau/ModulePoteauPrefa.js";
import ModulePremur from "./premur/ModulePremur.js";
import ModuleAppui from "./appui/ModuleAppui.js";
import ModuleLevage from "./levage/ModuleLevage.js";
import ModuleFabricants from "./fabricants/ModuleFabricants.js";

export const ONGLETS_PREFA = [
  { id: "prefa-poutrelles", titre: "Poutrelles et entrevous", Module: ModulePoutrelles },
  { id: "prefa-predalle", titre: "Prédalles", Module: ModulePredalle },
  { id: "prefa-alveolaire", titre: "Dalles alvéolées", Module: ModuleAlveolaire },
  { id: "prefa-poutre", titre: "Poutres précontraintes", Module: ModulePoutrePrecontrainte },
  { id: "prefa-poteau", titre: "Poteaux", Module: ModulePoteauPrefa },
  { id: "prefa-premur", titre: "Prémurs", Module: ModulePremur },
  { id: "prefa-appui", titre: "Appuis", Module: ModuleAppui },
  { id: "prefa-levage", titre: "Levage", Module: ModuleLevage },
  { id: "prefa-fabricants", titre: "Fabricants et gammes", Module: ModuleFabricants },
];

export default function Prefabrique({ accueil = "/" }) {
  return (
    <Rubrique onglets={ONGLETS_PREFA} titre="Préfabriqué" accueil={accueil}
      sousTitre={<>Eurocode 2 (NF EN 1992-1-1, section 10 : éléments préfabriqués) et Avis Techniques des fabricants (KP1, Rector, SEAC…).
        Outil d'essai, à valider avant tout usage professionnel.</>} />
  );
}
