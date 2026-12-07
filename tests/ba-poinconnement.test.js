// Tests du module Poinçonnement (EC2 §6.4, §9.4.3).
import { test } from "node:test";
import assert from "node:assert/strict";
import { calculerPoinconnement, contour, perimetreU0, kBeta } from "../lib/ba/poinconnement.js";

const proche = (a, b, tol = 1e-3) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a} au lieu de ${b}`);
const P = Math.PI;

test("contours de contrôle (figure 6.15) et aires", () => {
  const g = { forme: "rectangulaire", c1: 400, c2: 300 }, a = 400;
  proche(contour({ ...g, position: "interieur" }, a).u, 2 * 700 + 2 * P * a);
  proche(contour({ ...g, position: "rive" }, a).u, 2 * 400 + 300 + P * a);
  proche(contour({ ...g, position: "angle" }, a).u, 400 + 300 + P * a / 2);
  proche(contour({ ...g, position: "interieur" }, a).A, 400 * 300 + 2 * a * 700 + P * a * a);
  proche(contour({ forme: "circulaire", position: "interieur", D: 500 }, a).u, P * (500 + 2 * a));
  proche(perimetreU0({ ...g, position: "rive" }, 200), 300 + 600);
  proche(perimetreU0({ ...g, position: "angle" }, 200), 600);
  proche(kBeta(1.5), 0.65);
});

test("trémie : partie de contour masquée par les tangentes issues du centre", () => {
  const g = { forme: "circulaire", position: "interieur", D: 400 }, a = 600, R = 200 + a;
  const t = { x1: 500, x2: 900, y1: -150, y2: 150 };
  const masque = 2 * Math.atan(150 / 500) * R;
  proche(contour(g, a, t).u, 2 * P * R - masque, 2e-3);
  // trémie au-delà de 6d : ignorée
  const r = calculerPoinconnement({ forme: "circulaire", D: 400, h: 250, dx: 200, dy: 200, Asx: 1000, Asy: 1000, fck: 25, VEd: 300,
    tremie: { x1: 1500, x2: 1800, y1: -100, y2: 100 } });
  assert.ok(r.tremieIgnoree);
});

test("β calculé (6.39) pour un poteau intérieur rectangulaire", () => {
  const r = calculerPoinconnement({ c1: 400, c2: 400, h: 250, dx: 200, dy: 200, Asx: 1000, Asy: 1000, fck: 25, VEd: 500,
    betaMode: "calcul", MEd: 50 });
  const d = 200, W1 = 400 * 400 / 2 + 400 * 400 + 4 * 400 * d + 16 * d * d + 2 * P * d * 400;
  proche(r.beta, 1 + 0.6 * 100 * (1600 + 4 * P * d) / W1);
});

test("armatures : u_out,ef et v_Rd,cs ≥ v_Ed", () => {
  const r = calculerPoinconnement({ c1: 400, c2: 400, h: 250, dx: 200, dy: 200, Asx: 1000, Asy: 1000, fck: 25, VEd: 900 });
  assert.ok(r.arme);
  proche(r.uOut * r.dm * r.vRdc, r.beta * 900e3, 1e-4);
  assert.ok(r.armatures.vRdcs >= r.vEd);
  assert.ok(r.armatures.nCours >= 2);
});
