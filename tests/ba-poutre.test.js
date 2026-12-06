// Tests du module Poutre en béton armé (NF EN 1992-1-1, AN française) : calculs à la main et contrôles d'équilibre.
import { test } from "node:test";
import assert from "node:assert/strict";
import { beton, acier, aireBarres } from "../lib/ba/materiaux.js";
import { limite, dimensionnerFlexion, momentResistant, contraintesELS, ouvertureFissures } from "../lib/ba/section.js";
import { calculerPoutreBA, flecheParCourbures, nombreBarres } from "../lib/ba/poutre.js";

const proche = (v, ref, tol, msg) => assert.ok(Math.abs(v - ref) <= tol * Math.max(1, Math.abs(ref)), `${msg} : ${v} au lieu de ${ref}`);
const C25 = beton(25), B500 = acier(500);

test("matériaux (tableau 3.1) : C25/30 et B500", () => {
  proche(C25.fcd, 25 / 1.5, 1e-12, "fcd = 16,67 MPa");
  proche(C25.fctm, 0.3 * 25 ** (2 / 3), 1e-12, "fctm = 2,56 MPa");
  proche(C25.Ecm, 22000 * 3.3 ** 0.3, 1e-12, "Ecm = 31 476 MPa");
  proche(B500.fyd, 434.78, 1e-4, "fyd");
  // μ_lim au palier : α = 3,5/(3,5 + 2,174) = 0,6169, μ = 0,8α(1 − 0,4α) = 0,3717
  const l = limite(B500);
  proche(l.alpha, 3.5 / (3.5 + 500 / 1.15 / 200), 1e-12, "α_lim");
  proche(l.mu, 0.8 * l.alpha * (1 - 0.4 * l.alpha), 1e-12, "μ_lim ≈ 0,372");
  assert.ok(Math.abs(l.mu - 0.3717) < 1e-4);
});

test("flexion simple sans aciers comprimés, calcul à la main (b = 300, d = 450, M = 150 kN·m)", () => {
  const f = dimensionnerFlexion(150e6, 300, 450, 50, C25, B500);
  const mu = 150e6 / (300 * 450 ** 2 * (25 / 1.5));
  proche(f.mu, mu, 1e-12, "μ = 0,1481");
  const alpha = 1.25 * (1 - Math.sqrt(1 - 2 * mu));
  proche(f.alpha, alpha, 1e-12, "α = 0,2014");
  proche(f.z, 450 * (1 - 0.4 * alpha), 1e-12, "z = 413,7 mm");
  proche(f.As, 150e6 / (450 * (1 - 0.4 * alpha) * 500 / 1.15), 1e-12, "As ≈ 834 mm²");
  assert.ok(Math.abs(f.As - 834) < 1);
  // équilibre : 0,8·x·b·fcd = As·fyd et moment résistant = M
  const x = alpha * 450;
  proche(0.8 * x * 300 * C25.fcd, f.As * B500.fyd, 1e-9, "équilibre des efforts");
  const r = momentResistant(f.As, 0, 300, 450, 50, C25, B500);
  proche(r.MRd, 150e6, 1e-6, "M_Rd(As) = M_Ed");
});

test("flexion avec aciers comprimés : équilibre et moment résistant", () => {
  const M = 400e6, b = 250, d = 450, d2 = 50;
  const f = dimensionnerFlexion(M, b, d, d2, C25, B500);
  assert.ok(f.double && f.mu > 0.3717);
  // déformation des aciers comprimés à x = α_lim·d : ε = 3,5‰(x − d2)/x ≥ ε_yd → σ = fyd
  proche(f.sigma2, B500.fyd, 1e-12, "aciers comprimés plastifiés");
  proche(f.As2, (M - f.Mlim) / ((d - d2) * B500.fyd), 1e-12, "As2");
  const r = momentResistant(f.As, f.As2, b, d, d2, C25, B500);
  proche(r.MRd, M, 1e-6, "M_Rd = M_Ed");
});

test("section fissurée (αe = 15) : équilibre des efforts et contraintes", () => {
  const As = aireBarres(4, 16), b = 250, d = 454, M = 90e6;
  const s = contraintesELS(M, As, 0, b, d, 50, 15);
  // b·x²/2 = 15·As·(d − x)
  proche(b * s.x ** 2 / 2, 15 * As * (d - s.x), 1e-9, "axe neutre");
  // résultante de compression = résultante de traction ; bras de levier d − x/3
  proche(s.sigmaC * b * s.x / 2, s.sigmaS * As, 1e-9, "équilibre");
  proche(s.sigmaS * As * (d - s.x / 3), M, 1e-9, "moment");
});

test("ouverture des fissures (§7.3.4), calcul à la main", () => {
  const w = ouvertureFissures({ c: 38, phi: 16, espacement: 60, sigmaS: 200, x: 150, h: 500, d: 454, As: 804, b: 250, fctEff: 2.565, Ecm: 31476 });
  const hc = Math.min(2.5 * 46, 350 / 3, 250);
  proche(w.hcEff, hc, 1e-12, "h_c,eff = 115 mm");
  const rho = 804 / (250 * hc), ae = 200000 / 31476;
  const deps = Math.max((200 - 0.4 * 2.565 / rho * (1 + ae * rho)) / 200000, 0.6 * 200 / 200000);
  proche(w.deps, deps, 1e-12, "εsm − εcm");
  proche(w.srMax, 3.4 * 38 + 0.17 * 16 / rho, 1e-12, "s_r,max");
  proche(w.wk, w.srMax * deps, 1e-12, "w_k");
});

