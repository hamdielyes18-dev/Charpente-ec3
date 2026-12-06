// Module Ponts roulants : actions d'un pont roulant (EN 1991-3) et vérification de la poutre de roulement continue
// (EN 1993-6, avec renvois à l'EN 1993-1-1 et à l'EN 1993-1-5). Calculs seuls, sans affichage.
//
// Références lues dans les textes : EN 1991-3:2006 tableaux 2.2, 2.4 à 2.9, §2.5.2.1, §2.7, annexe A (tableau A.1) ;
// EN 1993-6:2007 §5.6.2, tableau 5.1, §5.8 et tableau 5.2, §6.3.2.3, §6.5, §6.7 et tableau 6.2, §7.3 à 7.6.
//
// Unités : kN, m pour les actions et l'analyse ; mm, N/mm² (MPa) pour les sections et les contraintes.

import { E, GM0, GM1, ALPHA, chiFl, valide } from "./commun.js";
import { PROFILS } from "./profils.js";
import { sections, enveloppeConvoi, effetsUniformes } from "./poutreContinue.js";

export const GAMMA_Q = 1.35;                     // actions variables de pont roulant (EN 1991-3, tableau A.1)
export const GAMMA_G_SUP = 1.35, GAMMA_G_INF = 1.0;
export const PHI1 = 1.1;                         // valeur haute de φ1 (tableau 2.4)
export const PHI4 = 1.0;                         // tolérances de voie respectées (tableau 2.4)

// Tableau 2.5 : β2 et φ2,min selon la classe de levage
export const CLASSES_LEVAGE = { HC1: [0.17, 1.05], HC2: [0.34, 1.10], HC3: [0.51, 1.15], HC4: [0.68, 1.20] };

// Tableau 2.8 : combinaisons de paires de galets (C couplés / I indépendants ; FF fixe-fixe / FM fixe-mobile)
export const SYSTEMES = {
  IFF: "IFF : galets indépendants, fixe / fixe",
  CFF: "CFF : galets couplés, fixe / fixe",
  IFM: "IFM : galets indépendants, fixe / mobile",
  CFM: "CFM : galets couplés, fixe / mobile",
};

// Poutres de roulement : profilés en I (UPN exclus)
export const PROFILS_PR = PROFILS.filter(p => p.t !== "UPN");

const RAD12 = Math.sqrt(12);

