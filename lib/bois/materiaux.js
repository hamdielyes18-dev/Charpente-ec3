// Bois de structure (EN 1995-1-1, Eurocode 5) : classes de résistance, coefficients k_mod, k_def, γ_M, k_h, k_cr.
// Valeurs caractéristiques en MPa (f, E, G) et kg/m³ (ρ) :
// - bois massif résineux : EN 338:2016, classes C ;
// - lamellé-collé homogène : EN 14080:2013, classes GL…h.
// À VÉRIFIER : version de l'EN 338 (2009 ou 2016) retenue dans les documents du marché (f_t,0,k et f_v,k ont changé).

export const CLASSES = {
  C18: { type: "massif", fmk: 18, ft0k: 10, fc0k: 18, fc90k: 2.2, fvk: 3.4, E0mean: 9000, E005: 6000, Gmean: 560, rhok: 320, rhomean: 380 },
  C24: { type: "massif", fmk: 24, ft0k: 14.5, fc0k: 21, fc90k: 2.5, fvk: 4.0, E0mean: 11000, E005: 7400, Gmean: 690, rhok: 350, rhomean: 420 },
  C30: { type: "massif", fmk: 30, ft0k: 19, fc0k: 24, fc90k: 2.7, fvk: 4.0, E0mean: 12000, E005: 8000, Gmean: 750, rhok: 380, rhomean: 460 },
  GL24h: { type: "lc", fmk: 24, ft0k: 19.2, fc0k: 24, fc90k: 2.5, fvk: 3.5, E0mean: 11500, E005: 9600, Gmean: 650, rhok: 385, rhomean: 420 },
  GL28h: { type: "lc", fmk: 28, ft0k: 22.3, fc0k: 28, fc90k: 2.5, fvk: 3.5, E0mean: 12600, E005: 10500, Gmean: 650, rhok: 425, rhomean: 460 },
  GL32h: { type: "lc", fmk: 32, ft0k: 25.6, fc0k: 32, fc90k: 2.5, fvk: 3.5, E0mean: 14200, E005: 11800, Gmean: 650, rhok: 440, rhomean: 490 },
};
export const NOMS_CLASSES = Object.keys(CLASSES).map(k => [k, `${k} (${CLASSES[k].type === "lc" ? "lamellé-collé" : "bois massif"})`]);

// Tableau 3.1 : k_mod du bois massif et du lamellé-collé, par classe de service et classe de durée de charge
export const DUREES = { permanente: "Permanente", long: "Long terme", moyen: "Moyen terme", court: "Court terme", instantanee: "Instantanée" };
const KMOD = {
  1: { permanente: 0.6, long: 0.7, moyen: 0.8, court: 0.9, instantanee: 1.1 },
  2: { permanente: 0.6, long: 0.7, moyen: 0.8, court: 0.9, instantanee: 1.1 },
  3: { permanente: 0.5, long: 0.55, moyen: 0.65, court: 0.7, instantanee: 0.9 },
};
export const kmod = (sc, duree) => KMOD[sc][duree];
// Tableau 3.2 : k_def du bois massif et du lamellé-collé
export const kdef = sc => ({ 1: 0.6, 2: 0.8, 3: 2.0 })[sc];
// γ_M (tableau 2.3, annexe nationale française) : bois massif 1,3 ; lamellé-collé 1,25
export const gammaM = m => (m.type === "lc" ? 1.25 : 1.3);
// k_h (§3.2(3) et §3.3(3)) : effet de hauteur en flexion et en traction
export const kh = (m, h) => (m.type === "lc"
  ? (h < 600 ? Math.min((600 / h) ** 0.1, 1.1) : 1)
  : (h < 150 ? Math.min((150 / h) ** 0.2, 1.3) : 1));
// k_cr (§6.1.7(2)) : largeur efficace en cisaillement des bois massifs et lamellé-collé
export const KCR = 0.67;
// k_m (§6.1.6(2)) : sections rectangulaires
export const KM = 0.7;
// β_c (§6.3.2(3), éq. 6.29) : rectitude
export const betaC = m => (m.type === "lc" ? 0.1 : 0.2);

// Actions variables : classe de durée (tableau 2.2 et AN française) et coefficients ψ (EN 1990 tableau A1.1)
export const ACTIONS_Q = {
  A: { nom: "Exploitation, catégorie A (habitation)", duree: "moyen", psi0: 0.7, psi2: 0.3 },
  B: { nom: "Exploitation, catégorie B (bureaux)", duree: "moyen", psi0: 0.7, psi2: 0.3 },
  C: { nom: "Exploitation, catégorie C (lieux de réunion)", duree: "moyen", psi0: 0.7, psi2: 0.6 },
  D: { nom: "Exploitation, catégorie D (commerces)", duree: "moyen", psi0: 0.7, psi2: 0.6 },
  H: { nom: "Toiture inaccessible (entretien, catégorie H)", duree: "court", psi0: 0, psi2: 0 },
  neige: { nom: "Neige (altitude ≤ 1000 m)", duree: "court", psi0: 0.5, psi2: 0 },
  vent: { nom: "Vent", duree: "court", psi0: 0.6, psi2: 0 },
};

// Coefficient de flambement k_c (§6.3.2, éq. 6.25 à 6.29). λ = L_cr/i.
export function flambement(m, lam) {
  const lamRel = lam / Math.PI * Math.sqrt(m.fc0k / m.E005);
  if (lamRel <= 0.3) return { lamRel, k: null, kc: 1 };
  const k = 0.5 * (1 + betaC(m) * (lamRel - 0.3) + lamRel ** 2);
  return { lamRel, k, kc: 1 / (k + Math.sqrt(k * k - lamRel ** 2)) };
}

// Coefficient de déversement k_crit (§6.3.3, éq. 6.32 et 6.34), section rectangulaire de résineux.
// lef en mm (tableau 6.1), b et h en mm.
export function deversement(m, b, h, lef) {
  const smcrit = 0.78 * b * b * m.E005 / (h * lef);
  const lamRelM = Math.sqrt(m.fmk / smcrit);
  const kcrit = lamRelM <= 0.75 ? 1 : lamRelM <= 1.4 ? 1.56 - 0.75 * lamRelM : 1 / lamRelM ** 2;
  return { smcrit, lamRelM, kcrit };
}
