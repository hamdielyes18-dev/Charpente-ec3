// Tests de l'analyse élastique plane (méthode des déplacements), de la poutre treillis et du plancher métallique,
// contre des solutions de résistance des matériaux en forme fermée.
import { test } from "node:test";
import assert from "node:assert/strict";
import { calculerStructure, extremes } from "../lib/ec3/structure2d.js";
import { calculerTreillis, geometrieTreillis } from "../lib/ec3/treillis.js";
import { calculerPlancher, verifierSolive } from "../lib/ec3/plancher.js";
import { IPE } from "../lib/ec3/profils.js";

const proche = (x, y, tol = 1e-6) => assert.ok(Math.abs(x - y) <= tol * Math.max(1, Math.abs(y)), `${x} ≠ ${y}`);
const E = 210000, A = 5000, I = 8e7;                                   // MPa, mm², mm⁴
const EI = E * 1e3 * I * 1e-12;                                        // kN·m²

test("poutre sur deux appuis, charge uniforme : M = qL²/8, flèche 5qL⁴/384EI", () => {
  const L = 6, q = 10;
  const r = calculerStructure({
    noeuds: [{ x: 0, y: 0, appui: { ux: true, uy: true } }, { x: L / 2, y: 0 }, { x: L, y: 0, appui: { uy: true } }],
    barres: [{ i: 0, j: 1, E, A, I }, { i: 1, j: 2, E, A, I }],
    chargesReparties: [{ b: 0, qy: -q }, { b: 1, qy: -q }],
  });
  proche(r.efforts[0].Mj, q * L * L / 8);
  proche(r.reactions[0].Ry, q * L / 2); proche(r.reactions[2].Ry, q * L / 2);
  proche(-r.deplacements[1].uy, 5 * q * L ** 4 / (384 * EI));
  proche(extremes(r.efforts[0]).max, q * L * L / 8, 1e-3);
});

test("poutre bi-encastrée : M aux appuis −qL²/12, à mi-travée qL²/24", () => {
  const L = 5, q = 12;
  const r = calculerStructure({
    noeuds: [{ x: 0, y: 0, appui: { ux: true, uy: true, rz: true } }, { x: L, y: 0, appui: { ux: true, uy: true, rz: true } }],
    barres: [{ i: 0, j: 1, E, A, I }], chargesReparties: [{ b: 0, qy: -q }],
  });
  const e = r.efforts[0];
  proche(e.Mi, -q * L * L / 12); proche(e.Mj, -q * L * L / 12); proche(e.M(L / 2), q * L * L / 24);
  proche(Math.abs(r.reactions[0].M), q * L * L / 12);
});

test("console : charge ponctuelle en bout, flèche PL³/3EI et moment d'encastrement PL", () => {
  const L = 3, P = 20;
  const r = calculerStructure({
    noeuds: [{ x: 0, y: 0, appui: { ux: true, uy: true, rz: true } }, { x: L, y: 0 }],
    barres: [{ i: 0, j: 1, E, A, I }], chargesNodales: [{ n: 1, Fy: -P }],
  });
  proche(-r.deplacements[1].uy, P * L ** 3 / (3 * EI));
  proche(r.efforts[0].Mi, -P * L);
  proche(r.reactions[0].Ry, P);
});

test("portique encastré en pied, charge horizontale en tête : solution de Kleinlogel", () => {
  // Poteaux et traverse identiques (k = I_t·h/(I_p·L) = h/L) ; force H en tête :
  // M pied = H·h/2 · (3k + 1)/(6k + 1), M tête = H·h/2 · 3k/(6k + 1)
  const h = 4, L = 6, H = 30, k = h / L;
  const r = calculerStructure({
    noeuds: [{ x: 0, y: 0, appui: { ux: true, uy: true, rz: true } }, { x: 0, y: h }, { x: L, y: h }, { x: L, y: 0, appui: { ux: true, uy: true, rz: true } }],
    barres: [{ i: 0, j: 1, E, A: 1e9, I }, { i: 1, j: 2, E, A: 1e9, I }, { i: 2, j: 3, E, A: 1e9, I }],     // A très grand : sans raccourcissement
    chargesNodales: [{ n: 1, Fx: H }],
  });
  const Mpied = H * h / 2 * (3 * k + 1) / (6 * k + 1), Mtete = H * h / 2 * 3 * k / (6 * k + 1);
  proche(Math.abs(r.efforts[0].Mi), Mpied, 1e-5); proche(Math.abs(r.efforts[0].Mj), Mtete, 1e-5);
  proche(r.reactions[0].Rx + r.reactions[3].Rx, -H);
});

