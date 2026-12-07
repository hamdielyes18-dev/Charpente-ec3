// Poutre continue de béton armé, section rectangulaire constante, travées de portées quelconques, extrémités sur
// appuis simples (NF EN 1992-1-1, AN française) : calculs seuls.
//  Portées de calcul (§5.3.2.2) : l_eff = l_n + a_1 + a_2, a_i = min(h/2 ; t/2).
//  Analyse élastique (équation des trois moments) ; 1,35·G sur toutes les travées et 1,5·Q sur chaque combinaison
//   de travées chargées (2^N cas, §5.1.3 et AN : charges permanentes pondérées identiquement).
//  Redistribution limitée (§5.5) : moments sur appuis intermédiaires multipliés par δ dans tous les cas, moments
//   en travée recalculés par équilibre ; δ ≥ k1 + k2·x_u/d (k1 = 0,44 ; k2 = 1,25 pour f_ck ≤ 50) et δ ≥ k5 = 0,7 ;
//   rapport des portées adjacentes entre 0,5 et 2.
//  Moment de calcul sur appui (§5.3.2.2(3) et (4)) : au nu si l'appui est monolithique (au moins 0,65 du moment
//   d'encastrement parfait), sinon M − F·t/8.
//  Appuis de rive : aciers supérieurs pour 0,15 du moment maximal de la travée (§9.2.1.2(1)).
//  Effort tranchant (§6.2) au nu, flexion (§6.1), contraintes ELS caractéristiques (§7.2, α_e = 15),
//  flèche par l'élancement limite (§7.4.2, K = 1,3 en rive, 1,5 en travée intermédiaire).
// Unités : portées en m, section en mm, charges en kN/m.

import { beton, acier, aireBarres, POIDS_BA, GAMMA_C } from "./materiaux.js";
import { dimensionnerFlexion, momentResistant, contraintesELS } from "./section.js";
import { elancementLimite } from "./dalle.js";

export const GAMMA_G = 1.35, GAMMA_Q = 1.5, AE = 15;

// Moments sur appuis (extrémités articulées) pour des charges uniformes w[k] sur des portées L[k]
export function momentsAppuisVar(L, w) {
  const N = L.length, M = new Float64Array(N + 1);
  const n = N - 1;
  if (n <= 0) return M;
  const a = new Float64Array(n), b = new Float64Array(n), c = new Float64Array(n), r = new Float64Array(n);
  for (let j = 0; j < n; j++) {
    const i = j + 1, Lg = L[i - 1], Ld = L[i];
    a[j] = Lg; b[j] = 2 * (Lg + Ld); c[j] = Ld;
    r[j] = -(w[i - 1] * Lg ** 3 + w[i] * Ld ** 3) / 4;
  }
  for (let j = 1; j < n; j++) { const m = a[j] / b[j - 1]; b[j] -= m * c[j - 1]; r[j] -= m * r[j - 1]; }
  for (let j = n - 1; j >= 0; j--) M[j + 1] = (r[j] - (j < n - 1 ? c[j] * M[j + 2] : 0)) / b[j];
  return M;
}

const Mx = (w, L, MA, MB, u) => w * u * (L - u) / 2 + MA * (1 - u / L) + MB * u / L;
const Vx = (w, L, MA, MB, u) => w * (L / 2 - u) + (MB - MA) / L;

