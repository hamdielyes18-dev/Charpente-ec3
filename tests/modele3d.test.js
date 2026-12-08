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

test("panneaux de charge : sens porteur, largeurs d'influence, bilan, projection et normale", async () => {
  const { modeleVide, barreType, analyser } = await import("../lib/modele3d/modele.js");
  const { repartirPanneaux, appuisPanneau, panneau } = await import("../lib/modele3d/panneaux.js");
  // plancher 6 × 5 m à z = 4 : poutres selon X en y = 0 et y = 5, solives selon Y en x = 0, 2, 4, 6
  const m = modeleVide([6], [5], [4]);
  const n = (x, y, z, appui = "libre") => m.noeuds.push({ x, y, z, appui }) - 1;
  const bas = [0, 2, 4, 6].map(x => n(x, 0, 4, "rotule")), haut = [0, 2, 4, 6].map(x => n(x, 5, 4, "rotule"));
  for (let k = 0; k < 3; k++) { m.barres.push(barreType("poutre", bas[k], bas[k + 1])); m.barres.push(barreType("poutre", haut[k], haut[k + 1])); }
  for (let k = 0; k < 4; k++) m.barres.push(barreType("solive", bas[k], haut[k]));
  const A = { x: 0, y: 0, z: 4 }, B = { x: 6, y: 0, z: 4 }, C = { x: 6, y: 5, z: 4 };
  // sens 1 (porteur selon X, AB) : appuis = solives (parallèles à Y), largeurs 1, 2, 2, 1 m
  const P = panneau("dalle", [A, B, C], "1");
  const ap = appuisPanneau(P, m.noeuds, m.barres, "1");
  assert.deepEqual(ap.lignes.map(l => +l.largeur.toFixed(6)), [1, 2, 2, 1]);
  m.panneaux = [P];
  const r = repartirPanneaux(m);
  for (const b of r.bilan) assert.ok(Math.abs(b.repris - b.total) < 1e-9, `${b.cas} ${b.repris} ${b.total}`);
  const g = r.charges.G.filter(x => m.barres[x.b].type === "solive").map(x => x.q[2]);
  assert.deepEqual(g.map(v => +v.toFixed(6)), [-3, -6, -6, -3]);
  // sens 2 (porteur selon Y) : appuis = poutres en y = 0 et y = 5, chacune 2,5 m de largeur
  P.sens = "2";
  const r2 = repartirPanneaux(m);
  assert.ok(r2.charges.G.every(x => m.barres[x.b].type === "poutre" && Math.abs(x.q[2] + 7.5) < 1e-9));
  // deux sens : moitié chacun, total conservé
  P.sens = "deux";
  const r3 = repartirPanneaux(m); for (const b of r3.bilan) assert.ok(Math.abs(b.repris - b.total) < 1e-9);
  // réaction verticale totale = charge du panneau (G + poids propre) ; sans appui dans le sens : message
  P.sens = "1"; m.poidsPropre = false;
  const res = analyser(m); assert.ok(!res.erreur, res.erreur);
  const RzG = res.cas.G.reactions.filter(Boolean).reduce((s, rr) => s + rr[2], 0);
  assert.ok(Math.abs(RzG - 3 * 30) < 1e-6, RzG);
  m.barres = m.barres.filter(b => b.type !== "solive");
  assert.match(analyser(m).erreur, /aucune barre porteuse/);
  // couverture inclinée (pente 2 m sur 6 m) : neige par projection horizontale, vent normal
  const T = panneau("couverture", [{ x: 0, y: 0, z: 4 }, { x: 6, y: 0, z: 6 }, { x: 6, y: 5, z: 6 }], "1");
  const mt = { noeuds: [{ x: 0, y: 0, z: 4 }, { x: 0, y: 5, z: 4 }, { x: 6, y: 0, z: 6 }, { x: 6, y: 5, z: 6 }], barres: [barreType("panne", 0, 1), barreType("panne", 2, 3)], panneaux: [T] };
  const rt = repartirPanneaux(mt), L = Math.hypot(6, 2);
  const s = rt.bilan.find(b => b.cas === "S"); assert.ok(Math.abs(s.total - 0.45 * 6 * 5) < 1e-9); // projection : 0,45 × 30 m²
  const w = rt.charges.W[0].q; assert.ok(Math.abs(Math.hypot(...w) - 0.5 * L / 2) < 1e-9);
  assert.ok(Math.abs(w[0] * 6 + w[2] * 2) < 1e-9); // perpendiculaire au rampant
});

