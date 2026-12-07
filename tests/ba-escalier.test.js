// Tests du module Escalier.
import { test } from "node:test";
import assert from "node:assert/strict";
import { poutreMorceaux, calculerEscalier } from "../lib/ba/escalier.js";

const proche = (a, b, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a} au lieu de ${b}`);

test("poutre sous charges par morceaux", () => {
  const u = poutreMorceaux(4, [{ a: 0, b: 4, w: 10 }]);
  proche(u.Mmax, 20); proche(u.RA, 20); proche(u.xMax, 2, 1e-6);
  // charge sur la moitié gauche : R_A = 3wL/8, M_max = 9wL²/128 à x = 3L/8
  const m = poutreMorceaux(4, [{ a: 0, b: 2, w: 10 }]);
  proche(m.RA, 15); proche(m.xMax, 1.5, 1e-6); proche(m.Mmax, 9 * 10 * 16 / 128);
});

test("escalier : géométrie, charges, aciers", () => {
  const r = calculerEscalier({ H: 2.72, n: 16, g: 280, l1: 1.0, l2: 1.2, e: 160, ep: 160, rev: 1.5, q: 2.5, fck: 25, c: 25, phi: 12 });
  proche(r.hm, 170); proche(r.lv, 4.2); proche(r.L, 6.4); proche(r.blondel, 620);
  const cosA = 280 / Math.hypot(170, 280);
  proche(r.Gv, 25 * 0.16 / cosA + 25 * 0.17 / 2 + 1.5 * (1 + 170 / 280));
  proche(r.Gp, 25 * 0.16 + 1.5);
  proche(r.elu.RA + r.elu.RB, (1.35 * r.Gp + 1.5 * 2.5) * 2.2 + (1.35 * r.Gv + 1.5 * 2.5) * 4.2);
  assert.ok(r.princ.AsProv >= r.princ.AsReq);
  proche(r.repart.AsReq, 0.2 * r.princ.AsProv);
  assert.ok(calculerEscalier({ H: 2.72, n: 1, g: 280, e: 160, fck: 25, c: 25, phi: 12 }).erreur);
});
