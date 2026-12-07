// Voile de contreventement percé d'une file d'ouvertures (méthode des trumeaux) : calculs seuls.
//  Les trumeaux (parties pleines entre ouvertures) sont supposés encastrés en tête et en pied sur la hauteur h_o des
//  ouvertures (linteaux et allèges raides). Raideur latérale d'un trumeau de largeur l_i :
//   k_i = 1/(h_o³/(12·E·I_i) + 1,2·h_o/(G·A_i)), I_i = t·l_i³/12, A_i = t·l_i, G = E/(2(1 + ν)), ν = 0,2.
//  Effort horizontal du niveau F partagé au prorata des k_i : V_i = F·k_i/Σk ; moment en tête et en pied
//   M_i = V_i·h_o/2 (point d'inflexion à mi-hauteur).
//  Charge verticale : q (kN/m, ELU, en tête du voile) répartie par largeur d'influence (trumeau + moitié des ouvertures
//   voisines), poids propre du voile au-dessus du niveau des ouvertures compris.
//  Chaque trumeau est ensuite vérifié par le module Voile (calculerVoile) : flexion composée, tranchant, hors plan.
// Unités : m, mm pour l'épaisseur, kN.

import { calculerVoile } from "./voile.js";
import { POIDS_BA } from "./materiaux.js";

// d = { L (longueur du voile, m), t (mm), hs (hauteur d'étage, m), ho (hauteur des ouvertures, m),
//   ouvertures: [{ x (bord gauche, m), l (largeur, m) }], q, qMin (kN/m, ELU, max et min), F (kN, ELU),
//   fck, fyk, c, phiV, phiH, phiB }
export function trumeaux(L, ouvertures) {
  const o = [...ouvertures].sort((a, b) => a.x - b.x);
  const res = [];
  let x = 0;
  for (let i = 0; i <= o.length; i++) {
    const fin = i < o.length ? o[i].x : L;
    if (fin - x > 1e-9) res.push({ x0: x, x1: fin, l: fin - x, gauche: i > 0 ? o[i - 1].l : 0, droite: i < o.length ? o[i].l : 0 });
    if (i < o.length) x = o[i].x + o[i].l;
  }
  return res;
}

export function calculerVoileOuvertures(d) {
  const { L, t, hs, ho, q, F, fck, c, phiV, phiH, phiB } = d;
  const ouvertures = d.ouvertures ?? [], qMin = d.qMin ?? q, fyk = d.fyk ?? 500;
  if (![L, t, hs, ho, q, qMin, F, fck, c, phiV, phiH, phiB].every(Number.isFinite) || L <= 0 || t <= 0 || hs <= 0 || ho <= 0 || ho > hs
    || q < 0 || qMin < 0 || qMin > q || F < 0)
    return { erreur: "Vérifiez les données : dimensions positives, h_o ≤ h_s, 0 ≤ q_min ≤ q, F ≥ 0." };
  for (const o of ouvertures)
    if (![o.x, o.l].every(Number.isFinite) || o.l <= 0 || o.x <= 0 || o.x + o.l >= L)
      return { erreur: "Chaque ouverture doit être entièrement dans le voile (x > 0, x + l < L)." };
  const tri = [...ouvertures].sort((a, b) => a.x - b.x);
  for (let i = 1; i < tri.length; i++) if (tri[i].x < tri[i - 1].x + tri[i - 1].l - 1e-9) return { erreur: "Ouvertures qui se chevauchent." };

  const E = 1, G = E / (2 * (1 + 0.2)), tm = t / 1000;
  const T = trumeaux(L, ouvertures).map((p, i) => {
    const I = tm * p.l ** 3 / 12, A = tm * p.l;
    const k = 1 / (ho ** 3 / (12 * E * I) + 1.2 * ho / (G * A));
    const linfl = p.l + p.gauche / 2 + p.droite / 2;
    return { ...p, nom: `T${i + 1}`, I, A, k, linfl };
  });
  const Sk = T.reduce((s, p) => s + p.k, 0);
  const ppMur = POIDS_BA * tm * (hs - ho) * 1.35;                     // kN/m, partie pleine au-dessus des ouvertures (ELU)
  const res = T.map(p => {
    const V = F * p.k / Sk, M = V * ho / 2;
    const NMax = (q + ppMur) * p.linfl + 1.35 * POIDS_BA * tm * p.l * ho / 2;   // poids propre du trumeau jusqu'à mi-hauteur
    const NMin = (qMin + ppMur / 1.35) * p.linfl + POIDS_BA * tm * p.l * ho / 2;
    const v = calculerVoile({ lw: p.l, t, hs: ho, beta: 1, NEdMax: NMax, NEdMin: NMin, MEd: M, VEd: V, fck, fyk, c, phiV, phiH, phiB });
    return { ...p, part: p.k / Sk, V, M, NMax, NMin, voile: v };
  });
  const tauxMax = res.reduce((m, p) => Math.max(m, p.voile.erreur ? Infinity : p.voile.tauxMax), 0);
  return { L, t, hs, ho, ouvertures: tri, q, qMin, F, trumeaux: res, Sk, ppMur, tauxMax, ok: tauxMax <= 1 };
}
