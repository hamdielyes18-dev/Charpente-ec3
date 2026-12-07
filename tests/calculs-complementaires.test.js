// Vérifications ajoutées aux modules de charpente métallique et bois : contrôles à la main.
import { test } from "node:test";
import assert from "node:assert/strict";
import { calculerAssemblage, diametreMoyen } from "../lib/ec3/assemblage.js";
import { calculerPoutre } from "../lib/ec3/poutre.js";
import { IPE } from "../lib/ec3/profils.js";
import { calculerPoteauBois } from "../lib/bois/poteau.js";
import { calculerPoutreBois } from "../lib/bois/poutre.js";

const proche = (a, b, tol = 1e-3) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a} ≠ ${b}`);
const BASE = { d: 16, classe: "8.8", m: 2, n: 4, e1: 40, t: 10, fu: 360, V: 120, N: 0 };

test("assemblage : pince e2 (k1) et entraxe p1 (αb) dans la pression diamétrale, tableau 3.4", () => {
  const d0 = 18;
  const r = calculerAssemblage({ ...BASE, e2: 30, p1: 50 });
  assert.equal(r.k1, 2.5);
  const r2 = calculerAssemblage({ ...BASE, e2: 25, p1: 50 });
  proche(r2.k1, 2.8 * 25 / d0 - 1.7, 1e-12);
  proche(r2.alphaB, Math.min(40 / 54, 50 / 54 - 0.25), 1e-12);   // p1 déterminant : 0,676
  proche(r2.Fb, r2.k1 * r2.alphaB * 360 * 16 * 10 / 1.25 / 1000, 1e-12);
  // sans e2 ni p1 : résultat inchangé par rapport à l'ancienne version
  const r0 = calculerAssemblage(BASE);
  proche(r0.Fb, 2.5 * (40 / 54) * 360 * 16 * 10 / 1.25 / 1000, 1e-12);
  // un seul boulon : p1 ignoré
  assert.equal(calculerAssemblage({ ...BASE, n: 1, p1: 20 }).alphaDp, Infinity);
});

test("assemblage : pinces minimales du tableau 3.3", () => {
  const r = calculerAssemblage({ ...BASE, e1: 20, e2: 30, p1: 35 });   // 1,2·18 = 21,6 ; 2,2·18 = 39,6
  assert.deepEqual(r.alertes.map(a => a.s), ["e_1", "p_1"]);
  assert.equal(r.ok, false);
});

test("assemblage : poinçonnement B_p,Rd = 0,6·π·d_m·t_p·f_u/γ_M2", () => {
  const s = 24, dm = (s + s / Math.cos(Math.PI / 6)) / 2;           // M16 : 25,86 mm
  proche(diametreMoyen(24), dm, 1e-12);
  const r = calculerAssemblage({ ...BASE, N: 200 });
  proche(r.Bp, 0.6 * Math.PI * dm * 10 * 360 / 1.25 / 1000, 1e-12);
  const v = r.verifs.find(x => x.cle === "poinconnement");
  proche(v.taux, 50 / r.Bp, 1e-12);
  assert.ok(!calculerAssemblage(BASE).verifs.some(x => x.cle === "poinconnement"));
});

test("poutre acier : interaction flexion – effort tranchant §6.2.8 (éq. 6.30)", () => {
  const p = IPE.find(x => x.n === "IPE 300");
  // Charge forte sur 6 m : V_Ed > V_pl,Rd aux appuis → ρ = 1 (borné), M_V,Rd = (W_pl − A_w²/(4t_w))·f_y
  const r = calculerPoutre({ profil: p, fy: 235, L: 6, gk: 150, qk: 150, limFleche: 250, charges: [] });
  const hw = p.h - 2 * p.tf - 2 * p.r, Aw = hw * p.tw;
  assert.ok(r.mv.reduit);
  const V = r.mv.VEd, rho = Math.min((2 * V / r.VplRd - 1) ** 2, 1);
  proche(r.mv.rho, rho, 1e-12);
  proche(r.mv.MVRd, Math.min((p.Wpl * 1e3 - rho * Aw * Aw / (4 * p.tw)) * 235 / 1e6, r.MRd), 1e-12);
  assert.ok(r.verifs.some(v => v.cle === "mv"));
  // Charge modérée : V_Ed ≤ 0,5 V_pl,Rd partout → pas de ligne, M_c,Rd inchangé
  const f = calculerPoutre({ profil: p, fy: 235, L: 6, gk: 5, qk: 5, limFleche: 250, charges: [] });
  assert.equal(f.mv.reduit, false);
  assert.ok(!f.verifs.some(v => v.cle === "mv"));
});

test("poteau bois : flexion déviée composée (6.19), (6.20), (6.23), (6.24) et cisaillement", () => {
  const base = { classe: "C24", b: 150, h: 200, Lcry: 3, Lcrz: 3, NG: 20, NQ: 30, MG: 0, MQ: 4, typeQ: "A", sc: 1 };
  const sans = calculerPoteauBois(base), avec = calculerPoteauBois({ ...base, MzQ: 2, VQ: 5 });
  const e = avec.elu[1];
  const Wz = 200 * 150 * 150 / 6;
  proche(e.smz, 1.5 * 2 * 1e6 / Wz, 1e-12);
  const y = e.sm / e.fmd, z = e.smz / e.fmzd;
  proche(e.taux.section, (e.sc0 / e.fc0d) ** 2 + Math.max(y + 0.7 * z, 0.7 * y + z), 1e-12);
  proche(e.taux.flambY, e.sc0 / (avec.fy.kc * e.fc0d) + y + 0.7 * z, 1e-12);
  proche(e.taux.flambZ, e.sc0 / (avec.fz.kc * e.fc0d) + 0.7 * y + z, 1e-12);
  proche(e.tau, 1.5 * 7.5e3 / (0.67 * 150 * 200), 1e-12);
  assert.ok(avec.verifs.some(v => v.cle === "cisaillement"));
  // sans moment autour de z : taux inchangés
  for (const k of ["section", "flambY", "flambZ"]) proche(calculerPoteauBois({ ...base, MzQ: 0 }).elu[1].taux[k], sans.elu[1].taux[k], 1e-12);
  assert.ok(!sans.verifs.some(v => v.cle === "cisaillement"));
});

test("poutre bois : entaille sur appui §6.5.2 (k_v, éq. 6.62)", () => {
  const base = { classe: "C24", b: 75, h: 200, L: 4, G: 0.5, Q: 1, typeQ: "A", sc: 1 };
  const r = calculerPoutreBois({ ...base, hef: 150, xEnt: 50 });
  const a = 0.75, kv = 5 / (Math.sqrt(200) * (Math.sqrt(a * (1 - a)) + 0.8 * 50 / 200 * Math.sqrt(1 / a - a * a)));
  proche(r.ent.kv, Math.min(kv, 1), 1e-12);
  const e = r.elu[1];
  proche(e.tauEnt, 1.5 * e.Vz * 1e3 / (0.67 * 75 * 150), 1e-12);
  const v = r.verifs.find(x => x.cle === "entaille");
  proche(v.taux, e.tauEnt / (r.ent.kv * e.fvd), 1e-12);
  assert.ok(!calculerPoutreBois(base).verifs.some(x => x.cle === "entaille"));
  assert.ok(calculerPoutreBois({ ...base, hef: 250 }).erreur);
});

test("poutre bois : fréquence propre de la solive §7.3.3 (éq. 7.5)", () => {
  const base = { classe: "C24", b: 75, h: 225, L: 4, G: 0.5, Q: 0.75, typeQ: "A", sc: 1, plancher: true };
  const r = calculerPoutreBois(base);
  const I = 75 * 225 ** 3 / 12, EI = 11000 * I * 1e-6, m = r.Gt * 1000 / 9.81;
  proche(r.vib.f1, Math.PI / (2 * 16) * Math.sqrt(EI / m), 1e-12);
  const v = r.verifs.find(x => x.cle === "vibration");
  proche(v.taux, 8 / r.vib.f1, 1e-12);
  assert.ok(r.vib.f1 > 8);
  assert.equal(calculerPoutreBois({ ...base, plancher: false }).vib, null);
});
