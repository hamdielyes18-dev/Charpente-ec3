// Module Poteau (EN 1993-1-1) : calculs seuls, sans affichage.
// Compression centrée, flambement par flexion autour des axes y-y et z-z (§6.3.1),
// classes de section en compression (Tab. 5.2). Formules reprises du script d'origine.
//
// Écarts volontaires avec le script d'origine :
// - UPN : débord de semelle c = b − tw − r (semelle d'un seul côté de l'âme). L'ancien script
//   prenait (b − tw − 2r)/2 comme pour un profilé en I, ce qui sous-estimait c/t.
// - Classe 4 : le verdict n'est plus « satisfait ». Le calcul avec la section brute n'est pas valable
//   (largeurs efficaces EN 1993-1-5 non traitées) ; l'ancien script affichait une vérification satisfaite.
//
// Interaction flexion + compression (N–M) : voir calculerInteraction plus bas (annexe B, méthode 2).
// Conditions d'appui : longueurs de flambement théoriques L_cr = K·L (cas d'Euler), voir longueurFlambement.

import { E, G, GM0, GM1, ALPHA, geo, courbeFl, chiFl, courbeLT, chiLTProfil, valide } from "./commun.js";
import { classesTube } from "./tubes.js";

// ============ CONDITIONS D'APPUI ET LONGUEURS DE FLAMBEMENT ============
// Cas d'Euler d'une barre isolée de longueur L, par plan de flambement. Les valeurs sont théoriques (encastrement
// parfait) ; un encastrement réel n'est jamais parfaitement rigide : les valeurs pratiques recommandées sont plus
// élevées (par ex. 0,85 au lieu de 0,7, 0,65 au lieu de 0,5, 2,1 au lieu de 2), à justifier par le projeteur.
export const PIEDS = { articule: "Articulé", encastre: "Encastré" };
export const TETES = {
  articulee: "Articulée (maintenue latéralement)",
  encastree: "Encastrée (maintenue latéralement)",
  guidee: "Encastrée, déplacement libre (rotation bloquée)",
  libre: "Libre",
};
const K_EULER = {
  "articule-articulee": 1.0, "encastre-articulee": 0.699, "articule-encastree": 0.699, "encastre-encastree": 0.5,
  "encastre-guidee": 1.0, "articule-guidee": 2.0, "encastre-libre": 2.0,
};
// Renvoie { K, deplacable } ou { erreur } (mécanisme : pied articulé et tête libre).
export function longueurFlambement(pied, tete) {
  const K = K_EULER[`${pied}-${tete}`];
  if (K === undefined) return { erreur: "Poteau instable (mécanisme) : un pied articulé exige une tête maintenue ou encastrée." };
  return { K, deplacable: tete === "libre" || tete === "guidee" };
}

// Classes de section (EN 1993-1-1 Tab. 5.2) pour un profilé entièrement comprimé.
export function classesSection(p, fy) {
  if (p.t === "TUBE") return classesTube(p, fy);
  const eps = Math.sqrt(235 / fy);
  const cf = p.t === "UPN" ? p.b - p.tw - p.r : (p.b - p.tw - 2 * p.r) / 2;  // semelle en console
  const cw = p.h - 2 * p.tf - 2 * p.r;                                       // âme interne comprimée
  const classe = (r, [l1, l2, l3]) => r <= l1 ? 1 : r <= l2 ? 2 : r <= l3 ? 3 : 4;
  const semelle = { c: cf, rapport: cf / p.tf, limites: [9 * eps, 10 * eps, 14 * eps] };
  const ame = { c: cw, rapport: cw / p.tw, limites: [33 * eps, 38 * eps, 42 * eps] };
  semelle.classe = classe(semelle.rapport, semelle.limites);
  ame.classe = classe(ame.rapport, ame.limites);
  return { eps, semelle, ame, classe: Math.max(semelle.classe, ame.classe) };
}

// ============ INTERACTION N–M (EN 1993-1-1 §6.2.9, §6.3.3 et annexe B) ============

// Rapport ψ des moments d'extrémité d'un diagramme linéaire : ψ = M_autre / M_max (|ψ| ≤ 1).
// Mêmes signes → courbure simple (ψ = +1 pour un moment uniforme) ; signes opposés → courbure double.
export function psiMoments(Mtete, Mpied) {
  const [Mmax, Mautre] = Math.abs(Mtete) >= Math.abs(Mpied) ? [Mtete, Mpied] : [Mpied, Mtete];
  return Mmax === 0 ? 1 : Mautre / Mmax;
}

