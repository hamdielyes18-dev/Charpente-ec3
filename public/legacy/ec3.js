// Script d'origine (calculs_charpente_ec3.html) en cours de migration vers React : seul le module Silo y reste ; les modules Poutre, Poteau, Charges neige / vent, Assemblage boulonné et Eaux pluviales sont passés dans lib/ec3/ et app/calculs/.
window.initEc3 = function initEc3() {
const $ = id => document.getElementById(id);
const fmt = (x, d = 1) => Number(x).toLocaleString("fr-FR", { minimumFractionDigits:d, maximumFractionDigits:d });

// ============ UTILITAIRES DE CALCUL ============
function erreur(prefix, msg) {
  $(prefix + "-verdict").innerHTML = `<div class="verdict ko"><span>✖</span><div>${msg}</div></div>`;
  $(prefix + "-res").innerHTML = ""; $(prefix + "-notes").innerHTML = ""; $(prefix + "-detail").innerHTML = "";
}

const valide = (...xs) => xs.every(x => Number.isFinite(x));

// ============ MODULE 6 : SILO RECTANGULAIRE (EN 1991-4, §5.2.1 et §5.7) ============
// Tableau E.1 : [nom, γ max (kN/m³), K moyen, μ moyen (D1, D2, D3), Cop]
const SILO_MAT = [
  ["Blé",                   9.0,  0.54, [0.24,0.38,0.57], 0.5],
  ["Maïs",                  8.0,  0.53, [0.22,0.36,0.53], 0.9],
  ["Sable",                16.0,  0.45, [0.38,0.48,0.57], 0.4],
  ["Cendres volantes",     15.0,  0.46, [0.51,0.62,0.72], 0.5],
  ["Farines",               7.0,  0.36, [0.24,0.33,0.48], 0.6],
  ["Pommes de terre",       8.0,  0.54, [0.33,0.38,0.48], 0.5],
  ["Sucre",                 9.5,  0.50, [0.46,0.51,0.56], 0.4],
  ["Phosphate",            22.0,  0.56, [0.39,0.49,0.54], 0.5],
  ["Clinker de laitier",   12.0,  0.45, [0.48,0.57,0.67], 0.6],
  ["Poudre de calcaire",   13.0,  0.54, [0.41,0.51,0.56], 0.5],
  ["Pellets de betterave",  7.0,  0.52, [0.35,0.44,0.54], 0.5],
  ["Pellets de minerai de fer", 22.0, 0.52, [0.49,0.54,0.59], 0.5]
];
document.querySelectorAll("select[data-fill-silo]").forEach(sel => SILO_MAT.forEach((m, i) => {
  const o = document.createElement("option");
  o.value = i; o.textContent = m[0];
  if (m[0] === "Blé") o.selected = true;
  sel.appendChild(o);
}));

function calcSilo() {
  const i = +$("s-mat").value, mat = SILO_MAT[i];
  const [, gamma, K, mus, Cop] = mat;
  const mu = mus[+$("s-mu").value];
  const a = +$("s-a").value, b = +$("s-b").value, hc = +$("s-hc").value, ef = +$("s-ef").value;
  if (!valide(a, b, hc, ef) || a <= 0 || b <= 0 || hc <= 0 || ef < 0)
    return erreur("s", "Vérifiez les dimensions (positives) et l'excentrement (≥ 0).");

  const A = a * b, U = 2 * (a + b), dc = 4 * A / U;          // dc = 4A/U (dimension caractéristique, à vérifier fig. 1.1d)
  const elancement = hc / dc;
  const zo = A / (mu * K * U);                                 // éq. (5.5)
  const pho = gamma * zo;                                      // éq. (5.4)
  const YJ = z => 1 - Math.exp(-z / zo);                       // éq. (5.6)
  const phf = z => pho * YJ(z);                                // éq. (5.1)
  const pwf = z => mu * phf(z);                                // éq. (5.2)
  const pvf = z => phf(z) / K;                                 // éq. (5.3)
  const nzSk = z => pho * (z - zo * YJ(z));                    // éq. (5.7)

  const E = 2 * ef / dc;
  let Cpf = 0.21 * Cop * (1 + 2 * E * E) * (1 - Math.exp(-1.5 * (elancement - 1)));  // éq. (5.9) à vérifier
  if (Cpf < 0) Cpf = 0;                                        // éq. (5.11)
  const ppf = Cpf * phf(hc);                                   // éq. (5.8)
  const ppfnc = 0.36 * ppf;                                    // éq. (5.17), paroi non circulaire
  const hs = Math.min(dc / 16, 0.2 * dc);                      // éq. (5.12)

  let verdict, classe;
  if (elancement >= 2) { classe = "silo élancé (§5.2)"; verdict = `<div class="verdict ok"><span>✔</span><div>Charges calculées : ${classe}<small>hc/dc = ${fmt(elancement, 2)} ≥ 2.</small></div></div>`; }
  else if (elancement > 1) { classe = "silo d'élancement intermédiaire"; verdict = `<div class="verdict ko"><span>✖</span><div>Silo d'élancement intermédiaire (1 &lt; hc/dc &lt; 2) : non traité ici (§5.3).</div></div>`; }
  else { classe = "silo peu élancé"; verdict = `<div class="verdict ko"><span>✖</span><div>Silo peu élancé (hc/dc ≤ 1) : non traité ici (§5.3).</div></div>`; }

  $("s-verdict").innerHTML = verdict;
  const rows = [
    ["Aire de la section", `A = a·b`, `${fmt(A, 2)} m²`],
    ["Périmètre intérieur", `U = 2(a+b)`, `${fmt(U, 2)} m`],
    ["Dimension caractéristique", `d<sub>c</sub> = 4A/U`, `${fmt(dc, 2)} m`],
    ["Élancement", `h<sub>c</sub>/d<sub>c</sub>`, `${fmt(elancement, 2)}`],
    ["Profondeur caractéristique", `z<sub>o</sub> = A/(μ·K·U)`, `${fmt(zo, 3)} m`],
    ["Pression horizontale max. (base)", `p<sub>hf</sub>(h<sub>c</sub>) = γ·z<sub>o</sub>·Y<sub>J</sub>`, `${fmt(phf(hc), 2)} kN/m²`],
    ["Frottement de paroi max.", `p<sub>wf</sub> = μ·p<sub>hf</sub>`, `${fmt(pwf(hc), 2)} kN/m²`],
    ["Pression verticale max.", `p<sub>vf</sub> = p<sub>hf</sub>/K`, `${fmt(pvf(hc), 2)} kN/m²`],
    ["Effort vertical dans la paroi max.", `n<sub>zSk</sub>(h<sub>c</sub>)`, `${fmt(nzSk(hc), 2)} kN/m`],
    ["Coefficient de pression localisée", `C<sub>pf</sub> (éq. 5.9)`, `${fmt(Cpf, 3)}`],
    ["Pression localisée de référence", `p<sub>pf</sub> = C<sub>pf</sub>·p<sub>hf</sub>`, `${fmt(ppf, 2)} kN/m²`],
    ["Pression localisée, paroi non circulaire", `p<sub>pf,nc</sub> = 0,36·p<sub>pf</sub>`, `${fmt(ppfnc, 2)} kN/m²`],
    ["Hauteur de la zone localisée", `s = min(d<sub>c</sub>/16 ; 0,2 d<sub>c</sub>)`, `${fmt(hs, 2)} m`]
  ];
  $("s-res").innerHTML = rows.map(r => `<tr><td>${r[0]}</td><td class="formula">${r[1]}</td><td class="num"><strong>${r[2]}</strong></td></tr>`).join("");

  let prof = "";
  for (let k = 1; k <= 4; k++) {
    const z = hc * k / 4;
    prof += `<tr><td class="num">${fmt(z, 2)}</td><td class="num">${fmt(phf(z), 2)}</td><td class="num">${fmt(pwf(z), 2)}</td><td class="num">${fmt(pvf(z), 2)}</td><td class="num">${fmt(nzSk(z), 2)}</td></tr>`;
  }
  $("s-prof").innerHTML = prof;

  $("s-notes").innerHTML = `<div class="note"><strong>Matériau :</strong> ${mat[0]} — γ = ${fmt(gamma, 1)} kN/m³, K = ${fmt(K, 2)}, μ = ${fmt(mu, 2)} (type ${["D1","D2","D3"][+$("s-mu").value]}), C<sub>op</sub> = ${fmt(Cop, 1)}. Classe : ${classe}. Valeurs caractéristiques, sans coefficients partiels.</div>`;
  $("s-detail").innerHTML = `
    Matériau : γ = ${fmt(gamma, 1)} kN/m³ ; K = ${fmt(K, 2)} ; μ = ${fmt(mu, 2)} ; C<sub>op</sub> = ${fmt(Cop, 1)}<br>
    z<sub>o</sub> = A/(μ·K·U) = ${fmt(A, 2)}/(${fmt(mu, 2)}·${fmt(K, 2)}·${fmt(U, 2)}) = <strong>${fmt(zo, 3)} m</strong><br>
    p<sub>ho</sub> = γ·z<sub>o</sub> = ${fmt(gamma, 1)}·${fmt(zo, 3)} = <strong>${fmt(pho, 2)} kN/m²</strong><br>
    Y<sub>J</sub>(z) = 1 − exp(−z/z<sub>o</sub>) ; p<sub>hf</sub>(z) = p<sub>ho</sub>·Y<sub>J</sub>(z) ; p<sub>wf</sub> = μ·p<sub>hf</sub> ; p<sub>vf</sub> = p<sub>hf</sub>/K<br>
    E = 2e<sub>f</sub>/d<sub>c</sub> = ${fmt(E, 3)} ; C<sub>pf</sub> = 0,21·C<sub>op</sub>·(1+2E²)·(1−exp(−1,5(h<sub>c</sub>/d<sub>c</sub>−1))) = ${fmt(Cpf, 3)}`;
}

// ============ NAVIGATION ============
// Les onglets et l'ouverture par #ancre sont gérés par React (app/calculs/Calculs.js),
// qui appelle window.EC3_CALC[module]() à l'affichage d'un onglet.
const CALC = { silo: calcSilo };
window.EC3_CALC = CALC;
// Seulement les modules de ce script (les modules React gèrent leurs propres champs).
document.querySelectorAll(".panel input, .panel select").forEach(el => {
  const calc = CALC[el.closest(".panel").id];
  if (!calc) return;
  el.addEventListener("input", calc);
  el.addEventListener("change", calc);
});
Object.values(CALC).forEach(f => f());
};
