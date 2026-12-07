// Tests du module Ancrages et recouvrements (EC2 §8.3, 8.4, 8.7).
import { test } from "node:test";
import assert from "node:assert/strict";
import { beton } from "../lib/ba/materiaux.js";
import { fbd, coefficients, calculerAncrage } from "../lib/ba/ancrage.js";

const proche = (v, ref, tol, msg) => assert.ok(Math.abs(v - ref) <= tol * Math.max(1, Math.abs(ref)), `${msg} : ${v} au lieu de ${ref}`);
const BASE = { phi: 16, fck: 25, fyk: 500, a: 75, c: 25, c1: 25, traction: true, forme: "droite" };

test("contrainte d'adhérence f_bd (8.2)", () => {
  const f = fbd(16, 25);
  proche(f.fctd, 0.7 * beton(25).fctm / 1.5, 1e-12, "f_ctd");
  proche(f.fbd, 2.25 * f.fctd, 1e-12, "f_bd, bonne adhérence");
  proche(fbd(16, 25, false).fbd, 0.7 * f.fbd, 1e-12, "η1 = 0,7");
  proche(fbd(40, 25).eta2, 0.92, 1e-12, "η2 = (132 − φ)/100");
});

test("coefficients du tableau 8.2", () => {
  const o = { ...BASE, As: 201, K: 0.1, sumAst: 402, sumAstMin: 50.25, p: 5 };
  const c = coefficients(o);
  assert.equal(c.cd, 25);
  proche(c.a2, 1 - 0.15 * 9 / 16, 1e-12, "α2 droite");
  proche(c.a3, 1 - 0.1 * (402 - 50.25) / 201, 1e-12, "α3");
  proche(c.a5, 0.8, 1e-12, "α5");
  proche(c.a235, Math.max(0.7, c.a2 * c.a3 * c.a5), 1e-12, "α2·α3·α5 ≥ 0,7");
  // barre courbée, cd > 3φ → α1 = 0,7 ; α2 = 1 − 0,15(cd − 3φ)/φ
  const k = coefficients({ ...BASE, forme: "courbe", phi: 10, a: 200, c1: 50, As: 78.5 });
  assert.equal(k.cd, 50); assert.equal(k.a1, 0.7);
  proche(k.a2, 1 - 0.15 * 2, 1e-12, "α2 courbe");
  // compression : tous les α (sauf α4) valent 1
  const z = coefficients({ ...o, traction: false });
  assert.deepEqual([z.a1, z.a2, z.a3, z.a5], [1, 1, 1, 1]);
});

test("ancrage, recouvrement et mandrin, calcul à la main", () => {
  const r = calculerAncrage({ ...BASE, rho1: 50 });
  const lb = 16 / 4 * (500 / 1.15) / r.fbd;
  proche(r.lbrqd, lb, 1e-12, "l_b,rqd");
  proche(r.lbd, Math.max(r.a2 * lb, 160, 0.3 * lb), 1e-12, "l_bd");
  proche(r.a6, Math.sqrt(2), 1e-12, "α6 (50 %)");
  proche(r.l0, Math.max(r.a2 * Math.sqrt(2) * lb, 0.3 * Math.sqrt(2) * lb, 240, 200), 1e-12, "l_0");
  assert.equal(r.phimMin, 64);
  proche(r.phimEcrasement, r.As * r.sigma * (1 / r.ab + 1 / 32) / (25 / 1.5), 1e-12, "(8.1)");
  // compression : l_b,min = max(0,6 l_b,rqd ; 10φ ; 100)
  const z = calculerAncrage({ ...BASE, traction: false });
  proche(z.lbmin, 0.6 * z.lbrqd, 1e-12, "l_b,min compression");
  // contrainte réduite
  proche(calculerAncrage({ ...BASE, sigma: 200 }).lbrqd, 4 * 200 / r.fbd, 1e-12, "σ_sd saisie");
  assert.ok(calculerAncrage({ ...BASE, fck: 60 }).erreur);
  assert.ok(calculerAncrage({ ...BASE, phi: NaN }).erreur);
});
