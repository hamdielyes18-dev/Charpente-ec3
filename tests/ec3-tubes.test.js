// Tests : tubes ATM dans les modules Poutre et Poteau (sections creuses, EN 1993-1-1).
import { test } from "node:test";
import assert from "node:assert/strict";
import { TUBES, classesTube, aireCisaillementTube, avecFabrication } from "../lib/ec3/tubes.js";
import { calculerPoteau } from "../lib/ec3/poteau.js";
import { calculerPoutre } from "../lib/ec3/poutre.js";

const proche = (x, y, tol = 1e-9) => assert.ok(Math.abs(x - y) <= tol * Math.max(1, Math.abs(y)), `${x} ≠ ${y}`);
const T = n => TUBES.find(p => p.n === n);
const chi = (lam, a) => { const f = 0.5 * (1 + a * (lam - 0.2) + lam * lam); return lam <= 0.2 ? 1 : Math.min(1, 1 / (f + Math.sqrt(f * f - lam * lam))); };

test("tubes : liste, unités et classes (tableau 5.2)", () => {
  assert.equal(TUBES.length, 41);
  const c = T("Tube □ 100 × 100 × 4");
  proche(c.A, 14.95, 2e-3); proche(c.Iy, 226, 3e-3); assert.equal(c.Iw, 0);
  const k = classesTube(c, 235);
  proche(k.semelle.rapport, (100 - 12) / 4); assert.equal(k.classe, 1);
  const r = T("Tube Ø406 × 5");
  assert.equal(classesTube(r, 235).classe, 3);                      // D/t = 81,2 ≤ 90
  assert.equal(classesTube(r, 355).classe, 4);                      // 90ε² = 59,6
  // rectangulaire en flexion : âme fléchie (72ε / 83ε / 124ε)
  const h = T("Tube ▭ 300 × 100 × 5");
  assert.equal(classesTube(h, 355).ame.classe, 4);                  // compression : 57 > 42ε
  assert.equal(classesTube(h, 355, true).ame.classe, 1);            // flexion : 57 ≤ 72ε = 58,6
  proche(aireCisaillementTube(h), h.A * 100 * 300 / 400);
  proche(aireCisaillementTube(r), 2 * r.A * 100 / Math.PI);
});

test("poteau en tube : flambement courbe c (formé à froid) ou a (fini à chaud)", () => {
  const p = T("Tube □ 100 × 100 × 4");
  const r = calculerPoteau({ profil: p, fy: 235, N: 150, Lcry: 3, Lcrz: 3 });
  const i = Math.sqrt(p.Iy * 1e4 / (p.A * 100)), lam = 3000 / i / 93.9;
  assert.equal(r.cY, "c"); proche(r.lamY, lam); proche(r.chiY, chi(lam, 0.49)); proche(r.chiZ, r.chiY);
  proche(r.NbRd, chi(lam, 0.49) * p.A * 100 * 235 / 1e3);
  const h = calculerPoteau({ profil: avecFabrication(p, "chaud"), fy: 235, N: 150, Lcry: 3, Lcrz: 3 });
  assert.equal(h.cY, "a"); proche(h.chiY, chi(lam, 0.21));
});

test("poteau en tube rectangulaire : interaction N–M (éq. 6.39, 6.40, tableau B.1)", () => {
  const p = T("Tube ▭ 200 × 120 × 5");
  const r = calculerPoteau({ profil: p, fy: 235, N: 200, Lcry: 4, Lcrz: 4,
    moments: { MyTete: 20, MyPied: 0, MzTete: 0, MzPied: 0, LLT: 4, sensibleDeversement: true } });
  assert.ok(!r.erreur, r.erreur);
  const it = r.interaction, A = p.A * 100, n = 200e3 / (A * 235);
  assert.equal(it.sensibleDeversement, false); assert.equal(it.LT.chi, 1);   // section fermée
  proche(it.section.alpha, 1.66 / (1 - 1.13 * n * n));
  const aw = Math.min((A - 2 * 120 * 5) / A, 0.5);
  proche(it.section.MNy, Math.min(p.Wpl * 1e3 * 235 * (1 - n) / (1 - 0.5 * aw), p.Wpl * 1e3 * 235));
  proche(it.kzz, Math.min(1 + (r.lamZ - 0.2) * it.nz, 1 + 0.8 * it.nz) * it.Cmz);
});

test("poutre en tube : W_pl, A_v = A·h/(b + h), déversement négligeable", () => {
  const p = T("Tube ▭ 200 × 100 × 3");
  const r = calculerPoutre({ profil: p, fy: 235, L: 4, gk: 2, qk: 3, limFleche: 300 });
  assert.ok(!r.erreur, r.erreur);
  const q = 1.35 * 2 + 1.5 * 3;
  proche(r.MEd, q * 16 / 8, 1e-6);
  assert.equal(r.classes.classe, 1);                               // b : (100 − 9)/3 = 30,3 ≤ 33
  proche(r.MRd, p.Wpl * 1e3 * 235 / 1e6);
  proche(r.VplRd, p.A * 100 * 200 / 300 * 235 / Math.sqrt(3) / 1e3);
  assert.equal(r.cLT, "d");
  // I_w = 0 : M_cr = C1·π/L·√(E·I_z·G·I_t) ; cas général (éq. 6.56), courbe d
  proche(r.Mcr, 1.132 * Math.PI / 4000 * Math.sqrt(210000 * p.Iz * 1e4 * 81000 * p.It * 1e4), 1e-9);
  proche(r.chi, chi(r.lamLT, 0.76)); assert.ok(r.chi > 0.98);
  proche(r.delta, 5 * 5 * 4 ** 4 / (384 * 2.1e8 * p.Iy * 1e-8) * 1000, 1e-3);
  // S355 : (100 − 9)/3 = 30,3 entre 33ε = 26,8 et 38ε = 30,9 → classe 2
  assert.equal(calculerPoutre({ profil: p, fy: 355, L: 4, gk: 2, qk: 3, limFleche: 300 }).classes.classe, 2);
  // tube rond Ø406 × 5 en S235 : D/t = 81,2 → classe 3, module élastique ; S355 → classe 4, refusé
  const o = T("Tube Ø406 × 5");
  const s = calculerPoutre({ profil: o, fy: 235, L: 8, gk: 2, qk: 3, limFleche: 300 });
  assert.equal(s.classes.classe, 3); proche(s.MRd, o.Wel * 1e3 * 235 / 1e6); assert.ok(s.ame.sansObjet);
  const k = calculerPoutre({ profil: o, fy: 355, L: 8, gk: 0.1, qk: 0, limFleche: 300 });
  assert.ok(k.classe4 && !k.ok);
});