test("connexion automatique : barre coupée aux nœuds intermédiaires, charges recopiées, doublons retirés", async () => {
  const { decouperBarres, barreType } = await import("../lib/modele3d/modele.js");
  const m = { noeuds: [{ x: 0, y: 0, z: 0 }, { x: 6, y: 0, z: 0 }, { x: 2, y: 0, z: 0 }, { x: 4, y: 0, z: 0 }, { x: 2, y: 3, z: 0 }], barres: [], charges: { G: { nodales: [], reparties: [] } } };
  m.barres.push({ ...barreType("poutre", 0, 1), rel: { i: true, j: true } });
  m.charges.G.reparties.push({ b: 0, q: [0, 0, -5], repere: "global" });
  m.barres.push(barreType("solive", 2, 4));
  assert.equal(decouperBarres(m), 2);
  const p = m.barres.filter(b => b.type === "poutre").map(b => [m.noeuds[b.i].x, m.noeuds[b.j].x, b.rel.i, b.rel.j]).sort((a, b) => a[0] - b[0]);
  assert.deepEqual(p, [[0, 2, true, false], [2, 4, false, false], [4, 6, false, true]]);
  assert.equal(m.charges.G.reparties.length, 3);
  m.barres.push(barreType("poutre", 0, 2)); decouperBarres(m);
  assert.equal(m.barres.length, 4);
});

test("nœuds intermédiaires sans couper la barre : poutre continue unique, solive raccordée au milieu", async () => {
  const { analyser, diagramme, barreType, troncons, decouperBarres } = await import("../lib/modele3d/modele.js");
  // poutre IPE 300 de 6 m sur appuis simples, nœud au milieu (non coupée), force de 20 kN au milieu
  const m = { noeuds: [{ x: 0, y: 0, z: 0, appui: "rotule" }, { x: 6, y: 0, z: 0, appui: [0, 1, 1, 1, 0, 0] }, { x: 3, y: 0, z: 0, appui: "libre" }],
    barres: [barreType("poutre", 0, 1, { section: "IPE 300" })], charges: { G: { nodales: [{ n: 2, F: [0, 0, -20, 0, 0, 0] }], reparties: [] } }, poidsPropre: false, limites: {} };
  assert.equal(troncons(m.noeuds, m.barres)[0].length, 2);
  const r = analyser(m); assert.ok(!r.erreur, r.erreur);
  const co = r.combos.find(c => c.type === "ELS"), pts = diagramme(r, co, 0, 20);
  const Mmax = Math.max(...pts.map(p => Math.abs(p.My)));
  assert.ok(Math.abs(Mmax - 20 * 6 / 4) < 1e-6, Mmax);
  const EI = 210000 * 8356e4 / 1e9; // kN·m²
  const f = Math.max(...pts.map(p => Math.abs(p.wr)));
  assert.ok(Math.abs(f - 20 * 6 ** 3 / (48 * EI)) < 1e-6, `${f}`);
  assert.equal(r.verifs.length, 1); assert.equal(r.prep[0].L, 6);
  // solive articulée raccordée au milieu de la poutre : la charge passe par le nœud, la poutre reste une barre
  m.noeuds.push({ x: 3, y: 4, z: 0, appui: [1, 1, 1, 0, 0, 0] });
  m.barres.push(barreType("solive", 2, 3, { section: "IPE 200" }));
  m.charges.G.nodales = []; m.charges.G.reparties = [{ b: 1, q: [0, 0, -10], repere: "global" }];
  const r2 = analyser(m); assert.ok(!r2.erreur, r2.erreur);
  const RzA = r2.cas.G.reactions[0][2]; assert.ok(Math.abs(RzA - 10) < 1e-6, RzA); // 40 kN : 20 au nœud 3, 10 + 10 aux appuis de la poutre
  // scinder seulement la barre choisie
  decouperBarres(m, 1e-4, new Set([0])); assert.equal(m.barres.length, 3);
});

test("sections du fichier standard dans le modeleur : cornières, plats, pleins, ébauches ; vérification et optimisation", async () => {
  const { SECTIONS_MODELE, familleSection, caracteristiques, analyser, optimiser, barreType } = await import("../lib/modele3d/modele.js");
  const fam = new Set(SECTIONS_MODELE.map(familleSection));
  for (const f of ["IPE", "HEA", "HEB", "HEM", "UPN", "Tube rond", "Tube carre", "Tube rect", "Cornière", "Plat", "Rond plein", "Carré plein", "Ébauche"]) assert.ok(fam.has(f), f);
  const c = caracteristiques({ section: "L 60 × 60 × 6", materiau: "S235" });
  assert.ok(c.autre && c.A > 650 && c.A < 720, c.A); // ≈ 6,91 cm²
  // tirant / buton en cornière : poteau articulé chargé en compression
  const m = { noeuds: [{ x: 0, y: 0, z: 0, appui: "rotule" }, { x: 0, y: 0, z: 2, appui: [1, 1, 0, 1, 0, 0] }],
    barres: [barreType("contreventement", 0, 1, { section: "L 60 × 60 × 6" })], charges: { G: { nodales: [{ n: 1, F: [0, 0, -40, 0, 0, 0] }], reparties: [] } }, poidsPropre: false, limites: {} };
  const r = analyser(m); assert.ok(!r.erreur, r.erreur);
  const v = r.verifs[0]; assert.ok(v.acier); assert.ok(v.details.some(d => d.cle === "stab"));
  const o = optimiser(m); assert.ok(!o.erreur); assert.ok(o.tauxMax <= 1);
  assert.ok(o.modele.barres[0].section.startsWith("L "));
});
