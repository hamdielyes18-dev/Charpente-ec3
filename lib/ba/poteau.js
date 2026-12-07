// Poteau rectangulaire en béton armé (NF EN 1992-1-1 et AN française) : calculs seuls, sans affichage.
// Compression et flexion composée déviée ; effets du second ordre par la méthode de la courbure nominale
// (§5.8.8) quand l'élancement dépasse λ_lim (§5.8.3.1) ; imperfection e_i = l0/400 (§5.2(9)) ; excentricité
// minimale e0 = max(h/30 ; 20 mm) (§6.1(4)) ; flexion déviée par l'éq. (5.39). Ferraillage : recherche de la
// disposition symétrique la plus légère (barres du diamètre choisi réparties sur les quatre faces).
//
// Unités : N, mm, MPa (efforts d'entrée en kN et kN·m, hauteur en m).

import { ES, LAMBDA, ETA, aireBarres } from "./materiaux.js";
import { beton, acier } from "./materiaux.js";
import { longueurFlambement } from "../ec3/poteau.js";

export const EPS_C3 = 1.75e-3, EPS_CU3 = 3.5e-3;   // diagramme rectangulaire (§3.1.7(3), tableau 3.1)
export const DG = 20;                               // plus gros granulat (mm) pour l'espacement des barres

// Efforts résistants (N, M par rapport au centre de la section) pour une profondeur d'axe neutre x, section de
// hauteur H (dans le plan de flexion) et de largeur B. barres : [{ y (depuis la fibre comprimée), A }].
// Pivots : x ≤ H → ε = ε_cu3 sur la fibre comprimée ; x > H → ε = ε_c3 à la profondeur (1 − ε_c3/ε_cu3)·H = H/2.
// Le béton déplacé par les barres comprimées est déduit.
export function effortsSection(x, H, B, barres, bet, ac) {
  const fcd = ETA * bet.fcd;
  const a = Math.min(LAMBDA * x, H);
  const yPivot = (1 - EPS_C3 / EPS_CU3) * H;
  const eps = y => (x <= H ? EPS_CU3 * (x - y) / x : EPS_C3 * (x - y) / (x - yPivot));
  let N = a * B * fcd, M = a * B * fcd * (H / 2 - a / 2);
  for (const { y, A } of barres) {
    let s = Math.max(-ac.fyd, Math.min(ac.fyd, ES * eps(y)));
    if (y < a) s -= fcd;                                   // béton déplacé
    N += A * s; M += A * s * (H / 2 - y);
  }
  return { N, M };
}

// Moment résistant sous l'effort normal N (N, compression positive) : dichotomie sur x (N(x) croissant).
// Renvoie { MRd, x } ou { horsDomaine } si N dépasse la résistance en compression centrée ou en traction pure.
export function momentResistantN(N, H, B, barres, bet, ac) {
  let lo = 1e-6 * H, hi = 1e4 * H;
  if (effortsSection(hi, H, B, barres, bet, ac).N < N || effortsSection(lo, H, B, barres, bet, ac).N > N) return { horsDomaine: true, MRd: 0 };
  for (let i = 0; i < 200; i++) {
    const mid = Math.sqrt(lo * hi);                          // dichotomie géométrique (x varie sur plusieurs ordres)
    if (effortsSection(mid, H, B, barres, bet, ac).N > N) hi = mid; else lo = mid;
  }
  const x = Math.sqrt(lo * hi);
  return { x, MRd: effortsSection(x, H, B, barres, bet, ac).M };
}

// Résistance en compression centrée (x → ∞ : ε = ε_c3 partout, béton à f_cd sur toute la section)
export const NRdCentre = (b, h, As, bet, ac) => b * h * ETA * bet.fcd + As * (Math.min(ES * EPS_C3, ac.fyd) - ETA * bet.fcd);

