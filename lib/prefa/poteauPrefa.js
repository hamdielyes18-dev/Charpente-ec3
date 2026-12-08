// Poteau préfabriqué (NF EN 1992-1-1 et AN française), armé ou précontraint par torons centrés. Calculs seuls.
// - ELU en service : flexion composée déviée avec second ordre (calculerPoteauBA). Précontrainte centrée prise comme effort
//   de compression extérieur supplémentaire A_p·σ_pm∞, torons négligés comme armatures (prudent).
// - Manutention : levage à plat par deux points à 0,207·L des extrémités (moments égaux), coefficient dynamique ;
//   section non fissurée (σ ≥ −f_ctm(t)) et résistance (aciers d'une face).
// - Encuvement dans un fût de fondation à parois lisses (§10.9.6.3) : profondeur ≥ 1,2·h, efforts sur les parois.
import { beton, acier, POIDS_BA } from "../ba/materiaux.js";
import { calculerPoteauBA } from "../ba/poteau.js";
import { momentResistant } from "../ba/section.js";
import { TORONS } from "./poutrePrecontrainte.js";

const ok = (...x) => x.every(Number.isFinite);

// d = { b, h (mm), L (m), pied, tete ("encastre" | "articule" pour le pied ; "libre" | "articulee" | "encastree" | "guidee"),
//   NEd (kN), MyPied, MyTete, MzPied, MzTete (kN·m), VEd (kN, en pied), fck, c, phiL, phiT, phiEf,
//   toron, nT, sigmaPinf (MPa, tension finale estimée), fcki (béton au levage), psiDyn, lEnc (mm, profondeur d'encuvement), fut (bool) }
export function calculerPoteauPrefa(d) {
  const { b, h, L, NEd, fck } = d;
  if (!ok(b, h, L, NEd, fck) || b <= 0 || h <= 0 || L <= 0 || NEd <= 0) return { erreur: "Vérifiez la section, la hauteur et l'effort normal (> 0)." };
  const t = TORONS[d.toron ?? "T125"], nT = Math.max(Math.round(d.nT ?? 0), 0), Ap = nT * (t?.Ap ?? 0), sigPinf = d.sigmaPinf ?? 1100;
  const P = Ap * sigPinf / 1e3;                                                 // kN
  const appuis = { y: { pied: d.pied ?? "encastre", tete: d.tete ?? "libre" }, z: { pied: d.pied ?? "encastre", tete: d.tete ?? "libre" } };
  const ba = calculerPoteauBA({ b, h, L, appuis, NEd: NEd + P, MyTete: d.MyTete ?? 0, MyPied: d.MyPied ?? 0, MzTete: d.MzTete ?? 0, MzPied: d.MzPied ?? 0,
    fck, fyk: 500, c: d.c ?? 30, phiL: d.phiL ?? 16, phiT: d.phiT ?? 8, phiEf: d.phiEf ?? 2 });
  if (ba.erreur) return { erreur: ba.erreur };
  const verifs = ba.verifs.map(v => ({ ...v }));
  if (P > 0) verifs[0] = { ...verifs[0], nom: "Compression centrée (N_Ed + A_p·σ_pm∞) ≤ N_Rd" };

  // Manutention : levage à plat, la petite dimension dans le plan de flexion
  const ep = Math.min(b, h), larg = Math.max(b, h), A = b * h, W = larg * ep * ep / 6;
  const psi = d.psiDyn ?? 1.3, q = POIDS_BA * A / 1e6;                         // kN/m
  const Mlev = psi * 0.0214 * q * L * L;                                         // kN·m (appuis à 0,207·L)
  const betI = beton(d.fcki ?? Math.min(fck, 25)), ac = acier(500);
  const sigLev = P * 1e3 / A - Mlev * 1e6 / W;                                   // fibre tendue
  verifs.push({ cle: "levF", nom: "Levage à plat : section non fissurée", sol: sigLev, res: -betI.fctm, unite: "MPa",
    ref: "deux points à 0,207·L, ψ dynamique ; f_ctm au levage", taux: sigLev >= 0 ? 0 : -sigLev / betI.fctm, traction: true });
  const a = ba.a, nFace = Math.max(2, Math.round(Math.sqrt(ba.n))), AsFace = ba.As / ba.n * (b <= h ? ba.nh : ba.nb);
  const mr = momentResistant(AsFace, AsFace, larg, ep - a, a, betI, ac);
  verifs.push({ cle: "levM", nom: "Levage à plat : résistance en flexion", sol: 1.35 * Mlev, res: mr.MRd / 1e6, unite: "kN·m", ref: "§6.1, aciers d'une face", taux: 1.35 * Mlev / (mr.MRd / 1e6) });

  // Encuvement (fût à parois lisses, §10.9.6.3) : F1 à 0,1·l sous le haut du fût, F2 à 0,1·l au-dessus du fond
  let enc = null;
  if (d.fut && d.lEnc > 0) {
    const l = d.lEnc / 1000, MEd = Math.abs(d.MyPied ?? 0), VEd = Math.abs(d.VEd ?? 0);
    const F1 = (MEd + 0.9 * VEd * l) / (0.8 * l), F2 = F1 - VEd;
    enc = { l, MEd, VEd, F1, F2, lMin: 1.2 * Math.max(b, h) };
    verifs.push({ cle: "enc", nom: "Profondeur d'encuvement ≥ 1,2·h", sol: enc.lMin, res: d.lEnc, unite: "mm", ref: "§10.9.6.3(3)", taux: enc.lMin / d.lEnc });
  }
  const tauxMax = Math.max(...verifs.map(v => v.taux));
  return { ...ba, P, Ap, nT, sigPinf, verifs, tauxMax, ok: tauxMax <= 1, lev: { q, psi, Mlev, sigLev, W, ep, larg, MRd: mr.MRd / 1e6, AsFace, fctm: betI.fctm }, enc };
}
