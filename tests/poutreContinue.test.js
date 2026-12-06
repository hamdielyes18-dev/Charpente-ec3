// Tests de la poutre continue (équation des trois moments) : formules fermées des formulaires usuels.
import { test } from "node:test";
import assert from "node:assert/strict";
import { momentsAppuis, sections, influence, effetsUniformes, reactionsUnite, enveloppeConvoi } from "../lib/ec3/poutreContinue.js";

const proche = (v, ref, tol, msg) => assert.ok(Math.abs(v - ref) <= tol * Math.max(1, Math.abs(ref)), `${msg} : ${v} au lieu de ${ref}`);
const max = a => Math.max(...a), min = a => Math.min(...a);

test("moments sur appuis, charge uniforme : −wL²/8 (2 travées), −wL²/10 (3 travées), −wL²·3/28 (4 travées)", () => {
  proche(momentsAppuis(2, 6, [], 1)[1], -36 / 8, 1e-12, "2 travées");
  proche(momentsAppuis(3, 6, [], 1)[1], -36 / 10, 1e-12, "3 travées");
  const m4 = momentsAppuis(4, 6, [], 1);
  proche(m4[1], -36 * 3 / 28, 1e-12, "4 travées, appui 1");
  proche(m4[2], -36 * 2 / 28, 1e-12, "4 travées, appui central");
});

test("charge ponctuelle au milieu d'une travée de 2 travées : M appui = −3PL/32", () => {
  proche(momentsAppuis(2, 8, [{ p: 4, P: 10 }])[1], -3 * 10 * 8 / 32, 1e-12, "M1");
  // charge sur un appui : aucun moment
  proche(momentsAppuis(3, 8, [{ p: 8, P: 10 }])[1], 0, 1e-12, "charge sur appui");
});

test("poutre isostatique : moment, tranchant et flèche d'une charge unité", () => {
  const L = 6, s = sections(1, L, 12);
  const I = influence(1, L, s, 2);                 // a = 2, b = 4
  const iA = s.findIndex(x => Math.abs(x.u - 2) < 1e-12);
  proche(I.M[iA], 2 * 4 / 6, 1e-12, "M sous la charge = ab/L");
  proche(I.VL[iA], 4 / 6, 1e-12, "V à gauche = b/L");
  proche(I.VR[iA], 4 / 6 - 1, 1e-12, "V à droite = −a/L");
  const Im = influence(1, L, s, 3), iM = s.findIndex(x => Math.abs(x.u - 3) < 1e-12);
  proche(Im.W[iM], L ** 3 / 48, 1e-12, "flèche PL³/48EI");
});

test("charge uniforme : flèche 5wL⁴/384EI (isostatique) et wL⁴/185EI (2 travées, maximum)", () => {
  const L = 5, s1 = sections(1, L, 20);
  proche(max(effetsUniformes(1, L, s1, 1).map(e => e.W)), 5 * L ** 4 / 384, 1e-12, "isostatique");
  const s2 = sections(2, L, 400);
  // flèche maximale d'une poutre à 2 travées égales sous charge uniforme : 0,005416·wL⁴/EI
  proche(max(effetsUniformes(2, L, s2, 1).map(e => e.W)), 0.0054165 * L ** 4, 2e-4, "2 travées");
  const e2 = effetsUniformes(2, L, s2, 1);
  proche(max(e2.map(e => e.M)), 9 * L * L / 128, 1e-4, "M max en travée 9wL²/128");
});

test("réactions : somme = 1, et réaction d'appui central (2 travées, charge au milieu) = 11/16", () => {
  for (const p of [0, 1.3, 4, 6, 8.5, 12]) {
    const R = reactionsUnite(2, 6, p);
    proche(R.reduce((x, y) => x + y, 0), 1, 1e-12, `somme à p = ${p}`);
  }
  proche(reactionsUnite(2, 6, 3)[1], 11 / 16, 1e-12, "R appui central");
  proche(reactionsUnite(2, 6, 6)[1], 1, 1e-12, "charge sur l'appui");
});

