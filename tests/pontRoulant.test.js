// Tests du module Ponts roulants : actions EN 1991-3 recalculées à la main, équilibre des efforts de mise en crabe,
// coefficients du tableau 5.2 de l'EN 1993-6 contrôlés sur le tableau 5.3, résistance de l'âme (EN 1993-1-5 §6),
// bornes des efforts sur une poutre isostatique.
import { test } from "node:test";
import assert from "node:assert/strict";
import { actionsPont, calculerPontRoulant, coefsAile, resistanceAme, SYSTEMES, GAMMA_Q } from "../lib/ec3/pontRoulant.js";

const proche = (v, ref, tol, msg) => assert.ok(Math.abs(v - ref) <= tol * Math.max(1, Math.abs(ref)), `${msg} : ${v} au lieu de ${ref}`);

const PONT = { Qh: 50, Qt: 10, Qc: 60, l: 15, emin: 1, a: 3, hc: "HC2", vh: 0.1, phi5: 1.5, mu: 0.2,
  entrainement: "individuel", mw: 2, systeme: "IFF", guidage: "boudins", x: 10, br: 50 };
const POUTRE = { pont: PONT, type: "pose", N: 3, L: 6, profil: "HEB 300", fy: 235, Lc: 6, gSup: 0,
  rail: { mode: "plat", b: 50, h: 30 }, fixation: "b", nAile: 30 };

test("charges de galets et coefficients dynamiques (fig. 2.1, tableaux 2.4 et 2.5), calcul à la main", () => {
  const A = actionsPont(PONT);
  proche(A.Qrmax, (30 + 60 * 14 / 15) / 2, 1e-12, "Q_r,max = 43 kN");
  proche(A.Qracc, (30 + 60 / 15) / 2, 1e-12, "Q_r,(max) = 17 kN");
  proche(A.Qrmin, (30 + 10 / 15) / 2, 1e-12, "Q_r,min");
  proche(A.phi2, 1.10 + 0.34 * 0.1, 1e-12, "φ2 = 1,134");
  proche(A.G1max, 1.1 * (30 + 10 * 14 / 15) / 2 + 1.134 * 50 * 14 / 15 / 2, 1e-12, "groupe 1 : φ1·poids + φ2·charge levée");
});

test("efforts d'accélération (éq. 2.2 à 2.5) : K, H_L, ξ, H_T", () => {
  const A = actionsPont(PONT);
  proche(A.K, 0.2 * 2 * A.Qrmin, 1e-12, "K = μ·m_w·Q_r,min");
  proche(A.HL, 1.5 * A.K / 2, 1e-12, "H_L = φ5·K/n_r");
  proche(A.xi1, 86 / 120, 1e-12, "ξ1");
  const M = A.K * (86 / 120 - 0.5) * 15;
  proche(A.HT1, 1.5 * (34 / 120) * M / 3, 1e-12, "H_T,1");
  proche(A.HT2, 1.5 * (86 / 120) * M / 3, 1e-12, "H_T,2");
  proche(actionsPont({ ...PONT, entrainement: "central" }).K, 0.2 * (A.Qrmin + A.Qrmin_acc), 1e-12, "entraînement central");
});

test("mise en crabe : angle (tableau 2.7), f (éq. 2.11) et valeurs IFF", () => {
  const A = actionsPont(PONT);
  proche(A.alpha, 10 / 3000 + 0.10 * 50 / 3000 + 0.001, 1e-12, "α = α_F + α_V + α_0 (boudins : 0,75x ≥ 10 mm, y = 0,10 b)");
  proche(A.f, 0.3 * (1 - Math.exp(-250 * A.alpha)), 1e-12, "f");
  proche(A.crabeA.h, 3, 1e-12, "IFF : h = Σe²/Σe = a");
  proche(A.crabeA.S, A.f * 0.5 * 120, 1e-12, "S = f·λ_S·ΣQ_r, λ_S = 1/2");
  assert.equal(actionsPont({ ...PONT, x: 30, br: 200, a: 1 }).alpha, 0.015);   // plafond de l'éq. (2.12)
  proche(actionsPont({ ...PONT, guidage: "galets", x: 4 }).alphaF, 5 / 3000, 1e-12, "galets de guidage : 0,75x ≥ 5 mm");
});

