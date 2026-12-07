// Réservoir cylindrique en béton armé posé au sol, paroi sous pression hydrostatique (NF EN 1992-3, NF EN 1992-1-1) :
// calculs seuls.
//  Traction annulaire (base libre, valeur enveloppe) : N_θ(z) = γ_w·z·R (kN/m) à la profondeur z ; aciers
//   horizontaux par bandes de hauteur, sur les deux faces, avec :
//   – ELU : A_s ≥ γ_F·N_θ/f_yd ;
//   – ELS (étanchéité, EN 1992-3 §7.3.1) : w_k ≤ w_lim, w_k = s_r,max·(ε_sm − ε_cm) en traction pure
//     (k1 = 0,8 ; k2 = 1,0 ; k_t = 0,4 ; h_c,eff = min(2,5(c + φ/2) ; t/2) par face) ;
//     classe 0 : w_lim = 0,3 mm ; classe 1 : w_k1 = 0,2 mm pour h_D/t ≤ 5, 0,05 mm pour h_D/t ≥ 35, interpolé ;
//   – minimum (§7.3.2, traction pure, k_c = 1) : A_s ≥ k·f_ct,eff·A_ct/f_yk, k = 1 (t ≤ 300) à 0,65 (t ≥ 800).
//  Base encastrée : moment vertical à l'encastrement (Timoshenko, coque cylindrique longue sous pression
//   triangulaire) M_0 = (1 − 1/(βH))·γ_w·R·H·t/√(12(1 − ν²)), β⁴ = 3(1 − ν²)/(R²t²), ν = 0,2 ; aciers verticaux
//   en flexion simple (face mouillée) à l'ELU.
// Unités : m pour R et H, mm pour la paroi, kN, MPa.

import { beton, acier, aireBarres, ES } from "./materiaux.js";
import { dimensionnerFlexion } from "./section.js";

export const GAMMA_W = 10, NU = 0.2;

export function wLimite(classe, hD, t) {
  if (classe === 0) return 0.3;
  const r = hD / t;
  if (r <= 5) return 0.2;
  if (r >= 35) return 0.05;
  return 0.2 - 0.15 * (r - 5) / 30;
}

// Ouverture des fissures d'une paroi tendue (deux faces, A par face en mm²/m), effort N (kN/m)
export function ouvertureTraction(N, Aface, { t, c, phi, fctm, Ecm }) {
  const sigmaS = N * 1e3 / (2 * Aface);                                // MPa
  const hceff = Math.min(2.5 * (c + phi / 2), t / 2);
  const rho = Aface / (1000 * hceff);
  const ae = ES / Ecm;
  const srMax = 3.4 * c + 0.425 * 0.8 * 1.0 * phi / rho;
  const de = Math.max((sigmaS - 0.4 * fctm / rho * (1 + ae * rho)) / ES, 0.6 * sigmaS / ES);
  return { sigmaS, hceff, rho, srMax, de, wk: srMax * de };
}

