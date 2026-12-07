"use client";

// Lien entre les modules de calcul et la vue 3D du bandeau : chaque module publie ses dimensions et choix principaux
// (useVue3D), la vue 3D les lit (useDonnees3D) et redessine la scène à l'échelle.
// Petit magasin global (une valeur par module), sans dépendance.
import { useEffect, useSyncExternalStore } from "react";

const valeurs = new Map();
const abonnes = new Set();

export function publier3D(module, donnees) {
  valeurs.set(module, donnees);
  abonnes.forEach(f => f());
}

const abonner = f => { abonnes.add(f); return () => abonnes.delete(f); };

// Dans un module : useVue3D("poutre", { L, profil, ... }) — republie dès qu'une valeur change
export function useVue3D(module, donnees) {
  const cle = JSON.stringify(donnees);
  useEffect(() => { publier3D(module, JSON.parse(cle)); }, [module, cle]);
}

// Dans la vue 3D : données publiées par le module (undefined tant qu'il n'a rien publié → valeurs par défaut)
export function useDonnees3D(module) {
  return useSyncExternalStore(abonner, () => valeurs.get(module), () => undefined);
}

// Géométrie d'un profilé utile au dessin (mm) : on ne publie pas toutes ses caractéristiques
export const geo = p => p && ({ n: p.n, h: p.h, b: p.b, tw: p.tw, tf: p.tf, t: p.t, forme: p.forme });
