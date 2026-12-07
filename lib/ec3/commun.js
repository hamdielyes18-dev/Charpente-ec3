// Constantes et fonctions EC3 communes à plusieurs modules (reprises du script d'origine, formules inchangées).

export const E = 210000;   // MPa
export const G = 81000;    // MPa
export const GM0 = 1.0, GM1 = 1.0, GM2 = 1.25;
// Résistance à la traction f_u (MPa) des aciers de construction, EN 1993-1-1 tableau 3.1 (EN 10025-2), épaisseur t ≤ 40 mm.
// Table unique utilisée par tous les modules acier (assemblages, cornières, pied de poteau, soudures).
export const FU = { 235: 360, 275: 430, 355: 510 };
// Pour 40 < t ≤ 80 mm : f_y réduit et f_u réduit (même tableau)
export const ACIER_EPAIS = { 235: { fy: 215, fu: 360 }, 275: { fy: 255, fu: 410 }, 355: { fy: 335, fu: 470 } };

// Coefficients d'imperfection des courbes de flambement et de déversement (EN 1993-1-1 Tab. 6.1 et 6.3)
export const ALPHA = { a0: 0.13, a: 0.21, b: 0.34, c: 0.49, d: 0.76 };

// Caractéristiques géométriques de torsion et de flexion faible (mm⁴, mm⁶).
// Valeurs du catalogue si elles existent (HE, UPN) ; sinon formules approchées pour profilés I (IPE).
export function geo(p) {
  if (p.Iz !== undefined) return { Iz: p.Iz * 1e4, It: p.It * 1e4, Iw: p.Iw * 1e6, catalogue: true };
  const h = p.h, b = p.b, tw = p.tw, tf = p.tf;
  const Iz = 2 * tf * b ** 3 / 12 + (h - 2 * tf) * tw ** 3 / 12;   // mm⁴
  const It = (2 * b * tf ** 3 + (h - 2 * tf) * tw ** 3) / 3;      // mm⁴ (approché, plutôt faible → conservateur)
  const Iw = Iz * ((h - tf) / 2) ** 2;                             // mm⁶
  return { Iz, It, Iw, catalogue: false };
}

// Courbe de déversement selon EN 1993-1-1 Tab. 6.5 (profilés laminés)
export function courbeLT(p) {
  // Profilé en U : courbe c retenue par prudence (à valider)
  if (p.t === "UPN") return "c";
  if (p.t === "TUBE") return "d";   // sections creuses : cas général, tableau 6.4 « autres sections »
  return (p.h / p.b) <= 2 ? "b" : "c";
}

// Coefficient de réduction au déversement, cas des profilés laminés EC3 §6.3.2.3 (éq. 6.57)
export function chiLT(lam, alpha) {
  const lam0 = 0.4, beta = 0.75;
  if (lam <= lam0) return 1;
  const phi = 0.5 * (1 + alpha * (lam - lam0) + beta * lam * lam);
  const chi = 1 / (phi + Math.sqrt(Math.max(phi * phi - beta * lam * lam, 0)));
  return Math.min(chi, 1, 1 / (lam * lam));
}

export const valide = (...xs) => xs.every(x => Number.isFinite(x));

// Courbe de flambement selon EN 1993-1-1 Tab. 6.2, profilés I laminés
export function courbeFl(p, axe) {
  // Profilé en U : le tableau 6.2 ne le couvre pas ; courbe c retenue par prudence (à valider)
  if (p.t === "UPN") return "c";
  if (p.t === "TUBE") return p.fabrication === "chaud" ? "a" : "c";   // sections creuses, tableau 6.2
  if (p.h / p.b > 1.2) {
    if (p.tf <= 40) return axe === "y" ? "a" : "b";
    if (p.tf <= 100) return axe === "y" ? "b" : "c";
    return "d";
  }
  if (p.tf <= 100) return axe === "y" ? "b" : "c";
  return "d";
}

// Coefficient de réduction au flambement EC3 §6.3.1.2 (éq. 6.49)
export function chiFl(lam, alpha) {
  if (lam <= 0.2) return 1;
  const phi = 0.5 * (1 + alpha * (lam - 0.2) + lam * lam);
  return Math.min(1, 1 / (phi + Math.sqrt(Math.max(phi * phi - lam * lam, 0))));
}

// Coefficient de réduction au déversement selon le profilé : cas général §6.3.2.2 (éq. 6.56, même forme que 6.49)
// pour les sections creuses, cas des profilés laminés §6.3.2.3 sinon.
export function chiLTProfil(p, lam, courbe) {
  return p.t === "TUBE" ? chiFl(lam, ALPHA[courbe]) : chiLT(lam, ALPHA[courbe]);
}
