// Section en Té de béton armé (NF EN 1992-1-1, AN française) : calculs seuls.
//  Largeur participante (§5.3.2.1) : b_eff = b_w + Σ b_eff,i, b_eff,i = 0,2·b_i + 0,1·l_0 ≤ 0,2·l_0 et ≤ b_i (5.7, 5.7a, 5.7b).
//  Flexion ELU (§6.1), diagramme rectangulaire (λ = 0,8 ; η = 1) :
//   M_Tu = b_eff·h_f·f_cd·(d − h_f/2) ; si M_Ed ≤ M_Tu, section rectangulaire b_eff × h ;
//   sinon débords de table F_1 = (b_eff − b_w)·h_f·f_cd, M_1 = F_1·(d − h_f/2), l'âme b_w reprend M_Ed − M_1.
//   Moment négatif (table tendue) : section rectangulaire b_w.
//  Effort tranchant dans l'âme (§6.2.2, §6.2.3) avec b_w.
//  Cisaillement entre table et âme (§6.2.4) : v_Ed = ΔF_d/(h_f·Δx), ΔF_d/Δx = (V_Ed/z)·(part de l'effort de la membrure
//   reprise par un débord) ; A_sf/s_f ≥ v_Ed·h_f/(f_yd·cot θ_f) ; v_Ed ≤ ν·f_cd·sin θ_f·cos θ_f ; pas d'acier si v_Ed ≤ k·f_ctd.
//  Reprise de bétonnage (§6.2.5) : v_Edi = β·V_Ed/(z·b_i) ≤ v_Rdi = c·f_ctd + μ·σ_n + ρ·f_yd·(μ·sin α + cos α) ≤ 0,5·ν·f_cd.
// Unités : mm, MPa ; M_Ed en kN·m, V_Ed en kN.

import { beton, acier, GAMMA_C, ALPHA_CT } from "./materiaux.js";
import { dimensionnerFlexion, limite } from "./section.js";

// Tableau §6.2.5(2) : c et μ selon l'état de surface (c pour « très lisse » : 0,025 à 0,10 ; valeur basse retenue)
export const SURFACES = {
  "tres-lisse": { nom: "Très lisse (coffrage métallique, plastique, bois traité)", c: 0.025, mu: 0.5 },
  lisse: { nom: "Lisse (coffrage glissant, extrudé, laissé sans traitement après vibration)", c: 0.2, mu: 0.6 },
  rugueuse: { nom: "Rugueuse (aspérités ≥ 3 mm espacées d'environ 40 mm)", c: 0.4, mu: 0.7 },
  indentee: { nom: "À indentations (clé de cisaillement)", c: 0.5, mu: 0.9 },
};

// Coefficients de longueur l_0 / L (figure 5.2)
export const L0 = { iso: 1, rive: 0.85, inter: 0.7 };

export function largeurParticipante({ bw, b1, b2, l0 }) {
  const be = bi => Math.max(0, Math.min(0.2 * bi + 0.1 * l0, 0.2 * l0, bi));
  const beff1 = be(b1), beff2 = be(b2);
  return { beff1, beff2, beff: bw + beff1 + beff2 };
}

