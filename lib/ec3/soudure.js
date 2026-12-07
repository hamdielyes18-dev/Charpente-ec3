// Soudures d'angle (EN 1993-1-8 §4.5) : plat soudé en T sur un support par deux cordons d'angle de gorge a et de
// longueur L, sollicité par un effort normal N (perpendiculaire au support), un effort tranchant V (parallèle aux
// cordons) et un moment M dans le plan du plat. Vérification par la méthode directionnelle (§4.5.3.2, éq. 4.1)
// et par la méthode simplifiée (§4.5.3.3), plus la règle de gorge minimale et de longueur efficace (§4.5.2).
//
// Contraintes dans le plan de gorge (cordons symétriques, plan de gorge incliné à 45°) :
//   effort par unité de longueur perpendiculaire aux cordons w⊥ = N/(2L) + 6M/(2L²) (fibre la plus sollicitée)
//   σ⊥ = τ⊥ = w⊥/(√2·a) ; τ∥ = V/(2·a·L).
// Méthode simplifiée : F_w,Ed = √(w⊥² + w∥²) ≤ F_w,Rd = a·f_u/(√3·β_w·γ_M2).

export const GM2 = 1.25;
// EN 1993-1-1 tableau 3.1 (t ≤ 40 mm) et EN 1993-1-8 tableau 4.1
import { FU } from "./commun.js";

export const ACIERS = { 235: { fu: FU[235], betaW: 0.8 }, 275: { fu: FU[275], betaW: 0.85 }, 355: { fu: FU[355], betaW: 0.9 } };

const ok = (...x) => x.every(Number.isFinite);

// d = { fy, a (mm), L (mm, longueur de chaque cordon), t (mm, épaisseur du plat soudé), tSupport (mm), N (kN), V (kN), M (kN·m),
//       retour (bool : cordons retournés aux extrémités, sinon L_eff = L − 2a) }
export function calculerSoudure(d) {
  const ac = ACIERS[d.fy];
  const { a, L, t, N, V } = d, M = d.M ?? 0, tS = d.tSupport ?? t;
  if (!ac) return { erreur: "Nuance d'acier inconnue." };
  if (!ok(a, L, t, N, V, M, tS) || a <= 0 || L <= 0 || t <= 0 || tS <= 0) return { erreur: "Vérifiez les données (gorge, longueur et épaisseurs positives)." };
  const Leff = d.retour ? L : L - 2 * a;                    // §4.5.1(2)
  if (Leff <= 0) return { erreur: "Longueur efficace nulle : cordon trop court pour sa gorge." };
  const { fu, betaW } = ac;

  const wPerp = Math.abs(N) * 1e3 / (2 * Leff) + 6 * Math.abs(M) * 1e6 / (2 * Leff * Leff);   // N/mm
  const wPar = Math.abs(V) * 1e3 / (2 * Leff);                                               // N/mm
  const sPerp = wPerp / (Math.SQRT2 * a), tPerp = sPerp, tPar = wPar / a;                    // MPa
  const sEq = Math.sqrt(sPerp ** 2 + 3 * (tPerp ** 2 + tPar ** 2));
  const fEq = fu / (betaW * GM2), fPerp = 0.9 * fu / GM2;
  const fvwd = fu / (Math.sqrt(3) * betaW * GM2), FwRd = fvwd * a, FwEd = Math.hypot(wPerp, wPar);

  // Dispositions (§4.5.2) : a ≥ 3 mm ; L_eff ≥ max(30 mm ; 6a) ; gorge maximale usuelle 0,7·t_min (pratique)
  const tmin = Math.min(t, tS);
  const disp = [
    [`Gorge a = ${a} mm ≥ 3 mm (§4.5.2(2))`, a >= 3],
    [`Longueur efficace ${Math.round(Leff)} mm ≥ max(30 ; 6a) = ${Math.max(30, 6 * a)} mm (§4.5.1(2))`, Leff >= Math.max(30, 6 * a)],
    [`Gorge a ≤ 0,7·tmin = ${(0.7 * tmin).toFixed(1).replace(".", ",")} mm (pratique courante, à vérifier)`, a <= 0.7 * tmin + 1e-9],
  ];

  const verifs = [];
  const ajoute = (cle, nom, sol, res, unite, ref) => verifs.push({ cle, nom, sol, res, unite, ref, taux: sol / res });
  ajoute("eq", "Méthode directionnelle : contrainte équivalente", sEq, fEq, "MPa", "EN 1993-1-8 éq. (4.1)");
  ajoute("perp", "Méthode directionnelle : contrainte normale σ⊥", sPerp, fPerp, "MPa", "EN 1993-1-8 éq. (4.1)");
  ajoute("simple", "Méthode simplifiée : effort par unité de longueur", FwEd, FwRd, "N/mm", "EN 1993-1-8 §4.5.3.3");
  // La méthode directionnelle suffit (§4.5.3.1) ; la méthode simplifiée est plus prudente : le verdict retient la directionnelle.
  const tauxDir = Math.max(verifs[0].taux, verifs[1].taux);
  return {
    fu, betaW, a, L, Leff, t, tS, N, V, M, wPerp, wPar, sPerp, tPerp, tPar, sEq, fEq, fPerp, fvwd, FwRd, FwEd,
    disp, verifs, tauxMax: tauxDir, tauxSimple: verifs[2].taux, ok: tauxDir <= 1 && disp.slice(0, 2).every(([, v]) => v),
  };
}
