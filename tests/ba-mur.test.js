// Tests du module Mur de soutènement en T renversé : poussée de Rankine, stabilité EN 1997-1, efforts dans le béton.
import { test } from "node:test";
import assert from "node:assert/strict";
import { Ka, pression, predimensionner, calculerMur } from "../lib/ba/mur.js";

const proche = (v, ref, tol, msg) => assert.ok(Math.abs(v - ref) <= tol * Math.max(1, Math.abs(ref)), `${msg} : ${v} au lieu de ${ref}`);
const integrer = (f, a, b, n = 4000) => { let s = 0; const h = (b - a) / n; for (let i = 0; i < n; i++) s += f(a + (i + 0.5) * h) * h; return s; };
const BASE = { H: 4, et: 0.2, eb: 0.35, hs: 0.35, Lp: 0.7, Lt: 1.75, gamma: 18, phi: 30, q: 10, sigmaAdm: 200, fck: 25, c: 40, phiB: 12 };

test("coefficient de poussée de Rankine", () => {
  proche(Ka(30), 1 / 3, 1e-12, "K_a(30°) = 1/3");
  proche(Ka(35), (1 - Math.sin(35 * Math.PI / 180)) / (1 + Math.sin(35 * Math.PI / 180)), 1e-12, "(1 − sin φ)/(1 + sin φ)");
});

test("répartition des contraintes : résultante et moment conservés (trapèze et triangle)", () => {
  for (const [V, xR, B] of [[300, 1.4, 2.5], [300, 1.0, 2.5], [300, 0.6, 2.5], [300, 1.9, 2.5]]) {
    const p = pression(V, xR, B);
    proche(integrer(p, 0, B), V, 1e-6, `ΣR (xR = ${xR})`);
    proche(integrer(x => p(x) * x, 0, B), V * xR, 1e-6, `moment (xR = ${xR})`);
    assert.ok(integrer(x => Math.min(p(x), 0), 0, B) === 0, "pas de traction");
  }
});

test("mur complet : poussées, stabilité et moments, calcul à la main", () => {
  const r = calculerMur(BASE);
  assert.ok(!r.erreur);
  const B = 0.7 + 0.35 + 1.75, hm = 3.65;
  proche(r.B, B, 1e-12, "B");
  proche(r.Pa, 18 * 16 / 6, 1e-12, "P_a = K_a·γ·H²/2 = 48 kN/m");
  proche(r.Pq, 10 * 4 / 3, 1e-12, "P_q = K_a·q·H");
  // poids et moments stabilisants autour du bord du patin
  const W = [
    [B * 0.35 * 25, B / 2], [0.2 * hm * 25, 0.7 + 0.1], [0.15 * hm / 2 * 25, 0.9 + 0.05],
    [1.75 * hm * 18, 1.05 + 0.875], [0.15 * hm / 2 * 18, 0.9 + 0.1],
  ];
  proche(r.Wk, W.reduce((s, w) => s + w[0], 0), 1e-12, "ΣW");
  proche(r.MWk, W.reduce((s, w) => s + w[0] * w[1], 0), 1e-12, "ΣW·x");
  proche(r.Mdst, 1.1 * 48 * 4 / 3 + 1.5 * r.Pq * 2, 1e-12, "M_dst (EQU)");
  proche(r.Mstb, 0.9 * r.MWk, 1e-12, "M_stb");
  proche(r.Hd, 1.35 * 48 + 1.5 * r.Pq, 1e-12, "H_d");
  proche(r.Rd, r.Wk * Math.tan(Math.PI / 6) / 1.1, 1e-12, "R_d = V·tan φ'/1,1");
  // portance ELS : Meyerhof avec la surcharge sur le talon
  const V = r.Wk + 10 * 1.9, xR = (r.MWk + 10 * 1.9 * (B - 0.95) - 64 - r.Pq * 2) / V;
  proche(r.qref, V / (B - 2 * Math.abs(B / 2 - xR)), 1e-12, "q_ref");
  // voile : console sous poussée triangulaire + rectangulaire
  proche(r.MVoile, 1.35 * 18 / 3 * hm ** 3 / 6 + 1.5 * 10 / 3 * hm ** 2 / 2, 1e-12, "M_voile");
  // équilibre ELU de la semelle : ΣR sol = V_u
  proche(integrer(r.pu, 0, B), r.Vu, 1e-6, "équilibre vertical");
  assert.ok(r.MTalon > 0 && r.MPatin > 0, "talon tendu en face supérieure, patin en face inférieure");
  assert.ok(r.voile.AsProv >= r.voile.AsReq && r.voile.s % 5 === 0 && r.voile.s <= 250);
  assert.ok(r.ok);
});

test("prédimensionnement : B ≈ 0,7H, épaisseurs ≈ H/12, mur stable", () => {
  const p = predimensionner(5);
  proche(p.Lp + p.eb + p.Lt, 3.5, 1e-9, "B = 0,7H");
  assert.ok(p.hs >= 5 / 12 && p.eb >= 5 / 12);
  assert.ok(calculerMur({ ...BASE, H: 5, ...p }).ok);
});

test("mur trop court : glissement non vérifié ; données invalides", () => {
  const r = calculerMur({ ...BASE, Lt: 0.6 });
  assert.ok(!r.ok && r.verifs.find(v => v.cle === "glissement").taux > 1);
  assert.ok(calculerMur({ ...BASE, eb: 0.1 }).erreur);
  assert.ok(calculerMur({ ...BASE, phi: 50 }).erreur);
  assert.ok(calculerMur({ ...BASE, hs: 5 }).erreur);
  assert.match(calculerMur({ ...BASE, H: 9, et: 0.15, eb: 0.15 }).erreur ?? "", /aciers comprimés/);
});
