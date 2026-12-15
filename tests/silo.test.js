// Tests du module Silos (EN 1991-4:2006) : équilibre de Janssen, formules recalculées à la main, continuité à la transition,
// critère trémie raide / peu raide, tableau E.1 (valeurs lues sur la norme).
import { test } from "node:test";
import assert from "node:assert/strict";
import { calculerSilo, MATERIAUX_SILO, matSilo, proprietes, geometrie, pressionsParoi, pvTremie, Fvidange, facteursVidange, coefficientsLocalises } from "../lib/ec3/silo.js";

const proche = (v, ref, tol, msg) => assert.ok(Math.abs(v - ref) <= tol * Math.max(1, Math.abs(ref)), `${msg} : ${v} au lieu de ${ref}`);
const base = { matId: "ble", paroi: 1, aac: 2, forme: "circulaire", dia: 6, hv: 18, ef: 0.3, eo: 0, vidange: "gravite", construction: "mince", epaisseur: 3, tremie: "conique", beta: 30, sortie: 0.4 };

test("tableau E.1 : valeurs du blé, de la farine et des aliments pour animaux", () => {
  const b = matSilo("ble");
  assert.deepEqual([b.gl, b.gu, b.phir, b.phii, b.aphi, b.K, b.aK, b.amu, b.Cop], [7.5, 9.0, 34, 30, 1.12, 0.54, 1.11, 1.16, 0.5]);
  assert.deepEqual(b.mu, [0.24, 0.38, 0.57]);
  const f = matSilo("farine");
  assert.deepEqual([f.gu, f.K, f.Cop, f.explosif, f.poudre], [7.0, 0.36, 0.6, true, true]);
  const g = matSilo("aliment-granules"), x = matSilo("aliment-mix");
  assert.deepEqual([g.gu, g.K, g.aK, g.amu, g.Cop], [8.0, 0.47, 1.07, 1.20, 0.7]); assert.deepEqual(g.mu, [0.23, 0.28, 0.37]);
  assert.deepEqual([x.gu, x.K, x.amu, x.Cop], [6.0, 0.45, 1.28, 1.0]); assert.deepEqual(x.mu, [0.22, 0.30, 0.43]);
  assert.equal(new Set(MATERIAUX_SILO.map(m => m.id)).size, MATERIAUX_SILO.length);
  for (const m of MATERIAUX_SILO) assert.ok(m.mu[0] <= m.mu[1] && m.mu[1] <= m.mu[2], `μ croissant D1 < D2 < D3 : ${m.nom}`);
});

test("valeurs hautes et basses (4.1 à 4.6) et plafond μ ≤ tan φi", () => {
  const p = proprietes(matSilo("ble"), 1);
  proche(p.K.haut, 0.54 * 1.11, 1e-12, "K haut"); proche(p.K.bas, 0.54 / 1.11, 1e-12, "K bas");
  proche(p.mu.haut, 0.38 * 1.16, 1e-12, "μ haut"); proche(p.mu.bas, 0.38 / 1.16, 1e-12, "μ bas");
  proche(p.phi.haut, 1.12 * 30, 1e-12, "φ haut");
  const q = proprietes(matSilo("farine"), 2, { muMoy: 5 });
  assert.ok(q.mu.haut <= Math.tan(q.phi.bas * Math.PI / 180) + 1e-12, "μ plafonné");
});

test("silo élancé : Janssen recalculé à la main (blé, d = 6 m)", () => {
  const m = matSilo("ble"), g = geometrie({ forme: "circulaire", dia: 6, hv: 18 }, m.phir);
  const K = 0.54 * 1.11, mu = 0.38 / 1.16, zo = 6 / (4 * K * mu);
  const p = pressionsParoi(18.67, g, { gamma: 9, K, mu }, m.phir, true);
  proche(p.zo, zo, 1e-12, "z0 = dc/(4 K μ)");
  proche(p.phf, 9 * K * zo * (1 - Math.exp(-18.67 / zo)), 1e-12, "phf");
  proche(p.phf, 37.6, 2e-3, "phf (valeur numérique contrôlée)");
});

