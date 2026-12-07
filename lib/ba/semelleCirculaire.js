// Semelle circulaire sous poteau circulaire (ou carré) centré, ferraillée par un quadrillage orthogonal :
// calculs seuls (méthode des bielles, démarche usuelle française ; NF EN 1992-1-1 §6.4.4(2), §9.8.2).
//  Diamètre D : (N_ser + poids propre)/(π·D²/4) ≤ σ_adm.  Semelle rigide : d ≥ (D − b)/4.
//  Bielles : un élément de sol à (r, φ) est relié au poteau en r·b/D (triangles semblables). La poussée horizontale
//   p·r·dr·dφ·r(1 − b/D)/d, projetée sur x et intégrée sur le demi-disque, donne l'effort dans les aciers d'une
//   direction : T = N·(D − b)/(3π·d)  (à comparer à N(B − b)/(8d) pour une semelle carrée).
//  Poinçonnement (§6.4.4(2)) : contour circulaire à a ≤ 2d du nu, réaction du sol déduite.
// Unités : kN, m ; d en mm ; σ en kPa.

import { beton, acier, aireBarres, POIDS_BA } from "./materiaux.js";

export const GAMMA_G = 1.35, GAMMA_Q = 1.5;
export const tirantCirculaire = (N, D, b, dmm) => N * (D - b) * 1000 / (3 * Math.PI * dmm);   // kN

// d = { b (poteau, m ; carré : diamètre équivalent 1,13·côté), carre (bool), G, Q (kN), sigmaAdm (kPa), h (m),
//   fck, fyk, c (mm), phi (mm) }
export function calculerSemelleCirculaire(d) {
  const { G, Q, sigmaAdm, h, fck, c, phi } = d;
  const fyk = d.fyk ?? 500, carre = !!d.carre;
  const b = carre ? d.b * 2 / Math.sqrt(Math.PI) : d.b;              // diamètre de même aire
  if (![b, G, Q, sigmaAdm, h, fck, c, phi].every(Number.isFinite) || b <= 0 || G <= 0 || Q < 0 || sigmaAdm <= 0 || h <= 0)
    return { erreur: "Vérifiez les données : dimensions, charges et contrainte admissible positives." };
  if (fck < 12 || fck > 50) return { erreur: "Classe de béton traitée : C12/15 à C50/60." };
  const pp = POIDS_BA * h;                                           // kPa
  if (pp >= sigmaAdm) return { erreur: "Le poids de la semelle dépasse la contrainte admissible." };

  const Nser = G + Q, Nu = GAMMA_G * G + GAMMA_Q * Q;
  const Dcalc = Math.sqrt(4 * Nser / (Math.PI * (sigmaAdm - pp)));
  const D = Math.max(Math.ceil(Dcalc * 20 - 1e-9) / 20, b + 0.1);
  const A = Math.PI * D * D / 4;
  const q = (Nser + pp * A) / A;
  const dU = h * 1000 - c - phi;                                    // deux lits : d moyen
  const T = tirantCirculaire(Nu, D, b, dU);
  const bet = beton(fck), ac = acier(fyk);
  const As = T * 1e3 / ac.fyd;                                       // mm² par direction
  const AsMin = 0.0013 * D * 1000 * dU;                              // minimum de dalle sur le diamètre (indicatif)
  const AsReq = Math.max(As, AsMin);
  const nb = Math.max(4, Math.ceil(AsReq / aireBarres(1, phi) - 1e-9));
  const s = D * 1000 / nb;

  // Poinçonnement : contour circulaire à a (0 < a ≤ 2d), V réduit de la réaction nette du sol dans le contour
  const qu = Nu / A;                                                 // kPa, réaction nette ELU (poids propre non compté)
  const k = Math.min(1 + Math.sqrt(200 / dU), 2);
  const rho = Math.min(0.02, AsReq / (D * 1000 * dU));
  const vmin = 0.035 * k ** 1.5 * Math.sqrt(fck);
  let pire = { taux: 0 };
  for (let i = 1; i <= 40; i++) {
    const a = 2 * dU * i / 40;                                       // mm
    const R = b * 500 + a;                                           // rayon du contour, mm
    const Aint = Math.min(A, Math.PI * (R / 1000) ** 2);
    const V = Math.max(0, Nu - qu * Aint);
    const u = 2 * Math.PI * R;
    const vEd = V * 1e3 / (u * dU);
    const vRd = Math.max(0.12 * k * (100 * rho * fck) ** (1 / 3), vmin) * 2 * dU / a;
    if (vEd / vRd > pire.taux) pire = { a, u, V, vEd, vRd, taux: vEd / vRd };
  }

  const verifs = [];
  const ajoute = (cle, nom, sol, res, unite, ref) => verifs.push({ cle, nom, sol, res, unite, ref, taux: sol / res });
  ajoute("sol", "Contrainte sous la semelle (ELS) q ≤ σ_adm", q, sigmaAdm, "kPa", "méthode admissible");
  ajoute("rigide", "Semelle rigide : (D − b)/4 ≤ d", (D - b) / 4 * 1000, dU, "mm", "méthode des bielles");
  if (pire.vRd) ajoute("poin", "Poinçonnement (contour le plus défavorable, a ≤ 2d)", pire.vEd, pire.vRd, "MPa", "§6.4.4(2) (6.51)");
  ajoute("esp", "Espacement des barres ≤ 250 mm", s, 250, "mm", "choix constructif");
  const tauxMax = verifs.reduce((m, v) => Math.max(m, v.taux), 0);

  return { b, bReel: d.b, carre, G, Q, sigmaAdm, h, fck, fyk, c, phi, Nser, Nu, Dcalc, D, A, q, pp, dU, T, As, AsMin, AsReq, nb, s,
    k, rho, vmin, pire, bet, ac, verifs, tauxMax, ok: tauxMax <= 1 };
}