test("flèche par les courbures : formules fermées pour une courbure élastique (EI = 1)", () => {
  const L = 6, q = 1, n = 600;
  const X = [...Array(n + 1)].map((_, i) => L * i / n);
  const cas = [
    ["AA", x => q * x * (L - x) / 2, 5 * q * L ** 4 / 384],
    ["EE", x => q * (6 * L * x - 6 * x * x - L * L) / 12, q * L ** 4 / 384],
    ["EL", x => -q * (L - x) ** 2 / 2, q * L ** 4 / 8],
    ["LE", x => -q * x * x / 2, q * L ** 4 / 8],
  ];
  for (const [schema, M, ref] of cas) {
    const D = flecheParCourbures(X, X.map(M), L, schema);
    proche(Math.max(...D.map(Math.abs)), ref, 1e-4, `${schema}`);
  }
});

test("poutre sur deux appuis : efforts, aciers, cadres (calcul à la main)", () => {
  const d = { b: 250, h: 500, L: 6, gk: 10, qk: 8, psi2: 0.3, fck: 25, c: 30, phiL: 16, phiT: 8, brins: 2, fluage: 2, limFleche: 250, expo: "XC1" };
  const r = calculerPoutreBA(d);
  const g = 10 + 25 * 0.25 * 0.5, p = 1.35 * g + 1.5 * 8;
  proche(r.dUtile, 500 - 30 - 8 - 8, 1e-12, "d = 454 mm");
  proche(r.MEdP, p * 36 / 8, 1e-3, "M_Ed = pL²/8");
  proche(r.VEd, p * 3, 1e-3, "V_Ed = pL/2");
  assert.equal(r.MEdN, 0);
  assert.equal(r.nInf, nombreBarres(r.trav.As, 16));
  assert.ok(r.trav.MRd >= r.MEdP);
  // V_Rd,c (6.2a) avec ρl = 4HA16/(250·454) ; v_min AN française
  const k = 1 + Math.sqrt(200 / 454), rho = aireBarres(4, 16) / (250 * 454);
  const VRdc = Math.max(0.12 * k * (100 * rho * 25) ** (1 / 3), 0.053 / 1.5 * k ** 1.5 * 5) * 250 * 454 / 1e3;
  proche(r.cadres.VRdc, VRdc, 1e-12, "V_Rd,c");
  // cot θ = 2,5 (bielles peu sollicitées) ; armatures minimales 0,08√fck/fyk·bw
  proche(r.cadres.cot, 2.5, 1e-12, "cot θ");
  proche(r.cadres.AswS, Math.max(p * 3e3 / (0.9 * 454 * 434.7826 * 2.5), 0.08 * 5 / 500 * 250), 1e-6, "Asw/s");
  assert.ok(r.cadres.sAdopte <= 0.75 * 454 && r.cadres.sAdopte % 5 === 0);
  assert.ok(r.ok);
});

test("appuis : bi-encastrée (moments ±pL²/12 et ±pL²/24), console, mécanisme refusé", () => {
  const base = { b: 300, h: 600, L: 7, gk: 15, qk: 10, psi2: 0.3, fck: 30, c: 30, phiL: 20, phiT: 8, brins: 2, fluage: 2, limFleche: 250, expo: "XC3" };
  const ee = calculerPoutreBA({ ...base, appuis: { gauche: "encastrement", droite: "encastrement" } });
  const p = 1.35 * (15 + 25 * 0.3 * 0.6) + 1.5 * 10;
  proche(ee.MEdN, p * 49 / 12, 2e-3, "moment sur appui");
  proche(ee.MEdP, p * 49 / 24, 3e-3, "moment en travée");
  assert.ok(ee.nSup > 0 && ee.nInf > 0 && ee.elsApp && ee.elsTrav);
  const cons = calculerPoutreBA({ ...base, L: 2, appuis: { gauche: "encastrement", droite: "libre" } });
  assert.equal(cons.MEdP, 0);
  proche(cons.MEdN, p * 4 / 2, 2e-3, "console pL²/2");
  assert.equal(cons.nInf, 0);
  assert.match(calculerPoutreBA({ ...base, appuis: { gauche: "libre", droite: "appui" } }).erreur, /instable/);
});

test("bielles écrasées et données invalides", () => {
  const base = { b: 200, h: 400, L: 5, gk: 10, qk: 5, psi2: 0.3, fck: 25, c: 30, phiL: 16, phiT: 8, brins: 2, fluage: 2, limFleche: 250, expo: "XC1" };
  const r = calculerPoutreBA({ ...base, charges: [{ valeur: 600, position: 0.3, nature: "Q" }] });
  const v = r.verifs.find(x => x.cle === "bielle");
  assert.ok(v.taux > 1 && Math.abs(r.cadres.theta - Math.PI / 4) < 1e-12, "θ plafonné à 45° quand V_Ed > V_Rd,max");
  assert.ok(calculerPoutreBA({ ...base, h: 50 }).erreur);
  assert.ok(calculerPoutreBA({ ...base, fck: 60 }).erreur);
  assert.ok(calculerPoutreBA({ ...base, psi2: 2 }).erreur);
  assert.ok(calculerPoutreBA({ ...base, expo: "X0" }).erreur);
});
