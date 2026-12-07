// Tests du module Poteau en béton armé (EC2) : domaine d'interaction, second ordre, flexion déviée, calculs à la main.
import { test } from "node:test";
import assert from "node:assert/strict";
import { beton, acier, aireBarres } from "../lib/ba/materiaux.js";
import { momentResistant } from "../lib/ba/section.js";
import { effortsSection, momentResistantN, NRdCentre, disposition, exposantDevie, secondOrdre, calculerPoteauBA } from "../lib/ba/poteau.js";

const proche = (v, ref, tol, msg) => assert.ok(Math.abs(v - ref) <= tol * Math.max(1, Math.abs(ref)), `${msg} : ${v} au lieu de ${ref}`);
const C25 = beton(25), B500 = acier(500);
const AP = { pied: "encastre", tete: "articulee" };
const BASE = { b: 300, h: 300, L: 3.5, appuis: { y: AP, z: AP }, NEd: 1200, MyTete: 30, MyPied: -15, MzTete: 0, MzPied: 0,
  fck: 25, c: 30, phiL: 14, phiT: 8, phiEf: 1 };

test("compression centrée : N_Rd = b·h·f_cd + A_s·(E_s·ε_c3 − f_cd)", () => {
  const As = aireBarres(4, 16);
  proche(NRdCentre(300, 400, As, C25, B500), 300 * 400 * C25.fcd + As * (350 - C25.fcd), 1e-12, "N_Rd");
  // limite du domaine d'interaction pour x → ∞
  const barres = [{ y: 50, A: As / 2 }, { y: 350, A: As / 2 }];
  proche(effortsSection(1e9, 400, 300, barres, C25, B500).N, NRdCentre(300, 400, As, C25, B500), 1e-6, "x → ∞");
  assert.ok(momentResistantN(NRdCentre(300, 400, As, C25, B500) * 1.01, 400, 300, barres, C25, B500).horsDomaine);
});

test("flexion simple (N = 0), aciers tendus seuls : même M_Rd que la section de poutre", () => {
  const As = aireBarres(3, 20);
  const r = momentResistantN(0, 500, 250, [{ y: 450, A: As }], C25, B500);
  const ref = momentResistant(As, 0, 250, 450, 50, C25, B500);
  // moment rapporté au centre de gravité du béton (h/2) ; à N = 0 il est indépendant du point de réduction
  proche(r.MRd, ref.MRd, 1e-6, "M_Rd");
});

test("point du domaine d'interaction calculé à la main (x = 200 mm, 2 × 3HA16)", () => {
  const A = aireBarres(3, 16), H = 400, B = 300, x = 200;
  const e = effortsSection(x, H, B, [{ y: 50, A }, { y: 350, A }], C25, B500);
  const fcd = C25.fcd, a = 0.8 * x;
  const s1 = Math.min(200000 * 3.5e-3 * (x - 50) / x, B500.fyd) - fcd;       // comprimés : ε = 2,625 ‰ → f_yd
  const s2 = -Math.min(200000 * 3.5e-3 * (350 - x) / x, B500.fyd);           // tendus : ε = 2,625 ‰ → f_yd
  proche(e.N, a * B * fcd + A * s1 + A * s2, 1e-12, "N");
  proche(e.M, a * B * fcd * (H / 2 - a / 2) + A * s1 * 150 - A * s2 * 150, 1e-12, "M");
});

test("disposition des barres : 2(nb + nh) − 4 barres, symétrique", () => {
  const p = disposition(3, 4, 300, 500, 45);
  assert.equal(p.length, 2 * 3 + 2 * 4 - 4);
  const su = p.reduce((s, q) => s + q.u, 0) / p.length, sv = p.reduce((s, q) => s + q.v, 0) / p.length;
  proche(su, 150, 1e-12, "centre u"); proche(sv, 250, 1e-12, "centre v");
});

test("flexion déviée : exposant a (§5.8.9(4))", () => {
  assert.equal(exposantDevie(0.05), 1);
  proche(exposantDevie(0.4), 1.25, 1e-12, "a(0,4)");
  proche(exposantDevie(0.7), 1.5, 1e-12, "a(0,7)");
  proche(exposantDevie(0.85), 1.75, 1e-12, "a(0,85)");
  assert.equal(exposantDevie(1.2), 2);
});

