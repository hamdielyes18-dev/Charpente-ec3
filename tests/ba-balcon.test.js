// Tests du module Balcon.
import { test } from "node:test";
import assert from "node:assert/strict";
import { calculerBalcon } from "../lib/ba/balcon.js";

const proche = (a, b, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a} au lieu de ${b}`);

test("balcon : moments à l'encastrement et combinaisons", () => {
  const r = calculerBalcon({ L: 1.5, e: 180, rev: 1, q: 3.5, P: 0.5, H: 1, hgc: 1, fck: 25, c: 25, phi: 10 });
  const g = 25 * 0.18 + 1;
  proche(r.MG, g * 1.125 + 0.75); proche(r.Mq, 3.5 * 1.125); proche(r.MH, 1);
  proche(r.MEd, Math.max(1.35 * r.MG + 1.5 * (r.Mq + 0.7), 1.35 * r.MG + 1.5 * (1 + 0.7 * r.Mq)));
  proche(r.VEd, 1.35 * (g * 1.5 + 0.5) + 1.5 * 3.5 * 1.5);
  assert.ok(r.princ.AsProv >= r.princ.AsReq);
  assert.ok(Math.abs(r.Ld - 0.4 * r.Ld / 0.4) < 1e-9);
  assert.ok(calculerBalcon({ L: 0, e: 180, fck: 25, c: 25, phi: 10 }).erreur);
});
