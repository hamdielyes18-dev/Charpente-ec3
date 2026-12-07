// Pieu foré isolé en compression : portance à partir des frottements et de la résistance de pointe unitaires
// donnés par l'étude géotechnique, et résistance structurale du fût en béton armé : calculs seuls.
//  Portance (EN 1997-1 §7.6.2.3, NF P 94-262) : R_b = q_b·A_b, R_s = Σ q_s,i·π·D·e_i (valeurs « calculées ») ;
//   valeurs caractéristiques R_k = R/(γ_R;d1·γ_R;d2) ; R_c;d = R_b;k/γ_b + R_s;k/γ_s.
//   Coefficients par défaut : γ_R;d1 = 1,15, γ_R;d2 = 1,1, γ_b = γ_s = 1,1 (à confirmer selon la méthode et la NF P 94-262).
//  Fût (NF EN 1992-1-1 §2.3.4.2 et §2.4.2.5) : diamètre de calcul d = d_nom − 20 mm (d_nom < 400), 0,95·d_nom
//   (400 ≤ d_nom ≤ 1000), d_nom − 50 mm (> 1000) pour un pieu foré sans chemisage ; γ_c multiplié par k_f = 1,1 ;
//   N_Rd = A_c,calc·f_cd' + A_s·f_yd ; armatures minimales (tableau 9.6N) : 0,5 % A_c si A_c ≤ 0,5 m², 2 500 mm² si
//   0,5 < A_c ≤ 1 m², 0,25 % A_c au-delà.
// Unités : m pour les longueurs du pieu, mm pour le diamètre et les aciers, kPa, kN.

import { beton, acier, aireBarres, GAMMA_C } from "./materiaux.js";

export function diametreCalcul(dnom, chemise) {
  if (chemise) return dnom;
  if (dnom < 400) return dnom - 20;
  if (dnom <= 1000) return 0.95 * dnom;
  return dnom - 50;
}

export function armaturesMinPieu(Ac) {                    // Ac en mm²
  if (Ac <= 0.5e6) return 0.005 * Ac;
  if (Ac <= 1.0e6) return 2500;
  return 0.0025 * Ac;
}

// d = { D (mm), couches: [{ nom, e (m), qs (kPa) }], qb (kPa), NEd (kN, ELU, en tête), NserQp (kN, facultatif),
//   chemise (bool), fck, fyk, nBarres, phi (mm), gRd1, gRd2, gb, gs }
export function calculerPieu(d) {
  const { D, qb, NEd, fck, nBarres, phi } = d;
  const couches = d.couches ?? [];
  const fyk = d.fyk ?? 500, chemise = !!d.chemise;
  const gRd1 = d.gRd1 ?? 1.15, gRd2 = d.gRd2 ?? 1.1, gb = d.gb ?? 1.1, gs = d.gs ?? 1.1;
  if (![D, qb, NEd, fck, nBarres, phi, gRd1, gRd2, gb, gs].every(Number.isFinite) || D <= 0 || qb < 0 || NEd <= 0 || nBarres < 0 || phi <= 0
    || [gRd1, gRd2, gb, gs].some(g => g <= 0))
    return { erreur: "Vérifiez les données : diamètre, effort et coefficients positifs, q_b ≥ 0." };
  if (!couches.length || couches.some(c => !Number.isFinite(c.e) || !Number.isFinite(c.qs) || c.e <= 0 || c.qs < 0))
    return { erreur: "Couches : épaisseurs positives et frottements q_s ≥ 0 à renseigner." };
  if (fck < 12 || fck > 50) return { erreur: "Classe de béton traitée : C12/15 à C50/60." };

  const Dm = D / 1000, L = couches.reduce((s, c) => s + c.e, 0);
  const Ab = Math.PI * Dm * Dm / 4;
  const Rb = qb * Ab;
  const lignes = couches.map(c => ({ ...c, Rs: c.qs * Math.PI * Dm * c.e }));
  const Rs = lignes.reduce((s, c) => s + c.Rs, 0);
  const Rbk = Rb / (gRd1 * gRd2), Rsk = Rs / (gRd1 * gRd2);
  const Rcd = Rbk / gb + Rsk / gs;

  // Fût
  const bet = beton(fck), ac = acier(fyk);
  const dCalc = diametreCalcul(D, chemise);
  const AcCalc = Math.PI * dCalc * dCalc / 4, Ac = Math.PI * D * D / 4;
  const kf = chemise ? 1.0 : 1.1;
  const fcdPieu = fck / (GAMMA_C * kf);
  const As = aireBarres(nBarres, phi);
  const NRd = (AcCalc * fcdPieu + As * ac.fyd) / 1e3;
  const AsMin = armaturesMinPieu(Ac);

  const verifs = [];
  const ajoute = (cle, nom, sol, res, unite, ref) => verifs.push({ cle, nom, sol, res, unite, ref, taux: sol / res });
  ajoute("portance", "Portance : N_Ed ≤ R_c;d", NEd, Rcd, "kN", "EN 1997-1 §7.6.2 ; NF P 94-262");
  ajoute("fut", "Compression du fût : N_Ed ≤ N_Rd", NEd, NRd, "kN", "EN 1992-1-1 §2.3.4.2, §2.4.2.5");
  ajoute("asmin", "Armatures minimales du fût (tableau 9.6N)", AsMin, Math.max(As, 1e-9), "mm²", "EN 1992-1-1 §9.8.5");
  const tauxMax = verifs.reduce((m, v) => Math.max(m, v.taux), 0);

  return { D, Dm, L, couches: lignes, qb, Ab, Rb, Rs, Rbk, Rsk, Rcd, gRd1, gRd2, gb, gs, NEd, chemise, fck, fyk, bet, ac, dCalc,
    AcCalc, Ac, kf, fcdPieu, As, NRd, AsMin, nBarres, phi, verifs, tauxMax, ok: tauxMax <= 1 };
}
