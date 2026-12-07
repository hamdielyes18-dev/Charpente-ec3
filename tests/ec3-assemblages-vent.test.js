// Tests : vent par zones (EN 1991-1-4 §7.2), attache par doubles cornières, pied de poteau articulé (EN 1993-1-8).
import { test } from "node:test";
import assert from "node:assert/strict";
import { calculerVentZones, cpeMurs, cpi } from "../lib/ec3/ventZones.js";
import { calculerDoublesCornieres } from "../lib/ec3/doublesCornieres.js";
import { calculerPiedPoteau, aireEfficace } from "../lib/ec3/piedPoteau.js";
import { PROFILS } from "../lib/ec3/profils.js";

const proche = (x, y, tol = 1e-9) => assert.ok(Math.abs(x - y) <= tol * Math.max(1, Math.abs(y)), `${x} ≠ ${y}`);

test("vent : tableau 7.1 interpolé et zones des parois", () => {
  assert.deepEqual(cpeMurs(1), { A: -1.2, B: -0.8, C: -0.5, D: 0.8, E: -0.5 });
  proche(cpeMurs(0.1).D, 0.7); proche(cpeMurs(0.625).D, 0.75); proche(cpeMurs(3).E, -0.6);
  const r = calculerVentZones({ b: 30, d: 20, h: 8, qp: 0.7, toiture: "deux", pente: 10 });
  const c0 = r.cas[0];
  proche(c0.e, 16);                                          // e = min(b ; 2h)
  const prof = c0.murs.filter(l => "ABC".includes(l.z)).map(l => +l.dim.match(/[\d,]+/)[0].replace(",", "."));
  assert.deepEqual(prof, [3.2, 12.8, 4]);                    // e/5, 4e/5, d − e
  proche(c0.murs.find(l => l.z === "D").we[0], 0.7 * c0.murs.find(l => l.z === "D").cpe[0]);
});

test("vent : toitures (tableaux 7.2, 7.4a, 7.4b, 7.3a) et pression intérieure", () => {
  const t = calculerVentZones({ b: 30, d: 20, h: 6, qp: 1, toiture: "terrasse" });
  assert.deepEqual(t.cas[0].toit.map(l => l.z), ["F", "G", "H", "I"]);
  proche(t.cas[0].toit[0].cpe[0], -1.8);
  const d15 = calculerVentZones({ b: 30, d: 20, h: 8, qp: 1, toiture: "deux", pente: 15 }).cas;
  const T = Object.fromEntries(d15[0].toit.map(l => [l.z, l.cpe]));
  assert.deepEqual(T.F, [-0.9, 0.2]); assert.deepEqual(T.J, [-1.0, 0]);
  const T90 = Object.fromEntries(d15[1].toit.map(l => [l.z, l.cpe[0]]));
  proche(T90.G, -1.3); proche(T90.H, -0.6);
  // 22,5° : interpolation entre 15° et 30° (F : −0,9 → −0,5)
  const d22 = calculerVentZones({ b: 30, d: 20, h: 8, qp: 1, toiture: "deux", pente: 22.5 }).cas[0].toit.find(l => l.z === "F");
  proche(d22.cpe[0], -0.7); proche(d22.cpe[1], 0.45);
  // pente < 5° : toiture-terrasse
  assert.equal(calculerVentZones({ b: 30, d: 20, h: 8, qp: 1, toiture: "deux", pente: 3 }).typeToit, "terrasse");
  const u = calculerVentZones({ b: 30, d: 20, h: 8, qp: 1, toiture: "un", pente: 5 });
  assert.equal(u.cas.length, 3);
  proche(u.cas[1].toit.find(l => l.z === "G").cpe[0], -2.5);   // θ = 180°
  assert.deepEqual(cpi("aucune"), [0.2, -0.3]);
  proche(cpi("D", 0.8, 3)[0], 0.72); proche(cpi("D", 0.8, 2)[0], 0.6); proche(cpi("D", 0.8, 2.5)[0], 0.66);
  // net : q_p(c_pe − c_pi) le plus défavorable
  const l = d15[0].murs.find(x => x.z === "D");
  proche(l.wnetMax, l.cpe[0] + 0.3);
});

