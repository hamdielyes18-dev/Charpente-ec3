// Tests du module Enrobage (EC2 §4.4.1, tableaux 4.3N et 4.4N).
import { test } from "node:test";
import assert from "node:assert/strict";
import { classeStructurale, calculerEnrobage, CMIN_DUR } from "../lib/ba/enrobage.js";

test("classe structurale (tableau 4.3N)", () => {
  assert.equal(classeStructurale({ expo: "XC1", fck: 25 }).S, 4);
  assert.equal(classeStructurale({ expo: "XC1", fck: 30 }).S, 3);
  assert.equal(classeStructurale({ expo: "XC4", fck: 35, duree: 100 }).S, 6);
  assert.equal(classeStructurale({ expo: "XS2", fck: 45, dalle: true, qualite: true }).S, 1);
  assert.equal(classeStructurale({ expo: "X0", fck: 30, dalle: true, qualite: true }).S, 1);
});

test("enrobage nominal : c_nom = max(c_min,b ; c_min,dur ; 10) + Δc_dev", () => {
  const r = calculerEnrobage({ expos: ["XC1"], fck: 25, phi: 12 });
  assert.equal(r.det.S, 4); assert.equal(r.det.cminDur, 15);
  assert.equal(r.cmin, 15); assert.equal(r.cnom, 25);
  // barre de 32 mm : c_min,b gouverne ; gros granulat > 32 mm : + 5 mm
  assert.equal(calculerEnrobage({ expos: ["XC1"], fck: 25, phi: 32 }).cmin, 32);
  assert.equal(calculerEnrobage({ expos: ["XC1"], fck: 25, phi: 32, dg: 40 }).cmin, 37);
  // plusieurs expositions : la plus sévère ; contre le sol : 75 mm
  const m = calculerEnrobage({ expos: ["XC2", "XD3"], fck: 30, phi: 16, dcDev: 5 });
  assert.equal(m.det.expo, "XD3"); assert.equal(m.cmin, CMIN_DUR[3][6]); assert.equal(m.cnom, 50);
  assert.equal(calculerEnrobage({ expos: ["XC2"], fck: 30, phi: 16, contreSol: "sol" }).cnomRetenu, 75);
  // classe imposée et résistance indicative (annexe E)
  assert.equal(calculerEnrobage({ expos: ["XC4"], fck: 25, phi: 12, classeImposee: 2 }).det.cminDur, 20);
  assert.equal(calculerEnrobage({ expos: ["XC4"], fck: 25, phi: 12 }).fckOk, false);
  assert.ok(calculerEnrobage({ expos: [], fck: 25, phi: 12 }).erreur);
});