// Facteur de moment uniforme équivalent, tableau B.3, diagramme linéaire : Cm = 0,6 + 0,4ψ ≥ 0,4
export const cmLineaire = psi => Math.max(0.4, 0.6 + 0.4 * psi);

// Facteur C1 du moment critique pour un diagramme linéaire (k = 1, k_w = 1) : valeurs tabulées du document NCCI SN003
// (tableau 3.1), interpolées linéairement. L'EN 1993-1-1 ne donne pas C1. L'ancienne formule de l'ENV 1993-1-1,
// C1 = 1,88 − 1,40ψ + 0,52ψ² ≤ 2,70, surestime C1 pour ψ ≤ 0 (1,88 au lieu de 1,77 à ψ = 0 ; 2,70 au lieu de 2,33 à
// ψ = −0,5), donc M_cr : elle n'est plus utilisée. On retient le minimum des deux (prudent).
export const C1_SN003 = [[-1, 2.55], [-0.75, 2.57], [-0.5, 2.33], [-0.25, 2.05], [0, 1.77], [0.25, 1.52], [0.5, 1.31], [0.75, 1.14], [1, 1.0]];
export const c1Lineaire = psi => {
  const x = Math.max(-1, Math.min(1, psi));
  let i = 0;
  while (i < C1_SN003.length - 2 && x > C1_SN003[i + 1][0]) i++;
  const [x0, y0] = C1_SN003[i], [x1, y1] = C1_SN003[i + 1];
  const tab = y0 + (y1 - y0) * (x - x0) / (x1 - x0);
  return Math.min(tab, 1.88 - 1.40 * x + 0.52 * x * x, 2.70);
};

// Modules de flexion (mm³). Wpl,z n'est pas dans la bibliothèque : formule sans congés (≈ 1 % sous le catalogue).
export function modules(p, Iz) {
  if (p.t === "TUBE") return { Wply: p.Wpl * 1e3, Wely: p.Wel * 1e3, Wplz: p.Wplz * 1e3, Welz: p.Welz * 1e3 };
  return {
    Wply: p.Wpl * 1e3,
    Wely: p.Iy * 1e4 / (p.h / 2),
    Wplz: p.tf * p.b ** 2 / 2 + (p.h - 2 * p.tf) * p.tw ** 2 / 4,
    Welz: Iz / (p.b / 2),
  };
}

