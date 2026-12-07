// Validation croisée des modules béton armé avec les exemples des programmes EGF BTP (H. Thonier), valeurs relevées
// dans les classeurs publiés (résultats en cache, macros non exécutées). Seules les valeurs numériques sont comparées :
// nos calculs sont écrits à partir des normes, pas à partir des feuilles EGF. Écarts expliqués dans docs/validation-egf.md.
import { test } from "node:test";
import assert from "node:assert/strict";
import { beton, acier } from "../lib/ba/materiaux.js";
import { secondOrdre } from "../lib/ba/poteau.js";
import { calculerSemelle } from "../lib/ba/semelle.js";
import { calculerMur } from "../lib/ba/mur.js";
import { calculerDalle, navier } from "../lib/ba/dalle.js";
import { phiHorsPlan } from "../lib/ba/voile.js";

// écart relatif ≤ tol
const proche = (v, ref, tol, msg) => assert.ok(Math.abs(v - ref) <= tol * Math.abs(ref), `${msg} : ${v} au lieu de ${ref} (EGF)`);

test("EGF 111 – poteau, élancement limite (A et B calculés, §5.8.3.1)", () => {
  const s = secondOrdre({ NEd: 704.85e3, M01: 0, M02: 0, l0: 9000, H: 600, B: 400, d: 550, As: 4398.23, deplacable: false,
    phiEf: 0.82071, bet: beton(60), ac: acier(500) });
  proche(s.lam, 51.96, 1e-3, "λ");
  proche(s.n, 0.07342, 1e-3, "n");
  proche(s.A, 0.859, 1e-3, "A = 1/(1 + 0,2φ_ef)");
  proche(s.B, 1.18254, 1e-4, "B = √(1 + 2ω)");
  proche(s.lamLim, 52.48, 1e-3, "λ_lim");
  assert.equal(s.secondOrdreActif, false, "λ < λ_lim : second ordre négligeable, comme EGF");
});

test("EGF 112 – semelle isolée 1,6 × 1,6 × 0,4 sous N_Ed = 960 kN : poinçonnement", () => {
  const r = calculerSemelle({ type: "isolee", a: 0.3, b: 0.3, G: 960 / 1.35, Q: 0, sigmaAdm: 500, D: 0.4, fck: 25, fyk: 500,
    c: 30, phi: 12, imposer: { A: 1.6, B: 1.6, h: 0.4 } });
  proche(r.poin.k, 1.7474, 1e-4, "k");
  proche(r.poin.vmin, 0.4042, 1e-3, "v_min");
  proche(r.poin.pire.taux, 0.6461, 2e-3, "taux de poinçonnement");
  // méthode des bielles ≈ 5 % au-dessus de l'EC2 §9.8.2.2 avec palier horizontal (≈ 935 mm²) : écart prudent
  assert.ok(r.dirA.As > 935 && r.dirA.As < 935 * 1.08);
});

test("EGF 205 – semelle filante sous mur de 0,20 m, N_Ed = 306,75 kN/m", () => {
  const r = calculerSemelle({ type: "filante", b: 0.2, G: 175, Q: 47, sigmaAdm: 300, D: 0.3, fck: 25, fyk: 500, c: 30, phi: 10,
    imposer: { A: 1.05317, h: 0.3 } });
  proche(r.Nu, 306.75, 1e-9, "N_Ed");
  proche(r.dirA.As, 281, 0.02, "A_s (bielles contre moments chez EGF)");
  proche(r.anc.lb, 400, 0.02, "l_b,rqd");
  // effort tranchant : même v_min = 0,035k^1,5·√f_ck ; d = 265 mm chez nous (h − c − φ/2), 250 mm chez EGF
  const k250 = 1 + Math.sqrt(200 / 250);
  proche(0.035 * k250 ** 1.5 * 5, 0.4563, 1e-3, "v_min (d = 250)");
  proche(r.tranchant.VEd / r.dA, 0.1958, 0.15, "v_Ed (section à d, contre 15d/16 chez EGF)");
  assert.ok(r.tranchant.VEd < r.tranchant.VRdc);
});

