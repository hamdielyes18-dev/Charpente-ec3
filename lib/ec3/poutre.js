// Module Poutre (EN 1993-1-1) : calculs seuls, sans affichage.
// Poutre isostatique sur deux appuis simples. Charges uniformes g_k et q_k, charges ponctuelles,
// charges triangulaires (nulles à gauche, maximales à droite, sur toute la portée).
//
// Méthode reprise du script d'origine : toutes les charges sont décomposées en forces ponctuelles
// (les charges réparties en N_SEG tronçons) puis les effets sont superposés (fonctions de Green).
// Écart volontaire avec le script d'origine : les effets sont aussi évalués exactement sous chaque
// charge ponctuelle (et juste à droite, pour le saut d'effort tranchant). L'ancien script ne les
// évaluait qu'en 101 points fixes et pouvait sous-estimer le moment sous une charge ponctuelle.

import { E, G, GM0, GM1, ALPHA, geo, courbeLT, chiLT, valide } from "./commun.js";

export const N_SEG = 100;
export const GAMMA_G = 1.35, GAMMA_Q = 1.5;
export const C1_UNIFORME = 1.132;
export const LIMITES_FLECHE = [200, 250, 300, 400, 500];

// Décompose les charges en forces ponctuelles {F (kN), s (m), cat ("G" | "Q")}.
// charges : [{ type: "p", valeur (kN), position (m), nature }] ou [{ type: "t", valeur (kN/m à droite), nature }]
// Renvoie null si une charge ponctuelle est hors de la portée.
export function discretiserCharges(L, gk, qk, charges = []) {
  const out = [];
  const ds = L / N_SEG;
  const pushUnif = (q, cat) => {
    for (let i = 0; i < N_SEG; i++) out.push({ F: q * ds, s: (i + 0.5) * ds, cat });
  };
  const pushTri = (w, cat) => {
    for (let i = 0; i < N_SEG; i++) { const s = (i + 0.5) * ds; out.push({ F: w * (s / L) * ds, s, cat }); }
  };
  pushUnif(gk, "G");
  pushUnif(qk, "Q");
  for (const c of charges) {
    if (c.type === "p") {
      if (!(c.position >= 0 && c.position <= L)) return null;
      out.push({ F: c.valeur, s: c.position, cat: c.nature, ponctuelle: true });
    } else pushTri(c.valeur, c.nature);
  }
  return out;
}

// Abscisses d'évaluation : 101 points réguliers + chaque charge ponctuelle (et juste à sa droite).
export function abscisses(L, forces) {
  const xs = new Set();
  for (let i = 0; i <= 100; i++) xs.add(i * L / 100);
  for (const f of forces) {
    if (!f.ponctuelle) continue;
    xs.add(f.s);
    if (f.s < L) xs.add(Math.min(L, f.s + L * 1e-9));
  }
  return [...xs].sort((a, b) => a - b);
}

// Effets M (kN·m), V (kN), flèche D (m) aux abscisses xs, avec facteurs de charge par nature.
// EI en kN·m².
export function effetsPoutre(forces, L, EI, facG, facQ, xs) {
  const M = [], V = [], D = [];
  for (const x of xs) {
    let m = 0, v = 0, d = 0;
    for (const ld of forces) {
      const F = ld.F * (ld.cat === "G" ? facG : facQ), s = ld.s;
      if (x <= s) {
        m += F * (L - s) * x / L;
        v += F * (L - s) / L;
        d += F * (L - s) * x * (L * L - (L - s) ** 2 - x * x) / (6 * EI * L);
      } else {
        m += F * s * (L - x) / L;
        v -= F * s / L;
        d += F * s * (L - x) * (L * L - s * s - (L - x) ** 2) / (6 * EI * L);
      }
    }
    M.push(m); V.push(v); D.push(d);
  }
  return { X: xs, M, V, D };
}

const maxAbs = arr => arr.reduce((m, v) => Math.max(m, Math.abs(v)), 0);

