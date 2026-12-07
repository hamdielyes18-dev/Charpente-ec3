// Ancrages et recouvrements des armatures (NF EN 1992-1-1 §8.3, §8.4, §8.7 ; AN française : α_ct = 1).
//  f_bd = 2,25·η1·η2·f_ctd (8.2), f_ctd = α_ct·f_ctk,0,05/γ_c, f_ctk,0,05 = 0,7·f_ctm ;
//  l_b,rqd = (φ/4)·σ_sd/f_bd (8.3) ;
//  l_bd = α1·α2·α3·α4·α5·l_b,rqd ≥ l_b,min (8.4), α2·α3·α5 ≥ 0,7 (8.5) ; coefficients du tableau 8.2 ;
//  l_0 = α1·α2·α3·α5·α6·l_b,rqd ≥ l_0,min (8.10), α6 = √(ρ1/25) borné à [1 ; 1,5] (8.11) ;
//  mandrin : φ_m,min = 4φ (φ ≤ 16) ou 7φ (tableau 8.1N) et non-écrasement du béton (8.1) : φ_m ≥ F_bt·(1/a_b + 1/(2φ))/f_cd.
// Unités : mm, MPa, kN.

import { beton, acier, aireBarres, GAMMA_C, ALPHA_CT } from "./materiaux.js";

const borne = (v, a, b) => Math.min(b, Math.max(a, v));

// Contrainte d'adhérence ultime
export function fbd(phi, fck, bonne = true) {
  const fctd = ALPHA_CT * 0.7 * beton(fck).fctm / GAMMA_C;
  const eta1 = bonne ? 1 : 0.7, eta2 = phi > 32 ? (132 - phi) / 100 : 1;
  return { fctd, eta1, eta2, fbd: 2.25 * eta1 * eta2 * fctd };
}

// Coefficients α du tableau 8.2.
// o = { forme: "droite" | "courbe" (crochet, coude, boucle), traction (bool), phi, a (espacement libre entre barres),
//   c (enrobage dessous/dessus), c1 (enrobage latéral), K (0,1 / 0,05 / 0), sumAst, sumAstMin, As (barre), soudee (bool), p (MPa) }
export function coefficients(o) {
  const { forme, traction, phi } = o;
  const courbe = forme === "courbe";
  const cd = courbe ? Math.min(o.a / 2, o.c1) : Math.min(o.a / 2, o.c1, o.c);
  const a1 = traction && courbe && cd > 3 * phi ? 0.7 : 1;
  const a2 = traction ? borne(1 - 0.15 * (cd - (courbe ? 3 : 1) * phi) / phi, 0.7, 1) : 1;
  const lambda = o.As > 0 ? Math.max(0, ((o.sumAst ?? 0) - (o.sumAstMin ?? 0)) / o.As) : 0;
  const a3 = traction ? borne(1 - (o.K ?? 0) * lambda, 0.7, 1) : 1;
  const a4 = o.soudee ? 0.7 : 1;
  const a5 = traction ? borne(1 - 0.04 * (o.p ?? 0), 0.7, 1) : 1;
  const a235 = Math.max(0.7, a2 * a3 * a5);
  return { cd, a1, a2, lambda, a3, a4, a5, a235 };
}

// d = { phi, fck, fyk, bonne (adhérence), traction, forme, sigma: null (= f_yd) ou MPa, a, c, c1, K, sumAst, sumAstMin,
//   soudee, p, rho1 (% de barres recouvertes dans la section, recouvrement), ab (mm, mandrin ; facultatif) }
export function calculerAncrage(d) {
  const { phi, fck } = d;
  const fyk = d.fyk ?? 500, traction = d.traction ?? true, forme = d.forme ?? "droite";
  if (![phi, fck, d.a, d.c, d.c1].every(Number.isFinite) || phi <= 0 || d.a < 0 || d.c < 0 || d.c1 < 0)
    return { erreur: "Vérifiez le diamètre, les enrobages et l'espacement (positifs)." };
  if (fck < 12 || fck > 50) return { erreur: "Classe de béton traitée : C12/15 à C50/60." };
  if (phi > 40) return { erreur: "Diamètre traité : 40 mm au plus (§8.8 pour les gros diamètres)." };
  const ac = acier(fyk), bet = beton(fck);
  const sigma = Number.isFinite(d.sigma) && d.sigma > 0 ? Math.min(d.sigma, ac.fyd) : ac.fyd;
  const As = aireBarres(1, phi);
  const adh = fbd(phi, fck, d.bonne ?? true);
  const lbrqd = phi / 4 * sigma / adh.fbd;
  const co = coefficients({ ...d, forme, traction, phi, As });

  // Ancrage (8.4) ; α4 (barre transversale soudée) cumulable
  const lbmin = Math.max((traction ? 0.3 : 0.6) * lbrqd, 10 * phi, 100);
  const prodAnc = co.a1 * co.a235 * co.a4;
  const lbdCalc = prodAnc * lbrqd, lbd = Math.max(lbdCalc, lbmin);
  // Recouvrement (8.10) : α4 sans objet ; α6
  const rho1 = d.rho1 ?? 100;
  const a6 = borne(Math.sqrt(rho1 / 25), 1, 1.5);
  const l0min = Math.max(0.3 * a6 * lbrqd, 15 * phi, 200);
  const l0Calc = co.a1 * co.a235 * a6 * lbrqd, l0 = Math.max(l0Calc, l0min);

  // Mandrin de cintrage (barres courbées)
  const phimMin = phi <= 16 ? 4 * phi : 7 * phi;
  const ab = Number.isFinite(d.ab) && d.ab > 0 ? d.ab : Math.min((d.a + phi) / 2, d.c1 + phi / 2);
  const Fbt = As * sigma;                                            // N, effort total dans la barre (prudent)
  const phimEcrasement = Fbt * (1 / ab + 1 / (2 * phi)) / bet.fcd;
  const phimReq = Math.max(phimMin, phimEcrasement);

  return {
    phi, fck, fyk, traction, forme, sigma, As, ac, bet, ...adh, lbrqd, ...co, lbmin, prodAnc, lbdCalc, lbd,
    rho1, a6, l0min, l0Calc, l0, phimMin, ab, Fbt, phimEcrasement, phimReq,
    lbEq: forme === "courbe" ? co.a1 * lbrqd : null,                  // longueur équivalente simplifiée (§8.4.4(2))
  };
}
