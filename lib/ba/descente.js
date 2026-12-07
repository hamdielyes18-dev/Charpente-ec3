// Descente de charges d'un poteau de bâtiment, niveau par niveau (du haut vers le bas).
// Poids propres : dalle (aire tributaire × épaisseur), retombées de poutres (b × (h − e_dalle) × L), poteau
// (b × h × (H − e_dalle)) ; charges surfaciques g' (revêtements, faux plafonds…), q (exploitation), q' (cloisons
// mobiles, non dégressives). Coefficient de continuité k appliqué aux charges reprises par le plancher (pas au poids du
// poteau) : rapport entre la réaction d'appui d'une poutre continue à travées égales sous charge uniforme (analyse
// élastique linéaire, EN 1992-1-1 §5.4, équation des trois moments, voir reactionContinue) et la réaction isostatique
// q·L : 1,25 (appui central, 2 travées), 1,10 (premier appui intérieur, 3 travées), 1,143 (premier appui intérieur,
// 4 travées), 1 (appui de rive ou travées isostatiques ; un appui de rive continu vaut moins que 1). Dégression verticale des charges d'exploitation (EN 1991-1-1 §6.3.1.2(11)) :
//  - "en"       : α_n = (2 + (n − 2)·ψ0)/n, ψ0 = 0,7 (valeur recommandée) ;
//  - "an"       : α_n = 0,5 + 1,36/n ≤ 1 (expression usuelle de l'annexe nationale française, à vérifier sur le texte) ;
//  - "aucune"   : pas de dégression.
// n = nombre de niveaux de catégorie A à D portés par le poteau au niveau considéré. Toitures et catégories E, F ne sont pas
// dégressives. Combinaisons : N_Ed = 1,35·G + 1,5·Q (ELU) ; N_ser = G + Q (ELS caractéristique).
// Unités : m, kN/m², kN/m³ → kN, MPa.

export const PSI0 = 0.7;
export const CATEGORIES = [
  ["toiture", "Toiture-terrasse (H)"], ["A", "Habitation (A)"], ["B", "Bureaux (B)"], ["C", "Lieux de réunion (C)"],
  ["D", "Commerces (D)"], ["E", "Stockage (E)"], ["F", "Parking, véhicules légers (F)"],
];
const DEGRESSIVE = new Set(["A", "B", "C", "D"]);

export function alphaN(n, mode) {
  if (mode === "en") return n <= 2 ? 1 : (2 + (n - 2) * PSI0) / n;
  if (mode === "an") return n <= 2 ? 1 : Math.min(1, 0.5 + 1.36 / n);
  return 1;
}

// Charges d'un niveau (kN) ; niv = { nom, cat, lx, ly, e (épaisseur de dalle), gp, q, qp, poutres: [{ b, h, L }],
//   poteau: { b, h, H } }
// Réaction de l'appui j (0 à n) d'une poutre continue à n travées égales de portée L sous charge uniforme q,
// rapportée à q·L (réaction isostatique d'un appui intérieur) : équation des trois moments, appuis simples aux extrémités.
export function reactionContinue(n, j) {
  if (!(Number.isInteger(n) && n >= 1 && Number.isInteger(j) && j >= 0 && j <= n)) return NaN;
  // M_{i-1} + 4M_i + M_{i+1} = −qL²/2 (q = L = 1), M_0 = M_n = 0 : système tridiagonal (Thomas)
  const m = n - 1, M = new Array(n + 1).fill(0);
  if (m > 0) {
    const c = new Array(m).fill(0), d = new Array(m).fill(0);
    for (let i = 0; i < m; i++) {
      const piv = 4 - (i ? c[i - 1] : 0);
      c[i] = 1 / piv; d[i] = (-0.5 - (i ? d[i - 1] : 0)) / piv;
    }
    for (let i = m - 1; i >= 0; i--) M[i + 1] = d[i] - c[i] * (M[i + 2] ?? 0);
    M[n] = 0;
  }
  // réaction : 1/2 de chaque travée adjacente + variations de moment
  let R = 0;
  if (j > 0) R += 0.5 + (M[j - 1] - M[j]);
  if (j < n) R += 0.5 + (M[j + 1] - M[j]);
  return R;
}

export function chargesNiveau(niv, k = 1, gammaB = 25) {
  const A = niv.lx * niv.ly, e = niv.e;
  const Gdalle = k * gammaB * A * e;
  const Gfinitions = k * niv.gp * A;
  const Gpoutres = k * gammaB * (niv.poutres ?? []).reduce((s, p) => s + p.b * Math.max(p.h - e, 0) * p.L, 0);
  const Gpoteau = gammaB * niv.poteau.b * niv.poteau.h * Math.max(niv.poteau.H - e, 0);
  const degressif = DEGRESSIVE.has(niv.cat);
  const Qq = k * niv.q * A, Qcloisons = k * niv.qp * A;
  return {
    A, Gdalle, Gfinitions, Gpoutres, Gpoteau, G: Gdalle + Gfinitions + Gpoutres + Gpoteau,
    Qq, Qcloisons, Q: Qq + Qcloisons, degressif,
  };
}

// d = { k, gammaB, degression: "aucune" | "en" | "an", niveaux: [...] (du haut vers le bas) }
export function calculerDescente(d) {
  const k = d.k ?? 1, gammaB = d.gammaB ?? 25, mode = d.degression ?? "aucune";
  if (!["aucune", "en", "an"].includes(mode)) return { erreur: "Dégression inconnue : EN 1991-1-1 §6.3.1.2(11) ou annexe nationale." };
  const niveaux = d.niveaux ?? [];
  if (!niveaux.length) return { erreur: "Ajoutez au moins un niveau." };
  if (!(k >= 1 && k <= 1.25) || !(gammaB > 0)) return { erreur: "Coefficient de continuité (1 à 1,25) ou poids volumique invalide." };
  for (const [i, n] of niveaux.entries()) {
    const nums = [n.lx, n.ly, n.e, n.gp, n.q, n.qp, n.poteau?.b, n.poteau?.h, n.poteau?.H, ...(n.poutres ?? []).flatMap(p => [p.b, p.h, p.L])];
    if (!nums.every(Number.isFinite) || nums.some(v => v < 0) || n.lx <= 0 || n.ly <= 0 || n.poteau.b <= 0 || n.poteau.h <= 0)
      return { erreur: `Niveau ${n.nom || i + 1} : données manquantes ou négatives (aire tributaire et poteau non nuls).` };
  }

  let Gc = 0, Qdeg = 0, Qnon = 0, nDeg = 0;
  const lignes = niveaux.map(niv => {
    const c = chargesNiveau(niv, k, gammaB);
    Gc += c.G;
    if (c.degressif) { Qdeg += c.Qq; if (niv.q > 0) nDeg++; }
    else Qnon += c.Qq;
    Qnon += c.Qcloisons;
    const alpha = alphaN(nDeg, mode);
    const Qc = alpha * Qdeg + Qnon;
    const QcBrut = Qdeg + Qnon;
    const NEd = 1.35 * Gc + 1.5 * Qc, Nser = Gc + Qc;
    const sigma = NEd * 1e3 / (niv.poteau.b * niv.poteau.h * 1e6);           // MPa, poteau du niveau
    return { nom: niv.nom, cat: niv.cat, ...c, nDeg, alpha, Gc, QcBrut, Qc, NEd, Nser, sigma, poteau: niv.poteau };
  });
  const bas = lignes[lignes.length - 1];
  return { k, gammaB, degression: mode, lignes, NEd: bas.NEd, Nser: bas.Nser, G: bas.Gc, Q: bas.Qc };
}
