// Radier général plat (dalle sans poutres) sous une trame régulière de poteaux : panneau intérieur, calculs seuls.
//  Sol (ELS, méthode admissible) : q = (N_G + N_Q)/(l_x·l_y) + 25·h ≤ σ_adm (répartition uniforme : radier rigide).
//  Pression nette ELU vers le haut (le poids propre s'équilibre lui-même) : p_u = (1,35N_G + 1,5N_Q)/(l_x·l_y).
//  Moments : méthode des portiques simplifiée appliquée à la dalle renversée (NF EN 1992-1-1 annexe I) :
//   moment isostatique d'une travée M_0 = p_u·l_y·l_x²/8 ; travée intérieure : 0,65·M_0 au droit des poteaux,
//   0,35·M_0 en travée ; bande sur poteaux (largeur min(l_x ; l_y)/2) : 75 % du moment sur appui et 60 % du moment
//   en travée (fourchettes 60–80 % et 50–70 % du tableau I.1), bande centrale : le reste.
//   Radier renversé : aciers inférieurs (côté sol) au droit des poteaux, aciers supérieurs en travée.
//  Poinçonnement sous poteau intérieur : calculerPoinconnement avec la réaction du sol p_u déduite dans les contours.
// Unités : m, kN, kPa ; section en mm.

import { beton, acier, aireBarres } from "./materiaux.js";
import { dimensionnerFlexion } from "./section.js";
import { calculerPoinconnement } from "./poinconnement.js";

export const GAMMA_G = 1.35, GAMMA_Q = 1.5;
export const COEF = { appui: 0.65, travee: 0.35, bandeAppui: 0.75, bandeTravee: 0.6 };

// Aciers d'une bande (moment M kN·m sur une largeur w m) → mm²/m et espacement
function bande(M, w, dU, bet, ac, phi, h) {
  const Mm = M / w;                                                  // kN·m/m
  const f = dimensionnerFlexion(Mm * 1e6, 1000, dU, 0, bet, ac);
  const AsMin = Math.max(0.26 * bet.fctm / ac.fyk, 0.0013) * 1000 * dU;
  const AsReq = Math.max(f.As, AsMin);
  const sMax = Math.min(2 * h, 250);
  const s = Math.max(75, Math.min(sMax, Math.floor(aireBarres(1, phi) / AsReq * 1000 / 5) * 5));
  return { Mm, mu: f.mu, double: f.double, As: f.As, AsReq, s, AsProv: aireBarres(1, phi) * 1000 / s };
}

// d = { lx, ly (m), NG, NQ (kN, poteau intérieur), c1, c2 (poteau, mm), h (mm), sigmaAdm (kPa), fck, fyk, c (mm), phi (mm) }
export function calculerRadier(d) {
  const { lx, ly, NG, NQ, c1, c2, h, sigmaAdm, fck, c, phi } = d;
  const fyk = d.fyk ?? 500;
  if (![lx, ly, NG, NQ, c1, c2, h, sigmaAdm, fck, c, phi].every(Number.isFinite) || lx <= 0 || ly <= 0 || NG <= 0 || NQ < 0
    || c1 <= 0 || c2 <= 0 || h <= 0 || sigmaAdm <= 0 || c <= 0 || phi <= 0)
    return { erreur: "Vérifiez les données : portées, charges, poteau, épaisseur et contrainte admissible positives." };
  if (fck < 12 || fck > 50) return { erreur: "Classe de béton traitée : C12/15 à C50/60." };
  if (Math.max(lx, ly) / Math.min(lx, ly) > 2) return { erreur: "Panneaux trop allongés (rapport > 2) : la méthode des portiques ne s'applique pas." };

  const bet = beton(fck), ac = { ...acier(fyk), fyk };
  const q = (NG + NQ) / (lx * ly) + 25 * h / 1000;
  const pu = (GAMMA_G * NG + GAMMA_Q * NQ) / (lx * ly);
  const dx = h - c - phi / 2, dy = h - c - 1.5 * phi;               // x : lit extérieur
  if (dy <= 0) return { erreur: "Épaisseur insuffisante pour l'enrobage." };
  const wb = Math.min(lx, ly) / 2;

  const direction = (l, lt, dU, nom) => {
    const M0 = pu * lt * l * l / 8;
    const Ma = COEF.appui * M0, Mt = COEF.travee * M0;
    const wc = lt - wb;
    return {
      nom, l, lt, M0, Ma, Mt, dU,
      appuiBande: bande(COEF.bandeAppui * Ma, wb, dU, bet, ac, phi, h),
      appuiCentre: bande((1 - COEF.bandeAppui) * Ma, wc, dU, bet, ac, phi, h),
      traveeBande: bande(COEF.bandeTravee * Mt, wb, dU, bet, ac, phi, h),
      traveeCentre: bande((1 - COEF.bandeTravee) * Mt, wc, dU, bet, ac, phi, h),
    };
  };
  const X = direction(lx, ly, dx, "x"), Y = direction(ly, lx, dy, "y");
  for (const D of [X, Y]) for (const k of ["appuiBande", "appuiCentre", "traveeBande", "traveeCentre"])
    if (D[k].double) return { erreur: "Épaisseur insuffisante : aciers comprimés nécessaires (μ > μ_lim)." };

  const NEd = GAMMA_G * NG + GAMMA_Q * NQ;
  const poin = calculerPoinconnement({ forme: "rectangulaire", position: "interieur", c1, c2, h, dx, dy,
    Asx: X.appuiBande.AsProv, Asy: Y.appuiBande.AsProv, fck, fyk, VEd: NEd, p: pu, betaMode: "forfait", coefMax: d.coefMax ?? 0.4, phiW: d.phiW ?? 12, brins: 1 });
  if (poin.erreur) return { erreur: "Poinçonnement : " + poin.erreur };

  const verifs = [];
  const ajoute = (cle, nom, sol, res, unite, ref) => verifs.push({ cle, nom, sol, res, unite, ref, taux: sol / res });
  ajoute("sol", "Contrainte sur le sol (ELS) q ≤ σ_adm", q, sigmaAdm, "kPa", "méthode admissible, radier rigide");
  for (const D of [X, Y]) ajoute(`mu-${D.nom}`, `Sens ${D.nom} : μ ≤ μ_lim (bande sur poteaux)`, D.appuiBande.mu, 0.372, "", "§6.1");
  for (const v of poin.verifs) verifs.push({ ...v, cle: "poin-" + v.cle, nom: "Poinçonnement : " + v.nom });
  const tauxMax = verifs.reduce((m, v) => Math.max(m, v.taux), 0);

  return { lx, ly, NG, NQ, c1, c2, h, sigmaAdm, fck, fyk, c, phi, bet, q, pu, dx, dy, wb, X, Y, NEd, poin, verifs, tauxMax,
    ok: tauxMax <= 1 };
}