// ---------------------------------------------------------------------------------------------------------------
// Actions du pont roulant (EN 1991-3). Deux paires de galets (deux galets par rail), deux poutres de roulement.
// d = { Qh, Qt, Qc (kN), l, emin, a (m), hc ("HC1".."HC4"), vh (m/s), phi5, mu, entrainement ("individuel"|"central"),
//       mw, systeme (IFF, CFF, IFM, CFM), guidage ("boudins"|"galets"), x (mm, jeu), br (mm, largeur du champignon) }
export function actionsPont(d) {
  const { Qh, Qt, Qc, l, emin, a, vh, phi5, mu, mw, x, br } = d;
  if (!valide(Qh, Qt, Qc, l, emin, a, vh, phi5, mu, x, br) || Qh < 0 || Qt < 0 || Qc <= 0 || l <= 0 || a <= 0)
    return { erreur: "Vérifiez les données du pont roulant (charges ≥ 0, poids du pont, portée et empattement > 0)." };
  if (emin < 0 || emin >= l / 2) return { erreur: "L'approche minimale du crochet doit être comprise entre 0 et l/2." };
  if (vh < 0 || phi5 < 1 || mu <= 0 || x < 0 || br <= 0) return { erreur: "Vérifiez v_h ≥ 0, φ5 ≥ 1, μ > 0, jeu x ≥ 0 et largeur du champignon > 0." };
  if (!(d.hc in CLASSES_LEVAGE) || !(d.systeme in SYSTEMES)) return { erreur: "Classe de levage ou système de galets inconnu." };
  if (d.entrainement === "individuel" && (!Number.isInteger(mw) || mw < 1 || mw > 4))
    return { erreur: "Nombre de galets moteurs individuels m_w : entier de 1 à 4." };

  const nRoues = 2, nr = 2;                               // galets par rail (paires de galets n = 2), poutres de roulement
  // Charges par galet (figure 2.1) : chariot du côté du rail 1 (approche e_min)
  const prop = (l - emin) / l, propAcc = emin / l;
  const Qc_max = (Qc / 2 + Qt * prop) / nRoues,  Qh_max = Qh * prop / nRoues;      // pont chargé, rail le plus chargé
  const Qc_acc = (Qc / 2 + Qt * propAcc) / nRoues, Qh_acc = Qh * propAcc / nRoues; // charge d'accompagnement
  const Qrmax = Qc_max + Qh_max, Qracc = Qc_acc + Qh_acc;
  const Qrmin = (Qc / 2 + Qt * propAcc) / nRoues;        // pont à vide, chariot à l'opposé
  const Qrmin_acc = (Qc / 2 + Qt * prop) / nRoues;

  // Coefficients dynamiques (tableaux 2.4 et 2.5)
  const [beta2, phi2min] = CLASSES_LEVAGE[d.hc];
  const phi2 = phi2min + beta2 * vh;
  // Groupe 1 : φ1 sur le poids propre du pont (chariot compris), φ2 sur la charge levée
  const G1max = PHI1 * Qc_max + phi2 * Qh_max;
  const G1acc = PHI1 * Qc_acc + phi2 * Qh_acc;
  // Groupe 5 : φ4 = 1 sur poids propre et charge levée
  const G5max = PHI4 * Qrmax, G5acc = PHI4 * Qracc;

  // Effort d'entraînement (§2.7.3)
  const sumQmin = d.entrainement === "central" ? Qrmin + Qrmin_acc : mw * Qrmin;
  const K = mu * sumQmin;
  const HL = phi5 * K / nr;                                // éq. (2.2), par poutre de roulement
  // Efforts transversaux d'accélération (éq. 2.3 et 2.4)
  const sQmax = nRoues * Qrmax, sQacc = nRoues * Qracc, sQ = sQmax + sQacc;
  const xi1 = sQmax / sQ, xi2 = 1 - xi1;
  const ls = (xi1 - 0.5) * l, Mk = K * ls;
  const HT1 = phi5 * xi2 * Mk / a, HT2 = phi5 * xi1 * Mk / a;

  // Mise en crabe (§2.7.4) : organes de guidage au droit de la paire de galets avant (e1 = 0, e2 = a)
  const boudins = d.guidage !== "galets";
  const aext = a * 1000;                                   // mm
  const xF = Math.max(0.75 * x, boudins ? 10 : 5);         // tableau 2.7 : 0,75x ≥ 10 mm (boudins) ou 5 mm (galets)
  const y = (boudins ? 0.10 : 0.03) * br;                  // tableau 2.7 : y ≥ 0,10 b (boudins) ou 0,03 b (galets)
  const alphaF = xF / aext, alphaV = y / aext, alpha0 = 0.001;
  const alphaBrut = alphaF + alphaV + alpha0;
  const alpha = Math.min(alphaBrut, 0.015);                // éq. (2.12) : α ≤ 0,015 rad
  const f = Math.min(0.3 * (1 - Math.exp(-250 * alpha)), 0.3);   // éq. (2.11)
  const ej = [0, a], sej = a, sej2 = a * a;
  const couples = d.systeme[0] === "C", fixeFixe = d.systeme.slice(1) === "FF";
  const m = couples ? 1 : 0;                               // nombre de paires de galets couplés

  // λ du tableau 2.9 pour un côté guidé « 1 » (ξ_g = ξ1 du tableau) et l'autre côté « 2 »
  const crabe = (xg, xo) => {
    const h = (fixeFixe ? m * xg * xo * l * l + sej2 : m * xg * l * l + sej2) / sej;   // tableau 2.8
    const lamS = (fixeFixe ? 1 : xo) * (1 - sej / (nRoues * h));
    const lamL = couples ? xg * xo * l / (nRoues * h) : 0;
    const lam1T = ej.map(e => xo / nRoues * (1 - e / h));
    const lam2T = ej.map(e => fixeFixe ? xg / nRoues * (1 - e / h) : 0);
    return {
      h, lamS, lamL, lam1T, lam2T,
      S: f * lamS * sQ,
      HS1T: lam1T.map(v => f * v * sQ), HS2T: lam2T.map(v => f * v * sQ),
      HS1L: f * lamL * sQ, HS2L: f * lamL * sQ,             // sur la paire de galets couplés (j), nuls si indépendants
    };
  };
  const crabeA = crabe(xi1, xi2);   // guidage sur le rail le plus chargé
  const crabeB = crabe(xi2, xi1);   // guidage sur le rail le moins chargé

  return {
    Qh, Qt, Qc, l, emin, a, nRoues, nr,
    Qc_max, Qh_max, Qc_acc, Qh_acc, Qrmax, Qracc, Qrmin, Qrmin_acc,
    beta2, phi2min, phi2, phi1: PHI1, phi4: PHI4, phi5, mu,
    G1max, G1acc, G5max, G5acc,
    sumQmin, K, HL, sQmax, sQacc, sQ, xi1, xi2, ls, Mk, HT1, HT2,
    boudins, xF, y, alphaF, alphaV, alpha0, alphaBrut, alpha, f, m, couples, fixeFixe, crabeA, crabeB,
  };
}