test("EGF 121 – mur de soutènement H = 4 m : poussées, voile, terres aval", () => {
  const r = calculerMur({ H: 4, et: 0.3, eb: 0.3, hs: 0.3, Lp: 1.2, Lt: 0.9, Dp: 0.75, gamma: 18, phi: 30, q: 5, sigmaAdm: 300,
    fck: 25, fyk: 500, c: 39, phiB: 12 });
  proche(r.Pa, 47.952, 2e-3, "P_a (K_a = 1/3 contre 0,333)");
  proche(r.Pq, 6.66, 2e-3, "P_q");
  proche(r.Hd, 74.7252, 2e-3, "H_d");
  proche(r.MVoile, 85.40856, 2e-3, "M_Ed du voile");
  proche(r.voile.As, 803.364, 2e-3, "A_s du voile (mm²/m)");
  proche(r.poids.find(p => /patin/.test(p.nom)).W, 16.2, 1e-9, "terres sur le patin");
  // glissement : EGF compte la butée (7,2 kN) et la surcharge q sur le talon comme favorables ; nous non
  assert.ok(r.Rd < 67.91214 && r.verifs.find(v => v.cle === "glissement").taux > 1);
});

test("EGF 168 – dispense de flèche, portée 7,15 m : facteur 7/l (§7.4.2(2))", () => {
  const r = calculerDalle({ lx: 7.15, ly: 18, h: 240, bords: { x0: "appui", x1: "continu", y0: "appui", y1: "appui" }, g: 9, q: 4,
    poidsPropre: false, fck: 30, fyk: 500, c: 25, phi: 10 });
  assert.ok(!r.erreur);
  proche(r.facteurPortee, 0.97902, 1e-4, "k2 = 7/7,15");
  proche(r.K, 1.3, 1e-12, "K (travée de rive)");
});

test("EGF 108 – Navier, plaque carrée appuyée, charge uniforme (ν = 0)", () => {
  const r = navier(12, 12, 0);
  // 6,75 kPa sur 12 × 12 m : M = 0,0368·p·a² ≈ 35,8 kN·m/m
  proche(r.mx * 6.75 * 144, 35.8, 5e-3, "M au centre");
});

test("EGF 191 – voile, coefficient Φ (12.11) : coefficients EN 1992-1-1 (1,14 ; 0,02) et non (1,07 ; 0,026)", () => {
  // voile 1 de l'exemple : h_w = 0,20 m, e_tot = 0,02 m, l0 = 1,6337 m → EGF Φ = 0,64362 avec 1,07 et 0,026
  const egf = 1.07 * (1 - 0.2) - 0.026 * 1633.7 / 200;
  proche(egf, 0.64362, 1e-4, "formule EGF reproduite");
  proche(phiHorsPlan(20, 200, 1633.7), 1.14 * 0.8 - 0.02 * 1633.7 / 200, 1e-12, "Φ EN 1992-1-1 (12.11)");
});

