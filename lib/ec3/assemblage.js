// Module Assemblage boulonné (EN 1993-1-8, tableau 3.4) : calculs seuls, sans affichage.
// Boulons non précontraints (catégorie A), efforts répartis également entre les n boulons.
// Formules et valeurs reprises du script d'origine, sans modification.

import { GM2, valide, FU } from "./commun.js";

// Aire résistante A_s (mm²) par diamètre nominal d (mm)
export const BOULONS = { 12: { As: 84.3, d: 12 }, 16: { As: 157, d: 16 }, 20: { As: 245, d: 20 }, 24: { As: 353, d: 24 } };
export const FUB = { "4.6": 400, "8.8": 800, "10.9": 1000 };      // MPa
export const ALPHA_V = { "4.6": 0.6, "8.8": 0.6, "10.9": 0.5 };    // plan de cisaillement dans la partie filetée
export const FU_PLAQUE = [[FU[235], "S235"], [FU[275], "S275"], [FU[355], "S355"]];   // MPa, EN 1993-1-1 tableau 3.1

// Calcul complet. d = { d, classe, m, n, e1, t, fu, V, N } (d, e1, t en mm ; fu en MPa ; V, N en kN)
export function calculerAssemblage(x) {
  const b = BOULONS[x.d], fub = FUB[x.classe], av = ALPHA_V[x.classe];
  if (!b || !fub) return { erreur: "Diamètre ou classe de boulon inconnu." };
  const { m, n, e1, t, fu, V, N } = x;
  if (!valide(m, n, e1, t, fu, V, N) || n < 1 || t <= 0)
    return { erreur: "Vérifiez les données (nombre de boulons ≥ 1, épaisseur > 0)." };

  const d = b.d, As = b.As, d0 = d + 2;                    // trou normal : d0 = d + 2 mm (M12 à M24)
  const Fv = av * fub * As * m / GM2 / 1000;              // kN par boulon, cisaillement sur m plans
  const alphaB = Math.min(e1 / (3 * d0), fub / fu, 1);    // boulon de rive dans la direction de l'effort
  const Fb = 2.5 * alphaB * fu * d * t / GM2 / 1000;      // kN par boulon, pression diamétrale (k1 = 2,5)
  const Ft = 0.9 * fub * As / GM2 / 1000;                 // kN par boulon, traction (k2 = 0,9)

  const Fvd = V / n, Ftd = N / n;                         // kN par boulon
  const verifs = [
    { cle: "cisaillement", nom: "Cisaillement du boulon", sym: "F_v,Ed", sol: Fvd, symR: "F_v,Rd", res: Fv, taux: Fvd / Fv },
    { cle: "pression", nom: "Pression diamétrale", sym: "F_v,Ed", sol: Fvd, symR: "F_b,Rd", res: Fb, taux: Fvd / Fb },
    { cle: "traction", nom: "Traction du boulon", sym: "F_t,Ed", sol: Ftd, symR: "F_t,Rd", res: Ft, taux: Ftd / Ft },
    { cle: "interaction", nom: "Interaction cis. + trac.", taux: Fvd / Fv + Ftd / (1.4 * Ft) },
  ];
  const tauxMax = Math.max(...verifs.map(v => v.taux));

  return { d, classe: x.classe, fub, av, As, d0, m, n, e1, t, fu, V, N, Fv, alphaB, Fb, Ft, Fvd, Ftd, verifs, tauxMax, ok: tauxMax <= 1 };
}
