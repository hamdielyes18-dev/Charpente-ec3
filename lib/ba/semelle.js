// Semelles superficielles en béton armé : semelle isolée sous poteau rectangulaire et semelle filante sous mur.
// Dimensions en plan par la contrainte du sol à l'ELS (diagramme de Meyerhof), hauteur de semelle rigide (d ≥ (B − b)/4),
// aciers par bielles et tirants (EN 1992-1-1 §5.6.4 et §6.5 : N·(B − b)/(8·d·f_yd)), majorés par (1 + 3e/B) si e ≤ B/6 ;
// au-delà, effort du tirant de l'EN 1992-1-1 §9.8.2.2 (F_s = R·z_e/z_i, section à 0,15b à l'intérieur du poteau, z_i = 0,9d) ; poinçonnement EC2 §6.4.4(2) ; ancrage (crochets si l_b > B/4).
// Unités : efforts en kN (isolée) ou kN/m (filante), moments en kN·m (ou kN·m/m), longueurs en m sauf mention mm.

import { beton, acier, aireBarres, POIDS_BA } from "./materiaux.js";

export const GAMMA_G = 1.35, GAMMA_Q = 1.5;
const arrondi = (v, pas) => Math.round(Math.ceil(v / pas - 1e-9) * pas * 1e6) / 1e6;
export const S_MAX = 250;                          // espacement maximal des barres (mm), choix constructif

// Aciers d'une direction (bielles ou moments). N en kN, e en m, B et b en m, d en mm → mm² (total pour la direction)
export function aciersDirection(N, e, B, b, d, fyd) {
  if (e <= B / 6 + 1e-12) {
    const Nc = N * (1 + 3 * e / B);
    return { methode: "bielles", Nc, As: Nc * 1e3 * (B - b) * 1e3 / (8 * d * fyd) };
  }
  // EN 1992-1-1 §9.8.2.2 : moment R·z_e de la réaction du sol (diagramme triangulaire, sol partiellement soulevé)
  // par rapport à la section située à 0,15b à l'intérieur du nu du poteau (soit 0,35b de son axe).
  const c = 3 * (B / 2 - e), s = B / 2 - 0.35 * b;               // longueur comprimée, distance bord – section (m)
  const M1 = s <= c ? N * s * s * (3 * c - s) / (3 * c * c) : N * (s - c / 3);   // kN·m
  return { methode: "moments", M1, As: M1 * 1e6 / (0.9 * d * fyd) };
}

// Longueur d'ancrage de référence l_b,rqd = φ/4·f_yd/f_bd (§8.4.3), bonnes conditions d'adhérence
export function ancrage(phi, bet, ac) {
  const fbd = 2.25 * 0.7 * bet.fctm / 1.5 * (phi > 32 ? (132 - phi) / 100 : 1);
  return { fbd, lb: phi / 4 * ac.fyd / fbd };
}

// Poinçonnement d'une semelle sous poteau (§6.4.4(2)) : contour à la distance a ≤ 2d du nu, V réduit de la réaction
// du sol à l'intérieur du contour ; on retient le contour le plus défavorable.
export function poinconnementSemelle({ N, A, B, a, b, d, rho, fck }) {
  const k = Math.min(1 + Math.sqrt(200 / d), 2);
  const vmin = 0.035 * k ** 1.5 * Math.sqrt(fck);
  const vc = Math.max(0.12 * k * (100 * Math.min(rho, 0.02) * fck) ** (1 / 3), vmin);
  const sigma = N / (A * B);                                         // kN/m², poids de la semelle exclu (il s'équilibre)
  let pire = null;
  for (let i = 1; i <= 40; i++) {
    const x = 2 * d * i / 40;                                         // mm
    if (a * 1e3 + 2 * x > A * 1e3 || b * 1e3 + 2 * x > B * 1e3) break;   // contour hors de la semelle
    const u = 2 * (a + b) * 1e3 + 2 * Math.PI * x;                    // mm
    const aire = (a * b * 1e6 + 2 * x * (a + b) * 1e3 + Math.PI * x * x) / 1e6;   // m²
    const Vred = N - sigma * aire;
    const vEd = Vred * 1e3 / (u * d), vRd = vc * 2 * d / x;
    if (!pire || vEd / vRd > pire.taux) pire = { x, u, aire, Vred, vEd, vRd, taux: vEd / vRd };
  }
  return { k, vmin, vc, sigma, pire };
}

