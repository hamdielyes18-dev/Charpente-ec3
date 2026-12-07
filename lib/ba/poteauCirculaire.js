// Poteau circulaire en béton armé (NF EN 1992-1-1 et AN française).
// Section : diagramme parabole-rectangle du béton (§3.1.7(1), n = 2, ε_c2 = 2 ‰, ε_cu2 = 3,5 ‰ pour f_ck ≤ 50 MPa),
// plus exact que le rectangle simplifié pour une zone comprimée de largeur décroissante (§3.1.7(3) imposerait
// 0,9·f_cd) ; acier à palier horizontal. Intégration numérique par bandes (Simpson). Pivots : ε_cu2 sur la fibre la
// plus comprimée tant que l'axe neutre est dans la section, puis rotation autour du point situé à (1 − ε_c2/ε_cu2)·D.
// Barres réparties régulièrement sur un cercle ; deux orientations (barre sur l'axe de flexion ou décalée d'un
// demi-pas), la plus défavorable est retenue.
// Second ordre : courbure nominale (§5.8.8), i = D/4, d = D/2 + i_s (i_s = r_s/√2, rayon de giration des aciers,
// note de l'éq. 5.33 et §5.8.8.3(2)), λ_lim avec A = 1/(1 + 0,2φ_ef), B = √(1 + 2ω), C = 1,7 − r_m.
// Unités : N, mm, MPa (entrées kN, kN·m, m).

import { beton, acier, aireBarres, ES } from "./materiaux.js";

export const EPS_C2 = 2e-3, EPS_CU2 = 3.5e-3;

// Contrainte du béton (parabole-rectangle), ε en compression positive
export const sigmaC = (eps, fcd) => (eps <= 0 ? 0 : eps >= EPS_C2 ? fcd : fcd * (1 - (1 - eps / EPS_C2) ** 2));

// Barres : n barres sur un cercle de rayon rs, décalage angulaire theta0 ; y mesuré depuis la fibre supérieure
export function barresCercle(n, phi, D, rs, theta0 = 0) {
  const A = aireBarres(1, phi), R = D / 2;
  return Array.from({ length: n }, (_, i) => {
    const t = theta0 + 2 * Math.PI * i / n;
    return { y: R - rs * Math.cos(t), z: rs * Math.sin(t), A };
  });
}

// Efforts (N compression +, M par rapport au centre) pour un plan de déformation ε(y) = eHaut + (eBas − eHaut)·y/D
export function effortsPlan(eHaut, eBas, D, barres, bet, ac, nb = 200) {
  const fcd = bet.fcd, R = D / 2;
  const eps = y => eHaut + (eBas - eHaut) * y / D;
  // béton : changement de variable y = R(1 − cos θ), θ ∈ [0, π] (largeur 2R·sin θ, dy = R·sin θ·dθ), Simpson sur θ
  let N = 0, M = 0;
  const h = Math.PI / nb;
  for (let i = 0; i <= nb; i++) {
    const t = i * h, w = i === 0 || i === nb ? 1 : i % 2 ? 4 : 2;
    const y = R * (1 - Math.cos(t)), dA = 2 * R * R * Math.sin(t) ** 2;
    const f = sigmaC(eps(y), fcd) * dA * w * h / 3;
    N += f; M += f * (R - y);
  }
  for (const { y, A } of barres) {
    const e = eps(y);
    let s = Math.max(-ac.fyd, Math.min(ac.fyd, ES * e));
    s -= sigmaC(e, fcd);                                              // béton déplacé
    N += A * s; M += A * s * (R - y);
  }
  return { N, M };
}

// Plan de déformation paramétré par x (profondeur d'axe neutre, mm) selon les pivots B et C
export function planX(x, D) {
  if (x <= D) return { eHaut: EPS_CU2, eBas: EPS_CU2 * (x - D) / x };
  const yC = (1 - EPS_C2 / EPS_CU2) * D;                              // point fixe du pivot C
  const k = EPS_C2 / (x - yC);
  return { eHaut: k * x, eBas: k * (x - D) };
}
export const effortsX = (x, D, barres, bet, ac) => { const p = planX(x, D); return effortsPlan(p.eHaut, p.eBas, D, barres, bet, ac); };

