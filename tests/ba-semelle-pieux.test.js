import { test } from "node:test";
import assert from "node:assert/strict";
import { calculerSemellePieux, geometriePieux } from "../lib/ba/semellePieux.js";

const base = { e: 1.5, Dp: 500, a: 400, b: 400, h: 900, NEd: 2000, fck: 25, fyk: 500, c: 50, phi: 20 };
const proche = (x, y, tol = 1e-9) => Math.abs(x - y) <= tol * Math.max(1, Math.abs(y));

test("semelle sur pieux : formules classiques des tirants (Blévot)", () => {
  const d = 900 - 50 - 20, N = 2000, a = 400, e = 1500;
  const r2 = calculerSemellePieux({ ...base, n: 2 });
  assert.ok(proche(r2.T, N * (2 * e - a) / (8 * d)));
  const r3 = calculerSemellePieux({ ...base, n: 3 });
  assert.ok(proche(r3.T, N * (e * Math.sqrt(3) - 0.9 * a) / (9 * Math.sqrt(3) * d)));
  const r4 = calculerSemellePieux({ ...base, n: 4 });
  assert.ok(proche(r4.T, N * (2 * e - a) / (16 * d)));
  for (const r of [r2, r3, r4]) assert.ok(proche(r.As, r.T * 1e3 / (500 / 1.15)) && r.AsProv >= r.As);
});

test("semelle sur pieux : géométrie, poids propre, nœuds", () => {
  const g = geometriePieux(3, 1.5);
  const cote = Math.hypot(g.pieux[0].x - g.pieux[1].x, g.pieux[0].y - g.pieux[1].y);
  assert.ok(proche(cote, 1.5));
  const r = calculerSemellePieux({ ...base, n: 4 });
  assert.ok(proche(r.aire, (1.5 + 2 * 0.4) ** 2));
  assert.ok(proche(r.Rpieu, (2000 + 1.35 * 25 * r.aire * 0.9) / 4));
  assert.ok(proche(r.sigPot, 2000e3 / (400 * 400 * Math.sin(r.theta) ** 2)));
  assert.ok(calculerSemellePieux({ ...base, n: 5 }).erreur);
});
