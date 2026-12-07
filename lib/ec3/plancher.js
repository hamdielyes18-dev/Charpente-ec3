// Plancher à ossature métallique : solives IPE sur poutres principales (IPE ou HEA), choix du profilé le plus
// léger (NF EN 1993-1-1) : calculs seuls.
//  Solive : portée L_s, entraxe e, charge uniforme (G + poids propre, Q) ; ELU 1,35G + 1,5Q.
//   M_Ed ≤ M_c,Rd = W·f_y/γ_M0 (W_pl en classe 1 ou 2, W_el en classe 3 selon la semelle comprimée), V_Ed ≤ V_pl,Rd = A_v·f_y/(√3·γ_M0),
//   A_v = A − 2b·t_f + (t_w + 2r)·t_f ≥ h_w·t_w ; semelle comprimée tenue par le plancher (pas de déversement) ;
//   flèche δ = 5qL⁴/(384EI) : sous Q ≤ L/300 et sous G + Q ≤ L/250 (valeurs usuelles, réglables).
//  Poutre principale : portée L_p, reçoit les réactions des solives des deux côtés (poutre intérieure) ou d'un seul
//   côté (poutre de rive, option cotes = 1 ; torsion due à l'excentrement des attaches négligée) (charges ponctuelles à e) +
//   poids propre ; maintien latéral au droit des solives : déversement entre solives avec L_LT = e,
//   M_cr = C1·π²EI_z/L²·√(I_w/I_z + L²G·I_t/(π²EI_z)), C1 = 1 (prudent), χ_LT (§6.3.2.3).
//   Flèches calculées par superposition exacte des charges ponctuelles.
// Unités : m, kN, kN/m² ; profils en unités du catalogue.

import { IPE, HE } from "./profils.js";
import { E, G as GACIER, GM0, GM1, ALPHA, geo, courbeLT, chiLT } from "./commun.js";

export const FAMILLES_POUTRE = { IPE: IPE, HEA: HE.filter(p => p.n.startsWith("HEA")) };

// Module de flexion selon la classe de la semelle comprimée (tableau 5.2 ; âme fléchie toujours de classe 1 pour ces profilés) :
// classes 1 et 2 : W_pl ; classe 3 : W_el = I_y/(h/2) ; classe 4 refusée (Infinity)
export function moduleFlexion(p, fy) {
  const eps = Math.sqrt(235 / fy), ct = (p.b - p.tw - 2 * p.r) / 2 / p.tf;
  const classe = ct <= 9 * eps ? 1 : ct <= 10 * eps ? 2 : ct <= 14 * eps ? 3 : 4;
  const W = classe <= 2 ? p.Wpl * 1e3 : classe === 3 ? p.Iy * 1e4 / (p.h / 2) : 0;   // mm³
  return { classe, ct, W };
}

const Av = p => Math.max(p.A * 100 - 2 * p.b * p.tf + (p.tw + 2 * p.r) * p.tf, (p.h - 2 * p.tf) * p.tw);   // mm²

// Flèche à mi-portée d'une poutre isostatique sous charge ponctuelle P en a (formule exacte), en m
function flechePonctuelle(P, a, L, EI) {
  const b = L - a, x = L / 2;
  return x <= a ? P * b * x * (L * L - b * b - x * x) / (6 * EI * L) : P * a * (L - x) * (L * L - a * a - (L - x) ** 2) / (6 * EI * L);
}

export function verifierSolive(p, { Ls, e, G, Q, fy, limQ, limT }) {
  const pp = p.m * 9.81e-3;
  const qu = 1.35 * (G * e + pp) + 1.5 * Q * e, qG = G * e + pp, qQ = Q * e;
  const MEd = qu * Ls * Ls / 8, VEd = qu * Ls / 2;
  const mf = moduleFlexion(p, fy);
  const McRd = mf.W * fy / GM0 / 1e6, VplRd = Av(p) * fy / Math.sqrt(3) / GM0 / 1e3;
  const EI = E * 1e3 * p.Iy * 1e-8;                                  // kN·m²
  const fQ = 5 * qQ * Ls ** 4 / (384 * EI) * 1000, fT = 5 * (qG + qQ) * Ls ** 4 / (384 * EI) * 1000;   // mm
  const verifs = [
    { cle: "M", nom: "Flexion M_Ed ≤ M_c,Rd", sol: MEd, res: McRd, unite: "kN·m" },
    { cle: "V", nom: "Effort tranchant V_Ed ≤ V_pl,Rd", sol: VEd, res: VplRd, unite: "kN" },
    { cle: "fQ", nom: `Flèche sous Q ≤ L/${limQ}`, sol: fQ, res: Ls * 1000 / limQ, unite: "mm" },
    { cle: "fT", nom: `Flèche sous G + Q ≤ L/${limT}`, sol: fT, res: Ls * 1000 / limT, unite: "mm" },
  ].map(v => ({ ...v, taux: v.sol / v.res }));
  return { p, mf, pp, qu, MEd, VEd, McRd, VplRd, fQ, fT, R: { G: qG * Ls / 2, Q: qQ * Ls / 2 }, verifs, tauxMax: Math.max(...verifs.map(v => v.taux)) };
}