// d = { R (rayon intérieur, m), H (hauteur d'eau, m), t (paroi, mm), base: "libre" | "encastree", classe (0 ou 1),
//   gammaF (ELU, 1,35 par défaut), fck, fyk, c (mm), phi (mm, horizontaux), phiV (mm, verticaux), bande (m) }
export function calculerReservoir(d) {
  const { R, H, t, fck, c, phi } = d;
  const fyk = d.fyk ?? 500, classe = d.classe ?? 1, gammaF = d.gammaF ?? 1.35, base = d.base ?? "encastree";
  const phiV = d.phiV ?? phi, bandeH = d.bande ?? 1.0;
  if (![R, H, t, fck, c, phi, phiV, gammaF, bandeH].every(Number.isFinite) || R <= 0 || H <= 0 || t <= 0 || c <= 0 || phi <= 0 || bandeH <= 0)
    return { erreur: "Vérifiez les données : rayon, hauteur d'eau, paroi, enrobage et bande positifs." };
  if (fck < 12 || fck > 50) return { erreur: "Classe de béton traitée : C12/15 à C50/60." };
  if (t < 150) return { erreur: "Paroi de moins de 150 mm : épaisseur insuffisante pour un ouvrage étanche." };

  const bet = beton(fck), ac = acier(fyk);
  const wlim = wLimite(classe, H * 1000, t);
  const k = t <= 300 ? 1 : t >= 800 ? 0.65 : 1 - 0.35 * (t - 300) / 500;
  const AsMinTot = k * bet.fctm * t * 1000 / fyk;                      // mm²/m, deux faces
  const sMax = 200;
  const Abarre = aireBarres(1, phi);

  // Bandes de hauteur, du bas vers le haut ; effort pris à la profondeur du bas de la bande
  const bandes = [];
  for (let zb = H; zb > 1e-9; zb -= bandeH) {
    const zh = Math.max(0, zb - bandeH);
    const N = GAMMA_W * zb * R;                                         // kN/m (ELS, eau)
    const AeluFace = gammaF * N * 1e3 / ac.fyd / 2;
    // espacement : le plus grand pas de 5 mm (≤ 200) qui respecte ELU, minimum et ouverture des fissures
    let s = sMax, ouv;
    for (; s >= 50; s -= 5) {
      const A = Abarre * 1000 / s;
      ouv = ouvertureTraction(N, A, { t, c, phi, fctm: bet.fctm, Ecm: bet.Ecm });
      if (A >= AeluFace && 2 * A >= AsMinTot && ouv.wk <= wlim) break;
    }
    const Aface = Abarre * 1000 / Math.max(s, 50);
    ouv = ouvertureTraction(N, Aface, { t, c, phi, fctm: bet.fctm, Ecm: bet.Ecm });
    bandes.push({ zh, zb, N, Nu: gammaF * N, AeluFace, s: Math.max(s, 50), Aface, ...ouv, ok: s >= 50 });
  }

  // Moment vertical à la base encastrée
  let vertical = null;
  if (base === "encastree") {
    const Rm = R + t / 2000, tm = t / 1000;
    const beta = (3 * (1 - NU * NU) / (Rm * Rm * tm * tm)) ** 0.25;
    const M0 = (1 - 1 / (beta * H)) * GAMMA_W * Rm * H * tm / Math.sqrt(12 * (1 - NU * NU));   // kN·m/m
    const dU = t - c - phi - phiV / 2;                                   // aciers verticaux derrière les horizontaux
    const f = dimensionnerFlexion(gammaF * M0 * 1e6, 1000, dU, 0, bet, ac);
    const AsMinV = Math.max(0.26 * bet.fctm / fyk, 0.0013) * 1000 * dU;
    const AsV = Math.max(f.As, AsMinV);
    const sV = Math.max(50, Math.min(sMax, Math.floor(aireBarres(1, phiV) / AsV * 1000 / 5) * 5));
    vertical = { beta, betaH: beta * H, M0, Mu: gammaF * M0, dU, f, AsMinV, AsV, sV, longueur: Math.PI / beta };
  }

  const verifs = [];
  const ajoute = (cle, nom, sol, res, unite, ref) => verifs.push({ cle, nom, sol, res, unite, ref, taux: sol / res });
  const b0 = bandes[0];
  ajoute("wk", `Ouverture des fissures en pied (classe ${classe}) : w_k ≤ w_lim`, b0.wk, wlim, "mm", "EN 1992-3 §7.3.1");
  ajoute("elu", "Traction annulaire en pied (ELU) : A_s ≥ γ_F·N/f_yd", b0.AeluFace, b0.Aface, "mm²/m", "§6.1");
  ajoute("esp", "Espacement des aciers horizontaux ≥ 50 mm (faisabilité)", 50, b0.s, "mm", "disposition constructive");
  if (vertical) ajoute("mu", "Base encastrée : μ ≤ μ_lim", vertical.f.mu, vertical.f.lim.mu, "", "§6.1");
  const tauxMax = verifs.reduce((m, v) => Math.max(m, v.taux), 0);

  return { R, H, t, base, classe, gammaF, fck, fyk, c, phi, phiV, bet, wlim, k, AsMinTot, bandes, vertical, verifs, tauxMax,
    ok: tauxMax <= 1 && bandes.every(b => b.ok), volume: Math.PI * R * R * H };
}
