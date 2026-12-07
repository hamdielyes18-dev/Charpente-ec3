// Tests du module Dalle pleine en béton armé (EC2) : plaque de Navier, méthode forfaitaire, élancement, poinçonnement.
import { test } from "node:test";
import assert from "node:assert/strict";
import { beton, acier, aireBarres } from "../lib/ba/materiaux.js";
import { dimensionnerFlexion } from "../lib/ba/section.js";
import { navier, continuite, elancementLimite, espacement, calculerDalle } from "../lib/ba/dalle.js";

const proche = (v, ref, tol, msg) => assert.ok(Math.abs(v - ref) <= tol * Math.max(1, Math.abs(ref)), `${msg} : ${v} au lieu de ${ref}`);
const C25 = beton(25), B500 = acier(500);
const APPUIS = { x0: "appui", x1: "appui", y0: "appui", y1: "appui" };

test("plaque de Navier : valeurs tabulées de Timoshenko (ν = 0,3) et limite de la poutre-bande", () => {
  const carre = navier(1, 1, 0.3);
  proche(carre.mx, 0.0479, 2e-3, "carré : M = 0,0479·q·a²");
  proche(carre.mx, carre.my, 1e-12, "symétrie");
  proche(carre.w, 0.00406, 2e-3, "carré : w = 0,00406·q·a⁴/D");
  const r2 = navier(1, 2, 0.3);
  proche(r2.mx, 0.1017, 2e-3, "b/a = 2 : Mx");
  proche(r2.my, 0.0464, 3e-3, "b/a = 2 : My");
  proche(r2.w, 0.01013, 2e-3, "b/a = 2 : w");
  // plaque très allongée, ν = 0 : la bande centrale travaille comme une poutre (q·a²/8 ; 5q·a⁴/384D)
  const long = navier(1, 20, 0);
  proche(long.mx, 1 / 8, 1e-3, "poutre-bande M");
  proche(long.w, 5 / 384, 1e-3, "poutre-bande w");
});

test("méthode forfaitaire : moments d'appui 0,5·M0 et de travée 1,25·M0 − (Mw + Me)/2 ≤ M0", () => {
  const a = continuite(10, "appui", "appui");
  assert.deepEqual([a.Mw, a.Me, a.Mt], [0, 0, 10]);
  const b = continuite(10, "appui", "continu");
  assert.deepEqual([b.Mw, b.Me, b.Mt], [0, 5, 10]);
  const c = continuite(10, "continu", "continu");
  assert.deepEqual([c.Mw, c.Me, c.Mt], [5, 5, 7.5]);
  // somme travée + demi-somme d'appuis ≥ 1,25·M0 (critère de la méthode forfaitaire)
  assert.ok(c.Mt + (c.Mw + c.Me) / 2 >= 1.25 * 10 - 1e-12);
});

test("élancement limite (7.16a/b), calcul à la main", () => {
  const fck = 25, r0 = 5e-3;
  const a = 3e-3;                                         // ρ ≤ ρ0
  proche(elancementLimite(a, fck, 1), 11 + 1.5 * 5 * r0 / a + 3.2 * 5 * (r0 / a - 1) ** 1.5, 1e-12, "ρ = 0,3 %");
  const b = 8e-3;                                         // ρ > ρ0 (ρ' = 0)
  proche(elancementLimite(b, fck, 1.3), 1.3 * (11 + 1.5 * 5 * r0 / b), 1e-12, "ρ = 0,8 %, K = 1,3");
  proche(elancementLimite(b, fck, 1, 1.2), 1.2 * (11 + 1.5 * 5 * r0 / b), 1e-12, "facteur 310/σs");
});

test("espacement des barres : multiple de 5 mm, aire fournie ≥ aire requise", () => {
  const e = espacement(400, 10, 400);
  assert.equal(e.s, 195);
  assert.ok(e.AsProv >= 400 && e.s % 5 === 0);
  assert.equal(espacement(50, 10, 300).s, 300);
});

test("dalle portant dans un seul sens (α < 0,4) sur appuis simples : calcul à la main", () => {
  const d = { lx: 3, ly: 10, h: 200, g: 2, q: 3.5, fck: 25, c: 25, phi: 10, bords: APPUIS };
  const r = calculerDalle(d);
  assert.ok(r.unSens && !r.erreur);
  const p = 1.35 * (2 + 25 * 0.2) + 1.5 * 3.5;
  proche(r.pELU, p, 1e-12, "p_ELU");
  proche(r.X.Mt, p * 9 / 8, 1e-12, "M = p·l²/8");
  proche(r.dx, 200 - 25 - 5, 1e-12, "d = 170 mm");
  const f = dimensionnerFlexion(p * 9 / 8 * 1e6, 1000, 170, 0, C25, B500);
  const AsMin = Math.max(0.26 * C25.fctm / 500 * 170e3, 0.0013 * 170e3);
  proche(r.travX.AsReq, Math.max(f.As, AsMin), 1e-12, "A_s,x");
  // répartition ≥ 20 % des aciers principaux, chapeaux ≥ 15 % du moment de travée
  assert.ok(r.travY.AsProv >= 0.2 * r.travX.AsReq);
  proche(r.app.x0.M, 0.15 * r.X.Mt, 1e-12, "chapeau d'appui simple");
  proche(r.VEd, p * 1.5, 1e-12, "V = p·l/2");
  // V_Rd,c avec le v_min des dalles (AN française)
  const k = Math.min(1 + Math.sqrt(200 / 170), 2), rho = r.travX.AsProv / 170e3;
  proche(r.VRdc, Math.max(0.12 * k * (100 * rho * 25) ** (1 / 3), 0.34 / 1.5 * 5) * 170, 1e-12, "V_Rd,c");
  proche(r.LdReel, 3000 / 170, 1e-12, "l/d");
  // ρ pris ≥ ρ0 = √fck·10⁻³ : (l/d)_lim = K·(11 + 1,5√fck) × facteur acier quand la dalle est peu armée
  if (r.rhoReel < 5e-3) proche(r.Ld, (11 + 1.5 * 5) * r.facteurAcier, 1e-12, "(l/d)_lim plafonné");
  assert.ok(r.ok);
});