test("mise en crabe : équilibre transversal S = Σ H_S,i,j,T pour les quatre systèmes (tableau 2.9)", () => {
  for (const systeme of Object.keys(SYSTEMES)) {
    const A = actionsPont({ ...PONT, systeme });
    for (const c of [A.crabeA, A.crabeB]) {
      const somme = [...c.HS1T, ...c.HS2T].reduce((x, y) => x + y, 0);
      proche(c.S, somme, 1e-9, `${systeme}`);
    }
    if (systeme.endsWith("FM")) assert.deepEqual(A.crabeA.HS2T, [0, 0]);
    if (systeme.startsWith("I")) assert.equal(A.crabeA.HS1L, 0);
  }
  // CFF : h = (m·ξ1·ξ2·l² + Σe²)/Σe avec m = 1
  const A = actionsPont({ ...PONT, systeme: "CFF" });
  proche(A.crabeA.h, (A.xi1 * A.xi2 * 225 + 9) / 3, 1e-12, "h CFF");
  proche(A.crabeA.HS1L, A.f * A.xi1 * A.xi2 * 15 / (2 * A.crabeA.h) * 120, 1e-12, "H_S,1,j,L CFF");
});

test("tableau 5.2 (semelles parallèles) contrôlé sur le tableau 5.3 de la même norme (μ = 0,10 et 0,15)", () => {
  const T53 = { 0.10: { cx: [0.2, 2.3, 2.2], cy: [-1.9, 0.6, 0] }, 0.15: { cx: [0.2, 2.1, 1.7], cy: [-1.8, 0.6, 0] } };
  for (const [mu, ref] of Object.entries(T53)) {
    const c = coefsAile(+mu);
    c.cx.forEach((v, i) => assert.ok(Math.abs(v - ref.cx[i]) <= 0.06, `c_x${i} (μ = ${mu}) : ${v}`));
    c.cy.forEach((v, i) => {
      if (i === 1 && mu === "0.15") return;   // écart propre à la norme, voir ci-dessous
      assert.ok(Math.abs(v - ref.cy[i]) <= 0.06, `c_y${i} (μ = ${mu}) : ${v}`);
    });
  }
  // Tableau 5.2 relu en haute résolution : c_y1 = 10,108 − 7,408μ − 10,108·e^(−1,364μ) donne 0,76 à μ = 0,15,
  // alors que le tableau 5.3 (méthode alternative) donne 0,6. Le module retient le tableau 5.2 (plus défavorable).
  assert.ok(Math.abs(coefsAile(0.15).cy[1] - 0.759) < 0.001);
});

test("résistance de l'âme à une charge transversale (EN 1993-1-5 §6), HEB 300, s_s = 100 mm, calcul à la main", () => {
  const R = resistanceAme({ ss: 100, tf: 19, tw: 11, hw: 262, b: 300, fy: 235 });
  proche(R.Fcr, 0.9 * 6 * 210000 * 11 ** 3 / 262, 1e-12, "F_cr");
  assert.equal(R.m2, 0);                                 // λ_F ≤ 0,5 : m2 = 0
  proche(R.ly, 100 + 2 * 19 * (1 + Math.sqrt(300 / 11)), 1e-12, "l_y");
  assert.equal(R.chiF, 1);
  proche(R.FRd / 1e3, 235 * R.ly * 11 / 1e3, 1e-12, "F_Rd ≈ 870 kN");
});

