"use client";

// Rubrique Actions sur les structures (EN 1990, EN 1991) : charges climatiques et descente de charges.
import Rubrique from "../calculs/commun/Rubrique.js";
import ModuleCharges from "./charges/ModuleCharges.js";
import ModuleVent from "./vent/ModuleVent.js";
import ModuleSilo from "./silo/ModuleSilo.js";
import ModuleDescenteBA from "./descente/ModuleDescenteBA.js";

export const ONGLETS_ACTIONS = [
  { id: "charges", titre: "Neige et vent", Module: ModuleCharges },
  { id: "vent", titre: "Vent par zones", Module: ModuleVent },
  { id: "ba-descente", titre: "Descente de charges", Module: ModuleDescenteBA },
  { id: "silo", titre: "Silos", Module: ModuleSilo },
];

export default function Actions({ accueil = "/" }) {
  return (
    <Rubrique onglets={ONGLETS_ACTIONS} titre="Actions sur les structures" accueil={accueil}
      sousTitre={<>Eurocode 0 et Eurocode 1 (NF EN 1990, NF EN 1991-1-1, 1-3, 1-4) — annexes nationales françaises.
        Outil d'essai, à valider avant tout usage professionnel.</>} />
  );
}
