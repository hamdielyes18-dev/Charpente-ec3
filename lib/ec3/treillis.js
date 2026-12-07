// Poutre treillis à membrures parallèles (Pratt, Howe, Warren) en tubes carrés, sur deux appuis : calculs seuls.
//  Géométrie générée, nœuds articulés (barres de treillis), charges aux nœuds de la membrure supérieure
//  (charge de toiture × entraxe, plus poids propre des barres réparti aux nœuds), analyse par calculerStructure.
//  Sections : tube carré b × t, caractéristiques calculées avec les angles arrondis normalisés (EN 10219-2 pour les
//  tubes formés à froid, EN 10210-2 pour les tubes finis à chaud), voir lib/ec3/profilsATM.js.
//  Vérifications EN 1993-1-1 : traction N_t,Rd = A·f_y/γ_M0 (§6.2.3) ; compression N_b,Rd = χ·A·f_y/γ_M1 (§6.3.1),
//  courbe a (tube fini à chaud) ou c (formé à froid) ; L_cr = longueur de la barre dans le plan, longueur saisie hors
//  plan pour la membrure supérieure (entraxe des pannes ou du contreventement) ; classe de la paroi c/t = (b − 3t)/t
//  (tableau 5.2) : classe 4 refusée.
//  ELU : 1,35G + 1,5Q (charges descendantes) ; ELS : flèche à mi-portée sous G + Q.
// Unités : m, mm, kN.

import { calculerStructure } from "./structure2d.js";
import { E, GM0, GM1, ALPHA, chiFl } from "./commun.js";
import { rhs } from "./profilsATM.js";

export const TYPES = { pratt: "Pratt (diagonales tendues)", howe: "Howe (diagonales comprimées)", warren: "Warren (sans montants)" };

export function tubeCarre(b, t, fabrication = "froid") {
  const s = rhs(b, b, t, fabrication), A = s.A, I = s.Iy;
  return { b, t, A, I, i: Math.sqrt(I / A), m: A * 7850e-6 };     // mm², mm⁴, mm, kg/m
}

export function geometrieTreillis(type, L, h, n) {
  const p = L / n, noeuds = [], barres = [];
  for (let k = 0; k <= n; k++) noeuds.push({ x: k * p, y: 0 });                // inférieure : 0 … n
  for (let k = 0; k <= n; k++) noeuds.push({ x: k * p, y: h });                // supérieure : n+1 … 2n+1
  const inf = k => k, sup = k => n + 1 + k;
  for (let k = 0; k < n; k++) { barres.push({ i: inf(k), j: inf(k + 1), g: "inf" }); barres.push({ i: sup(k), j: sup(k + 1), g: "sup" }); }
  if (type === "warren") {
    for (let k = 0; k < n; k++) barres.push(k % 2 === 0 ? { i: inf(k), j: sup(k + 1), g: "diag" } : { i: sup(k), j: inf(k + 1), g: "diag" });
    barres.push({ i: inf(0), j: sup(0), g: "mont" }, { i: inf(n), j: sup(n), g: "mont" });
  } else {
    for (let k = 0; k <= n; k++) barres.push({ i: inf(k), j: sup(k), g: "mont" });
    for (let k = 0; k < n; k++) {
      const gauche = k < n / 2;
      // Pratt : diagonales descendant vers le centre (tendues) ; Howe : montant vers le centre (comprimées)
      const versCentreBas = type === "pratt" ? gauche : !gauche;
      barres.push(versCentreBas ? { i: sup(k), j: inf(k + 1), g: "diag" } : { i: inf(k), j: sup(k + 1), g: "diag" });
    }
  }
  return { noeuds, barres, inf, sup, p };
}

