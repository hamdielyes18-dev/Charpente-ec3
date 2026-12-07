// Balcon : dalle en console encastrée dans le plancher (NF EN 1992-1-1, NF EN 1991-1-1 et AN) : calculs seuls,
// par mètre de largeur.
//  Charges : poids propre 25·e, revêtement, exploitation q ; garde-corps : poids P (kN/m) en bout et effort horizontal
//  H (kN/m) appliqué à la hauteur h_gc au-dessus de la dalle (moment H·h_gc à l'encastrement).
//  ELU (6.10) : 1,35·G + 1,5·Q_1 + 1,5·ψ0·Q_2, chaque action variable étant prise à son tour comme dominante (ψ0 = 0,7).
//  Aciers supérieurs à l'encastrement (§6.1), répartition ≥ 20 % (§9.3.1.1(2)), effort tranchant sans armatures (§6.2.2),
//  élancement limite d'une console K = 0,4 (§7.4.2, tableau 7.4N).
// Unités : m pour la portée, mm pour l'épaisseur, kN et kN/m².

import { beton, acier, POIDS_BA, GAMMA_C } from "./materiaux.js";
import { dimensionnerFlexion } from "./section.js";
import { elancementLimite, espacement } from "./dalle.js";

export const GAMMA_G = 1.35, GAMMA_Q = 1.5, PSI0 = 0.7;

// d = { L (m, porte-à-faux depuis le nu), e (mm), rev, q (kN/m²), P (kN/m), H (kN/m), hgc (m), fck, fyk, c (mm), phi, phiR (mm) }
export function calculerBalcon(d) {
  const { L, e, fck, c, phi } = d;
  const rev = d.rev ?? 0, q = d.q ?? 0, P = d.P ?? 0, H = d.H ?? 0, hgc = d.hgc ?? 1, fyk = d.fyk ?? 500, phiR = d.phiR ?? 8;
  if (![L, e, rev, q, P, H, hgc, fck, c, phi].every(Number.isFinite) || L <= 0 || e <= 0 || rev < 0 || q < 0 || P < 0 || H < 0
    || hgc < 0 || c <= 0 || phi <= 0)
    return { erreur: "Vérifiez les données : portée, épaisseur et charges positives." };
  if (fck < 12 || fck > 50) return { erreur: "Classe de béton traitée : C12/15 à C50/60." };

  const g = POIDS_BA * e / 1000 + rev;                      // kN/m²
  // Moments et efforts tranchants à l'encastrement (kN·m/m, kN/m), valeurs caractéristiques
  const MG = g * L * L / 2 + P * L, VG = g * L + P;
  const Mq = q * L * L / 2, Vq = q * L;
  const MH = H * hgc;
  const cas = [
    { nom: "exploitation dominante", M: GAMMA_G * MG + GAMMA_Q * (Mq + PSI0 * MH), V: GAMMA_G * VG + GAMMA_Q * Vq },
    { nom: "garde-corps dominant", M: GAMMA_G * MG + GAMMA_Q * (MH + PSI0 * Mq), V: GAMMA_G * VG + GAMMA_Q * PSI0 * Vq },
  ];
  const det = cas.reduce((a, b) => (b.M > a.M ? b : a));
  const MEd = det.M, VEd = Math.max(...cas.map(x => x.V));
  const Mqp = MG + 0.3 * Mq;                                 // quasi permanent (ψ2 = 0,3 ; garde-corps : ψ2 = 0)

  const bet = beton(fck), ac = acier(fyk);
  const dU = e - c - phi / 2;
  if (dU <= 0) return { erreur: "Épaisseur insuffisante pour l'enrobage." };
  const f = dimensionnerFlexion(MEd * 1e6, 1000, dU, 0, bet, ac);
  if (f.double) return { erreur: "Épaisseur insuffisante : aciers comprimés nécessaires (μ > μ_lim)." };
  const AsMin = Math.max(0.26 * bet.fctm / fyk, 0.0013) * 1000 * dU;
  const AsReq = Math.max(f.As, AsMin);
  const sMaxP = Math.min(3 * e, 400), sMaxS = Math.min(3.5 * e, 450);
  const princ = { As: f.As, AsReq, ...espacement(AsReq, phi, sMaxP) };
  const repart = { AsReq: 0.2 * princ.AsProv, ...espacement(0.2 * princ.AsProv, phiR, sMaxS) };

  const k = Math.min(1 + Math.sqrt(200 / dU), 2);
  const rhoL = Math.min(0.02, princ.AsProv / (1000 * dU));
  const vmin = 0.34 / GAMMA_C * Math.sqrt(fck);
  const VRdc = Math.max(0.18 / GAMMA_C * k * (100 * rhoL * fck) ** (1 / 3), vmin) * 1000 * dU / 1e3;

  const rho = Math.max(AsReq / (1000 * dU), Math.sqrt(fck) * 1e-3);
  const facteurAcier = Math.min(1.5, (500 / fyk) * (princ.AsProv / AsReq));
  const Ld = elancementLimite(rho, fck, 0.4, facteurAcier);
  const LdReel = L * 1000 / dU;

  const verifs = [];
  const ajoute = (cle, nom, sol, res, unite, ref) => verifs.push({ cle, nom, sol, res, unite, ref, taux: sol / res });
  ajoute("mu", "Moment réduit μ ≤ μ_lim (pas d'aciers comprimés)", f.mu, f.lim.mu, "", "§6.1");
  ajoute("v", "Effort tranchant sans armatures : V_Ed ≤ V_Rd,c", VEd, VRdc, "kN/m", "§6.2.2 (6.2)");
  ajoute("fleche", "Flèche : élancement L/d d'une console (K = 0,4)", LdReel, Ld, "", "§7.4.2 (7.16)");
  const tauxMax = verifs.reduce((m, v) => Math.max(m, v.taux), 0);

  return {
    L, e, rev, q, P, H, hgc, fck, fyk, c, phi, phiR, g, MG, VG, Mq, Vq, MH, cas, det, MEd, VEd, Mqp, bet, ac, dU, f, AsMin,
    princ, repart, k, rhoL, vmin, VRdc, rho, facteurAcier, Ld, LdReel, ancrage: Math.max(1.5 * L, 1.0),
    verifs, tauxMax, ok: tauxMax <= 1,
  };
}