test("équilibre vertical d'une tranche : A·pv + U·nz = γ·A·z (silo élancé, intermédiaire, trapu)", () => {
  const m = matSilo("mais");
  for (const [hv, circ] of [[24, true], [10, true], [4, true], [9, false]]) {
    const d = circ ? { forme: "circulaire", dia: 8, hv } : { forme: "rectangulaire", a: 6, b: 8, hv };
    const g = geometrie(d, m.phir), z = g.hc, p = { gamma: m.gu, K: 0.53, mu: 0.3 };
    const r = pressionsParoi(z, g, p, m.phir, g.el >= 2);
    proche(g.A * r.pvf + g.U * r.nzSk, m.gu * g.A * z, 1e-9, `équilibre ${g.classe}`);
  }
});

test("silo trapu : YR = 0 et pv = γ·h0 à z = h0 (5.74), (5.80)", () => {
  const m = matSilo("sucre"), g = geometrie({ forme: "circulaire", dia: 10, hv: 4 }, m.phir);
  const r = pressionsParoi(g.ho, g, { gamma: m.gu, K: 0.5, mu: 0.4 }, m.phir, false);
  proche(r.phf, 0, 1e-9, "phf(h0)"); proche(r.pvf, m.gu * g.ho, 1e-9, "pv(h0)"); proche(r.nzSk, 0, 1e-9, "nz(h0)");
  assert.equal(geometrie({ forme: "circulaire", dia: 6, hv: 5 }, 30).ho, 3 / 3 * Math.tan(30 * Math.PI / 180));        // (5.77) r/3·tanφr
  proche(geometrie({ forme: "rectangulaire", a: 6, b: 9, hv: 5 }, 30).ho, 6 / 4 * Math.tan(30 * Math.PI / 180), 1e-12, "(5.78)");
});

test("nz intégrale de pw : intégration numérique de (5.2) = (5.7)", () => {
  const m = matSilo("orge"), g = geometrie({ forme: "circulaire", dia: 5, hv: 15 }, m.phir), p = { gamma: m.gu, K: 0.6, mu: 0.3 };
  let s = 0; const N = 4000, z1 = 15;
  for (let i = 0; i < N; i++) { const z = (i + 0.5) * z1 / N; s += pressionsParoi(z, g, p, m.phir, true).pwf * z1 / N; }
  proche(pressionsParoi(z1, g, p, m.phir, true).nzSk, s, 1e-6, "nz");
});

test("facteurs de vidange Ch, Cw (5.21 à 5.24, 5.85 à 5.89)", () => {
  assert.deepEqual([facteursVidange({ el: 3, aac: 2, e: 0, dc: 6, Cop: 0.5 }).Ch, facteursVidange({ el: 3, aac: 2, e: 0, dc: 6, Cop: 0.5 }).Cw], [1.15, 1.10]);
  const c1 = facteursVidange({ el: 3, aac: 1, e: 0.6, dc: 6, Cop: 0.5 });
  proche(c1.Ch, 1.15 + 1.5 * (1 + 0.4 * 0.1) * 0.5, 1e-12, "(5.23)"); proche(c1.Cw, 1.4 * 1.04, 1e-12, "(5.24)");
  const i2 = facteursVidange({ el: 1.5, aac: 2, e: 0, dc: 6, Cop: 0.5 });
  proche(i2.Ch, 1 + 0.15 * 0.5, 1e-12, "(5.85)"); proche(i2.Cw, 1 + 0.1 * 0.5, 1e-12, "(5.86)");
  assert.equal(facteursVidange({ el: 0.8, aac: 2, e: 0, dc: 6, Cop: 0.5 }).Ch, 1);
  assert.equal(facteursVidange({ el: 3, aac: 2, vidangeHaut: true, e: 0, dc: 6, Cop: 0.5 }).Cw, 1);
});

test("charges localisées : Cpf (5.9) et Cpe (5.28) à la main", () => {
  const c = coefficientsLocalises({ el: 3.11, ef: 0.3, e: 0.3, dc: 6, Cop: 0.5 });
  const E = 2 * 0.3 / 6;
  proche(c.Cpf, 0.21 * 0.5 * (1 + 2 * E * E) * (1 - Math.exp(-1.5 * 2.11)), 1e-12, "Cpf");
  proche(c.Cpe, 0.42 * 0.5 * (1 + 2 * E * E) * (1 - Math.exp(-1.5 * 2.11)), 1e-12, "Cpe");
  assert.equal(coefficientsLocalises({ el: 0.9, ef: 0, e: 0, dc: 6, Cop: 0.5 }).Cpf, 0);
  // hc/dc ≤ 1,2 : maximum de (5.28), (5.29) et 0
  const t = coefficientsLocalises({ el: 1.1, ef: 0, e: 0.6, dc: 6, Cop: 0.9 });
  proche(t.Cpe, Math.max(0.42 * 0.9 * (1 + 2 * 0.01) * (1 - Math.exp(-0.15)), 0.272 * 0.9 * (0.1 + 0.2)), 1e-12, "Cpe ≤ 1,2");
});

