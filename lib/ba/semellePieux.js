// Semelle (massif) sur 2, 3 ou 4 pieux, sous poteau centré, par la méthode des bielles (bielles et tirants,
// NF EN 1992-1-1 §5.6.4, §6.5, §9.8.1) : calculs seuls.
//  Géométrie : pieux sur un cercle de rayon R (2 pieux : R = e/2 ; 3 pieux en triangle équilatéral de côté e :
//   R = e/√3 ; 4 pieux en carré de côté e : R = e/√2). Nœud supérieur à r_a de l'axe du poteau (Blévot :
//   a/4, 0,3a, a√2/4), nœud inférieur au centre du pieu, bras de levier d.
//  Chaque bielle porte N/n ; composante horizontale H = (N/n)·(R − r_a)/d ; tan θ = d/(R − r_a).
//  On retrouve les formules classiques : 2 pieux T = N(2e − a)/(8d) ; 3 pieux T = N(e√3 − 0,9a)/(9√3·d) ;
//  4 pieux T = N(2e − a)/(16d) par côté.
//  Tirants le long des côtés entre pieux : T = H/(2·cos β), β = 90° − 180°/n (2 pieux : un seul tirant T = H).
//  Nœud sous le poteau (CCC) : N/(A_poteau·sin²θ) ≤ ν'·f_cd ; nœud sur pieu (CCT) : N/(n·A_pieu·sin²θ) ≤ 0,85·ν'·f_cd.
//  Inclinaison des bielles : 45° ≤ θ ≤ 55° (domaine usuel de la méthode des bielles, à vérifier).
// Unités : e en m, dimensions en mm, efforts en kN.

import { beton, acier, aireBarres, POIDS_BA } from "./materiaux.js";

export const GAMMA_G = 1.35;

export function geometriePieux(n, e) {
  const R = n === 2 ? e / 2 : n === 3 ? e / Math.sqrt(3) : e / Math.SQRT2;
  const pieux = Array.from({ length: n }, (_, i) => {
    const t = (n === 4 ? Math.PI / 4 : n === 3 ? Math.PI / 2 : 0) + 2 * Math.PI * i / n;
    return { x: R * Math.cos(t), y: R * Math.sin(t) };
  });
  return { R, pieux };
}

// d = { n (2, 3, 4), e (entraxe, m), Dp (diamètre des pieux, mm), a, b (poteau, mm), h (mm), debord (au-delà du nu des
//   pieux, mm), NEd (kN, sans le poids propre), fck, fyk, c (mm), phi (mm) }
export function calculerSemellePieux(d) {
  const { n, e, Dp, a, b, h, NEd, fck, c, phi } = d;
  const debord = d.debord ?? 150, fyk = d.fyk ?? 500;
  if (![2, 3, 4].includes(n)) return { erreur: "Nombre de pieux traité : 2, 3 ou 4." };
  if (![e, Dp, a, b, h, NEd, fck, c, phi, debord].every(Number.isFinite) || e <= 0 || Dp <= 0 || a <= 0 || b <= 0 || h <= 0
    || NEd <= 0 || c <= 0 || phi <= 0 || debord < 0)
    return { erreur: "Vérifiez les données : dimensions et effort positifs." };
  if (fck < 12 || fck > 50) return { erreur: "Classe de béton traitée : C12/15 à C50/60." };
  if (e * 1000 < Dp + 100) return { erreur: "Entraxe trop faible : les pieux se touchent." };

  const { R, pieux } = geometriePieux(n, e);
  const dU = h - c - phi;
  if (dU <= 0) return { erreur: "Hauteur insuffisante pour l'enrobage." };
  // Position du nœud supérieur (méthode de Blévot) : a/4 (2 pieux, a le long de la file), 0,3·a (3 pieux),
  // a·√2/4 sur la diagonale (4 pieux) ; pour 3 et 4 pieux, a = plus petit côté du poteau (prudent)
  const aCalc = n === 2 ? a : Math.min(a, b);
  const offset = n === 2 ? aCalc / 4 : n === 3 ? 0.3 * aCalc : aCalc * Math.SQRT2 / 4;
  const bras = R * 1000 - offset;                                   // mm
  if (bras <= 0) return { erreur: "Pieux sous le poteau : la méthode des bielles ne s'applique pas." };

  // Poids propre : rectangle (2 et 4 pieux) ou triangle arrondi (3 pieux) à t = D/2 + débord du centre des pieux
  const t = (Dp / 2 + debord) / 1000;
  const aire = n === 2 ? (e + 2 * t) * 2 * t : n === 4 ? (e + 2 * t) ** 2 : Math.sqrt(3) / 4 * e * e + 3 * e * t + Math.PI * t * t;
  const Gpp = POIDS_BA * aire * h / 1000;
  const N = NEd + GAMMA_G * Gpp;                                     // kN, au niveau des pieux
  const Rpieu = N / n;

  const tanT = dU / bras, theta = Math.atan(tanT);
  const H = (NEd / n) * bras / dU;                                   // le poids propre descend directement sur les pieux
  const beta = n === 2 ? 0 : Math.PI / 2 - Math.PI / n;
  const T = n === 2 ? H : H / (2 * Math.cos(beta));
  const bet = beton(fck), ac = acier(fyk);
  const As = T * 1e3 / ac.fyd;
  const nb = Math.max(2, Math.ceil(As / aireBarres(1, phi) - 1e-9));
  const AsProv = aireBarres(nb, phi);

  const nup = 1 - fck / 250;
  const s2 = Math.sin(theta) ** 2;
  const sigPot = NEd * 1e3 / (a * b * s2), limPot = nup * bet.fcd;
  const Apieu = Math.PI * Dp * Dp / 4;
  const sigPieu = NEd * 1e3 / (n * Apieu * s2), limPieu = 0.85 * nup * bet.fcd;

  const verifs = [];
  const ajoute = (cle, nom, sol, res, unite, ref) => verifs.push({ cle, nom, sol, res, unite, ref, taux: sol / res });
  ajoute("theta-min", "Inclinaison des bielles θ ≥ 45°", 45, theta * 180 / Math.PI, "°", "méthode des bielles");
  ajoute("theta-max", "Inclinaison des bielles θ ≤ 55°", theta * 180 / Math.PI, 55, "°", "méthode des bielles");
  ajoute("noeud-pot", "Nœud sous le poteau (CCC) : N_Ed/(a·b·sin²θ) ≤ ν'·f_cd", sigPot, limPot, "MPa", "§6.5.4(4)a");
  ajoute("noeud-pieu", "Nœud sur pieu (CCT) : N_Ed/(n·A_pieu·sin²θ) ≤ 0,85·ν'·f_cd", sigPieu, limPieu, "MPa", "§6.5.4(4)b");
  const tauxMax = verifs.reduce((m, v) => Math.max(m, v.taux), 0);

  return {
    n, e, Dp, a, b, h, debord, NEd, fck, fyk, c, phi, R, pieux, dU, aCalc, offset, bras, t, aire, Gpp, N, Rpieu, tanT, theta, H, beta, T,
    bet, ac, As, nb, AsProv, nup, sigPot, limPot, Apieu, sigPieu, limPieu, verifs, tauxMax, ok: tauxMax <= 1,
  };
}
