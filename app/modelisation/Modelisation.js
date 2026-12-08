"use client";

// Rubrique Modélisation 3D : modeleur de structures à barres (grille d'axes, saisie à la souris, charges, calcul, vérifications, optimisation).
// Calculs dans lib/modele3d/ (testés dans tests/modele3d.test.js).
import Rubrique from "../calculs/commun/Rubrique.js";
import Modeleur3D from "./Modeleur3D.js";

export const ONGLETS_MODELISATION = [
  { id: "modele-3d", titre: "Modeleur 3D", Module: Modeleur3D },
];

export default function Modelisation({ accueil = "/" }) {
  return (
    <Rubrique onglets={ONGLETS_MODELISATION} titre="Modélisation 3D" accueil={accueil}
      sousTitre={<>Ossatures spatiales à barres : calcul élastique linéaire (méthode des déplacements), combinaisons EN 1990, vérifications EN 1993-1-1 et optimisation des profilés.
        Outil d'essai, à valider avant tout usage professionnel.</>} />
  );
}
