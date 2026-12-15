// Module Silos : actions des produits stockés sur les silos (EN 1991-4:2006, formules des sections 3, 4, 5 et 6, annexe E).
// Calculs seuls, sans affichage. Les équations sont reprises du texte de la norme (numéros entre parenthèses) :
//  - propriétés caractéristiques et tableau 3.1 : combinaisons de valeurs hautes et basses de μ, K et φi pour chaque cas de charge ;
//  - silo élancé (hc/dc ≥ 2) : Janssen (5.1) à (5.7) ; silo intermédiaire et trapu : (5.71) à (5.81) ;
//  - vidange : facteurs Ch et Cw (5.20) à (5.24), (5.84) à (5.89) ; charges localisées de remplissage et de vidange (5.8) à (5.13), (5.27) à (5.37) ;
//  - fond plat (6.12), (6.13) ; trémies raides et peu raides (6.1), (6.7) à (6.30).
// Limites : voir LIMITES (cas non traités, signalés à l'utilisateur).

import { valide } from "./commun.js";

// Tableau E.1 : [id, nom, γ bas, γ haut (kN/m³), φr, φi moyen (°), aφ, Km, aK, μ moyen (parois D1, D2, D3), aμ, Cop, poussière explosive, poudre]
const T = [
  ["defaut", "Matériau par défaut (non essayé)", 6.0, 22.0, 40, 35, 1.3, 0.50, 1.5, [0.32, 0.39, 0.50], 1.40, 1.0, false, false],
  ["aliment-mix", "Aliment pour animaux, mélange farineux (pet food)", 5.0, 6.0, 39, 36, 1.08, 0.45, 1.10, [0.22, 0.30, 0.43], 1.28, 1.0, false, false],
  ["aliment-granules", "Aliment pour animaux, granulés et croquettes (pet food)", 6.5, 8.0, 37, 35, 1.06, 0.47, 1.07, [0.23, 0.28, 0.37], 1.20, 0.7, false, false],
  ["farine", "Farine", 6.5, 7.0, 45, 42, 1.06, 0.36, 1.11, [0.24, 0.33, 0.48], 1.16, 0.6, true, true],
  ["ble", "Blé", 7.5, 9.0, 34, 30, 1.12, 0.54, 1.11, [0.24, 0.38, 0.57], 1.16, 0.5, true, false],
  ["orge", "Orge", 7.0, 8.0, 31, 28, 1.14, 0.59, 1.11, [0.24, 0.33, 0.48], 1.16, 0.5, true, false],
  ["mais", "Maïs", 7.0, 8.0, 35, 31, 1.14, 0.53, 1.14, [0.22, 0.36, 0.53], 1.24, 0.9, true, false],
  ["soja", "Fèves de soja", 7.0, 8.0, 29, 25, 1.16, 0.63, 1.11, [0.24, 0.38, 0.48], 1.16, 0.5, false, false],
  ["sucre", "Sucre", 8.0, 9.5, 38, 32, 1.19, 0.50, 1.20, [0.46, 0.51, 0.56], 1.07, 0.4, true, false],
  ["pommes-de-terre", "Pommes de terre", 6.0, 8.0, 34, 30, 1.12, 0.54, 1.11, [0.33, 0.38, 0.48], 1.16, 0.5, false, false],
  ["pellets-betterave", "Pulpe de betterave en granulés", 6.5, 7.0, 36, 31, 1.16, 0.52, 1.15, [0.35, 0.44, 0.54], 1.12, 0.5, false, false],
  ["ciment", "Ciment", 13.0, 16.0, 36, 30, 1.22, 0.54, 1.20, [0.41, 0.46, 0.51], 1.07, 0.5, false, true],
  ["cendres", "Cendres volantes", 8.0, 15.0, 41, 35, 1.16, 0.46, 1.20, [0.51, 0.62, 0.72], 1.07, 0.5, false, true],
  ["chaux", "Chaux hydratée", 6.0, 8.0, 34, 27, 1.26, 0.58, 1.20, [0.36, 0.41, 0.51], 1.07, 0.6, false, true],
  ["calcaire", "Poudre de calcaire", 11.0, 13.0, 36, 30, 1.22, 0.54, 1.20, [0.41, 0.51, 0.56], 1.07, 0.5, false, true],
  ["alumine", "Alumine", 10.0, 12.0, 36, 30, 1.22, 0.54, 1.20, [0.41, 0.46, 0.51], 1.07, 0.5, false, true],
  ["charbon", "Charbon", 7.0, 10.0, 36, 31, 1.16, 0.52, 1.15, [0.44, 0.49, 0.59], 1.12, 0.6, true, false],
  ["charbon-poudre", "Charbon pulvérisé", 6.0, 8.0, 34, 27, 1.26, 0.58, 1.20, [0.41, 0.51, 0.56], 1.07, 0.5, true, true],
  ["coke", "Coke", 6.5, 8.0, 36, 31, 1.16, 0.52, 1.15, [0.49, 0.54, 0.59], 1.12, 0.6, false, false],
  ["clinker-ciment", "Clinker de ciment", 15.0, 18.0, 47, 40, 1.20, 0.38, 1.31, [0.46, 0.56, 0.62], 1.07, 0.7, false, false],
  ["laitier", "Clinker de laitier", 10.5, 12.0, 39, 36, 1.09, 0.45, 1.11, [0.48, 0.57, 0.67], 1.16, 0.6, false, false],
  ["granulats", "Granulats", 17.0, 18.0, 36, 31, 1.16, 0.52, 1.15, [0.39, 0.49, 0.59], 1.12, 0.4, false, false],
  ["sable", "Sable", 14.0, 16.0, 39, 36, 1.09, 0.45, 1.11, [0.38, 0.48, 0.57], 1.16, 0.4, false, false],
  ["phosphate", "Phosphate", 16.0, 22.0, 34, 29, 1.18, 0.56, 1.15, [0.39, 0.49, 0.54], 1.12, 0.5, false, false],
  ["minerai-fer", "Boulettes de minerai de fer", 19.0, 22.0, 36, 31, 1.16, 0.52, 1.15, [0.49, 0.54, 0.59], 1.12, 0.5, false, false],
];
export const MATERIAUX_SILO = T.map(([id, nom, gl, gu, phir, phii, aphi, K, aK, mu, amu, Cop, explosif, poudre]) =>
  ({ id, nom, gl, gu, phir, phii, aphi, K, aK, mu, amu, Cop, explosif, poudre, interlock: id === "clinker-ciment" }));