test("EGF 170 – descente de charges d'un poteau sur 8 niveaux, k = 1,15 (charges permanentes)", async () => {
  const { calculerDescente } = await import("../lib/ba/descente.js");
  // Dans l'exemple publié, les charges g' saisies ne sont pas reprises dans G (G dalle = 1,15·25·7,56 = 217,35 kN) :
  // on les annule ici pour comparer le reste du calcul.
  const bur = an => ({ cat: "B", lx: 6, ly: 7, e: 0.18, gp: 0, q: 2.5, qp: 0.8, poutres: [{ b: 0.35, h: 0.5, L: 6.6 }],
    poteau: { b: 0.4, h: 0.4, H: 3 }, an });
  const niveaux = [
    { ...bur(1), nom: "5", cat: "toiture", q: 0.8, qp: 0 },
    { ...bur(1), nom: "4" }, { ...bur(1), nom: "3" }, { ...bur(0.9), nom: "2" }, { ...bur(0.7), nom: "1" },
    { ...bur(0.7), nom: "RdC", poteau: { b: 0.4, h: 0.4, H: 4 } },
    { nom: "-1", cat: "D", lx: 6, ly: 7, e: 0.2, gp: 0, q: 5, qp: 1.2, poutres: [{ b: 0.4, h: 0.5, L: 6.5 }], poteau: { b: 0.5, h: 0.5, H: 2.8 }, an: 1 },
    { nom: "-2", cat: "F", lx: 6, ly: 7, e: 0.18, gp: 0, q: 2.3, qp: 0, poutres: [{ b: 0.35, h: 0.5, L: 6.5 }], poteau: { b: 0.5, h: 0.5, H: 2.8 }, an: 1 },
  ];
  // L'exemple publié applique la dégression NF P06-001 (coefficients saisis), retirée du logiciel au profit de
  // l'EN 1991-1-1 : on compare les charges permanentes cumulées, et on vérifie N_Ed = 1,35G + 1,5Q sans dégression.
  const r = calculerDescente({ k: 1.15, degression: "aucune", niveaux });
  const ref = [ // G cumulé, Q dégressé cumulé, N_Ed, σ (EGF)
    [249.882, 38.64, 395.3007, 2.47063], [499.764, 198.03, 971.7264, 6.07329], [749.646, 357.42, 1548.1521, 9.67595],
    [999.528, 504.735, 2106.4653, 13.16541], [1249.41, 627.9, 2628.5535, 16.42846], [1503.292, 751.065, 3156.0417, 19.72526],
    [1783.467, 1050.525, 3983.46795, 15.93387], [2038.122, 1161.615, 4493.8872, 17.97555],
  ];
  r.lignes.forEach((l, i) => {
    proche(l.Gc, ref[i][0], 1e-6, `G cumulé niveau ${l.nom}`);
    proche(l.NEd, 1.35 * l.Gc + 1.5 * l.QcBrut, 1e-12, `N_Ed niveau ${l.nom}`);
    assert.ok(l.Qc >= ref[i][1] - 1e-9, `Q sans dégression ≥ Q dégressé publié, niveau ${l.nom}`);
  });
});

test("EGF 198 – ancrage d'une HA16 droite et avec crochet (C25, p = 3,75 MPa)", async () => {
  const { calculerAncrage } = await import("../lib/ba/ancrage.js");
  const base = { phi: 16, fck: 25, a: 75, c: 25, c1: 25, p: 3.75 };
  const r1 = calculerAncrage({ ...base, sigma: 63e3 / (Math.PI * 64) });
  proche(r1.fctd, 1.19698, 1e-5, "f_ctd");
  proche(r1.fbd, 2.69321, 1e-5, "f_bd");
  proche(r1.lbrqd, 465.37188, 1e-5, "l_b,rqd");
  proche(r1.a2, 0.91563, 1e-5, "α2");
  proche(r1.a5, 0.85, 1e-9, "α5");
  proche(r1.lbd, 362.19021, 1e-5, "l_bd");
  const r2 = calculerAncrage({ ...base, forme: "courbe", sigma: 87e3 / (Math.PI * 64) });
  proche(r2.lbrqd, 642.6564, 1e-5, "l_b,rqd (crochet)");
  proche(r2.lbd, 546.25794, 1e-5, "l_bd (crochet, α1 = α2 = 1)");
});

test("EGF 136 – ancrage d'un fil HA10 de treillis avec barre transversale HA12 non soudée", async () => {
  const { calculerAncrage } = await import("../lib/ba/ancrage.js");
  // u = 30 mm à l'axe → enrobage au nu 25 mm ; K = 0,05 ; ΣA_st = HA12, ΣA_st,min = 0 (dalle)
  const r = calculerAncrage({ phi: 10, fck: 25, a: 200, c: 25, c1: 25, K: 0.05, sumAst: Math.PI * 36, sumAstMin: 0, sigma: 435 });
  proche(r.a2, 0.775, 1e-9, "α2");
  proche(r.a3, 0.928, 1e-3, "α3");
  // EGF : f_ctm arrondi du tableau 3.1 (2,6 MPa) → l_bd = 286,5 mm ; nous : f_ctm = 0,3·f_ck^(2/3) = 2,565 MPa
  proche(r.lbd, 286.49451, 0.015, "l_bd");
});

