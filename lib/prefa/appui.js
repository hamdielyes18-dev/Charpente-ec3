// Longueur d'appui des éléments préfabriqués isolés (NF EN 1992-1-1 §10.9.5.2) : a = a1 + a2 + a3 + √(Δa2² + Δa3²).
// Calculs seuls. Valeurs des tableaux 10.2 à 10.5 de l'EN 1992-1-1 (valeurs recommandées, reprises par l'AN française).
import { beton } from "../ba/materiaux.js";

export const TYPES_APPUI = { lineique: "Appui linéique (planchers, toitures)", nervure: "Planchers nervurés et pannes", ponctuel: "Appui concentré (poutres)" };
// Tableau 10.2 : a1 minimal (mm) selon σ_Ed/f_cd ≤ 0,15 ; 0,15 à 0,4 ; > 0,4
const A1MIN = { lineique: [25, 30, 40], nervure: [55, 70, 80], ponctuel: [90, 110, 140] };
// Tableau 10.3 : a2 (mm), distance perdue côté élément porteur — [linéique, concentré] × σ_Ed/f_cd
export const SUPPORTS = {
  acier: { nom: "Acier", a2: { l: [0, 0, 10], c: [0, 5, 15] } },
  ba30: { nom: "Béton armé ≥ C30/37", a2: { l: [5, 10, 15], c: [10, 15, 25] } },
  ba: { nom: "Béton non armé ou béton armé < C30/37", a2: { l: [10, 15, 25], c: [20, 25, 35] } },
  maconnerie: { nom: "Maçonnerie", a2: { l: [10, 15, null], c: [20, 25, null] } },
};
// Tableau 10.4 : a3 (mm), distance perdue côté élément porté, selon la disposition des armatures — [linéique, concentré]
export const ARMATURES = {
  continues: { nom: "Armatures continues sur l'appui", a3: [0, 0] },
  droites: { nom: "Barres droites ou boucles horizontales près de l'extrémité", a3: [5, 15] },
  torons: { nom: "Armatures de précontrainte ou barres droites apparentes en about", a3: [5, 15] },
  boucles: { nom: "Boucles verticales", a3: [15, null] },
};
const ok = (...x) => x.every(Number.isFinite);

// d = { FEd (kN), b1 (mm, largeur d'appui nette), fck (béton le plus faible de l'appui), sec (appui sans mortier), type, support,
//   armature, cAbout (mm, enrobage d'extrémité), rMandrin (mm), L (m, portée entre appuis), Ln (m, longueur de l'élément), prefaSupport (bool),
//   aDispo (mm, longueur d'appui prévue) }
export function calculerAppui(d) {
  const { FEd, b1, fck, type, support, armature, L, Ln, aDispo } = d;
  if (!A1MIN[type] || !SUPPORTS[support] || !ARMATURES[armature]) return { erreur: "Choix inconnu." };
  if (!ok(FEd, b1, fck, L, Ln) || FEd <= 0 || b1 <= 0 || fck <= 0 || L <= 0 || Ln <= 0) return { erreur: "Vérifiez l'effort, la largeur d'appui, le béton et les longueurs (> 0)." };
  const bet = beton(fck), fRd = (d.sec ? 0.4 : 0.85) * bet.fcd;                     // §10.9.5.2(2)
  const a1calc = FEd * 1e3 / (b1 * fRd);
  const classe = r => (r <= 0.15 ? 0 : r <= 0.4 ? 1 : 2);
  let a1 = Math.max(a1calc, A1MIN[type][0]), cl = 0;
  for (let i = 0; i < 5; i++) { cl = classe(FEd * 1e3 / (b1 * a1) / bet.fcd); a1 = Math.max(a1calc, A1MIN[type][cl]); }
  const sig = FEd * 1e3 / (b1 * a1);
  const conc = type === "ponctuel", sup = SUPPORTS[support], arm = ARMATURES[armature];
  const a2 = sup.a2[conc ? "c" : "l"][cl];
  if (a2 === null) return { erreur: "Maçonnerie : σ_Ed/f_cd > 0,4 non admis (tableau 10.3) ; augmenter la largeur d'appui." };
  let a3 = arm.a3[conc ? 1 : 0];
  if (armature === "boucles" && conc) a3 = (d.cAbout ?? 30) + (d.rMandrin ?? 20);
  if (armature === "droites" || armature === "torons") a3 = Math.max(a3, conc ? (d.cAbout ?? 0) : 0);
  // Tableau 10.5 : tolérance sur la distance entre nus d'appuis (l = portée, mm)
  const l = L * 1000;
  const da2 = d.prefaSupport ? Math.min(Math.max(l / 1200, 10), 30) : Math.min(Math.max(l / 1200 + 5, 15), 40);
  const da3 = Ln * 1000 / 2500;                                                       // tolérance de longueur de l'élément
  const a = a1 + a2 + a3 + Math.hypot(da2, da3);
  const verifs = aDispo > 0 ? [{ cle: "a", nom: "Longueur d'appui nominale nécessaire", sol: a, res: aDispo, unite: "mm", ref: "§10.9.5.2, éq. 10.6", taux: a / aDispo }] : [];
  return { FEd, b1, fRd, bet, a1calc, a1, sig, ratio: sig / bet.fcd, cl, a2, a3, da2, da3, a, aDispo, verifs,
    tauxMax: verifs.length ? verifs[0].taux : null, ok: verifs.length ? verifs[0].taux <= 1 : null };
}