export const PAROIS_SILO = [
  ["D1", "D1 — faible frottement (inox poli, revêtement glissant)"],
  ["D2", "D2 — frottement moyen (acier doux lisse, acier galvanisé)"],
  ["D3", "D3 — frottement élevé (béton, acier corrodé ou résistant à l'abrasion)"],
];
export const matSilo = id => MATERIAUX_SILO.find(m => m.id === id);

// Produit défini par l'utilisateur (essais, fiche fournisseur, autre norme) : mêmes grandeurs que le tableau E.1.
// p : { nom, gu (poids volumique haut, kN/m³), phir (angle de repos, °), phii (angle de frottement interne moyen, °),
//   K (rapport de pression latérale moyen), mu (coefficient de frottement moyen sur la paroi), aK, amu, aphi (coefficients
//   de dispersion du tableau E.1), Cop (coefficient de charge localisée de vidange), poudre }
export const PERSO_DEFAUT = { nom: "Produit personnalisé", gu: 8, phir: 35, phii: 30, K: 0.5, mu: 0.3, aK: 1.2, amu: 1.2, aphi: 1.1, Cop: 0.5, poudre: false };
export function produitPerso(p = {}) {
  const v = { ...PERSO_DEFAUT, ...p }, n = k => +v[k];
  const bornes = [["gu", 0.5, 40, "poids volumique γ (0,5 à 40 kN/m³)"], ["phir", 5, 60, "angle de repos φr (5° à 60°)"], ["phii", 5, 60, "angle de frottement interne φi (5° à 60°)"],
    ["K", 0.1, 1.5, "rapport K (0,1 à 1,5)"], ["mu", 0.05, 1.2, "frottement paroi μ (0,05 à 1,2)"], ["aK", 1, 2, "coefficient aK (1 à 2)"],
    ["amu", 1, 2, "coefficient aμ (1 à 2)"], ["aphi", 1, 1.5, "coefficient aφ (1 à 1,5)"], ["Cop", 0, 1.5, "coefficient Cop (0 à 1,5)"]];
  for (const [k, lo, hi, nom] of bornes) if (!(n(k) >= lo && n(k) <= hi)) return { erreur: `Produit personnalisé : ${nom}.` };
  const mu = n("mu");
  return { mat: { id: "perso", nom: v.nom || PERSO_DEFAUT.nom, gl: n("gu"), gu: n("gu"), phir: n("phir"), phii: n("phii"), aphi: n("aphi"), K: n("K"), aK: n("aK"), mu: [mu, mu, mu], amu: n("amu"), Cop: n("Cop"), explosif: false, poudre: !!v.poudre, interlock: false } };
}

