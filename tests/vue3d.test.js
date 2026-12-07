// Tests des scènes 3D : chaque module a une scène valide, la scène suit les valeurs saisies,
// et la mise à l'échelle la fait tenir dans le cadre.
import { test } from "node:test";
import assert from "node:assert/strict";
import { SCENES, MODULES_3D, sceneDe, aEchelle } from "../lib/vue3d/scenes.js";
import { DOMAINES } from "../app/domaines-data.js";
import { IPE, HE } from "../lib/ec3/profils.js";

const finis = e => [e.x, e.y, e.z, e.w ?? 0, e.h, e.d ?? 0, e.r ?? 0].every(Number.isFinite);
const etendueX = s => { const xs = s.el.filter(e => e.t === "b").flatMap(e => [e.x - e.w / 2, e.x + e.w / 2]); return Math.max(...xs) - Math.min(...xs); };

test("une scène pour chaque module de l'application", () => {
  const ids = DOMAINES.flatMap(d => d.modules.filter(m => m.pret !== false).map(m => m.id));
  for (const id of ids) assert.ok(SCENES[id], `scène manquante : ${id}`);
  assert.equal(MODULES_3D.length, ids.length);
});

test("scènes valides avec les valeurs par défaut et avec des saisies vides ou erronées", () => {
  for (const id of MODULES_3D) for (const p of [{}, { L: "", b: "abc", h: "-3", n: "0" }]) {
    const s = sceneDe(id, p);
    assert.ok(s.el.length > 0, id);
    assert.ok(s.el.every(finis), `coordonnée non finie : ${id}`);
    assert.equal(typeof s.cotes, "string", id);
    assert.ok(!s.cotes.includes("NaN") && !s.cotes.includes("undefined"), `${id} : ${s.cotes}`);
  }
});

test("la scène suit les dimensions saisies (à l'échelle réelle, en mètres)", () => {
  // Poutre BA : longueur L
  assert.ok(Math.abs(etendueX(sceneDe("ba-poutre", { L: "8" })) - 8) < 0.5);
  assert.ok(etendueX(sceneDe("ba-poutre", { L: "12" })) > etendueX(sceneDe("ba-poutre", { L: "6" })) + 5.5);
  // Poutre acier : hauteur du profilé choisi
  const haut = p => { const s = sceneDe("poutre", { profil: p, L: "6" }); return Math.max(...s.el.filter(e => e.m === "acier").map(e => e.y + e.h / 2)); };
  const ipe200 = IPE.find(p => p.n === "IPE 200"), heb500 = HE.find(p => p.n === "HEB 500");
  assert.ok(Math.abs(haut(ipe200) - 0.2) < 1e-9);
  assert.ok(Math.abs(haut(heb500) - 0.5) < 1e-9);
  // Portique : portée
  assert.ok(etendueX(sceneDe("portique", { L: "40" })) > 39);
  // Semelle : dimensions calculées A × B
  const sem = sceneDe("ba-semelle", { A: 2.4, B: 1.8, h: 0.5, D: "1" }).el[0];
  assert.deepEqual([sem.w, sem.d, sem.h], [2.4, 1.8, 0.5]);
});

test("les nombres d'éléments suivent la saisie", () => {
  const compte = (id, p, f) => sceneDe(id, p).el.filter(f).length;
  const boulon = e => e.t === "c" && e.m === "charge";
  assert.equal(compte("assemblage", { n: "6" }, boulon), 6);
  assert.equal(compte("assemblage", { n: "2" }, boulon), 2);
  assert.equal(compte("ba-pieux", { n: "4" }, e => e.t === "c"), 4);
  assert.equal(compte("ba-pieux", { n: "3" }, e => e.t === "c"), 3);
  assert.equal(compte("ba-poteau-circ", { nb: 8 }, e => e.m === "armature"), 8);
  assert.equal(compte("ba-voile-ouvertures", { ouv: [{ x: "1", l: "1" }, { x: "3", l: "1" }, { x: "6", l: "1" }] }, e => e.m === "vitre"), 3);
  assert.ok(sceneDe("ba-descente", { niveaux: 7 }).cotes.startsWith("7 niveaux"));
  assert.ok(sceneDe("pied", { nT: "4" }).cotes.includes("4 tiges"));
});

test("légende : indices écrits _{…} et valeurs au format français", () => {
  assert.match(sceneDe("poteau", { H: "5", Ly: 3.5, Lz: 5 }).cotes, /L_\{cr,y\} = 3,50 m/);
  assert.match(sceneDe("ba-ancrage", { phi: "20", lbd: 800 }).cotes, /l_\{bd\} = 800 mm \(40,0 φ\)/);
});

test("mise à l'échelle : la scène tient dans le cadre et reste centrée", () => {
  for (const id of MODULES_3D) {
    const { el } = aEchelle(sceneDe(id, {}));
    const corps = el.filter(e => e.m !== "sol" || e.h !== 8);
    const xs = corps.filter(e => e.t === "b" && !e.rz).flatMap(e => [e.x - e.w / 2, e.x + e.w / 2]);
    if (xs.length) assert.ok(Math.max(...xs.map(Math.abs)) < 400, `${id} déborde`);
    assert.ok(el.every(finis), id);
  }
  // Une poutre de 12 m et une de 3 m occupent la même largeur à l'écran
  const larg = L => { const { el } = aEchelle(sceneDe("ba-poutre", { L })); return el[0].w; };
  assert.ok(Math.abs(larg("12") - larg("3")) / larg("12") < 0.25);
});
