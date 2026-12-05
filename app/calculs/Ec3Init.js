"use client";

import { useEffect } from "react";

// Lance le script d'origine une fois le balisage présent dans le DOM.
// Le script est chargé une seule fois ; à chaque affichage de la page, on relance son initialisation
// sur les éléments fraîchement rendus.
export default function Ec3Init() {
  useEffect(() => {
    const lancer = () => window.initEc3();
    if (window.initEc3) {
      lancer();
      return;
    }
    const script = document.createElement("script");
    script.src = "/legacy/ec3.js";
    script.onload = lancer;
    document.body.appendChild(script);
  }, []);

  return null;
}
