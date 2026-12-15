// Silos dans le modèle 3D : charges transmises à la structure porteuse.
import { test } from "node:test";
import assert from "node:assert/strict";
import { analyser, modeleVide } from "../lib/modele3d/modele.js";
import { silo, analyserSilo, noeudsAppui, avecSilos } from "../lib/modele3d/silos.js";

// 4 poteaux HEB 300 de 6 m, anneau carré de poutres IPE 300 à 6 m, silo carré de 4 m au-dessus
function structure() {
  const m = modeleVide();
  const P = [[-2, -2], [2, -2], [2, 2], [-2, 2]];
  P.forEach(([x, y]) => m.noeuds.push({ x, y, z: 0, appui: "encastre" }));
  P.forEach(([x, y]) => m.noeuds.push({ x, y, z: 6, appui: "libre" }));
  for (let k = 0; k < 4; k++) m.barres.push({ i: k, j: k + 4, section: "HEB 300", materiau: "S355", beta: 0 });
  for (let k = 0; k < 4; k++) m.barres.push({ i: 4 + k, j: 4 + (k + 1) % 4, section: "IPE 300", materiau: "S355", beta: 0 });
  const S = silo("S1", 0, 0, 6); S.forme = "rectangulaire"; S.a = 4; S.b = 4; S.hv = 8; S.matId = "ble"; S.tremie = "plat";
  m.silos = [S];
  return m;
}

test("le silo trouve ses nœuds d'appui à sa cote et sous son emprise", () => {
  const m = structure();
  assert.deepEqual(noeudsAppui(m.silos[0], m.noeuds), [4, 5, 6, 7]);
  m.silos[0].z = 5;
  assert.deepEqual(noeudsAppui(m.silos[0], m.noeuds), []);
});

test("charges : poids du produit (cas P) et de l'enveloppe (cas G) réparties à parts égales", () => {
  const m = structure(), a = analyserSilo(m.silos[0], m.noeuds);
  assert.ok(a.produit > 0 && a.enveloppe > 0);
  const { modele } = avecSilos(m);
  const P = modele.charges.P.nodales, G = modele.charges.G.nodales;
  assert.equal(P.length, 4);
  assert.ok(Math.abs(P.reduce((s, c) => s - c.F[2], 0) - a.produit) < 1e-9);
  assert.ok(Math.abs(G.reduce((s, c) => s - c.F[2], 0) - a.enveloppe) < 1e-9);
});

test("poids du produit = γ·volume (fond plat, hauteur de virole + tas équivalent)", () => {
  const m = structure(), S = m.silos[0], a = analyserSilo(S, m.noeuds);
  const A = 16, vol = A * (S.hv + a.r.g.ho);
  assert.ok(Math.abs(a.produit - a.r.mat.gu * vol) < 1e-6);
});

test("remplissage partiel : le poids du produit est proportionnel", () => {
  const m = structure(); const a1 = analyserSilo(m.silos[0], m.noeuds); m.silos[0].remplissage = 50;
  assert.ok(Math.abs(analyserSilo(m.silos[0], m.noeuds).produit - a1.produit / 2) < 1e-9);
});

test("les réactions d'appui reprennent le poids du silo (équilibre vertical)", () => {
  const m = structure(), a = analyserSilo(m.silos[0], m.noeuds);
  m.poidsPropre = false;
  const r = analyser(m);
  assert.ok(!r.erreur, r.erreur);
  assert.ok(r.presents.includes("P"));
  const sommeP = r.cas.P.reactions.reduce((s, v) => s + (v ? v[2] : 0), 0);
  assert.ok(Math.abs(sommeP - a.produit) < 1e-6, `${sommeP} ≠ ${a.produit}`);
  const sommeG = r.cas.G.reactions.reduce((s, v) => s + (v ? v[2] : 0), 0);
  assert.ok(Math.abs(sommeG - a.enveloppe) < 1e-6);
  assert.ok(r.combos.some(c => c.type === "ELU" && c.f.P === 1.5));
  assert.equal(r.bilanSilos.length, 1);
});

