// Pied de poteau articulé pour profilé en I ou en H : platine sur massif en béton, tiges d'ancrage
// (NF EN 1993-1-8 §6.2.5, §6.2.6.11, §6.2.2 ; NF EN 1992-1-1 pour f_cd) : calculs seuls.
//  Compression : méthode du tronçon en T équivalent. f_jd = β_j·k_j·f_cd (β_j = 2/3 pour un calage de qualité
//   courante, k_j = √(A_c1/A_c0) ≤ 3 selon le massif, f_cd = f_ck/γ_c avec α_cc = 1) ;
//   largeur d'appui additionnelle c = t_p·√(f_y/(3·f_jd·γ_M0)) (6.5) ; aire efficace = empreinte du profilé élargie de c
//   de chaque côté, limitée à la platine (calcul par quadrillage) ; N_c,Rd = A_eff·f_jd.
//  Soulèvement : tiges de part et d'autre de l'âme, sur l'axe perpendiculaire à l'âme, à la distance s/2 de l'axe ;
//   tronçon en T de la platine fléchie autour de l'âme : m = s/2 − t_w/2 − 0,8·a_w·√2 ; l_eff = min(n_c·2πm ; 2πm + 2p ;
//   h − 2t_f) pour n_c tiges d'un côté (entraxe p) ; modes 1-2 sans effet de levier (§6.2.6.11(3), platine sur béton) :
//   F_T,1-2 = 2·M_pl,Rd/m, M_pl,Rd = 0,25·l_eff·t_p²·f_y/γ_M0 ; mode 3 : n_c·F_t,Rd ; âme tendue l_eff·t_w·f_y/γ_M0.
//  Effort tranchant (§6.2.2(6) à (8)) : frottement F_f,Rd = C_f,d·N_c,Ed (C_f,d = 0,20) + n·F_vb,Rd,
//   F_vb,Rd = α_bc·f_ub·A_s/γ_M2, α_bc = 0,44 − 0,0003·f_yb ; avec soulèvement : pas de frottement et interaction
//   F_v/F_vb,Rd + F_t/(1,4·F_t,Rd) ≤ 1 (tableau 3.4).
//  Soudures d'angle profilé – platine (§4.5.3.3, méthode simplifiée) : f_vw,d = f_u/(√3·β_w·γ_M2) ;
//   soulèvement réparti sur tout le cordon, tranchant repris par les cordons de l'âme.
//  Ancrage des tiges dans le béton (NF EN 1992-4 §7.2.1.4), si la profondeur effective h_ef est donnée : rupture par cône
//   de béton du groupe tendu, N_Rk,c = N⁰_Rk,c·(A_c,N/A⁰_c,N)·ψ_s,N·ψ_re,N·ψ_ec,N·ψ_M,N, N⁰_Rk,c = k₁·√f_ck·h_ef^1,5,
//   k₁ = 8,9 (béton fissuré, scellement à la coulée), s_cr,N = 3h_ef, c_cr,N = 1,5h_ef, ψ_ec,N = ψ_M,N = 1 (prudent),
//   γ_Mc = 1,5. Valable pour des tiges à tête (plaque ou écrou d'ancrage) ; l'arrachement des tiges à crosse et la
//   bêche ne sont pas traités.
// Unités : mm, MPa, kN.

import { PROFILS } from "./profils.js";
import { GM0, GM2, FU } from "./commun.js";

export const TIGES = { 16: 157, 20: 245, 24: 353, 27: 459, 30: 561, 36: 817 };   // A_s (mm²)
export const CLASSES_TIGES = { "4.6": [400, 240], "5.6": [500, 300], "8.8": [800, 640], "S235": [360, 235], "S355": [510, 355] };   // tiges S355 : f_u du tableau 3.1 (d ≤ 40 mm)   // f_ub, f_yb
const BETA_W = { 235: 0.8, 275: 0.85, 355: 0.9 };

