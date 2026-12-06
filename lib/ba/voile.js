// Voile de contreventement rectangulaire en béton armé (NF EN 1992-1-1, AN française), section à la base.
// Flexion composée dans le plan : domaine d'interaction du poteau (compatibilité des déformations) appliqué à la
// section l_w × t avec aciers d'âme répartis et potelets d'extrémité ; le nombre de barres des potelets est cherché.
// Effort tranchant : bielles à 45°, z = 0,8·l_w ; aciers horizontaux A_sh/s = V/(z·f_yd).
// Compression hors plan : formule simplifiée §12.6.5.2 (12.10–12.11) sur la bande la plus comprimée (prudente : aciers
// ignorés). Dispositions §9.6 : A_s,v ≥ 0,002A_c, ≤ 0,04A_c ; A_s,h ≥ max(0,25A_s,v ; 0,001A_c) ; s ≤ min(3t ; 400).
// Unités : entrée kN, kN·m, m (t en mm) ; calculs internes N, mm.

import { beton, acier, aireBarres } from "./materiaux.js";
import { momentResistantN } from "./poteau.js";

// Efforts à la base d'un voile en console : force en tête F (kN) à la hauteur H, ou charge répartie w (kN/m) sur H
export function effortsBase(mode, { F = 0, w = 0, H = 0 }) {
  if (mode === "tete") return { V: F, M: F * H };
  if (mode === "repartie") return { V: w * H, M: w * H * H / 2 };
  return null;
}

// Coefficient de réduction Φ (12.11) : 1,14(1 − 2e/h_w) − 0,02·l0/h_w, borné à [0 ; 1 − 2e/h_w]
export function phiHorsPlan(etot, t, l0) {
  const borne = 1 - 2 * etot / t;
  return Math.max(0, Math.min(borne, 1.14 * borne - 0.02 * l0 / t));
}