test("dalle portant dans deux sens : moments de Navier, continuité, échange des portées", () => {
  const d = { lx: 4, ly: 5, h: 180, g: 1.5, q: 2.5, fck: 25, c: 20, phi: 10,
    bords: { x0: "continu", x1: "continu", y0: "appui", y1: "continu" } };
  const r = calculerDalle(d);
  assert.ok(!r.unSens);
  const n = navier(4, 5, 0);
  proche(r.X.M0, n.mx * r.pELU * 16, 1e-12, "M0x");
  proche(r.X.Mt, 0.75 * r.X.M0, 1e-12, "travée x : deux rives continues");
  proche(r.Y.Mw, 0, 1e-12, "rive y0 sur appui simple");
  proche(r.Y.Me, 0.5 * r.Y.M0, 1e-12, "rive y1 continue");
  assert.equal(r.K, 1.5);
  // lit supérieur dans l'autre sens : d_y = d_x − φ
  proche(r.dy, r.dx - 10, 1e-12, "d_y");
  // la même dalle saisie avec lx > ly donne les mêmes aciers
  const e = calculerDalle({ ...d, lx: 5, ly: 4, bords: { x0: "appui", x1: "continu", y0: "continu", y1: "continu" } });
  assert.ok(e.echange);
  proche(e.travX.AsReq, r.travX.AsReq, 1e-12, "As,x");
  proche(e.travY.AsReq, r.travY.AsReq, 1e-12, "As,y");
});

test("poinçonnement (§6.4) : contour u1 à 2d, calcul à la main", () => {
  const d = { lx: 6, ly: 6, h: 250, g: 2, q: 4, fck: 30, c: 25, phi: 12, bords: APPUIS,
    poinconnement: { VEd: 450, c1: 300, c2: 300, beta: 1.15 } };
  const r = calculerDalle(d);
  const p = r.poin;
  const deff = ((250 - 25 - 6) + (250 - 25 - 18)) / 2;
  proche(p.deff, deff, 1e-12, "d_eff");
  proche(p.u1, 1200 + 4 * Math.PI * deff, 1e-12, "u1 = 2(c1 + c2) + 4πd");
  const k = 1 + Math.sqrt(200 / deff);
  const rho = Math.sqrt(r.travX.AsProv / (1000 * r.dx) * r.travY.AsProv / (1000 * r.dy));
  proche(p.vRdc, Math.max(0.12 * k * (100 * rho * 30) ** (1 / 3), 0.035 * k ** 1.5 * Math.sqrt(30)), 1e-12, "v_Rd,c");
  proche(p.vEd, 1.15 * 450e3 / (p.u1 * deff), 1e-12, "v_Ed = β·V/(u1·d)");
  proche(p.vRdMax, 0.4 * 0.6 * (1 - 30 / 250) * 20, 1e-12, "v_Rd,max = 0,4·ν·fcd (défaut harmonisé)");
  const r5 = calculerDalle({ ...d, poinconnement: { ...d.poinconnement, coefMax: 0.5 } });
  proche(r5.poin.vRdMax, 0.5 * 0.6 * (1 - 30 / 250) * 20, 1e-12, "v_Rd,max = 0,5·ν·fcd (option)");
  assert.ok(r.verifs.some(v => v.cle === "poin"));
  // effort excessif
  const t = calculerDalle({ ...d, poinconnement: { ...d.poinconnement, VEd: 2000 } });
  assert.ok(!t.ok);
});

test("données invalides et épaisseur insuffisante", () => {
  const base = { lx: 4, ly: 5, h: 180, g: 1.5, q: 2.5, fck: 25, c: 20, phi: 10, bords: APPUIS };
  assert.ok(calculerDalle({ ...base, h: 20 }).erreur);
  assert.ok(calculerDalle({ ...base, lx: -1 }).erreur);
  assert.ok(calculerDalle({ ...base, fck: 70 }).erreur);
  assert.ok(calculerDalle({ ...base, poinconnement: { VEd: 100, c1: 0, c2: 300, beta: 1 } }).erreur);
  assert.match(calculerDalle({ ...base, lx: 9, ly: 20, h: 80, q: 20 }).erreur ?? "", /aciers comprimés/);
});
