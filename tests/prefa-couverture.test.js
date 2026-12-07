// Planchers préfabriqués (lib/prefa) et couverture / bardage (lib/ec3/couverture.js) : calculs à la main et cohérence avec le DTA Rector.
import { test } from "node:test";
import assert from "node:assert/strict";
import { calculerPlancherPrefa } from "../lib/prefa/planchers.js";
import { POUTRELLES_DTA, ALVEOLAIRES_RECTOR, CAS_DTA, FABRICANTS_PREFA } from "../lib/prefa/gammes.js";
import { calculerCouverture, SCHEMAS } from "../lib/ec3/couverture.js";
import { FABRICANTS_COUVERTURE, DISTRIBUTEURS_COUVERTURE } from "../lib/ec3/fournisseursCouverture.js";

const proche = (a, b, tol = 1e-3) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a} ≠ ${b}`);
const cas = { type: "poutrelles", G2: CAS_DTA.G2, Q: CAS_DTA.Q, psi2: CAS_DTA.psi2 };

test("poutrelles Rector : la portée limite du DTA retrouve M_Rd,u (16+4, poutrelle 112)", () => {
  const r = calculerPlancherPrefa({ ...cas, produit: "rector-5", L: 3.98 });
  const M = r.verifs.find(v => v.cle === "M");
  // nervure de 0,593 m, poids 2,28 kN/m² : p = (1,35·(2,28 + 1,4) + 1,5·1,5)·0,593 ; M = p·L²/8
  const p = (1.35 * (2.28 + 1.4) + 1.5 * 1.5) * 0.593;
  proche(r.MEd, p * 3.98 ** 2 / 8, 1e-9);
  proche(M.res, 8.509, 1e-9);
  assert.ok(Math.abs(M.taux - 1) < 0.01, `taux ${M.taux}`);
  assert.equal(r.casCouvert, true);
});

test("poutrelles Rector : à la portée limite du DTA, aucune vérification de résistance ne dépasse 1 (+2 %, arrondis du DTA)", () => {
  for (const pr of POUTRELLES_DTA) {
    const r = calculerPlancherPrefa({ ...cas, produit: pr.id, L: pr.Llim });
    assert.ok(!r.erreur, r.erreur);
    for (const v of r.verifs.filter(v => v.cle !== "portee")) assert.ok(v.taux <= 1.02, `${pr.nom} ${v.cle} ${v.taux}`);
    assert.equal(r.verifs.find(v => v.cle === "portee").taux, 1);
  }
});

test("poutrelles : saisie libre et non-décompression hors XC1", () => {
  const r = calculerPlancherPrefa({ type: "poutrelles", L: 5, G2: 1.5, Q: 2.5, e: 0.6, ht: 200, G0: 2.85, MRd: 20, VRd: 20 });
  proche(r.MEd, (1.35 * 4.35 + 1.5 * 2.5) * 0.6 * 25 / 8, 1e-9);
  assert.deepEqual(r.verifs.map(v => v.cle), ["M", "V"]);
  const x = calculerPlancherPrefa({ ...cas, produit: "rector-10", L: 5, exposition: "XC3" });
  assert.ok(x.verifs.some(v => v.cle === "Mqp0"));
  assert.equal(calculerPlancherPrefa({ ...cas, produit: "rector-10", L: 5, Q: 2.5 }).casCouvert, false);
});

test("dalles alvéolées : poids propre = poids de la dalle + béton de clavetage", () => {
  const a = ALVEOLAIRES_RECTOR.find(x => x.id === "rector-SCF24");
  proche(a.G0, a.kg * 9.81 / 1000 + a.litres * 25 / 1000, 1e-12);
  const r = calculerPlancherPrefa({ type: "alveolaire", produit: a.id, L: 8, G2: 1.5, Q: 2.5, hc: 50, MRd: 300, VRd: 200 });
  proche(r.Gt, a.G0 + 1.25 + 1.5, 1e-12);
  proche(r.MEd, (1.35 * r.Gt + 1.5 * 2.5) * 1.2 * 64 / 8, 1e-9);
  assert.ok(r.verifs.some(v => v.cle === "Lmax"));
});

test("prédalle : flexion, tranchant, interface et étaiement calculés à la main", () => {
  const r = calculerPlancherPrefa({ type: "predalle", L: 5, G2: 1.5, Q: 2.5, hp: 50, hc: 150, As: 335, c: 20, phi: 8, fck: 25,
    surface: "rugueuse", Asi: 0, Lprov: 1.8 });
  assert.ok(!r.erreur, r.erreur);
  const d = 200 - 20 - 4, G = 25 * 0.2 + 1.5, p = 1.35 * G + 1.5 * 2.5;
  proche(r.dd, d, 1e-12);
  proche(r.MEd, p * 25 / 8, 1e-9);
  // M_Rd : x = A_s·f_yd/(0,8·b·f_cd), z = d − 0,4x
  const fyd = 500 / 1.15, fcd = 25 / 1.5, x = 335 * fyd / (0.8 * 1000 * fcd);
  proche(r.MRd, 335 * fyd * (d - 0.4 * x) / 1e6, 1e-6);
  // interface rugueuse (c = 0,40) : v_Edi = V/(0,9·d·b) ; v_Rdi = 0,40·0,7·f_ctm/1,5
  proche(r.vEdi, p * 2.5 * 1e3 / (0.9 * d * 1000), 1e-9);
  proche(r.vRdi, 0.4 * 0.7 * 2.565 / 1.5, 1e-2);
  assert.equal(r.nEtais, 2);
  proche(r.MProv, (1.35 * 5 + 1.5 * 1.5) * (5 / 3) ** 2 / 8, 1e-9);
});

test("couverture : bac acier sur 2 travées, coefficients, interaction et flèche", () => {
  const r = calculerCouverture({ usage: "couverture", produit: "bac", n: 2, L: 2, G: 0.1, S: 0.45, Wd: 0.9, MRdT: 1.5, MRdA: 1.4,
    RwRd: 8, Ieff: 30, nf: 3, PRd: 1.5 });
  const qD = 1.35 * 0.1 + 1.5 * 0.45, qU = 1.5 * 0.9 - 0.1;
  proche(r.cas[0].MA, 0.125 * qD * 4, 1e-12);
  proche(r.cas[0].RI, 1.25 * qD * 2, 1e-12);
  proche(r.cas[1].elu, qU, 1e-12);
  const mr = r.verifs.find(v => v.cle === "MR");
  proche(mr.sol, 0.125 * qD * 4 / 1.4 + 1.25 * qD * 2 / 8, 1e-12);
  proche(r.fleche, SCHEMAS[2].f * 0.55 * 16 / (210000 * 30 * 1e-5) * 1000, 1e-9);
  proche(r.verifs.find(v => v.cle === "fix").sol, 1.25 * qU * 2 / 3, 1e-12);
  proche(r.chargePanne.D, 1.25 * qD * 2, 1e-12);
});

test("bardage : panneau sandwich comparé au tableau du fabricant (ELS ou ELU)", () => {
  const b = { usage: "bardage", produit: "panneau", n: 3, L: 3, Wd: 0.8, Wp: 0.6, qAdmD: 100, qAdmU: 100 };
  const els = calculerCouverture(b), elu = calculerCouverture({ ...b, tableauELU: true });
  proche(els.verifs.find(v => v.cle === "qU").sol, 80, 1e-9);
  proche(elu.verifs.find(v => v.cle === "qU").sol, 120, 1e-9);
  assert.equal(elu.ok, false);
  assert.ok(calculerCouverture({ ...b, qAdmD: 0, qAdmU: 0 }).erreur);
});

test("bibliothèques : fabricants et distributeurs avec liens https", () => {
  for (const f of [...FABRICANTS_PREFA, ...FABRICANTS_COUVERTURE]) {
    assert.ok(f.gammes.length > 0, f.nom);
    for (const [, u] of f.docs) assert.match(u, /^https:\/\//);
  }
  assert.ok(FABRICANTS_PREFA.some(f => f.nom === "KP1"));
  for (const d of DISTRIBUTEURS_COUVERTURE) assert.match(d.url, /^https:\/\//);
});
