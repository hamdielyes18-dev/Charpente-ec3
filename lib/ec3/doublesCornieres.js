// Assemblage articulé par doubles cornières boulonnées : âme de la solive (poutre portée) sur l'âme d'une poutre
// porteuse ou sur la semelle d'un poteau (NF EN 1993-1-8) : calculs seuls.
//  Géométrie : deux cornières à ailes égales a × t, de longueur L_c, une file verticale de n boulons dans chaque aile,
//   pince verticale e1 (haut et bas), entraxe p1 (L_c = 2e1 + (n − 1)p1), pince e2 du bord libre de l'aile à la file,
//   gramme g = a − e2 (distance du talon à la file).
//  Côté solive : boulons en double cisaillement, groupe excentré de z = g (file côté solive / face du support) :
//   effort du boulon le plus sollicité F = √((V/n)² + (V·z·y_max/Σy²)²) (§3.12 et méthode élastique) ;
//   résistance par boulon : min(2·F_v,Rd ; F_b,Rd dans l'âme de la solive ; 2·F_b,Rd dans les cornières).
//  Côté support : chaque cornière transmet V/2 à n boulons en simple cisaillement (excentricité négligée, usuel) ;
//   min(F_v,Rd ; F_b,Rd cornière ; F_b,Rd paroi du support).
//  F_v,Rd = α_v·f_ub·A_s/γ_M2 ; F_b,Rd = k1·α_b·f_u·d·t/γ_M2 (tableau 3.4) avec, pour la paroi considérée,
//   α_b = min(e1/(3d0) ou p1/(3d0) − 1/4 ; f_ub/f_u ; 1), k1 = min(2,8e2/d0 − 1,7 ; 2,5) (rive) ou 2,5 (intérieur).
//  Cornières : cisaillement de la section brute 2·L_c·t·f_y/(√3·γ_M0) (§6.2.6 EN 1993-1-1), section nette
//   2·(L_c − n·d0)·t·f_u/(√3·γ_M2), cisaillement de bloc (§3.10.2 (3.10), effort excentré :
//   V_eff,2 = 0,5·f_u·A_nt/γ_M2 + f_y·A_nv/(√3·γ_M0)), flexion des ailes côté support sous M = (V/2)·z (élastique).
//  Âme de la solive : cisaillement au droit de l'attache h_w·t_w·f_y/(√3·γ_M0) et pression diamétrale (ci-dessus).
//  Dispositions (§3.5, tableau 3.3) : e1, e2 ≥ 1,2d0, p1 ≥ 2,2d0 ; L_c ≤ hauteur droite de l'âme de la solive ;
//   L_c ≥ 0,6·h de la solive recommandé (maintien en torsion, recommandation usuelle).
// Unités : mm, MPa, kN.

import { IPE, HE } from "./profils.js";
import { GM0, GM2 } from "./commun.js";
import { BOULONS, FUB, ALPHA_V } from "./assemblage.js";

const S3 = Math.sqrt(3);
export const PROFILS_SOLIVE = [...IPE, ...HE];

function pressionDiam({ d, d0, t, fu, fub, e1, p1, e2, interieurTransversal }) {
  const ab = Math.min(e1 !== null ? e1 / (3 * d0) : Infinity, p1 !== null ? p1 / (3 * d0) - 0.25 : Infinity, fub / fu, 1);
  const k1 = interieurTransversal ? 2.5 : Math.min(2.8 * e2 / d0 - 1.7, 2.5);
  return { ab, k1, F: Math.max(k1, 0) * ab * fu * d * t / GM2 / 1e3 };
}