test("doubles cornières : effort du boulon le plus sollicité et résistances", () => {
  const r = calculerDoublesCornieres({ V: 80, solive: "IPE 270", support: "poutre", tSupport: 10.2, a: 80, t: 8, n: 3, p1: 70, e1: 35, e2: 35,
    dB: 16, classe: "8.8", fy: 235, fu: 360 });
  assert.ok(!r.erreur, r.erreur);
  proche(r.Lc, 210); proche(r.z, 45);
  proche(r.FsEd, Math.hypot(80 / 3, 80 * 45 * 70 / (2 * 70 * 70)));
  proche(r.Fv, 0.6 * 800 * 157 / 1.25 / 1e3);
  // cornière côté solive : α_b = min(35/54 ; 70/54 − 0,25 ; 800/360 ; 1), k1 = min(2,8·35/18 − 1,7 ; 2,5)
  const ab = Math.min(35 / 54, 70 / 54 - 0.25, 1), k1 = Math.min(2.8 * 35 / 18 - 1.7, 2.5);
  proche(r.bCor.F, k1 * ab * 360 * 16 * 8 / 1.25 / 1e3);
  proche(r.VplG, 2 * 210 * 8 * 235 / Math.sqrt(3) / 1e3);
  proche(r.Vbloc, 2 * (0.5 * 360 * 8 * (35 - 9) / 1.25 + 235 * 8 * (210 - 35 - 2.5 * 18) / Math.sqrt(3)) / 1e3);
  assert.ok(r.ok);
  // une seule file de 1 boulon : pas de moment de groupe
  const u = calculerDoublesCornieres({ V: 20, solive: "IPE 200", tSupport: 8, a: 70, t: 7, n: 1, p1: 0, e1: 40, e2: 30, dB: 16, classe: "8.8", fy: 235, fu: 360 });
  proche(u.FsEd, 20);
  assert.ok(calculerDoublesCornieres({ V: 20, solive: "IPE 200", tSupport: 8, a: 70, t: 7, n: 1, p1: 0, e1: 40, e2: 60, dB: 16, classe: "8.8", fy: 235, fu: 360 }).erreur);
});

test("pied de poteau : aire efficace (tronçons en T), soulèvement, tranchant", () => {
  const p = PROFILS.find(q => q.n === "IPE 400");
  const c = 53.1;
  // sans recouvrement : semelles (largeur limitée à b_p, débord limité à (l_p − h)/2) + âme entre les semelles
  const attendu = 2 * Math.min(p.b + 2 * c, 260) * (Math.min(c, 40) + p.tf + c) + (p.h - 2 * p.tf - 2 * c) * (p.tw + 2 * c);
  proche(aireEfficace(p, c, 260, 480, 0.5), attendu, 2e-3);
  const r = calculerPiedPoteau({ profil: "IPE 400", fy: 235, NcEd: 300, NtEd: 40, VEd: 45, NcV: 0, bp: 260, lp: 480, tp: 20, fck: 25, kj: 1,
    nTiges: 2, dT: 24, classeT: "4.6", s: 120, pT: 0, aw: 5 });
  assert.ok(!r.erreur, r.erreur);
  proche(r.fjd, 2 / 3 * 25 / 1.5);
  proche(r.c, 20 * Math.sqrt(235 / (3 * r.fjd)));
  proche(r.m, 60 - 8.6 / 2 - 0.8 * 5 * Math.SQRT2);
  proche(r.FtRd, 0.9 * 400 * 353 / 1.25 / 1e3);
  proche(r.FvbRd, (0.44 - 0.0003 * 240) * 400 * 353 / 1.25 / 1e3);
  proche(r.NtRd, 2 * Math.min(r.FT12, r.FtRd, r.Fwt));
  proche(r.FfRd, 0);                                           // soulèvement : pas de frottement
  const s = calculerPiedPoteau({ profil: "IPE 400", fy: 235, NcEd: 300, NtEd: 0, VEd: 45, NcV: 200, bp: 260, lp: 480, tp: 20, fck: 25, kj: 1,
    nTiges: 2, dT: 24, classeT: "4.6", s: 120, aw: 5 });
  proche(s.VRd, 0.2 * 200 + 2 * s.FvbRd);
  assert.ok(calculerPiedPoteau({ ...s, profil: "IPE 400", classeT: "4.6", dT: 24, nTiges: 2, s: 20 }).erreur);
});

test("profilés ATM : caractéristiques calculées contre les catalogues EN 10219 et EN 10056", async () => {
  const { PROFILS_ATM } = await import("../lib/ec3/profilsATM.js");
  const f = n => PROFILS_ATM.find(p => p.n === n);
  const t = f("Tube □ 100 × 100 × 4");
  proche(t.A / 100, 14.95, 2e-3); proche(t.Iy / 1e4, 226, 3e-3); proche(t.Wply / 1e3, 53.3, 3e-3); proche(t.m, 11.7, 5e-3);
  const r = f("Tube ▭ 120 × 60 × 4");
  proche(r.A / 100, 13.35, 2e-3); proche(r.Iy / 1e4, 241, 3e-3);
  const c = f("Tube Ø88,9 × 4");
  proche(c.A, Math.PI * (88.9 ** 2 - 80.9 ** 2) / 4); proche(c.Iy / 1e4, 96.3, 2e-3);
  const l = f("L 80 × 80 × 8");
  proche(l.A / 100, 12.3, 5e-3); proche(l.Iy / 1e4, 72.2, 5e-3); proche(l.e, 22.6, 5e-3); proche(l.Iv / 1e4, 29.9, 5e-3);
  assert.equal(PROFILS_ATM.length, 94);
});
