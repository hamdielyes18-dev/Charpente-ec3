// Tests des modules : semelle excentrée (longrine de redressement), semelle circulaire, portance EC7,
// contreventement, radier général.
import { test } from "node:test";
import assert from "node:assert/strict";
import { calculerSemelleExcentree, redressement } from "../lib/ba/semelleExcentree.js";
import { calculerSemelleCirculaire, tirantCirculaire } from "../lib/ba/semelleCirculaire.js";
import { calculerPortance, facteursPortance } from "../lib/ba/portance.js";
import { calculerContreventement } from "../lib/ba/contreventement.js";
import { calculerRadier } from "../lib/ba/radier.js";

const proche = (x, y, tol = 1e-9) => assert.ok(Math.abs(x - y) <= tol * Math.max(1, Math.abs(y)), `${x} ≠ ${y}`);

test("semelle excentrée : équilibre de la longrine et contrainte au sol", () => {
  const { R1, dN } = redressement(500, 5, 0.6);
  proche(R1 - dN, 500);                                      // équilibre vertical
  proche(R1 * (5 - 0.6), 500 * 5);                           // moments autour du poteau 2
  const r = calculerSemelleExcentree({ N1G: 400, N1Q: 150, N2G: 600, a1: 0.3, b1: 0.3, L: 5, sigmaAdm: 250, B1: 1.6, h1: 0.5,
    bl: 300, hl: 700, fck: 25, c: 35, phi: 16, phiT: 8, phiS: 12 });
  assert.ok(!r.erreur, r.erreur);
  proche(r.e, (r.A1 - 0.3) / 2);
  proche(r.q, (r.ser.R1 + 25 * r.A1 * 1.6 * 0.5) / (r.A1 * 1.6));
  assert.ok(r.q <= 250 + 1e-9);
  proche(r.MEd, (1.35 * 400 + 1.5 * 150) * r.e);
  proche(r.VEd, r.elu.dN);
});

test("semelle circulaire : effort de tirant intégré sur le demi-disque", () => {
  // intégration numérique de la poussée projetée : p·(1 − b/D)/d ∫∫ r² cos φ dr dφ
  const N = 1000, D = 2.4, b = 0.4, dmm = 500, p = 4 * N / (Math.PI * D * D);
  let T = 0; const n = 400;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const r = (i + 0.5) / n * D / 2, phi = -Math.PI / 2 + (j + 0.5) / n * Math.PI;
    T += p * r * (D / 2 / n) * (Math.PI / n) * r * (1 - b / D) / (dmm / 1000) * Math.cos(phi);
  }
  proche(tirantCirculaire(N, D, b, dmm), T, 1e-4);
  const s = calculerSemelleCirculaire({ b: 0.4, G: 800, Q: 300, sigmaAdm: 300, h: 0.6, fck: 25, c: 50, phi: 14 });
  assert.ok(!s.erreur, s.erreur);
  assert.ok(s.q <= 300 + 1e-9 && s.D >= s.Dcalc);
});

test("portance EC7 annexe D : facteurs tabulés et cas non drainé", () => {
  const f = facteursPortance(30);
  proche(f.Nq, 18.401, 1e-4); proche(f.Nc, 30.140, 1e-4); proche(f.Ng, 20.093, 1e-4);   // valeurs classiques (base rugueuse)
  const u = calculerPortance({ B: 2, L: 2, D: 1, V: 500, mode: "non-draine", cu: 50, gamma: 18, gammaRdv: 1 });
  proche(u.Rk, ((Math.PI + 2) * 50 * 1.2 + 18) * 4);
  proche(u.Rd, u.Rk / 1.4);
  const dr = calculerPortance({ B: 2, L: 20, D: 1, V: 1000, mode: "draine", phi: 30, c: 0, gamma: 18, gammaRdv: 1 });
  proche(dr.Rk, (18 * 18.401 * (1 + 0.1 * 0.5) + 0.5 * 18 * 2 * 20.093 * 0.97) * 40, 1e-4);
});

test("contreventement : équilibre des forces et des moments", () => {
  const voiles = [
    { nom: "V1", x: 0, y: 5, dir: "y", l: 4, t: 0.2 }, { nom: "V2", x: 12, y: 5, dir: "y", l: 6, t: 0.2 },
    { nom: "V3", x: 6, y: 0, dir: "x", l: 5, t: 0.2 }, { nom: "V4", x: 6, y: 10, dir: "x", l: 5, t: 0.2 },
  ];
  const r = calculerContreventement({ voiles, Fx: 0, Fy: 100, xm: 6, ym: 5, Lx: 12, Ly: 10, ea: 0.05 });
  assert.ok(!r.erreur, r.erreur);
  for (const c of r.cas) {
    const Fyw = r.voiles.reduce((s, v, i) => s + (v.dir === "y" ? c.efforts[i] : 0), 0);
    const Fxw = r.voiles.reduce((s, v, i) => s + (v.dir === "x" ? c.efforts[i] : 0), 0);
    proche(Fyw, 100); proche(Fxw, 0, 1e-9);
    // moment autour de l'origine : Σ(x·F_y − y·F_x) = x_m'·F_y avec x_m' = x_r + e
    const M = r.voiles.reduce((s, v, i) => s + (v.dir === "y" ? v.x * c.efforts[i] : -v.y * c.efforts[i]), 0);
    proche(M, (r.xr + c.e) * 100, 1e-9);
  }
  proche(r.xr, (0 * 64 + 12 * 216) / (64 + 216));
});

test("radier : contrainte au sol, moments de la méthode des portiques", () => {
  const r = calculerRadier({ lx: 6, ly: 6, NG: 1200, NQ: 400, c1: 400, c2: 400, h: 600, sigmaAdm: 150, fck: 25, c: 50, phi: 16 });
  assert.ok(!r.erreur, r.erreur);
  proche(r.q, 1600 / 36 + 15);
  proche(r.pu, (1.35 * 1200 + 1.5 * 400) / 36);
  proche(r.X.M0, r.pu * 6 * 36 / 8);
  proche(r.X.appuiBande.Mm, 0.75 * 0.65 * r.X.M0 / 3);
  assert.ok(r.verifs.some(v => v.cle.startsWith("poin-")));
});