// d = { lw (m), t (mm), hs (m, hauteur libre d'étage), beta (l0 = β·hs), NEdMax, NEdMin (kN, compression +),
//   MEd (kN·m, dans le plan), VEd (kN), fck, fyk, c (mm), phiV, phiH, phiB (mm), seisme (bool) }
export function calculerVoile(d) {
  const { lw, t, hs, NEdMax, NEdMin, MEd, VEd, fck, c, phiV, phiH, phiB } = d;
  const beta = d.beta ?? 1, fyk = d.fyk ?? 500;
  if (![lw, t, hs, beta, NEdMax, NEdMin, MEd, VEd, fck, c, phiV, phiH, phiB].every(Number.isFinite) || lw <= 0 || t <= 0 || hs <= 0
    || beta <= 0 || c <= 0 || NEdMin > NEdMax)
    return { erreur: "Vérifiez les données (dimensions positives, N_min ≤ N_max)." };
  if (t < 100) return { erreur: "Épaisseur trop faible (moins de 100 mm)." };
  if (lw * 1000 < 4 * t) return { erreur: "l_w < 4t : l'élément est un poteau au sens de l'EC2 (§9.6.1), utilisez le module Poteau." };
  if (fck < 12 || fck > 50) return { erreur: "Classe de béton traitée : C12/15 à C50/60." };
  const bet = beton(fck), ac = acier(fyk);
  const L = lw * 1000, Ac = L * t, M = Math.abs(MEd), V = Math.abs(VEd);

  // Aciers d'âme verticaux : deux nappes, espacement ≤ min(3t ; 400), au moins 0,002·A_c
  const sMax = Math.min(3 * t, 400);
  const AvMin = 0.002 * t * 1000;                                    // mm²/m (deux faces)
  const sV = Math.min(Math.floor(2 * aireBarres(1, phiV) * 1000 / AvMin / 5) * 5, Math.floor(sMax / 5) * 5);
  if (sV < 50) return { erreur: "Diamètre des aciers d'âme trop faible pour le minimum de 0,2 %." };
  const AvAme = 2 * aireBarres(1, phiV) * 1000 / sV;                // mm²/m

  // Potelets : k rangées de 2 barres φ_B à chaque extrémité, rangées espacées de 150 mm
  const a = c + phiH + phiB / 2, pasP = 150;
  const barresVoile = k => {
    const barres = [], AB = aireBarres(2, phiB);
    for (let i = 0; i < k; i++) { barres.push({ y: a + i * pasP, A: AB }); barres.push({ y: L - a - i * pasP, A: AB }); }
    // âme : barres réparties symétriquement entre les potelets, espacement ≤ s_V
    const y1 = a + (k - 1) * pasP, y2 = L - y1;
    const nAme = Math.max(Math.ceil((y2 - y1) / sV - 1e-9) - 1, 0), pas = (y2 - y1) / (nAme + 1);
    for (let i = 1; i <= nAme; i++) barres.push({ y: y1 + i * pas, A: 2 * aireBarres(1, phiV) });
    return { barres, nAme, As: barres.reduce((s, b) => s + b.A, 0), longueurPotelet: a + (k - 1) * pasP + phiB / 2 + c };
  };
  const resistance = k => {
    const conf = barresVoile(k);
    const r = [NEdMax, NEdMin].map(N => ({ N, ...momentResistantN(N * 1e3, L, t, conf.barres, bet, ac) }));
    const taux = Math.max(...r.map(x => (x.horsDomaine ? Infinity : M * 1e6 / x.MRd)));
    return { k, ...conf, cas: r, taux };
  };
  let choix = null;
  const kMax = Math.max(1, Math.min(10, Math.floor((L / 2 - a - pasP) / pasP) + 1));
  const essai = resistance;
  for (let k = 1; k <= kMax; k++) { const r = resistance(k); if (!choix || r.taux < choix.taux) choix = r; if (r.taux <= 1) { choix = r; break; } }

  // Effort tranchant dans le plan : z = 0,8·l_w, θ = 45°
  const z = 0.8 * L, nu1 = 0.6 * (1 - fck / 250);
  const VRdMax = t * z * nu1 * bet.fcd / 2 / 1e3;                   // kN
  const AhCalc = V * 1e3 / (z * ac.fyd) * 1000;                      // mm²/m de hauteur (deux faces)
  const AhMin = Math.max(0.25 * AvAme, 0.001 * t * 1000);
  const Ah = Math.max(AhCalc, AhMin);
  const sH = Math.min(Math.floor(2 * aireBarres(1, phiH) * 1000 / Ah / 5) * 5, 400);
  const AhProv = 2 * aireBarres(1, phiH) * 1000 / sH;

  // Compression hors plan sur la bande la plus comprimée (Navier, l_w de large)
  const l0 = beta * hs * 1000;
  const nMax = NEdMax / lw + 6 * M / (lw * lw);                      // kN/m
  const ei = l0 / 400, e0 = Math.max(t / 30, 20), etot = ei + e0;
  const Phi = phiHorsPlan(etot, t, l0);
  const nRd = Phi * t * 1000 * bet.fcd / 1e3;                        // kN/m

  const verifs = [];
  const ajoute = (cle, nom, sol, res, unite, ref) => verifs.push({ cle, nom, sol, res, unite, ref, taux: sol / res });
  const pire = choix.cas.reduce((p, x) => ((x.horsDomaine ? 0 : x.MRd) < (p.horsDomaine ? 0 : p.MRd) ? x : p));
  ajoute("flexion", `Flexion composée dans le plan (N = ${Math.round(pire.N)} kN)`, M, pire.horsDomaine ? 1e-9 : pire.MRd / 1e6, "kN·m", "EN 1992-1-1 §6.1");
  ajoute("bielles", "Compression des bielles : V_Ed ≤ V_Rd,max", V, VRdMax, "kN", "§6.2.3 (6.9), θ = 45°");
  ajoute("hors-plan", "Compression hors plan de la bande la plus comprimée", nMax, nRd, "kN/m", "§12.6.5.2 (12.10)");
  ajoute("acier-max", "Aciers verticaux : A_s,v ≤ 0,04·A_c", choix.As, 0.04 * Ac, "mm²", "§9.6.2(1)");
  ajoute("elancement", "Élancement hors plan l_0/t ≤ 25", l0 / t, 25, "", "§12.6.5.1 (λ ≤ 86)");
  if (d.seisme) ajoute("ep-ec8", "Épaisseur minimale t ≥ max(150 ; h_s/20)", Math.max(150, hs * 1000 / 20), t, "mm", "EN 1998-1 §5.4.1.2.3");
  const tauxMax = Math.max(...verifs.map(v => v.taux));

  return {
    lw, t, hs, beta, L, Ac, NEdMax, NEdMin, MEd: M, VEd: V, fck, fyk, c, phiV, phiH, phiB, bet, ac, sMax, AvMin, sV, AvAme,
    a, pasP, choix, kMax, essai, z, nu1, VRdMax, AhCalc, AhMin, Ah, sH, AhProv, l0, nMax, ei, e0, etot, Phi, nRd, seisme: !!d.seisme,
    verifs, tauxMax, ok: tauxMax <= 1,
  };
}
