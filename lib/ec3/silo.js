// Module Silo rectangulaire (EN 1991-4, §5.2.1 remplissage des silos élancés, §5.2.1.2 et §5.4 charges localisées) :
// calculs seuls, sans affichage.
//
// Corrections par rapport au script d'origine (voir README) :
//  - p_ho = γ·K·z_o (éq. 5.4) : le script prenait γ·z_o, d'où p_h et p_w surestimées d'un facteur 1/K
//    et p_v surestimée d'un facteur 1/K (au-delà de l'asymptote γ·z_o de Janssen) ;
//  - n_zSk = μ·p_ho·(z − z_o·Y_J(z)) (éq. 5.7) : le facteur μ manquait ;
//  - hauteur de la zone de pression localisée s = π·d_c/16 ≈ 0,2·d_c (éq. 5.12) : le script prenait d_c/16.

import { valide } from "./commun.js";

// Tableau E.1 : [nom, γ supérieur (kN/m³), K moyen, μ moyen (parois D1, D2, D3), C_op]
export const SILO_MAT = [
  ["Blé", 9.0, 0.54, [0.24, 0.38, 0.57], 0.5],
  ["Maïs", 8.0, 0.53, [0.22, 0.36, 0.53], 0.9],
  ["Sable", 16.0, 0.45, [0.38, 0.48, 0.57], 0.4],
  ["Cendres volantes", 15.0, 0.46, [0.51, 0.62, 0.72], 0.5],
  ["Farines", 7.0, 0.36, [0.24, 0.33, 0.48], 0.6],
  ["Pommes de terre", 8.0, 0.54, [0.33, 0.38, 0.48], 0.5],
  ["Sucre", 9.5, 0.50, [0.46, 0.51, 0.56], 0.4],
  ["Phosphate", 22.0, 0.56, [0.39, 0.49, 0.54], 0.5],
  ["Clinker de laitier", 12.0, 0.45, [0.48, 0.57, 0.67], 0.6],
  ["Poudre de calcaire", 13.0, 0.54, [0.41, 0.51, 0.56], 0.5],
  ["Pellets de betterave", 7.0, 0.52, [0.35, 0.44, 0.54], 0.5],
  ["Pellets de minerai de fer", 22.0, 0.52, [0.49, 0.54, 0.59], 0.5],
];
export const PAROIS = ["D1", "D2", "D3"];

// Calcul complet. d = { mat (indice), paroi (0, 1, 2), a, b, hc, ef } (longueurs en m)
export function calculerSilo(d) {
  const mat = SILO_MAT[d.mat];
  if (!mat || !(d.paroi in PAROIS)) return { erreur: "Matériau ou type de paroi inconnu." };
  const { a, b, hc, ef } = d;
  if (!valide(a, b, hc, ef) || a <= 0 || b <= 0 || hc <= 0 || ef < 0)
    return { erreur: "Vérifiez les dimensions (positives) et l'excentrement (≥ 0)." };
  const [nom, gamma, K, mus, Cop] = mat;
  const mu = mus[d.paroi];

  const A = a * b, U = 2 * (a + b), dc = 4 * A / U;    // d_c = 4A/U (à vérifier, fig. 1.1d)
  const elancement = hc / dc;
  const zo = A / (mu * K * U);                           // éq. (5.5)
  const pho = gamma * K * zo;                            // éq. (5.4) : p_ho = γ·K·z_o = γ·A/(μ·U)
  const YJ = z => 1 - Math.exp(-z / zo);                 // éq. (5.6)
  const phf = z => pho * YJ(z);                          // éq. (5.1)
  const pwf = z => mu * pho * YJ(z);                     // éq. (5.2)
  const pvf = z => pho / K * YJ(z);                      // éq. (5.3)
  const nzSk = z => mu * pho * (z - zo * YJ(z));         // éq. (5.7)

  const E = 2 * ef / dc;
  const Cpf = Math.max(0, 0.21 * Cop * (1 + 2 * E * E) * (1 - Math.exp(-1.5 * (elancement - 1))));   // éq. (5.9) et (5.11)
  const ppf = Cpf * phf(hc);                             // éq. (5.8)
  const ppfnc = 0.36 * ppf;                              // éq. (5.17), paroi non circulaire
  const s = Math.PI * dc / 16;                           // éq. (5.12) : s = π·d_c/16 ≈ 0,2·d_c

  const classe = elancement >= 2 ? "elance" : elancement > 1 ? "intermediaire" : "peu-elance";
  const profil = [1, 2, 3, 4].map(k => {
    const z = hc * k / 4;
    return { z, phf: phf(z), pwf: pwf(z), pvf: pvf(z), nzSk: nzSk(z) };
  });

  return {
    nom, gamma, K, mu, Cop, paroi: PAROIS[d.paroi], a, b, hc, ef,
    A, U, dc, elancement, classe, zo, pho, E, Cpf, ppf, ppfnc, s,
    base: profil[3], profil,
  };
}
