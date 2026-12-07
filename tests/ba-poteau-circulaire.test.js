// Tests du module Poteau circulaire : parabole-rectangle, section circulaire, second ordre, ferraillage.
import { test } from "node:test";
import assert from "node:assert/strict";
import { beton, acier, aireBarres } from "../lib/ba/materiaux.js";
import { sigmaC, barresCercle, effortsPlan, momentResistantCercle, secondOrdreCercle, calculerPoteauCirculaire } from "../lib/ba/poteauCirculaire.js";

const proche = (v, ref, tol, msg) => assert.ok(Math.abs(v - ref) <= tol * Math.max(1, Math.abs(ref)), `${msg} : ${v} au lieu de ${ref}`);
const C30 = beton(30), B500 = acier(500);

test("diagramme parabole-rectangle", () => {
  assert.equal(sigmaC(-1e-3, 20), 0);
  proche(sigmaC(1e-3, 20), 20 * 0.75, 1e-12, "σ(ε_c2/2) = 0,75 f_cd");
  assert.equal(sigmaC(3e-3, 20), 20);
});

test("section circulaire : compression centrée, traction pure, symétrie", () => {
  const D = 600, b = barresCercle(8, 20, D, 250), As = 8 * aireBarres(1, 20), Ac = Math.PI * 300 * 300;
  const c = effortsPlan(2e-3, 2e-3, D, b, C30, B500, 400);
  proche(c.N, Ac * C30.fcd + As * (400 - C30.fcd), 1e-6, "N centré (ε = 2 ‰)");
  proche(c.M, 0, 1e-6, "M = 0");
  const t = effortsPlan(-0.02, -0.02, D, b, C30, B500);
  proche(t.N, -As * B500.fyd, 1e-12, "traction pure");
  // aire du cercle intégrée par bandes
  proche(effortsPlan(5e-3, 5e-3, D, [], C30, B500, 400).N / C30.fcd, Ac, 1e-9, "aire intégrée");
});

test("second ordre, courbure nominale à la main", () => {
  const D = 400, rs = 140, As = 8 * aireBarres(1, 16), NEd = 1200e3, l0 = 6000;
  const s = secondOrdreCercle({ NEd, M01: 0, M02: 30e6, l0, D, rs, As, deplacable: false, phiEf: 1, bet: C30, ac: B500 });
  const Ac = Math.PI * 200 * 200, n = NEd / (Ac * C30.fcd), om = As * B500.fyd / (Ac * C30.fcd);
  proche(s.lam, 6000 / 100, 1e-12, "λ = l0/(D/4)");
  proche(s.lamLim, 20 / 1.2 * Math.sqrt(1 + 2 * om) * 1.7 / Math.sqrt(n), 1e-12, "λ_lim");
  assert.ok(s.actif);
  const Kr = Math.min(1, (1 + om - n) / (1 + om - 0.4)), Kphi = 1 + (0.35 + 0.15 - 0.4);
  const d = 200 + rs / Math.SQRT2;
  proche(s.M2, NEd * Kr * Kphi * B500.epsYd / (0.45 * d) * l0 * l0 / 10, 1e-12, "M2");
});

test("ferraillage : nombre de barres minimal, une barre de moins ne suffit pas", () => {
  const r = calculerPoteauCirculaire({ D: 0.4, L: 4, beta: 1, NEd: 1500, MTete: 60, MPied: -30, fck: 30, c: 30, phiL: 16, phiT: 8, phiEf: 1 });
  assert.ok(!r.erreur && r.ok);
  assert.ok(r.choix.n >= 6);
  if (r.choix.n > r.nMinCalc) assert.ok(r.essai(r.choix.n - 1).taux > 1);
  // les deux orientations sont calculées et la plus faible retenue
  const [o1, o2] = r.choix.orient;
  assert.equal(r.choix.pire.MRd, Math.min(o1.MRd, o2.MRd));
  proche(o1.MRd, momentResistantCercle(1500e3, 400, barresCercle(r.choix.n, 16, 400, r.rs, 0), C30, B500).MRd, 1e-12, "M_Rd");
  assert.ok(calculerPoteauCirculaire({ D: 0.4, L: 4, NEd: -10, fck: 30, c: 30, phiL: 16, phiT: 8 }).erreur);
  assert.ok(calculerPoteauCirculaire({ D: 0.4, L: 4, NEd: 100, fck: 60, c: 30, phiL: 16, phiT: 8 }).erreur);
});
