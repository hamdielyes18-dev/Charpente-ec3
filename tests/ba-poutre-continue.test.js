// Tests du module Poutre continue BA (trois moments, cas de charge, redistribution §5.5).
import { test } from "node:test";
import assert from "node:assert/strict";
import { momentsAppuisVar, calculerPoutreContinue } from "../lib/ba/poutreContinue.js";

const proche = (a, b, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a} au lieu de ${b}`);

test("trois moments : deux travées inégales, trois travées égales", () => {
  const M = momentsAppuisVar([4, 6], [10, 10]);
  proche(M[1], -10 * (64 + 216) / (8 * 10));
  const M3 = momentsAppuisVar([5, 5, 5], [1, 1, 1]);
  proche(M3[1], -0.1 * 25); proche(M3[2], -0.1 * 25);
  const M3b = momentsAppuisVar([5, 5, 5], [1, 1, 0]);          // deux travées adjacentes chargées
  proche(M3b[1], -0.11667 * 25, 1e-4);
});

const base = { t: 0.3, b: 1000, h: 170, c: 7, phiL: 8, phiT: 6, fck: 50, delta: 1, poidsPropre: true };

test("enveloppe : coefficients classiques des trois travées égales", () => {
  const r = calculerPoutreContinue({ ...base, poidsPropre: false, travees: [0, 1, 2].map(() => ({ L: 5 - 0.17, g: 0, q: 1 })) });
  const L = r.Leff[0];
  proche(r.appuis[1].MelMin, -0.1167 * 1.5 * L * L, 1e-3);
  proche(r.travees[0].MtE, 0.10125 * 1.5 * L * L, 1e-3);      // travées 1 et 3 chargées : (0,45 L)²/2 = 0,10125
  proche(r.travees[1].MtE, 0.075 * 1.5 * L * L, 1e-3);        // travée centrale seule chargée
});

test("redistribution : moments sur appui × δ et équilibre des travées", () => {
  const tv = [{ L: 6, g: 20, q: 15 }, { L: 6, g: 20, q: 15 }];
  const r0 = calculerPoutreContinue({ ...base, b: 300, h: 600, c: 30, phiL: 16, phiT: 8, fck: 25, travees: tv });
  const r = calculerPoutreContinue({ ...base, b: 300, h: 600, c: 30, phiL: 16, phiT: 8, fck: 25, travees: tv, delta: 0.8 });
  proche(r.appuis[1].MrMin, 0.8 * r0.appuis[1].MrMin);
  assert.ok(r.travees[0].MtR > r0.travees[0].MtR);
  assert.ok(r.appuis[1].deltaMin >= 0.7);
  assert.ok(calculerPoutreContinue({ ...base, travees: [{ L: 2, g: 1, q: 1 }, { L: 6, g: 1, q: 1 }], delta: 0.8 }).erreur);
});