// Interaction N–M. base : résultats de flambement ; m = { MyTete, MyPied, MzTete, MzPied (kN·m),
// LLT (m), deplacableY, deplacableZ, sensibleDeversement }
export function calculerInteraction(base, m) {
  const { profil: p, fy, N, A, g, Iz, lamY, lamZ, chiY, chiZ, classes } = base;
  if (p.t === "UPN") return { erreur: "Interaction N–M non traitée pour les profilés en U (sections non symétriques)." };
  if (classes.classe === 4) return { erreur: "Section de classe 4 : interaction N–M non traitée (largeurs efficaces EN 1993-1-5)." };
  const LLT = m.LLT;
  if (!valide(m.MyTete, m.MyPied, m.MzTete, m.MzPied, LLT) || LLT <= 0)
    return { erreur: "Vérifiez les moments et la longueur entre maintiens au déversement (> 0)." };

  const tube = p.t === "TUBE";
  const plastique = classes.classe <= 2;               // classes 1 et 2 : modules plastiques ; classe 3 : élastiques
  const W = modules(p, Iz);
  const Wy = plastique ? W.Wply : W.Wely, Wz = plastique ? W.Wplz : W.Welz;
  const NRk = A * fy;                                   // N
  const MyRk = Wy * fy, MzRk = Wz * fy;                 // N·mm
  const NEd = N * 1e3;
  const MyEd = Math.max(Math.abs(m.MyTete), Math.abs(m.MyPied)) * 1e6;   // N·mm
  const MzEd = Math.max(Math.abs(m.MzTete), Math.abs(m.MzPied)) * 1e6;

  // Facteurs de moment uniforme équivalent (tableau B.3) ; mode à nœuds déplaçables : Cm = 0,9
  const psiY = psiMoments(m.MyTete, m.MyPied), psiZ = psiMoments(m.MzTete, m.MzPied);
  const Cmy = m.deplacableY ? 0.9 : cmLineaire(psiY);
  const Cmz = m.deplacableZ ? 0.9 : cmLineaire(psiZ);
  const CmLT = cmLineaire(psiY);

  // Déversement (§6.3.2.2 et 6.3.2.3), moment critique avec C1 du diagramme linéaire
  let LT = { chi: 1, C1: null, Mcr: null, lam: null, courbe: null };
  // Sections creuses fermées : non sensibles à la déformation de torsion (tableau B.1)
  const sensible = !!m.sensibleDeversement && !tube;
  if (sensible) {
    const C1 = c1Lineaire(psiY), L = LLT * 1000;
    const Mcr = C1 * Math.PI ** 2 * E * g.Iz / L ** 2 *
      Math.sqrt(g.Iw / g.Iz + L ** 2 * G * g.It / (Math.PI ** 2 * E * g.Iz));
    const lam = Math.sqrt(MyRk / Mcr), courbe = courbeLT(p);
    LT = { chi: chiLTProfil(p, lam, courbe), C1, Mcr, lam, courbe };
  }

  // Facteurs d'interaction k (tableau B.1 ; kzy du tableau B.2 si l'élément est sensible au déversement)
  const ny = NEd / (chiY * NRk / GM1), nz = NEd / (chiZ * NRk / GM1);
  let kyy, kzz, kyz, kzy;
  if (plastique) {
    kyy = Cmy * Math.min(1 + (lamY - 0.2) * ny, 1 + 0.8 * ny);
    kzz = tube
      ? Cmz * Math.min(1 + (lamZ - 0.2) * nz, 1 + 0.8 * nz)            // sections creuses (tableau B.1) ; tube rond : même forme que k_yy par symétrie
      : Cmz * Math.min(1 + (2 * lamZ - 0.6) * nz, 1 + 1.4 * nz);
    kyz = 0.6 * kzz;
    kzy = 0.6 * kyy;
  } else {
    kyy = Cmy * Math.min(1 + 0.6 * lamY * ny, 1 + 0.6 * ny);
    kzz = Cmz * Math.min(1 + 0.6 * lamZ * nz, 1 + 0.6 * nz);
    kyz = kzz;
    kzy = 0.8 * kyy;
  }
  if (sensible) {
    const c = plastique ? 0.1 : 0.05;
    kzy = Math.max(1 - c * lamZ * nz / (CmLT - 0.25), 1 - c * nz / (CmLT - 0.25));
    if (plastique && lamZ < 0.4) kzy = Math.min(0.6 + lamZ, 1 - 0.1 * lamZ * nz / (CmLT - 0.25));
  }

  // Éléments : éq. (6.61) et (6.62)
  const termeN_y = ny, termeN_z = nz;
  const termeMy = MyEd / (LT.chi * MyRk / GM1), termeMz = MzEd / (MzRk / GM1);
  const eq661 = termeN_y + kyy * termeMy + kyz * termeMz;
  const eq662 = termeN_z + kzy * termeMy + kzz * termeMz;

  // Section (§6.2.9), moments maximaux supposés simultanés (côté sécurité)
  let section;
  if (plastique) {
    const n = NEd / (NRk / GM0);
    const Mply = W.Wply * fy / GM0, Mplz = W.Wplz * fy / GM0;
    let a, MNy, MNz, alpha, beta;
    if (tube && p.forme === "rond") {
      // Tube rond : M_N = M_pl·(1 − n), prudent ; α = β = 2 (§6.2.9.1(6))
      a = null; MNy = Mply * (1 - n); MNz = Mplz * (1 - n); alpha = beta = 2;
    } else if (tube) {
      // Tube rectangulaire : éq. (6.39) et (6.40), α = β = 1,66/(1 − 1,13n²) ≤ 6
      const t = p.ep, aw = Math.min((A - 2 * p.b * t) / A, 0.5), af = Math.min((A - 2 * p.h * t) / A, 0.5);
      a = aw; MNy = Math.min(Mply * (1 - n) / (1 - 0.5 * aw), Mply); MNz = Math.min(Mplz * (1 - n) / (1 - 0.5 * af), Mplz);
      alpha = beta = n >= 1 / Math.sqrt(1.13) ? 6 : Math.min(1.66 / (1 - 1.13 * n * n), 6);
    } else {
      a = Math.min((A - 2 * p.b * p.tf) / A, 0.5);
      MNy = Math.min(Mply * (1 - n) / (1 - 0.5 * a), Mply);
      MNz = n <= a ? Mplz : Mplz * (1 - ((n - a) / (1 - a)) ** 2);
      alpha = 2; beta = Math.max(5 * n, 1);
    }
    const taux = n >= 1 ? n : (MyEd / MNy) ** alpha + (MzEd / MNz) ** beta;
    section = { methode: "plastique", n, a, MNy, MNz, alpha, beta, taux };
  } else {
    const sigma = NEd / A + MyEd / W.Wely + MzEd / W.Welz;
    section = { methode: "élastique", sigma, taux: sigma / (fy / GM0) };
  }

  return {
    plastique, W, Wy, Wz, NRk, MyRk, MzRk, MyEd, MzEd, LLT,
    psiY, psiZ, Cmy, Cmz, CmLT, LT, ny, nz, kyy, kzz, kyz, kzy,
    termeMy, termeMz, eq661, eq662, section,
    sensibleDeversement: sensible, tube, deplacableY: !!m.deplacableY, deplacableZ: !!m.deplacableZ,
  };
}

