// Points de docs/points-a-verifier.md repris : corrections, ajouts et vérifications indépendantes.
import { test } from "node:test";
import assert from "node:assert/strict";
import { FU } from "../lib/ec3/commun.js";
import { ACIERS } from "../lib/ec3/soudure.js";
import { FU_PLAQUE } from "../lib/ec3/assemblage.js";
import { calculerPiedPoteau, CLASSES_TIGES } from "../lib/ec3/piedPoteau.js";
import { TUBES } from "../lib/ec3/tubes.js";
import { calculerPoteau } from "../lib/ec3/poteau.js";
import { calculerVentZones } from "../lib/ec3/ventZones.js";
import { calculerTreillis } from "../lib/ec3/treillis.js";
import { calculerPlancher } from "../lib/ec3/plancher.js";
import { reactionContinue, calculerDescente } from "../lib/ba/descente.js";

const proche = (a, b, tol = 1e-3) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a} ≠ ${b}`);

test("f_u des aciers : une seule table (EN 1993-1-1 tableau 3.1, t ≤ 40 mm) dans tous les modules", () => {
  assert.deepEqual(FU, { 235: 360, 275: 430, 355: 510 });
  for (const fy of [235, 275, 355]) assert.equal(ACIERS[fy].fu, FU[fy]);
  assert.deepEqual(FU_PLAQUE.map(([v]) => v), [360, 430, 510]);
  assert.equal(CLASSES_TIGES.S355[0], 510);
  const pied = calculerPiedPoteau({ profil: "IPE 400", fy: 355, NcEd: 300, NtEd: 40, VEd: 45, NcV: 0, bp: 260, lp: 480, tp: 20, fck: 25, kj: 1,
    nTiges: 2, dT: 24, classeT: "4.6", s: 120, pT: 0, aw: 5 });
  assert.equal(pied.fuP, 510);
});

test("tubes ronds : k_zz du tableau B.1 (sections creuses) identique à k_yy par symétrie de révolution", () => {
  const p = TUBES.find(t => t.forme === "rond" && t.n === "Tube Ø139,7 × 4");
  const r = calculerPoteau({ profil: p, fy: 235, N: 120, Lcry: 3, Lcrz: 3,
    moments: { MyTete: 6, MyPied: -3, MzTete: 6, MzPied: -3, LLT: 3, sensibleDeversement: false } });
  assert.ok(!r.erreur, r.erreur);
  const i = r.interaction ?? r;
  proche(i.kzz, i.kyy, 1e-12);
  proche(i.kyz, i.kzy, 1e-12);
});

test("pied de poteau : cône de béton EN 1992-4 §7.2.1.4, calcul à la main", () => {
  const base = { profil: "IPE 400", fy: 235, NcEd: 300, NtEd: 40, VEd: 45, NcV: 0, bp: 260, lp: 480, tp: 20, fck: 25, kj: 1,
    nTiges: 2, dT: 24, classeT: "4.6", s: 120, pT: 0, aw: 5 };
  const r = calculerPiedPoteau({ ...base, hef: 400, cBord: 250 });
  // N⁰ = 8,9·√25·400^1,5 = 356 kN ; A_c,N = (120 + 2·250)·(2·250) = 310 000 mm² ; A⁰ = 1200² ; ψ_s = 0,7 + 0,3·250/600
  const NRk = 356 * 310000 / 1440000 * (0.7 + 0.3 * 250 / 600);
  proche(r.cone.N0, 356, 1e-9);
  proche(r.cone.NRk, NRk, 1e-9);
  proche(r.cone.NRd, NRk / 1.5, 1e-9);
  assert.ok(r.verifs.some(v => v.cle === "cone"));
  // sans h_ef : pas de vérification ; sans soulèvement : pas de ligne
  assert.equal(calculerPiedPoteau(base).cone, null);
  assert.ok(!calculerPiedPoteau({ ...base, NtEd: 0, hef: 400 }).verifs.some(v => v.cle === "cone"));
});

test("vent : facteur de manque de corrélation §7.2.2(3) sur la résultante horizontale", () => {
  const r = calculerVentZones({ b: 30, d: 20, h: 8, qp: 0.7, toiture: "deux", pente: 10 });
  const c0 = r.cas[0];
  proche(c0.resultante.fcor, 0.85, 1e-12);                       // h/d = 0,4 ≤ 1
  const t = calculerVentZones({ b: 10, d: 4, h: 12, qp: 1, toiture: "terrasse" });
  proche(t.cas[0].resultante.fcor, 0.85 + 0.15 * (3 - 1) / 4, 1e-12);   // h/d = 3
  const haute = calculerVentZones({ b: 10, d: 4, h: 30, qp: 1, toiture: "terrasse" });
  proche(haute.cas[0].resultante.fcor, 1, 1e-12);               // h/d ≥ 5
  // les pressions des zones ne sont pas réduites
  assert.equal(c0.murs.find(l => l.z === "D").we[0], 0.7 * c0.murs.find(l => l.z === "D").cpe[0]);
});

test("treillis : longueurs de flambement de l'annexe BB.1.3 en option", () => {
  const base = { type: "pratt", L: 12, h: 1.2, n: 8, entraxe: 5, G: 0.5, Q: 0.8, fy: 355,
    sections: { sup: [100, 6], inf: [90, 5], mont: [60, 4], diag: [70, 4] }, LcrHorsPlan: 1.5 };
  const a = calculerTreillis(base), b = calculerTreillis({ ...base, annexeBB: true });
  for (let k = 0; k < a.verifs.length; k++) {
    const g = a.verifs[k].g, f = g === "sup" || g === "inf" ? 0.9 : 0.75;
    proche(b.verifs[k].Lcr, f * a.verifs[k].Lcr, 1e-12);
    assert.ok(b.verifs[k].taux <= a.verifs[k].taux + 1e-12);
  }
});

test("plancher : poutre de rive chargée d'un seul côté", () => {
  const i = calculerPlancher({ Ls: 6, e: 2, Lp: 8, G: 3, Q: 2.5, fy: 235, famillePoutre: "IPE" });
  const r = calculerPlancher({ Ls: 6, e: 2, Lp: 8, G: 3, Q: 2.5, fy: 235, famillePoutre: "IPE", rive: true });
  assert.equal(i.poutre.cotes, 2);
  assert.equal(r.poutre.cotes, 1);
  proche(r.poutre.PG, i.poutre.PG / 2, 1e-12);
  assert.ok(r.poutre.p.m <= i.poutre.p.m);
});

test("descente de charges : coefficients de continuité = réactions élastiques de poutres à travées égales", () => {
  proche(reactionContinue(1, 0), 0.5, 1e-12);
  proche(reactionContinue(2, 1), 1.25, 1e-12);                   // 2 × 5/8
  proche(reactionContinue(2, 0), 0.375, 1e-12);
  proche(reactionContinue(3, 1), 1.1, 1e-12);
  proche(reactionContinue(4, 1), 8 / 7, 1e-12);                  // 1,143
  proche(reactionContinue(4, 2), 13 / 14, 1e-12);
  // équilibre : somme des réactions = n·q·L
  for (const n of [2, 3, 5, 8]) proche(Array.from({ length: n + 1 }, (_, j) => reactionContinue(n, j)).reduce((s, v) => s + v, 0), n, 1e-12);
  assert.ok(!calculerDescente({ k: 1.25, niveaux: [{ nom: "N1", lx: 5, ly: 5, e: 0.2, gp: 1, q: 2.5, qp: 0, poteau: { b: 0.3, h: 0.3, H: 3 } }] }).erreur);
});

test("vent : c_e(z) démontré à partir de l'EN 1991-1-4 et contrôlé sur la figure 4.2", async () => {
  const { coefExpo } = await import("../lib/ec3/charges.js");
  // catégorie II : z_0 = 0,05 m, k_r = 0,19 ; à 10 m : c_r = 0,19·ln 200, I_v = 1/ln 200
  const ln = Math.log(200), cr = 0.19 * ln, Iv = 1 / ln;
  proche(coefExpo(10, "II"), (1 + 7 * Iv) * cr * cr, 1e-12);
  assert.ok(Math.abs(coefExpo(10, "II") - 2.35) < 0.01);
});
