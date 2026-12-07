"use client";

// Rubrique Géotechnique et fondations (EN 1997-1, EN 1992-1-1) : semelles, pieux, radier, portance, soutènement.
import Rubrique from "../calculs/commun/Rubrique.js";
import ModuleSemelleBA from "./semelle/ModuleSemelleBA.js";
import ModuleSemellePieuxBA from "./pieux/ModuleSemellePieuxBA.js";
import ModulePieuBA from "./pieu/ModulePieuBA.js";
import ModuleSemelleExcentreeBA from "./excentree/ModuleSemelleExcentreeBA.js";
import ModuleSemelleCirculaireBA from "./circulaire/ModuleSemelleCirculaireBA.js";
import ModuleRadierBA from "./radier/ModuleRadierBA.js";
import ModulePortanceBA from "./portance/ModulePortanceBA.js";
import ModuleMurBA from "./mur/ModuleMurBA.js";

export const ONGLETS_FONDATIONS = [
  { id: "ba-semelle", titre: "Semelles", Module: ModuleSemelleBA },
  { id: "ba-excentree", titre: "Semelle excentrée", Module: ModuleSemelleExcentreeBA },
  { id: "ba-circulaire", titre: "Semelle circulaire", Module: ModuleSemelleCirculaireBA },
  { id: "ba-pieux", titre: "Semelle sur pieux", Module: ModuleSemellePieuxBA },
  { id: "ba-pieu", titre: "Pieu foré", Module: ModulePieuBA },
  { id: "ba-radier", titre: "Radier", Module: ModuleRadierBA },
  { id: "ba-portance", titre: "Portance EC7", Module: ModulePortanceBA },
  { id: "ba-mur", titre: "Mur de soutènement", Module: ModuleMurBA },
];

export default function Fondations({ accueil = "/" }) {
  return (
    <Rubrique onglets={ONGLETS_FONDATIONS} titre="Géotechnique et fondations" accueil={accueil}
      sousTitre={<>Eurocode 7 (NF EN 1997-1, NF P 94-261 et 94-262) et Eurocode 2 (NF EN 1992-1-1) — annexes nationales françaises.
        Outil d'essai, à valider avant tout usage professionnel.</>} />
  );
}