// d = { profil, fy, N (kN), Lcry (m), Lcrz (m), moments? = { MyTete, MyPied, MzTete, MzPied, LLT, ... } }
// Sans moment (ou tous nuls), le calcul est celui de la compression centrée seule.
export function calculerPoteau(d) {
  const p = d.profil, fy = d.fy, N = d.N, Ly = d.Lcry, Lz = d.Lcrz;
  if (!p) return { erreur: "Profilé inconnu." };
  if (!valide(N, Ly, Lz, fy) || Ly <= 0 || Lz <= 0 || N < 0)
    return { erreur: "Vérifiez les données (longueurs positives, effort ≥ 0)." };

  const A = p.A * 100;                         // mm²
  const g = geo(p);
  const Iy = p.Iy * 1e4, Iz = g.Iz;            // mm⁴
  const iy = Math.sqrt(Iy / A), iz = Math.sqrt(Iz / A);   // mm
  const eps = Math.sqrt(235 / fy);
  const lam1 = 93.9 * eps;

  const cY = courbeFl(p, "y"), cZ = courbeFl(p, "z");
  const lamY = (Ly * 1000 / iy) / lam1, lamZ = (Lz * 1000 / iz) / lam1;
  const chiY = chiFl(lamY, ALPHA[cY]), chiZ = chiFl(lamZ, ALPHA[cZ]);
  const chi = Math.min(chiY, chiZ);
  const NcRd = A * fy / GM0 / 1000;            // kN
  const NbRdY = chiY * A * fy / GM1 / 1000, NbRdZ = chiZ * A * fy / GM1 / 1000;
  const NbRd = chi * A * fy / GM1 / 1000;      // kN

  const classes = classesSection(p, fy);
  const verifs = [
    { cle: "section", nom: "Compression (section)", res: NcRd, symR: "N_c,Rd" },
    { cle: "y", nom: "Flambement (axe y-y)", res: NbRdY, chi: chiY, symR: "χ_y" },
    { cle: "z", nom: "Flambement (axe z-z)", res: NbRdZ, chi: chiZ, symR: "χ_z" },
    { cle: "retenu", nom: "Flambement retenu", res: NbRd, symR: "N_b,Rd" },
  ].map(v => ({ ...v, taux: N / v.res }));
  const classe4 = classes.classe === 4;
  const base = {
    profil: p, fy, N, Ly, Lz, A, g, Iz, iy, iz, eps, lam1,
    cY, cZ, lamY, lamZ, chiY, chiZ, chi, NcRd, NbRdY, NbRdZ, NbRd, classes, classe4,
  };

  // Interaction N–M si au moins un moment est saisi
  const m = d.moments;
  const avecMoments = !!m && [m.MyTete, m.MyPied, m.MzTete, m.MzPied].some(x => x !== 0);
  let interaction = null;
  if (avecMoments) {
    interaction = calculerInteraction(base, m);
    if (interaction.erreur && !classe4) return { erreur: interaction.erreur };
    if (!interaction.erreur) verifs.push(
      { cle: "section-nm", nom: "Section N + M (§6.2.9)", taux: interaction.section.taux },
      { cle: "eq661", nom: "Interaction éq. (6.61)", taux: interaction.eq661 },
      { cle: "eq662", nom: "Interaction éq. (6.62)", taux: interaction.eq662 });
  }

  const tauxMax = Math.max(...verifs.map(v => v.taux));
  return { ...base, avecMoments, interaction, verifs, tauxMax, ok: tauxMax <= 1 && !classe4 };
}
