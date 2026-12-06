// Tests du module Poteau : valeurs tabulées de χ, cohérence avec la charge critique d'Euler,
// classes de section et non-régression par rapport au script d'origine.
import { test } from "node:test";
import assert from "node:assert/strict";
import { PROFILS } from "../lib/ec3/profils.js";
import { calculerPoteau, classesSection } from "../lib/ec3/poteau.js";
import { chiFl, courbeFl, ALPHA, E } from "../lib/ec3/commun.js";

const profil = n => PROFILS.find(p => p.n === n);
const proche = (val, ref, tol, msg) => assert.ok(Math.abs(val - ref) <= tol, `${msg} : ${val} au lieu de ${ref}`);

test("χ tabulé pour λ̄ = 1 (courbes a, b, c, d) et plateau sous λ̄ = 0,2", () => {
  // Valeurs de référence du tableau des coefficients χ (EN 1993-1-1, fig. 6.4)
  proche(chiFl(1, ALPHA.a), 0.6656, 5e-4, "courbe a");
  proche(chiFl(1, ALPHA.b), 0.5970, 5e-4, "courbe b");
  proche(chiFl(1, ALPHA.c), 0.5399, 5e-4, "courbe c");
  proche(chiFl(1, ALPHA.d), 0.4671, 5e-4, "courbe d");
  assert.equal(chiFl(0.2, ALPHA.d), 1);
  assert.equal(chiFl(0.1, ALPHA.a), 1);
});

test("λ̄ = √(A·fy/Ncr) avec Ncr = π²EI/L² (formule d'Euler)", () => {
  const p = profil("HEB 300"), fy = 355, L = 6;
  const r = calculerPoteau({ profil: p, fy, N: 100, Lcry: L, Lcrz: L });
  const Ncr = Math.PI ** 2 * E * p.Iy * 1e4 / (L * 1000) ** 2;
  proche(r.lamY, Math.sqrt(p.A * 100 * fy / Ncr), 2e-3, "λ̄y");   // λ1 = 93,9ε arrondi dans la norme
});

test("courbes de flambement du tableau 6.2", () => {
  assert.deepEqual([courbeFl(profil("IPE 300"), "y"), courbeFl(profil("IPE 300"), "z")], ["a", "b"]);
  assert.deepEqual([courbeFl(profil("HEB 300"), "y"), courbeFl(profil("HEB 300"), "z")], ["b", "c"]);
  assert.equal(courbeFl(profil("UPN 160"), "z"), "c");
});

test("classes de section en compression (tableau 5.2)", () => {
  assert.equal(classesSection(profil("IPE 200"), 275).classe, 1);
  const ipe400 = classesSection(profil("IPE 400"), 355);
  assert.equal(ipe400.ame.classe, 4);            // c/t = 38,5 > 42ε = 34,2
  // UPN : débord c = b − tw − r = 65 − 7,5 − 10,5 = 47 mm ; c/t = 47 / 10,5
  const upn = classesSection(profil("UPN 160"), 235);
  proche(upn.semelle.rapport, 47 / 10.5, 1e-9, "c/t semelle UPN 160");
});

test("classe 4 : verdict non satisfait même si les taux sont inférieurs à 100 %", () => {
  const r = calculerPoteau({ profil: profil("IPE 400"), fy: 355, N: 900, Lcry: 5, Lcrz: 2.5 });
  assert.ok(r.tauxMax < 1);
  assert.equal(r.classe4, true);
  assert.equal(r.ok, false);
});

test("données invalides", () => {
  const base = { profil: profil("IPE 200"), fy: 275, N: 100, Lcry: 4, Lcrz: 4 };
  assert.ok(calculerPoteau({ ...base, N: -5 }).erreur);
  assert.ok(calculerPoteau({ ...base, Lcrz: 0 }).erreur);
  assert.ok(calculerPoteau({ ...base, Lcry: NaN }).erreur);
});

// Non-régression : valeurs affichées par le script d'origine.
// [Nc,Rd (kN, entier), χy, χz (3 déc.), Nb,Rd (kN, entier)]
const REFERENCES = [
  ["défaut", "IPE 200", 275, 600, 4, 4, [784, 0.905, 0.198, 155]],
  ["HEB 300 S355", "HEB 300", 355, 2000, 6, 3, [5293, 0.835, 0.833, 4408]],
  ["UPN 160", "UPN 160", 235, 100, 2, 2, [564, 0.927, 0.469, 264]],
  ["IPE 400 S355", "IPE 400", 355, 900, 5, 2.5, [3000, 0.954, 0.706, 2118]],
  ["HEM 300 très court", "HEM 300", 275, 3000, 0.5, 0.5, [8335, 1, 1, 8335]],
  ["HEA 100 élancé", "HEA 100", 235, 50, 8, 8, [498, 0.192, 0.076, 38]],
];
for (const [nom, prof, fy, N, Ly, Lz, attendu] of REFERENCES) {
  test(`non-régression : ${nom}`, () => {
    const r = calculerPoteau({ profil: profil(prof), fy, N, Lcry: Ly, Lcrz: Lz });
    const a3 = x => Math.round(x * 1000) / 1000;
    assert.deepEqual([Math.round(r.NcRd), a3(r.chiY), a3(r.chiZ), Math.round(r.NbRd)], attendu);
  });
}

test("conditions d'appui : coefficients K d'Euler et nœuds déplaçables", async () => {
  const { longueurFlambement } = await import("../lib/ec3/poteau.js");
  const cas = [
    ["articule", "articulee", 1, false], ["encastre", "articulee", 0.699, false], ["encastre", "encastree", 0.5, false],
    ["encastre", "libre", 2, true], ["encastre", "guidee", 1, true], ["articule", "guidee", 2, true],
  ];
  for (const [p, t, K, dep] of cas) {
    const r = longueurFlambement(p, t);
    assert.equal(r.K, K, `${p}-${t}`);
    assert.equal(r.deplacable, dep, `${p}-${t}`);
  }
  // 0,699 : racine de tan(kL) = kL, kL = 4,4934 → K = π/4,4934
  assert.ok(Math.abs(Math.PI / 4.4934 - 0.699) < 1e-3);
  assert.ok(longueurFlambement("articule", "libre").erreur);
});
