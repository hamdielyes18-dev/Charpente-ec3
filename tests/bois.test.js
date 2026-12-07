// Tests : bois (EN 1995-1-1) — poutre/panne et poteau/arbalétrier, contre des calculs à la main.
import { test } from "node:test";
import assert from "node:assert/strict";
import { CLASSES, kh, kmod, flambement, deversement } from "../lib/bois/materiaux.js";
import { calculerPoutreBois } from "../lib/bois/poutre.js";
import { calculerPoteauBois } from "../lib/bois/poteau.js";

const proche = (x, y, tol = 1e-9) => assert.ok(Math.abs(x - y) <= tol * Math.max(1, Math.abs(y)), `${x} ≠ ${y}`);
const C24 = CLASSES.C24;

test("bois : k_h, k_mod, k_c et k_crit (§3.2, tableau 3.1, §6.3.2, §6.3.3)", () => {
  proche(kh(C24, 200), 1); proche(kh(C24, 75), 2 ** 0.2); proche(kh(C24, 50), 3 ** 0.2); proche(kh(C24, 20), 1.3);
  proche(kh(CLASSES.GL24h, 300), Math.min(2 ** 0.1, 1.1)); proche(kh(CLASSES.GL24h, 800), 1);
  assert.equal(kmod(1, "moyen"), 0.8); assert.equal(kmod(3, "permanente"), 0.5);
  const lam = 3000 / (150 / Math.sqrt(12)), lr = lam / Math.PI * Math.sqrt(21 / 7400);
  const k = 0.5 * (1 + 0.2 * (lr - 0.3) + lr * lr);
  proche(flambement(C24, lam).kc, 1 / (k + Math.sqrt(k * k - lr * lr)));
  assert.equal(flambement(C24, 10).kc, 1);
  const dv = deversement(C24, 75, 200, 4000), lm = Math.sqrt(24 / (0.78 * 75 * 75 * 7400 / (200 * 4000)));
  proche(dv.lamRelM, lm); proche(dv.kcrit, 1.56 - 0.75 * lm);
});

test("solive C24 75 × 200, L = 4 m : flexion, cisaillement, flèches", () => {
  const r = calculerPoutreBois({ classe: "C24", b: 75, h: 200, L: 4, G: 0.5, Q: 1, typeQ: "A", sc: 1, lAppui: 75 });
  assert.ok(!r.erreur, r.erreur);
  const pp = 420 * 9.81e-3 * 75 * 200 * 1e-6, q = 1.35 * (0.5 + pp) + 1.5;
  proche(r.pp, pp);
  const sm = q * 16 / 8 * 1e6 / (75 * 200 * 200 / 6), fmd = 0.8 * 24 / 1.3;
  proche(r.verifs.find(v => v.cle === "flexion").taux, sm / fmd);
  proche(r.verifs.find(v => v.cle === "cisaillement").sol, 1.5 * q * 2 * 1e3 / (0.67 * 75 * 200));
  proche(r.verifs.find(v => v.cle === "appui").sol, q * 2 * 1e3 / (75 * 105));
  const I = 75 * 200 ** 3 / 12, u = p => 5 * p * 4000 ** 4 / (384 * 11000 * I) + 1.2 * p * 4000 ** 2 / (8 * 690 * 75 * 200);
  proche(r.winst, u(1)); proche(r.wnetfin, u(0.5 + pp) * 1.6 + u(1) * (1 + 0.3 * 0.6));
  // combinaison 1,35G seule moins défavorable ici
  assert.equal(r.elu[1].taux.flexion > r.elu[0].taux.flexion, true);
});

test("panne inclinée : flexion déviée (k_m = 0,7)", () => {
  const r = calculerPoutreBois({ classe: "GL24h", b: 100, h: 200, L: 5, alpha: 30, G: 0.6, Q: 0.9, typeQ: "neige", sc: 2 });
  const e = r.elu[1], c = Math.cos(Math.PI / 6), s = 0.5;
  proche(e.My, e.q * c * 25 / 8); proche(e.Mz, e.q * s * 25 / 8);
  assert.equal(e.km, 0.9);
  proche(e.taux.flexion, Math.max(e.smy / e.fmyd + 0.7 * e.smz / e.fmzd, 0.7 * e.smy / e.fmyd + e.smz / e.fmzd));
  proche(e.fmyd, 0.9 * Math.min((600 / 200) ** 0.1, 1.1) * 24 / 1.25);
});

test("poteau C24 150 × 150, L = 3 m : flambement et flexion composée", () => {
  const r = calculerPoteauBois({ classe: "C24", b: 150, h: 150, Lcry: 3, Lcrz: 3, NG: 20, NQ: 30, typeQ: "A", sc: 1 });
  assert.ok(!r.erreur, r.erreur);
  const kc = flambement(C24, 3000 / (150 / Math.sqrt(12))).kc, fc0d = 0.8 * 21 / 1.3;
  proche(r.verifs.find(v => v.cle === "flambZ").taux, 72e3 / 22500 / (kc * fc0d));
  const f = calculerPoteauBois({ classe: "C24", b: 100, h: 200, Lcry: 3, Lcrz: 3, NG: 10, NQ: 10, MQ: 3, typeQ: "vent", sc: 2 });
  const e = f.elu[1];
  proche(e.taux.flambY, e.sc0 / (f.fy.kc * e.fc0d) + e.sm / e.fmd);
  proche(e.taux.flambZ, e.sc0 / (f.fz.kc * e.fc0d) + 0.7 * e.sm / e.fmd);
  proche(e.sm, 4.5e6 / (100 * 200 * 200 / 6));
  assert.ok(calculerPoteauBois({ classe: "C24", b: 200, h: 100, Lcry: 3, Lcrz: 3, NG: 10, NQ: 0, typeQ: "A", sc: 1 }).erreur);
});
