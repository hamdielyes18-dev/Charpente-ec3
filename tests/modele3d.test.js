// Tests du modeleur 3D : solveur (comparaison aux formules de RDM et au calcul plan), combinaisons, vérifications, optimisation.
import { test } from "node:test";
import assert from "node:assert/strict";
import { preparer, calculerCas, effortsEn, flecheEn, repereLocal } from "../lib/modele3d/solveur.js";
import { analyser, optimiser, combinaisons, modeleBatiment, lireTravees, coordonnees } from "../lib/modele3d/modele.js";
import { calculerStructure } from "../lib/ec3/structure2d.js";

const SEC = { E: 210000, G: 81000, A: 5380, Iy: 83.56e6, Iz: 6.04e6, It: 0.2e6 };
const proche = (a, b, tol = 1e-4) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a} ≠ ${b}`);

test("repère local : poutre horizontale (z vers le haut) et poteau (z local = X global)", () => {
  const h = repereLocal({ x: 0, y: 0, z: 0 }, { x: 0, y: 5, z: 0 });
  assert.deepEqual(h.R[2].map(v => Math.round(v) || 0), [0, 0, 1]);
  const v = repereLocal({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 3 });
  assert.deepEqual(v.R[2].map(x => Math.round(x) || 0), [1, 0, 0]);
  const r = repereLocal({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 3 }, 90);
  assert.deepEqual(r.R[2].map(x => Math.round(x) || 0), [0, 1, 0]);
});

test("poutre sur deux appuis : M = qL²/8, R = qL/2, flèche 5qL⁴/384EI", () => {
  const N = [{ x: 0, y: 0, z: 0, appui: [1, 1, 1, 1, 0, 0] }, { x: 6, y: 0, z: 0, appui: [0, 1, 1, 0, 0, 0] }], B = [{ i: 0, j: 1, ...SEC }];
  const P = preparer(N, B), r = calculerCas(N, B, P, { reparties: [{ b: 0, q: [0, 0, -10] }] }), b = r.barres[0];
  proche(effortsEn(b.f, b.q, 3).My, 45); proche(r.reactions[0][2], 30); proche(r.reactions[1][2], 30);
  proche(flecheEn(P[0], b.dl, b.q, 3).w, -5 * 10 * 6 ** 4 / (384 * 210e6 * 83.56e-6));
});

test("console verticale : déplacement en tête FH³/3EI et moment d'encastrement", () => {
  const N = [{ x: 0, y: 0, z: 0, appui: [1, 1, 1, 1, 1, 1] }, { x: 0, y: 0, z: 4 }], B = [{ i: 0, j: 1, ...SEC }];
  const P = preparer(N, B), r = calculerCas(N, B, P, { nodales: [{ n: 1, F: [5, 0, -100, 0, 0, 0] }] });
  proche(r.d[6], 5 * 64 / (3 * 210e6 * 83.56e-6)); proche(r.reactions[0][0], -5); proche(r.reactions[0][2], 100);
  proche(Math.abs(effortsEn(r.barres[0].f, r.barres[0].q, 0).My), 20); proche(effortsEn(r.barres[0].f, r.barres[0].q, 2).N, -100);
});

test("portique plan dans l'espace : identique au calcul plan (structure2d)", () => {
  const N = [{ x: 0, y: 0, z: 0, appui: [1, 1, 1, 1, 0, 0] }, { x: 0, y: 0, z: 5, appui: [0, 1, 0, 1, 0, 1] }, { x: 10, y: 0, z: 5, appui: [0, 1, 0, 1, 0, 1] }, { x: 10, y: 0, z: 0, appui: [1, 1, 1, 1, 0, 0] }];
  const B = [[0, 1], [1, 2], [2, 3]].map(([i, j]) => ({ i, j, ...SEC }));
  const P = preparer(N, B), r = calculerCas(N, B, P, { reparties: [{ b: 1, q: [0, 0, -10] }], nodales: [{ n: 1, F: [8, 0, 0, 0, 0, 0] }] });
  const s = calculerStructure({ noeuds: [{ x: 0, y: 0, appui: { ux: true, uy: true } }, { x: 0, y: 5 }, { x: 10, y: 5 }, { x: 10, y: 0, appui: { ux: true, uy: true } }],
    barres: [[0, 1], [1, 2], [2, 3]].map(([i, j]) => ({ i, j, E: 210000, A: 5380, I: 83.56e6 })), chargesNodales: [{ n: 1, Fx: 8 }], chargesReparties: [{ b: 1, qy: -10 }] });
  // réactions horizontale et verticale aux pieds
  proche(r.reactions[0][0], s.reactions[0].Rx ?? s.reactions[0][0], 1e-3);
  proche(r.reactions[3][2], s.reactions[3].Ry ?? s.reactions[3][1], 1e-3);
});

test("treillis articulé : efforts normaux seuls ; mécanisme détecté", () => {
  const SECr = { ...SEC, rel: { i: true, j: true } };
  const N = [{ x: 0, y: 0, z: 0, appui: [1, 1, 1, 1, 1, 1] }, { x: 4, y: 0, z: 0, appui: [0, 1, 1, 1, 1, 1] }, { x: 2, y: 0, z: 2, appui: [0, 1, 0, 0, 0, 0] }];
  const B = [{ i: 0, j: 2, ...SECr }, { i: 2, j: 1, ...SECr }, { i: 0, j: 1, ...SECr }];
  const r = calculerCas(N, B, preparer(N, B), { nodales: [{ n: 2, F: [0, 0, -10, 0, 0, 0] }] });
  proche(effortsEn(r.barres[0].f, r.barres[0].q, 0).N, -10 / Math.SQRT2); proche(effortsEn(r.barres[2].f, r.barres[2].q, 0).N, 5);
  assert.ok(Math.abs(effortsEn(r.barres[0].f, r.barres[0].q, 1).My) < 1e-6);
  const N2 = N.map((n, k) => (k === 2 ? { x: 2, y: 0, z: 2 } : n));
  assert.match(calculerCas(N2, B, preparer(N2, B), { nodales: [{ n: 2, F: [0, 0, -10, 0, 0, 0] }] }).erreur, /mécanisme/);
});

test("combinaisons EN 1990 (6.10) et saisie des travées", () => {
  const c = combinaisons(["G", "Q", "W"]);
  const q = c.find(x => x.type === "ELU" && x.f.Q === 1.5);
  assert.equal(q.f.G, 1.35); proche(q.f.W, 0.9);
  assert.ok(c.some(x => x.f.G === 1 && x.f.W === 1.5));
  assert.deepEqual(lireTravees("6 6 2*5"), [6, 6, 5, 5]);
  assert.deepEqual(coordonnees([6, 6, 5]), [0, 6, 12, 17]);
});

test("bâtiment généré : analyse, vérifications EC3 et optimisation plus légère", () => {
  const m = modeleBatiment();
  const r = analyser(m);
  assert.ok(!r.erreur, r.erreur);
  // équilibre vertical sous 1,35 G : somme des réactions = 1,35 × (charges G + poids propre)
  const co = r.combos[0], RZ = co.reactions.filter(Boolean).reduce((s, x) => s + x[2], 0);
  const charges = m.charges.G.reparties.reduce((s, c) => s + -c.q[2] * 6, 0) + r.car.reduce((s, c, k) => s + 78.5 * c.A / 1e6 * r.prep[k].L, 0);
  proche(RZ, 1.35 * charges, 1e-6);
  assert.ok(r.verifs.every(v => v.details.length > 0));
  const o = optimiser(m);
  assert.ok(o.masse < o.masse0);
  assert.ok(o.tauxMax <= 1.0001, `taux ${o.tauxMax}`);
});

test("saisie libre : modèle vide sur grille, types d'éléments, poteau posé d'un clic", async () => {
  const { modeleVide, barreType, appliquerType, tronconPoteau, ELEMENTS, analyser } = await import("../lib/modele3d/modele.js");
  const m = modeleVide([6], [5], [4, 3]);
  assert.equal(m.noeuds.length, 0); assert.equal(m.barres.length, 0);
  assert.deepEqual(m.grille.z, [0, 4, 7]);
  // poteau d'un clic au niveau 7 → de 4 à 7 ; au niveau 0 → de 0 à 4
  assert.deepEqual(tronconPoteau(m.grille.z, { x: 6, y: 0, z: 7 }).map(p => p.z), [4, 7]);
  assert.deepEqual(tronconPoteau(m.grille.z, { x: 0, y: 0, z: 0 }).map(p => p.z), [0, 4]);
  assert.equal(tronconPoteau([0], { x: 0, y: 0, z: 0 }), null);
  const s = barreType("solive", 0, 1);
  assert.deepEqual(s.rel, { i: true, j: true }); assert.equal(s.maintenue, true); assert.equal(s.groupe, "Solives");
  assert.equal(barreType("lisse", 0, 1).beta, 90);
  for (const e of Object.values(ELEMENTS)) assert.ok(e.section && e.groupe);
  const b = appliquerType(barreType("poutre", 0, 1), "panne");
  assert.equal(b.type, "panne"); assert.equal(b.fleche, 200); assert.equal(b.section, "IPE 300");
  // portique libre : 2 poteaux encastrés + poutre, solive articulée entre deux portiques → calcul possible
  const n = (x, y, z, appui = "libre") => m.noeuds.push({ x, y, z, appui }) - 1;
  const a = n(0, 0, 0, "encastre"), c = n(0, 0, 4), d = n(6, 0, 0, "encastre"), e = n(6, 0, 4);
  const a2 = n(0, 5, 0, "encastre"), c2 = n(0, 5, 4), d2 = n(6, 5, 0, "encastre"), e2 = n(6, 5, 4);
  m.barres.push(barreType("poteau", a, c), barreType("poteau", d, e), barreType("poutre", c, e),
    barreType("poteau", a2, c2), barreType("poteau", d2, e2), barreType("poutre", c2, e2), barreType("solive", c, c2), barreType("solive", e, e2));
  m.charges.G.reparties.push({ b: 2, q: [0, 0, -10], repere: "global" });
  const r = analyser(m);
  assert.ok(!r.erreur, r.erreur);
  const fl = r.verifs[2].details.find(x => x.cle === "fleche"); assert.match(fl.nom, /L\/250/);
});