// Aire de l'empreinte du profilé élargie de c, limitée à la platine (quadrillage de pas h_g)
export function aireEfficace(p, c, bp, lp, hg = 1) {
  const X0 = -bp / 2, Y0 = -lp / 2, nx = Math.ceil(bp / hg), ny = Math.ceil(lp / hg);
  const rects = [
    [-p.b / 2 - c, p.b / 2 + c, p.h / 2 - p.tf - c, p.h / 2 + c],     // semelle haute
    [-p.b / 2 - c, p.b / 2 + c, -p.h / 2 - c, -p.h / 2 + p.tf + c],   // semelle basse
    [-p.tw / 2 - c, p.tw / 2 + c, -p.h / 2, p.h / 2],                 // âme
  ];
  let n = 0;
  for (let i = 0; i < nx; i++) {
    const x = X0 + (i + 0.5) * hg;
    for (let j = 0; j < ny; j++) {
      const y = Y0 + (j + 0.5) * hg;
      if (rects.some(([a, b, cc, dd]) => x >= a && x <= b && y >= cc && y <= dd)) n++;
    }
  }
  return n * hg * hg;
}

// x = { profil, fy (platine et profilé), NcEd (compression max, kN), NtEd (soulèvement, kN, ≥ 0), VEd (kN),
//   NcV (compression concomitante au tranchant, kN, ≥ 0), bp, lp, tp (platine, mm ; lp selon h), fck, kj,
//   nTiges (2 ou 4), dT, classeT, s (entraxe des deux files de tiges, mm), pT (entraxe dans une file, mm), aw (gorge, mm) }
export function calculerPiedPoteau(x) {
  const p = PROFILS.find(q => q.n === x.profil);
  if (!p || p.t === "UPN") return { erreur: "Profilé en I ou en H uniquement." };
  const { fy, NcEd, NtEd, VEd, bp, lp, tp, fck, s, aw } = x;
  const kj = x.kj ?? 1, NcV = x.NcV ?? 0, nT = x.nTiges ?? 2, pT = x.pT ?? 0, hef = x.hef ?? 0, cBord = x.cBord ?? Infinity;
  const As = TIGES[x.dT], cl = CLASSES_TIGES[x.classeT];
  if (!As || !cl) return { erreur: "Diamètre ou classe de tige inconnu." };
  if (![fy, NcEd, NtEd, VEd, NcV, bp, lp, tp, fck, kj, s, aw].every(Number.isFinite) || NcEd < 0 || NtEd < 0 || VEd < 0 || NcV < 0 || tp <= 0 || aw <= 0)
    return { erreur: "Vérifiez les données : efforts ≥ 0, épaisseurs positives." };
  if (bp < p.b || lp < p.h) return { erreur: "La platine doit déborder du profilé (b_p ≥ b et l_p ≥ h)." };
  if (kj < 1 || kj > 3) return { erreur: "Coefficient de concentration k_j entre 1 et 3." };
  if (![2, 4].includes(nT)) return { erreur: "2 ou 4 tiges." };
  const d = x.dT, d0 = d + (d <= 24 ? 2 : 3);
  if (s / 2 - p.tw / 2 - 0.8 * aw * Math.SQRT2 < d0 / 2 + 5) return { erreur: "Tiges trop proches de l'âme (s/2 trop faible pour la soudure et le trou)." };
  if (s / 2 + d0 / 2 > p.b / 2 - 5) return { erreur: "Tiges à placer entre les semelles (s/2 + d0/2 ≤ b/2 − 5 mm) : le modèle de platine fléchie autour de l'âme ne couvre pas les tiges extérieures." };
  if (nT === 4 && (pT < 2.2 * d0 || pT > p.h - 2 * p.tf - 2 * p.r)) return { erreur: "Entraxe p des tiges d'une même file entre 2,2·d0 et la hauteur droite de l'âme." };
  const [fub, fyb] = cl, fuP = FU[fy] ?? 360, bw = BETA_W[fy] ?? 0.8;

  // Compression
  const fcd = fck / 1.5, fjd = 2 / 3 * kj * fcd;
  const c = tp * Math.sqrt(fy / (3 * fjd * GM0));
  const Aeff = aireEfficace(p, c, bp, lp, 1);
  const NcRd = Aeff * fjd / 1e3;

  // Soulèvement
  const nc = nT / 2;                                                      // tiges de chaque côté de l'âme
  const m = s / 2 - p.tw / 2 - 0.8 * aw * Math.SQRT2;
  const hLibre = p.h - 2 * p.tf;
  const leff = Math.min(nc * 2 * Math.PI * m, nc === 2 ? 2 * Math.PI * m + 2 * pT : Infinity, hLibre);
  const Mpl = 0.25 * leff * tp * tp * fy / GM0;                           // N·mm
  const FT12 = 2 * Mpl / m / 1e3;                                         // kN, par côté
  const FtRd = 0.9 * fub * As / GM2 / 1e3;                                // kN, par tige
  const FT3 = nc * FtRd;
  const Fwt = leff * p.tw * fy / GM0 / 1e3;                               // âme tendue, par côté
  const NtRd = 2 * Math.min(FT12, FT3, Fwt);

  // Cône de béton du groupe de tiges tendues (EN 1992-4 §7.2.1.4)
  let cone = null;
  if (hef > 0) {
    const scr = 3 * hef, ccr = 1.5 * hef, cmin = Math.min(cBord, ccr);
    const N0 = 8.9 * Math.sqrt(fck) * hef ** 1.5 / 1e3;                     // kN, une tige isolée
    const ax = Math.min(s, scr) + 2 * cmin, ay = (nT === 4 ? Math.min(pT, scr) : 0) + 2 * cmin;
    const Ac = ax * ay, A0 = scr * scr;
    const psiS = Math.min(0.7 + 0.3 * Math.min(cBord, ccr) / ccr, 1), psiRe = Math.min(0.5 + hef / 200, 1);
    const NRk = N0 * Ac / A0 * psiS * psiRe;
    cone = { hef, cBord, scr, ccr, N0, Ac, A0, psiS, psiRe, NRk, NRd: NRk / 1.5 };
  }

  // Tranchant
  const abc = 0.44 - 0.0003 * fyb;
  const FvbRd = abc * fub * As / GM2 / 1e3;
  const FfRd = NtEd > 0 ? 0 : 0.2 * NcV;
  const VRd = FfRd + nT * FvbRd;
  const interaction = NtEd > 0 ? VEd / nT / FvbRd + NtEd / nT / (1.4 * FtRd) : null;

  // Soudures
  const fvw = fuP / (Math.sqrt(3) * bw * GM2);                            // MPa
  const Lw = 2 * (2 * p.b - p.tw) + 2 * (p.h - 2 * p.tf - 2 * p.r);       // longueur totale de cordons
  const Lame = 2 * (p.h - 2 * p.tf - 2 * p.r);
  const tauW = Math.hypot(NtEd * 1e3 / (aw * Lw), VEd * 1e3 / (aw * Lame));

  const verifs = [];
  const ajoute = (cle, nom, sol, res, unite, ref) => verifs.push({ cle, nom, sol, res, unite, ref, taux: sol / res });
  ajoute("nc", "Compression : N_c,Ed ≤ N_c,Rd = A_eff·f_jd", NcEd, NcRd, "kN", "EN 1993-1-8 §6.2.5, §6.2.6.9");
  if (NtEd > 0) ajoute("nt", "Soulèvement : N_t,Ed ≤ N_t,Rd (platine, tiges, âme)", NtEd, NtRd, "kN", "§6.2.6.11, §6.2.4");
  if (NtEd > 0 && cone) ajoute("cone", "Cône de béton du groupe tendu : N_t,Ed ≤ N_Rk,c/γ_Mc", NtEd, cone.NRd, "kN", "EN 1992-4 §7.2.1.4");
  ajoute("v", "Tranchant : V_Ed ≤ F_f,Rd + n·F_vb,Rd", VEd, VRd, "kN", "§6.2.2(6) à (8)");
  if (interaction !== null) ajoute("vt", "Tiges : interaction cisaillement – traction", interaction, 1, "", "tableau 3.4");
  ajoute("w", "Soudures profilé – platine", tauW, fvw, "MPa", "§4.5.3.3");
  const tauxMax = Math.max(...verifs.map(v => v.taux));
  return { p, fy, NcEd, NtEd, VEd, NcV, bp, lp, tp, fck, kj, nT, d, d0, As, fub, fyb, classeT: x.classeT, s, pT, aw, fcd, fjd, c, Aeff, NcRd,
    nc, m, hLibre, leff, Mpl, FT12, FtRd, FT3, Fwt, NtRd, abc, FvbRd, FfRd, VRd, interaction, fvw, bw, fuP, Lw, Lame, tauW, cone, verifs, tauxMax, ok: tauxMax <= 1 };
}