// Moment résistant sous N (dichotomie géométrique sur x)
export function momentResistantCercle(N, D, barres, bet, ac) {
  let lo = 1e-4 * D, hi = 1e4 * D;
  if (effortsX(hi, D, barres, bet, ac).N < N || effortsX(lo, D, barres, bet, ac).N > N) return { horsDomaine: true, MRd: 0 };
  for (let i = 0; i < 120; i++) {
    const mid = Math.sqrt(lo * hi);
    if (effortsX(mid, D, barres, bet, ac).N > N) hi = mid; else lo = mid;
  }
  const x = Math.sqrt(lo * hi);
  return { x, MRd: effortsX(x, D, barres, bet, ac).M };
}

// Courbe d'interaction (N, M) pour l'affichage
export function courbeCercle(D, barres, bet, ac, n = 60) {
  const pts = [];
  for (let i = 0; i <= n; i++) { const x = D * 10 ** (-3 + 5 * i / n); pts.push(effortsX(x, D, barres, bet, ac)); }
  return pts;
}

// Second ordre, courbure nominale (moments en N·mm, M02 = plus grand en valeur absolue)
export function secondOrdreCercle({ NEd, M01, M02, l0, D, rs, As, deplacable, phiEf, bet, ac }) {
  const Ac = Math.PI * D * D / 4, fcd = bet.fcd;
  const i = D / 4, lam = l0 / i, n = NEd / (Ac * fcd), omega = As * ac.fyd / (Ac * fcd);
  const rm = Math.abs(M02) > 0 ? M01 / M02 : 1;
  const C = deplacable ? 0.7 : 1.7 - rm;
  const A = 1 / (1 + 0.2 * phiEf), B = Math.sqrt(1 + 2 * omega);
  const lamLim = 20 * A * B * C / Math.sqrt(Math.max(n, 1e-9));
  const ei = l0 / 400, sgn = M02 >= 0 ? 1 : -1;
  const M02i = M02 + sgn * NEd * ei, M01i = M01 + sgn * NEd * ei;
  const e0 = Math.max(D / 30, 20);
  let M2 = 0, detail = null;
  const actif = lam > lamLim;
  if (actif) {
    const nu = 1 + omega, Kr = Math.min(1, Math.max(0, (nu - n) / (nu - 0.4)));
    const beta = 0.35 + bet.fck / 200 - lam / 150, Kphi = Math.max(1, 1 + beta * phiEf);
    const d = D / 2 + rs / Math.SQRT2;
    const r0 = ac.epsYd / (0.45 * d), e2 = Kr * Kphi * r0 * l0 * l0 / 10;
    M2 = NEd * e2;
    detail = { nu, Kr, beta, Kphi, d, r0, e2 };
  }
  const M0e = Math.max(0.6 * Math.abs(M02i) + 0.4 * Math.sign(M02i) * M01i, 0.4 * Math.abs(M02i));
  const MEd = deplacable
    ? Math.max(Math.abs(M02i) + M2, NEd * e0)
    : Math.max(Math.abs(M02i), M0e + M2, Math.abs(M01i) + 0.5 * M2, NEd * e0);
  return { Ac, i, lam, n, omega, rm, A, B, C, lamLim, ei, e0, M02i, M01i, M0e, M2, actif, detail, MEd };
}

