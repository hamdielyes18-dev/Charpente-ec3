// Tests du module Poutre : formules fermées de RdM et non-régression par rapport au script d'origine.
// Lancer : npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { PROFILS } from "../lib/ec3/profils.js";
import { calculerPoutre, discretiserCharges, effetsPoutre, abscisses } from "../lib/ec3/poutre.js";
import { chiLT, ALPHA } from "../lib/ec3/commun.js";

const profil = n => PROFILS.find(p => p.n === n);
const proche = (val, ref, tolRel, msg) =>
  assert.ok(Math.abs(val - ref) <= Math.abs(ref) * tolRel, `${msg} : ${val} au lieu de ${ref}`);

// Effets non pondérés (facteurs 1) pour une seule famille de charges
function effets(L, EI, gk, charges) {
  const f = discretiserCharges(L, gk, 0, charges);
  const r = effetsPoutre(f, L, EI, 1, 1, abscisses(L, f));
  const max = a => Math.max(...a.map(Math.abs));
  return { M: max(r.M), V: max(r.V), D: max(r.D), r };
}

test("bibliothèque : 102 profilés dans l'ordre IPE, HEA, HEB, HEM, UPN", () => {
  assert.equal(PROFILS.length, 102);
  const familles = [...new Set(PROFILS.map(p => p.t === "UPN" ? "UPN" : p.n.split(" ")[0]))];
  assert.deepEqual(familles, ["IPE", "HEA", "HEB", "HEM", "UPN"]);
  assert.equal(profil("HEA 100").Iy, 349.2);   // contrôle du cahier des charges
});

test("charge uniforme : M = qL²/8, V = qL/2, δ = 5qL⁴/384EI", () => {
  const L = 6, q = 10, EI = 20000;
  const e = effets(L, EI, q, []);
  proche(e.M, q * L * L / 8, 1e-3, "M");
  proche(e.V, q * L / 2, 1e-3, "V");
  proche(e.D, 5 * q * L ** 4 / (384 * EI), 1e-3, "δ");
});

test("charge ponctuelle à mi-portée : M = PL/4, V = P/2, δ = PL³/48EI", () => {
  const L = 5, P = 20, EI = 15000;
  const e = effets(L, EI, 0, [{ type: "p", valeur: P, position: L / 2, nature: "Q" }]);
  proche(e.M, P * L / 4, 1e-9, "M");
  proche(e.V, P / 2, 1e-9, "V");
  proche(e.D, P * L ** 3 / (48 * EI), 1e-9, "δ");
});

test("charge ponctuelle hors grille : M = P·a·b/L exact sous la charge", () => {
  // Cas où l'ancien script donnait 14,9 au lieu de 15,0 kN·m (pic manqué entre deux points de calcul)
  const L = 3, P = 15, a = 1;
  const e = effets(L, 1e4, 0, [{ type: "p", valeur: P, position: a, nature: "Q" }]);
  proche(e.M, P * a * (L - a) / L, 1e-9, "M");
  proche(e.V, P * (L - a) / L, 1e-9, "V");
});

test("charge triangulaire : réactions wL/6 et wL/3, M max = wL²/(9√3), δ max = 0,01304·W·L³/EI avec W = wL/2", () => {
  const L = 8, w = 6, EI = 30000;
  const e = effets(L, EI, 0, [{ type: "t", valeur: w, nature: "G" }]);
  proche(e.r.V[0], w * L / 6, 1e-3, "réaction gauche");
  proche(-e.r.V[e.r.V.length - 1], w * L / 3, 1e-3, "réaction droite");
  proche(e.M, w * L * L / (9 * Math.sqrt(3)), 1e-3, "M max");
  proche(e.D, 0.01304 * (w * L / 2) * L ** 3 / EI, 1e-3, "δ max");
});

test("combinaison ELU 1,35·G + 1,50·Q", () => {
  const r = calculerPoutre({ profil: profil("IPE 300"), fy: 275, L: 6, Lc: 6, gk: 4, qk: 6, limFleche: 250, charges: [] });
  proche(r.MEd, (1.35 * 4 + 1.5 * 6) * 36 / 8, 1e-3, "MEd");
});

test("déversement : χLT = 1 sous λ̄0 = 0,4 et χLT ≤ 1/λ̄²", () => {
  assert.equal(chiLT(0.3, ALPHA.b), 1);
  for (const lam of [0.5, 1, 1.5, 2.5]) assert.ok(chiLT(lam, ALPHA.c) <= 1 / lam ** 2 + 1e-12);
});

test("données invalides et charge hors portée", () => {
  const base = { profil: profil("IPE 200"), fy: 235, L: 4, Lc: 4, gk: 1, qk: 1, limFleche: 250 };
  assert.ok(calculerPoutre({ ...base, L: 0 }).erreur);
  assert.ok(calculerPoutre({ ...base, gk: NaN }).erreur);
  assert.match(calculerPoutre({ ...base, charges: [{ type: "p", valeur: 5, position: 5, nature: "Q" }] }).erreur, /hors de la portée/);
});

// Non-régression : valeurs affichées par le script d'origine (arrondies à 0,1), relevées dans le navigateur.
// [MEd, MRd, MbRd, VEd, VplRd, δ (mm)]
const REFERENCES = [
  ["défaut", { profil: "IPE 300", fy: 275, L: 6, Lc: 6, gk: 4, qk: 6, limFleche: 250, charges: [] },
    [64.8, 172.7, 85.5, 43.2, 407.6, 9.6]],
  ["HEA 200 S355, Lc réduit", { profil: "HEA 200", fy: 355, L: 5, Lc: 2.5, gk: 3, qk: 5, limFleche: 300, charges: [] },
    [36.1, 152.5, 144.6, 28.9, 370.0, 8.4]],
  ["UPN 200", { profil: "UPN 200", fy: 235, L: 4, Lc: 4, gk: 1, qk: 2, limFleche: 200, charges: [] },
    [8.7, 53.6, 33.6, 8.7, 252.0, 2.5]],
  ["ponctuelles + triangulaire", { profil: "IPE 360", fy: 275, L: 8, Lc: 4, gk: 2, qk: 3, limFleche: 400, charges: [
      { type: "p", valeur: 10, position: 2, nature: "Q" }, { type: "p", valeur: 20, position: 5.5, nature: "G" },
      { type: "t", valeur: 3, nature: "G" }] },
    [124.5, 280.2, 193.4, 61.9, 557.4, 17.4]],
  ["HEB 400 grande portée", { profil: "HEB 400", fy: 275, L: 12, Lc: 12, gk: 10, qk: 8, limFleche: 500, charges: [
      { type: "t", valeur: 5, nature: "Q" }] },
    [526.7, 888.8, 602.0, 183.0, 1111.4, 45.7]],
];

for (const [nom, d, [MEd, MRd, MbRd, VEd, VplRd, delta]] of REFERENCES) {
  test(`non-régression : ${nom}`, () => {
    const r = calculerPoutre({ ...d, profil: profil(d.profil) });
    const arr = x => Math.round(x * 10) / 10;
    assert.deepEqual(
      [arr(r.MEd), arr(r.MRd), arr(r.MbRd), arr(r.VEd), arr(r.VplRd), arr(r.delta)],
      [MEd, MRd, MbRd, VEd, VplRd, delta]);
  });
}