// Disposition : nb barres sur chacune des deux faces de largeur b, nh barres sur chacune des deux faces de
// hauteur h (coins comptés dans les deux). Coordonnées depuis un coin : u le long de b, v le long de h.
export function disposition(nb, nh, b, h, a) {
  const pos = [];
  const cle = new Set();
  const ajoute = (u, v) => { const k = `${u.toFixed(3)},${v.toFixed(3)}`; if (!cle.has(k)) { cle.add(k); pos.push({ u, v }); } };
  for (let i = 0; i < nb; i++) { const u = a + (b - 2 * a) * i / (nb - 1); ajoute(u, a); ajoute(u, h - a); }
  for (let j = 0; j < nh; j++) { const v = a + (h - 2 * a) * j / (nh - 1); ajoute(a, v); ajoute(b - a, v); }
  return pos;
}

// Exposant a de la flexion déviée (§5.8.9(4)) : interpolation linéaire de N_Ed/N_Rd = 0,1 / 0,7 / 1,0 → 1 / 1,5 / 2
export function exposantDevie(r) {
  if (r <= 0.1) return 1;
  if (r <= 0.7) return 1 + (r - 0.1) / 0.6 * 0.5;
  return Math.min(2, 1.5 + (r - 0.7) / 0.3 * 0.5);
}

// Second ordre selon un axe, méthode de la courbure nominale. Moments en N·mm (signés, M02 = plus grand en valeur
// absolue), dimensions mm. Renvoie les moments de calcul et les grandeurs intermédiaires.
export function secondOrdre({ NEd, M01, M02, l0, H, B, d, As, deplacable, phiEf, bet, ac }) {
  const Ac = B * H, fcd = ETA * bet.fcd;
  const i = H / Math.sqrt(12), lam = l0 / i;
  const n = NEd / (Ac * fcd);
  const rm = Math.abs(M02) > 0 ? M01 / M02 : 1;
  const C = deplacable ? 0.7 : 1.7 - rm;
  // §5.8.3.1 : A = 1/(1 + 0,2φ_ef) et B = √(1 + 2ω), calculés puisque φ_ef et ω sont connus (0,7 et 1,1 par défaut sinon)
  const omegaL = As * ac.fyd / (Ac * fcd);
  const A = 1 / (1 + 0.2 * phiEf), Bc = Math.sqrt(1 + 2 * omegaL);
  const lamLim = 20 * A * Bc * C / Math.sqrt(Math.max(n, 1e-9));
  // Imperfection e_i = l0/400, ajoutée dans le sens du moment le plus grand ; excentricité minimale
  const ei = l0 / 400, sgn = M02 >= 0 ? 1 : -1;
  const M02i = M02 + sgn * NEd * ei, M01i = M01 + sgn * NEd * ei;
  const e0 = Math.max(H / 30, 20);
  let M2 = 0, detail = null;
  const secondOrdreActif = lam > lamLim;
  if (secondOrdreActif) {
    const omega = As * ac.fyd / (Ac * fcd), nu = 1 + omega, nbal = 0.4;
    const Kr = Math.min(1, Math.max(0, (nu - n) / (nu - nbal)));
    const beta = 0.35 + bet.fck / 200 - lam / 150;
    const Kphi = Math.max(1, 1 + beta * phiEf);
    const r0 = ac.epsYd / (0.45 * d);
    const courbure = Kr * Kphi * r0;
    const e2 = courbure * l0 * l0 / 10;                       // c = 10 (section constante)
    M2 = NEd * e2;
    detail = { omega, nu, Kr, beta, Kphi, r0, courbure, e2 };
  }
  // Moment de calcul (§5.8.8.2(2)-(3)) : nœuds fixes → moment équivalent au milieu ; nœuds déplaçables → M02 + M2
  const M0e = Math.max(0.6 * Math.abs(M02i) + 0.4 * Math.sign(M02i) * M01i, 0.4 * Math.abs(M02i));
  const MEd = deplacable
    ? Math.max(Math.abs(M02i) + M2, NEd * e0)
    : Math.max(Math.abs(M02i), M0e + M2, Math.abs(M01i) + 0.5 * M2, NEd * e0);
  return { i, lam, n, rm, A, B: Bc, C, lamLim, ei, e0, M02i, M01i, M0e, M2, secondOrdreActif, detail, MEd };
}