test("convoi de deux roues P, entraxe a, poutre isostatique : M max = P(2L − a)²/(8L), V max = P(2 − a/L)", () => {
  const L = 6, a = 2.5, P = 100;
  const s = sections(1, L, 48, [a]);
  const [e] = enveloppeConvoi(1, L, s, [0, a], [{ forces: [P, P] }]);
  proche(max(e.Mmax), P * (2 * L - a) ** 2 / (8 * L), 1e-9, "M max");
  proche(max(e.Vmax), P * (2 - a / L), 1e-6, "V max");
  proche(min(e.Vmin), -P * (2 - a / L), 1e-6, "V min");
  proche(max(e.Rmax), P * (2 - a / L), 1e-6, "réaction max");
  // flèche maximale : convoi centré ≈ maximum (contrôle d'ordre de grandeur, formule de deux charges symétriques)
  const c = (L - a) / 2;    // distance de chaque charge à l'appui le plus proche
  const wSym = 2 * P * c * (3 * L * L - 4 * c * c) / 48;
  assert.ok(max(e.Wmax) >= wSym - 1e-9 && max(e.Wmax) <= wSym * 1.01, `flèche ${max(e.Wmax)} / ${wSym}`);
});

test("convoi sur 3 travées : l'enveloppe contient le cas d'une roue seule au droit d'un appui (moment nul, réaction maximale)", () => {
  const L = 6, a = 3, N = 3;
  const s = sections(N, L, 48, [a]);
  const [e] = enveloppeConvoi(N, L, s, [0, a], [{ forces: [1, 1] }]);
  // moment négatif maximal sur appui 1 : comparaison avec un balayage indépendant, pas fin
  let ref = 0;
  for (let p = -a; p <= N * L; p += 0.001) ref = Math.min(ref, momentsAppuis(N, L, [{ p, P: 1 }, { p: p + a, P: 1 }])[1]);
  const i1 = s.findIndex(x => x.k === 0 && Math.abs(x.u - L) < 1e-12);
  // le moment sur appui n'est pas maximal sous une roue : écart de balayage admis 1e-4 en relatif
  proche(e.Mmin[i1], ref, 1e-4, "M min sur appui 1");
  assert.ok(e.Rmax[1] > 1.4 && e.Rmax[1] <= 2, `réaction appui 1 : ${e.Rmax[1]}`);
});

test("extrémités encastrées : −wL²/12 et −PL/8 (1 travée), −wL²/8 (encastrée-articulée), 2 travées bi-encastrées", () => {
  const L = 6, w = 1, P = 10;
  const ee = momentsAppuis(1, L, [], w, [true, true]);
  proche(ee[0], -w * L * L / 12, 1e-12, "bi-encastrée, M_A");
  proche(ee[1], -w * L * L / 12, 1e-12, "bi-encastrée, M_B");
  proche(momentsAppuis(1, L, [{ p: 3, P }], 0, [true, true])[0], -P * L / 8, 1e-12, "bi-encastrée, P centrée");
  proche(momentsAppuis(1, L, [], w, [true, false])[0], -w * L * L / 8, 1e-12, "encastrée-articulée");
  proche(momentsAppuis(1, L, [{ p: 3, P }], 0, [false, true])[1], -3 * P * L / 16, 1e-12, "articulée-encastrée, P centrée");
  // Deux travées bi-encastrées sous charge uniforme : par symétrie chaque travée est bi-encastrée → −wL²/12 partout
  const m2 = momentsAppuis(2, L, [], w, [true, true]);
  for (const m of m2) proche(m, -w * L * L / 12, 1e-12, "2 travées bi-encastrées");
  // Charge a/b dans une travée bi-encastrée : M_A = −Pab²/L², M_B = −Pa²b/L²
  const m = momentsAppuis(1, L, [{ p: 2, P }], 0, [true, true]);
  proche(m[0], -P * 2 * 16 / 36, 1e-12, "M_A");
  proche(m[1], -P * 4 * 4 / 36, 1e-12, "M_B");
});

test("extrémité encastrée : flèche PL³/192EI, réaction 5P/16 côté articulé, rotation nulle à l'encastrement", () => {
  const L = 6, s = sections(1, L, 12);
  const I = influence(1, L, s, 3, [true, true]);
  const iM = s.findIndex(x => Math.abs(x.u - 3) < 1e-12);
  proche(I.W[iM], L ** 3 / 192, 1e-12, "flèche bi-encastrée");
  proche(I.M[iM], L / 8, 1e-12, "moment en travée PL/8");
  const R = reactionsUnite(1, L, 3, [true, false]);
  proche(R[1], 5 / 16, 1e-12, "réaction côté articulé");
  proche(R[0] + R[1], 1, 1e-12, "équilibre");
  // pente nulle à l'encastrement : flèche en u = h ≈ O(h²)
  const s2 = [{ k: 0, u: 1e-4, x: 1e-4 }];
  assert.ok(Math.abs(influence(1, L, s2, 3, [true, false]).W[0]) < 1e-7);
  // uniformes : M au milieu bi-encastrée = wL²/24
  const u = effetsUniformes(1, L, s, 1, [true, true]);
  proche(u[iM].M, L * L / 24, 1e-12, "wL²/24");
});