// Cas non traités (affichés dans l'interface et le README)
export const LIMITES = [
  "Classe d'évaluation des actions 3 : propriétés à établir par essais (§4.2.2(3)) ; vidanges très excentrées (§5.2.4, §5.3.4) et remplissages très excentrés (§5.3.3) non traités.",
  "Silos à parois ondulées (type D4, annexe D) ; silos rectangulaires avec tirants (§5.7.2) ; silos à fond aéré ou à matériau fluidisé (§5.5) ; effets thermiques (§5.6) ; trémies excentrées ou obliques.",
  "Silos de hauteur de paroi/dc ≤ 0,4 (silos de retenue, §5.4) ; silos en batterie (interaction entre cellules) ; actions sismiques et explosions (§3.1).",
  "Les valeurs ci-dessous sont des valeurs caractéristiques : les coefficients partiels (EN 1990, EN 1991-4 annexe A) sont à appliquer par l'utilisateur.",
];

// ---------- propriétés caractéristiques (4.2.3, tableau 3.1) ----------
// m : matériau du tableau E.1 (ou saisie libre), paroi : 0, 1, 2 (D1, D2, D3) ; mu0 : valeur moyenne de μ pour la paroi de la partie cylindrique.
// Renvoie les valeurs moyenne, haute et basse de K, μ et φi.
export function proprietes(m, paroi, { muMoy, muTremieMoy } = {}) {
  const muM = muMoy ?? m.mu[paroi], muhM = muTremieMoy ?? muM;
  const phiM = m.phii, tanPhi = ang => Math.tan(ang * Math.PI / 180);
  const K = { moy: m.K, haut: m.aK * m.K, bas: m.K / m.aK };
  const mu = { moy: muM, haut: m.amu * muM, bas: muM / m.amu };
  const muh = { moy: muhM, haut: m.amu * muhM, bas: muhM / m.amu };
  const phi = { moy: phiM, haut: m.aphi * phiM, bas: phiM / m.aphi };
  // μ = tan φw ne peut dépasser tan φi (note 1 du tableau 3.1)
  for (const o of [mu, muh]) for (const k of ["moy", "haut", "bas"]) o[k] = Math.min(o[k], tanPhi(phi.bas));
  return { gamma: m.gu, K, mu, muh, phi };
}

// ---------- géométrie ----------
// d : { forme: "circulaire" | "rectangulaire", dia | a, b, hv (hauteur de paroi verticale, de la transition au sommet), ... }
export function geometrie(d, phir) {
  const circ = d.forme === "circulaire";
  // section rectangulaire à angles arrondis (rayon rc) : aire et périmètre diminués des quatre angles
  const rc = circ ? 0 : Math.min(Math.max(+d.rc || 0, 0), Math.min(d.a, d.b) / 2);
  const A = circ ? Math.PI * d.dia ** 2 / 4 : d.a * d.b - (4 - Math.PI) * rc * rc;
  const U = circ ? Math.PI * d.dia : 2 * (d.a + d.b) - (8 - 2 * Math.PI) * rc;
  const dc = circ ? d.dia : Math.min(d.a, d.b);               // plus grand cercle inscrit (1.5.x)
  const tanR = Math.tan(phir * Math.PI / 180);
  const ho = circ ? d.dia / 2 / 3 * tanR : dc / 4 * tanR;     // (5.77), (5.78) : profondeur de la surface équivalente sous le sommet de la paroi
  const hc = d.hv + ho;                                       // hauteur de la partie cylindrique jusqu'à la surface équivalente
  const htp = dc / 2 * tanR;                                  // hauteur du tas supérieur (cône ou prisme d'angle φr)
  const el = hc / dc;
  const classe = el >= 2 ? "élancé" : el > 1 ? "intermédiaire" : el > 0.4 ? "trapu" : "de retenue";
  return { circ, A, U, rc, dc, ho, hc, htp, el, classe, r: circ ? d.dia / 2 : null };
}

