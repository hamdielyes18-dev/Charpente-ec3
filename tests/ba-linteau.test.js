import { test } from "node:test";
import assert from "node:assert/strict";
import { calculerLinteau, chargesLinteau } from "../lib/ba/linteau.js";

const base = { Lo: 2, a: 0.2, b: 200, h: 250, gMac: 2.7, hm: 2.5, voute: true, Gp: 10, Qp: 5, hp: 2.6,
  fck: 25, fyk: 500, c: 25, phi: 12, phiT: 6, fd: 2 };

test("linteau : portée de calcul et effet de voûte (triangle, plancher au-dessus reporté)", () => {
  const r = calculerLinteau(base);
  assert.ok(!r.erreur, r.erreur);
  assert.ok(Math.abs(r.leff - 2.2) < 1e-12);                     // a_i = min(125 ; 100) mm
  const ht = 2.2 * Math.sqrt(3) / 2;
  assert.ok(r.ch.triangle && !r.ch.plancher);
  assert.ok(Math.abs(r.ch.pG - 2.7 * ht) < 1e-9);
  const M = 1.35 * 1.25 * 2.2 ** 2 / 8 + 1.35 * 2.7 * ht * 2.2 ** 2 / 12;
  const V = 1.35 * 1.25 * 2.2 / 2 + 1.35 * 2.7 * ht * 2.2 / 4;
  assert.ok(Math.abs(r.MEd - M) < 1e-9 && Math.abs(r.VEd - V) < 1e-9);
  assert.ok(Math.abs(r.sigmaApp - V * 1e3 / (200 * 200)) < 1e-12);
  assert.ok(r.AsProv >= r.AsReq && r.ok);
});

test("linteau : plancher dans le triangle, mur bas, sans voûte", () => {
  const dans = chargesLinteau({ leff: 2.2, b: 200, h: 250, gMac: 2.7, hm: 2.5, voute: true, Gp: 10, Qp: 5, hp: 1.0 });
  assert.ok(dans.triangle && dans.plancher && Math.abs(dans.wG - 11.25) < 1e-12 && dans.wQ === 5);
  const bas = chargesLinteau({ leff: 2.2, b: 200, h: 250, gMac: 2.7, hm: 1.0, voute: true, Gp: 10, Qp: 5, hp: 1.0 });
  assert.ok(!bas.triangle && bas.pG === 0 && Math.abs(bas.wG - (1.25 + 2.7 + 10)) < 1e-12);
  const sans = chargesLinteau({ leff: 2.2, b: 200, h: 250, gMac: 2.7, hm: 2.5, voute: false, Gp: 10, Qp: 5, hp: 2.6 });
  assert.ok(Math.abs(sans.wG - (1.25 + 2.7 * 2.5 + 10)) < 1e-12 && sans.wQ === 5);
});

test("linteau : poutre-cloison refusée, cadres et flexion cohérents", () => {
  assert.ok(calculerLinteau({ ...base, Lo: 0.9, h: 400 }).erreur);
  const r = calculerLinteau({ ...base, voute: false, Lo: 3 });
  assert.ok(!r.erreur, r.erreur);
  assert.ok(r.VRds >= r.VEd - 1e-9 || r.s === 50);
  assert.ok(r.s <= r.sMax + 1e-9);
  // équilibre de la section : A_s·f_yd = 0,8·x·b·f_cd
  assert.ok(Math.abs(r.f.As * r.ac.fyd - 0.8 * r.f.alpha * r.dU * 200 * r.bet.fcd) / (r.f.As * r.ac.fyd) < 1e-6);
});
