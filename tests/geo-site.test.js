import test from "node:test";
import assert from "node:assert/strict";
import { lireCommunes, lireAltitude, suggererTerrain, chercherCommunes, chercherAltitude, urlCommunes } from "../lib/ec3/geoSite.js";

const rep = [
  { nom: "Petitville", code: "31001", codeDepartement: "31", population: 500, surface: 2000, centre: { coordinates: [1.4, 43.6] } },
  { nom: "Toulouse", code: "31555", codeDepartement: "31", population: 500000, surface: 11800, centre: { coordinates: [1.44, 43.6] } },
  { nom: "Sans centre", code: "x", population: 1, surface: 1 },
];
test("communes : lecture, tri par population, densité", () => {
  const c = lireCommunes(rep);
  assert.equal(c.length, 2); assert.equal(c[0].nom, "Toulouse");
  assert.ok(Math.abs(c[0].densite - 500000 / 118) < 1e-6);
  assert.deepEqual(lireCommunes(null), []);
});
test("altitude : IGN, Open-Meteo, invalide", () => {
  assert.equal(lireAltitude({ elevations: [149.6] }), 150);
  assert.equal(lireAltitude({ elevation: [-2.3] }), 0);
  assert.equal(lireAltitude({ elevations: [-99999] }), null);
  assert.equal(lireAltitude({}), null);
});
test("terrain suggéré selon la densité", () => {
  const [pv, tl] = [lireCommunes(rep)[1], lireCommunes(rep)[0]];
  assert.equal(suggererTerrain(pv).terrain, "II");
  assert.equal(suggererTerrain(tl).terrain, "IV");
  assert.equal(suggererTerrain({ population: 30000, densite: 900 }).terrain, "IIIb");
  assert.equal(suggererTerrain({ population: 3000, densite: 120 }).terrain, "IIIa");
  assert.equal(suggererTerrain({ population: 2e6, densite: 21000 }).terrain, "IV");
});
test("enveloppe réseau : succès, repli, échec", async () => {
  const ok = j => async () => ({ ok: true, json: async () => j });
  assert.equal((await chercherCommunes("31000", ok(rep))).communes.length, 2);
  assert.ok((await chercherCommunes("31000", async () => { throw new Error("réseau"); })).erreur);
  assert.ok((await chercherCommunes("31000", ok([]))).erreur);
  let n = 0;
  const f = async u => { n++; if (u.includes("geopf")) return { ok: false, status: 500 }; return { ok: true, json: async () => ({ elevation: [212] }) }; };
  assert.deepEqual(await chercherAltitude(1.4, 43.6, f), { altitude: 212, source: "Open-Meteo" });
  assert.ok((await chercherAltitude(1, 2, async () => { throw new Error("x"); })).erreur);
  assert.match(urlCommunes("31000"), /codePostal=31000/);
});
