// Tests du module Fondations superficielles (semelles isolées et filantes) : calculs à la main.
import { test } from "node:test";
import assert from "node:assert/strict";
import { beton, acier, aireBarres } from "../lib/ba/materiaux.js";
import { aciersDirection, ancrage, poinconnementSemelle, calculerSemelle, S_MAX } from "../lib/ba/semelle.js";

const proche = (v, ref, tol, msg) => assert.ok(Math.abs(v - ref) <= tol * Math.max(1, Math.abs(ref)), `${msg} : ${v} au lieu de ${ref}`);
const C25 = beton(25), B500 = acier(500);
const BASE = { type: "isolee", a: 0.3, b: 0.3, G: 500, Q: 200, sigmaAdm: 250, D: 1, gammaSol: 18, c: 50, phi: 12, fck: 25 };

test("méthode des bielles : A_s = N·(B − b)/(8·d·f_yd), majoration (1 + 3e/B) pour e ≤ B/6", () => {
  const r = aciersDirection(1000, 0, 2, 0.4, 450, B500.fyd);
  assert.equal(r.methode, "bielles");
  proche(r.As, 1000e3 * 1600 / (8 * 450 * B500.fyd), 1e-12, "As centré");
  const e = aciersDirection(1000, 0.2, 2, 0.4, 450, B500.fyd);
  proche(e.As, 1.3 * r.As, 1e-12, "(1 + 3·0,2/2) = 1,3");
});

test("e > B/6 : tirant EN 1992-1-1 §9.8.2.2, moment du diagramme triangulaire à 0,35b de l'axe", () => {
  const r = aciersDirection(555, 0.5, 2.2, 0.3, 494, B500.fyd);
  assert.equal(r.methode, "moments");
  // intégration numérique de la réaction du sol (longueur comprimée c = 3(B/2 − e) = 1,8 m) jusqu'à la section s = 0,995 m
  const c = 1.8, pm = 2 * 555 / c, s = 0.995, n = 20000;
  let M1 = 0; for (let i = 0; i < n; i++) { const x = (i + 0.5) * s / n; M1 += pm * (1 - x / c) * (s - x) * s / n; }
  proche(r.M1, M1, 1e-7, "M1 = R·z_e");
  // ancienne formule approchée (4B + 0,3b − 9e)… : écart < 1 %
  proche(r.M1, (8.8 + 0.09 - 4.5) * (0.995 / 0.6) ** 2 * 555 / 27, 1e-2, "proche de la formule approchée");
  proche(r.As, r.M1 * 1e6 / (0.9 * 494 * B500.fyd), 1e-12, "As = M1/(0,9d·fyd)");
  // continuité approximative à e = B/6 : les deux méthodes donnent le même ordre de grandeur
  const b = aciersDirection(555, 2.2 / 6, 2.2, 0.3, 494, B500.fyd), m = aciersDirection(555, 2.2 / 6 + 1e-6, 2.2, 0.3, 494, B500.fyd);
  assert.ok(m.As / b.As > 0.8 && m.As / b.As < 1.25);
});

test("longueur d'ancrage de référence (§8.4.2–8.4.3), C25/30, HA12", () => {
  const a = ancrage(12, C25, B500);
  const fbd = 2.25 * 0.7 * C25.fctm / 1.5;
  proche(a.fbd, fbd, 1e-12, "f_bd ≈ 2,69 MPa");
  proche(a.lb, 12 / 4 * B500.fyd / fbd, 1e-12, "l_b,rqd ≈ 485 mm");
});

test("semelle isolée centrée : dimensions minimales, contrainte, hauteur rigide, aciers", () => {
  const r = calculerSemelle(BASE);
  assert.ok(!r.erreur && r.ok);
  assert.equal(r.A, r.B);                                  // poteau carré → semelle carrée
  // contrainte ELS avec le poids de la semelle et des terres
  const W = r.A * r.B * (r.h * 25 + (1 - r.h) * 18);
  proche(r.els.q, (700 + W) / (r.A * r.B), 1e-12, "q_ELS");
  assert.ok(r.els.q <= 250);
  // 5 cm de moins ne suffit pas
  const plusPetite = calculerSemelle({ ...BASE, imposer: { A: r.A - 0.05, B: r.B - 0.05 } });
  assert.ok(plusPetite.els.q > 250);
  // rigidité : d ≥ (A − a)/4
  assert.ok(r.dA >= (r.A - 0.3) / 4 * 1e3);
  proche(r.dirA.As, 975e3 * (r.A - 0.3) * 1e3 / (8 * r.dA * B500.fyd), 1e-12, "As,A bielles");
  assert.ok(r.nappeA.AsProv >= r.AsA && r.nappeA.s <= S_MAX && r.nappeB.s <= S_MAX);
});