// ---------------------------------------------------------------------------------------------------------------
// Coefficients du tableau 5.2 (EN 1993-6), semelles à faces parallèles : contraintes locales de flexion de l'aile
// inférieure aux points 0 (raccordement âme-aile), 1 (axe de la roue), 2 (bord libre). μ = 2n/(b − tw), éq. (5.7).
export function coefsAile(mu) {
  return {
    cx: [0.050 - 0.580 * mu + 0.148 * Math.exp(3.015 * mu),
         2.230 - 1.490 * mu + 1.390 * Math.exp(-18.33 * mu),
         0.730 - 1.580 * mu + 2.910 * Math.exp(-6.000 * mu)],
    cy: [-2.110 + 1.977 * mu + 0.0076 * Math.exp(6.530 * mu),
         10.108 - 7.408 * mu - 10.108 * Math.exp(-1.364 * mu),
         0],
  };
}

// Résistance de l'âme à une charge transversale appliquée par la semelle (EN 1993-1-5 §6, type a, âme non raidie)
export function resistanceAme({ ss, tf, tw, hw, b, fy }) {
  const kF = 6;                                            // 6 + 2(hw/a)², a → ∞ (pas de raidisseur)
  const Fcr = 0.9 * kF * E * tw ** 3 / hw;                 // N
  const m1 = b / tw;                                       // fyf·bf/(fyw·tw), même nuance
  const ly_ = m2 => ss + 2 * tf * (1 + Math.sqrt(m1 + m2));
  let m2 = 0.02 * (hw / tf) ** 2, ly = ly_(m2);
  let lamF = Math.sqrt(ly * tw * fy / Fcr);
  if (lamF <= 0.5) { m2 = 0; ly = ly_(0); lamF = Math.sqrt(ly * tw * fy / Fcr); }
  const chiF = Math.min(1, 0.5 / lamF);
  const Leff = chiF * ly;
  return { kF, Fcr, m1, m2, ly, lamF, chiF, Leff, FRd: fy * Leff * tw / GM1 };   // FRd en N
}

