// Tests du module Section en Té (EC2 §5.3.2.1, §6.1, §6.2.3, §6.2.4, §6.2.5).
import { test } from "node:test";
import assert from "node:assert/strict";
import { calculerSectionTe, largeurParticipante } from "../lib/ba/sectionTe.js";

const proche = (a, b, tol = 1e-3) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a} au lieu de ${b}`);
const base = { bw: 300, h: 700, hf: 150, d: 630, d2: 50, fck: 25, VEd: 0 };

test("largeur participante (5.7)", () => {
  const r = largeurParticipante({ bw: 300, b1: 1000, b2: 1000, l0: 5100 });
  proche(r.beff1, 710); proche(r.beff, 1720);
  assert.equal(largeurParticipante({ bw: 300, b1: 400, b2: 0, l0: 8000 }).beff, 700);       // borné par b_i
});

test("flexion : axe neutre dans la table → section rectangulaire b_eff", () => {
  const r = calculerSectionTe({ ...base, beff: 1500, MEd: 800 });
  assert.equal(r.fl.cas, "table");
  proche(r.MTu, 1500 * 150 * 25 / 1.5 * 555 / 1e6);
  const mu = 800e6 / (1500 * 630 ** 2 * 25 / 1.5), a = 1.25 * (1 - Math.sqrt(1 - 2 * mu));
  proche(r.As, 800e6 / (630 * (1 - 0.4 * a) * 500 / 1.15));
  assert.ok(0.8 * r.fl.x <= 150);
});

test("flexion : axe neutre dans l'âme → débords + âme, équilibre des moments", () => {
  const r = calculerSectionTe({ ...base, beff: 800, MEd: 1300 });
  assert.equal(r.fl.cas, "te");
  const fcd = 25 / 1.5, fyd = 500 / 1.15, F1 = 500 * 150 * fcd;
  proche(r.fl.F1, F1);
  const xw = r.fl.x, Fw = 0.8 * xw * 300 * fcd;
  proche(F1 * 555 + Fw * (630 - 0.4 * xw), 1300e6);                     // moment repris
  proche(r.As * fyd, F1 + Fw);                                          // équilibre des efforts
  assert.ok(0.8 * xw > 150);
});

test("moment négatif : âme seule ; section minimale avec b_eff", () => {
  const r = calculerSectionTe({ ...base, beff: 1500, MEd: -300 });
  assert.equal(r.fl.cas, "negatif"); assert.equal(r.bt, 1500);
  const mu = 300e6 / (300 * 630 ** 2 * 25 / 1.5);
  proche(r.fl.mu, mu);
});

test("jonction table – âme et reprise", () => {
  const r = calculerSectionTe({ ...base, beff: 1500, MEd: 800, VEd: 400, reprise: { surface: "rugueuse", beta: 1, bi: 300, sigman: 0 } });
  const z = 0.9 * 630;
  proche(r.jonction.vEd, 400e3 / z * (600 / 1500) / 150);
  proche(r.jonction.AsfSf, r.jonction.vEd * 150 / (500 / 1.15 * 2));
  proche(r.reprise.vEdi, 400e3 / (z * 300));
  const fctd = 0.7 * 0.3 * 25 ** (2 / 3) / 1.5;
  proche(r.reprise.rhoReq, (r.reprise.vEdi - 0.4 * fctd) / (500 / 1.15 * 0.7));
  assert.ok(calculerSectionTe({ ...base, hf: 800, beff: 1500, MEd: 1 }).erreur);
});
