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
// Non traité (cahier des charges, point ouvert 1) : interaction N–M (§6.3.3), conditions d'encastrement.

import { GM0, GM1, ALPHA, geo, courbeFl, chiFl, valide } from "./commun.js";

// Classes de section (EN 1993-1-1 Tab. 5.2) pour un profilé entièrement comprimé.
export function classesSection(p, fy) {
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

// d = { profil, fy, N (kN), Lcry (m), Lcrz (m) }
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
  const tauxMax = Math.max(...verifs.map(v => v.taux));
  const classe4 = classes.classe === 4;

  return {
    profil: p, fy, N, Ly, Lz, A, g, Iz, iy, iz, eps, lam1,
    cY, cZ, lamY, lamZ, chiY, chiZ, chi, NcRd, NbRdY, NbRdZ, NbRd,
    classes, classe4, verifs, tauxMax, ok: tauxMax <= 1 && !classe4,
  };
}
