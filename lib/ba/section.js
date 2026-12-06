// Section rectangulaire en béton armé (NF EN 1992-1-1) : flexion simple à l'ELU, section fissurée à l'ELS,
// ouverture des fissures. Calculs seuls, unités N, mm, MPa (moments en N·mm).

import { ES, EPS_CU3, LAMBDA, ETA } from "./materiaux.js";

// Limite sans armatures comprimées : allongement des aciers tendus ≥ ε_yd (palier atteint), soit
// α_lim = ε_cu3/(ε_cu3 + ε_yd) et μ_lim = λ·α_lim·(1 − λ·α_lim/2).
export function limite(acier) {
  const alpha = EPS_CU3 / (EPS_CU3 + acier.epsYd);
  return { alpha, mu: LAMBDA * alpha * (1 - LAMBDA * alpha / 2) };
}

// Dimensionnement en flexion simple : M (N·mm, ≥ 0), b, d, d2 (mm). Diagramme rectangulaire (λ = 0,8, η = 1).
// Renvoie As (tendus), As2 (comprimés, nulle si μ ≤ μ_lim), μ, α, z.
export function dimensionnerFlexion(M, b, d, d2, bet, ac) {
  const fcd = ETA * bet.fcd;
  const mu = M / (b * d * d * fcd);
  const lim = limite(ac);
  if (mu <= lim.mu) {
    const alpha = (1 - Math.sqrt(1 - 2 * mu)) / LAMBDA;      // = 1,25(1 − √(1 − 2μ))
    const z = d * (1 - LAMBDA * alpha / 2);
    return { mu, alpha, z, As: M / (z * ac.fyd), As2: 0, sigma2: 0, lim, double: false };
  }
  // Armatures comprimées : le béton reprend M_lim, le complément par le couple A_s2 / A_s
  const alpha = lim.alpha, x = alpha * d, z = d * (1 - LAMBDA * alpha / 2);
  const Mlim = lim.mu * b * d * d * fcd;
  const eps2 = EPS_CU3 * (x - d2) / x;
  const sigma2 = Math.min(ES * eps2, ac.fyd);
  if (!(sigma2 > 0)) return { erreur: "Armatures comprimées trop éloignées de la fibre comprimée (d₂ ≥ x) : augmenter la hauteur." };
  const As2 = (M - Mlim) / ((d - d2) * sigma2);
  const As = Mlim / (z * ac.fyd) + As2 * sigma2 / ac.fyd;
  return { mu, alpha, z, As, As2, sigma2, Mlim, lim, double: true };
}

// Moment résistant d'une section armée (As tendus à d, As2 comprimés à d2) : équilibre par dichotomie sur x,
// contraintes des aciers selon leur déformation (palier horizontal), diagramme rectangulaire du béton.
export function momentResistant(As, As2, b, d, d2, bet, ac) {
  const fcd = ETA * bet.fcd;
  const sig = eps => Math.max(-ac.fyd, Math.min(ac.fyd, ES * eps));
  const efforts = x => {
    const Fc = LAMBDA * x * b * fcd;
    const s2 = As2 > 0 ? sig(EPS_CU3 * (x - d2) / x) : 0;     // positif en compression
    const s1 = sig(EPS_CU3 * (d - x) / x);                    // positif en traction
    return { Fc, s1, s2, resid: Fc + As2 * s2 - As * s1 };
  };
  let lo = 1e-6 * d, hi = d / LAMBDA;
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2;
    if (efforts(mid).resid > 0) hi = mid; else lo = mid;
  }
  const x = (lo + hi) / 2, e = efforts(x);
  return { x, sigmaS: e.s1, sigmaS2: e.s2, MRd: e.Fc * (d - LAMBDA * x / 2) + As2 * e.s2 * (d - d2) };
}

// Section fissurée élastique (béton tendu négligé), coefficient d'équivalence αe.
export function sectionFissuree(As, As2, b, d, d2, ae) {
  // b·x²/2 + αe·As2·(x − d2) − αe·As·(d − x) = 0
  const A = b / 2, B = ae * (As + As2), C = -ae * (As * d + As2 * d2);
  const x = (-B + Math.sqrt(B * B - 4 * A * C)) / (2 * A);
  const I = b * x ** 3 / 3 + ae * As2 * (x - d2) ** 2 + ae * As * (d - x) ** 2;
  return { x, I };
}

// Contraintes de service sous M (N·mm, ≥ 0) : béton comprimé et aciers tendus
export function contraintesELS(M, As, As2, b, d, d2, ae) {
  const { x, I } = sectionFissuree(As, As2, b, d, d2, ae);
  return { x, I, sigmaC: M * x / I, sigmaS: ae * M * (d - x) / I };
}

// Ouverture des fissures (§7.3.4), flexion (k2 = 0,5), barres HA (k1 = 0,8), chargement de longue durée (kt = 0,4).
// c : enrobage des barres longitudinales (mm) ; phi ; espacement entre axes des barres (mm) ; sigmaS (MPa) ;
// x : axe neutre de la section fissurée ; h ; d ; As ; b ; fctEff ; Ecm.
export function ouvertureFissures({ c, phi, espacement, sigmaS, x, h, d, As, b, fctEff, Ecm }) {
  const hcEff = Math.min(2.5 * (h - d), (h - x) / 3, h / 2);
  const rho = As / (b * hcEff);
  const ae = ES / Ecm;
  const kt = 0.4;
  const deps = Math.max((sigmaS - kt * fctEff / rho * (1 + ae * rho)) / ES, 0.6 * sigmaS / ES);
  const espaceLarge = espacement > 5 * (c + phi / 2);          // §7.3.4(3) : éq. (7.14)
  const srMax = espaceLarge ? 1.3 * (h - x) : 3.4 * c + 0.425 * 0.8 * 0.5 * phi / rho;
  return { hcEff, rho, ae, deps, srMax, espaceLarge, wk: srMax * deps };
}
