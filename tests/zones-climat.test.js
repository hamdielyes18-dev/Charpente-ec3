// Zones de neige et de vent par code postal.
import { test } from "node:test";
import assert from "node:assert/strict";
import { DEPARTEMENTS, departementDePostal, climatSite, neigeDefavorable } from "../lib/ec3/zonesClimat.js";
import { calculerCharges } from "../lib/ec3/charges.js";

test("96 départements métropolitains, zones valides", () => {
  assert.equal(Object.keys(DEPARTEMENTS).length, 96);
  for (const d of Object.values(DEPARTEMENTS)) {
    assert.ok(d.neige.every(z => /^[A-E][12]?$/.test(z)) && d.vent.every(r => /^[1-4]$/.test(r)), d.nom);
  }
});
test("valeurs relues sur les tableaux (échantillon)", () => {
  const z = (c, n, v) => { assert.deepEqual([DEPARTEMENTS[c].neige.join("/"), DEPARTEMENTS[c].vent.join("/")], [n, v], c); };
  z("75", "A1", "2"); z("13", "A2", "3"); z("73", "C2/E", "1"); z("25", "B1/C1/E", "1/2"); z("30", "B2", "2/3"); z("66", "C2/D", "3"); z("29", "A1", "3");
  z("31", "A2/C2", "1/2"); z("59", "A1/C1", "2/3"); z("2A", "A2", "3/4");
});
test("code postal : département, Corse, erreurs", () => {
  assert.equal(departementDePostal("31000").dep.nom, "Haute-Garonne");
  assert.equal(departementDePostal("75 008").dep.code, "75");
  assert.equal(departementDePostal("20000").dep.code, "2A"); assert.equal(departementDePostal("20200").dep.code, "2B");
  assert.ok(departementDePostal("97400").erreur); assert.ok(departementDePostal("123").erreur); assert.ok(departementDePostal("96000").erreur);
});
test("climat du site = module Neige et vent (mêmes formules), zones défavorables par défaut", () => {
  const c = climatSite({ cp: "74000", altitude: 600, terrain: "II" }, { mu: 0.8, z: 12 });
  assert.equal(c.zone, "E"); assert.equal(c.region, "1");
  const r = calculerCharges({ zone: "E", A: 600, mu: 0.8, ce: 1, ct: 1, region: "1", terrain: "II", z: 12, cpe: 1 });
  assert.ok(Math.abs(c.s - r.s) < 1e-12 && Math.abs(c.qp - r.qp) < 1e-12);
  assert.equal(neigeDefavorable(["A1", "C1", "B1"]), "C1");
  const b = climatSite({ cp: "31000", altitude: 150, zoneNeige: "A2", regionVent: "1" });
  assert.equal(b.zone, "A2"); assert.equal(b.region, "1"); assert.ok(b.ambigu.neige && b.ambigu.vent);
  assert.ok(climatSite({ cp: "xx" }).erreur); assert.equal(climatSite({}), null);
});
