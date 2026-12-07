// Module Charges neige / vent : calculs seuls, sans affichage.
// Neige : EN 1991-1-3 §5.2 et annexe nationale française (s_k0 par zone, surcharge d'altitude).
// Vent : EN 1991-1-4 §4.5, pression de pointe q_p(z) = c_e(z)·q_b, avec c_0 = 1 et k_I = 1.
// Formules et valeurs reprises du script d'origine, sans modification.

import { valide } from "./commun.js";

// Neige : s_k0 par zone (kN/m²), altitude ≤ 200 m
export const SK0 = { A1: 0.45, A2: 0.45, B1: 0.55, B2: 0.55, C1: 0.65, C2: 0.65, D: 0.90, E: 1.40 };
export const ZONES_NEIGE = Object.keys(SK0);

// Vent : v_b,0 par région (m/s)
export const VB0 = { 1: 22, 2: 24, 3: 26, 4: 28 };
// Catégories de terrain : [z_0 (m), z_min (m), libellé]
export const TERRAIN = {
  "0": [0.005, 1, "mer, côte"],
  "II": [0.05, 2, "campagne plate"],
  "IIIa": [0.2, 5, "zone rurale boisée"],
  "IIIb": [0.5, 9, "zone urbaine"],
  "IV": [1, 15, "zone très urbaine"],
};
export const RHO_AIR = 1.225;   // kg/m³

// Surcharge de neige d'altitude Δs (kN/m²), A en m (annexe nationale)
export function deltaS(zone, A) {
  if (A <= 200) return 0;
  if (zone === "E") {
    if (A <= 500) return 1.5 * A / 1000 - 0.30;
    if (A <= 1000) return 3.5 * A / 1000 - 1.30;
    return 7.0 * A / 1000 - 4.80;
  }
  if (A <= 500) return A / 1000 - 0.20;
  if (A <= 1000) return 1.5 * A / 1000 - 0.45;
  return 3.5 * A / 1000 - 2.45;
}

// Coefficient d'exposition c_e(z) = q_p/q_b = k_r²·ln(z/z_0)·(ln(z/z_0) + 7), z pris au moins égal à z_min,
// démontré à partir de l'EN 1991-1-4 : c_r = k_r·ln(z/z_0) (éq. 4.4), k_r = 0,19·(z_0/z_0,II)^0,07 avec z_0,II = 0,05 m
// (éq. 4.5), c_0 = 1, I_v = k_I/ln(z/z_0) avec k_I = 1 (éq. 4.7), q_p = (1 + 7I_v)·½ρv_m² (éq. 4.8) ;
// contrôlé sur la figure 4.2 (c_e ≈ 2,35 à 10 m en catégorie II).
export function coefExpo(z, cat) {
  const [z0, zmin] = TERRAIN[cat];
  const zz = Math.max(z, zmin);
  const kr = 0.19 * Math.pow(z0 / 0.05, 0.07);
  const ln = Math.log(zz / z0);
  return kr * kr * ln * (7 + ln);
}

// Calcul complet.
// d = { zone, A, mu, ce, ct, region, terrain, z, cpe }
export function calculerCharges(d) {
  const { zone, A, mu, ce, ct, region, terrain, z, cpe } = d;
  if (!(zone in SK0) || !(region in VB0) || !(terrain in TERRAIN))
    return { erreur: "Zone, région ou catégorie de terrain inconnue." };
  if (!valide(A, mu, ce, ct, z, cpe) || A < 0 || A > 2000 || z <= 0)
    return { erreur: "Vérifiez les données : altitude entre 0 et 2000 m, hauteur z > 0." };

  // Neige (EN 1991-1-3 §5.2)
  const sk0 = SK0[zone], dS = deltaS(zone, A), sk = sk0 + dS;   // kN/m²
  const s = mu * ce * ct * sk;                                    // kN/m²

  // Vent
  const vb = VB0[region];
  const qb = 0.5 * RHO_AIR * vb * vb / 1000;                      // kN/m²
  const [z0, zmin] = TERRAIN[terrain];
  const kr = 0.19 * Math.pow(z0 / 0.05, 0.07);
  const ceZ = coefExpo(z, terrain);
  const qp = ceZ * qb;                                            // kN/m²
  const w = qp * cpe;                                             // kN/m²

  return { zone, A, mu, ce, ct, sk0, dS, sk, s, region, vb, qb, terrain, z, z0, zmin, zCalc: Math.max(z, zmin), kr, ceZ, qp, cpe, w };
}