// d = { b, h (mm), L (m), appuis: { y: {pied, tete}, z: {pied, tete} } ou l0y, l0z (m), NEd (kN), MyTete, MyPied,
//   MzTete, MzPied (kN·m, premier ordre), fck, fyk, c (mm, enrobage des cadres), phiL, phiT (mm), phiEf }
export function calculerPoteauBA(d) {
  const { b, h, L, NEd, fck, c, phiL, phiT, phiEf } = d;
  const fyk = d.fyk ?? 500;
  const M = [d.MyTete, d.MyPied, d.MzTete, d.MzPied].map(v => v ?? 0);
  if (![b, h, L, NEd, fck, c, phiL, phiT, phiEf, ...M].every(Number.isFinite) || b <= 0 || h <= 0 || L <= 0 || NEd <= 0
      || c <= 0 || phiL <= 0 || phiT <= 0 || phiEf < 0)
    return { erreur: "Vérifiez les données (dimensions, hauteur, enrobage et effort normal de compression positifs)." };
  if (fck < 12 || fck > 50) return { erreur: "Classe de béton traitée : C12/15 à C50/60." };
  if (phiL < 8) return { erreur: "Diamètre minimal des barres longitudinales : 8 mm (§9.5.2(1))." };
  const bet = beton(fck), ac = acier(fyk);
  const a = c + phiT + phiL / 2;                                 // axe des barres depuis le parement
  if (2 * a >= Math.min(b, h)) return { erreur: "Section trop petite pour l'enrobage et les diamètres choisis." };

  // Longueurs efficaces (m) : appuis du poteau isolé, ou saisies
  const plans = {};
  for (const p of ["y", "z"]) {
    if (d.appuis) {
      const k = longueurFlambement(d.appuis[p].pied, d.appuis[p].tete);
      if (k.erreur) return { erreur: k.erreur };
      plans[p] = { K: k.K, l0: k.K * L, deplacable: k.deplacable };
    } else {
      const l0 = p === "y" ? d.l0y : d.l0z;
      if (!(l0 > 0)) return { erreur: "Longueurs efficaces l0 positives." };
      plans[p] = { K: l0 / L, l0, deplacable: !!(p === "y" ? d.deplacableY : d.deplacableZ) };
    }
  }

  const N = NEd * 1e3, Ac = b * h;
  const Aphi = aireBarres(1, phiL);
  const AsMin = Math.max(0.10 * N / ac.fyd, 0.002 * Ac);       // §9.5.2(2)
  const AsMax = 0.04 * Ac;                                       // §9.5.2(3), hors recouvrements
  const eh = Math.max(phiL, 20, DG + 5);                         // espacement libre minimal (§8.2)
  const libre = (n, dim) => (dim - 2 * (c + phiT) - n * phiL) / (n - 1);

  // Analyse d'une disposition (nb barres par face de largeur b, nh par face de hauteur h)
  const analyser = (nb, nh) => {
    const pos = disposition(nb, nh, b, h, a);
    const As = pos.length * Aphi;
    // Axe y : flexion dans le plan de h (bras de levier selon v) ; axe z : selon u, hauteur b
    const axe = (p, H, B, coord, Mt, Mp) => {
      const barres = pos.map(q => ({ y: q[coord], A: Aphi }));
      const [M01, M02] = Math.abs(Mt) >= Math.abs(Mp) ? [Mp, Mt] : [Mt, Mp];
      const so = secondOrdre({ NEd: N, M01: M01 * 1e6, M02: M02 * 1e6, l0: plans[p].l0 * 1e3, H, B, d: H - a, As,
        deplacable: plans[p].deplacable, phiEf, bet, ac });
      const r = momentResistantN(N, H, B, barres, bet, ac);
      return { ...so, MRd: r.MRd, horsDomaine: r.horsDomaine, xRd: r.x, taux: r.horsDomaine ? Infinity : so.MEd / r.MRd };
    };
    const y = axe("y", h, b, "v", M[0], M[1]);
    const z = axe("z", b, h, "u", M[2], M[3]);
    const NRd = NRdCentre(b, h, As, bet, ac);
    const aExp = exposantDevie(N / NRd);
    const devie = (y.MEd / y.MRd) ** aExp + (z.MEd / z.MRd) ** aExp;
    const espB = libre(nb, b), espH = libre(nh, h);
    return { nb, nh, n: pos.length, pos, As, y, z, NRd, aExp, devie, espB, espH,
      ok: !y.horsDomaine && !z.horsDomaine && y.taux <= 1 && z.taux <= 1 && devie <= 1 && N <= NRd && As >= AsMin && As <= AsMax
        && espB >= eh && espH >= eh };
  };

  // Recherche de la disposition la plus légère qui convient (sinon la plus résistante possible)
  let choix = null, meilleure = null;
  for (let nb = 2; nb <= 12; nb++) for (let nh = 2; nh <= 12; nh++) {
    if (libre(nb, b) < eh || libre(nh, h) < eh) continue;
    const r = analyser(nb, nh);
    if (r.ok && (!choix || r.As < choix.As || (r.As === choix.As && Math.abs(nb / nh - b / h) < Math.abs(choix.nb / choix.nh - b / h)))) choix = r;
    const t = Math.max(r.y.taux, r.z.taux, r.devie);
    if (!meilleure || t < meilleure.t) meilleure = { t, r };
  }
  if (!meilleure) return { erreur: "Section trop étroite pour placer 4 barres du diamètre choisi avec l'espacement minimal." };
  const r = choix ?? meilleure.r;

  // Armatures transversales (§9.5.3) : φt ≥ max(6 ; φl/4) ; s ≤ min(20φl ; b ; 400 mm), × 0,6 près des poutres et dalles
  const phiTmin = Math.max(6, phiL / 4);
  const sMax = Math.min(20 * phiL, Math.min(b, h), 400);
  const sCadres = Math.floor(sMax / 5) * 5, sCadresAbouts = Math.floor(0.6 * sMax / 5) * 5;

  const verifs = [];
  const ajoute = (cle, nom, sol, res, unite, ref) => verifs.push({ cle, nom, sol, res, unite, ref, taux: Math.min(sol / res, 99) });   // 99 : hors domaine
  ajoute("nrd", "Compression centrée N_Ed ≤ N_Rd", NEd, r.NRd / 1e3, "kN", "§6.1");
  ajoute("my", "Flexion composée autour de y (M_Ed,y avec second ordre)", r.y.MEd / 1e6, r.y.horsDomaine ? 0 : r.y.MRd / 1e6, "kN·m", "§6.1, §5.8.8");
  ajoute("mz", "Flexion composée autour de z (M_Ed,z avec second ordre)", r.z.MEd / 1e6, r.z.horsDomaine ? 0 : r.z.MRd / 1e6, "kN·m", "§6.1, §5.8.8");
  ajoute("devie", `Flexion déviée, éq. (5.39) avec a = ${r.aExp.toFixed(2).replace(".", ",")}`, r.devie, 1, "", "§5.8.9 (5.39)");
  ajoute("asmin", "Section minimale d'aciers A_s,min", AsMin, r.As, "mm²", "§9.5.2(2)");
  ajoute("asmax", "Section maximale d'aciers (hors recouvrements)", r.As, AsMax, "mm²", "§9.5.2(3)");
  ajoute("esp", "Espacement libre minimal des barres", eh, Math.min(r.espB, r.espH), "mm", "§8.2");
  ajoute("phit", "Diamètre des cadres ≥ max(6 mm ; 1/4 du diamètre des barres)", phiTmin, phiT, "mm", "§9.5.3(1)");
  const tauxMax = Math.max(...verifs.map(v => v.taux));

  return {
    b, h, L, NEd, M, fck, fyk, c, phiL, phiT, phiEf, bet, ac, a, plans, Ac, AsMin, AsMax, eh, trouve: !!choix,
    ...r, phiTmin, sMax, sCadres, sCadresAbouts, verifs, tauxMax, ok: tauxMax <= 1,
  };
}

// Courbe d'interaction (N, M) pour l'affichage : balayage de x de la traction pure à la compression centrée,
// symétrisée (section symétrique). Unités kN et kN·m.
export function courbeInteraction(H, B, barres, bet, ac, n = 80) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const x = H * 1e-3 * (1e7) ** (i / n);               // de 0,001H à 10⁴H
    const e = effortsSection(x, H, B, barres, bet, ac);
    pts.push({ N: e.N / 1e3, M: e.M / 1e6 });
  }
  return [...pts.map(p => ({ N: p.N, M: -p.M })).reverse(), ...pts];
}
