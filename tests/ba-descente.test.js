// Tests du module Descente de charges : poids propres, dégression EN 1991-1-1, cumuls, exemple EGF 170.
import { test } from "node:test";
import assert from "node:assert/strict";
import { alphaN, chargesNiveau, calculerDescente } from "../lib/ba/descente.js";

const proche = (v, ref, tol, msg) => assert.ok(Math.abs(v - ref) <= tol * Math.max(1, Math.abs(ref)), `${msg} : ${v} au lieu de ${ref}`);
const etage = (o = {}) => ({ nom: "N", cat: "B", lx: 6, ly: 7, e: 0.18, gp: 1.28, q: 2.5, qp: 0.8,
  poutres: [{ b: 0.35, h: 0.5, L: 6.6 }], poteau: { b: 0.4, h: 0.4, H: 3 }, an: 1, ...o });

test("coefficient de dégression α_n", () => {
  assert.equal(alphaN(1, "en"), 1);
  assert.equal(alphaN(2, "en"), 1);
  proche(alphaN(5, "en"), (2 + 3 * 0.7) / 5, 1e-12, "α5 EN = 0,82");
  proche(alphaN(5, "an"), 0.5 + 1.36 / 5, 1e-12, "α5 AN = 0,772");
  assert.equal(alphaN(3, "an"), Math.min(1, 0.5 + 1.36 / 3));
  assert.equal(alphaN(10, "aucune"), 1);
});

test("charges d'un niveau, calcul à la main", () => {
  const c = chargesNiveau(etage(), 1.15, 25);
  proche(c.Gdalle, 1.15 * 25 * 42 * 0.18, 1e-12, "dalle");
  proche(c.Gfinitions, 1.15 * 1.28 * 42, 1e-12, "g'");
  proche(c.Gpoutres, 1.15 * 25 * 0.35 * 0.32 * 6.6, 1e-12, "retombée de poutre");
  proche(c.Gpoteau, 25 * 0.16 * 2.82, 1e-12, "poteau sous dalle, sans k");
  proche(c.Qq, 1.15 * 2.5 * 42, 1e-12, "q");
  proche(c.Qcloisons, 1.15 * 0.8 * 42, 1e-12, "q'");
});

test("dégression EN : cumul α_n·ΣQ_A-D + charges non dégressives", () => {
  const niveaux = [etage({ cat: "toiture", q: 1, qp: 0 }), etage(), etage(), etage(), etage()];
  const r = calculerDescente({ k: 1, degression: "en", niveaux });
  const bas = r.lignes[4], c = chargesNiveau(etage(), 1);
  assert.equal(bas.nDeg, 4);
  const Qtoit = 42;
  proche(bas.Qc, alphaN(4, "en") * 4 * c.Qq + 4 * c.Qcloisons + Qtoit, 1e-12, "Q cumulé");
  proche(bas.NEd, 1.35 * bas.Gc + 1.5 * bas.Qc, 1e-12, "N_Ed");
  proche(bas.sigma, bas.NEd / 160, 1e-12, "σ = N_Ed/(b·h)");
  // sans dégression : Q brut
  const s = calculerDescente({ k: 1, degression: "aucune", niveaux });
  proche(s.lignes[4].Qc, s.lignes[4].QcBrut, 1e-12, "aucune dégression");
  assert.ok(s.NEd > r.NEd);
});

test("données invalides", () => {
  assert.ok(calculerDescente({ niveaux: [] }).erreur);
  assert.ok(calculerDescente({ niveaux: [etage({ lx: 0 })] }).erreur);
  assert.ok(calculerDescente({ degression: "manuelle", niveaux: [etage()] }).erreur);   // dégression NF P06-001 retirée
  assert.ok(calculerDescente({ k: 2, niveaux: [etage()] }).erreur);
});
