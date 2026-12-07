// Tests : soudures d'angle (EN 1993-1-8 §4.5), contre des calculs à la main.
import { test } from "node:test";
import assert from "node:assert/strict";
import { calculerSoudure } from "../lib/ec3/soudure.js";

const proche = (x, y, tol = 1e-9) => assert.ok(Math.abs(x - y) <= tol * Math.max(1, Math.abs(y)), `${x} ≠ ${y}`);

test("cordons frontaux sous effort normal : σ⊥ = τ⊥ = N/(2·√2·a·L), méthode directionnelle", () => {
  const r = calculerSoudure({ fy: 235, a: 5, L: 200, t: 12, N: 300, V: 0, M: 0, retour: true });
  const s = 300e3 / (2 * Math.SQRT2 * 5 * 200);
  proche(r.sPerp, s); proche(r.tPerp, s);
  proche(r.sEq, 2 * s);                                     // √(σ² + 3τ²) = 2σ
  proche(r.fEq, 360 / (0.8 * 1.25));
  proche(r.FwRd, 360 / (Math.sqrt(3) * 0.8 * 1.25) * 5);
  // méthode simplifiée plus prudente : F/(2L) ≤ a·fu/(√3βwγM2) ⇔ rapport √3/√2 plus élevé
  proche(r.tauxSimple / r.tauxMax, Math.sqrt(3) / Math.SQRT2);
});

test("cordons latéraux sous effort tranchant, moment, longueur efficace", () => {
  const r = calculerSoudure({ fy: 355, a: 4, L: 150, t: 10, N: 0, V: 120, M: 0 });
  proche(r.Leff, 142);
  proche(r.tPar, 120e3 / (2 * 4 * 142)); proche(r.sEq, Math.sqrt(3) * r.tPar);
  proche(r.fEq, 510 / (0.9 * 1.25));
  const m = calculerSoudure({ fy: 275, a: 6, L: 300, t: 15, N: 50, V: 80, M: 12, retour: true });
  proche(m.wPerp, 50e3 / 600 + 6 * 12e6 / (2 * 300 * 300));
  assert.ok(calculerSoudure({ fy: 235, a: 6, L: 10, t: 10, N: 1, V: 0 }).erreur);
  assert.equal(calculerSoudure({ fy: 235, a: 6, L: 45, t: 10, N: 1, V: 0 }).ok, false);   // L_eff = 33 < 6a = 36
});