// Calcul complet. d = { profil, fy, L, Lc, gk, qk, limFleche, charges }
// Renvoie { erreur } si les données sont invalides, sinon tous les résultats intermédiaires.
export function calculerPoutre(d) {
  const p = d.profil, fy = d.fy, L = d.L, gk = d.gk, qk = d.qk, lim = d.limFleche;
  const Lc = d.Lc || L;
  const charges = d.charges || [];
  if (!p) return { erreur: "Profilé inconnu." };
  if (!valide(L, Lc, gk, qk, fy, lim) || L <= 0 || Lc <= 0 || !charges.every(c => valide(c.valeur)))
    return { erreur: "Vérifiez les données (portée et charges positives)." };
  const forces = discretiserCharges(L, gk, qk, charges);
  if (forces === null) return { erreur: "Position d'une charge ponctuelle hors de la portée (0 à L)." };

  const EI = 2.1e8 * p.Iy * 1e-8;                   // kN·m² (E = 210 000 MPa = 2,1e8 kN/m² ; Iy cm⁴ → m⁴)
  const xs = abscisses(L, forces);
  const elu = effetsPoutre(forces, L, EI, GAMMA_G, GAMMA_Q, xs);
  const els = effetsPoutre(forces, L, EI, 1.0, 1.0, xs);

  const MEd = maxAbs(elu.M);                         // kN·m
  const VEd = maxAbs(elu.V);                         // kN
  const delta = maxAbs(els.D) * 1000;                // mm
  const deltaAdm = L * 1000 / lim;                   // mm

  // Flexion : section de classe 1 ou 2 supposée
  const Wpl = p.Wpl * 1e3;                           // mm³
  const MRd = Wpl * fy / GM0 / 1e6;                  // kN·m

  // Tranchant : Av = max(A − 2·b·tf + (tw + 2r)·tf ; η·hw·tw), η = 1,2
  const A = p.A * 100;                               // mm²
  const hw = p.h - 2 * p.tf - 2 * p.r;
  const AvBrut = A - 2 * p.b * p.tf + (p.tw + 2 * p.r) * p.tf;
  const Av = Math.max(AvBrut, 1.2 * hw * p.tw);
  const VplRd = Av * (fy / Math.sqrt(3)) / GM0 / 1e3;  // kN

  // Déversement : éq. 6.57, courbe du tableau 6.5, moment critique avec C1 = 1,132 (charge uniforme)
  const g = geo(p), Lcmm = Lc * 1000, C1 = C1_UNIFORME;
  const Mcr = C1 * Math.PI ** 2 * E * g.Iz / Lcmm ** 2 *
    Math.sqrt(g.Iw / g.Iz + Lcmm ** 2 * G * g.It / (Math.PI ** 2 * E * g.Iz));  // N·mm
  const lamLT = Math.sqrt(Wpl * fy / Mcr);
  const cLT = courbeLT(p), alphaLT = ALPHA[cLT];
  const chi = chiLT(lamLT, alphaLT);
  const MbRd = chi * Wpl * fy / GM1 / 1e6;           // kN·m

  // Voilement de l'âme en cisaillement (EN 1993-1-5 §5.1) : hw/tw ≤ 72ε/η avec η = 1,2
  const eps = Math.sqrt(235 / fy);
  const ame = { ratio: hw / p.tw, lim: 72 * eps / 1.2 };
  ame.ok = ame.ratio <= ame.lim;

  const verifs = [
    { cle: "flexion", nom: "Flexion (section)", sym: "M_Ed", sol: MEd, symR: "M_c,Rd", res: MRd, unite: "kN·m" },
    { cle: "deversement", nom: "Déversement", sym: "M_Ed", sol: MEd, symR: "M_b,Rd", res: MbRd, unite: "kN·m" },
    { cle: "tranchant", nom: "Effort tranchant", sym: "V_Ed", sol: VEd, symR: "V_pl,Rd", res: VplRd, unite: "kN" },
    { cle: "fleche", nom: `Flèche (L/${lim})`, sym: "δ", sol: delta, symR: "δ_adm", res: deltaAdm, unite: "mm" },
  ].map(v => ({ ...v, taux: v.sol / v.res }));
  const tauxMax = Math.max(...verifs.map(v => v.taux));

  return {
    profil: p, fy, L, Lc, gk, qk, lim, charges, forces,
    EI, elu, els, MEd, VEd, delta, deltaAdm,
    MRd, A, hw, AvBrut, Av, VplRd,
    g, C1, Mcr, lamLT, cLT, alphaLT, chi, MbRd,
    ame, verifs, tauxMax, ok: tauxMax <= 1,
    c1Approche: charges.length > 0,
  };
}