// d = { D (m), L (m), beta (l0 = β·L), deplacable, NEd (kN), MTete, MPied (kN·m), fck, fyk, c (mm, enrobage des cadres),
//   phiL, phiT (mm), phiEf, nImpose (facultatif : nombre de barres imposé) }
export function calculerPoteauCirculaire(d) {
  const { D: Dm, L, NEd: NkN, fck, c, phiL, phiT } = d;
  const beta = d.beta ?? 1, phiEf = d.phiEf ?? 0, fyk = d.fyk ?? 500;
  const Mt = d.MTete ?? 0, Mp = d.MPied ?? 0;
  if (![Dm, L, beta, NkN, fck, c, phiL, phiT, phiEf, Mt, Mp].every(Number.isFinite) || Dm <= 0 || L <= 0 || beta <= 0 || NkN <= 0 || c <= 0 || phiEf < 0)
    return { erreur: "Vérifiez les données (diamètre, hauteur, enrobage et effort normal de compression positifs)." };
  if (fck < 12 || fck > 50) return { erreur: "Classe de béton traitée : C12/15 à C50/60." };
  if (Dm < 0.2) return { erreur: "Diamètre minimal retenu : 200 mm." };
  const bet = beton(fck), ac = acier(fyk);
  const D = Dm * 1000, NEd = NkN * 1e3, l0 = beta * L * 1000, Ac = Math.PI * D * D / 4;
  const rs = D / 2 - c - phiT - phiL / 2;
  // M02 = moment d'extrémité le plus grand en valeur absolue, M01 de signe relatif conservé (r_m = M01/M02)
  const [M02, M01] = Math.abs(Mt) >= Math.abs(Mp) ? [Mt, Mp] : [Mp, Mt];

  // Dispositions : A_s,min = max(0,10N/f_yd ; 0,002A_c) (§9.5.2(2)), ≤ 0,04A_c ; au moins 6 barres (usage), espacement
  // libre ≥ max(φ ; 20 ; d_g + 5) avec d_g = 20 mm
  const AsMin = Math.max(0.1 * NEd / ac.fyd, 0.002 * Ac), AsMax = 0.04 * Ac;
  const nMinCalc = Math.max(6, Math.ceil(AsMin / aireBarres(1, phiL) - 1e-9));
  const nMaxGeo = Math.floor(2 * Math.PI * rs / (phiL + Math.max(phiL, 25)));
  const essai = n => {
    const As = n * aireBarres(1, phiL);
    const so = secondOrdreCercle({ NEd, M01: M01 * 1e6, M02: M02 * 1e6, l0, D, rs, As, deplacable: !!d.deplacable, phiEf, bet, ac });
    const orient = [0, Math.PI / n].map(t0 => momentResistantCercle(NEd, D, barresCercle(n, phiL, D, rs, t0), bet, ac));
    const pire = orient.reduce((p, o) => ((o.horsDomaine ? -1 : o.MRd) < (p.horsDomaine ? -1 : p.MRd) ? o : p));
    const taux = pire.horsDomaine ? Infinity : so.MEd / pire.MRd;
    return { n, As, so, orient, pire, taux };
  };
  let choix = null;
  if (Number.isFinite(d.nImpose) && d.nImpose >= 4) choix = essai(Math.round(d.nImpose));
  else for (let n = nMinCalc; n <= Math.max(nMinCalc, nMaxGeo); n++) { const e = essai(n); if (!choix || e.taux < choix.taux) choix = e; if (e.taux <= 1) { choix = e; break; } }

  // Cadres ou cerces : φ_t ≥ max(6 ; φ_l/4) ; s ≤ min(20φ_l ; D ; 400), réduit à 0,6× près des extrémités (§9.5.3)
  const phiTMin = Math.max(6, phiL / 4);
  const sT = Math.floor(Math.min(20 * phiL, D, 400) / 5) * 5, sT06 = Math.floor(0.6 * sT / 5) * 5;
  const espLibre = 2 * Math.PI * rs / choix.n - phiL;

  const verifs = [];
  const ajoute = (cle, nom, sol, res, unite, ref) => verifs.push({ cle, nom, sol, res, unite, ref, taux: sol / res });
  ajoute("flexion", `Flexion composée : M_Ed ≤ M_Rd (N_Ed = ${Math.round(NkN)} kN)`, choix.so.MEd / 1e6, choix.pire.horsDomaine ? 1e-9 : choix.pire.MRd / 1e6, "kN·m", "§6.1 et §5.8.8");
  ajoute("asmin", "Section minimale A_s,min = max(0,10N_Ed/f_yd ; 0,002A_c)", AsMin, choix.As, "mm²", "§9.5.2(2)");
  ajoute("asmax", "Section maximale A_s ≤ 0,04A_c", choix.As, AsMax, "mm²", "§9.5.2(3)");
  ajoute("esp", "Espacement libre des barres ≥ max(φ ; 25 mm)", Math.max(phiL, 25), espLibre, "mm", "§8.2(2)");
  ajoute("cadres", "Diamètre des cadres φ_t ≥ max(6 ; φ_l/4)", phiTMin, phiT, "mm", "§9.5.3(1)");
  ajoute("elancement", "Élancement λ ≤ 120 (limite d'usage)", choix.so.lam, 120, "", "usage");
  const tauxMax = Math.max(...verifs.map(v => v.taux));

  return {
    D, L, beta, l0, NEd: NkN, M01, M02, fck, fyk, c, phiL, phiT, phiEf, bet, ac, Ac, rs, AsMin, AsMax, nMinCalc, nMaxGeo,
    choix, essai, phiTMin, sT, sT06, espLibre, barres: barresCercle(choix.n, phiL, D, rs, 0),
    courbe: courbeCercle(D, barresCercle(choix.n, phiL, D, rs, choix.pire === choix.orient[0] ? 0 : Math.PI / choix.n), bet, ac),
    verifs, tauxMax, ok: tauxMax <= 1,
  };
}