test("EGF 137 – section circulaire D = 0,60 m, 6 HA16, C30 : points du diagramme d'interaction", async () => {
  const { barresCercle, effortsPlan } = await import("../lib/ba/poteauCirculaire.js");
  const b = barresCercle(6, 16, 600, 250, 0), bet = beton(30), ac = acier(500);
  // [ε haut ‰, ε bas ‰, N_Rd MN, M_Rd MN·m] relevés dans le classeur (parabole-rectangle, palier horizontal)
  const pts = [[3.5, -93.333, -0.47641, 0.013905], [3.5, -53.333, -0.38052, 0.039334],
    [3.5, -13.333, 0.342144, 0.201233], [3.5, -3.3333, 2.235737, 0.407027], [3.425, 0.1, 5.249408, 0.175233], [2.975, 0.7, 5.701583, 0.089041]];
  for (const [eh, eb, N, M] of pts) {
    const r = effortsPlan(eh / 1000, eb / 1000, 600, b, bet, ac, 400);
    proche(r.N / 1e6, N, 0.013, `N (${eh} ; ${eb})`);
    proche(r.M / 1e9, M, 0.013, `M (${eh} ; ${eb})`);
  }
});

test("EGF 203 – enrobage XC4 + XS2, C40/50, 50 ans", async () => {
  const { calculerEnrobage } = await import("../lib/ba/enrobage.js");
  // XC4 : C40 ≥ C40/50 → S3, c_min,dur = 25 mm comme EGF
  const r = calculerEnrobage({ expos: ["XC4", "XS2"], fck: 40, phi: 12 });
  assert.equal(r.parExpo[0].S, 3); assert.equal(r.parExpo[0].cminDur, 25);
  // XS2 : tableau 4.3N recommandé → seuil C45/55, S4, 40 mm ; EGF (AN, tableau 4.3NF) → S3, 35 mm
  assert.equal(r.parExpo[1].S, 4); assert.equal(r.parExpo[1].cminDur, 40);
  assert.equal(calculerEnrobage({ expos: ["XS2"], fck: 40, phi: 12, classeImposee: 3 }).det.cminDur, 35);
});

test("EGF 128 – effort tranchant et reprise de bétonnage (b_w = 0,25 m, d = 0,47 m, C25/30, cot θ = 1,5)", async () => {
  const { calculerSectionTe } = await import("../lib/ba/sectionTe.js");
  const r = calculerSectionTe({ bw: 250, h: 520, hf: 100, d: 470, d2: 50, beff: 250, fck: 25, MEd: 0, VEd: 145.63, cot: 1.5,
    reprise: { surface: "rugueuse", beta: 1, bi: 250, sigman: 0.1998 } });
  const proche = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol * Math.abs(b), `${a} au lieu de ${b}`);
  proche(r.ame.AswSCalc * 10, 5.27907, 1e-3);          // cm²/m
  proche(r.ame.VRdMax / 1e3, 0.43927, 1e-4);            // MN
  proche(r.ame.rhoWmin * 250 * 10, 2.0, 1e-9);          // (Asw/s)min, cm²/m
  // v0 = c·f_ctd + μ·σ_n : EGF 0,62519 MPa avec f_ctk,0,05 = 0,7 × 2,6 (f_ctm arrondi) ; nous f_ctm = 0,3·f_ck^(2/3)
  proche(r.reprise.v0, 0.62519, 0.015);
});

test("EGF 104 – poinçonnement, poteau rectangulaire intérieur 0,80 × 0,40 m, d = 0,17 m, σ_cp = 2,5 MPa", async () => {
  const { calculerPoinconnement } = await import("../lib/ba/poinconnement.js");
  // EGF : V'Ed = 908,162 kN (β = 1,15 et réduction déjà comprises) ; on entre V_Ed = 908,162/1,15 sans réduction
  const r = calculerPoinconnement({ c1: 800, c2: 400, h: 200, dx: 170, dy: 170, Asx: 384.615, Asy: 492.958, fck: 25,
    VEd: 908.162 / 1.15, sigmaCp: 2.5 });
  const proche = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol * Math.abs(b), `${a} au lieu de ${b}`);
  proche(r.u1, 4536.28, 1e-5); proche(r.A1 / 1e6, 1.49917, 1e-5);
  proche(r.vc, 0.44567, 1e-3); proche(r.vmin, 0.49497, 1e-4); proche(r.vRdc, 0.74497, 1e-4);
  proche(r.vEd, 1.17764, 1e-4); proche(r.vRdMax, 3.6, 1e-9);
  proche(r.armatures.fywdef, 292.5, 1e-9); proche(r.armatures.AswSr * 10, 63.99014, 1e-4);   // cm²/m
  // au nu : EGF v_Ed0 = 2,363 MPa avec V_Ed non réduit = 964,1 kN
  const r0 = calculerPoinconnement({ c1: 800, c2: 400, h: 200, dx: 170, dy: 170, Asx: 384.615, Asy: 492.958, fck: 25, VEd: 964.1 / 1.15 });
  proche(r0.vEd0, 2.363, 1e-3);
});

