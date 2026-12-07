// Levage et manutention des éléments préfabriqués : effort par ancre de levage (douille, boucle, ancre à tête) et comparaison
// à la charge maximale d'utilisation (CMU) du fabricant de l'ancre. Démarche du CEN/TR 15728 : poids × coefficient dynamique,
// adhérence au moule au décoffrage, répartition entre ancres porteuses, inclinaison des élingues. Calculs seuls.
import { POIDS_BA } from "../ba/materiaux.js";

export const ENGINS = {
  grue: { nom: "Grue à tour, grue mobile", psi: 1.3 },
  pont: { nom: "Pont roulant, portique (levage en usine)", psi: 1.15 },
  terrain: { nom: "Engin sur terrain accidenté", psi: 2.0 },
};
export const MOULES = {
  aucun: { nom: "Sans adhérence (élément déjà décoffré)", q: 0 },
  huile: { nom: "Moule huilé, coffrage acier", q: 1 },
  vernis: { nom: "Moule bois vernis", q: 2 },
  rugueux: { nom: "Moule bois brut", q: 3 },
};
const ok = (...x) => x.every(Number.isFinite);

// d = { L, l, ep (m, dimensions : volume plein) ou poids (kN, prioritaire), engin, psi (facultatif), moule, Amoule (m², surface en
//   contact au décoffrage), n (ancres), palonnier (bool : toutes les ancres portent), beta (°, angle de l'élingue avec la verticale), CMU (kN) }
export function calculerLevage(d) {
  const eng = ENGINS[d.engin], moule = MOULES[d.moule ?? "aucun"];
  if (!eng || !moule) return { erreur: "Choix inconnu." };
  const W = d.poids > 0 ? d.poids : POIDS_BA * d.L * d.l * d.ep;
  if (!ok(W, d.n, d.beta) || !(W > 0) || d.n < 1 || d.beta < 0 || d.beta >= 75) return { erreur: "Vérifiez le poids (ou les dimensions), le nombre d'ancres et l'angle (0 à 75°)." };
  const psi = d.psi > 0 ? d.psi : eng.psi;
  const Fadh = moule.q * (d.Amoule > 0 ? d.Amoule : 0);
  // Ancres porteuses : sans palonnier, 4 ancres ou plus sur un élément rigide → 2 seulement (système hyperstatique)
  const n = Math.round(d.n), nEff = d.palonnier ? n : Math.min(n, n >= 4 ? 2 : n === 3 ? 2 : n);
  const cosB = Math.cos(d.beta * Math.PI / 180);
  const Fdyn = W * psi / (nEff * cosB), Fdec = (W + Fadh) / (nEff * cosB), F = Math.max(Fdyn, Fdec);
  const verifs = d.CMU > 0 ? [{ cle: "ancre", nom: "Effort par ancre ≤ CMU", sol: F, res: d.CMU, unite: "kN", ref: "CMU du fabricant (coefficient de sécurité inclus)", taux: F / d.CMU }] : [];
  return { W, psi, Fadh, n, nEff, cosB, Fdyn, Fdec, F, verifs, tauxMax: verifs.length ? verifs[0].taux : null, ok: verifs.length ? verifs[0].taux <= 1 : null };
}
