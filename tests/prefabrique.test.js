// Domaine Préfabriqué : valeurs KP1 et SEAC, prémur, appuis (§10.9.5), levage — calculs à la main.
import { test } from "node:test";
import assert from "node:assert/strict";
import { calculerPlancherPrefa } from "../lib/prefa/planchers.js";
import { proposerDalleKP1, KP1_GP_CAS, KP1_DA_PREDIM, SEAC_GF } from "../lib/prefa/gammes.js";
import { calculerPremur } from "../lib/prefa/premur.js";
import { calculerAppui } from "../lib/prefa/appui.js";
import { calculerLevage } from "../lib/prefa/levage.js";

const proche = (a, b, tol = 1e-3) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a} ≠ ${b}`);

test("KP1 GP : cas de charge couvrant et longueur maximale publiée", () => {
  const r = calculerPlancherPrefa({ type: "poutrelles", produit: "kp1-isogp", L: 7, G2: 1.4, Q: 2.5, e: 0.6 });
  assert.deepEqual([r.lim.cas.G2, r.lim.cas.Q], [2.4, 2.5]);
  assert.equal(r.verifs.find(v => v.cle === "portee").res, 7.5);
  assert.equal(r.G0, 2.1);                                   // poids indicatif du système si non saisi
  const hors = calculerPlancherPrefa({ type: "poutrelles", produit: "kp1-ecovs", L: 6, G2: 3, Q: 2.5, e: 0.6 });
  assert.equal(hors.casCouvert, false);
  assert.ok(!hors.verifs.some(v => v.cle === "portee"));
  // les longueurs diminuent quand la charge augmente (cohérence des données saisies)
  for (let s = 0; s < 3; s++) assert.ok(KP1_GP_CAS[2].Lmax[s] >= KP1_GP_CAS[3].Lmax[s]);
});

test("KP1 dalles alvéolées : prédimensionnement selon l'usage et la portée, charges roulantes", () => {
  assert.equal(proposerDalleKP1("B", 10.2).montage, "DSL 20+5+3.5");
  assert.equal(proposerDalleKP1("E", 10.2).h, 360);
  assert.ok(proposerDalleKP1("D", 15).horsDomaine);          // pas de solution publiée
  assert.ok(proposerDalleKP1("H", 19).horsDomaine);
  assert.equal(KP1_DA_PREDIM.length, 23);
  const r = calculerPlancherPrefa({ type: "alveolaire", produit: "kp1-DSR280", L: 9, G2: 1, Q: 2.5, hc: 60, G0: 3.9, usageKP1: "B", essieu: 7 });
  assert.equal(r.roul.montage, "DSR 28+6");
  proche(r.verifs.find(v => v.cle === "essieu").taux, 7 / 7.8, 1e-12);
  proche(r.verifs.find(v => v.cle === "kp1").taux, 200 / 280, 1e-12);
});

test("SEAC GF 170 / 180 : portée maximale annoncée", () => {
  const r = calculerPlancherPrefa({ type: "poutrelles", produit: "seac-gf-jumele-etaye", L: 8.5, G2: 1.4, Q: 1.5, e: 0.6, ht: 210, G0: 3 });
  proche(r.verifs.find(v => v.cle === "portee").taux, 8.5 / 9.2, 1e-12);
  assert.deepEqual(SEAC_GF.map(g => g.Lmax), [8.1, 9.2, 6.6, 7.8]);
});

test("prémur : béton frais, raidisseurs, compression et mur enterré calculés à la main", () => {
  const d = { H: 2.7, e: 200, p: 55, a: 0.6, s: 200, phiD: 7, hFrais: 1, AsP: 188, fckP: 30, fck: 25, N: 150, e0: 0,
    enterre: true, K: 0.5, gammaSol: 20, Hterre: 2.7, q: 0, As: 385, c: 25, phi: 7 };
  const r = calculerPremur(d);
  assert.ok(!r.erreur, r.erreur);
  proche(r.pd, 1.5 * 25, 1e-12);
  proche(r.Fraid, 1.5 * 25 * 0.6, 1e-12);
  const sinT = 140 / Math.hypot(140, 100);
  proche(r.Rdiag, 2 * Math.PI * 49 / 4 * 500 / 1.15 * sinT / 200, 1e-9);
  proche(r.Mparoi, 37.5 * 0.36 / 10, 1e-12);
  // §12.6.5.2 : e_i = 2700/400 ; Φ = 1,14(1 − 2·6,75/200) − 0,02·2700/200
  const Phi = Math.min(1.14 * (1 - 13.5 / 200) - 0.02 * 13.5, 1 - 13.5 / 200);
  proche(r.Phi, Phi, 1e-12);
  proche(r.NRd, 200 * 0.8 * 25 / 1.5 * Phi, 1e-9);
  // triangle sur toute la hauteur : M_max = q·H²/(9√3), réaction en pied = q·H/3 (q = 1,35·K·γ·H)
  const q = 1.35 * 0.5 * 20 * 2.7;
  proche(r.terre.Mmax, q * 2.7 ** 2 / (9 * Math.sqrt(3)), 2e-3);
  proche(r.terre.R0, q * 2.7 / 3, 1e-3);
  assert.ok(calculerPremur({ ...d, p: 90 }).erreur);     // noyau < 40 mm
});

test("appui §10.9.5.2 : longueur nominale a = a1 + a2 + a3 + √(Δa2² + Δa3²)", () => {
  const r = calculerAppui({ FEd: 150, b1: 300, fck: 30, sec: false, type: "ponctuel", support: "ba30", armature: "droites", cAbout: 30,
    L: 8, Ln: 8.2, prefaSupport: true, aDispo: 150 });
  // a1 calculé = 150 000/(300·0,85·20) = 29 mm < minimum 90 mm (σ/f_cd = 150 000/(300·90)/20 = 0,28 → 110 mm)
  proche(r.a1calc, 150000 / (300 * 0.85 * 20), 1e-9);
  assert.equal(r.a1, 110);
  assert.equal(r.a2, 15);
  assert.equal(r.a3, 30);
  proche(r.a, 110 + 15 + 30 + Math.hypot(10, 8200 / 2500), 1e-9);
  assert.equal(r.ok, false);
  const dalle = calculerAppui({ FEd: 30, b1: 1000, fck: 25, sec: true, type: "lineique", support: "maconnerie", armature: "continues", L: 4, Ln: 4.1, prefaSupport: false });
  assert.equal(dalle.a1, 25);
  proche(dalle.da2, 15, 1e-12);                           // l/1200 + 5 = 8,3 → minimum 15 mm
});

test("levage : effort par ancre, ancres porteuses et décoffrage", () => {
  const r = calculerLevage({ L: 6, l: 2.4, ep: 0.06, engin: "grue", moule: "huile", Amoule: 14.4, n: 4, palonnier: false, beta: 30, CMU: 25 });
  proche(r.W, 25 * 6 * 2.4 * 0.06, 1e-12);
  assert.equal(r.nEff, 2);
  proche(r.Fdyn, r.W * 1.3 / (2 * Math.cos(Math.PI / 6)), 1e-12);
  proche(r.Fdec, (r.W + 14.4) / (2 * Math.cos(Math.PI / 6)), 1e-12);
  proche(r.F, Math.max(r.Fdyn, r.Fdec), 1e-12);
  const p = calculerLevage({ poids: 20, engin: "pont", n: 4, palonnier: true, beta: 0 });
  proche(p.F, 20 * 1.15 / 4, 1e-12);
  assert.ok(calculerLevage({ poids: 20, engin: "grue", n: 2, beta: 80 }).erreur);
});

import { calculerPoutrePrecontrainte, couches, proprietes, TORONS, EP } from "../lib/prefa/poutrePrecontrainte.js";
import { calculerPoteauPrefa } from "../lib/prefa/poteauPrefa.js";

const POUTRE = { section: { forme: "Ti", h: 650, bw: 250, bi: 500, hi: 200 }, L: 9, g2: 20, q: 10, psi1: 0.5, psi2: 0.3, toron: "T125", n: 10, ap: 70,
  nGaines: 4, nSup: 2, aSup: 50, sigmaP0: 1400, fck: 50, fcki: 35, RH: 70, exposition: "XC1", relachement: "progressif", As: 0, phiW: 8, sW: 150 };

test("poutre précontrainte : propriétés de section (T renversé)", () => {
  const p = proprietes(couches(POUTRE.section));
  assert.equal(p.A, 250 * 450 + 500 * 200);
  const yG = (250 * 450 * 225 + 500 * 200 * 550) / p.A;
  assert.ok(Math.abs(p.yG - yG) < 1e-9);
  const I = 250 * 450 ** 3 / 12 + 250 * 450 * (225 - yG) ** 2 + 500 * 200 ** 3 / 12 + 500 * 200 * (550 - yG) ** 2;
  assert.ok(Math.abs(p.I / I - 1) < 1e-12);
  const r = proprietes(couches({ forme: "rect", h: 600, b: 300 }));
  assert.ok(Math.abs(r.Wsup - 300 * 600 ** 2 / 6) < 1e-6);
});

test("poutre précontrainte : exemple par défaut, pertes, contraintes et équilibre ELU", () => {
  const r = calculerPoutrePrecontrainte(POUTRE);
  assert.ok(!r.erreur, r.erreur);
  assert.ok(r.ok, `taux max ${r.tauxMax}`);
  // tension après relâchement < tension initiale ; pertes totales plausibles (10 à 30 %)
  assert.ok(r.pertes > 0.10 && r.pertes < 0.30, `pertes ${r.pertes}`);
  assert.ok(r.Pinf < r.Pm0);
  // plus de torons gainés → moins de compression en fibre inférieure à l'about
  const g0 = calculerPoutrePrecontrainte({ ...POUTRE, nGaines: 0 }).verifs.find(v => v.cle === "relInfA").sol;
  const g4 = r.verifs.find(v => v.cle === "relInfA").sol;
  assert.ok(g4 < g0);
  // MRd croît avec le nombre de torons
  const m = k => calculerPoutrePrecontrainte({ ...POUTRE, n: k }).verifs.find(v => v.cle === "M").res;
  assert.ok(m(12) > m(10));
  // tension maximale §5.10.2.1 : min(0,8·1860 ; 0,9·1640) = 1476 MPa
  assert.equal(r.verifs.find(v => v.cle === "sp0").res, 1476);
  // section sans précontrainte en dessous du centre de gravité : refus
  assert.ok(calculerPoutrePrecontrainte({ ...POUTRE, ap: 600, nSup: 0 }).erreur);
});

test("poteau préfabriqué : précontrainte ajoutée à N_Ed, levage et encuvement", () => {
  const base = { b: 450, h: 450, L: 6, pied: "encastre", tete: "libre", NEd: 500, MyPied: 100, VEd: 20, fck: 40, c: 30, phiL: 20, phiT: 8, phiEf: 2,
    toron: "T125", nT: 0, sigmaPinf: 1100, fcki: 25, psiDyn: 1.3, fut: true, lEnc: 600 };
  const r = calculerPoteauPrefa(base);
  assert.ok(!r.erreur, r.erreur);
  assert.equal(r.P, 0);
  const rp = calculerPoteauPrefa({ ...base, nT: 4 });
  assert.ok(Math.abs(rp.P - 4 * TORONS.T125.Ap * 1100 / 1000) < 1e-9);
  // encuvement : F1 = (M + 0,9·V·l)/(0,8·l), F2 = F1 − V, l ≥ 1,2·h
  const l = 0.6, F1 = (100 + 0.9 * 20 * l) / (0.8 * l);
  assert.ok(Math.abs(r.enc.F1 - F1) < 1e-9 && Math.abs(r.enc.F2 - (F1 - 20)) < 1e-9);
  assert.equal(r.verifs.find(v => v.cle === "enc").taux, 540 / 600);
  // levage : M = ψ·0,0214·q·L²
  const q = 25 * 0.45 * 0.45;
  assert.ok(Math.abs(r.lev.Mlev - 1.3 * 0.0214 * q * 36) < 1e-9);
  // la précontrainte réduit la traction au levage
  assert.ok(rp.lev.sigLev > r.lev.sigLev);
});