test("charge projetée sur barre inclinée : réactions identiques à la charge horizontale équivalente", () => {
  const r = calculerStructure({
    noeuds: [{ x: 0, y: 0, appui: { ux: true, uy: true } }, { x: 8, y: 2, appui: { uy: true } }],
    barres: [{ i: 0, j: 1, E, A, I }], chargesReparties: [{ b: 0, qy: -5, projetee: true }],
  });
  proche(r.reactions[0].Ry + r.reactions[1].Ry, 40);
  proche(extremes(r.efforts[0]).max, 5 * 64 / 8, 1e-3);
});

test("treillis : efforts de Ritter dans les membrures et équilibre des diagonales", () => {
  // Treillis Pratt de portée 4p, hauteur h, charges P aux 3 nœuds intérieurs de la membrure supérieure
  const n = 4, L = 8, h = 1.5, P = 10, g = geometrieTreillis("pratt", L, h, n);
  const r = calculerStructure({
    noeuds: g.noeuds.map((p, k) => ({ ...p, appui: k === g.inf(0) ? { ux: true, uy: true } : k === g.inf(n) ? { uy: true } : undefined })),
    barres: g.barres.map(b => ({ ...b, E, A, treillis: true })),
    chargesNodales: [1, 2, 3].map(k => ({ n: g.sup(k), Fy: -P })),
  });
  // Panneau 2 (x = 2 à 4 m) : membrure inférieure, moment autour du nœud supérieur x = 2 m → 1,5P·2/h (traction) ;
  // membrure supérieure, moment autour du nœud inférieur x = 4 m → (1,5P·4 − P·2)/h (compression)
  const kInf = g.barres.findIndex(b => b.g === "inf" && b.i === g.inf(1));
  proche(r.efforts[kInf].Ni, 1.5 * P * 2 / h);
  const kSup = g.barres.findIndex(b => b.g === "sup" && b.i === g.sup(1));
  proche(r.efforts[kSup].Ni, -(1.5 * P * 4 - P * 2) / h);
  // Première diagonale : V = 1,5P, N = V/sin θ (traction en Pratt)
  const kD = g.barres.findIndex(b => b.g === "diag" && b.i === g.sup(0));
  proche(r.efforts[kD].Ni, 1.5 * P * Math.hypot(2, h) / h);
});

test("poutre treillis : ELU, flèche, sens des efforts Pratt / Howe", () => {
  const base = { L: 12, h: 1.2, n: 8, entraxe: 5, G: 0.5, Q: 0.8, fy: 355, sections: { sup: [100, 6], inf: [90, 5], mont: [60, 4], diag: [70, 4] }, LcrHorsPlan: 1.5 };
  const p = calculerTreillis({ ...base, type: "pratt" }), w = calculerTreillis({ ...base, type: "howe" });
  assert.ok(!p.erreur && !w.erreur);
  assert.ok(p.verifs.filter(v => v.g === "diag").every(v => v.N > 0));
  assert.ok(w.verifs.filter(v => v.g === "diag").every(v => v.N < 0));
  // membrure au centre ≈ M/h, M = (charge totale ELU)·L/8
  const Wtot = (1.35 * 0.5 + 1.5 * 0.8) * 12 * 5 + 1.35 * p.poids;
  const Nc = Math.min(...p.verifs.filter(v => v.g === "sup").map(v => v.N));
  proche(-Nc, Wtot * 12 / 8 / 1.2, 0.02);
  assert.ok(p.ok && p.fleche > 0 && p.fleche < p.flecheLim);
  assert.ok(calculerTreillis({ ...base, type: "pratt", n: 7 }).erreur);
});

