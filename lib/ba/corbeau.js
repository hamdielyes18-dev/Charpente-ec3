// Corbeau court (a_c ≤ z_0) par la méthode des bielles et tirants (NF EN 1992-1-1 §6.5 et annexe J.3) : calculs seuls.
//  Modèle : tirant supérieur à la hauteur utile d, bielle inclinée de l'appareil d'appui vers le nœud comprimé au nu
//   du poteau. Au nu : zone comprimée de hauteur y sous σ = k1·ν'·f_cd (nœud CCC, k1 = 1,0), z_0 = d − y/2.
//  Tirant : F_td = F_Ed·a_c/z_0 + H_Ed·(a_H + z_0)/z_0 (équilibre des moments autour du nœud inférieur),
//   y = F_c/(b·σ_Rd), F_c = F_td − H_Ed (projection horizontale de la bielle) ; résolution par itérations.
//  tan θ = z_0/a_c entre 1,0 et 2,5 (J.3(2)) ; nœud sous l'appareil d'appui (CCT, k2 = 0,85) : F_Ed/(a_1·b_1) ≤ k2·ν'·f_cd.
//  Armatures : A_s = F_td/f_yd ; a_c ≤ 0,5·h_c : cadres horizontaux A_s,lnk ≥ k1·A_s (k1 = 0,25, J.3(2)) ;
//   a_c > 0,5·h_c et F_Ed > V_Rd,c : cadres verticaux A_s,lnk ≥ k2·F_Ed/f_yd (k2 = 0,5, J.3(3)).
// Unités : mm, MPa, kN.

import { beton, acier, aireBarres, GAMMA_C } from "./materiaux.js";

// d = { b, hc (hauteur au nu), d (hauteur utile), ac (distance de F_Ed au nu), aH (distance de H_Ed au-dessus du tirant),
//   a1, b1 (appareil d'appui), FEd, HEd (kN), fck, fyk, phi (aciers principaux), phiL (cadres) }
export function calculerCorbeau(d) {
  const { b, hc, ac, a1, b1, FEd, fck } = d;
  const dU = d.d, aH = d.aH ?? 0, HEd = d.HEd ?? 0, fyk = d.fyk ?? 500, phi = d.phi ?? 16, phiL = d.phiL ?? 8;
  if (![b, hc, dU, ac, aH, a1, b1, FEd, HEd, fck].every(Number.isFinite) || b <= 0 || hc <= 0 || dU <= 0 || dU >= hc
    || ac <= 0 || a1 <= 0 || b1 <= 0 || FEd <= 0 || HEd < 0 || aH < 0)
    return { erreur: "Vérifiez la géométrie (0 < d < h_c), la position et les dimensions de l'appareil d'appui, F_Ed > 0, H_Ed ≥ 0." };
  if (fck < 12 || fck > 50) return { erreur: "Classe de béton traitée : C12/15 à C50/60." };
  if (b1 > b) return { erreur: "L'appareil d'appui est plus large que le corbeau." };

  const bet = beton(fck), ac_ = acier(fyk);
  const nup = 1 - fck / 250;
  const sCCC = 1.0 * nup * bet.fcd, sCCT = 0.85 * nup * bet.fcd;
  const F = FEd * 1e3, H = HEd * 1e3;

  // Itérations sur la hauteur de la zone comprimée au nu
  let y = 0.2 * dU, z0 = dU - y / 2, Ftd = 0;
  for (let i = 0; i < 100; i++) {
    z0 = dU - y / 2;
    Ftd = F * ac / z0 + H * (aH + z0) / z0;
    const yn = (Ftd - H) / (b * sCCC);
    if (Math.abs(yn - y) < 1e-9) { y = yn; break; }
    y = yn;
  }
  if (!(y > 0) || y >= dU) return { erreur: "Le corbeau est trop faible : la zone comprimée au nu dépasse la hauteur utile." };
  z0 = dU - y / 2;
  const tanT = z0 / ac;
  const Fstrut = Math.hypot(F, Ftd - H);

  // Aciers
  const As = Ftd / ac_.fyd;
  const nb = Math.max(2, Math.ceil(As / aireBarres(1, phi) - 1e-9));
  const court = ac <= 0.5 * hc;
  const k = Math.min(1 + Math.sqrt(200 / dU), 2);
  const rhoL = Math.min(0.02, aireBarres(nb, phi) / (b * dU));
  const VRdc = Math.max(0.18 / GAMMA_C * k * (100 * rhoL * fck) ** (1 / 3), 0.035 * k ** 1.5 * Math.sqrt(fck)) * b * dU / 1e3;
  let cadres;
  if (court) {
    const AsLnk = 0.25 * aireBarres(nb, phi);
    cadres = { type: "horizontaux", AsLnk, n: Math.max(2, Math.ceil(AsLnk / aireBarres(2, phiL) - 1e-9)) };
  } else if (FEd > VRdc) {
    const AsLnk = 0.5 * F / ac_.fyd;
    cadres = { type: "verticaux", AsLnk, n: Math.max(2, Math.ceil(AsLnk / aireBarres(2, phiL) - 1e-9)) };
  } else cadres = { type: "aucun (minimum constructif)", AsLnk: 0, n: 0 };

  const verifs = [];
  const ajoute = (cle, nom, sol, res, unite, ref) => verifs.push({ cle, nom, sol, res, unite, ref, taux: sol / res });
  ajoute("tan-min", "Inclinaison de la bielle : tan θ ≥ 1,0", 1, tanT, "", "annexe J.3(2)");
  ajoute("tan-max", "Inclinaison de la bielle : tan θ ≤ 2,5", tanT, 2.5, "", "annexe J.3(2)");
  ajoute("cct", "Nœud sous l'appareil d'appui (CCT) : F_Ed/(a_1·b_1) ≤ 0,85·ν'·f_cd", F / (a1 * b1), sCCT, "MPa", "§6.5.4(4)b");
  ajoute("ac", "Corbeau court : a_c ≤ z_0", ac, z0, "mm", "annexe J.3(1)");
  const tauxMax = verifs.reduce((m, v) => Math.max(m, v.taux), 0);

  return {
    b, hc, d: dU, ac, aH, a1, b1, FEd, HEd, fck, fyk, phi, phiL, bet, ac_, nup, sCCC, sCCT, y, z0, Ftd: Ftd / 1e3, tanT,
    theta: Math.atan(tanT), Fstrut: Fstrut / 1e3, As, nb, AsProv: aireBarres(nb, phi), court, VRdc, cadres, verifs, tauxMax, ok: tauxMax <= 1,
  };
}
