// Module Poutre (EN 1993-1-1) : calculs seuls, sans affichage.
// Poutre sur deux appuis, bi-encastrée, encastrée-articulée ou en console (appuis au choix). Charges uniformes g_k et q_k, charges ponctuelles,
// charges triangulaires (nulles à gauche, maximales à droite, sur toute la portée).
//
// Méthode reprise du script d'origine : toutes les charges sont décomposées en forces ponctuelles
// (les charges réparties en N_SEG tronçons) puis les effets sont superposés (fonctions de Green).
// Écart volontaire avec le script d'origine : les effets sont aussi évalués exactement sous chaque
// charge ponctuelle (et juste à droite, pour le saut d'effort tranchant). L'ancien script ne les
// évaluait qu'en 101 points fixes et pouvait sous-estimer le moment sous une charge ponctuelle.

import { E, G, GM0, GM1, ALPHA, geo, courbeLT, chiLTProfil, valide } from "./commun.js";
import { classesTube, aireCisaillementTube } from "./tubes.js";

export const N_SEG = 100;
export const GAMMA_G = 1.35, GAMMA_Q = 1.5;
export const C1_UNIFORME = 1.132;
export const LIMITES_FLECHE = [200, 250, 300, 400, 500];

// Décompose les charges en forces ponctuelles {F (kN), s (m), cat ("G" | "Q")}.
// charges : [{ type: "p", valeur (kN), position (m), nature }] ou [{ type: "t", valeur (kN/m à droite), nature }]
// Renvoie null si une charge ponctuelle est hors de la portée.
export function discretiserCharges(L, gk, qk, charges = []) {
  const out = [];
  const ds = L / N_SEG;
  const pushUnif = (q, cat) => {
    for (let i = 0; i < N_SEG; i++) out.push({ F: q * ds, s: (i + 0.5) * ds, cat });
  };
  const pushTri = (w, cat) => {
    for (let i = 0; i < N_SEG; i++) { const s = (i + 0.5) * ds; out.push({ F: w * (s / L) * ds, s, cat }); }
  };
  pushUnif(gk, "G");
  pushUnif(qk, "Q");
  for (const c of charges) {
    if (c.type === "p") {
      if (!(c.position >= 0 && c.position <= L)) return null;
      out.push({ F: c.valeur, s: c.position, cat: c.nature, ponctuelle: true });
    } else pushTri(c.valeur, c.nature);
  }
  return out;
}

// Abscisses d'évaluation : 101 points réguliers + chaque charge ponctuelle (et juste à sa droite).
export function abscisses(L, forces) {
  const xs = new Set();
  for (let i = 0; i <= 100; i++) xs.add(i * L / 100);
  for (const f of forces) {
    if (!f.ponctuelle) continue;
    xs.add(f.s);
    if (f.s < L) xs.add(Math.min(L, f.s + L * 1e-9));
  }
  return [...xs].sort((a, b) => a - b);
}

// Conditions d'appui aux extrémités. Pour des charges verticales seules, articulation et appui simple donnent
// les mêmes efforts (l'appui simple libère seulement le déplacement horizontal).
export const APPUIS = {
  articulation: "Articulation (appui fixe)",
  appui: "Appui simple (rouleau)",
  encastrement: "Encastrement",
  libre: "Extrémité libre",
};
// Code du schéma statique : A (articulé ou appui simple), E (encastré), L (libre), gauche puis droite.
export function schemaStatique(gauche, droite) {
  const c = t => (t === "encastrement" ? "E" : t === "libre" ? "L" : "A");
  return c(gauche) + c(droite);
}
export const SCHEMAS_VALIDES = ["AA", "EA", "AE", "EE", "EL", "LE"];
export const NOMS_SCHEMAS = {
  AA: "poutre sur deux appuis (isostatique)", EA: "encastrée à gauche, articulée à droite",
  AE: "articulée à gauche, encastrée à droite", EE: "bi-encastrée", EL: "console encastrée à gauche",
  LE: "console encastrée à droite",
};

// Effets d'une force unité placée en s, à l'abscisse x : [moment, effort tranchant, flèche × EI].
// Formules fermées (formulaires usuels) : moments d'encastrement ajoutés à la poutre sur deux appuis ;
// console traitée directement. Moment positif = fibre inférieure tendue ; flèche positive vers le bas.
export function unite(schema, L, s, x) {
  if (schema === "LE") {                                   // symétrique de la console encastrée à gauche
    const [m, v, d] = unite("EL", L, L - s, L - x);
    return [m, -v, d];
  }
  if (schema === "EL") {
    if (x <= s) return [-(s - x), 1, x * x * (3 * s - x) / 6];
    return [0, 0, s * s * (3 * x - s) / 6];
  }
  const a = s, b = L - s;
  let m, v, d;
  if (x <= s) {
    m = b * x / L; v = b / L;
    d = b * x * (L * L - b * b - x * x) / (6 * L);
  } else {
    m = a * (L - x) / L; v = -a / L;
    d = a * (L - x) * (L * L - a * a - (L - x) ** 2) / (6 * L);
  }
  let MA = 0, MB = 0;                                     // moments d'encastrement (négatifs)
  if (schema === "EE") { MA = -a * b * b / (L * L); MB = -a * a * b / (L * L); }
  else if (schema === "EA") MA = -a * b * (L + b) / (2 * L * L);
  else if (schema === "AE") MB = -a * b * (L + a) / (2 * L * L);
  if (MA || MB) {
    m += MA * (1 - x / L) + MB * x / L;
    v += (MB - MA) / L;
    d += (MA * x * (L - x) * (2 * L - x) + MB * x * (L * L - x * x)) / (6 * L);
  }
  return [m, v, d];
}

