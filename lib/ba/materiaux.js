// Matériaux du béton armé (NF EN 1992-1-1 et annexe nationale française) : calculs seuls, sans affichage.
// Unités : MPa, mm.

export const GAMMA_C = 1.5, GAMMA_S = 1.15;      // situations durables et transitoires (tableau 2.1N)
export const ALPHA_CC = 1.0, ALPHA_CT = 1.0;     // AN française (§3.1.6)
export const ES = 200000;                        // module de l'acier (§3.2.7(4))
export const EPS_CU3 = 3.5e-3;                   // béton ≤ C50/60 (tableau 3.1)
export const LAMBDA = 0.8, ETA = 1.0;            // diagramme rectangulaire (§3.1.7(3)), fck ≤ 50 MPa
export const POIDS_BA = 25;                      // kN/m³ (EN 1991-1-1, annexe A)

export const CLASSES_BETON = [[20, "C20/25"], [25, "C25/30"], [30, "C30/37"], [35, "C35/45"], [40, "C40/50"], [45, "C45/55"], [50, "C50/60"]]
  .map(([fck, nom]) => ({ fck, nom }));

// Caractéristiques du tableau 3.1 pour fck ≤ 50 MPa
export function beton(fck) {
  const fcm = fck + 8;
  return {
    fck, fcm,
    fcd: ALPHA_CC * fck / GAMMA_C,
    fctm: 0.30 * fck ** (2 / 3),
    Ecm: 22000 * (fcm / 10) ** 0.3,
  };
}

// Acier B500 (classe de ductilité B), palier horizontal (§3.2.7(2) b)
export function acier(fyk = 500) {
  const fyd = fyk / GAMMA_S;
  return { fyk, fyd, epsYd: fyd / ES };
}

// Aire de n barres de diamètre φ (mm²)
export const aireBarres = (n, phi) => n * Math.PI * phi * phi / 4;
export const DIAMETRES = [6, 8, 10, 12, 14, 16, 20, 25, 32, 40];