test("semelle isolée avec moment : Meyerhof, excentricité, aciers majorés", () => {
  const r = calculerSemelle({ ...BASE, b: 0.4, MG: 40, MQ: 30 });
  proche(r.els.e, 70 / r.els.N, 1e-12, "e = M/N");
  proche(r.els.q, r.els.N / ((r.A - 2 * r.els.e) * r.B), 1e-12, "q = N/((A − 2e)·B)");
  proche(r.eu, (54 + 45) / 975, 1e-12, "e_ELU");
  proche(r.dirA.Nc, 975 * (1 + 3 * r.eu / r.A), 1e-12, "N·(1 + 3e/A)");
  // excentricité excessive sur une semelle imposée
  const t = calculerSemelle({ ...BASE, G: 300, Q: 100, MG: 150, MQ: 50, sigmaAdm: 300, imposer: { A: 2.2, B: 1.6 } });
  assert.equal(t.dirA.methode, "moments");
  assert.ok(t.verifs.find(v => v.cle === "excentricite").taux > 1 && !t.ok);
});

test("poinçonnement d'une semelle : réduction par la réaction du sol, contour à a ≤ 2d", () => {
  const p = poinconnementSemelle({ N: 975, A: 1.75, B: 1.75, a: 0.3, b: 0.3, d: 388, rho: 0.0017, fck: 25 });
  const x = p.pire.x, sigma = 975 / 1.75 ** 2;
  const aire = (0.09e6 + 2 * x * 600 + Math.PI * x * x) / 1e6;
  proche(p.pire.Vred, 975 - sigma * aire, 1e-12, "V_red");
  proche(p.pire.vEd, p.pire.Vred * 1e3 / ((1200 + 2 * Math.PI * x) * 388), 1e-12, "v_Ed");
  const k = 1 + Math.sqrt(200 / 388);
  proche(p.vc, Math.max(0.12 * k * (100 * 0.0017 * 25) ** (1 / 3), 0.035 * k ** 1.5 * 5), 1e-12, "v_Rd,c");
  proche(p.pire.vRd, p.vc * 2 * 388 / x, 1e-12, "v_Rd = v_Rd,c·2d/a");
  assert.ok(x > 0 && x <= 2 * 388);
});

test("semelle filante : largeur, aciers transversaux par mètre et répartition A_s/4", () => {
  const r = calculerSemelle({ type: "filante", b: 0.2, G: 120, Q: 40, sigmaAdm: 200, D: 0.8, gammaSol: 18, c: 50, phi: 10, fck: 25 });
  assert.ok(!r.erreur && r.ok && r.B === 1);
  proche(r.els.q, (160 + r.A * (r.h * 25 + (0.8 - r.h) * 18)) / r.A, 1e-12, "q par mètre");
  const Nu = 1.35 * 120 + 1.5 * 40;
  proche(r.dirA.As, Nu * 1e3 * (r.A - 0.2) * 1e3 / (8 * r.dA * B500.fyd), 1e-12, "As par mètre");
  proche(r.AsB, r.AsA * r.A / 4, 1e-12, "répartition");
  assert.ok(r.nappeA.AsProv >= r.AsA && r.nappeA.s % 5 === 0);
  assert.equal(r.poin, null);
});

test("données invalides, sol trop faible", () => {
  assert.ok(calculerSemelle({ ...BASE, sigmaAdm: 0 }).erreur);
  assert.ok(calculerSemelle({ ...BASE, G: -1 }).erreur);
  assert.ok(calculerSemelle({ ...BASE, imposer: { A: 0.2, B: 1 } }).erreur);
  assert.match(calculerSemelle({ ...BASE, G: 50000, sigmaAdm: 20 }).erreur, /radier|profondes/);
});