test("plancher : solive choisie = IPE le plus léger qui passe, poutre principale vérifiée", () => {
  const r = calculerPlancher({ Ls: 6, e: 2, Lp: 8, G: 3, Q: 2.5, fy: 235 });
  assert.ok(r.ok, r.erreur);
  const k = IPE.findIndex(p => p.n === r.solive.p.n);
  assert.ok(k > 0 && verifierSolive(IPE[k - 1], { Ls: 6, e: 2, G: 3, Q: 2.5, fy: 235, limQ: 300, limT: 250 }).tauxMax > 1);
  // M_Ed solive = q_u·L²/8
  const qu = 1.35 * (3 * 2 + r.solive.pp) + 1.5 * 2.5 * 2;
  proche(r.solive.MEd, qu * 36 / 8);
  // poutre : 3 charges ponctuelles à 2, 4, 6 m : M max au centre = 1,5P·4 − P·2 = 4P, plus le poids propre
  const P = r.poutre.Pu;
  proche(r.poutre.MEd, 4 * P + 1.35 * r.poutre.pp * 64 / 8, 1e-6);
  assert.ok(r.poutre.Mcr > r.poutre.MEd);
  assert.ok(calculerPlancher({ Ls: 6, e: 9, Lp: 8, G: 3, Q: 2.5, fy: 235 }).erreur);
});

test("portique : imperfection φ, équilibre vertical, α_cr de Horne contre la raideur latérale en forme fermée", async () => {
  const { calculerPortique, imperfection } = await import("../lib/ec3/portique.js");
  const { PROFILS } = await import("../lib/ec3/profils.js");
  const im = imperfection(6);
  proche(im.phi, (2 / Math.sqrt(6)) * Math.sqrt(0.75) / 200);
  proche(imperfection(2).ah, 1); proche(imperfection(16).ah, 2 / 3);
  const d = { L: 20, h: 6, f: 0, e: 6, pieds: "articules", poteau: "IPE 450", traverse: "IPE 450", fy: 235, G: 0.35, S: 0.6, qp: 0.7, LzPoteau: 3, LzTraverse: 1.5 };
  const r = calculerPortique(d);
  assert.ok(!r.erreur, r.erreur);
  const p = PROFILS.find(x => x.n === "IPE 450"), pp = p.m * 9.81e-3;
  const c1 = r.cas.find(k => k.nom === "1,35G + 1,5S");
  proche(c1.V, 1.35 * ((0.35 * 6 + pp) * 20 + 2 * pp * 6) + 1.5 * 0.6 * 6 * 20, 1e-9);
  // Portique bi-articulé à traverse horizontale : δ = H·h³/(6EI_p) + H·h²·L/(12EI_t) ⇒ α_cr = h/(V·(h³/(6EI) + h²L/(12EI)))
  const EI = 210e6 * p.Iy * 1e-8;
  const alpha = 6 / (c1.V * (216 / (6 * EI) + 36 * 20 / (12 * EI)));
  proche(c1.alphaCr, alpha, 0.01);
  // Poussée en pied du portique bi-articulé (charge uniforme q sur la traverse) : H = qL²/(4h(2k + 3)), k = I_t·h/(I_p·L)
  const qT = 1.35 * (0.35 * 6 + pp) + 1.5 * 0.6 * 6, k = 6 / 20;
  proche(Math.abs(c1.r.reactions[0].Rx), qT * 400 / (24 * (2 * k + 3)), 0.02);   // à 2 % : forces d'imperfection en tête
  assert.ok(r.verifs.length === 4);
  assert.ok(calculerPortique({ ...d, poteau: "UPN 200" }).erreur);
});