test("élancement limite et second ordre par courbure nominale, calcul à la main", () => {
  const NEd = 1200e3, l0 = 6000, H = 300, B = 300, As = aireBarres(8, 16), d = 300 - 46;
  const s = secondOrdre({ NEd, M01: 0, M02: 30e6, l0, H, B, d, As, deplacable: false, phiEf: 1, bet: C25, ac: B500 });
  const n = NEd / (90000 * C25.fcd), lam = l0 / (300 / Math.sqrt(12));
  proche(s.lam, lam, 1e-12, "λ = 69,3");
  const om = As * B500.fyd / (90000 * C25.fcd);
  proche(s.lamLim, 20 * (1 / 1.2) * Math.sqrt(1 + 2 * om) * 1.7 / Math.sqrt(n), 1e-12, "λ_lim (A = 1/(1 + 0,2φ_ef), B = √(1 + 2ω), C = 1,7)");
  assert.ok(s.secondOrdreActif);
  const omega = As * B500.fyd / (90000 * C25.fcd), Kr = (1 + omega - n) / (1 + omega - 0.4);
  const Kphi = 1 + (0.35 + 25 / 200 - lam / 150) * 1;
  const e2 = Kr * Kphi * (B500.epsYd / (0.45 * d)) * l0 * l0 / 10;
  proche(s.M2, NEd * e2, 1e-12, "M2 = N·e2");
  // M0e = max(0,6·M02 + 0,4·M01 ; 0,4·M02) avec imperfection l0/400
  const M02i = 30e6 + NEd * l0 / 400, M01i = NEd * l0 / 400;
  proche(s.M0e, 0.6 * M02i + 0.4 * M01i, 1e-12, "M0e");
  proche(s.MEd, Math.max(M02i, s.M0e + s.M2, M01i + 0.5 * s.M2), 1e-12, "M_Ed");
  // nœuds déplaçables : C = 0,7
  const t = secondOrdre({ NEd, M01: 0, M02: 30e6, l0, H, B, d, As, deplacable: true, phiEf: 1, bet: C25, ac: B500 });
  proche(t.C, 0.7, 1e-12, "C");
  proche(t.MEd, Math.abs(M02i) + t.M2, 1e-12, "M02 + M2");
  // excentricité minimale
  const u = secondOrdre({ NEd, M01: 0, M02: 0, l0: 1000, H, B, d, As, deplacable: false, phiEf: 1, bet: C25, ac: B500 });
  proche(u.MEd, NEd * 20, 1e-12, "e0 = max(h/30 ; 20 mm)");
});

test("poteau complet : élancement, moment de calcul, armatures minimales et cadres", () => {
  const r = calculerPoteauBA(BASE);
  assert.ok(r.trouve && r.ok);
  proche(r.plans.y.l0, 0.699 * 3.5, 1e-12, "l0 = 0,7L");
  proche(r.y.MEd / 1e6, 30 + 1200 * 0.699 * 3.5 / 400, 1e-9, "M_Ed,y = M02 + N·l0/400 (λ < λ_lim)");
  proche(r.z.MEd / 1e6, 1200 * 0.02, 1e-9, "M_Ed,z = N·e0");
  assert.ok(r.As >= Math.max(0.1 * 1200e3 / B500.fyd, 0.002 * 90000));
  assert.equal(r.n, 2 * r.nb + 2 * r.nh - 4);
  assert.equal(r.sMax, Math.min(20 * 14, 300, 400));
  // la disposition retenue est la plus légère : une barre de moins par face ne suffit pas
  if (r.nb > 2 || r.nh > 2) assert.ok(r.As > aireBarres(4, 14));
});

test("effort trop grand, élancement élevé, données invalides", () => {
  const r = calculerPoteauBA({ ...BASE, NEd: 5000 });
  assert.ok(!r.ok && r.tauxMax > 1);
  const libre = calculerPoteauBA({ ...BASE, L: 4, appuis: { y: { pied: "encastre", tete: "libre" }, z: { pied: "encastre", tete: "libre" } }, NEd: 600 });
  assert.ok(libre.y.secondOrdreActif && libre.y.M2 > 0 && libre.plans.y.deplacable);
  assert.ok(calculerPoteauBA({ ...BASE, appuis: { y: { pied: "articule", tete: "libre" }, z: AP } }).erreur);
  assert.ok(calculerPoteauBA({ ...BASE, NEd: -10 }).erreur);
  assert.ok(calculerPoteauBA({ ...BASE, phiL: 6 }).erreur);
  assert.ok(calculerPoteauBA({ ...BASE, b: 80 }).erreur);
});
