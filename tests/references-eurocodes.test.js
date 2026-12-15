import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CATEGORIES } from "../lib/ec3/exploitation.js";
import { VB0, TERRAIN } from "../lib/ec3/charges.js";

const lire = f => readFileSync(new URL(`../docs/references/${f}`, import.meta.url), "utf8");

// Le tableau 6.2 de la référence (lignes « libellé | qk | Qk ») doit coïncider avec la table commune.
test("exploitation : la table commune reprend le texte de référence", () => {
  const lignes = lire("exploitation-en1991-1-1.txt").split("\n").map(l => l.replace(/\|\s*$/, "").trim());
  const i = lignes.findIndex(l => l.startsWith("Tableau 6.2"));
  const attendu = { "A - planchers": "A-plancher", "A - escaliers": "A-escalier", "A - balcons": "A-balcon", B: "B", C1: "C1", C2: "C2", C3: "C3", C4: "C4", C5: "C5", D1: "D1", D2: "D2" };
  let n = 0;
  for (let k = i; k < i + 60; k++) {
    const code = attendu[lignes[k]];
    if (!code || !/^[\d.]+$/.test(lignes[k + 1] ?? "")) continue;
    const c = CATEGORIES.find(x => x.code === code);
    assert.equal(c.qk, +lignes[k + 1], `${code} qk`); assert.equal(c.Qk, +lignes[k + 2], `${code} Qk`); n++;
  }
  assert.equal(n, 11);
});
test("vent : v_b,0 et catégories de terrain concordent avec la référence", () => {
  const t = lire("vent-en1991-1-4.txt");
  for (const [r, v] of Object.entries(VB0)) assert.match(t, new RegExp(`région ${r}: ${v}\\b`));
  for (const [cat, [z0, zmin]] of Object.entries(TERRAIN)) assert.ok(new RegExp(`\\b${cat} [^\\n]*?${String(z0).replace(".", "\\.")} ${zmin}\\b`, "s").test(t.replace(/[\r\n|]+/g, " ").replace(/ +/g, " ")), `terrain ${cat}`);
});
