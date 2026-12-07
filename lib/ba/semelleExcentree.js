// Semelle de rive excentrée reliée par une longrine de redressement à un poteau intérieur (« semelle déviée ») :
// calculs seuls. Démarche usuelle française (longrine supposée infiniment rigide, sol sous la semelle 1 uniforme).
//  Poteau 1 en limite de propriété, son axe à a1/2 du bord de la semelle 1 ; centre de la semelle à A1/2 :
//   excentricité e = (A1 − a1)/2. Équilibre de la longrine (portée L entre axes des poteaux) :
//   réaction de la semelle 1 R1 = N1·L/(L − e) ; soulagement du poteau 2 ΔN = N1·e/(L − e).
//  Longrine : moment maximal M = N1·e (au droit de la résultante sous la semelle 1, aciers supérieurs), effort
//   tranchant V = ΔN ; flexion (§6.1), cadres (§6.2.3, cot θ ≤ 2,5).
//  Semelle 1 : A1 × B1 tel que (R1,ser + poids propre)/(A1·B1) ≤ σ_adm (itération sur A1, B1 imposé) ; aciers
//   transversaux par les bielles R1·(B1 − b1)/(8·d·f_yd).
//  Non-soulèvement du poteau 2 : N2,G (favorable, 1,0) ≥ ΔN à l'ELU (prudent).
// Unités : kN, m ; sections en mm ; σ en kPa.

import { beton, acier, aireBarres, POIDS_BA } from "./materiaux.js";
import { dimensionnerFlexion } from "./section.js";

export const GAMMA_G = 1.35, GAMMA_Q = 1.5;

export const redressement = (N1, L, e) => ({ R1: N1 * L / (L - e), dN: N1 * e / (L - e) });

