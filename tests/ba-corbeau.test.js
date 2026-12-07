// Tests du module Corbeau (bielles et tirants).
import { test } from "node:test";
import assert from "node:assert/strict";
import { calculerCorbeau } from "../lib/ba/corbeau.js";

const proche = (a, b, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a} au lieu de ${b}`);

test("corbeau : équilibre du nœud et du tirant", () => {
  const r = calculerCorbeau({ b: 400, hc: 500, d: 450, ac: 200, aH: 50, a1: 150, b1: 300, FEd: 500, HEd: 100, fck: 30, phi: 16, phiL: 8 });
  const fcd = 20, s = (1 - 30 / 250) * fcd;
  proche(r.sCCC, s);
  // équilibre des moments autour du nœud inférieur
  proche(r.Ftd * r.z0, 500 * 200 + 100 * (50 + r.z0), 1e-9);
  // zone comprimée : F_c = F_td − H_Ed = b·y·σ
  proche((r.Ftd - 100) * 1e3, 400 * r.y * s, 1e-9);
  proche(r.z0, 450 - r.y / 2, 1e-12);
  proche(r.As, r.Ftd * 1e3 / (500 / 1.15));
  assert.equal(r.court, true); proche(r.cadres.AsLnk, 0.25 * r.AsProv);
});

test("corbeau : nœud CCT et inclinaison", () => {
  const r = calculerCorbeau({ b: 400, hc: 500, d: 450, ac: 500, a1: 100, b1: 100, FEd: 400, fck: 25 });
  assert.ok(r.verifs.find(v => v.cle === "tan-min").taux > 1);       // a_c > z_0 : bielle trop couchée
  assert.ok(r.verifs.find(v => v.cle === "cct").taux > 1);           // 40 MPa sous l'appareil
});
