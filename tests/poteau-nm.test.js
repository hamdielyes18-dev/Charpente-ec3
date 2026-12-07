// Tests de l'interaction N–M du poteau (EN 1993-1-1 §6.2.9, §6.3.3, annexe B).
// Les valeurs attendues proviennent d'un calcul indépendant (script Python écrit à part, mêmes formules de la norme).
import { test } from "node:test";
import assert from "node:assert/strict";
import { PROFILS } from "../lib/ec3/profils.js";
import { calculerPoteau, psiMoments, cmLineaire, c1Lineaire } from "../lib/ec3/poteau.js";

const profil = n => PROFILS.find(p => p.n === n);
const proche = (val, ref, tol, msg) => assert.ok(Math.abs(val - ref) <= tol, `${msg} : ${val} au lieu de ${ref}`);
const poteau = (nom, fy, N, Ly, Lz, moments) =>
  calculerPoteau({ profil: profil(nom), fy, N, Lcry: Ly, Lcrz: Lz,
    moments: { sensibleDeversement: true, deplacableY: false, deplacableZ: false, MzTete: 0, MzPied: 0, ...moments } });

test("ψ, Cm (tableau B.3) et C1 pour un diagramme linéaire", () => {
  assert.equal(psiMoments(150, -75), -0.5);
  assert.equal(psiMoments(-20, 40), -0.5);
  assert.equal(psiMoments(0, 0), 1);
  assert.equal(cmLineaire(1), 1);
  assert.equal(cmLineaire(-1), 0.4);           // borne 0,4
  proche(c1Lineaire(1), 1.0, 1e-12, "C1(ψ = 1)");
  // valeurs tabulées NCCI SN003 (k = 1) ; l'ancienne formule ENV (1,88 − 1,40ψ + 0,52ψ²) les surestime pour ψ ≤ 0
  proche(c1Lineaire(0), 1.77, 1e-12, "C1(ψ = 0)");
  proche(c1Lineaire(-0.5), 2.33, 1e-12, "C1(ψ = −0,5)");
  proche(c1Lineaire(-1), 2.55, 1e-12, "C1(ψ = −1)");
  proche(c1Lineaire(0.5), 1.31, 1e-12, "C1(ψ = 0,5)");
  proche(c1Lineaire(0.125), (1.77 + 1.52) / 2, 1e-12, "interpolation");
  for (let x = -1; x <= 1; x += 0.05) assert.ok(c1Lineaire(x) <= 1.88 - 1.4 * x + 0.52 * x * x + 1e-12);
});

test("sans moment : aucun terme d'interaction (compression centrée inchangée)", () => {
  const r = poteau("IPE 200", 275, 600, 4, 4, { MyTete: 0, MyPied: 0, LLT: 4 });
  assert.equal(r.avecMoments, false);
  assert.equal(r.verifs.length, 4);
});

test("HEB 300 S355, classe 1, χLT = 1, moments y et z", () => {
  const r = poteau("HEB 300", 355, 1000, 4, 4, { MyTete: 150, MyPied: -75, MzTete: 10, MzPied: 10, LLT: 4 });
  const i = r.interaction;
  assert.equal(i.plastique, true);
  proche(i.LT.C1, 2.33, 1e-9, "C1 (ψ = −0,5, SN003)");
  proche(i.LT.chi, 1, 1e-9, "χLT");
  proche(i.Cmy, 0.4, 1e-9, "Cmy");
  proche(i.kyy, 0.41658, 1e-4, "kyy");
  proche(i.kzz, 1.20223, 1e-4, "kzz");
  proche(i.kyz, 0.72134, 1e-4, "kyz");
  proche(i.kzy, 0.88085, 1e-4, "kzy");
  proche(i.eq661, 0.32200, 1e-4, "éq. 6.61");
  proche(i.eq662, 0.49707, 1e-4, "éq. 6.62");
  proche(i.section.taux, 0.09312, 1e-4, "section §6.2.9");
});

test("IPE 300 S275, classe 2, déversement (χLT < 1)", () => {
  const r = poteau("IPE 300", 275, 200, 5, 5, { MyTete: 60, MyPied: 60, LLT: 5 });
  const i = r.interaction;
  proche(i.LT.chi, 0.54077, 1e-4, "χLT");
  proche(i.kyy, 1.03788, 1e-4, "kyy");
  proche(i.kzy, 0.93381, 1e-4, "kzy");
  proche(i.eq661, 0.81129, 1e-4, "éq. 6.61");
  proche(i.eq662, 1.09638, 1e-4, "éq. 6.62");
  proche(i.section.taux, 0.12070, 1e-4, "section");
  assert.equal(r.ok, false);                   // éq. 6.62 > 1
});

test("nœuds déplaçables selon y : Cmy = 0,9", () => {
  const r = poteau("IPE 300", 275, 200, 5, 5, { MyTete: 60, MyPied: 60, LLT: 5, deplacableY: true });
  proche(r.interaction.Cmy, 0.9, 1e-12, "Cmy");
  proche(r.interaction.kyy, 0.93410, 1e-4, "kyy");
  proche(r.interaction.eq661, 0.74461, 1e-4, "éq. 6.61");
});

test("IPE 270 S355, classe 3 : formules élastiques", () => {
  const r = poteau("IPE 270", 355, 300, 4, 2, { MyTete: 40, MyPied: -20, MzTete: 3, MzPied: 0, LLT: 2 });
  const i = r.interaction;
  assert.equal(r.classes.classe, 3);
  assert.equal(i.plastique, false);
  proche(i.LT.chi, 0.97881, 1e-4, "χLT (C1 = 2,33)");
  proche(i.kyy, 0.42204, 1e-4, "kyy");
  proche(i.kzy, 0.92209, 1e-4, "kzy");
  proche(i.kzz, 0.68415, 1e-4, "kzz");
  proche(i.eq661, 0.40347, 1e-4, "éq. 6.61");
  proche(i.eq662, 0.61039, 1e-4, "éq. 6.62");
  proche(i.section.taux, 0.58301, 1e-4, "section élastique");
});

test("cas limites : N = 0 et moment seul → éq. 6.61 = Cmy·My/(χLT·My,Rk)", () => {
  const r = poteau("IPE 300", 275, 0, 5, 5, { MyTete: 60, MyPied: 60, LLT: 5 });
  const i = r.interaction;
  proche(i.eq661, 1 * 60e6 / (i.LT.chi * i.MyRk), 1e-9, "éq. 6.61");
});

test("UPN avec moment et données invalides : message d'erreur", () => {
  assert.match(poteau("UPN 160", 235, 100, 2, 2, { MyTete: 5, MyPied: 5, LLT: 2 }).erreur, /profilés en U/);
  assert.match(poteau("IPE 300", 275, 100, 4, 4, { MyTete: 5, MyPied: 5, LLT: 0 }).erreur, /maintiens/);
});