// Effets M (kN·m), V (kN), flèche D (m) aux abscisses xs, avec facteurs de charge par nature.
// EI en kN·m². schema : code des appuis (AA par défaut, poutre sur deux appuis).
export function effetsPoutre(forces, L, EI, facG, facQ, xs, schema = "AA") {
  const M = [], V = [], D = [];
  for (const x of xs) {
    let m = 0, v = 0, d = 0;
    for (const ld of forces) {
      const F = ld.F * (ld.cat === "G" ? facG : facQ);
      const [um, uv, ud] = unite(schema, L, ld.s, x);
      m += F * um; v += F * uv; d += F * ud / EI;
    }
    M.push(m); V.push(v); D.push(d);
  }
  return { X: xs, M, V, D };
}

const maxAbs = arr => arr.reduce((m, v) => Math.max(m, Math.abs(v)), 0);

// Calcul complet. d = { profil, fy, L, Lc, gk, qk, limFleche, charges, appuis: { gauche, droite } }
// Renvoie { erreur } si les données sont invalides, sinon tous les résultats intermédiaires.
export function calculerPoutre(d) {
  const p = d.profil, fy = d.fy, L = d.L, gk = d.gk, qk = d.qk, lim = d.limFleche;
  const Lc = d.Lc || L;
  const charges = d.charges || [];
  if (!p) return { erreur: "Profilé inconnu." };
  if (!valide(L, Lc, gk, qk, fy, lim) || L <= 0 || Lc <= 0 || !charges.every(c => valide(c.valeur)))
    return { erreur: "Vérifiez les données (portée et charges positives)." };
  const appuis = { gauche: d.appuis?.gauche ?? "articulation", droite: d.appuis?.droite ?? "appui" };
  if (!(appuis.gauche in APPUIS) || !(appuis.droite in APPUIS)) return { erreur: "Type d'appui inconnu." };
  const schema = schemaStatique(appuis.gauche, appuis.droite);
  if (!SCHEMAS_VALIDES.includes(schema))
    return { erreur: "Poutre instable : une extrémité libre exige un encastrement à l'autre extrémité." };
  const forces = discretiserCharges(L, gk, qk, charges);
  if (forces === null) return { erreur: "Position d'une charge ponctuelle hors de la portée (0 à L)." };

  const EI = 2.1e8 * p.Iy * 1e-8;                   // kN·m² (E = 210 000 MPa = 2,1e8 kN/m² ; Iy cm⁴ → m⁴)
  const xs = abscisses(L, forces);
  const elu = effetsPoutre(forces, L, EI, GAMMA_G, GAMMA_Q, xs, schema);
  const els = effetsPoutre(forces, L, EI, 1.0, 1.0, xs, schema);
  // Réactions et moments d'encastrement (ELU) : R = V à l'extrémité (V à gauche, −V à droite), M aux extrémités
  const n = xs.length;
  const extremites = {
    RA: elu.V[0], RB: -elu.V[n - 1], MA: elu.M[0], MB: elu.M[n - 1],
  };

  const MEd = maxAbs(elu.M);                         // kN·m
  const VEd = maxAbs(elu.V);                         // kN
  const delta = maxAbs(els.D) * 1000;                // mm
  const deltaAdm = L * 1000 / lim;                   // mm

  const tube = p.t === "TUBE";
  const A = p.A * 100;                               // mm²
  const eps = Math.sqrt(235 / fy);

  // Flexion : profilés laminés de classe 1 ou 2 supposée (module plastique) ;
  // tubes : classe en flexion (tableau 5.2), W_pl en classe 1-2, W_el en classe 3, classe 4 non traitée.
  const classes = tube ? classesTube(p, fy, true) : null;
  const Wpl = p.Wpl * 1e3;                           // mm³
  const W = tube && classes.classe === 3 ? p.Wel * 1e3 : Wpl;
  const MRd = W * fy / GM0 / 1e6;                    // kN·m

  // Tranchant : Av = max(A − 2·b·tf + (tw + 2r)·tf ; η·hw·tw), η = 1,2 ; tubes : §6.2.6(3)
  const hw = tube ? p.h - 3 * p.ep : p.h - 2 * p.tf - 2 * p.r;
  const AvBrut = tube ? aireCisaillementTube(p) : A - 2 * p.b * p.tf + (p.tw + 2 * p.r) * p.tf;
  const Av = tube ? AvBrut : Math.max(AvBrut, 1.2 * hw * p.tw);
  const VplRd = Av * (fy / Math.sqrt(3)) / GM0 / 1e3;  // kN

  // Déversement : C1 = 1,132 (charge uniforme) sur deux appuis ; pour les autres schémas, C1 = 1 (moment uniforme,
  // cas le plus défavorable) : côté sécurité, à affiner. Profilés laminés : éq. 6.57, tableau 6.5 ;
  // tubes (I_w = 0, M_cr très élevé) : cas général éq. 6.56, courbe d.
  const g = geo(p), Lcmm = Lc * 1000, C1 = schema === "AA" ? C1_UNIFORME : 1.0;
  const Mcr = C1 * Math.PI ** 2 * E * g.Iz / Lcmm ** 2 *
    Math.sqrt(g.Iw / g.Iz + Lcmm ** 2 * G * g.It / (Math.PI ** 2 * E * g.Iz));  // N·mm
  const lamLT = Math.sqrt(W * fy / Mcr);
  const cLT = courbeLT(p), alphaLT = ALPHA[cLT];
  const chi = chiLTProfil(p, lamLT, cLT);
  const MbRd = chi * W * fy / GM1 / 1e6;             // kN·m

  // Voilement de l'âme en cisaillement (EN 1993-1-5 §5.1) : hw/tw ≤ 72ε/η avec η = 1,2 (tubes ronds : sans objet)
  const ame = tube && p.forme === "rond" ? { ratio: 0, lim: 1, ok: true, sansObjet: true }
    : { ratio: hw / p.tw, lim: 72 * eps / 1.2 };
  if (!ame.sansObjet) ame.ok = ame.ratio <= ame.lim;
  const classe4 = tube && classes.classe === 4;

  // Interaction flexion – effort tranchant (§6.2.8), section par section le long de la poutre : si V_Ed > 0,5·V_pl,Rd,
  // ρ = (2V_Ed/V_pl,Rd − 1)² ; profilés en I : M_y,V,Rd = (W_pl − ρ·A_w²/(4t_w))·f_y/γ_M0 avec A_w = h_w·t_w (éq. 6.30),
  // limité à M_c,Rd ; tubes : limite d'élasticité réduite (1 − ρ)·f_y appliquée à toute la section (prudent).
  const Aw = tube ? 0 : hw * p.tw;
  let mv = { taux: 0, x: 0, MEd: 0, VEd: 0, rho: 0, MVRd: MRd, reduit: false };
  for (let i = 0; i < n; i++) {
    const Vi = Math.abs(elu.V[i]), Mi = Math.abs(elu.M[i]);
    const rho = Vi > 0.5 * VplRd ? Math.min((2 * Vi / VplRd - 1) ** 2, 1) : 0;
    const MVRd = rho === 0 ? MRd
      : tube ? (1 - rho) * MRd
      : Math.min(Math.max(Wpl - rho * Aw * Aw / (4 * p.tw), 0) * fy / GM0 / 1e6, MRd);
    const taux = MVRd > 0 ? Mi / MVRd : Mi > 0 ? Infinity : 0;
    if (rho > 0 && taux > mv.taux) mv = { taux, x: elu.X[i], MEd: Mi, VEd: Vi, rho, MVRd, reduit: true };
  }

  const verifs = [
    { cle: "flexion", nom: "Flexion (section)", sym: "M_Ed", sol: MEd, symR: "M_c,Rd", res: MRd, unite: "kN·m" },
    { cle: "deversement", nom: "Déversement", sym: "M_Ed", sol: MEd, symR: "M_b,Rd", res: MbRd, unite: "kN·m" },
    { cle: "tranchant", nom: "Effort tranchant", sym: "V_Ed", sol: VEd, symR: "V_pl,Rd", res: VplRd, unite: "kN" },
    ...(mv.reduit ? [{ cle: "mv", nom: `Flexion + tranchant (x = ${mv.x.toFixed(2).replace(".", ",")} m)`, sym: "M_Ed", sol: mv.MEd, symR: "M_V,Rd", res: mv.MVRd, unite: "kN·m" }] : []),
    { cle: "fleche", nom: `Flèche (L/${lim})`, sym: "δ", sol: delta, symR: "δ_adm", res: deltaAdm, unite: "mm" },
  ].map(v => ({ ...v, taux: v.sol / v.res }));
  const tauxMax = Math.max(...verifs.map(v => v.taux));

  return {
    profil: p, fy, L, Lc, gk, qk, lim, charges, forces, appuis, schema, extremites,
    EI, elu, els, MEd, VEd, delta, deltaAdm,
    MRd, A, hw, AvBrut, Av, VplRd, Aw, mv,
    g, C1, Mcr, lamLT, cLT, alphaLT, chi, MbRd,
    ame, verifs, tauxMax, ok: tauxMax <= 1 && !classe4, tube, classes, classe4, W,
    c1Approche: schema === "AA" && charges.length > 0,
  };
}
