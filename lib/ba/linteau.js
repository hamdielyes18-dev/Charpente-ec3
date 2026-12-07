// Linteau en béton armé au-dessus d'une baie dans un mur en maçonnerie (NF EN 1992-1-1, AN française) : calculs seuls.
//  Portée de calcul (§5.3.2.2) : l_eff = l_n + a_1 + a_2, a_i = min(h/2 ; t/2), t = longueur d'appui.
//  Charges de la maçonnerie (règle de l'art, effet de voûte) : si la hauteur de mur au-dessus du linteau dépasse la
//   hauteur du triangle équilatéral h_t = l_eff·√3/2, le linteau ne porte que le triangle (charge triangulaire de
//   sommet g_m·h_t) et les charges de plancher situées au-dessus du triangle sont reportées sur les trumeaux ;
//   sinon le mur entier (rectangle) et le plancher sont pris. Sans effet de voûte : rectangle et plancher.
//  Poutre isostatique : M = wL²/8 + pL²/12 ; V = wL/2 + pL/4 (p : sommet de la charge triangulaire).
//  Flexion (§6.1), A_s,min (§9.2.1.1), effort tranchant avec cadres (§6.2.3, cot θ ≤ 2,5), compression de la
//  maçonnerie sous les appuis (résistance de calcul f_d saisie, EN 1996-1-1), élancement (§7.4.2, K = 1).
//  h ≥ l_eff/3 : poutre-cloison (§5.3.1(3)), hors domaine.
// Unités : m pour les longueurs du mur, mm pour la section, kN, kN/m, kN/m².

import { beton, acier, aireBarres, POIDS_BA } from "./materiaux.js";
import { dimensionnerFlexion } from "./section.js";
import { elancementLimite } from "./dalle.js";

export const GAMMA_G = 1.35, GAMMA_Q = 1.5;

// Charges de service sur le linteau : uniforme w (G et Q) et triangle de sommet p (G)
export function chargesLinteau({ leff, b, h, gMac, hm, voute, Gp, Qp, hp }) {
  const g0 = POIDS_BA * b * h / 1e6;
  const ht = leff * Math.sqrt(3) / 2;
  const triangle = voute && hm >= ht;
  const plancher = !triangle || hp < ht;           // plancher pris s'il est dans le triangle (ou sans voûte)
  return {
    g0, ht, triangle, plancher,
    wG: g0 + (triangle ? 0 : gMac * hm) + (plancher ? Gp : 0),
    pG: triangle ? gMac * ht : 0,
    wQ: plancher ? Qp : 0,
  };
}