// d = { type, L, h (m), n (panneaux, pair), entraxe (m), G, Q (kN/m² de toiture), fy, fabrication: "chaud" | "froid",
//   sections: { sup: [b, t], inf: [b, t], mont: [b, t], diag: [b, t] } (mm), LcrHorsPlan (m, membrure supérieure),
//   annexeBB (booléen) : longueurs de flambement réduites de l'annexe BB.1.3 de l'EN 1993-1-1 pour des tubes soudés —
//   membrures 0,9·L (dans le plan et hors plan), montants et diagonales soudés sur tout leur pourtour, sans découpe
//   ni écrasement, 0,75·L ; sinon L (longueur d'épure, prudent) }
export function calculerTreillis(d) {
  const { type, L, h, n, entraxe, G, Q, fy } = d;
  const fab = d.fabrication ?? "chaud", Lhp = d.LcrHorsPlan ?? L / n;
  if (!(type in TYPES)) return { erreur: "Type de treillis inconnu." };
  if (![L, h, n, entraxe, G, Q, fy, Lhp].every(Number.isFinite) || L <= 0 || h <= 0 || entraxe <= 0 || G < 0 || Q < 0 || Lhp <= 0)
    return { erreur: "Vérifiez les données : portée, hauteur, entraxe positifs ; charges ≥ 0." };
  if (!Number.isInteger(n) || n < 2 || n % 2) return { erreur: "Nombre de panneaux pair, au moins 2." };
  const S = {};
  for (const g of ["sup", "inf", "mont", "diag"]) {
    const [b, t] = d.sections?.[g] ?? [];
    if (!(b > 0 && t > 0 && 2 * t < b)) return { erreur: `Section de la famille « ${g} » : b > 2t > 0.` };
    S[g] = tubeCarre(b, t, fab);
    const eps = Math.sqrt(235 / fy), ct = (b - 3 * t) / t;
    S[g].ct = ct; S[g].classe = ct <= 33 * eps ? 1 : ct <= 38 * eps ? 2 : ct <= 42 * eps ? 3 : 4;
  }
  const geo = geometrieTreillis(type, L, h, n);
  const barres = geo.barres.map(b => ({ ...b, E, A: S[b.g].A, I: S[b.g].I, treillis: true }));
  barres.forEach(b => { const a = geo.noeuds[b.i], c = geo.noeuds[b.j]; b.L = Math.hypot(c.x - a.x, c.y - a.y); });
  const poids = barres.reduce((s, b) => s + S[b.g].m * 9.81e-3 * b.L, 0);       // kN
  const noeuds = geo.noeuds.map((p, k) => ({ ...p, appui: k === geo.inf(0) ? { ux: true, uy: true } : k === geo.inf(n) ? { uy: true } : undefined }));

  const cas = (fG, fQ) => {
    const charges = [];
    for (let k = 0; k <= n; k++) {
      const part = (k === 0 || k === n ? 0.5 : 1) * geo.p * entraxe;
      charges.push({ n: geo.sup(k), Fy: -(fG * G + fQ * Q) * part });
    }
    // poids propre : moitié de chaque barre à chacun de ses nœuds
    for (const b of barres) {
      const P = fG * S[b.g].m * 9.81e-3 * b.L / 2;
      charges.push({ n: b.i, Fy: -P }, { n: b.j, Fy: -P });
    }
    return calculerStructure({ noeuds, barres, chargesNodales: charges });
  };
  const elu = cas(1.35, 1.5), els = cas(1, 1);
  if (elu.erreur) return { erreur: elu.erreur };

  const lam1 = 93.9 * Math.sqrt(235 / fy), alpha = ALPHA[fab === "froid" ? "c" : "a"];
  const verifs = barres.map((b, k) => {
    const N = elu.efforts[k].Ni, s = S[b.g];
    const NtRd = s.A * fy / GM0 / 1e3;
    const kBB = !d.annexeBB ? 1 : b.g === "sup" || b.g === "inf" ? 0.9 : 0.75;
    const Lcr1 = kBB * b.L, Lcr2 = kBB * (b.g === "sup" ? Lhp : b.L);   // dans le plan / hors plan
    const Lcr = Math.max(Lcr1, Lcr2);
    const lam = Math.max(Lcr1, Lcr2) * 1000 / s.i / lam1;
    const chi = chiFl(lam, alpha);
    const NbRd = chi * s.A * fy / GM1 / 1e3;
    const taux = N >= 0 ? N / NtRd : -N / NbRd;
    return { k, g: b.g, i: b.i, j: b.j, L: b.L, N, NtRd, Lcr, kBB, lam, chi, NbRd, taux, classe: s.classe };
  });
  const mi = geo.inf(n / 2);
  const fleche = -els.deplacements[mi].uy * 1000;                    // mm
  const classe4 = Object.values(S).some(s => s.classe === 4);
  const tauxMax = Math.max(...verifs.map(v => v.taux));
  return { type, L, h, n, entraxe, G, Q, fy, fab, Lhp, annexeBB: !!d.annexeBB, S, geo, barres, noeuds, poids, elu, els, verifs, fleche, flecheLim: L * 1000 / 300,
    classe4, tauxMax, ok: tauxMax <= 1 && !classe4 && fleche <= L * 1000 / 300 };
}
