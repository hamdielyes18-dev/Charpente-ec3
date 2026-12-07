// Tests des modules BA de priorité 3 : fluage-retrait, résistance au feu, pieu foré, réservoir, voile à ouvertures.
import { test } from "node:test";
import assert from "node:assert/strict";
import { calculerFluageRetrait, retrait, fluage, kh } from "../lib/ba/fluage.js";
import { calculerFeu, aPoutre } from "../lib/ba/feu.js";
import { calculerPieu, diametreCalcul, armaturesMinPieu } from "../lib/ba/pieu.js";
import { calculerReservoir, wLimite, GAMMA_W } from "../lib/ba/reservoir.js";
import { calculerVoileOuvertures, trumeaux } from "../lib/ba/voileOuvertures.js";

const proche = (x, y, tol = 1e-9) => assert.ok(Math.abs(x - y) <= tol * Math.max(1, Math.abs(y)), `${x} ≠ ${y}`);

test("retrait de dessiccation : ε_cd,0 retrouve le tableau 3.2 (ciment N)", () => {
  // Tableau 3.2 (‰) : C20/25 RH 60 → 0,49 ; C40/50 RH 80 → 0,24 ; C60/75 RH 20 → 0,38 ; C20/25 RH 20 → 0,62
  for (const [fck, RH, v] of [[20, 60, 0.49], [40, 80, 0.24], [60, 20, 0.38], [20, 20, 0.62], [80, 40, 0.28]])
    assert.ok(Math.abs(retrait({ fck, RH, h0: 100, ts: 7, t: 1e9 }).ecd0 * 1e3 - v) < 0.006, `fck ${fck} RH ${RH}`);
  assert.equal(retrait({ fck: 20, RH: 100, h0: 100, ts: 7, t: 1e9 }).ecd0, 0);
  proche(kh(150), 0.925); proche(kh(400), 0.725); assert.equal(kh(50), 1); assert.equal(kh(800), 0.7);
});

test("fluage : φ(∞, 28) calculé à la main (C30/37, h0 = 200 mm, RH 50 %, ciment N)", () => {
  const f = fluage({ fck: 30, RH: 50, h0: 200, t0: 28, t: 1e12 });
  const fcm = 38, a1 = (35 / fcm) ** 0.7, a2 = (35 / fcm) ** 0.2;
  const phiRH = (1 + 0.5 / (0.1 * 200 ** (1 / 3)) * a1) * a2;
  const phi0 = phiRH * 16.8 / Math.sqrt(fcm) / (0.1 + 28 ** 0.2);
  proche(f.phi0, phi0, 1e-12);
  proche(f.phi, phi0, 1e-3);                                 // β_c → 1 à temps infini
  assert.ok(f.phi > 2.2 && f.phi < 2.5);                     // ordre de grandeur de la figure 3.1
  // ciment R : t0 corrigé plus grand, fluage plus faible
  assert.ok(fluage({ fck: 30, RH: 50, h0: 200, t0: 7, t: 1e5, ciment: "R" }).phi < fluage({ fck: 30, RH: 50, h0: 200, t0: 7, t: 1e5, ciment: "S" }).phi);
});

test("fluage-retrait : h0, fluage non linéaire et module effectif", () => {
  const r = calculerFluageRetrait({ fck: 30, RH: 60, Ac: 300 * 500, u: 1600, t0: 28, ts: 7, t: 25550, sigmaC: 12 });
  assert.ok(!r.erreur, r.erreur);
  proche(r.h0, 187.5);
  assert.equal(r.nonLineaire, false);
  proche(r.EcEff, r.Ecm / (1 + r.phiNl));
  const nl = calculerFluageRetrait({ fck: 30, RH: 60, Ac: 300 * 500, u: 1600, t0: 28, ts: 7, t: 25550, sigmaC: 18 });
  proche(nl.phiNl, nl.fl.phi * Math.exp(1.5 * (0.6 - 0.45)));
  proche(r.re.ecs, r.re.ecd + r.re.eca);
  assert.ok(calculerFluageRetrait({ fck: 30, RH: 60, Ac: 1, u: 1, t0: 28, ts: 7, t: 20 }).erreur);
});

