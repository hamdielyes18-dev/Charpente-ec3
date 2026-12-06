// Tests du module Voile de contreventement (EC2) : efforts à la base, dispositions minimales, tranchant, hors plan.
import { test } from "node:test";
import assert from "node:assert/strict";
import { beton, acier, aireBarres } from "../lib/ba/materiaux.js";
import { momentResistantN } from "../lib/ba/poteau.js";
import { effortsBase, phiHorsPlan, calculerVoile } from "../lib/ba/voile.js";

const proche = (v, ref, tol, msg) => assert.ok(Math.abs(v - ref) <= tol * Math.max(1, Math.abs(ref)), `${msg} : ${v} au lieu de ${ref}`);
const C25 = beton(25), B500 = acier(500);
const BASE = { lw: 4, t: 200, hs: 3, NEdMax: 1500, NEdMin: 600, MEd: 2500, VEd: 500, fck: 25, c: 30, phiV: 10, phiH: 8, phiB: 14 };

test("efforts à la base d'un voile console : force en tête et charge répartie", () => {
  assert.deepEqual(effortsBase("tete", { F: 100, H: 12 }), { V: 100, M: 1200 });
  assert.deepEqual(effortsBase("repartie", { w: 10, H: 12 }), { V: 120, M: 720 });
  assert.equal(effortsBase("base", {}), null);
});

test("coefficient Φ (12.11), calcul à la main", () => {
  proche(phiHorsPlan(27.5, 200, 3000), 1.14 * (1 - 0.275) - 0.02 * 15, 1e-12, "Φ = 0,5265");
  proche(phiHorsPlan(10, 200, 0), 0.9, 1e-12, "borné à 1 − 2e/t");
  assert.equal(phiHorsPlan(20, 100, 10000), 0);
});

test("dispositions minimales (§9.6) et effort tranchant, calcul à la main", () => {
  const r = calculerVoile(BASE);
  assert.ok(!r.erreur && r.ok);
  // aciers d'âme : 2 nappes HA10, ≥ 0,002·t par mètre, s ≤ min(3t ; 400)
  assert.ok(r.AvAme >= 0.002 * 200 * 1000 && r.sV <= 400 && r.sV % 5 === 0);
  proche(r.AvAme, 2 * aireBarres(1, 10) * 1000 / r.sV, 1e-12, "A_s,v fourni");
  // tranchant : z = 0,8·l_w, V_Rd,max = t·z·ν1·f_cd/2
  proche(r.VRdMax, 200 * 3200 * 0.6 * (1 - 0.1) * C25.fcd / 2 / 1e3, 1e-12, "V_Rd,max");
  proche(r.AhCalc, 500e3 / (3200 * B500.fyd) * 1000, 1e-12, "A_sh/s = V/(z·f_yd)");
  proche(r.AhMin, Math.max(0.25 * r.AvAme, 0.2 * 1000), 1e-12, "A_sh,min");
  assert.ok(r.AhProv >= r.Ah && r.sH <= 400);
  // hors plan : n = N/l_w + 6M/l_w², e_tot = l0/400 + max(t/30 ; 20)
  proche(r.nMax, 1500 / 4 + 6 * 2500 / 16, 1e-12, "n_max = 1312,5 kN/m");
  proche(r.etot, 7.5 + 20, 1e-12, "e_tot");
  proche(r.nRd, phiHorsPlan(27.5, 200, 3000) * 200 * C25.fcd, 1e-12, "n_Rd");
});

test("flexion composée : potelets les plus légers et moment résistant du poteau réutilisé", () => {
  const r = calculerVoile({ ...BASE, MEd: 3500 });
  const { k, barres, cas } = r.choix;
  assert.ok(r.ok);
  for (const c of cas) proche(c.MRd, momentResistantN(c.N * 1e3, 4000, 200, barres, C25, B500).MRd, 1e-12, "M_Rd");
  // le moment résistant le plus faible correspond à N_min (zone de flexion composée peu comprimée)
  assert.ok(cas[1].MRd < cas[0].MRd);
  // une rangée de moins ne suffit pas
  if (k > 1) assert.ok(r.essai(k - 1).taux > 1);
  // symétrie : barres placées symétriquement par rapport au milieu
  const somme = barres.reduce((s, b) => s + b.A * (b.y - 2000), 0);
  assert.ok(Math.abs(somme) < 1e-6);
});

test("moment excessif, séisme, données invalides", () => {
  const r = calculerVoile({ ...BASE, MEd: 20000 });
  assert.ok(!r.ok && r.verifs.find(v => v.cle === "flexion").taux > 1);
  const s = calculerVoile({ ...BASE, t: 150, hs: 3.5, seisme: true });
  assert.ok(s.verifs.find(v => v.cle === "ep-ec8").taux > 1, "t < h_s/20 = 175 mm");
  assert.match(calculerVoile({ ...BASE, lw: 0.6 }).erreur, /poteau/);
  assert.ok(calculerVoile({ ...BASE, NEdMin: 2000 }).erreur);
  assert.ok(calculerVoile({ ...BASE, t: 80 }).erreur);
});