test("calcul complet, blé d = 6 m : pression à la base, patch, trémie", () => {
  const r = calculerSilo(base);
  assert.equal(r.classe, "élancé");
  const K = 0.54 * 1.11, mu = 0.38 / 1.16, zo = 6 / (4 * K * mu), phf = 9 * K * zo * (1 - Math.exp(-r.g.hc / zo));
  proche(r.base.phf, phf, 1e-9, "phf base"); proche(r.base.phe, 1.15 * phf, 1e-9, "phe = 1,15 phf");
  const muH = 0.38 * 1.16, Kh = K, zoH = 6 / (4 * Kh * muH);   // frottement maximal : μ haut, K haut
  proche(r.base.pwf, muH * 9 * Kh * zoH * (1 - Math.exp(-r.g.hc / zoH)), 1e-9, "pwf cas 2");
  proche(r.ppf, r.loc.Cpf * r.base.phf, 1e-12, "ppf = Cpf·phf"); proche(r.s, Math.PI * 6 / 16, 1e-12, "s");
  proche(r.uniforme.phfu, r.base.phf * (1 + 0.5 * r.loc.Cpf), 1e-12, "(5.42)");
  assert.equal(r.Cb, 1);
  assert.ok(r.tremie.raide);
  // continuité : pv au sommet de la trémie = pvft
  const t = r.tremie; proche(pvTremie(t.hh, t.hh, 9, t.nF, r.pvft), r.pvft, 1e-12, "continuité remplissage"); proche(pvTremie(t.hh, t.hh, 9, t.nE, r.pvft), r.pvft, 1e-12, "continuité vidange");
  assert.ok(t.pneMax > t.pnfMax * 0.9, "pressions de vidange du même ordre que celles de remplissage");
});

test("trémie : critère raide / peu raide (6.1) et continuité des pressions à la limite", () => {
  const r = calculerSilo({ ...base, beta: 30 });
  const lim = Math.atan(r.tremie.limite) * 180 / Math.PI;
  const a = calculerSilo({ ...base, beta: lim - 0.05 }).tremie, b = calculerSilo({ ...base, beta: lim + 0.05 }).tremie;
  assert.ok(a.raide && !b.raide, "bascule à β limite");
  proche(a.Ff, b.Ff, 5e-3, "Ff continu à la limite"); proche(a.nF, b.nF, 5e-3, "n continu");
  proche(b.muhEff, (1 - b.K) / (2 * Math.tan(b.beta * Math.PI / 180)), 1e-12, "(6.26)");
  // peu raide : vidange = remplissage
  assert.equal(b.Fe, b.Ff);
  // cas limite n → 1 de (6.7)
  proche(pvTremie(0.5, 1, 9, 1, 3), 9 * (-0.5 * Math.log(0.5)) + 1.5, 1e-12, "n = 1");
});

test("Walker (6.21) : cas simple recalculé à la main", () => {
  const phi = 30, muh = 0.3, beta = 30, pw = Math.atan(muh), eps = pw + Math.asin(Math.sin(pw) / Math.sin(phi * Math.PI / 180));
  const att = (1 + 0.5 * Math.cos(eps)) / (1 - 0.5 * Math.cos(2 * beta * Math.PI / 180 + eps));
  proche(Fvidange(phi, muh, beta), att, 1e-12, "Fe");
  assert.ok(Fvidange(phi, 0.01, 10) > 0.9, "frottement quasi nul : Fe voisin de la pression hydrostatique");
});

test("fond plat : silo élancé pv = pvft ; trapu : (6.13)", () => {
  const e = calculerSilo({ ...base, tremie: "plat" });
  proche(e.fond.pv, e.pvft, 1e-12, "(6.12)");
  const t = calculerSilo({ ...base, tremie: "plat", hv: 6, dia: 10 });
  assert.equal(t.classe, "trapu"); assert.ok(t.fond.pv >= t.fond.pvb - 1e-9 && t.fond.dpsq !== undefined);
  const dpsq = 9 * t.g.htp - pressionsParoi(t.g.ho, t.g, t.J3, 34, false).pvf;                               // (6.14), (6.15)
  proche(t.fond.pv, t.fond.pvb + dpsq * (2 - t.g.hc / 10) / (2 - t.g.htp / 10), 1e-12, "(6.13) à la main");
});