test("feu : poutres et dalles (tableaux 5.5 et 5.8), poteau méthode A (5.7)", () => {
  proche(aPoutre(60, 160), 35); proche(aPoutre(60, 250), 27.5); assert.equal(aPoutre(90, 120), null);
  const p = calculerFeu({ type: "poutre", b: 250, bw: 250, a: 40 });
  assert.equal(p.R, 60);                                      // R90 exigerait a(250) = 42,5 mm > 40 mm
  const d = calculerFeu({ type: "dalle", h: 120, a: 30, sens: "un" });
  assert.equal(d.R, 90);
  const c = calculerFeu({ type: "poteau", b: 400, h: 400, a: 40, l0fi: 3, As: 2512, fck: 30, fyk: 500, NEdfi: 1000, NRd: 4000, nBarres: 8 });
  const omega = 2512 * 500 / 1.15 / (160000 * 30 / 1.5), mu = 0.25;
  const somme = 83 * (1 - mu * (1 + omega) / (0.85 + omega)) + 1.6 * 10 + 9.6 * 2 + 0.09 * 400 + 12;
  proche(c.R, 120 * (somme / 120) ** 1.8, 1e-12);
  assert.equal(c.horsDomaine, false);
  assert.equal(calculerFeu({ ...c, type: "poteau", a: 20 }).horsDomaine, true);
});

test("pieu foré : portance par couches et résistance du fût", () => {
  assert.equal(diametreCalcul(300, false), 280); assert.equal(diametreCalcul(600, false), 570);
  assert.equal(diametreCalcul(1200, false), 1150); assert.equal(diametreCalcul(600, true), 600);
  proche(armaturesMinPieu(0.3e6), 1500); assert.equal(armaturesMinPieu(0.8e6), 2500); proche(armaturesMinPieu(2e6), 5000);
  const r = calculerPieu({ D: 600, couches: [{ nom: "a", e: 5, qs: 40 }, { nom: "b", e: 6, qs: 80 }], qb: 3000, NEd: 1200, fck: 25, nBarres: 8, phi: 16 });
  proche(r.Rs, Math.PI * 0.6 * (5 * 40 + 6 * 80));
  proche(r.Rb, 3000 * Math.PI * 0.09);
  proche(r.Rcd, (r.Rb + r.Rs) / (1.15 * 1.1) / 1.1);
  proche(r.NRd, (Math.PI * 570 ** 2 / 4 * 25 / 1.65 + r.As * 500 / 1.15) / 1e3);
  assert.ok(r.ok);
});

test("réservoir : traction annulaire γ_w·z·R, moment d'encastrement de Timoshenko, w_lim", () => {
  proche(wLimite(1, 5000, 250), 0.2 - 0.15 * 15 / 30); assert.equal(wLimite(0, 1, 1), 0.3);
  const r = calculerReservoir({ R: 5, H: 5, t: 250, fck: 30, c: 40, phi: 12, phiV: 12, classe: 1 });
  assert.ok(!r.erreur, r.erreur);
  proche(r.bandes[0].N, GAMMA_W * 5 * 5);
  for (const b of r.bandes) assert.ok(b.wk <= r.wlim + 1e-12 && b.Aface >= b.AeluFace);
  const Rm = 5.125, t = 0.25, beta = (3 * 0.96 / (Rm * Rm * t * t)) ** 0.25;
  proche(r.vertical.M0, (1 - 1 / (beta * 5)) * 10 * Rm * 5 * t / Math.sqrt(12 * 0.96));
  assert.ok(r.ok);
});

test("voile à ouvertures : trumeaux, partage de l'effort au prorata des raideurs", () => {
  const T = trumeaux(8, [{ x: 5, l: 1 }, { x: 2, l: 1.2 }]);
  assert.deepEqual(T.map(t => +t.l.toFixed(6)), [2, 1.8, 2]);
  const r = calculerVoileOuvertures({ L: 8, t: 200, hs: 3, ho: 2.2, ouvertures: [{ x: 2, l: 1.2 }, { x: 5, l: 1 }], q: 150, qMin: 80, F: 300,
    fck: 25, fyk: 500, c: 25, phiV: 10, phiH: 8, phiB: 12 });
  assert.ok(!r.erreur, r.erreur);
  proche(r.trumeaux.reduce((s, t) => s + t.V, 0), 300);
  proche(r.trumeaux[0].V, r.trumeaux[2].V);                  // trumeaux de même largeur
  assert.ok(r.trumeaux[1].V < r.trumeaux[0].V);
  proche(r.trumeaux[0].M, r.trumeaux[0].V * 2.2 / 2);
  // charge verticale : somme des largeurs d'influence = longueur du voile
  proche(r.trumeaux.reduce((s, t) => s + t.linfl, 0), 8);
  assert.ok(calculerVoileOuvertures({ ...r, ouvertures: [{ x: 2, l: 2 }, { x: 3, l: 1 }], fyk: 500, c: 25, phiV: 10, phiH: 8, phiB: 12, fck: 25 }).erreur);
});