// ---------------------------------------------------------------------------------------------------------------
// Calcul complet. d = { pont: {…actionsPont}, type: "pose"|"suspendu", N (travées), L (m), profil (nom), fy (MPa),
//   Lc (m, maintiens latéraux de la semelle comprimée), gSup (kN/m),
//   rail (posé) : { mode: "plat"|"saisie", b, h (mm, rail plat) | br, bfr, hr (mm), Ir (cm⁴, rail usé), masse (kg/m) },
//   fixation : "b" (rail non solidaire, ou solidaire côté sécurité) | "c" (semelle élastomère ≥ 6 mm),
//   nAile (mm, suspendu : distance de l'axe du galet au bord de l'aile),
//   appuis : { gauche, droite } = "articulation" (défaut) | "encastrement" (plan vertical seulement) }
export function calculerPontRoulant(d) {
  const A_ = actionsPont(d.pont);
  if (A_.erreur) return { erreur: A_.erreur };
  const { N, L, fy, Lc, gSup } = d;
  const pose = d.type !== "suspendu";
  const p = PROFILS_PR.find(q => q.n === d.profil);
  if (!p) return { erreur: "Profilé inconnu." };
  if (!Number.isInteger(N) || N < 1 || N > 6) return { erreur: "Nombre de travées : entier de 1 à 6." };
  if (!valide(L, fy, Lc, gSup) || L <= 0 || fy <= 0 || Lc <= 0 || Lc > L + 1e-9 || gSup < 0)
    return { erreur: "Vérifiez la portée, la nuance, la distance entre maintiens latéraux (0 < Lc ≤ L) et la charge permanente (≥ 0)." };
  if (A_.a >= L) return { erreur: "L'empattement des galets doit être inférieur à la portée de la poutre de roulement." };
  const appuis = { gauche: d.appuis?.gauche ?? "articulation", droite: d.appuis?.droite ?? "articulation" };
  const TYPES = ["articulation", "encastrement"];
  if (!TYPES.includes(appuis.gauche) || !TYPES.includes(appuis.droite))
    return { erreur: "Appuis d'extrémité : articulation ou encastrement." };
  const enc = [appuis.gauche === "encastrement", appuis.droite === "encastrement"];

  // Section (mm)
  const { h, b, tw, tf, r } = p;
  const A = p.A * 100, Iy = p.Iy * 1e4, Wel = Iy / (h / 2);
  const hf = h - tf, hw = h - 2 * tf;
  const If = tf * b ** 3 / 12, Wf = tf * b * b / 6;        // une semelle, flexion latérale
  const Av = Math.max(A - 2 * b * tf + (tw + 2 * r) * tf, hw * tw);
  const eps = Math.sqrt(235 / fy);
  const cSem = (b - tw - 2 * r) / 2;
  if (cSem / tf > 14 * eps) return { erreur: `Semelle de classe 4 en compression (c/t = ${(cSem / tf).toFixed(1)} > 14ε) : non traité.` };

  // Rail (posé)
  let rail = null;
  if (pose) {
    const R = d.rail ?? {};
    if (R.mode === "plat") {
      if (!valide(R.b, R.h) || R.b <= 0 || R.h <= 0) return { erreur: "Vérifiez les dimensions du rail plat." };
      const hrUse = 0.75 * R.h;                            // usure : 25 % de t_r = h (§5.6.2(2))
      rail = { br: R.b, bfr: R.b, hr: R.h, hrUse, Ir: R.b * hrUse ** 3 / 12, masse: R.b * R.h * 7.85e-3 };
    } else {
      if (!valide(R.br, R.bfr, R.hr, R.Ir, R.masse) || R.br <= 0 || R.bfr <= 0 || R.hr <= 0 || R.Ir <= 0 || R.masse < 0)
        return { erreur: "Vérifiez les caractéristiques du rail (largeurs, hauteur, inertie, masse)." };
      rail = { br: R.br, bfr: R.bfr, hr: R.hr, hrUse: R.hr, Ir: R.Ir * 1e4, masse: R.masse };
    }
    if (rail.bfr > b) return { erreur: "Le patin du rail est plus large que la semelle." };
  } else if (!valide(d.nAile) || d.nAile <= 0 || d.nAile >= (b - tw) / 2 - 0.8 * r)
    return { erreur: "Distance n du galet au bord de l'aile : 0 < n < (b − tw)/2 − 0,8r." };

  // Charges permanentes (kN/m) : profilé + rail + charge saisie
  const gProfil = p.m * 9.81e-3, gRail = pose ? rail.masse * 9.81e-3 : 0;
  const g = gProfil + gRail + gSup;

  // Excentricité des charges de roue (EN 1991-3 §2.5.2.1(2)) et bras de levier des efforts horizontaux (posé)
  const ey = pose ? 0.25 * rail.br : 0;
  const hr = pose ? rail.hr : 0;

  // Cas de charges (valeurs caractéristiques par galet ; deux galets d'entraxe a)
  const cA = A_.crabeA, cB = A_.crabeB;
  const CAS = [
    { id: "G1-max", groupe: 1, nom: "Groupe 1, chariot côté poutre", V: A_.G1max, H: [A_.HT1, -A_.HT1], Nx: A_.HL },
    { id: "G1-acc", groupe: 1, nom: "Groupe 1, chariot côté opposé", V: A_.G1acc, H: [A_.HT2, -A_.HT2], Nx: A_.HL },
    { id: "G5-a1", groupe: 5, nom: "Groupe 5, guidage sur cette poutre (rail chargé)", V: A_.G5max, H: [cA.S - cA.HS1T[0], -cA.HS1T[1]], Nx: cA.HS1L },
    { id: "G5-a2", groupe: 5, nom: "Groupe 5, guidage sur l'autre poutre (rail chargé)", V: A_.G5max, H: [-cB.HS2T[0], -cB.HS2T[1]], Nx: cB.HS2L },
    { id: "G5-b1", groupe: 5, nom: "Groupe 5, guidage sur cette poutre (rail peu chargé)", V: A_.G5acc, H: [cB.S - cB.HS1T[0], -cB.HS1T[1]], Nx: cB.HS1L },
    { id: "G5-b2", groupe: 5, nom: "Groupe 5, guidage sur l'autre poutre (rail peu chargé)", V: A_.G5acc, H: [-cA.HS2T[0], -cA.HS2T[1]], Nx: cA.HS2L },
  ];
  // Efforts latéraux repris par les semelles (§5.6.2(4)) : posé, effort à la tête du rail → semelle supérieure,
  // torsion H·hr + V·ey reprise par un couple de semelles ; suspendu → semelle inférieure.
  const semelles = (c, s) => pose
    ? { sup: c.H.map(H => H * (1 + hr / hf) + s * c.V * ey / hf), inf: c.H.map(H => -(H * hr / hf + s * c.V * ey / hf)) }
    : { sup: [0, 0], inf: [...c.H] };
  const vecteurs = [];
  for (const c of CAS) {
    vecteurs.push({ forces: [c.V, c.V] });
    for (const s of [1, -1]) { const sm = semelles(c, s); vecteurs.push({ forces: sm.sup }, { forces: sm.inf }); }
  }
  vecteurs.push({ forces: [A_.Qrmax, A_.Qrmax] });          // flèche verticale : sans coefficient dynamique (tab. 7.2)

  // Analyse : enveloppes caractéristiques
  // Appuis d'extrémité dans le plan vertical (articulés ou encastrés). Dans le plan horizontal, les semelles
  // restent considérées articulées aux extrémités (encastrement latéral rarement réalisé, côté sécurité en travée).
  const secs = sections(N, L, 48, [A_.a]);
  const verticaux = new Set([...CAS.map((_, k) => 5 * k), vecteurs.length - 1]);
  const idxV = vecteurs.map((_, i) => i).filter(i => verticaux.has(i));
  const idxH = vecteurs.map((_, i) => i).filter(i => !verticaux.has(i));
  const envV = enveloppeConvoi(N, L, secs, [0, A_.a], idxV.map(i => vecteurs[i]), L / 48, enc);
  const envH = enveloppeConvoi(N, L, secs, [0, A_.a], idxH.map(i => vecteurs[i]));
  const env = [];
  idxV.forEach((i, j) => { env[i] = envV[j]; });
  idxH.forEach((i, j) => { env[i] = envH[j]; });
  const eg = effetsUniformes(N, L, secs, g, enc);
  const ns = secs.length;
  const absMax = (e, s) => Math.max(Math.abs(e.Mmax[s]), Math.abs(e.Mmin[s]));
  const ix = c => 5 * c;                                  // indice du premier vecteur du cas c

  // Grandeurs par section : ELU (γ) et ELS caractéristique
  const parSection = [];
  for (let s = 0; s < ns; s++) {
    const Mg = eg[s].M, Vg = Math.max(Math.abs(eg[s].VL), Math.abs(eg[s].VR));
    let Mp = -Infinity, Mn = Infinity, V = 0, MzSup = 0, MzInf = 0, Nx = 0;
    let MpS = -Infinity, MnS = Infinity, VS = 0, MzSupS = 0, MzInfS = 0, casMp = "", casMn = "";
    CAS.forEach((c, k) => {
      const ev = env[ix(k)];
      const mp = (Mg > 0 ? GAMMA_G_SUP : GAMMA_G_INF) * Mg + GAMMA_Q * ev.Mmax[s];
      const mn = (Mg < 0 ? GAMMA_G_SUP : GAMMA_G_INF) * Mg + GAMMA_Q * ev.Mmin[s];
      if (mp > Mp) { Mp = mp; casMp = c.nom; }
      if (mn < Mn) { Mn = mn; casMn = c.nom; }
      MpS = Math.max(MpS, Mg + ev.Mmax[s]); MnS = Math.min(MnS, Mg + ev.Mmin[s]);
      const vc = Math.max(Math.abs(ev.Vmax[s]), Math.abs(ev.Vmin[s]));
      V = Math.max(V, GAMMA_G_SUP * Vg + GAMMA_Q * vc); VS = Math.max(VS, Vg + vc);
      for (const o of [1, 3]) {                               // s = +1 puis −1
        MzSup = Math.max(MzSup, absMax(env[ix(k) + o], s)); MzInf = Math.max(MzInf, absMax(env[ix(k) + o + 1], s));
      }
      Nx = Math.max(Nx, c.Nx);
    });
    MzSupS = MzSup; MzInfS = MzInf;
    parSection.push({
      x: secs[s].x, Mp, Mn, V, MzSup: GAMMA_Q * MzSup, MzInf: GAMMA_Q * MzInf, N: GAMMA_Q * Nx, casMp, casMn,
      MpS, MnS, VS, MzSupS, MzInfS, NS: Nx,
    });
  }
  const maxDe = (cle, fn = v => v) => parSection.reduce((m, q) => Math.max(m, fn(q[cle])), -Infinity);
  const MyMax = maxDe("Mp"), MyMin = Math.min(...parSection.map(q => q.Mn));
  const VEd = maxDe("V"), NEd = maxDe("N");
  const MzSupEd = maxDe("MzSup"), MzInfEd = maxDe("MzInf");

  const verifs = [];
  const ajoute = (id, nom, sol, res, unite, ref, info = {}) =>
    verifs.push({ id, nom, sol, res, unite, ref, taux: sol / res, ...info });

  // ELU 1 : contrainte normale maximale dans les semelles (élastique, flexion déviée + effort normal)
  let sigSup = 0, sigInf = 0, xSig = 0;
  for (const q of parSection) {
    const sy = Math.max(Math.abs(q.Mp), Math.abs(q.Mn)) * 1e6 / Wel, sn = q.N * 1e3 / A;
    const s1 = sy + q.MzSup * 1e6 / Wf + sn, s2 = sy + q.MzInf * 1e6 / Wf + sn;
    if (Math.max(s1, s2) > Math.max(sigSup, sigInf)) xSig = q.x;
    sigSup = Math.max(sigSup, s1); sigInf = Math.max(sigInf, s2);
  }
  ajoute("sigma", "Contrainte normale dans les semelles (M_y, M_z, N)", Math.max(sigSup, sigInf), fy / GM0, "MPa", "EN 1993-1-1 §6.2.1(7)", { x: xSig });

  // ELU 2 : effort tranchant
  const VplRd = Av * fy / Math.sqrt(3) / GM0 / 1e3;
  ajoute("V", "Effort tranchant V_z,Ed", VEd, VplRd, "kN", "EN 1993-1-1 §6.2.6");

  // ELU 3 : contrainte de comparaison à la jonction âme-semelle
  let vm = 0;
  for (const q of parSection) {
    const s = Math.max(Math.abs(q.Mp), Math.abs(q.Mn)) * 1e6 * (h / 2 - tf) / Iy + q.N * 1e3 / A;
    const t = q.V * 1e3 / (hw * tw);
    vm = Math.max(vm, Math.sqrt(s * s + 3 * t * t));
  }
  ajoute("vm", "Contrainte de comparaison, jonction âme-semelle", vm, fy / GM0, "MPa", "EN 1993-1-1 §6.2.1(5)");

  // ELU 4 : déversement, semelle comprimée + 1/5 de l'âme en compression et flexion latérale (§6.3.2.3)
  const Ac = b * tf + tw * hw / 5;
  const Izc = tf * b ** 3 / 12 + (hw / 5) * tw ** 3 / 12, Wzc = Izc / (b / 2);
  const ic = Math.sqrt(Izc / Ac), lam1 = Math.PI * Math.sqrt(E / fy);
  const lamC = Lc * 1000 / ic / lam1;
  const chiC = chiFl(lamC, ALPHA.c);                       // section en T : courbe c (EN 1993-1-1 tab. 6.2)
  const NbRd = chiC * Ac * fy / GM1, MzRd = Wzc * fy / GM1;
  const interaction = (Nf, Mz) => {
    const n = Nf / NbRd;
    const kzz = Math.min(1 + 0.6 * lamC * n, 1 + 0.6 * n);   // annexe B, classe 3, C_mz = 1
    return { n, kzz, taux: n + kzz * Mz / MzRd };
  };
  let dev = { taux: 0 };
  for (const q of parSection) {
    const nA = q.N * 1e3 * Ac / A;
    for (const [M, Mz, semelle] of [[q.Mp, q.MzSup, "supérieure"], [-q.Mn, q.MzInf, "inférieure"]]) {
      if (M <= 0) continue;
      const Nf = M * 1e6 / hf + nA, it = interaction(Nf, Mz * 1e6);
      if (it.taux > dev.taux) dev = { ...it, Nf, Mz: Mz * 1e6, x: q.x, semelle };
    }
  }
  verifs.push({
    id: "dev", nom: `Déversement : semelle ${dev.semelle ?? "comprimée"} + 1/5 de l'âme (compression + flexion latérale)`,
    sol: dev.taux, res: 1, unite: "", ref: "EN 1993-6 §6.3.2.3", taux: dev.taux, x: dev.x,
  });

  // ELU 5 (posé) : résistance de l'âme sous la charge de roue (§6.5, EN 1993-1-5 §6 et §7.2)
  let ame = null, aile = null;
  const Froue = GAMMA_Q * Math.max(A_.G1max, A_.G5max);   // kN, charge de galet la plus forte
  if (pose) {
    const beff = Math.min(rail.bfr + rail.hrUse + tf, b);
    const IfEff = beff * tf ** 3 / 12;
    const leff = (d.fixation === "c" ? 4.25 : 3.25) * Math.cbrt((rail.Ir + IfEff) / tw);
    const ss = Math.max(leff - 2 * tf, 0);
    const R = resistanceAme({ ss, tf, tw, hw, b, fy });
    const eta2 = Froue * 1e3 / R.FRd;
    const eta1 = Math.max(Math.abs(MyMax), Math.abs(MyMin)) * 1e6 / (Wel * fy / GM0);
    ame = { beff, IfEff, leff, ss, ...R, eta1, eta2, F: Froue };
    ajoute("ame", "Résistance de l'âme sous la charge de galet F_z,Ed", Froue, R.FRd / 1e3, "kN", "EN 1993-6 §6.5, EN 1993-1-5 §6");
    verifs.push({ id: "ame-int", nom: "Interaction charge de galet et flexion : η₂ + 0,8 η₁ ≤ 1,4", sol: eta2 + 0.8 * eta1, res: 1.4,
      unite: "", ref: "EN 1993-1-5 §7.2", taux: (eta2 + 0.8 * eta1) / 1.4 });
  } else {
    // ELU 5 (suspendu) : résistance de l'aile inférieure (§6.7), deux galets par position (un de chaque côté de l'âme)
    const n = d.nAile, mBras = 0.5 * (b - tw) - 0.8 * r - n;
    const xw = A_.a * 1000;
    const base = 4 * Math.SQRT2 * (mBras + n);
    const leffA = xw >= base ? base : 2 * Math.SQRT2 * (mBras + n) + 0.5 * xw;   // tableau 6.2, cas (b)
    let sigF = 0;
    for (const q of parSection) sigF = Math.max(sigF, Math.max(Math.abs(q.Mp), Math.abs(q.Mn)) * 1e6 * (h / 2 - tf / 2) / Iy + q.N * 1e3 / A);
    const FfRd = leffA * tf * tf * fy / GM0 / (4 * mBras) * (1 - (sigF / (fy / GM0)) ** 2);
    aile = { n, m: mBras, xw, leff: leffA, sigF, FfRd, F: Froue / 2 };
    ajoute("aile", "Résistance de l'aile inférieure à un galet (F_z,Ed = charge par position / 2)", Froue / 2, Math.max(FfRd, 0) / 1e3, "kN", "EN 1993-6 §6.7, tab. 6.2 (b)");
  }

  // ELS 1 : flèche verticale (caractéristique, sans coefficient dynamique) — tableau 7.2
  const EIy = E * Iy / 1e9;                               // kN·m²
  const eSls = env[vecteurs.length - 1];
  let dz = 0;
  for (let s = 0; s < ns; s++) dz = Math.max(dz, (eg[s].W + eSls.Wmax[s]) / EIy * 1000);   // mm
  const dzLim = Math.min(L * 1000 / 600, 25);
  ajoute("dz", "Flèche verticale δ_z (caractéristique, sans coefficient dynamique)", dz, dzLim, "mm", "EN 1993-6 tab. 7.2 a)");

  // ELS 2 : déformation horizontale δ_y de la semelle portant le rail (caractéristique) — tableau 7.1
  const EIf = E * If / 1e9;
  let dy = 0;
  CAS.forEach((c, k) => {
    for (const o of [1, 3]) {
      const ev = env[ix(k) + o + (pose ? 0 : 1)];
      for (let s = 0; s < ns; s++) dy = Math.max(dy, Math.max(Math.abs(ev.Wmax[s]), Math.abs(ev.Wmin[s])) / EIf * 1000);
    }
  });
  ajoute("dy", `Déformation horizontale δ_y (semelle ${pose ? "supérieure" : "inférieure"}, caractéristique)`, dy, L * 1000 / 600, "mm", "EN 1993-6 tab. 7.1 a)");

  // ELS 3 : comportement réversible (§7.5), combinaison caractéristique, γ_M,ser = 1
  let rev = null;
  if (pose) {
    const Fc = Math.max(A_.G1max, A_.G5max) * 1e3;         // N, galet caractéristique (coefficients dynamiques inclus)
    const sz = Fc / (ame.leff * tw);                        // σ_oz,Ed,ser (§5.7.1), compression
    let crit = 0, sigTete = 0, detail = null;
    for (const q of parSection) {
      const c = (h / 2 - tf) / Iy * 1e6;
      const tau = q.VS * 1e3 / (hw * tw) + 0.2 * sz;        // §5.7.2 : τ local = 20 % de σ_oz
      for (const sx of [-q.MpS * c, -q.MnS * c]) {          // compression en fibre supérieure si M > 0 ; σz = −σ_oz
        const v = Math.sqrt(sx * sx + sz * sz - sx * -sz + 3 * tau * tau);
        if (v > crit) { crit = v; detail = { sx, sz: -sz, tau, x: q.x }; }
      }
      const st = Math.max(Math.abs(q.MpS), Math.abs(q.MnS)) * 1e6 / Wel + q.MzSupS * 1e6 / Wf + q.NS * 1e3 / A;
      sigTete = Math.max(sigTete, st);
    }
    rev = { sz, crit, sigTete, detail };
    ajoute("rev-ame", "Réversibilité, haut de l'âme sous galet (σ_x, σ_z = σ_oz, τ) éq. (7.2e)", crit, fy, "MPa", "EN 1993-6 §7.5, §5.7");
    ajoute("rev-sem", "Réversibilité, bord de la semelle supérieure éq. (7.2a)", sigTete, fy, "MPa", "EN 1993-6 §7.5(1)");
  } else {
    const n = d.nAile, mu = 2 * n / (b - tw);
    const C = coefsAile(mu);
    const Fc = Math.max(A_.G1max, A_.G5max) / 2 * 1e3;      // N, par galet
    const t1 = tf;
    const ys = [tw / 2, b / 2 - n, b / 2];                  // points 0, 1, 2 (distance à l'axe de l'âme)
    let crit = 0, detail = null;
    for (const q of parSection) {
      for (const Mg of [q.MpS, q.MnS]) {
        const sGlob = Mg * 1e6 / Wel + q.NS * 1e3 / A;      // fibre inférieure : traction si M > 0
        for (let i = 0; i < 3; i++) {
          const sLat = q.MzInfS * 1e6 * ys[i] / If;
          for (const sg of [1, -1]) {
            const sx = sGlob + sg * sLat + C.cx[i] * Fc / t1 ** 2, sy = C.cy[i] * Fc / t1 ** 2;
            const v = Math.sqrt(sx * sx + sy * sy - sx * sy);
            if (v > crit) { crit = v; detail = { point: i, sx, sy, x: q.x }; }
          }
        }
      }
    }
    rev = { mu, ...C, Fc, crit, detail };
    ajoute("rev-aile", "Réversibilité, aile inférieure (σ_ox, σ_oy locales + globales) éq. (7.2d)", crit, fy, "MPa", "EN 1993-6 §7.5(3), §5.8");
  }

  // ELS 4 : vibrations latérales de la semelle inférieure (§7.6) et respiration de l'âme (§7.4(3))
  const iz = b / RAD12;
  ajoute("vib", "Élancement de la semelle inférieure L/i_z ≤ 250", L * 1000 / iz, 250, "", "EN 1993-6 §7.6");
  ajoute("resp", "Respiration de l'âme : h_w/t_w < 120", hw / tw, 120, "", "EN 1993-6 §7.4(3)");

  // Réactions d'appui maximales (ELU, information pour les poteaux et consoles)
  const RgMax = [];
  for (let i = 0; i <= N; i++) {
    let Rv = 0, Rh = 0;
    CAS.forEach((c, k) => {
      Rv = Math.max(Rv, env[ix(k)].Rmax[i]);
      for (const o of [1, 3]) Rh = Math.max(Rh, Math.abs(env[ix(k) + o + (pose ? 0 : 1)].Rmax[i]), Math.abs(env[ix(k) + o + (pose ? 0 : 1)].Rmin[i]));
    });
    RgMax.push({ Rv, Rh });
  }
  const gReac = effetsUniformes(N, L, sections(N, L, 1), g, enc);   // réactions de g : par différence de tranchants
  const reactions = RgMax.map((q, i) => {
    const vd = i < N ? gReac[2 * i].VR : 0, vg = i > 0 ? gReac[2 * i - 1].VL : 0;
    const Rg = vd - vg;
    const fixe = (i === 0 && enc[0]) || (i === N && enc[1]);
    const MEd = fixe ? (i === 0 ? parSection[0] : parSection[parSection.length - 1]).Mn : null;
    return { appui: i, Rg, RvEd: GAMMA_G_SUP * Rg + GAMMA_Q * q.Rv, RhEd: GAMMA_Q * q.Rh, RvK: Rg + q.Rv, MEd };
  });

  const tauxMax = Math.max(...verifs.map(v => v.taux));
  return {
    actions: A_, cas: CAS, pose, N, L, appuis, enc, fy, Lc, g, gProfil, gRail, gSup, ey, hr,
    profil: p, A, Iy, Wel, hf, hw, If, Wf, Av, VplRd, rail,
    MyMax, MyMin, VEd, NEd, MzSupEd, MzInfEd,
    flange: { Ac, Izc, Wzc, ic, lamC, chiC, NbRd, MzRd, ...dev },
    ame, aile, rev, dz, dzLim, dy, reactions,
    parSection, verifs, tauxMax, ok: tauxMax <= 1,
  };
}