// d = { type: "isolee" | "filante", a, b (m, poteau ou mur ; filante : b seul), G, Q, MG, MQ (moment autour de l'axe
//   parallèle à B : excentricité dans le sens A), sigmaAdm (kPa, ELS), D (m, profondeur d'assise), gammaSol (kN/m³),
//   fck, fyk, c (mm), phi (mm), imposer: null | { A, B, h (m) } }
export function calculerSemelle(d) {
  const filante = d.type === "filante";
  const { G, Q, sigmaAdm, D, c, phi, fck } = d;
  const MG = d.MG ?? 0, MQ = d.MQ ?? 0, gammaSol = d.gammaSol ?? 18;
  const a = filante ? d.b : d.a, b = filante ? 1 : d.b;               // filante : sens A = largeur, B = 1 m de mur
  const fyk = d.fyk ?? 500;
  if (![a, b, G, Q, MG, MQ, sigmaAdm, D, c, phi, fck, gammaSol].every(Number.isFinite) || a <= 0 || b <= 0 || G < 0 || Q < 0
    || sigmaAdm <= 0 || D < 0 || c <= 0 || phi <= 0 || G + Q <= 0)
    return { erreur: "Vérifiez les données (dimensions, charges et contrainte admissible positives)." };
  if (fck < 12 || fck > 50) return { erreur: "Classe de béton traitée : C12/15 à C50/60." };
  const bet = beton(fck), ac = acier(fyk);
  const Nser = G + Q, Mser = MG + MQ;
  const Nu = GAMMA_G * G + GAMMA_Q * Q, Mu = GAMMA_G * MG + GAMMA_Q * MQ;

  // Hauteur de semelle rigide : d ≥ max(A − a ; B − b)/4, h = d + c + φ, multiple de 50 mm, ≥ 200 mm
  const hauteur = (A, B) => Math.max(0.2, arrondi((Math.max(A - a, filante ? 0 : B - b) / 4) + (c + 1.5 * phi) / 1e3, 0.05));
  const poids = (A, B, h) => A * B * (h * POIDS_BA + Math.max(D - h, 0) * gammaSol);   // semelle + terres au-dessus
  const etat = (A, B, h) => {
    const W = poids(A, B, h), N = Nser + W;
    const e = Mser / N, Ar = A - 2 * Math.abs(e);
    return { W, N, e, Ar, q: Ar > 0 ? N / (Ar * B) : Infinity };
  };

  let A, B, h;
  if (d.imposer) {
    ({ A, B } = d.imposer);
    if (filante) B = 1;
    if (![A, B].every(Number.isFinite) || A < a || B < b) return { erreur: "Dimensions imposées : la semelle doit déborder du poteau ou du mur." };
    h = Number.isFinite(d.imposer.h) && d.imposer.h > 0 ? d.imposer.h : hauteur(A, B);
  } else {
    // recherche de la plus petite semelle (pas de 5 cm), homothétique au poteau pour une semelle isolée
    const r = filante ? 1 : a / b;
    for (let Bt = 0.05; Bt < 30; Bt += 0.05) {
      const At = filante ? Math.max(arrondi(Bt, 0.05), a) : Math.max(arrondi(Bt * r, 0.05), a);
      const Bc = filante ? 1 : Math.max(arrondi(Bt, 0.05), b);
      const ht = hauteur(At, Bc), s = etat(At, Bc, ht);
      if (s.q <= sigmaAdm && Math.abs(s.e) <= At / 6) { A = At; B = Bc; h = ht; break; }
      if (filante && Bt > 30) break;
    }
    if (A === undefined) return { erreur: "Aucune semelle de moins de 30 m ne convient : sol trop faible (envisager un radier ou des fondations profondes)." };
  }

  const els = etat(A, B, h);
  const dA = h * 1e3 - c - phi / 2, dB = dA - phi;
  if (dB <= 0) return { erreur: "Hauteur insuffisante pour l'enrobage et le diamètre choisis." };

  // ELU : excentricité de l'effort du poteau seul pour les aciers ; contrainte ELU au sol (information)
  const eu = Nu > 0 ? Math.abs(Mu) / Nu : 0;
  const Wu = GAMMA_G * els.W, NuTot = Nu + Wu, euTot = Math.abs(Mu) / NuTot, qu = NuTot / ((A - 2 * euTot) * B);
  const dirA = aciersDirection(Nu, eu, A, a, dA, ac.fyd);
  const dirB = filante ? null : aciersDirection(Nu, 0, B, b, dB, ac.fyd);
  const AsMinA = Math.max(0.26 * bet.fctm / fyk, 0.0013) * B * 1e3 * dA;
  const AsMinB = filante ? 0 : Math.max(0.26 * bet.fctm / fyk, 0.0013) * A * 1e3 * dB;
  // filante : aciers de répartition (sens du mur) ≥ A_s/4 par mètre et ≥ minimum constructif
  const AsA = Math.max(dirA.As, AsMinA);
  const AsB = filante ? AsA * A / 4 : Math.max(dirB.As, AsMinB);
  // barres réparties sur une largeur (m) ; espacement entre axes ≤ S_MAX
  const barres = (As, largeur) => {
    const L = largeur * 1e3 - 2 * c - phi;
    const n = Math.max(Math.ceil(As / aireBarres(1, phi) - 1e-9), Math.ceil(L / S_MAX - 1e-9) + 1, 2);
    return { n, AsProv: n * aireBarres(1, phi), s: Math.floor(L / (n - 1)) };
  };
  // filante : barres transversales par mètre de mur, espacement multiple de 5 mm
  const parMetre = As => {
    const s = Math.min(Math.floor(1000 * aireBarres(1, phi) / As / 5) * 5, S_MAX);
    return { n: 1000 / s, AsProv: 1000 * aireBarres(1, phi) / s, s };
  };
  // isolée : les barres // A sont réparties sur la largeur B (et réciproquement) ; filante : par mètre de mur
  const nappeA = filante ? parMetre(AsA) : barres(AsA, B), nappeB = barres(AsB, A);

  const anc = ancrage(phi, bet, ac);
  const crochetsA = anc.lb > A * 1e3 / 4, crochetsB = !filante && anc.lb > B * 1e3 / 4;

  const verifs = [];
  const ajoute = (cle, nom, sol, res, unite, ref) => verifs.push({ cle, nom, sol, res, unite, ref, taux: sol / res });
  ajoute("sol", "Contrainte sous la semelle (ELS, Meyerhof) q ≤ σ_adm", els.q, sigmaAdm, "kPa", "EN 1997-1 §6.5 (méthode admissible)");
  ajoute("excentricite", "Semelle entièrement comprimée à l'ELS : e ≤ A/6", Math.abs(els.e), A / 6, "m", "usage");
  ajoute("rigidite", "Semelle rigide : (A − a)/4 ≤ d", (A - a) / 4 * 1e3, dA, "mm", "méthode des bielles");
  if (!filante) ajoute("rigidite-b", "Semelle rigide : (B − b)/4 ≤ d", (B - b) / 4 * 1e3, dB, "mm", "méthode des bielles");
  // Filante : effort tranchant par mètre à la distance d du nu du mur (côté le plus chargé), réaction nette du sol
  // sous N_Ed (le poids propre de la semelle et des terres s'équilibre localement) ; v_min = 0,035k^1,5·√f_ck (AN, prudent)
  let tranchant = null;
  if (filante) {
    const Lv = (A - a) / 2 - dA / 1e3;                                // m, longueur de console au-delà de la section
    if (Lv > 0) {
      // contrainte nette au bord le plus chargé et à la section (trapèze si e ≤ A/6, sinon triangle)
      const p = eu <= A / 6
        ? x => Nu / A * (1 + 6 * eu * (1 - 2 * x / A) / A)
        : x => { const L = 3 * (A / 2 - eu); return x < L ? 2 * Nu / L * (1 - x / L) : 0; };
      const VEd = (p(0) + p(Lv)) / 2 * Lv;                             // kN/m (p linéaire sur la console)
      const k = Math.min(2, 1 + Math.sqrt(200 / dA)), rhoL = Math.min(0.02, nappeA.AsProv / (1000 * dA));
      const vmin = 0.035 * k ** 1.5 * Math.sqrt(fck);
      const vRdc = Math.max(0.18 / 1.5 * k * (100 * rhoL * fck) ** (1 / 3), vmin);
      tranchant = { Lv, VEd, k, rhoL, vmin, vRdc, VRdc: vRdc * dA };   // VRdc en kN/m (MPa × mm × 1 m / 1000 × 1000)
      ajoute("tranchant", "Effort tranchant à d du nu du mur : V_Ed ≤ V_Rd,c", VEd, tranchant.VRdc, "kN/m", "EN 1992-1-1 §6.2.2");
    }
  }
  let poin = null;
  if (!filante) {
    const rho = Math.sqrt(nappeA.AsProv / (B * 1e3 * dA) * nappeB.AsProv / (A * 1e3 * dB));
    poin = poinconnementSemelle({ N: Nu, A, B, a, b, d: (dA + dB) / 2, rho, fck });
    if (poin.pire) ajoute("poin", "Poinçonnement (contour le plus défavorable, a ≤ 2d)", poin.pire.vEd, poin.pire.vRd, "MPa", "EN 1992-1-1 §6.4.4(2)");
  }
  const tauxMax = Math.max(...verifs.map(v => v.taux));

  return {
    filante, a, b, A, B, h, D, G, Q, MG, MQ, Nser, Mser, Nu, Mu, eu, sigmaAdm, gammaSol, fck, fyk, c, phi, bet, ac,
    els, dA, dB, Wu, NuTot, qu, dirA, dirB, AsMinA, AsMinB, AsA, AsB, nappeA, nappeB, anc, crochetsA, crochetsB, poin, tranchant,
    hTropHaute: h > D, verifs, tauxMax, ok: tauxMax <= 1,
  };
}
