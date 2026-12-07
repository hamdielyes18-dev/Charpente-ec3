"use client";

// Rubrique Hydraulique du bâtiment : évacuation des eaux pluviales.
import Rubrique from "../calculs/commun/Rubrique.js";
import ModulePluvial from "./pluvial/ModulePluvial.js";

export const ONGLETS_HYDRAULIQUE = [
  { id: "pluvial", titre: "Eaux pluviales", Module: ModulePluvial },
];

export default function Hydraulique({ accueil = "/" }) {
  return (
    <Rubrique onglets={ONGLETS_HYDRAULIQUE} titre="Hydraulique du bâtiment" accueil={accueil}
      sousTitre={<>NF DTU 60.11 P3 (évacuation des eaux pluviales). Outil d'essai, à valider avant tout usage professionnel.</>} />
  );
}