// ---------- paroi verticale ----------
const rad = a => a * Math.PI / 180;
// Pressions de remplissage à la profondeur z sous la surface équivalente, avec le jeu de propriétés {gamma, K, mu, phir}
export function pressionsParoi(z, g, p, phir, elance) {
  const { A, U, ho } = g, { gamma, K, mu } = p;
  const zo = A / (K * mu * U);                                // (5.5), (5.75)
  const pho = gamma * K * zo;                                 // (5.4), (5.73) : γ·A/(μ·U)
  if (elance) {                                               // silo élancé : Janssen
    const YJ = 1 - Math.exp(-z / zo);
    return { zo, pho, phf: pho * YJ, pwf: mu * pho * YJ, pvf: pho / K * YJ, nzSk: mu * pho * (z - zo * YJ) };   // (5.1) à (5.3), (5.7)
  }
  const n = -(1 + Math.tan(rad(phir))) * (1 - ho / zo);       // (5.76)
  const zr = Math.max(z, ho);
  const YR = 1 - (((zr - ho) / (zo - ho)) + 1) ** n;          // (5.74)
  const zV = ho - (1 / (n + 1)) * ((zo - ho) - ((zr + zo - 2 * ho) ** (n + 1)) / ((zo - ho) ** n));   // (5.80)
  const phf = pho * YR;
  return { zo, pho, n, phf, pwf: mu * phf, pvf: gamma * zV, nzSk: mu * pho * (zr - zV) };   // (5.71) à (5.81)
}

// Coefficients de vidange Ch et Cw selon l'élancement et la classe
export function facteursVidange({ el, classe, aac, vidangeHaut, e, dc, Cop }) {
  if (vidangeHaut) return { Ch: 1.0, Cw: 1.0, ref: "(5.20), (5.84)" };
  if (el >= 2) {
    if (aac >= 2) return { Ch: 1.15, Cw: 1.10, ref: "(5.21), (5.22)" };
    return { Ch: 1.15 + 1.5 * (1 + 0.4 * e / dc) * Cop, Cw: 1.4 * (1 + 0.4 * e / dc), ref: "(5.23), (5.24)" };
  }
  if (el > 1) {
    const Cs = el - 1;
    if (aac >= 2) return { Ch: 1 + 0.15 * Cs, Cw: 1 + 0.1 * Cs, ref: "(5.85) à (5.87)" };
    return { Ch: 1 + (0.15 + 1.5 * (1 + 0.4 * e / dc) * Cop) * Cs, Cw: 1 + 0.4 * (1 + 1.4 * e / dc) * Cs, ref: "(5.88), (5.89)" };
  }
  return { Ch: 1.0, Cw: 1.0, ref: "§5.3.2.1(2) : silo trapu, vidange = remplissage" };
}

// Coefficients de charge localisée Cpf (5.9) et Cpe (5.28) à (5.30)
export function coefficientsLocalises({ el, ef, e, dc, Cop }) {
  const Ef = 2 * ef / dc, E = 2 * e / dc;
  let Cpf = el <= 1 ? 0 : Math.max(0, 0.21 * Cop * (1 + 2 * Ef * Ef) * (1 - Math.exp(-1.5 * (el - 1))));   // (5.9) à (5.11) ; trapu : §5.3.1.2(3)
  let Cpe;
  const c28 = 0.42 * Cop * (1 + 2 * E * E) * (1 - Math.exp(-1.5 * (el - 1)));
  if (el > 1.2) Cpe = c28;
  else Cpe = Math.max(c28, 0.272 * Cop * (el - 1 + E), 0);    // (5.28) à (5.30)
  return { Cpf, Cpe };
}

// ---------- trémie ----------
// Contrainte verticale moyenne à la hauteur x au-dessus du sommet de la trémie (6.7), (6.8)
export const pvTremie = (x, hh, gamma, n, pvft) => {
  const r = x / hh;
  if (Math.abs(n - 1) < 1e-9) return gamma * hh * (-r * Math.log(Math.max(r, 1e-12))) + pvft * r;   // limite n → 1
  return (gamma * hh / (n - 1)) * (r - r ** n) + pvft * r ** n;
};
// Facteur de forme S (6.9) à (6.11)
export const formeTremie = (type, a, b) => (type === "conique" || type === "pyramidale" ? 2 : type === "coin" ? 1 : 1 + b / a);
// Walker : Fe (6.21) à (6.23)
export function Fvidange(phiI, muh, beta) {
  const phiW = Math.atan(muh), eps = phiW + Math.asin(Math.min(1, Math.sin(phiW) / Math.sin(rad(phiI))));
  const pi = rad(phiI);
  return (1 + Math.sin(pi) * Math.cos(eps)) / (1 - Math.sin(pi) * Math.cos(2 * rad(beta) + eps));
}

