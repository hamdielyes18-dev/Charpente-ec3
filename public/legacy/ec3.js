// Script d'origine (calculs_charpente_ec3.html) en cours de migration vers React : les modules Poutre et Poteau sont passés dans lib/ec3/ et app/calculs/.
window.initEc3 = function initEc3() {
// ============ DONNÉES ============
// Boulons : aire résistante As (mm²), diamètre d, trou d0 = d + 2 mm
const BOLT = { 12:{As:84.3,d:12}, 16:{As:157,d:16}, 20:{As:245,d:20}, 24:{As:353,d:24} };
const FUB = { "4.6":400, "8.8":800, "10.9":1000 };
const ALPHA_V = { "4.6":0.6, "8.8":0.6, "10.9":0.5 };

// Neige (EN 1991-1-3, annexe nationale) : sk0 par zone, kN/m², altitude ≤ 200 m
const SK0 = { A1:0.45, A2:0.45, B1:0.55, B2:0.55, C1:0.65, C2:0.65, D:0.90, E:1.40 };
// Vent : vb,0 par région (m/s) et paramètres de terrain (z0 en m, zmin en m)
const VB0 = { 1:22, 2:24, 3:26, 4:28 };
const TERRAIN = { "0":[0.005,1], "II":[0.05,2], "IIIa":[0.2,5], "IIIb":[0.5,9], "IV":[1,15] };

const GM2 = 1.25;
const $ = id => document.getElementById(id);
const fmt = (x, d = 1) => Number(x).toLocaleString("fr-FR", { minimumFractionDigits:d, maximumFractionDigits:d });

// ============ UTILITAIRES DE CALCUL ============
// Surcharge de neige d'altitude (annexe nationale), A en m
function deltaS(zone, A) {
  if (A <= 200) return 0;
  if (zone === "E") {
    if (A <= 500) return 1.5 * A / 1000 - 0.30;
    if (A <= 1000) return 3.5 * A / 1000 - 1.30;
    return 7.0 * A / 1000 - 4.80;
  }
  if (A <= 500) return A / 1000 - 0.20;
  if (A <= 1000) return 1.5 * A / 1000 - 0.45;
  return 3.5 * A / 1000 - 2.45;
}

// Coefficient d'exposition ce(z), EN 1991-1-4 (éq. 4.7, à vérifier dans le texte)
function coefExpo(z, cat) {
  const [z0, zmin] = TERRAIN[cat];
  const zz = Math.max(z, zmin);
  const kr = 0.19 * Math.pow(z0 / 0.05, 0.07);
  const ln = Math.log(zz / z0);
  return kr * kr * ln * (7 + ln);
}

// Rendu générique : lignes [nom, sollicitation, résistance, taux]
function ligne(nom, sol, res, taux) {
  const ok = taux <= 1, pct = Math.min(taux * 100, 100);
  return `<tr><td>${nom}</td><td class="num">${sol}</td><td class="num">${res}</td>
    <td class="num"><strong>${fmt(taux * 100, 0)} %</strong></td>
    <td style="min-width:110px"><div class="bar"><span class="${ok ? "" : "ko"}" style="width:${pct}%"></span></div>
    <span class="badge ${ok ? "ok" : "ko"}">${ok ? "OK" : "NON VÉRIFIÉ"}</span></td></tr>`;
}

function afficher(prefix, rows, notes, detail) {
  const max = Math.max(...rows.map(r => r[3]));
  const ok = max <= 1;
  $(prefix + "-verdict").innerHTML = `<div class="verdict ${ok ? "ok" : "ko"}"><span>${ok ? "✔" : "✖"}</span>
    <div>${ok ? "Vérification satisfaite" : "Vérification non satisfaite"}<small>Taux maximal : ${fmt(max * 100, 0)} %</small></div></div>`;
  $(prefix + "-res").innerHTML = rows.map(r => ligne(...r)).join("");
  $(prefix + "-notes").innerHTML = notes ? `<div class="note">${notes}</div>` : "";
  $(prefix + "-detail").innerHTML = detail;
}

function erreur(prefix, msg) {
  $(prefix + "-verdict").innerHTML = `<div class="verdict ko"><span>✖</span><div>${msg}</div></div>`;
  $(prefix + "-res").innerHTML = ""; $(prefix + "-notes").innerHTML = ""; $(prefix + "-detail").innerHTML = "";
}

const valide = (...xs) => xs.every(x => Number.isFinite(x));

// ============ MODULE 3 : CHARGES NEIGE / VENT ============
function calcCharges() {
  // Neige
  const zone = $("c-zone").value, A = +$("c-alt").value;
  const mu = +$("c-mu").value, ceN = +$("c-ce").value, ct = +$("c-ct").value;
  // Vent
  const reg = +$("c-region").value, cat = $("c-terrain").value;
  const z = +$("c-z").value, cpe = +$("c-cpe").value;

  if (!valide(A, mu, ceN, ct, z, cpe) || A < 0 || A > 2000 || z <= 0)
    return erreur("c", "Vérifiez les données : altitude entre 0 et 2000 m, hauteur z > 0.");

  const sk0 = SK0[zone], dS = deltaS(zone, A), sk = sk0 + dS;   // kN/m²
  const s = mu * ceN * ct * sk;                                    // kN/m²  (EN 1991-1-3 §5.2)

  const vb = VB0[reg];
  const rho = 1.225;
  const qb = 0.5 * rho * vb * vb / 1000;                           // kN/m²
  const ceZ = coefExpo(z, cat);
  const qp = ceZ * qb;                                             // kN/m²
  const w = qp * cpe;                                              // kN/m²

  const rows = [
    ["Neige sur toiture", `s = μ·C<sub>e</sub>·C<sub>t</sub>·s<sub>k</sub>`, `${fmt(s, 3)} kN/m²`],
    ["Pression de base du vent", `q<sub>b</sub> = ½·ρ·v<sub>b</sub>²`, `${fmt(qb, 3)} kN/m²`],
    ["Coefficient d'exposition", `c<sub>e</sub>(z)`, `${fmt(ceZ, 3)}`],
    ["Pression de pointe", `q<sub>p</sub> = c<sub>e</sub>(z)·q<sub>b</sub>`, `${fmt(qp, 3)} kN/m²`],
    ["Pression sur surface", `w = c<sub>pe</sub>·q<sub>p</sub>`, `${fmt(w, 3)} kN/m²`]
  ];

  $("c-verdict").innerHTML = `<div class="verdict ok"><span>ℹ</span><div>Charges de référence calculées
    <small>À combiner avec les coefficients de combinaison et les cas de charge (EN 1990).</small></div></div>`;
  $("c-res").innerHTML = rows.map(r => `<tr><td>${r[0]}</td><td class="formula">${r[1]}</td><td class="num"><strong>${r[2]}</strong></td></tr>`).join("");
  $("c-notes").innerHTML = `<div class="note"><strong>À confirmer :</strong> zone de neige, région de vent et leurs valeurs (s<sub>k0</sub>, v<sub>b,0</sub>) doivent être reprises de l'annexe nationale française pour votre département. Les lois d'altitude et le coefficient ce(z) (éq. 4.7 de l'EN 1991-1-4) sont à vérifier dans le texte. Le vent ne traite pas ici les effets de site, la dépression sur acrotère ni les cas combinés de toiture.</div>`;
  $("c-detail").innerHTML = `
    Neige : s<sub>k</sub> = s<sub>k0</sub> + δ<sub>s</sub> = ${fmt(sk0, 2)} + ${fmt(dS, 3)} = <strong>${fmt(sk, 3)} kN/m²</strong> (zone ${zone}, A = ${fmt(A, 0)} m)<br>
    s = ${fmt(mu, 2)} × ${fmt(ceN, 2)} × ${fmt(ct, 2)} × ${fmt(sk, 3)} = <strong>${fmt(s, 3)} kN/m²</strong><br><br>
    Vent : q<sub>b</sub> = 0,5 × 1,225 × ${fmt(vb, 0)}² / 1000 = <strong>${fmt(qb, 3)} kN/m²</strong> (région ${reg})<br>
    c<sub>e</sub>(z) à z = ${fmt(z, 1)} m, terrain ${cat} → <strong>${fmt(ceZ, 3)}</strong><br>
    q<sub>p</sub> = ${fmt(ceZ, 3)} × ${fmt(qb, 3)} = <strong>${fmt(qp, 3)} kN/m²</strong><br>
    w = ${fmt(cpe, 2)} × ${fmt(qp, 3)} = <strong>${fmt(w, 3)} kN/m²</strong>`;
}

// ============ MODULE 4 : ASSEMBLAGE BOULONNÉ ============
function calcAssemblage() {
  const d = +$("a-d").value, b = BOLT[d];
  const cls = $("a-classe").value, fub = FUB[cls], av = ALPHA_V[cls];
  const m = +$("a-plans").value, n = +$("a-n").value, e1 = +$("a-e1").value;
  const t = +$("a-t").value, fu = +$("a-fu").value;
  const V = +$("a-V").value, N = +$("a-N").value;
  if (!valide(n, e1, t, V, N) || n < 1 || t <= 0) return erreur("a", "Vérifiez les données (nombre de boulons ≥ 1, épaisseur > 0).");

  const d0 = d + 2;
  const Fv = av * fub * b.As * m / GM2 / 1000;           // kN par boulon (cisaillement, section résistante)
  const alphaB = Math.min(e1 / (3 * d0), fub / fu, 1);   // EC3 Tab. 3.4 (direction de l'effort)
  const Fb = 2.5 * alphaB * fu * d * t / GM2 / 1000;     // kN par boulon (pression diamétrale, k1 = 2,5)
  const Ft = 0.9 * fub * b.As / GM2 / 1000;              // kN par boulon (traction, k2 = 0,9)

  const Fvd = V / n, Ftd = N / n;                        // kN par boulon
  const tauxV = Fvd / Fv, tauxB = Fvd / Fb, tauxT = Ftd / Ft;
  const tauxI = Fvd / Fv + Ftd / (1.4 * Ft);             // EC3 Tab. 3.4 : interaction cisaillement-traction

  const rows = [
    ["Cisaillement du boulon", `F<sub>v,Ed</sub> = ${fmt(Fvd, 1)} kN`, `F<sub>v,Rd</sub> = ${fmt(Fv, 1)} kN`, tauxV],
    ["Pression diamétrale", `F<sub>v,Ed</sub> = ${fmt(Fvd, 1)} kN`, `F<sub>b,Rd</sub> = ${fmt(Fb, 1)} kN`, tauxB],
    ["Traction du boulon", `F<sub>t,Ed</sub> = ${fmt(Ftd, 1)} kN`, `F<sub>t,Rd</sub> = ${fmt(Ft, 1)} kN`, tauxT],
    ["Interaction cis. + trac.", `F<sub>v,Ed</sub>/F<sub>v,Rd</sub> + F<sub>t,Ed</sub>/(1,4·F<sub>t,Rd</sub>)`, `≤ 1`, tauxI]
  ];

  const notes = `<strong>Hypothèses :</strong> boulons non précontraints (catégorie A), section résistante A<sub>s</sub> prise pour le cisaillement (plan dans les filets, prudent). Distance e<sub>1</sub> donnée par l'utilisateur ; pas de vérification des pinces e<sub>2</sub>, p<sub>1</sub>, p<sub>2</sub>, ni de la section nette de la plaque, ni de l'effet de levier en traction.`;

  const detail = `
    d = M${d}, classe ${cls} → f<sub>ub</sub> = ${fub} MPa, A<sub>s</sub> = ${b.As} mm², d<sub>0</sub> = ${d0} mm<br>
    F<sub>v,Rd</sub> = α<sub>v</sub>·f<sub>ub</sub>·A<sub>s</sub>·m/γ<sub>M2</sub> = ${av}·${fub}·${b.As}·${m}/1,25 = <strong>${fmt(Fv, 1)} kN</strong><br>
    α<sub>b</sub> = min(e<sub>1</sub>/(3d<sub>0</sub>) ; f<sub>ub</sub>/f<sub>u</sub> ; 1) = <strong>${fmt(alphaB, 3)}</strong><br>
    F<sub>b,Rd</sub> = 2,5·α<sub>b</sub>·f<sub>u</sub>·d·t/γ<sub>M2</sub> = <strong>${fmt(Fb, 1)} kN</strong><br>
    F<sub>t,Rd</sub> = 0,9·f<sub>ub</sub>·A<sub>s</sub>/γ<sub>M2</sub> = <strong>${fmt(Ft, 1)} kN</strong><br>
    Efforts par boulon : V/n = ${fmt(V, 1)}/${n} = ${fmt(Fvd, 2)} kN ; N/n = ${fmt(Ftd, 2)} kN`;

  afficher("a", rows, notes, detail);
}

// ============ MODULE 5 : EAUX PLUVIALES (DTU 60.11, partie II) ============
// Tableau 1 : section de gouttière demi-circulaire (cm²), surface en plan (m²) x pente (mm/m)
const PENTES_DTU = [1, 2, 3, 5, 7, 10, 15, 20];
const DTU_GOUTTIERE = [
  [20,  [65,50,45,35,35,30,25,20]],     [30,  [85,70,60,50,45,40,35,30]],
  [40,  [105,80,70,60,55,50,40,35]],    [50,  [120,95,85,70,65,55,50,45]],
  [60,  [140,110,95,80,70,60,55,50]],   [70,  [155,120,105,90,80,70,60,55]],
  [80,  [170,135,115,95,85,75,65,60]],  [90,  [185,145,125,100,95,85,70,65]],
  [100, [200,155,135,115,100,90,80,70]], [110, [215,170,145,120,110,95,85,75]],
  [120, [230,180,155,130,115,100,90,80]], [130, [240,190,165,135,120,105,95,85]],
  [140, [255,200,170,145,130,115,100,90]], [150, [265,210,180,150,135,120,105,95]],
  [160, [280,220,190,160,140,125,110,100]], [170, [290,230,200,165,145,130,115,100]],
  [180, [305,240,205,170,150,135,120,105]], [200, [330,255,220,185,165,145,125,115]],
  [250, [385,300,260,215,190,170,145,135]], [300, [440,340,295,245,220,195,165,150]],
  [350, [490,380,330,275,245,215,185,170]], [400, [540,420,365,305,270,235,205,185]],
  [450, [585,460,395,330,290,255,225,200]], [500, [635,490,425,355,315,275,240,215]],
  [600, [720,560,485,405,360,315,275,245]], [700, [805,630,540,450,400,350,305,275]],
  [800, [890,690,595,495,440,385,335,305]], [900, [965,750,650,540,480,420,365,330]],
  [1000,[1045,810,700,585,515,455,395,355]]
];

// Tableaux 2 et 3 : diamètre intérieur (cm) -> surface en plan desservie maximale (m²)
const DTU_DESCENTE = {
  "31":  [[6,40],[7,55],[8,71],[9,91],[10,113],[11,136],[12,161],[13,190],[14,220],[15,253],[16,287]],
  "32m": [[17,287],[18,287],[19,287],[20,314],[21,346],[22,380],[23,415],[24,452],[25,490],[26,530],[27,570],[28,615],[29,660],[30,700],[31,755],[32,805],[33,855],[34,908],[35,960],[36,1000]],
  "32c": [[17,324],[18,363],[19,406],[20,449],[21,494],[22,543],[23,593],[24,646],[25,700],[26,758],[27,815],[28,880],[29,945],[30,1000]]
};


function calcGouttiere() {
  const S = +$("v-S").value, debit = +$("v-debit").value, ng = +$("v-ng").value;
  const p = +$("v-pente").value, f = +$("v-forme").value, cs = +$("v-cs").value;
  const sp = $("v-sprop").value.trim();
  if (!valide(S, debit, ng, p, f, cs) || S <= 0 || debit <= 0 || ng < 1 || p <= 0 || cs <= 0)
    return $("v-res-g").innerHTML = `<div class="verdict ko"><span>✖</span><div>Vérifiez les données (surface, débit, nombre de gouttières, pente positifs).</div></div>`;

  const Seff = (S / ng) * (debit / 3) * cs;     // surface équivalente à 3 l/min/m², par gouttière
  if (Seff > 1000) return $("v-res-g").innerHTML = `<div class="verdict ko"><span>✖</span><div>Surface par gouttière supérieure à 1000 m² : hors tableau, calcul par la formule de Bazin (DTU 60.11, partie I §3.3).</div></div>`;
  const [sRet, sections] = DTU_GOUTTIERE.find(r => Seff <= r[0]);
  let col = 0;
  PENTES_DTU.forEach((pc, i) => { if (pc <= p) col = i; });
  const pRet = PENTES_DTU[col];
  const base = sections[col], requise = base * f;
  const libForme = { "1":"demi-circulaire", "1.1":"rectangulaire ou trapézoïdale", "1.2":"triangulaire" }[String(f)];

  let verdict = `<div class="verdict ok"><span>✔</span><div>Section requise : ${fmt(requise, 0)} cm² par gouttière
      <small>Forme ${libForme}, pente retenue ${pRet} mm/m, ${ng} gouttière(s), surface équivalente ${fmt(Seff, 0)} m² par gouttière.</small></div></div>`;
  let ligneSp = "";
  if (sp !== "") {
    const sprop = +sp, ok = sprop >= requise;
    verdict = `<div class="verdict ${ok ? "ok" : "ko"}"><span>${ok ? "✔" : "✖"}</span><div>Section proposée ${fmt(sprop, 0)} cm² : ${ok ? "suffisante" : "insuffisante"}
      <small>Section requise ${fmt(requise, 0)} cm² par gouttière.</small></div></div>`;
    ligneSp = `<tr><td>Section proposée</td><td class="num">${fmt(sprop, 0)} cm²</td></tr>`;
  }
  $("v-res-g").innerHTML = verdict + `
    <table><thead><tr><th>Donnée</th><th>Valeur</th></tr></thead><tbody>
      <tr><td>Surface équivalente par gouttière</td><td class="num">${fmt(Seff, 1)} m²</td></tr>
      <tr><td>Ligne du tableau 1 retenue</td><td class="num">${sRet} m²</td></tr>
      <tr><td>Colonne de pente retenue</td><td class="num">${pRet} mm/m</td></tr>
      <tr><td>Section de base (demi-circulaire)</td><td class="num">${base} cm²</td></tr>
      <tr><td>Majoration de forme × coefficient de sécurité</td><td class="num">× ${f} × ${cs}</td></tr>
      <tr><td><strong>Section requise par gouttière</strong></td><td class="num"><strong>${fmt(requise, 0)} cm²</strong></td></tr>
      ${ligneSp}
    </tbody></table>`;
}

function calcDescente() {
  const S = +$("v-S").value, debit = +$("v-debit").value, nd = +$("v-nd").value;
  const mode = $("v-mode").value, cs = +$("v-cs2").value, dmin = +$("v-dmin").value;
  const dp = $("v-dprop").value.trim();
  if (!valide(S, debit, nd, cs, dmin) || S <= 0 || debit <= 0 || nd < 1 || cs <= 0)
    return $("v-res-d").innerHTML = `<div class="verdict ko"><span>✖</span><div>Vérifiez les données (surface, débit, nombre de descentes positifs).</div></div>`;

  const Seff = (S / nd) * (debit / 3) * cs;      // surface équivalente à 3 l/min/m², par descente
  const ligne = DTU_DESCENTE[mode].find(r => Seff <= r[1]);
  if (!ligne) return $("v-res-d").innerHTML = `<div class="verdict ko"><span>✖</span><div>Surface par descente trop grande pour un seul tuyau : augmenter le nombre de descentes ou regrouper (DTU 60.11, partie II, §5).</div></div>`;
  let dcm = ligne[0];
  const dcmMin = Math.ceil(dmin / 10);
  if (dcm < dcmMin) dcm = dcmMin;
  const capacite = dcm === ligne[0] ? ligne[1] : `≥ ${ligne[1]}`;   // diamètre imposé par dmin : capacité au moins égale
  const section = Math.PI * (dcm / 2) ** 2;      // cm²
  const cas = { "31":"sans revêtement d'étanchéité (tableau 2)", "32m":"revêtement d'étanchéité, moignon cylindrique (tableau 3)", "32c":"revêtement d'étanchéité, large cône ou cuvette (tableau 3)" }[mode];

  let verdict = `<div class="verdict ok"><span>✔</span><div>Diamètre intérieur retenu : ${dcm * 10} mm
      <small>${cas} — ${nd} descente(s), surface équivalente ${fmt(Seff, 0)} m² par descente.</small></div></div>`;
  let ligneDp = "";
  if (dp !== "") {
    const dprop = +dp, ok = dprop >= dcm * 10;
    verdict = `<div class="verdict ${ok ? "ok" : "ko"}"><span>${ok ? "✔" : "✖"}</span><div>Diamètre proposé ${dprop} mm : ${ok ? "suffisant" : "insuffisant"}
      <small>Diamètre minimal requis : ${dcm * 10} mm.</small></div></div>`;
    ligneDp = `<tr><td>Diamètre proposé</td><td class="num">${dprop} mm</td></tr>`;
  }
  $("v-res-d").innerHTML = verdict + `
    <table><thead><tr><th>Donnée</th><th>Valeur</th></tr></thead><tbody>
      <tr><td>Surface équivalente par descente</td><td class="num">${fmt(Seff, 1)} m²</td></tr>
      <tr><td>Capacité du diamètre retenu</td><td class="num">${capacite} m²</td></tr>
      <tr><td>Section intérieure du tuyau</td><td class="num">${fmt(section, 1)} cm²</td></tr>
      <tr><td><strong>Diamètre intérieur retenu</strong></td><td class="num"><strong>${dcm * 10} mm</strong></td></tr>
      ${ligneDp}
    </tbody></table>`;
}

function calcPluvial() {
  calcGouttiere();
  calcDescente();
}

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
const CALC = { charges: calcCharges, assemblage: calcAssemblage, pluvial: calcPluvial, silo: calcSilo };
window.EC3_CALC = CALC;
// Seulement les modules de ce script (les modules React gèrent leurs propres champs).
document.querySelectorAll(".panel input, .panel select").forEach(el => {
  const calc = CALC[el.closest(".panel").id];
  if (!calc) return;
  el.addEventListener("input", calc);
  el.addEventListener("change", calc);
});
document.querySelectorAll("button.copy[data-copy]").forEach(btn => {
  btn.addEventListener("click", () => {
    const pre = btn.dataset.copy;
    const tbl = $(pre + "-res").closest("table");
    const txt = [$(pre + "-verdict").innerText, tbl ? tbl.innerText : "", $(pre + "-detail").innerText].join("\n\n");
    navigator.clipboard.writeText(txt).then(
      () => { btn.textContent = "Copié ✔"; setTimeout(() => btn.textContent = "Copier la note de calcul", 1500); },
      () => alert(txt)
    );
  });
});
Object.values(CALC).forEach(f => f());
};