// d = { Lo (baie, m), a (longueur d'appui de chaque côté, m), b, h (mm), gMac (poids du mur, kN/m²), hm (hauteur de mur
//   au-dessus du linteau, m), voute (bool), Gp, Qp (plancher, kN/m), hp (hauteur du plancher au-dessus du linteau, m),
//   fck, fyk, c (enrobage nominal, mm), phi (aciers longitudinaux), phiT (cadres, 2 brins), fd (maçonnerie, MPa) }
export function calculerLinteau(d) {
  const { Lo, a, b, h, gMac, hm, fck, c, phi, phiT, fd } = d;
  const voute = d.voute ?? true, Gp = d.Gp ?? 0, Qp = d.Qp ?? 0, hp = d.hp ?? 0, fyk = d.fyk ?? 500;
  if (![Lo, a, b, h, gMac, hm, Gp, Qp, hp, fck, c, phi, phiT, fd].every(Number.isFinite) || Lo <= 0 || a <= 0 || b <= 0 || h <= 0
    || gMac < 0 || hm < 0 || Gp < 0 || Qp < 0 || hp < 0 || c <= 0 || phi <= 0 || phiT <= 0 || fd <= 0)
    return { erreur: "Vérifiez les données : baie, appuis, section et résistance de la maçonnerie positives ; charges ≥ 0." };
  if (fck < 12 || fck > 50) return { erreur: "Classe de béton traitée : C12/15 à C50/60." };

  const ai = Math.min(h / 2000, a / 2);
  const leff = Lo + 2 * ai;
  if (h / 1000 >= leff / 3) return { erreur: "h ≥ l_eff/3 : poutre-cloison (§5.3.1(3)), à calculer par bielles et tirants." };

  const ch = chargesLinteau({ leff, b, h, gMac, hm, voute, Gp, Qp, hp });
  const wE = GAMMA_G * ch.wG + GAMMA_Q * ch.wQ, pE = GAMMA_G * ch.pG;
  const MEd = wE * leff ** 2 / 8 + pE * leff ** 2 / 12;
  const VEd = wE * leff / 2 + pE * leff / 4;
  const Mser = (ch.wG + ch.wQ) * leff ** 2 / 8 + ch.pG * leff ** 2 / 12;

  // Flexion
  const bet = beton(fck), ac = acier(fyk);
  const dU = h - c - phiT - phi / 2;
  if (dU <= 0) return { erreur: "Hauteur insuffisante pour l'enrobage." };
  const f = dimensionnerFlexion(MEd * 1e6, b, dU, 0, bet, ac);
  if (f.double) return { erreur: "Section insuffisante : aciers comprimés nécessaires (μ > μ_lim). Augmentez h." };
  const AsMin = Math.max(0.26 * bet.fctm / fyk, 0.0013) * b * dU;
  const AsReq = Math.max(f.As, AsMin);
  const nb = Math.max(2, Math.ceil(AsReq / aireBarres(1, phi) - 1e-9));
  const AsProv = aireBarres(nb, phi);
  const AsMax = 0.04 * b * h;

  // Effort tranchant (cadres à 2 brins)
  const z = 0.9 * dU, nu1 = 0.6 * (1 - fck / 250);
  const VRdMax45 = b * z * nu1 * bet.fcd / 2 / 1e3;
  const theta = Math.max(Math.atan(1 / 2.5), Math.asin(Math.min(1, VEd / VRdMax45)) / 2);
  const cot = 1 / Math.tan(theta);
  const VRdMax = b * z * nu1 * bet.fcd / (cot + 1 / cot) / 1e3;
  const rhoWmin = 0.08 * Math.sqrt(fck) / fyk;
  const AswS = Math.max(VEd * 1e3 / (z * ac.fyd * cot), rhoWmin * b);
  const Asw = aireBarres(2, phiT);
  const sMax = 0.75 * dU;
  const s = Math.max(50, Math.floor(Math.min(Asw / AswS, sMax) / 5) * 5);
  const VRds = Asw / s * z * ac.fyd * cot / 1e3;

  // Appui sur la maçonnerie : réaction ELU sur b × a
  const sigmaApp = VEd * 1e3 / (b * a * 1000);

  // Élancement
  const rho = Math.max(AsReq / (b * dU), Math.sqrt(fck) * 1e-3);
  const facteurAcier = Math.min(1.5, (500 / fyk) * (AsProv / AsReq));
  const Ld = elancementLimite(rho, fck, 1, facteurAcier) * (leff > 7 ? 7 / leff : 1);
  const LdReel = leff * 1000 / dU;

  const verifs = [];
  const ajoute = (cle, nom, sol, res, unite, ref) => verifs.push({ cle, nom, sol, res, unite, ref, taux: sol / res });
  ajoute("mu", "Moment réduit μ ≤ μ_lim (pas d'aciers comprimés)", f.mu, f.lim.mu, "", "§6.1");
  ajoute("asmax", "Aciers longitudinaux A_s ≤ 0,04·A_c", AsProv, AsMax, "mm²", "§9.2.1.1(3)");
  ajoute("bielle", "Effort tranchant : compression des bielles", VEd, VRdMax, "kN", "§6.2.3 (6.9)");
  ajoute("cadres", "Effort tranchant : cadres", VEd, VRds, "kN", "§6.2.3 (6.8)");
  ajoute("appui", "Compression de la maçonnerie sous l'appui", sigmaApp, fd, "MPa", "EN 1996-1-1 §6.1.3");
  ajoute("fleche", "Flèche : élancement l_eff/d", LdReel, Ld, "", "§7.4.2 (7.16)");
  const tauxMax = verifs.reduce((m, v) => Math.max(m, v.taux), 0);

  return {
    Lo, a, b, h, gMac, hm, voute, Gp, Qp, hp, fck, fyk, c, phi, phiT, fd, ai, leff, ch, wE, pE, MEd, VEd, Mser,
    bet, ac, dU, f, AsMin, AsReq, nb, AsProv, z, nu1, theta, cot, VRdMax, rhoWmin, AswS, Asw, sMax, s, VRds,
    sigmaApp, rho, facteurAcier, Ld, LdReel, verifs, tauxMax, ok: tauxMax <= 1,
  };
}
