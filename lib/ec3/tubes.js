// Tubes standard ATM (acier) utilisables dans les modules Poutre et Poteau.
// Les caractéristiques viennent de lib/ec3/profilsATM.js (calculées à partir des dimensions, angles arrondis EN 10219-2).
// Elles sont converties aux unités des profilés laminés (A en cm², I en cm⁴, W en cm³) pour passer dans les mêmes calculs.
//
// Règles propres aux sections creuses (EN 1993-1-1) :
// - classes : tableau 5.2, parois internes c = h − 3t (tubes rectangulaires), D/t pour les tubes ronds ;
// - flambement : tableau 6.2, courbe a (finis à chaud) ou c (formés à froid) ;
// - déversement : sections fermées peu sensibles ; M_cr calculé avec I_w = 0, cas général §6.3.2.2, courbe d (tableau 6.4) ;
// - tranchant : A_v = A·h/(b + h) (rectangulaires, effort parallèle à la hauteur), 2A/π (ronds), §6.2.6(3) ;
// - N + M : §6.2.9.1(5), a_w = (A − 2bt)/A et a_f = (A − 2ht)/A ≤ 0,5 ; tubes ronds : M_N = M_pl·(1 − n), prudent.

import { PROFILS_ATM } from "./profilsATM.js";
import { PROFILS } from "./profils.js";

export const FABRICATIONS = { froid: "Formés à froid (EN 10219, courbe c)", chaud: "Finis à chaud (EN 10210, courbe a)" };

function versProfil(q) {
  const rond = q.famille === "rond";
  const h = rond ? q.dims.D : q.dims.H, b = rond ? q.dims.D : q.dims.B, t = q.dims.t;
  return {
    n: q.n, t: "TUBE", forme: q.famille, h, b, tw: t, tf: t, r: 0, ep: t,
    A: q.A / 100, Iy: q.Iy / 1e4, Iz: q.Iz / 1e4, It: q.It / 1e4, Iw: 0,
    Wpl: q.Wply / 1e3, Wel: q.Wely / 1e3, Wplz: q.Wplz / 1e3, Welz: q.Welz / 1e3,
    m: q.m, fabrication: "froid",
  };
}

export const TUBES = PROFILS_ATM
  .filter(q => ["rond", "carre", "rect"].includes(q.famille) && q.matiere === "Acier")
  .map(versProfil);

export const estTube = p => p?.t === "TUBE";

// Même tube avec un autre mode de fabrication (change la courbe de flambement)
export const avecFabrication = (p, fab) => (estTube(p) && fab ? { ...p, fabrication: fab } : p);

const classeDe = (r, [l1, l2, l3]) => (r <= l1 ? 1 : r <= l2 ? 2 : r <= l3 ? 3 : 4);

// Classes d'un tube (tableau 5.2). Renvoie la même forme que classesSection : { eps, semelle, ame, classe }.
// flexion = true : flexion autour de y seule (semelle comprimée, âmes fléchies) ; sinon compression pure.
export function classesTube(p, fy, flexion = false) {
  const eps = Math.sqrt(235 / fy), t = p.ep;
  if (p.forme === "rond") {
    const paroi = { c: p.h, rapport: p.h / t, limites: [50 * eps ** 2, 70 * eps ** 2, 90 * eps ** 2], nom: "Paroi (D/t)" };
    paroi.classe = classeDe(paroi.rapport, paroi.limites);
    return { eps, semelle: paroi, ame: paroi, classe: paroi.classe, rond: true };
  }
  const cf = p.b - 3 * t, cw = p.h - 3 * t;
  const semelle = { c: cf, rapport: cf / t, limites: [33 * eps, 38 * eps, 42 * eps], nom: "Paroi b (c = b − 3t, comprimée)" };
  const ame = { c: cw, rapport: cw / t, limites: flexion ? [72 * eps, 83 * eps, 124 * eps] : [33 * eps, 38 * eps, 42 * eps],
    nom: flexion ? "Paroi h (c = h − 3t, fléchie)" : "Paroi h (c = h − 3t, comprimée)" };
  semelle.classe = classeDe(semelle.rapport, semelle.limites);
  ame.classe = classeDe(ame.rapport, ame.limites);
  return { eps, semelle, ame, classe: Math.max(semelle.classe, ame.classe) };
}

// Aire de cisaillement (mm²), effort parallèle à la hauteur h
export const aireCisaillementTube = p => (p.forme === "rond" ? 2 * p.A * 100 / Math.PI : p.A * 100 * p.h / (p.b + p.h));

// Liste des sections proposées par les modules Poutre et Poteau : profilés laminés puis tubes ATM
// (tubes ajoutés à la fin : les indices des profilés laminés restent inchangés).
export const SECTIONS = [...PROFILS, ...TUBES];
export const NB_LAMINES = PROFILS.length;