test("erreurs : aucun appui sous le silo, silo de retenue", () => {
  const m = structure(); m.silos[0].z = 3;
  assert.match(analyser(m).erreur, /aucun nœud d'appui/);
  const n = structure(); n.silos[0].hv = 0.5;
  assert.match(analyser(n).erreur, /Silo S1/);
});

test("silo circulaire avec trémie : enveloppe plus lourde qu'un fond plat de même virole", () => {
  const m = structure(); const S = m.silos[0]; S.forme = "circulaire"; S.dia = 3.5;
  const plat = analyserSilo(S, m.noeuds); S.tremie = "conique"; S.beta = 30; S.sortie = 0.4;
  const tr = analyserSilo(S, m.noeuds);
  assert.ok(tr.enveloppe > 0 && tr.produit > plat.produit);
});

test("rayon d'appui : un silo circulaire sur un cadre carré plus large", () => {
  const m = structure(); const S = m.silos[0]; S.forme = "circulaire"; S.dia = 3.5;
  assert.deepEqual(noeudsAppui(S, m.noeuds), []);
  S.rayonAppui = 3;
  assert.deepEqual(noeudsAppui(S, m.noeuds), [4, 5, 6, 7]);
});

import { geometrie } from "../lib/ec3/silo.js";
import { positionsAppuis } from "../lib/modele3d/silos.js";
test("silo carré à angles arrondis : aire et périmètre", () => {
  const g = geometrie({ forme: "rectangulaire", a: 4, b: 4, rc: 0.5, hv: 10 }, 35);
  assert.ok(Math.abs(g.A - (16 - (4 - Math.PI) * 0.25)) < 1e-12);
  assert.ok(Math.abs(g.U - (16 - (8 - 2 * Math.PI) * 0.5)) < 1e-12);
  assert.equal(g.dc, 4);
  const plein = geometrie({ forme: "rectangulaire", a: 4, b: 4, rc: 2, hv: 10 }, 35);       // rc = moitié du côté : cercle
  assert.ok(Math.abs(plein.A - Math.PI * 4) < 1e-9 && Math.abs(plein.U - 4 * Math.PI) < 1e-9);
  const trop = geometrie({ forme: "rectangulaire", a: 4, b: 6, rc: 9, hv: 10 }, 35);        // plafonné à min(a, b)/2
  assert.equal(trop.rc, 2);
});
test("angles arrondis : le poids du produit diminue", () => {
  const m = structure(), S = m.silos[0]; const v = analyserSilo(S, m.noeuds).produit; S.rayonAngle = 1;
  assert.ok(analyserSilo(S, m.noeuds).produit < v);
});
test("positions des appuis : angles, cercle, périmètre", () => {
  const S = silo("S", 1, 2, 6); S.forme = "rectangulaire"; S.a = 4; S.b = 6;
  const q = positionsAppuis(S, 4); assert.deepEqual(q.map(p => [p.x, p.y]).sort(), [[-1, -1], [-1, 5], [3, -1], [3, 5]]);
  const r = positionsAppuis({ ...S, nbAppuis: 6 }, 6); assert.equal(r.length, 6);
  assert.ok(r.every(p => Math.abs(p.x - 1) <= 2 + 1e-9 && Math.abs(p.y - 2) <= 3 + 1e-9));
  const c = positionsAppuis({ ...silo("C", 0, 0, 6), nbAppuis: 8 }, 8);                    // cercle de rayon 2,5
  assert.ok(c.every(p => Math.abs(Math.hypot(p.x, p.y) - 2.5) < 1e-9));
});

import { transformer, translation, rotation, planMiroir } from "../lib/modele3d/edition.js";
const tout = m => ({ n: m.noeuds.map((_, i) => i), b: m.barres.map((_, k) => k) });
test("déplacer : le silo suit sa structure (ses nœuds d'appui sont traités)", () => {
  const m = structure(), r = transformer(m, tout(m), translation({ x: 10, y: 0, z: 0 }));
  assert.equal(r.modele.silos[0].x, 10); assert.equal(r.nb.silos, 1);
  assert.deepEqual(noeudsAppui(r.modele.silos[0], r.modele.noeuds), [4, 5, 6, 7]);
});
test("copier : le silo est copié avec sa structure, avec son nom et ses réglages", () => {
  const m = structure(), r = transformer(m, tout(m), translation({ x: 8, y: 0, z: 0 }), { copies: 2 });
  assert.equal(r.modele.silos.length, 3); assert.deepEqual(r.modele.silos.map(s => s.x), [0, 8, 16]);
  assert.deepEqual(r.modele.silos.map(s => s.nom), ["S1", "S2", "S3"]);
  assert.equal(r.modele.silos[2].matId, "ble"); assert.equal(r.nb.silos, 2);
  const a = analyser(r.modele); assert.ok(!a.erreur, a.erreur);
});
test("une sélection partielle (un seul poteau) ne déplace pas le silo", () => {
  const m = structure(), r = transformer(m, { n: [0], b: [] }, translation({ x: 1, y: 0, z: 0 }));
  assert.equal(r.modele.silos[0].x, 0); assert.equal(r.nb.silos, 0);
});
test("silo désigné seul : déplacé ou copié sans les nœuds", () => {
  const m = structure(), r = transformer(m, { n: [], b: [], silos: [0] }, translation({ x: 0, y: 0, z: 3 }), { copies: 1 });
  assert.equal(r.modele.silos.length, 2); assert.equal(r.modele.silos[1].z, 9); assert.equal(r.modele.noeuds.length, 8);
});
test("rotation d'un quart de tour : les côtés a et b d'un silo rectangulaire s'échangent ; miroir : centre symétrique", () => {
  const m = structure(); m.silos[0].b = 6; m.silos[0].x = 1;
  const r = transformer(m, { n: [], b: [], silos: [0] }, rotation({ x: 0, y: 0, z: 0 }, 90, "Z"));
  assert.equal(r.modele.silos[0].a, 6); assert.equal(r.modele.silos[0].b, 4);
  assert.ok(Math.abs(r.modele.silos[0].y - 1) < 1e-9 && Math.abs(r.modele.silos[0].x) < 1e-9);
  const q = transformer(m, { n: [], b: [], silos: [0] }, planMiroir({ x: 0, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }));
  assert.ok(Math.abs(q.modele.silos[0].x + 1) < 1e-9);
});

test("silo du modeleur avec produit personnalisé : poids = γ saisi × volume", () => {
  const m = structure(), S = m.silos[0]; S.matId = "perso"; S.perso = { nom: "Croquettes", gu: 7, phir: 35, phii: 30, K: 0.5, mu: 0.3, aK: 1.2, amu: 1.2, aphi: 1.1, Cop: 0.5 };
  const a = analyserSilo(S, m.noeuds);
  assert.ok(!a.erreur && Math.abs(a.produit - 7 * 16 * (S.hv + a.r.g.ho)) < 1e-6);
  S.perso.K = 9; assert.match(analyserSilo(S, m.noeuds).erreur, /Produit personnalisé/);
});

test("neige sur le toit : s × aire en plan, répartie sur les appuis (cas S)", () => {
  const m = structure(), S = m.silos[0]; S.neige = 0.5; S.qVent = 0;
  const a = analyserSilo(S, m.noeuds); assert.ok(Math.abs(a.neige - 0.5 * 16) < 1e-9);
  const { modele } = avecSilos(m); assert.ok(Math.abs(modele.charges.S.nodales.reduce((s, c) => s - c.F[2], 0) - 8) < 1e-9);
  assert.equal(modele.charges.W?.nodales?.length ?? 0, 0);
});
test("vent sur le silo : force horizontale répartie + couple vertical de renversement, équilibre", () => {
  const m = structure(), S = m.silos[0]; S.neige = 0; S.qVent = 1; S.cfVent = 1; S.dirVent = "+X"; S.tremie = "plat";
  const a = analyserSilo(S, m.noeuds), F = 1 * 1 * 4 * S.hv;               // qp·cf·largeur·hauteur
  assert.ok(Math.abs(a.vent.F - F) < 1e-9 && Math.abs(a.vent.moment - F * S.hv / 2) < 1e-9);
  const W = avecSilos(m).modele.charges.W.nodales;
  assert.ok(Math.abs(W.reduce((s, c) => s + c.F[0], 0) - F) < 1e-9);       // somme des forces horizontales
  assert.ok(Math.abs(W.reduce((s, c) => s + c.F[2], 0)) < 1e-9);           // le couple n'ajoute aucune force verticale nette
  const mom = W.reduce((s, c) => s + c.F[2] * (m.noeuds[c.n].x), 0);        // moment des forces verticales autour de Y
  assert.ok(Math.abs(mom + F * S.hv / 2) < 1e-9);
  const plus = W.find(c => m.noeuds[c.n].x > 0); assert.ok(plus.F[2] < 0);  // face au vent : appui chargé
  S.dirVent = "-X"; const W2 = avecSilos(m).modele.charges.W.nodales; assert.ok(W2.every(c => c.F[0] < 0));
  const r = analyser({ ...m, poidsPropre: false }); assert.ok(!r.erreur && r.presents.includes("W") && r.presents.includes("S") === false);
});
test("vent : appuis alignés perpendiculairement au vent : erreur explicite", () => {
  const m = structure(), S = m.silos[0]; S.qVent = 1; S.dirVent = "+X"; S.rayonAppui = 0;
  m.noeuds = m.noeuds.filter((n, i) => !(i === 4 || i === 7)); m.barres = [];     // il ne reste que deux nœuds à x = +2 (alignés selon Y)
  assert.match(avecSilos(m).erreur ?? "", /alignés/);
});

import { climatSite } from "../lib/ec3/zonesClimat.js";
test("climat automatique : neige et vent d'un silo pris au code postal du projet", () => {
  const m = structure(), S = m.silos[0]; S.neige = 99; S.qVent = 99; S.cfVent = 1; S.dirVent = "+X"; S.tremie = "plat";
  m.site = { cp: "31000", altitude: 150, terrain: "IIIb" };
  const c = climatSite(m.site, { mu: 0.8, z: S.z + S.hv });
  const a = analyserSilo(S, m.noeuds, m.site);
  assert.ok(Math.abs(a.neige - c.s * 16) < 1e-9 && Math.abs(a.vent.qp - c.qp) < 1e-12);
  assert.ok(Math.abs(a.vent.F - c.qp * 1 * 4 * S.hv) < 1e-9);
  S.climatAuto = false; const b = analyserSilo(S, m.noeuds, m.site);          // saisie manuelle prioritaire quand l'auto est coupé
  assert.ok(Math.abs(b.neige - 99 * 16) < 1e-9);
  m.site = { cp: "12" }; S.climatAuto = true; assert.match(avecSilos(m).erreur, /Code postal/);
});
