// Tests du module Eaux pluviales : cohérence des tableaux du DTU 60.11, règles de lecture (par excès)
// et non-régression par rapport au script d'origine.
import { test } from "node:test";
import assert from "node:assert/strict";
import { calculerGouttiere, calculerDescente, DTU_GOUTTIERE, DTU_DESCENTE, PENTES_DTU } from "../lib/ec3/pluvial.js";

const G = { S: 100, debit: 3, ng: 1, pente: 5, forme: 1, cs: 1, sprop: null };
const D = { S: 100, debit: 3, nd: 1, mode: "31", cs: 1, dmin: 60, dprop: null };

test("tableaux : surfaces et diamètres croissants, sections décroissantes avec la pente", () => {
  for (let i = 1; i < DTU_GOUTTIERE.length; i++) {
    assert.ok(DTU_GOUTTIERE[i][0] > DTU_GOUTTIERE[i - 1][0]);
    for (let j = 0; j < PENTES_DTU.length; j++) assert.ok(DTU_GOUTTIERE[i][1][j] >= DTU_GOUTTIERE[i - 1][1][j], `colonne ${PENTES_DTU[j]}`);
  }
  for (const [, sections] of DTU_GOUTTIERE)
    for (let j = 1; j < sections.length; j++) assert.ok(sections[j] <= sections[j - 1]);
  for (const lignes of Object.values(DTU_DESCENTE))
    for (let i = 1; i < lignes.length; i++) {
      assert.ok(lignes[i][0] > lignes[i - 1][0]);
      assert.ok(lignes[i][1] >= lignes[i - 1][1]);
    }
});

test("gouttière : ligne de surface par excès, colonne de pente par défaut, majoration de forme", () => {
  const r = calculerGouttiere({ ...G, S: 105, pente: 6 });
  assert.deepEqual([r.sRet, r.pRet, r.base], [110, 5, 120]);
  assert.equal(calculerGouttiere({ ...G, forme: 1.2 }).requise, 115 * 1.2);
  // débit et coefficient de sécurité majorent la surface équivalente
  assert.equal(calculerGouttiere({ ...G, debit: 4.5, cs: 1.2 }).Seff, 100 * 1.5 * 1.2);
  // deux gouttières : surface partagée
  assert.equal(calculerGouttiere({ ...G, ng: 2 }).Seff, 50);
});

test("gouttière : pente sous 1 mm/m signalée hors tableau", () => {
  assert.equal(calculerGouttiere({ ...G, pente: 0.5 }).horsTableauPente, true);
  assert.equal(calculerGouttiere(G).horsTableauPente, false);
});

test("descente : diamètre minimal imposé et section du tuyau", () => {
  const r = calculerDescente({ ...D, S: 30, dmin: 85 });
  assert.equal(r.diametre, 90);
  assert.equal(r.imposeParDmin, true);
  assert.ok(Math.abs(r.section - Math.PI * 4.5 ** 2) < 1e-12);
});

test("vérification d'une section ou d'un diamètre proposé", () => {
  assert.equal(calculerGouttiere({ ...G, sprop: 115 }).verif.ok, true);
  assert.equal(calculerGouttiere({ ...G, sprop: 114 }).verif.ok, false);
  assert.equal(calculerDescente({ ...D, dprop: 100 }).verif.ok, true);
  assert.equal(calculerDescente({ ...D, dprop: 90 }).verif.ok, false);
});

test("données invalides et hors tableaux", () => {
  assert.ok(calculerGouttiere({ ...G, S: 0 }).erreur);
  assert.ok(calculerGouttiere({ ...G, ng: 0 }).erreur);
  assert.match(calculerGouttiere({ ...G, S: 1200 }).erreur, /Bazin/);
  assert.ok(calculerDescente({ ...D, nd: 0 }).erreur);
  assert.match(calculerDescente({ ...D, S: 1200 }).erreur, /regrouper/);
});

// Non-régression : valeurs affichées par le script d'origine, relevées dans le navigateur.
// Gouttière : [Seff, ligne, pente retenue, section de base, section requise, section proposée suffisante]
// Descente : [Seff, capacité, diamètre retenu, section du tuyau (0,1 cm²), diamètre proposé suffisant]
const REFERENCES = [
  ["défaut", G, D, [100, 100, 5, 115, 115, null], [100, 113, 100, 78.5, null]],
  ["grande toiture, 2 gouttières rectangulaires",
    { S: 850, debit: 3, ng: 2, pente: 3, forme: 1.1, cs: 1.2, sprop: 300 }, { S: 850, debit: 3, nd: 3, mode: "31", cs: 1.1, dmin: 60, dprop: 120 },
    [510, 600, 3, 485, 533.5, false], "erreur"],
  ["débit 4,5, triangulaire, pente 12, moignon cylindrique",
    { S: 260, debit: 4.5, ng: 1, pente: 12, forme: 1.2, cs: 1, sprop: 150 }, { S: 260, debit: 4.5, nd: 2, mode: "32m", cs: 1, dmin: 60, dprop: null },
    [390, 400, 10, 235, 282, false], [195, 287, 170, 227.0, null]],
  ["large cône, dmin 100", { ...G, S: 420 }, { ...D, S: 420, mode: "32c", dmin: 100, dprop: 90 },
    [420, 450, 5, 330, 330, null], [420, 449, 200, 314.2, false]],
  ["dmin imposé", { ...G, S: 30 }, { ...D, S: 30, dmin: 85 }, [30, 30, 5, 50, 50, null], [30, 40, 90, 63.6, null]],
  ["pente 0,5", { ...G, pente: 0.5 }, D, [100, 100, 1, 200, 200, null], [100, 113, 100, 78.5, null]],
  ["pente 25", { ...G, pente: 25 }, D, [100, 100, 20, 70, 70, null], [100, 113, 100, 78.5, null]],
];
for (const [nom, g, d, attG, attD] of REFERENCES) {
  test(`non-régression : ${nom}`, () => {
    const rg = calculerGouttiere(g), rd = calculerDescente(d);
    const a1 = x => Math.round(x * 10) / 10;
    assert.deepEqual([a1(rg.Seff), rg.sRet, rg.pRet, rg.base, a1(rg.requise), rg.verif?.ok ?? null], attG);
    if (attD === "erreur") assert.ok(rd.erreur);
    else assert.deepEqual([a1(rd.Seff), rd.capacite, rd.diametre, a1(rd.section), rd.verif?.ok ?? null], attD);
  });
}