// x = { V (kN), solive (nom), support: "poutre" | "poteau", tSupport (mm, âme de la poutre ou semelle du poteau),
//   fuSupport, a, t (cornière, mm), n, p1, e1, e2 (mm), dB (diamètre), classe, fy, fu (cornières et solive) }
export function calculerDoublesCornieres(x) {
  const p = PROFILS_SOLIVE.find(q => q.n === x.solive);
  const bo = BOULONS[x.dB], fub = FUB[x.classe], av = ALPHA_V[x.classe];
  if (!p) return { erreur: "Profilé de solive inconnu." };
  if (!bo || !fub) return { erreur: "Diamètre ou classe de boulon inconnu." };
  const { V, tSupport, a, t, n, p1, e1, e2, fy, fu } = x;
  const fuS = x.fuSupport ?? fu;
  if (![V, tSupport, a, t, n, p1, e1, e2, fy, fu, fuS].every(Number.isFinite) || V <= 0 || tSupport <= 0 || a <= 0 || t <= 0 || !Number.isInteger(n) || n < 1
    || e1 <= 0 || e2 <= 0 || (n > 1 && p1 <= 0))
    return { erreur: "Vérifiez les données : effort, épaisseurs, pinces positifs ; nombre entier de boulons ≥ 1." };
  const d = bo.d, As = bo.As, d0 = d <= 24 ? d + 2 : d + 3;
  const g = a - e2;
  if (g <= t + d0 / 2) return { erreur: "Pince e2 trop grande : la file de boulons tombe dans le congé de la cornière (g = a − e2 ≤ t + d0/2)." };
  const Lc = 2 * e1 + (n - 1) * p1;
  const hw = p.h - 2 * p.tf - 2 * p.r;                                  // hauteur droite de l'âme

  // Côté solive : groupe excentré, double cisaillement
  const z = g;
  const ys = Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * p1);
  const Sy2 = ys.reduce((s, y) => s + y * y, 0), ymax = (n - 1) / 2 * p1;
  const Fv1 = V / n, Fh1 = n > 1 ? V * z * ymax / Sy2 : 0;
  const FsEd = Math.hypot(Fv1, Fh1);
  const Fv = av * fub * As / GM2 / 1e3;                                   // par plan de cisaillement
  // âme de la solive : boulons loin des bords (pas de pince vers le haut de l'âme supposée), intérieurs
  const bAme = pressionDiam({ d, d0, t: p.tw, fu, fub, e1: null, p1: n > 1 ? p1 : null, e2: null, interieurTransversal: true });
  // cornières, aile côté solive : pince e1 (bord haut et bas) et e2 (bord libre)
  const bCor = pressionDiam({ d, d0, t, fu, fub, e1, p1: n > 1 ? p1 : null, e2, interieurTransversal: false });
  const FsRd = Math.min(2 * Fv, bAme.F === 0 ? Infinity : bAme.F, 2 * bCor.F);

  // Côté support : simple cisaillement, V/2 par cornière
  const FpEd = V / 2 / n;
  const bSup = pressionDiam({ d, d0, t: tSupport, fu: fuS, fub, e1: null, p1: n > 1 ? p1 : null, e2: null, interieurTransversal: true });
  const FpRd = Math.min(Fv, bCor.F, bSup.F);

  // Cornières
  const VplG = 2 * Lc * t * fy / S3 / GM0 / 1e3;
  const VuN = 2 * (Lc - n * d0) * t * fu / S3 / GM2 / 1e3;
  const Ant = t * (e2 - d0 / 2), Anv = t * (Lc - e1 - (n - 0.5) * d0);
  const Vbloc = 2 * (0.5 * fu * Ant / GM2 + fy * Anv / S3 / GM0) / 1e3;
  const Mcor = V / 2 * z / 1e3;                                         // kN·m par cornière
  const MelRd = t * Lc * Lc / 6 * fy / GM0 / 1e6;

  // Âme de la solive
  const VplAme = hw * p.tw * fy / S3 / GM0 / 1e3;

  const verifs = [];
  const ajoute = (cle, nom, sol, res, unite, ref) => verifs.push({ cle, nom, sol, res, unite, ref, taux: sol / res });
  ajoute("bs", "Boulons côté solive (double cisaillement, groupe excentré)", FsEd, FsRd, "kN", "EN 1993-1-8 tableau 3.4, §3.12");
  ajoute("bp", "Boulons côté support (simple cisaillement)", FpEd, FpRd, "kN", "tableau 3.4");
  ajoute("vg", "Cornières : cisaillement de la section brute", V, VplG, "kN", "EN 1993-1-1 §6.2.6");
  ajoute("vn", "Cornières : cisaillement de la section nette", V, VuN, "kN", "§6.2.6, section nette");
  ajoute("bloc", "Cornières : cisaillement de bloc", V, Vbloc, "kN", "EN 1993-1-8 §3.10.2 (3.10)");
  ajoute("m", "Cornières : flexion sous (V/2)·z", Mcor, MelRd, "kN·m", "élastique, W = t·Lc²/6");
  ajoute("ame", "Âme de la solive : cisaillement au droit de l'attache", V, VplAme, "kN", "EN 1993-1-1 §6.2.6");
  ajoute("lc", "Longueur des cornières ≤ hauteur droite de l'âme", Lc, hw, "mm", "géométrie");
  const disp = [
    ["e1 ≥ 1,2·d0", e1 >= 1.2 * d0], ["e2 ≥ 1,2·d0", e2 >= 1.2 * d0], ["p1 ≥ 2,2·d0", n === 1 || p1 >= 2.2 * d0],
    ["p1 ≤ min(14t ; 200 mm)", n === 1 || p1 <= Math.min(14 * t, 200)], ["L_c ≥ 0,6·h (maintien en torsion, recommandé)", Lc >= 0.6 * p.h],
  ];
  const tauxMax = Math.max(...verifs.map(v => v.taux));
  return { V, p, support: x.support ?? "poutre", tSupport, fuS, a, t, n, p1, e1, e2, g, z, d, d0, As, fub, av, classe: x.classe, fy, fu, Lc, hw, ys, Sy2, ymax,
    Fv1, Fh1, FsEd, Fv, bAme, bCor, bSup, FsRd, FpEd, FpRd, VplG, VuN, Ant, Anv, Vbloc, Mcor, MelRd, VplAme, verifs, disp, tauxMax,
    ok: tauxMax <= 1 && disp.slice(0, 4).every(([, ok]) => ok) };
}
