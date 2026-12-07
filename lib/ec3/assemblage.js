// Module Assemblage boulonné (EN 1993-1-8, tableaux 3.3 et 3.4) : calculs seuls, sans affichage.
// Boulons non précontraints (catégorie A), efforts répartis également entre les n boulons.
// Ajouts : pince transversale e2 et entraxe p1 dans la pression diamétrale (k1, αb des boulons intérieurs),
// pinces et entraxes minimaux (tableau 3.3), poinçonnement de la plaque sous la tête ou l'écrou (Bp,Rd).

import { GM2, valide, FU } from "./commun.js";

// Aire résistante A_s (mm²) par diamètre nominal d (mm) ; s = ouverture de clé de la tête et de l'écrou (ISO 4014 / 4032)
export const BOULONS = { 12: { As: 84.3, d: 12, s: 18 }, 16: { As: 157, d: 16, s: 24 }, 20: { As: 245, d: 20, s: 30 }, 24: { As: 353, d: 24, s: 36 } };
export const FUB = { "4.6": 400, "8.8": 800, "10.9": 1000 };      // MPa
export const ALPHA_V = { "4.6": 0.6, "8.8": 0.6, "10.9": 0.5 };    // plan de cisaillement dans la partie filetée
export const FU_PLAQUE = [[FU[235], "S235"], [FU[275], "S275"], [FU[355], "S355"]];   // MPa, EN 1993-1-1 tableau 3.1

// d_m : moyenne de la cote sur plats s et de la cote sur angles e = s/cos 30° de la tête ou de l'écrou (tableau 3.4)
export const diametreMoyen = s => (s + s / Math.cos(Math.PI / 6)) / 2;

// Calcul complet. x = { d, classe, m, n, e1, t, fu, V, N, e2, p1 } (d, e1, e2, p1, t en mm ; fu en MPa ; V, N en kN)
// e2 et p1 facultatifs : sans e2, k1 = 2,5 (pince transversale supposée ≥ 1,5 d0) ; sans p1 ou n = 1, pas de boulon intérieur.
export function calculerAssemblage(x) {
  const b = BOULONS[x.d], fub = FUB[x.classe], av = ALPHA_V[x.classe];
  if (!b || !fub) return { erreur: "Diamètre ou classe de boulon inconnu." };
  const { m, n, e1, t, fu, V, N } = x;
  const e2 = x.e2 || null, p1 = n > 1 && x.p1 ? x.p1 : null;
  if (!valide(m, n, e1, t, fu, V, N) || n < 1 || t <= 0 || (x.e2 != null && x.e2 < 0) || (x.p1 != null && x.p1 < 0))
    return { erreur: "Vérifiez les données (nombre de boulons ≥ 1, épaisseur > 0)." };

  const d = b.d, As = b.As, d0 = d + 2;                    // trou normal : d0 = d + 2 mm (M12 à M24)
  const Fv = av * fub * As * m / GM2 / 1000;              // kN par boulon, cisaillement sur m plans
  // Pression diamétrale : α_b = min(α_d ; f_ub/f_u ; 1) avec α_d = e1/(3d0) (rive) ou p1/(3d0) − 1/4 (intérieur) ;
  // k1 = min(2,8·e2/d0 − 1,7 ; 2,5) (boulon de rive transversale). Le plus défavorable est retenu pour tous les boulons.
  const alphaD1 = e1 / (3 * d0), alphaDp = p1 ? p1 / (3 * d0) - 0.25 : Infinity;
  const alphaB = Math.min(alphaD1, alphaDp, fub / fu, 1);
  const k1 = e2 ? Math.min(2.8 * e2 / d0 - 1.7, 2.5) : 2.5;
  const Fb = Math.max(k1, 0) * alphaB * fu * d * t / GM2 / 1000;  // kN par boulon
  const Ft = 0.9 * fub * As / GM2 / 1000;                 // kN par boulon, traction (k2 = 0,9)
  const dm = diametreMoyen(b.s);
  const Bp = 0.6 * Math.PI * dm * t * fu / GM2 / 1000;    // kN, poinçonnement de la plaque d'épaisseur t

  const Fvd = V / n, Ftd = N / n;                         // kN par boulon
  const verifs = [
    { cle: "cisaillement", nom: "Cisaillement du boulon", sym: "F_v,Ed", sol: Fvd, symR: "F_v,Rd", res: Fv, taux: Fvd / Fv },
    { cle: "pression", nom: "Pression diamétrale", sym: "F_v,Ed", sol: Fvd, symR: "F_b,Rd", res: Fb, taux: Fvd / Fb },
    { cle: "traction", nom: "Traction du boulon", sym: "F_t,Ed", sol: Ftd, symR: "F_t,Rd", res: Ft, taux: Ftd / Ft },
    { cle: "interaction", nom: "Interaction cis. + trac.", taux: Fvd / Fv + Ftd / (1.4 * Ft) },
  ];
  if (Ftd > 0) verifs.push({ cle: "poinconnement", nom: "Poinçonnement de la plaque", sym: "F_t,Ed", sol: Ftd, symR: "B_p,Rd", res: Bp, taux: Ftd / Bp });

  // Tableau 3.3 : valeurs minimales e1, e2 ≥ 1,2 d0 ; p1 ≥ 2,2 d0
  const minis = [["e_1", e1, 1.2 * d0]];
  if (e2) minis.push(["e_2", e2, 1.2 * d0]);
  if (p1) minis.push(["p_1", p1, 2.2 * d0]);
  const alertes = minis.filter(([, v, lim]) => v < lim).map(([s, v, lim]) => ({ s, v, lim }));

  const tauxMax = Math.max(...verifs.map(v => v.taux));
  return { d, classe: x.classe, fub, av, As, d0, m, n, e1, e2, p1, t, fu, V, N, Fv, alphaD1, alphaDp, alphaB, k1, Fb, Ft, dm, Bp,
    Fvd, Ftd, verifs, alertes, tauxMax, ok: tauxMax <= 1 && alertes.length === 0 };
}
