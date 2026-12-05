// Tests du module Charges neige / vent : formules fermées, continuité des lois d'altitude
// et non-régression par rapport au script d'origine.
import { test } from "node:test";
import assert from "node:assert/strict";
import { calculerCharges, deltaS, coefExpo, ZONES_NEIGE } from "../lib/ec3/charges.js";

const proche = (val, ref, tol, msg) => assert.ok(Math.abs(val - ref) <= tol, `${msg} : ${val} au lieu de ${ref}`);
const DEFAUT = { zone: "A2", A: 150, mu: 0.8, ce: 1, ct: 1, region: "2", terrain: "II", z: 8, cpe: 0.8 };

test("neige sous 200 m : s = μ1·Ce·Ct·sk0", () => {
  const r = calculerCharges(DEFAUT);
  assert.equal(r.dS, 0);
  proche(r.s, 0.8 * 0.45, 1e-12, "s");
});

test("surcharge d'altitude : valeurs ponctuelles et continuité aux changements de loi", () => {
  proche(deltaS("A2", 400), 0.20, 1e-12, "A2, 400 m");
  proche(deltaS("B1", 800), 0.75, 1e-12, "B1, 800 m");
  proche(deltaS("C1", 1500), 3.5 * 1.5 - 2.45, 1e-12, "C1, 1500 m");
  proche(deltaS("E", 800), 1.50, 1e-12, "E, 800 m");
  for (const zone of ZONES_NEIGE)
    for (const A of [200, 500, 1000])
      proche(deltaS(zone, A + 1e-9), deltaS(zone, A), 1e-6, `continuité ${zone} à ${A} m`);
});

test("vent : qb = ½·ρ·vb² et ce(z) = kr²·ln(z/z0)·(ln(z/z0) + 7)", () => {
  const r = calculerCharges(DEFAUT);
  proche(r.qb, 0.5 * 1.225 * 24 ** 2 / 1000, 1e-12, "qb région 2");
  const ln = Math.log(8 / 0.05);
  proche(r.ceZ, 0.19 ** 2 * ln * (ln + 7), 1e-12, "ce(8 m), terrain II");
  proche(r.ceZ, 2.2, 0.05, "ce(8 m) lu sur la figure 4.2 de l'EN 1991-1-4");
  proche(r.qp, r.ceZ * r.qb, 1e-12, "qp");
  proche(r.w, 0.8 * r.qp, 1e-12, "w");
});

test("ce(z) constant sous z_min", () => {
  assert.equal(coefExpo(3, "IV"), coefExpo(15, "IV"));
  assert.ok(coefExpo(16, "IV") > coefExpo(15, "IV"));
});

test("données invalides", () => {
  assert.ok(calculerCharges({ ...DEFAUT, A: 2500 }).erreur);
  assert.ok(calculerCharges({ ...DEFAUT, A: -1 }).erreur);
  assert.ok(calculerCharges({ ...DEFAUT, z: 0 }).erreur);
  assert.ok(calculerCharges({ ...DEFAUT, mu: NaN }).erreur);
});

// Non-régression : valeurs affichées par le script d'origine, relevées dans le navigateur.
// [s, qb, ce(z), qp, w] arrondis à 0,001
const REFERENCES = [
  ["défaut", DEFAUT, [0.360, 0.353, 2.212, 0.781, 0.624]],
  ["A2 400 m", { ...DEFAUT, A: 400 }, [0.520, 0.353, 2.212, 0.781, 0.624]],
  ["B1 800 m, terrain IIIb", { ...DEFAUT, zone: "B1", A: 800, terrain: "IIIb", z: 12 }, [1.040, 0.353, 1.612, 0.569, 0.455]],
  ["E 1500 m, région 4, terrain 0", { zone: "E", A: 1500, mu: 0.6, ce: 1.25, ct: 0.9, region: "4", terrain: "0", z: 20, cpe: -1.2 },
    [4.793, 0.480, 3.317, 1.593, -1.912]],
  ["D, z sous z_min, terrain IV", { zone: "D", A: 0, mu: 0.6, ce: 1.25, ct: 0.9, region: "3", terrain: "IV", z: 6, cpe: -1.2 },
    [0.608, 0.414, 1.444, 0.598, -0.717]],
];
for (const [nom, d, attendu] of REFERENCES) {
  test(`non-régression : ${nom}`, () => {
    const r = calculerCharges(d);
    const a3 = x => Math.round(x * 1000) / 1000;
    assert.deepEqual([a3(r.s), a3(r.qb), a3(r.ceZ), a3(r.qp), a3(r.w)], attendu);
  });
}
