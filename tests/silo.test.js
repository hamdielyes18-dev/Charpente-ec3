// Tests du module Silo rectangulaire : théorie de Janssen (asymptotes, équilibre vertical),
// formules de l'EN 1991-4 et valeurs de référence calculées indépendamment.
import { test } from "node:test";
import assert from "node:assert/strict";
import { calculerSilo } from "../lib/ec3/silo.js";

const proche = (val, ref, tol, msg) => assert.ok(Math.abs(val - ref) <= tol, `${msg} : ${val} au lieu de ${ref}`);
const DEFAUT = { mat: 0, paroi: 1, a: 6, b: 6, hc: 15, ef: 0 };   // blé, paroi D2

test("Janssen : p_ho = γ·K·z_o = γ·A/(μ·U) et asymptotes p_h → p_ho, p_v → γ·z_o", () => {
  const r = calculerSilo({ ...DEFAUT, hc: 2000 });
  proche(r.pho, 9 * 1.5 / 0.38, 1e-9, "p_ho");
  proche(r.base.phf, r.pho, 1e-6, "p_h à grande profondeur");
  proche(r.base.pvf, 9 * r.zo, 1e-6, "p_v à grande profondeur");
  proche(r.base.phf / r.base.pvf, r.K, 1e-12, "p_h = K·p_v");
  proche(r.base.pwf / r.base.phf, r.mu, 1e-12, "p_w = μ·p_h");
});

test("équilibre vertical : poids du grain = p_v·A + U·n_zSk à toute profondeur", () => {
  for (const d of [DEFAUT, { mat: 1, paroi: 2, a: 4, b: 6, hc: 20, ef: 1 }, { mat: 7, paroi: 0, a: 3, b: 8, hc: 25, ef: 0.5 }]) {
    const r = calculerSilo(d);
    for (const p of r.profil)
      proche(p.pvf * r.A + r.U * p.nzSk, r.gamma * r.A * p.z, 1e-6, `équilibre à z = ${p.z} m (${r.nom})`);
  }
});

test("pression proche de l'hydrostatique près de la surface : p_v ≈ γ·z", () => {
  const r = calculerSilo({ ...DEFAUT, hc: 0.01 });
  proche(r.base.pvf / (9 * 0.01), 1, 1e-3, "p_v(0,01 m) / γ·z");
});

test("charges localisées : C_pf (éq. 5.9), p_pf,nc = 0,36·p_pf, s = π·d_c/16", () => {
  const r = calculerSilo({ mat: 1, paroi: 2, a: 4, b: 6, hc: 20, ef: 1 });
  const E = 2 * 1 / 4.8;
  proche(r.Cpf, 0.21 * 0.9 * (1 + 2 * E * E) * (1 - Math.exp(-1.5 * (20 / 4.8 - 1))), 1e-12, "C_pf");
  proche(r.ppfnc, 0.36 * r.ppf, 1e-12, "p_pf,nc");
  proche(r.s, Math.PI * 4.8 / 16, 1e-12, "s");
  assert.equal(calculerSilo({ ...DEFAUT, hc: 4 }).Cpf, 0);   // h_c/d_c < 1 : C_pf ≥ 0 (éq. 5.11)
});

test("classes d'élancement", () => {
  assert.equal(calculerSilo(DEFAUT).classe, "elance");
  assert.equal(calculerSilo({ ...DEFAUT, hc: 9 }).classe, "intermediaire");
  assert.equal(calculerSilo({ ...DEFAUT, hc: 6 }).classe, "peu-elance");
});

test("données invalides", () => {
  assert.ok(calculerSilo({ ...DEFAUT, a: 0 }).erreur);
  assert.ok(calculerSilo({ ...DEFAUT, ef: -1 }).erreur);
  assert.ok(calculerSilo({ ...DEFAUT, hc: NaN }).erreur);
  assert.ok(calculerSilo({ ...DEFAUT, mat: 40 }).erreur);
});

// Valeurs de référence calculées indépendamment (script Python, formules de l'EN 1991-4).
// [z_o, p_hf, p_wf, p_vf, n_zSk, C_pf, p_pf, p_pf,nc, s] à la base
const REFERENCES = [
  ["blé, 6 × 6 m, h_c = 15 m, D2", DEFAUT, [7.3099, 30.962, 11.7656, 57.337, 116.4945, 0.0939, 2.9084, 1.047, 1.1781]],
  ["maïs, 4 × 6 m, h_c = 20 m, e_f = 1 m, D3", { mat: 1, paroi: 2, a: 4, b: 6, hc: 20, ef: 1 },
    [4.272, 17.9454, 9.5111, 33.8593, 151.3689, 0.2524, 4.5298, 1.6307, 0.9425]],
];
for (const [nom, d, att] of REFERENCES) {
  test(`valeurs de référence : ${nom}`, () => {
    const r = calculerSilo(d);
    const val = [r.zo, r.base.phf, r.base.pwf, r.base.pvf, r.base.nzSk, r.Cpf, r.ppf, r.ppfnc, r.s];
    val.forEach((v, i) => proche(v, att[i], 1e-4 * Math.max(1, Math.abs(att[i])), `grandeur ${i}`));
  });
}