test("classe 1 : valeurs moyennes, pas de charge localisée, Cb = 1,3 ; classe 2 plus forte sur la paroi", () => {
  const c1 = calculerSilo({ ...base, aac: 1 }), c2 = calculerSilo(base);
  assert.equal(c1.loc.Cpf, 0); assert.equal(c1.Cb, 1.3);
  proche(c1.fv.Ch, 1.15 + 1.5 * (1 + 0.4 * 0.3 / 6) * 0.5, 1e-12, "Ch classe 1");
  assert.ok(c2.base.phf > c1.base.phf, "K haut, μ bas : pression de paroi plus forte en classe 2");
});

test("matériau cohésif en silo élancé, clinker : Cb = 1,2 (classes 2 et 3), 1,6 (classe 1)", () => {
  assert.equal(calculerSilo({ ...base, cohesif: true }).Cb, 1.2);
  assert.equal(calculerSilo({ ...base, cohesif: true, aac: 1 }).Cb, 1.6);
  assert.equal(calculerSilo({ ...base, matId: "clinker-ciment" }).Cb, 1.2);
});

test("silo rectangulaire, farine, trémie pyramidale : S = 1 + b/a pour rectangle, alertes", () => {
  const r = calculerSilo({ ...base, matId: "farine", forme: "rectangulaire", a: 4, b: 6, hv: 12, tremie: "pyramidale", construction: "epaisse", epaisseur: 200, vitesseMontee: 12 });
  assert.equal(r.tremie.S, 2); assert.ok(r.uniforme === null, "pas d'augmentation (5.2.3) pour non circulaire");
  proche(r.ppfnc, 0.36 * r.ppf, 1e-12, "(5.17)");
  assert.ok(r.avert.some(x => x.includes("fluidiser")), "alerte fluidisation"); assert.ok(r.notes.some(x => x.includes("explosion")));
  assert.equal(r.g.dc, 4);
});

test("pet food : granulés, paroi D2 acier, silo de 5 m — résultats cohérents et alerte d'essai", () => {
  const r = calculerSilo({ ...base, matId: "aliment-granules", dia: 5, hv: 12, paroi: 1, aac: 2 });
  assert.ok(r.notes.some(x => x.includes("Pet food")));
  assert.ok(r.base.phf > 0 && r.base.phf < 8 * r.g.hc, "pression inférieure à la pression hydrostatique");
  assert.ok(r.poids > 0);
});

test("erreurs d'entrée", () => {
  assert.ok(calculerSilo({ ...base, dia: -1 }).erreur);
  assert.ok(calculerSilo({ ...base, beta: 90 }).erreur);
  assert.ok(calculerSilo({ ...base, hv: 1, dia: 8, tremie: "plat" }).erreur, "hc/dc ≤ 0,4 : silo de retenue");
  assert.ok(calculerSilo({ ...base, matId: "x" }).erreur);
});

import { produitPerso, PERSO_DEFAUT } from "../lib/ec3/silo.js";
test("produit personnalisé : mêmes calculs qu'un produit du tableau E.1 de mêmes valeurs ; erreurs de saisie", () => {
  const ble = matSilo("ble"), p = produitPerso({ gu: ble.gu, phir: ble.phir, phii: ble.phii, K: ble.K, mu: ble.mu[1], aK: ble.aK, amu: ble.amu, aphi: ble.aphi, Cop: ble.Cop });
  const d = { forme: "circulaire", dia: 6, hv: 15, ef: 0, eo: 0, aac: 2, paroi: 1, vidange: "gravite", construction: "mince", tremie: "plat", cohesif: false };
  const a = calculerSilo({ ...d, matId: "ble" }), b = calculerSilo({ ...d, mat: p.mat, matId: "perso" });
  assert.ok(Math.abs(a.base.phf - b.base.phf) < 1e-9 && Math.abs(a.pvft - b.pvft) < 1e-9);
  assert.match(produitPerso({ ...PERSO_DEFAUT, K: 3 }).erreur, /K/);
  assert.match(calculerSilo({ ...d, matId: "perso", erreurProduit: "x" }).erreur, /x/);
});
