// Portance d'une fondation superficielle par la méthode analytique (NF EN 1997-1 annexe D) : calculs seuls.
//  Surface effective : B' = B − 2e_B, L' = L − 2e_L (A' = B'·L'), L' ≥ B'.
//  Non drainé (D.3) : R/A' = (π + 2)·c_u·s_c·i_c + q ; s_c = 1 + 0,2·B'/L' ; i_c = ½(1 + √(1 − H/(A'·c_u))).
//  Drainé (D.4) : R/A' = c'·N_c·s_c·i_c + q'·N_q·s_q·i_q + ½·γ'·B'·N_γ·s_γ·i_γ
//   N_q = e^(π·tan φ')·tan²(45° + φ'/2) ; N_c = (N_q − 1)·cot φ' ; N_γ = 2(N_q − 1)·tan φ' (base rugueuse)
//   s_q = 1 + (B'/L')·sin φ' ; s_γ = 1 − 0,3·B'/L' ; s_c = (s_q·N_q − 1)/(N_q − 1)
//   m = (2 + B'/L')/(1 + B'/L') (H parallèle à B') ; i_q = [1 − H/(V + A'c'cot φ')]^m ; i_γ = [ … ]^(m+1) ;
//   i_c = i_q − (1 − i_q)/(N_c·tan φ').  Facteurs d'inclinaison de base b = 1 (base horizontale).
//  Vérification (approche 2, NF P 94-261) : V_d ≤ R_k/(γ_R;v·γ_R;d;v), γ_R;v = 1,4 ; γ_R;d;v saisi.
//  Glissement (drainé) : H_d ≤ V_d·tan δ/(γ_R;h·γ_R;d;h), δ = φ' (béton coulé en place), γ_R;h = 1,1.
//  Nappe au niveau de la base : γ' = γ − γ_w (prudent : nappe à la base, q' calculé avec γ au-dessus).
// Unités : kN, m, kPa, degrés.

export const GAMMA_W = 10, GAMMA_RV = 1.4, GAMMA_RH = 1.1;
const rad = x => x * Math.PI / 180;

export function facteursPortance(phiDeg) {
  const t = Math.tan(rad(phiDeg));
  const Nq = Math.exp(Math.PI * t) * Math.tan(rad(45 + phiDeg / 2)) ** 2;
  const Nc = phiDeg > 0 ? (Nq - 1) / t : Math.PI + 2;
  const Ng = 2 * (Nq - 1) * t;
  return { Nq, Nc, Ng };
}

// d = { B, L (m ; filante : L grand), D (encastrement, m), eB, eL (m), V (kN, ELU), H (kN, ELU, selon B),
//   mode: "draine" | "non-draine", phi (°), c (kPa), cu (kPa), gamma (kN/m³), nappe (bool), gammaRdv (modèle) }
export function calculerPortance(d) {
  const { B, L, D, V, mode } = d;
  const eB = d.eB ?? 0, eL = d.eL ?? 0, H = d.H ?? 0, gamma = d.gamma ?? 18, nappe = !!d.nappe;
  const gammaRdv = d.gammaRdv ?? 2.0, gammaRdh = d.gammaRdh ?? 0.9;
  if (![B, L, D, V, eB, eL, H, gamma, gammaRdv].every(Number.isFinite) || B <= 0 || L <= 0 || D < 0 || V <= 0 || H < 0 || gamma <= 0 || gammaRdv <= 0)
    return { erreur: "Vérifiez les données : dimensions, V > 0, H ≥ 0, poids volumique positif." };
  let Bp = B - 2 * Math.abs(eB), Lp = L - 2 * Math.abs(eL);
  if (Bp <= 0 || Lp <= 0) return { erreur: "Excentricité trop forte : surface effective nulle." };
  if (Lp < Bp) [Bp, Lp] = [Lp, Bp];
  const Ap = Bp * Lp, r = Bp / Lp;
  const gp = nappe ? gamma - GAMMA_W : gamma;
  const q = gamma * D;

  let res;
  if (mode === "non-draine") {
    const { cu } = d;
    if (!(cu > 0)) return { erreur: "Cohésion non drainée c_u à renseigner." };
    if (H > Ap * cu) return { erreur: "H > A'·c_u : rupture par glissement en conditions non drainées." };
    const sc = 1 + 0.2 * r, ic = 0.5 * (1 + Math.sqrt(1 - H / (Ap * cu)));
    const termes = { c: (Math.PI + 2) * cu * sc * ic, q, g: 0 };
    const Rk = (termes.c + termes.q) * Ap;
    res = { sc, ic, termes, Rk, glissementRes: Ap * cu / (GAMMA_RH * gammaRdh) };
  } else {
    const { phi } = d, c = d.c ?? 0;
    if (!(phi > 0 && phi < 50) || c < 0) return { erreur: "Angle de frottement φ' entre 0 et 50° et c' ≥ 0 à renseigner." };
    const { Nq, Nc, Ng } = facteursPortance(phi);
    const t = Math.tan(rad(phi));
    const sq = 1 + r * Math.sin(rad(phi)), sg = 1 - 0.3 * r, sc = (sq * Nq - 1) / (Nq - 1);
    const m = (2 + r) / (1 + r);
    const base = 1 - H / (V + Ap * c / t);
    if (base <= 0) return { erreur: "Effort horizontal trop grand : facteur d'inclinaison nul." };
    const iq = base ** m, ig = base ** (m + 1), ic = iq - (1 - iq) / (Nc * t);
    const termes = { c: c * Nc * sc * ic, q: q * Nq * sq * iq, g: 0.5 * gp * Bp * Ng * sg * ig };
    const Rk = (termes.c + termes.q + termes.g) * Ap;
    res = { Nq, Nc, Ng, sq, sg, sc, m, iq, ig, ic, termes, Rk, glissementRes: V * t / (GAMMA_RH * gammaRdh) };
  }
  const Rd = res.Rk / (GAMMA_RV * gammaRdv);

  const verifs = [];
  const ajoute = (cle, nom, sol, res_, unite, ref) => verifs.push({ cle, nom, sol, res: res_, unite, ref, taux: sol / res_ });
  ajoute("portance", "Portance : V_d ≤ R_k/(γ_R;v·γ_R;d;v)", V, Rd, "kN", "EN 1997-1 §6.5.2, annexe D ; NF P 94-261");
  if (H > 0) ajoute("glissement", "Glissement : H_d ≤ R_h;d", H, res.glissementRes, "kN", "EN 1997-1 §6.5.3");
  ajoute("excentricite", "Excentricité e_B ≤ B/3 (cas courant)", Math.abs(eB), B / 3, "m", "EN 1997-1 §6.5.4 (prudent : B/6 pour un sol compressible)");
  const tauxMax = verifs.reduce((mx, v) => Math.max(mx, v.taux), 0);

  return { B, L, D, eB, eL, V, H, mode, gamma, gp, nappe, gammaRdv, gammaRdh, Bp, Lp, Ap, r, q, ...res, Rd,
    qRd: Rd / Ap, verifs, tauxMax, ok: tauxMax <= 1 };
}
