// Tests du module Assemblage boulonné : valeurs de résistance tabulées, formules fermées
// et non-régression par rapport au script d'origine.
import { test } from "node:test";
import assert from "node:assert/strict";
import { calculerAssemblage } from "../lib/ec3/assemblage.js";

const proche = (val, ref, tol, msg) => assert.ok(Math.abs(val - ref) <= tol, `${msg} : ${val} au lieu de ${ref}`);
const DEFAUT = { d: 16, classe: "8.8", m: 2, n: 4, e1: 40, t: 10, fu: 360, V: 120, N: 0 };

test("résistances usuelles par plan de cisaillement et en traction (γM2 = 1,25)", () => {
  // Valeurs des tableaux de résistance des boulons : M16 8.8 → 60,3 kN ; M20 8.8 → 94,1 kN (cisaillement, 1 plan) ;
  // M20 8.8 → 141,1 kN (traction)
  const m16 = calculerAssemblage({ ...DEFAUT, m: 1 });
  proche(m16.Fv, 60.3, 0.05, "Fv,Rd M16 8.8");
  const m20 = calculerAssemblage({ ...DEFAUT, d: 20, m: 1 });
  proche(m20.Fv, 94.1, 0.05, "Fv,Rd M20 8.8");
  proche(m20.Ft, 141.1, 0.05, "Ft,Rd M20 8.8");
  // αv = 0,5 pour la classe 10.9
  proche(calculerAssemblage({ ...DEFAUT, classe: "10.9", m: 1 }).Fv, 0.5 * 1000 * 157 / 1.25 / 1000, 1e-9, "Fv,Rd M16 10.9");
});

test("pression diamétrale : αb = min(e1/3d0 ; fub/fu ; 1) et Fb,Rd = 2,5·αb·fu·d·t/γM2", () => {
  const r = calculerAssemblage(DEFAUT);
  assert.equal(r.d0, 18);
  proche(r.alphaB, 40 / 54, 1e-12, "αb (pince e1 déterminante)");
  proche(r.Fb, 2.5 * (40 / 54) * 360 * 16 * 10 / 1.25 / 1000, 1e-12, "Fb,Rd");
  assert.equal(calculerAssemblage({ ...DEFAUT, e1: 200 }).alphaB, 1);
  proche(calculerAssemblage({ ...DEFAUT, classe: "4.6", e1: 200, fu: 510 }).alphaB, 400 / 510, 1e-12, "αb = fub/fu");
});

test("interaction cisaillement + traction (tableau 3.4)", () => {
  const r = calculerAssemblage({ ...DEFAUT, N: 100 });
  proche(r.verifs.find(v => v.cle === "interaction").taux, 30 / r.Fv + 25 / (1.4 * r.Ft), 1e-12, "interaction");
});

test("données invalides", () => {
  assert.ok(calculerAssemblage({ ...DEFAUT, n: 0 }).erreur);
  assert.ok(calculerAssemblage({ ...DEFAUT, t: 0 }).erreur);
  assert.ok(calculerAssemblage({ ...DEFAUT, V: NaN }).erreur);
  assert.ok(calculerAssemblage({ ...DEFAUT, d: 30 }).erreur);
});

// Non-régression : valeurs affichées par le script d'origine, relevées dans le navigateur.
// [Fv,Rd, Fb,Rd, Ft,Rd (kN, 0,1)] et taux en % [cisaillement, pression, traction, interaction]
const REFERENCES = [
  ["défaut", DEFAUT, [120.6, 85.3, 90.4], [25, 35, 0, 25]],
  ["M20 10.9, simple cisaillement + traction", { d: 20, classe: "10.9", m: 1, n: 6, e1: 35, t: 12, fu: 430, V: 300, N: 150 },
    [98.0, 109.5, 176.4], [51, 46, 14, 61]],
  ["M12 4.6, pression diamétrale", { d: 12, classe: "4.6", m: 2, n: 2, e1: 20, t: 6, fu: 360, V: 60, N: 10 },
    [32.4, 24.7, 24.3], [93, 122, 21, 107]],
  ["M24 8.8 S355, traction seule", { d: 24, classe: "8.8", m: 2, n: 8, e1: 60, t: 20, fu: 510, V: 0, N: 900 },
    [271.1, 376.6, 203.3], [0, 0, 55, 40]],
];
for (const [nom, d, res, taux] of REFERENCES) {
  test(`non-régression : ${nom}`, () => {
    const r = calculerAssemblage(d);
    const a1 = x => Math.round(x * 10) / 10;
    assert.deepEqual([a1(r.Fv), a1(r.Fb), a1(r.Ft)], res);
    // les quatre vérifications d'origine ; le poinçonnement (ajouté depuis) est contrôlé dans calculs-complementaires.test.js
    assert.deepEqual(r.verifs.slice(0, 4).map(v => Math.round(v.taux * 100)), taux);
  });
}