// d = { bw, h, hf, d, d2 (mm), beff (mm, saisi) ou { b1, b2 (mm), l0 (mm) }, fck, fyk, MEd (kN·m, > 0 : table comprimée),
//   VEd (kN), cot (cot θ de l'âme, 1 à 2,5), cotf (cot θ_f de la table), reprise: null | { surface, beta, bi (mm), sigman (MPa),
//   As (mm² par m² d'interface traversant la reprise, ou null), alpha (degrés) } }
export function calculerSectionTe(d) {
  const { bw, h, hf, fck } = d;
  const fyk = d.fyk ?? 500, dU = d.d, d2 = d.d2 ?? 50;
  const MEd = d.MEd ?? 0, VEd = Math.abs(d.VEd ?? 0);
  if (![bw, h, hf, dU, d2, fck, MEd, VEd].every(Number.isFinite) || bw <= 0 || hf <= 0 || hf >= h || dU <= hf / 2 || dU > h || d2 <= 0)
    return { erreur: "Vérifiez la géométrie : b_w > 0 ; 0 < h_f < h ; h_f/2 < d ≤ h ; d' > 0." };
  if (fck < 12 || fck > 50) return { erreur: "Classe de béton traitée : C12/15 à C50/60." };

  // Largeur participante
  let lp;
  if (Number.isFinite(d.beff) && d.beff > 0) lp = { beff: d.beff, beff1: (d.beff - bw) / 2, beff2: (d.beff - bw) / 2, saisie: true };
  else {
    if (![d.b1, d.b2, d.l0].every(Number.isFinite) || d.b1 < 0 || d.b2 < 0 || d.l0 <= 0)
      return { erreur: "Largeur participante : b_1, b_2 ≥ 0 et l_0 > 0." };
    lp = largeurParticipante({ bw, b1: d.b1, b2: d.b2, l0: d.l0 });
  }
  const beff = lp.beff;
  if (beff < bw) return { erreur: "La largeur participante doit être au moins égale à b_w." };

  const bet = beton(fck), ac = acier(fyk), fcd = bet.fcd;
  const fctd = ALPHA_CT * 0.7 * bet.fctm / GAMMA_C;
  const nu = 0.6 * (1 - fck / 250);
  const lim = limite(ac);

  // ---------- Flexion ELU ----------
  const M = Math.abs(MEd) * 1e6;                                // N·mm
  const positif = MEd >= 0;
  let fl;
  const MTu = beff * hf * fcd * (dU - hf / 2);
  if (M <= 0) fl = { cas: "nul", As: 0, As2: 0, z: 0.9 * dU, partDebord: (lp.beff1 > lp.beff2 ? lp.beff1 : lp.beff2) / beff };
  else if (!positif) {
    const f = dimensionnerFlexion(M, bw, dU, d2, bet, ac);
    fl = { cas: "negatif", ...f, x: f.alpha * dU, partDebord: Math.max(lp.beff1, lp.beff2) / beff };
  } else if (M <= MTu) {
    const f = dimensionnerFlexion(M, beff, dU, d2, bet, ac);
    const x = f.alpha * dU;
    // toute la zone comprimée dans la table : part d'un débord = b_eff,i / b_eff
    fl = { cas: "table", ...f, x, partDebord: Math.max(lp.beff1, lp.beff2) / beff };
  } else {
    const F1 = (beff - bw) * hf * fcd, M1 = F1 * (dU - hf / 2);
    const f = dimensionnerFlexion(M - M1, bw, dU, d2, bet, ac);
    const As = F1 / ac.fyd + f.As;
    const Fc = As * ac.fyd;                                       // effort total de compression (béton et aciers comprimés)
    const plusGrand = Math.max(lp.beff1, lp.beff2);
    fl = { cas: "te", F1, M1, M2: M - M1, ...f, As, Asw: f.As, x: f.alpha * dU, z: M / Fc, Fc,
      partDebord: plusGrand * hf * fcd / Fc };
  }
  const Ast = fl.As;
  // Section minimale (§9.2.1.1(1)) : b_t = b_w si la table est comprimée ; b_eff (prudent) si elle est tendue
  const bt = positif ? bw : beff;
  const AsMin = Math.max(0.26 * bet.fctm / fyk * bt * dU, 0.0013 * bt * dU);
  const Ac = bw * h + (beff - bw) * hf;
  const AsMax = 0.04 * Ac;

  // ---------- Effort tranchant dans l'âme ----------
  const z = 0.9 * dU;
  const k = Math.min(1 + Math.sqrt(200 / dU), 2);
  const rhoL = Math.min(0.02, Math.max(Ast, AsMin) / (bw * dU));
  const vmin = 0.053 / GAMMA_C * k ** 1.5 * Math.sqrt(fck);
  const VRdc = Math.max(0.18 / GAMMA_C * k * (100 * rhoL * fck) ** (1 / 3), vmin) * bw * dU / 1e3;
  const cot = Math.min(2.5, Math.max(1, d.cot ?? 2.5));
  const VRdMax = bw * z * nu * fcd / (cot + 1 / cot) / 1e3;
  const rhoWmin = 0.08 * Math.sqrt(fck) / fyk;
  const AswSCalc = VEd * 1e3 / (z * ac.fyd * cot);                // mm²/mm
  const AswS = Math.max(AswSCalc, rhoWmin * bw);
  const sMax = Math.min(0.75 * dU, 600);
  const ame = { z, k, rhoL, vmin, VRdc, cot, VRdMax, rhoWmin, AswSCalc, AswS, sMax, sansCalcul: VEd <= VRdc };

  // ---------- Jonction table – âme (§6.2.4) ----------
  const tendue = !positif && M > 0;
  const cotfMax = tendue ? 1.25 : 2;
  const cotf = Math.min(cotfMax, Math.max(1, d.cotf ?? cotfMax));
  const sinf = 1 / Math.sqrt(1 + cotf ** 2), cosf = cotf * sinf;
  const dFdx = VEd * 1e3 / z * fl.partDebord;                     // N/mm
  const vEdF = dFdx / hf;
  const kF = 0.4;
  const AsfSf = vEdF <= kF * fctd ? 0 : vEdF * hf / (ac.fyd * cotf);   // mm²/mm
  const vMaxF = nu * fcd * sinf * cosf;
  const jonction = { tendue, cotf, cotfMax, part: fl.partDebord, dFdx, vEd: vEdF, kF, seuil: kF * fctd, AsfSf, vMax: vMaxF };

  // ---------- Reprise de bétonnage (§6.2.5) ----------
  let reprise = null;
  if (d.reprise) {
    const r = d.reprise, surf = SURFACES[r.surface];
    if (!surf) return { erreur: "État de surface de la reprise inconnu." };
    const bi = r.bi ?? bw, beta = r.beta ?? 1, sigman = Math.min(r.sigman ?? 0, 0.6 * fcd), alpha = (r.alpha ?? 90) * Math.PI / 180;
    if (!(bi > 0) || !(beta >= 0 && beta <= 1)) return { erreur: "Reprise : b_i > 0 et 0 ≤ β ≤ 1." };
    const vEdi = beta * VEd * 1e3 / (z * bi);
    const v0 = surf.c * fctd + surf.mu * sigman;
    const facteur = ac.fyd * (surf.mu * Math.sin(alpha) + Math.cos(alpha));
    const vMax = 0.5 * nu * fcd;
    const rhoReq = Math.max(0, (vEdi - v0) / facteur);
    const rhoProv = Number.isFinite(r.As) && r.As > 0 ? r.As / 1e6 : 0;     // mm²/m² → sans dimension
    const vRdi = Math.min(v0 + rhoProv * facteur, vMax);
    reprise = { ...surf, surface: r.surface, bi, beta, sigman, alpha: r.alpha ?? 90, vEdi, v0, facteur, vMax, rhoReq,
      AsReq: rhoReq * 1e6, rhoProv, vRdi };
  }

  // ---------- Vérifications ----------
  const verifs = [];
  const ajoute = (cle, nom, sol, res, unite, ref) => verifs.push({ cle, nom, sol, res, unite, ref, taux: res > 0 ? sol / res : Infinity });
  if (M > 0) {
    ajoute("ductilite", "Moment réduit (sans aciers comprimés si μ ≤ μ_lim)", fl.mu, lim.mu, "", "§6.1");
    ajoute("asmax", "Section maximale d'aciers tendus", Math.max(Ast, AsMin), AsMax, "mm²", "§9.2.1.1(3)");
  }
  ajoute("bielle", "Effort tranchant : compression des bielles de l'âme", VEd, VRdMax, "kN", "§6.2.3 (6.9)");
  ajoute("jonction", "Jonction table – âme : compression des bielles", vEdF, vMaxF, "MPa", "§6.2.4 (6.22)");
  if (reprise) {
    ajoute("reprise-max", "Reprise de bétonnage : limite 0,5·ν·f_cd", reprise.vEdi, reprise.vMax, "MPa", "§6.2.5 (6.25)");
    ajoute("reprise", "Reprise de bétonnage : v_Edi ≤ v_Rdi", reprise.vEdi, reprise.vRdi, "MPa", "§6.2.5 (6.23)");
  }
  const tauxMax = verifs.reduce((m, v) => Math.max(m, v.taux), 0);

  return {
    bw, h, hf, d: dU, d2, fck, fyk, MEd, VEd, bet, ac, fctd, nu, lim, ...lp, beff, MTu: MTu / 1e6, fl, As: Ast, AsMin, AsMax,
    AsRetenu: Math.max(Ast, AsMin), Ac, bt, ame, jonction, reprise, verifs, tauxMax, ok: tauxMax <= 1,
  };
}