// ---------- calcul complet ----------
// d : { matId | mat (objet), paroi (0..2), parMuTremie (0..2), aac (1|2|3), forme, dia | a, b, hv, ef, eo, vidange ("gravite"|"haut"),
//       construction ("mince"|"epaisse"), epaisseur (mm), tremie ("plat"|"conique"|"pyramidale"|"coin"), beta (°, demi-angle au sommet, depuis la verticale),
//       sortie (m, dimension de la goulotte), cohesif (bool), vitesseMontee (m/h) }
export function calculerSilo(d) {
  if (d.erreurProduit) return { erreur: d.erreurProduit };
  const m = d.mat ?? matSilo(d.matId);
  if (!m) return { erreur: "Produit inconnu." };
  const circ = d.forme === "circulaire", aac = d.aac ?? 2;
  const dims = circ ? [d.dia] : [d.a, d.b];
  if (!valide(d.hv, ...dims, d.ef, d.eo) || dims.some(x => !(x > 0)) || !(d.hv > 0) || d.ef < 0 || d.eo < 0)
    return { erreur: "Vérifiez les dimensions (positives) et les excentrements (≥ 0)." };
  const plat = d.tremie === "plat";
  if (!plat && !(d.beta > 0 && d.beta < 85)) return { erreur: "Demi-angle au sommet de la trémie : entre 0° et 85°." };
  const paroi = d.paroi ?? 1, parH = d.paroiTremie ?? paroi;
  const prop = proprietes(m, paroi, { muTremieMoy: m.mu[parH] });
  const g = geometrie(d, m.phir);
  const { A, U, dc, hc, el } = g;
  const avert = [], notes = [];
  if (el <= 0.4) return { erreur: `hc/dc = ${el.toFixed(2)} ≤ 0,4 : silo de retenue (§5.4), non traité par ce module.` };
  const elance = el >= 2;

  // jeux de propriétés (tableau 3.1) ; classe 1 : valeurs moyennes
  const un = aac === 1;
  const jeu = (muK, KK, phiK) => ({ gamma: m.gu, mu: un ? prop.mu.moy : prop.mu[muK], K: un ? prop.K.moy : prop.K[KK], phi: un ? prop.phi.moy : prop.phi[phiK] });
  const J1 = jeu("bas", "haut", "bas"), J2 = jeu("haut", "haut", "bas"), J3 = jeu("bas", "bas", "haut");

  // pressions sur la paroi : profil à 8 profondeurs jusqu'à la transition
  const e = Math.max(d.ef, d.eo);
  const fv = facteursVidange({ el, aac, vidangeHaut: d.vidange === "haut", e, dc, Cop: m.Cop });
  const loc = coefficientsLocalises({ el, ef: d.ef, e, dc, Cop: m.Cop });
  if (aac === 1) { loc.Cpf = 0; loc.Cpe = 0; }                // classe 1 : charges localisées négligées (5.2.1.2(2), 5.2.2.2(2), 5.3.2.2(5))
  else if (el <= 1) { loc.Cpe = e < 0.1 * dc ? 0 : loc.Cpe; }  // trapu : Cpf = 0 (5.3.1.2(3)) ; Cpe = 0 si eo < 0,1 dc (5.3.2.2(4))
  const filling = z => { const a = pressionsParoi(z, g, J1, m.phir, elance), b = pressionsParoi(z, g, J2, m.phir, elance); return { phf: a.phf, pwf: b.pwf, nzSk: b.nzSk, pvf: a.pvf }; };
  const profil = [];
  const N = 8;
  for (let k = 1; k <= N; k++) {
    const z = k === N ? hc : (hc * k) / N, f = filling(z);
    profil.push({ z, ...f, phe: fv.Ch * f.phf, pwe: fv.Cw * f.pwf, nzSke: fv.Cw * f.nzSk });
  }
  const base = profil[N - 1];
  const a1 = pressionsParoi(hc, g, J1, m.phir, elance);        // base de paroi, cas 1 (pression normale maximale)
  const zo = a1.zo;

  // charges localisées (classes 2 et 3) : au niveau le plus chargé (base de paroi)
  const s = Math.PI * dc / 16;                                // (5.12)
  const ppf = loc.Cpf * base.phf, ppe = loc.Cpe * base.phe;
  const ppfnc = 0.36 * ppf, ppenc = 0.36 * ppe;               // (5.17), (5.37)
  const epa = (d.epaisseur ?? 0) / 1000, dt = epa > 0 ? dc / epa : null;
  const mince = d.construction === "mince";
  let uniforme = null;                                        // augmentation uniforme de remplacement (5.2.3), circulaire, classe 2
  if (circ && aac === 2) {
    if (mince) uniforme = { phfu: base.phf * (1 + 0.5 * loc.Cpf), pwfu: base.pwf * (1 + loc.Cpf), pheu: base.phe * (1 + 0.5 * loc.Cpe), pweu: base.pwe * (1 + loc.Cpe), ref: "(5.42) à (5.45)" };
    else { const zeta = Math.min(0.5 + 0.01 * (dt ?? 100), 1.0); uniforme = { zeta, phfu: base.phf * (1 + zeta * loc.Cpf), pheu: base.phe * (1 + zeta * loc.Cpe), ref: "(5.38), (5.39)" }; }
  }

  // fond ou trémie (cas 3 : charge verticale maximale)
  const Cb = (() => {
    const dyn = (elance && d.cohesif) || m.interlock;
    return dyn ? (un ? 1.6 : 1.2) : (un ? 1.3 : 1.0);         // (6.3) à (6.6)
  })();
  const p3 = pressionsParoi(hc, g, J3, m.phir, elance);
  const pvft = Cb * p3.pvf;                                   // (6.2)
  let fond = null, tremie = null;
  const alpha = d.alphaFond ?? 0;
  if (plat) {
    if (elance) fond = { pv: pvft, ref: "(6.12)" };
    else {
      const pvho = pressionsParoi(g.ho, g, J3, m.phir, false).pvf, pvtp = m.gu * g.htp;       // (6.14), (6.15)
      const dpsq = pvtp - pvho;
      fond = { pv: pvft + dpsq * (2 - hc / dc) / (2 - g.htp / dc), pvb: pvft, dpsq, ref: "(6.13)" };
    }
  } else {
    const beta = d.beta, tb = Math.tan(rad(beta));
    const muhFill = un ? prop.muh.moy : prop.muh.bas;
    const Kbas = un ? prop.K.moy : prop.K.bas;
    const raide = tb < (1 - Kbas) / (2 * muhFill);                                          // (6.1)
    const forme = d.tremie;
    const S = formeTremie(forme, d.a, d.b);
    const hh = (dc / 2) / tb;                                                               // hauteur virtuelle du sommet de trémie (cône ou prisme) jusqu'à l'apex
    const muhEff = raide ? muhFill : (1 - Kbas) / (2 * tb);                                 // (6.16), (6.26)
    const bb = 0.2;
    const Ff = raide ? 1 - bb / (1 + tb / muhFill) : 1 - bb / (1 + tb / muhEff);            // (6.17), (6.27)
    const nF = S * (1 - bb) * muhEff * (1 / tb);                                            // (6.18), (6.28)
    const phiVid = un ? prop.phi.moy : prop.phi.haut;
    const Fe = raide ? Fvidange(phiVid, muhFill, beta) : Ff;                                // (6.21) ; trémie peu raide : vidange = remplissage (6.4.3)
    const nE = S * (Fe * muhEff / tb + Fe) - 2;                                             // (6.8)
    const xs = [];
    const x0 = Math.min(0.999, ((d.sortie ?? 0) / 2) / (dc / 2));
    for (let k = 0; k <= 5; k++) xs.push(Math.max(x0, 0.0001) + (1 - Math.max(x0, 0.0001)) * k / 5);
    const lignes = xs.map(r => {
      const x = r * hh;
      const pvF = pvTremie(x, hh, m.gu, nF, pvft), pvE = pvTremie(x, hh, m.gu, nE, pvft);
      return { x, r, pvF, pnf: Ff * pvF, ptf: muhEff * Ff * pvF, pvE, pne: Fe * pvE, pte: muhFill * Fe * pvE };
    });
    tremie = { raide, S, beta, hh, hhReel: hh * (1 - x0), muh: muhFill, muhEff, K: Kbas, Ff, Fe, nF, nE, lignes, limite: (1 - Kbas) / (2 * muhFill),
      pnfMax: Math.max(...lignes.map(l => l.pnf)), pneMax: Math.max(...lignes.map(l => l.pne)), forme };
    fond = { pv: pvft, ref: "(6.2)" };
  }

  // poids du produit et efforts de frottement (ordres de grandeur pour la descente de charges)
  const volCyl = A * d.hv, volTas = A * g.ho;                 // volume jusqu'à la surface équivalente
  let volTr = 0;
  if (!plat) {
    const hh = (dc / 2) / Math.tan(rad(d.beta));
    const r0 = (d.sortie ?? 0) / dc;
    volTr = d.tremie === "coin" ? A * hh * (1 - r0 * r0) / 2 : A * hh * (1 - r0 ** 3) / 3;   // tronc de cône ou de pyramide ; coin : prisme triangulaire tronqué
  }
  const poids = m.gu * (volCyl + volTas + volTr);
  const frottement = U * Math.max(base.nzSk, base.nzSke);

  // alertes
  if (aac === 3) avert.push("Classe 3 : les propriétés doivent être déterminées par essais ; ce module applique les valeurs du tableau E.1 à titre indicatif.");
  if (el <= 1 && aac >= 2 && d.eo >= 0.1 * dc) avert.push(`Silo trapu avec excentrement de sortie eo ≥ 0,1 dc : charge localisée de vidange du §5.3.2.3 non traitée.`);
  if (e > 0.25 * dc && aac >= 2) avert.push(`Excentrement e = ${e.toFixed(2)} m > 0,25 dc : cas de charge d'excentrement important (§5.2.4, §5.3.3, §5.3.4) non traité.`);
  if (m.poudre && d.vitesseMontee > 10) avert.push("Poudre avec une vitesse de montée supérieure à 10 m/h : le produit peut se fluidiser (§5.5.2) ; pressions de fluidisation non calculées.");
  if (m.poudre && aac >= 2) notes.push("Poudre : la charge localisée de remplissage peut être négligée si le produit s'aère au remplissage (§5.2.1.2(3)). Valeur donnée ici par prudence.");
  if (m.explosif) notes.push("Produit sensible à l'explosion de poussières (symbole du tableau E.1) : prévoir évents d'explosion et mise à la terre ; ces actions ne sont pas calculées ici.");
  if (m.interlock) notes.push("Produit pouvant s'emboîter mécaniquement : charges dynamiques majorées par Cb (6.5).");
  if (m.id === "aliment-mix" || m.id === "aliment-granules") notes.push("Pet food : valeurs du tableau E.1 « aliment pour animaux ». Granulométrie, taux de matières grasses, humidité et ségrégation des croquettes modifient K et μ : essais recommandés (EN 1991-4 §4.3, annexe C).");
  if (m.id === "perso") notes.push("Produit personnalisé : propriétés saisies par l'utilisateur (essais, fiche fournisseur) ; K, μ et φi sont des valeurs moyennes, les coefficients aK, aμ et aφ donnent les valeurs hautes et basses (EN 1991-4 §4.2.3 et tableau E.1).");
  if (m.id === "defaut") notes.push("Matériau par défaut : valeurs très prudentes, à réserver aux petites installations ; l'essai est à préférer (note a du tableau E.1).");
  if (d.construction === "epaisse" && dt !== null && dt > 200) avert.push(`dc/t = ${dt.toFixed(0)} > 200 : le silo est à paroi mince (§1.5.44) ; choisissez « paroi mince ».`);
  if (circ && mince && dt !== null && dt < 200) notes.push(`dc/t = ${dt.toFixed(0)} < 200 : silo à paroi épaisse au sens de l'EN 1991-4.`);
  if (g.hc / dc > 4 && aac >= 2) notes.push("Silo très élancé (hc/dc > 4) : vidange et charges localisées à examiner avec soin (§3.3, §5.2.2.2(4)).");

  return {
    mat: m, aac, prop, g, J1, J2, J3, zo, fv, loc, s, ppf, ppe, ppfnc, ppenc, uniforme, profil, base, Cb, pvft, fond, tremie,
    poids, frottement, classe: g.classe, el, elance, e, dt, avert, notes,
  };
}
