// Descente de charges d'un poteau de bâtiment, niveau par niveau (du haut vers le bas).
// Poids propres : dalle (aire tributaire × épaisseur), retombées de poutres (b × (h − e_dalle) × L), poteau
// (b × h × (H − e_dalle)) ; charges surfaciques g' (revêtements, faux plafonds…), q (exploitation), q' (cloisons
// mobiles, non dégressives). Coefficient de continuité k (1 ; 1,10 ; 1,15) appliqué aux charges reprises par le plancher
// (pas au poids du poteau). Dégression verticale des charges d'exploitation (EN 1991-1-1 §6.3.1.2(11)) :
//  - "en"       : α_n = (2 + (n − 2)·ψ0)/n, ψ0 = 0,7 (valeur recommandée) ;
//  - "an"       : α_n = 0,5 + 1,36/n ≤ 1 (expression usuelle de l'annexe nationale française, à vérifier sur le texte) ;
//  - "manuelle" : coefficient saisi par niveau (pratique BAEL / NF P06-001) ;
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
//   poteau: { b, h, H }, an (dégression manuelle) }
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

// d = { k, gammaB, degression: "aucune" | "en" | "an" | "manuelle", niveaux: [...] (du haut vers le bas) }
export function calculerDescente(d) {
  const k = d.k ?? 1, gammaB = d.gammaB ?? 25, mode = d.degression ?? "aucune";
  const niveaux = d.niveaux ?? [];
  if (!niveaux.length) return { erreur: "Ajoutez au moins un niveau." };
  if (!(k >= 1 && k <= 1.2) || !(gammaB > 0)) return { erreur: "Coefficient de continuité (1 à 1,2) ou poids volumique invalide." };
  for (const [i, n] of niveaux.entries()) {
    const nums = [n.lx, n.ly, n.e, n.gp, n.q, n.qp, n.poteau?.b, n.poteau?.h, n.poteau?.H, ...(n.poutres ?? []).flatMap(p => [p.b, p.h, p.L])];
    if (!nums.every(Number.isFinite) || nums.some(v => v < 0) || n.lx <= 0 || n.ly <= 0 || n.poteau.b <= 0 || n.poteau.h <= 0)
      return { erreur: `Niveau ${n.nom || i + 1} : données manquantes ou négatives (aire tributaire et poteau non nuls).` };
    if (mode === "manuelle" && !(n.an > 0 && n.an <= 1)) return { erreur: `Niveau ${n.nom || i + 1} : coefficient de dégression entre 0 et 1.` };
  }

  let Gc = 0, Qdeg = 0, QdegMan = 0, Qnon = 0, nDeg = 0;
  const lignes = niveaux.map(niv => {
    const c = chargesNiveau(niv, k, gammaB);
    Gc += c.G;
    if (c.degressif) { Qdeg += c.Qq; QdegMan += (mode === "manuelle" ? niv.an : 1) * c.Qq; if (niv.q > 0) nDeg++; }
    else Qnon += c.Qq;
    Qnon += c.Qcloisons;
    const alpha = mode === "manuelle" ? null : alphaN(nDeg, mode);
    const Qc = mode === "manuelle" ? QdegMan + Qnon : alpha * Qdeg + Qnon;
    const QcBrut = Qdeg + Qnon;
    const NEd = 1.35 * Gc + 1.5 * Qc, Nser = Gc + Qc;
    const sigma = NEd * 1e3 / (niv.poteau.b * niv.poteau.h * 1e6);           // MPa, poteau du niveau
    return { nom: niv.nom, cat: niv.cat, ...c, nDeg, alpha, an: niv.an, Gc, QcBrut, Qc, NEd, Nser, sigma, poteau: niv.poteau };
  });
  const bas = lignes[lignes.length - 1];
  return { k, gammaB, degression: mode, lignes, NEd: bas.NEd, Nser: bas.Nser, G: bas.Gc, Q: bas.Qc };
}