test("EGF 105 – poinçonnement, poteau circulaire D = 1,45 m, d = 0,40 m, C35/45, V_Ed = 1,15 × 2,68 MN", async () => {
  const { calculerPoinconnement } = await import("../lib/ba/poinconnement.js");
  const r = calculerPoinconnement({ forme: "circulaire", D: 1450, h: 450, dx: 400, dy: 400, Asx: 1570, Asy: 1570, fck: 35, VEd: 2680 });
  const proche = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol * Math.abs(b), `${a} au lieu de ${b}`);
  proche(r.u0, 4555.31, 1e-5); proche(r.u1, 9581.86, 1e-4);
  proche(r.vEd0, 1.69143, 1e-4); proche(r.vRdMax, 4.816, 1e-4); proche(r.vEd, 0.80412, 1e-4);
  proche(r.k, 1.70711, 1e-5); proche(r.rhoL, 0.003925, 1e-3); proche(r.vRdc, 0.49062, 1e-3); proche(r.vmin, 0.46184, 1e-4);
  proche(r.uOut, 15704.65, 2e-3); proche(r.armatures.fywdef, 350, 1e-9); proche(r.armatures.AswSr * 10, 79.60415, 2e-3);
});

test("EGF 146 – poinçonnement avec trémie 1,07 × 1,07 m à 0,74 m du poteau 0,20 × 0,30 m, d = 0,20 m, C30/37", async () => {
  const { calculerPoinconnement, contour } = await import("../lib/ba/poinconnement.js");
  const proche = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol * Math.abs(b), `${a} au lieu de ${b}`);
  const g = { forme: "rectangulaire", position: "interieur", c1: 200, c2: 300 };
  const t = { x1: 840, x2: 1910, y1: -535, y2: 535 };
  proche(contour(g, 400).u - contour(g, 400, t).u, 607.88, 2e-3);      // Δu1
  proche(contour(g, 0).u - contour(g, 0, t).u, 127.38, 7e-3);          // Δu0
  const base = { c1: 200, c2: 300, h: 240, dx: 200, dy: 200, Asx: 1809 / 1.5, Asy: 1809 / 1.4, fck: 30, sigmaCp: 1.1, tremie: t };
  const r = calculerPoinconnement({ ...base, VEd: 369.70616 });          // V_Ed,2 (transmission directe déduite par EGF)
  proche(r.u1, 2905.4, 5e-4); proche(r.vRdc, 0.74731, 1e-4); proche(r.vEd, 0.73168, 1e-3);
  proche(calculerPoinconnement({ ...base, VEd: 382.5576 }).vEd0, 2.52081, 2e-3);
});

test("EGF 183 – poutre continue (dalle) 3 × 5 m entre nus, h = 0,17 m, g1 = 1 et q = 2,5 kN/m, sans redistribution", async () => {
  const { calculerPoutreContinue } = await import("../lib/ba/poutreContinue.js");
  const r = calculerPoutreContinue({ t: 0.3, b: 1000, h: 170, c: 7, phiL: 8, phiT: 6, fck: 50, delta: 1,
    travees: [0, 1, 2].map(() => ({ L: 5, g: 1, q: 2.5 })) });
  const proche = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol * Math.abs(b), `${a} au lieu de ${b}`);
  proche(r.Leff[0], 5.17, 1e-9); proche(r.g0, 4.25, 1e-9); proche(r.M0[0], 36.20931, 1e-6);
  proche(r.appuis[1].MelMin, -30.638, 1e-4);                 // travées 1 et 2 chargées
  proche(r.travees[0].MtE, 25.22198, 1e-5); proche(r.travees[1].MtE, 12.25353, 1e-5);
});
