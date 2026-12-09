import { test } from "node:test";
import assert from "node:assert/strict";
import { transformer, translation, rotation, planMiroir, fusionnerNoeuds, prolonger, inverser, noeudsDeSelection, plusProches } from "../lib/modele3d/edition.js";
import { modeleBatiment, modeleVide, barreType, analyser } from "../lib/modele3d/modele.js";

const portique = () => modeleBatiment({ tx: [6], ty: [], tz: [4] });
const proche = (a, b, t = 1e-9) => Math.abs(a - b) < t;

test("copie multiple d'un portique : nœuds, barres, appuis et charges réparties copiés, sans doublon", () => {
  const m = portique(), nb = m.barres.length, nn = m.noeuds.length;
  const tous = { n: [], b: m.barres.map((_, k) => k) };
  const r = transformer(m, tous, translation({ x: 0, y: 5, z: 0 }), { copies: 3 });
  assert.equal(r.modele.barres.length, 4 * nb);
  assert.equal(r.modele.noeuds.length, 4 * nn);
  assert.equal(r.modele.noeuds.filter(n => n.appui !== "libre").length, 4 * m.noeuds.filter(n => n.appui !== "libre").length);
  const rep = c => (c.reparties ?? []).length;
  for (const [cas, c] of Object.entries(m.charges)) assert.equal(rep(r.modele.charges[cas]), 4 * rep(c), cas);
  assert.equal(r.sel.b.length, 3 * nb);
  assert.ok(m.barres.length === nb, "modèle d'origine intact");
  // recopier au même endroit ne crée rien
  const r2 = transformer(r.modele, tous, translation({ x: 0, y: 0, z: 0 }), { copies: 1 });
  assert.equal(r2.modele.barres.length, r.modele.barres.length);
});

test("déplacement : les nœuds de la barre et ses nœuds intermédiaires suivent ; fusion avec un nœud existant", () => {
  const m = modeleVide([6], [], [4]);
  m.noeuds = [{ x: 0, y: 0, z: 4, appui: "libre" }, { x: 6, y: 0, z: 4, appui: "libre" }, { x: 3, y: 0, z: 4, appui: "libre" }, { x: 0, y: 2, z: 4, appui: "rotule" }];
  m.barres = [barreType("poutre", 0, 1)];
  assert.deepEqual(noeudsDeSelection(m, { n: [], b: [0] }), [0, 1, 2]);
  const r = transformer(m, { n: [], b: [0] }, translation({ x: 0, y: 2, z: 0 }));
  assert.equal(r.modele.noeuds.length, 3, "N1 fusionné avec le nœud (0 ; 2 ; 4)");
  assert.ok(r.modele.noeuds.some(n => n.x === 3 && n.y === 2), "nœud intermédiaire déplacé");
  assert.ok(r.modele.noeuds.some(n => n.x === 0 && n.y === 2 && n.appui === "rotule"), "appui conservé à la fusion");
  assert.equal(r.sel.b.length, 1);
});

test("rotation de 90° autour de Z et copies polaires", () => {
  const f = rotation({ x: 0, y: 0, z: 0 }, 90, "Z"), p = f({ x: 2, y: 0, z: 1 });
  assert.ok(proche(p.x, 0) && proche(p.y, 2) && p.z === 1);
  const q = rotation({ x: 0, y: 0, z: 0 }, 90, "Y")({ x: 1, y: 0, z: 0 });
  assert.ok(proche(q.z, -1) && proche(q.x, 0));
  const m = modeleVide([], [], []);
  m.noeuds = [{ x: 0, y: 0, z: 0, appui: "libre" }, { x: 5, y: 0, z: 0, appui: "libre" }]; m.barres = [barreType("poutre", 0, 1)];
  const r = transformer(m, { n: [], b: [0] }, rotation({ x: 0, y: 0, z: 0 }, 60, "Z"), { copies: 5 });
  assert.equal(r.modele.barres.length, 6); assert.equal(r.modele.noeuds.length, 7, "centre commun");
  assert.ok(r.modele.noeuds.every(n => proche(Math.hypot(n.x, n.y), 0) || proche(Math.hypot(n.x, n.y), 5, 1e-5)));
});

test("miroir par une ligne en plan : demi-portique complété", () => {
  const m = modeleVide([], [], []);
  m.noeuds = [{ x: 0, y: 0, z: 0, appui: "encastre" }, { x: 0, y: 0, z: 5, appui: "libre" }, { x: 6, y: 0, z: 6, appui: "libre" }];
  m.barres = [barreType("poteau", 0, 1), barreType("arbaletrier", 1, 2)];
  const r = transformer(m, { n: [], b: [0, 1] }, planMiroir({ x: 6, y: 0, z: 0 }, { x: 6, y: 5, z: 0 }), { copies: 1 });
  assert.equal(r.modele.barres.length, 4); assert.equal(r.modele.noeuds.length, 5, "faîtage commun");
  assert.ok(r.modele.noeuds.some(n => n.x === 12 && n.z === 0 && n.appui === "encastre"));
  const a = analyser(r.modele); assert.ok(!a.erreur, a.erreur);
});

test("fusion des nœuds confondus et suppression des barres nulles", () => {
  const m = modeleVide([], [], []);
  m.noeuds = [{ x: 0, y: 0, z: 0, appui: "libre" }, { x: 4, y: 0, z: 0, appui: "libre" }, { x: 4.00001, y: 0, z: 0, appui: "encastre" }, { x: 8, y: 0, z: 0, appui: "libre" }];
  m.barres = [barreType("poutre", 0, 1), barreType("poutre", 2, 3), barreType("poutre", 1, 2)];
  m.charges.G.reparties = [{ b: 1, q: [0, 0, -5] }, { b: 2, q: [0, 0, -1] }];
  const r = fusionnerNoeuds(m);
  assert.equal(r.fusionnes, 1); assert.equal(r.supprimees, 1); assert.equal(r.modele.barres.length, 2);
  assert.equal(r.modele.noeuds[1].appui, "encastre");
  assert.deepEqual(r.modele.charges.G.reparties.map(x => x.b), [1]);
});

test("prolonger une solive jusqu'à la poutre ; inverser le sens", () => {
  const m = modeleVide([], [], []);
  m.noeuds = [{ x: 0, y: 0, z: 4, appui: "libre" }, { x: 0, y: 6, z: 4, appui: "libre" }, { x: 1, y: 3, z: 4, appui: "libre" }, { x: 4, y: 3, z: 4, appui: "libre" }];
  m.barres = [barreType("poutre", 0, 1), barreType("solive", 2, 3)];
  const r = prolonger(m, 1, 0);
  assert.ok(!r.erreur, r.erreur); assert.deepEqual(r.point, { x: 0, y: 3, z: 4 });
  const b = r.modele.barres[1], A = r.modele.noeuds[b.i], B = r.modele.noeuds[b.j];
  assert.ok(A.x === 0 && A.y === 3 && B.x === 4, "extrémité i ramenée sur la poutre");
  assert.ok(plusProches(m.noeuds[0], m.noeuds[1], { x: 1, y: 0, z: 4 }, { x: 1, y: 6, z: 4 }) === null, "parallèles");
  assert.ok(prolonger(m, 0, 0).erreur);
  const inv = inverser({ ...m, barres: [{ ...m.barres[1], rel: { i: true, j: false } }] }, [0]);
  assert.equal(inv.barres[0].i, 3); assert.deepEqual(inv.barres[0].rel, { i: false, j: true });
});