export function verifierPoutre(p, { Lp, e, RG, RQ, fy, limQ, limT, C1 = 1, cotes = 2 }) {
  const pp = p.m * 9.81e-3;
  const xs = [];
  for (let x = e; x < Lp - 1e-9; x += e) xs.push(x);
  if (!xs.length) return null;
  const PG = cotes * RG, PQ = cotes * RQ;                             // solives des deux côtés (2) ou d'un seul (rive : 1)
  const Pu = 1.35 * PG + 1.5 * PQ, qu = 1.35 * pp;
  const R = (Pu * xs.length + qu * Lp) / 2;
  let MEd = 0;
  for (let i = 0; i <= 200; i++) {
    const x = Lp * i / 200;
    const M = R * x - qu * x * x / 2 - xs.reduce((s, a) => s + (x > a ? Pu * (x - a) : 0), 0);
    MEd = Math.max(MEd, M);
  }
  const VEd = R;
  const mf = moduleFlexion(p, fy);
  const McRd = mf.W * fy / GM0 / 1e6, VplRd = Av(p) * fy / Math.sqrt(3) / GM0 / 1e3;
  // Déversement entre solives (L_LT = e)
  const g = geo(p), EIz = E * g.Iz, L = e * 1000;
  const Mcr = C1 * Math.PI ** 2 * EIz / L ** 2 * Math.sqrt(g.Iw / g.Iz + L * L * GACIER * g.It / (Math.PI ** 2 * EIz)) / 1e6;   // kN·m
  const lamLT = Math.sqrt(mf.W * fy / (Mcr * 1e6));
  const chi = chiLT(lamLT, ALPHA[courbeLT(p)]);
  const MbRd = chi * mf.W * fy / GM1 / 1e6;
  const EI = E * 1e3 * p.Iy * 1e-8;
  const fQ = xs.reduce((s, a) => s + flechePonctuelle(PQ, a, Lp, EI), 0) * 1000;
  const fT = (xs.reduce((s, a) => s + flechePonctuelle(PG + PQ, a, Lp, EI), 0) + 5 * pp * Lp ** 4 / (384 * EI)) * 1000;
  const verifs = [
    { cle: "M", nom: "Flexion M_Ed ≤ M_c,Rd", sol: MEd, res: McRd, unite: "kN·m" },
    { cle: "LT", nom: "Déversement entre solives M_Ed ≤ M_b,Rd", sol: MEd, res: MbRd, unite: "kN·m" },
    { cle: "V", nom: "Effort tranchant V_Ed ≤ V_pl,Rd", sol: VEd, res: VplRd, unite: "kN" },
    { cle: "fQ", nom: `Flèche sous Q ≤ L/${limQ}`, sol: fQ, res: Lp * 1000 / limQ, unite: "mm" },
    { cle: "fT", nom: `Flèche sous G + Q ≤ L/${limT}`, sol: fT, res: Lp * 1000 / limT, unite: "mm" },
  ].map(v => ({ ...v, taux: v.sol / v.res }));
  return { p, mf, pp, xs, cotes, PG, PQ, Pu, MEd, VEd, McRd, VplRd, Mcr, lamLT, chi, MbRd, fQ, fT, verifs, tauxMax: Math.max(...verifs.map(v => v.taux)) };
}

// d = { Ls, e, Lp (m), G, Q (kN/m², hors poids propre des profilés), fy, famillePoutre: "IPE" | "HEA", limQ, limT }
export function calculerPlancher(d) {
  const { Ls, e, Lp, G, Q, fy } = d;
  const limQ = d.limQ ?? 300, limT = d.limT ?? 250, fam = d.famillePoutre ?? "IPE";
  if (![Ls, e, Lp, G, Q, fy, limQ, limT].every(Number.isFinite) || Ls <= 0 || e <= 0 || Lp <= 0 || G < 0 || Q < 0)
    return { erreur: "Vérifiez les données : portées et entraxe positifs, charges ≥ 0." };
  if (e >= Lp) return { erreur: "L'entraxe des solives doit être inférieur à la portée de la poutre principale." };
  const cotes = d.rive ? 1 : 2;
  const opts = { Ls, e, Lp, G, Q, fy, limQ, limT, cotes };
  const solives = IPE.map(p => verifierSolive(p, opts));
  const solive = solives.find(s => s.tauxMax <= 1);
  if (!solive) return { erreur: "Aucun IPE ne convient pour les solives : réduisez l'entraxe ou la portée.", solives };
  const famille = FAMILLES_POUTRE[fam];
  const poutres = famille.map(p => verifierPoutre(p, { ...opts, RG: solive.R.G, RQ: solive.R.Q })).filter(Boolean);
  const poutre = poutres.find(s => s.tauxMax <= 1);
  if (!poutre) return { erreur: `Aucun profilé ${fam} ne convient pour la poutre principale.`, solive };
  const masse = solive.p.m / e + poutre.p.m / Ls;                    // kg/m² de plancher (indicatif)
  return { ...opts, fam, solive, poutre, masse, ok: true };
}