// d = { N1G, N1Q, N2G, a1, b1 (poteau 1, m), L (m), sigmaAdm (kPa), B1 (m), h1 (semelle, m),
//   bl, hl (longrine, mm), fck, fyk, c (mm), phi (aciers longrine), phiT (cadres), phiS (aciers de semelle) }
export function calculerSemelleExcentree(d) {
  const { N1G, N1Q, N2G, a1, b1, L, sigmaAdm, B1, h1, bl, hl, fck, c, phi, phiT, phiS } = d;
  const fyk = d.fyk ?? 500;
  if (![N1G, N1Q, N2G, a1, b1, L, sigmaAdm, B1, h1, bl, hl, fck, c, phi, phiT, phiS].every(Number.isFinite)
    || N1G <= 0 || N1Q < 0 || N2G < 0 || a1 <= 0 || b1 <= 0 || L <= 0 || sigmaAdm <= 0 || B1 < b1 || h1 <= 0 || bl <= 0 || hl <= 0)
    return { erreur: "Vérifiez les données : efforts, dimensions et contrainte admissible positifs ; B1 ≥ b1." };
  if (fck < 12 || fck > 50) return { erreur: "Classe de béton traitée : C12/15 à C50/60." };

  const Nser = N1G + N1Q, Nu = GAMMA_G * N1G + GAMMA_Q * N1Q;
  // Itération sur A1 : (R1(A1) + 25·A1·B1·h1)/(A1·B1) ≤ σ_adm
  let A1 = a1, ok = false;
  for (let i = 0; i < 200; i++) {
    const e = (A1 - a1) / 2;
    if (e >= L) break;
    const { R1 } = redressement(Nser, L, e);
    const besoin = (R1 + POIDS_BA * A1 * B1 * h1) / (B1 * sigmaAdm);
    if (Math.abs(besoin - A1) < 1e-6) { ok = true; break; }
    A1 = Math.max(a1, besoin);
  }
  if (!ok || sigmaAdm <= POIDS_BA * h1) return { erreur: "Pas de dimension A1 possible : augmentez B1 ou L, ou réduisez la charge." };
  A1 = Math.ceil(A1 * 20 - 1e-9) / 20;                             // arrondi à 5 cm
  const e = (A1 - a1) / 2;
  const ser = redressement(Nser, L, e), elu = redressement(Nu, L, e);
  const Pp = POIDS_BA * A1 * B1 * h1;
  const q = (ser.R1 + Pp) / (A1 * B1);

  // Longrine
  const bet = beton(fck), ac = acier(fyk);
  const dl = hl - c - phiT - phi / 2;
  if (dl <= 0) return { erreur: "Longrine : hauteur insuffisante pour l'enrobage." };
  const MEd = Nu * e, VEd = elu.dN;
  const f = dimensionnerFlexion(MEd * 1e6, bl, dl, 0, bet, ac);
  if (f.double) return { erreur: "Longrine trop faible : aciers comprimés nécessaires. Augmentez h_l." };
  const AsMin = Math.max(0.26 * bet.fctm / fyk, 0.0013) * bl * dl;
  const AsReq = Math.max(f.As, AsMin);
  const nb = Math.max(2, Math.ceil(AsReq / aireBarres(1, phi) - 1e-9));
  const z = 0.9 * dl, nu1 = 0.6 * (1 - fck / 250);
  const VRdMax45 = bl * z * nu1 * bet.fcd / 2 / 1e3;
  const theta = Math.max(Math.atan(1 / 2.5), Math.asin(Math.min(1, VEd / VRdMax45)) / 2), cot = 1 / Math.tan(theta);
  const VRdMax = bl * z * nu1 * bet.fcd / (cot + 1 / cot) / 1e3;
  const AswS = Math.max(VEd * 1e3 / (z * ac.fyd * cot), 0.08 * Math.sqrt(fck) / fyk * bl);
  const s = Math.max(50, Math.floor(Math.min(aireBarres(2, phiT) / AswS, 0.75 * dl) / 5) * 5);
  const VRds = aireBarres(2, phiT) / s * z * ac.fyd * cot / 1e3;

  // Semelle 1 : aciers transversaux (bielles), hauteur rigide
  const ds = h1 * 1000 - c - phiS;
  const AsS = elu.R1 * 1e3 * (B1 - b1) * 1e3 / (8 * ds * ac.fyd);   // mm² sur la longueur A1
  const AsSm = AsS / A1;                                            // mm²/m
  const sS = Math.max(50, Math.min(250, Math.floor(aireBarres(1, phiS) / AsSm * 1000 / 5) * 5));

  const verifs = [];
  const ajoute = (cle, nom, sol, res, unite, ref) => verifs.push({ cle, nom, sol, res, unite, ref, taux: sol / res });
  ajoute("sol", "Contrainte sous la semelle 1 (ELS) q ≤ σ_adm", q, sigmaAdm, "kPa", "méthode admissible");
  ajoute("soul", "Non-soulèvement du poteau 2 : ΔN (ELU) ≤ N_2,G", elu.dN, Math.max(N2G, 1e-9), "kN", "équilibre (prudent)");
  ajoute("rigide", "Semelle 1 rigide : (B1 − b1)/4 ≤ d", (B1 - b1) / 4 * 1000, ds, "mm", "méthode des bielles");
  ajoute("mu", "Longrine : μ ≤ μ_lim", f.mu, f.lim.mu, "", "§6.1");
  ajoute("bielle", "Longrine : compression des bielles", VEd, VRdMax, "kN", "§6.2.3 (6.9)");
  ajoute("cadres", "Longrine : cadres", VEd, VRds, "kN", "§6.2.3 (6.8)");
  const tauxMax = verifs.reduce((m, v) => Math.max(m, v.taux), 0);

  return {
    N1G, N1Q, N2G, a1, b1, L, sigmaAdm, B1, h1, bl, hl, fck, fyk, c, phi, phiT, phiS, Nser, Nu, A1, e, ser, elu, Pp, q,
    bet, ac, dl, MEd, VEd, f, AsMin, AsReq, nb, AsProv: aireBarres(nb, phi), cot, VRdMax, AswS, s, VRds, ds, AsS, AsSm, sS,
    verifs, tauxMax, ok: tauxMax <= 1,
  };
}