test("poutre isostatique : moment ELU entre deux bornes en formules fermées", () => {
  const r = calculerPontRoulant({ ...POUTRE, N: 1 });
  const { L } = r, a = r.actions.a, P = r.actions.G1max;
  const Mconvoi = P * (2 * L - a) ** 2 / (8 * L);       // deux galets égaux, a < 0,586 L
  const u = L / 2 - a / 4;
  const bas = GAMMA_Q * Mconvoi + 1.35 * r.g * u * (L - u) / 2;
  const haut = GAMMA_Q * Mconvoi + 1.35 * r.g * L * L / 8;
  assert.ok(r.MyMax >= bas - 1e-9 && r.MyMax <= haut + 1e-9, `M_y,Ed = ${r.MyMax} hors [${bas}, ${haut}]`);
  assert.ok(Math.abs(r.MyMin) < 1e-9, "pas de moment négatif en isostatique");
  // effort tranchant : galets au droit de l'appui
  proche(r.VEd, GAMMA_Q * P * (2 - a / L) + 1.35 * r.g * L / 2, 1e-6, "V_Ed");
});

test("poutre continue : moment sur appui négatif, réactions symétriques", () => {
  const r = calculerPontRoulant(POUTRE);
  assert.ok(r.MyMin < 0);
  proche(r.reactions[0].RvEd, r.reactions[3].RvEd, 1e-9, "symétrie des réactions de rive");
  proche(r.reactions[1].RvEd, r.reactions[2].RvEd, 1e-9, "symétrie des réactions intermédiaires");
});

test("pont suspendu : pas de torsion ni d'effort latéral sur la semelle supérieure", () => {
  const r = calculerPontRoulant({ ...POUTRE, type: "suspendu" });
  assert.equal(r.MzSupEd, 0);
  assert.ok(r.MzInfEd > 0);
  assert.ok(r.aile.FfRd > 0 && r.rev.mu > 0);
});

test("données invalides", () => {
  assert.ok(actionsPont({ ...PONT, Qc: 0 }).erreur);
  assert.ok(actionsPont({ ...PONT, emin: 8 }).erreur);
  assert.ok(actionsPont({ ...PONT, mw: 0 }).erreur);
  assert.ok(calculerPontRoulant({ ...POUTRE, Lc: 7 }).erreur);
  assert.ok(calculerPontRoulant({ ...POUTRE, L: 2 }).erreur);             // empattement ≥ portée
  assert.ok(calculerPontRoulant({ ...POUTRE, type: "suspendu", nAile: 200 }).erreur);
  assert.ok(calculerPontRoulant({ ...POUTRE, rail: { mode: "plat", b: 400, h: 30 } }).erreur);
});

test("appuis d'extrémité encastrés : moment d'encastrement négatif, moment en travée réduit, symétrie", () => {
  const art = calculerPontRoulant({ ...POUTRE, N: 1 });
  const ee = calculerPontRoulant({ ...POUTRE, N: 1, appuis: { gauche: "encastrement", droite: "encastrement" } });
  assert.ok(ee.MyMin < 0 && ee.MyMax < art.MyMax);
  proche(ee.reactions[0].MEd, ee.reactions[1].MEd, 1e-9, "symétrie des moments d'encastrement");
  assert.equal(art.reactions[0].MEd, null);
  // bornes : 2 galets P d'entraxe a, bi-encastrée ; 4PL/27 ≤ |M_A| ≤ 2·4PL/27 (max de P·a·b²/L² pour a = L/3)
  const P = GAMMA_Q * ee.actions.G1max, L = ee.L;
  assert.ok(-ee.reactions[0].MEd >= 4 * P * L / 27 && -ee.reactions[0].MEd <= 8 * P * L / 27 + 1.35 * ee.g * L * L / 12 + 1e-9);
  // effort latéral : semelles inchangées (articulées dans le plan horizontal)
  proche(ee.MzSupEd, art.MzSupEd, 1e-12, "M_z semelle supérieure");
  // encastrée d'un seul côté : réaction verticale côté encastré plus grande
  const ea = calculerPontRoulant({ ...POUTRE, N: 1, appuis: { gauche: "encastrement", droite: "articulation" } });
  assert.ok(ea.reactions[0].RvEd > ea.reactions[1].RvEd);
  assert.ok(calculerPontRoulant({ ...POUTRE, appuis: { gauche: "libre", droite: "articulation" } }).erreur);
});