// d = { travees: [{ L (m, entre nus), g, q (kN/m, g hors poids propre) }], t (m, largeur des appuis), b, h (mm), c, phiL, phiT,
//   brins, fck, fyk, delta (0,7 à 1), monolithique (bool), poidsPropre (bool), cot (cot θ max, 1 à 2,5) }
export function calculerPoutreContinue(d) {
  const tr = d.travees ?? [];
  const N = tr.length;
  if (N < 2 || N > 8) return { erreur: "De 2 à 8 travées." };
  const { b, h, c, phiL, phiT, fck } = d;
  const fyk = d.fyk ?? 500, t = d.t ?? 0.3, delta = d.delta ?? 1, brins = d.brins ?? 2;
  if (![b, h, c, phiL, phiT, fck, t, delta].every(Number.isFinite) || b <= 0 || h <= 0 || c <= 0 || t < 0
    || !tr.every(s => [s.L, s.g, s.q].every(Number.isFinite) && s.L > 0 && s.g >= 0 && s.q >= 0))
    return { erreur: "Vérifiez les portées (> 0), les charges (≥ 0), la section et l'enrobage." };
  if (fck < 12 || fck > 50) return { erreur: "Classe de béton traitée : C12/15 à C50/60." };
  if (delta < 0.7 || delta > 1) return { erreur: "Coefficient de redistribution δ entre 0,7 et 1." };

  const bet = beton(fck), ac = acier(fyk);
  const dU = h - c - phiT - phiL / 2, d2 = c + phiT + phiL / 2;
  if (dU <= d2) return { erreur: "Hauteur insuffisante pour l'enrobage et les diamètres choisis." };
  const ai = Math.min(h / 2000, t / 2);
  const Ln = tr.map(s => s.L), Leff = Ln.map(l => l + 2 * ai);
  const g0 = d.poidsPropre === false ? 0 : POIDS_BA * b * h / 1e6;
  const G = tr.map(s => s.g + g0), Q = tr.map(s => s.q);
  const rapports = Leff.slice(1).map((l, i) => l / Leff[i]);
  const redistOk = rapports.every(r => r >= 0.5 && r <= 2);
  if (delta < 1 && !redistOk) return { erreur: "Redistribution non admise : rapport de portées adjacentes hors de [0,5 ; 2] (§5.5(4))." };

  // ---------- Cas de charge ----------
  const NS = 40;
  const cas = [];
  for (let m = 0; m < 2 ** N; m++) {
    const charge = Leff.map((_, k) => (m >> k) & 1);
    const wE = G.map((g, k) => GAMMA_G * g + GAMMA_Q * Q[k] * charge[k]);
    const wS = G.map((g, k) => g + Q[k] * charge[k]);
    const MaE = momentsAppuisVar(Leff, wE), MaS = momentsAppuisVar(Leff, wS);
    const MaR = MaE.map((v, i) => (i > 0 && i < N ? delta * v : v));
    cas.push({ charge, wE, wS, MaE, MaR, MaS });
  }
  // Enveloppes par travée (abscisses depuis l'appui de calcul gauche)
  const env = Leff.map((L, k) => {
    const us = Array.from({ length: NS + 1 }, (_, i) => L * i / NS);
    const e = { us, Mmax: us.map(() => -Infinity), Mmin: us.map(() => Infinity), MmaxEl: us.map(() => -Infinity),
      MminEl: us.map(() => Infinity), MmaxS: us.map(() => -Infinity), MminS: us.map(() => Infinity) };
    for (const cs of cas) us.forEach((u, i) => {
      const mr = Mx(cs.wE[k], L, cs.MaR[k], cs.MaR[k + 1], u), me = Mx(cs.wE[k], L, cs.MaE[k], cs.MaE[k + 1], u);
      const ms = Mx(cs.wS[k], L, cs.MaS[k], cs.MaS[k + 1], u);
      e.Mmax[i] = Math.max(e.Mmax[i], mr); e.Mmin[i] = Math.min(e.Mmin[i], mr);
      e.MmaxEl[i] = Math.max(e.MmaxEl[i], me); e.MminEl[i] = Math.min(e.MminEl[i], me);
      e.MmaxS[i] = Math.max(e.MmaxS[i], ms); e.MminS[i] = Math.min(e.MminS[i], ms);
    });
    // moment maximal exact en travée (sommet de la parabole) pour chaque cas
    let MtR = -Infinity, MtE = -Infinity, MtS = -Infinity;
    for (const cs of cas) {
      const pic = (w, MA, MB) => {
        if (w <= 0) return Math.max(MA, MB);
        const u = Math.min(L, Math.max(0, L / 2 + (MB - MA) / (w * L)));
        return Mx(w, L, MA, MB, u);
      };
      MtR = Math.max(MtR, pic(cs.wE[k], cs.MaR[k], cs.MaR[k + 1]));
      MtE = Math.max(MtE, pic(cs.wE[k], cs.MaE[k], cs.MaE[k + 1]));
      MtS = Math.max(MtS, pic(cs.wS[k], cs.MaS[k], cs.MaS[k + 1]));
    }
    // effort tranchant au nu (u = a_i et L − a_i)
    let VgMax = 0, VdMax = 0;
    for (const cs of cas) {
      VgMax = Math.max(VgMax, Math.abs(Vx(cs.wE[k], L, cs.MaR[k], cs.MaR[k + 1], ai)));
      VdMax = Math.max(VdMax, Math.abs(Vx(cs.wE[k], L, cs.MaR[k], cs.MaR[k + 1], L - ai)));
    }
    return { ...e, L, MtR, MtE, MtS, VgMax, VdMax };
  });

  // ---------- Moments sur appuis ----------
  const appuis = [];
  for (let i = 0; i <= N; i++) {
    if (i === 0 || i === N) { appuis.push({ i, rive: true }); continue; }
    const MelMin = Math.min(...cas.map(cs => cs.MaE[i])), MrMin = Math.min(...cas.map(cs => cs.MaR[i]));
    const MsMin = Math.min(...cas.map(cs => cs.MaS[i]));
    let Mcalc, Mnu = null, Menc = null, F = null, MsNu = MsMin;
    if (d.monolithique !== false) {
      // moment au nu, de part et d'autre, cas le plus défavorable ; au moins 0,65 du moment d'encastrement parfait
      let mn = 0, ms = 0;
      for (const cs of cas) {
        const Lg = Leff[i - 1], Ldr = Leff[i];
        mn = Math.min(mn, Mx(cs.wE[i - 1], Lg, cs.MaR[i - 1], cs.MaR[i], Lg - ai), Mx(cs.wE[i], Ldr, cs.MaR[i], cs.MaR[i + 1], ai));
        ms = Math.min(ms, Mx(cs.wS[i - 1], Lg, cs.MaS[i - 1], cs.MaS[i], Lg - ai), Mx(cs.wS[i], Ldr, cs.MaS[i], cs.MaS[i + 1], ai));
      }
      MsNu = ms;
      const wMax = k => GAMMA_G * G[k] + GAMMA_Q * Q[k];
      Menc = -Math.max(wMax(i - 1) * Ln[i - 1] ** 2, wMax(i) * Ln[i] ** 2) / 12;
      Mnu = mn;
      Mcalc = Math.min(mn, 0.65 * Menc);
    } else {
      // réduction F·t/8, F = réaction d'appui du cas donnant le moment minimal
      const cs = cas.reduce((p, x) => (x.MaR[i] < p.MaR[i] ? x : p));
      F = -Vx(cs.wE[i - 1], Leff[i - 1], cs.MaR[i - 1], cs.MaR[i], Leff[i - 1]) + Vx(cs.wE[i], Leff[i], cs.MaR[i], cs.MaR[i + 1], 0);
      Mcalc = MrMin + F * t / 8;
    }
    appuis.push({ i, rive: false, MelMin, MrMin, MsMin, MsNu, Mnu, Menc, F, Mcalc });
  }

  // ---------- Dimensionnement des sections ----------
  const AsMin = Math.max(0.26 * bet.fctm / fyk * b * dU, 0.0013 * b * dU);
  const nb = As => (As > 0 ? Math.max(2, Math.ceil(As / aireBarres(1, phiL) - 1e-9)) : 0);
  const flexion = M => {
    const f = dimensionnerFlexion(Math.abs(M) * 1e6, b, dU, d2, bet, ac);
    const AsReq = Math.max(f.As, AsMin), n = nb(AsReq);
    return { ...f, M, AsReq, n, AsProv: aireBarres(n, phiL), n2: f.As2 > 0 ? nb(f.As2) : 0, xu: f.alpha * dU };
  };
  const k2 = 1.25 * (0.6 + 0.0014 / 3.5e-3);
  const z = 0.9 * dU, nu1 = 0.6 * (1 - fck / 250);
  const cotMax = Math.min(2.5, Math.max(1, d.cot ?? 2.5));
  const VRdMax45 = b * z * nu1 * bet.fcd / 2 / 1e3;
  const cadres = V => {
    const theta = Math.max(Math.atan(1 / cotMax), Math.asin(Math.min(1, V / VRdMax45)) / 2);
    const cot = 1 / Math.tan(theta);
    const VRdMax = b * z * nu1 * bet.fcd / (cot + 1 / cot) / 1e3;
    const AswS = Math.max(V * 1e3 / (z * ac.fyd * cot), 0.08 * Math.sqrt(fck) / fyk * b);
    const Asw = aireBarres(brins, phiT), sMax = Math.min(0.75 * dU, 600);
    const s = Math.floor(Math.min(Asw / AswS, sMax) / 5) * 5;
    return { V, cot, VRdMax, AswS, s, sMax };
  };
  const els = (M, As, Asc) => (M > 1e-9 && As > 0 ? contraintesELS(M * 1e6, As, Asc, b, dU, d2, AE) : null);

  const verifs = [];
  const ajoute = (cle, nom, sol, res, unite, ref) => verifs.push({ cle, nom, sol, res, unite, ref, taux: sol / res });

  const travees = env.map((e, k) => {
    const fl = flexion(Math.max(e.MtR, 0));
    const MRd = momentResistant(fl.AsProv, 0, b, dU, d2, bet, ac).MRd / 1e6;
    const sig = els(Math.max(e.MtS, 0), fl.AsProv, 0);
    const K = k === 0 || k === N - 1 ? 1.3 : 1.5;
    const rho0 = Math.sqrt(fck) * 1e-3, rho = Math.max(fl.AsReq / (b * dU), rho0);
    const facteurAcier = Math.min(1.5, (500 / fyk) * (fl.AsProv / fl.AsReq));
    const facteurPortee = Leff[k] > 7 ? 7 / Leff[k] : 1;
    const Ld = elancementLimite(rho, fck, K, facteurAcier) * facteurPortee;
    const nom = `travée ${k + 1}`;
    ajoute(`flex-t${k}`, `Flexion ELU, ${nom}`, e.MtR, MRd, "kN·m", "§6.1");
    if (sig) {
      ajoute(`ss-t${k}`, `Traction des aciers ELS caractéristique, ${nom}`, sig.sigmaS, 0.8 * fyk, "MPa", "§7.2(5)");
      ajoute(`sc-t${k}`, `Compression du béton ELS caractéristique, ${nom}`, sig.sigmaC, 0.6 * fck, "MPa", "§7.2(2)");
    }
    ajoute(`fl-t${k}`, `Flèche : élancement l_eff/d, ${nom}`, Leff[k] * 1000 / dU, Ld, "", "§7.4.2 (7.16)");
    const cg = cadres(e.VgMax), cd = cadres(e.VdMax);
    for (const [cc, cote] of [[cg, "gauche"], [cd, "droite"]])
      ajoute(`v-${k}-${cote}`, `Bielles d'effort tranchant, ${nom} côté ${cote}`, cc.V, cc.VRdMax, "kN", "§6.2.3 (6.9)");
    return { k, Ln: Ln[k], Leff: Leff[k], G: G[k], Q: Q[k], ...e, fl, MRd, sig, K, Ld, LdReel: Leff[k] * 1000 / dU, cg, cd };
  });

  for (const a of appuis) {
    if (a.rive) {
      const tv = travees[a.i === 0 ? 0 : N - 1];
      const M = 0.15 * tv.MtR;
      a.fl = flexion(M); a.M = -M;
      continue;
    }
    a.fl = flexion(a.Mcalc);
    a.MRd = momentResistant(a.fl.AsProv, 0, b, dU, d2, bet, ac).MRd / 1e6;
    a.sig = els(-a.MsNu, a.fl.AsProv, 0);      // ELS : analyse élastique non redistribuée, au nu si l'appui est monolithique
    // contrôle de la redistribution avec x_u de la section d'appui (moment redistribué)
    a.deltaMin = Math.max(0.7, 0.44 + k2 * a.fl.xu / dU);
    ajoute(`flex-a${a.i}`, `Flexion ELU, appui ${a.i + 1}`, -a.Mcalc, a.MRd, "kN·m", "§6.1, §5.3.2.2");
    if (delta < 1) ajoute(`delta-a${a.i}`, `Redistribution : δ_min = k1 + k2·x_u/d ≤ δ, appui ${a.i + 1}`, a.deltaMin, delta, "", "§5.5(4)");
    if (a.sig) {
      ajoute(`ss-a${a.i}`, `Traction des aciers ELS caractéristique, appui ${a.i + 1}`, a.sig.sigmaS, 0.8 * fyk, "MPa", "§7.2(5)");
      ajoute(`sc-a${a.i}`, `Compression du béton ELS caractéristique, appui ${a.i + 1}`, a.sig.sigmaC, 0.6 * fck, "MPa", "§7.2(2)");
    }
  }
  const tauxMax = verifs.reduce((m, v) => Math.max(m, v.taux), 0);

  // Contrôle de l'équilibre : enveloppe élastique de la travée isostatique
  const M0 = Leff.map((L, k) => (GAMMA_G * G[k] + GAMMA_Q * Q[k]) * L * L / 8);

  return {
    N, b, h, c, phiL, phiT, brins, fck, fyk, t, delta, ai, dU, d2, g0, Ln, Leff, G, Q, M0, rapports, redistOk, bet, ac, AsMin,
    k2, nbCas: cas.length, travees, appuis, verifs, tauxMax, ok: tauxMax <= 1, monolithique: d.monolithique !== false,
  };
}
