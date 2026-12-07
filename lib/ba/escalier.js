// Escalier droit en béton armé porteur dans le sens de la volée (paillasse et paliers), sur deux appuis simples
// (NF EN 1992-1-1, AN française) : calculs seuls.
//  Géométrie : n contremarches de hauteur h_m = H/n, n − 1 girons g ; projection horizontale de la volée l_v = (n − 1)·g ;
//   inclinaison α = arctan(h_m/g) ; formule de Blondel 2h_m + g entre 600 et 650 mm (règle de confort).
//  Charges par m² de projection horizontale : paillasse 25·e/cos α + marches 25·h_m/2 + revêtement·(1 + h_m/g) ;
//   palier 25·e_p + revêtement.
//  Poutre isostatique de portée L = l_1 + l_v + l_2 sous charges réparties par morceaux : M(x), V(x) exacts.
//  Aciers (§6.1, §9.3.1.1), répartition ≥ 20 % (§9.3.1.1(2)), chapeaux ≥ 15 % du moment maximal (§9.3.1.2(2)),
//  effort tranchant sans armatures (§6.2.2, v_min AN dalles), élancement limite (§7.4.2, K = 1).
// Unités : m pour les longueurs de l'escalier, mm pour les épaisseurs, kN et kN/m².

import { beton, acier, POIDS_BA, GAMMA_C } from "./materiaux.js";
import { dimensionnerFlexion } from "./section.js";
import { elancementLimite, espacement } from "./dalle.js";

export const GAMMA_G = 1.35, GAMMA_Q = 1.5;

// Poutre sur deux appuis, charges par morceaux [{ a, b, w }] (de a à b, kN/m) : réactions et M, V en x
export function poutreMorceaux(L, morceaux) {
  const W = morceaux.reduce((s, m) => s + m.w * (m.b - m.a), 0);
  const MA = morceaux.reduce((s, m) => s + m.w * (m.b - m.a) * (m.a + m.b) / 2, 0);   // moment par rapport à A
  const RB = MA / L, RA = W - RB;
  const charge = x => morceaux.reduce((s, m) => s + m.w * Math.max(0, Math.min(x, m.b) - m.a), 0);
  const momentCharge = x => morceaux.reduce((s, m) => {
    const l = Math.max(0, Math.min(x, m.b) - m.a);
    return s + m.w * l * (x - m.a - l / 2);
  }, 0);
  const V = x => RA - charge(x), M = x => RA * x - momentCharge(x);
  // moment maximal : point où V s'annule (V décroissant)
  let lo = 0, hi = L;
  for (let i = 0; i < 80; i++) { const m = (lo + hi) / 2; if (V(m) > 0) lo = m; else hi = m; }
  const xMax = (lo + hi) / 2;
  return { RA, RB, W, V, M, xMax, Mmax: M(xMax) };
}

// d = { H (m), n (contremarches), g (giron, mm), l1, l2 (paliers bas et haut, m), e (épaisseur de paillasse, mm),
//   ep (épaisseur des paliers, mm), rev (kN/m²), q (kN/m²), fck, fyk, c (mm), phi (mm), phiR (mm, répartition) }
export function calculerEscalier(d) {
  const { H, n, g, e, fck, c, phi } = d;
  const l1 = d.l1 ?? 0, l2 = d.l2 ?? 0, ep = d.ep ?? e, rev = d.rev ?? 0, q = d.q ?? 0, fyk = d.fyk ?? 500, phiR = d.phiR ?? 8;
  if (![H, n, g, e, ep, l1, l2, rev, q, fck, c, phi].every(Number.isFinite) || H <= 0 || n < 2 || !Number.isInteger(n) || g <= 0
    || e <= 0 || ep <= 0 || l1 < 0 || l2 < 0 || rev < 0 || q < 0 || c <= 0 || phi <= 0)
    return { erreur: "Vérifiez les données : hauteur, giron, épaisseurs et charges positives ; au moins 2 contremarches." };
  if (fck < 12 || fck > 50) return { erreur: "Classe de béton traitée : C12/15 à C50/60." };

  const hm = H * 1000 / n;                                    // mm
  const lv = (n - 1) * g / 1000;                               // m
  const alpha = Math.atan(hm / g), cosA = Math.cos(alpha);
  const blondel = 2 * hm + g;
  const L = l1 + lv + l2;

  // Charges permanentes et variables (kN/m² de projection horizontale)
  const gPaillasse = POIDS_BA * e / 1000 / cosA, gMarches = POIDS_BA * hm / 1000 / 2, gRevV = rev * (1 + hm / g);
  const Gv = gPaillasse + gMarches + gRevV, Gp = POIDS_BA * ep / 1000 + rev;
  const morceaux = w => [
    ...(l1 > 0 ? [{ a: 0, b: l1, w: w(Gp) }] : []),
    { a: l1, b: l1 + lv, w: w(Gv) },
    ...(l2 > 0 ? [{ a: l1 + lv, b: L, w: w(Gp) }] : []),
  ];
  const elu = poutreMorceaux(L, morceaux(G => GAMMA_G * G + GAMMA_Q * q));
  const qp = poutreMorceaux(L, morceaux(G => G + 0.3 * q));   // ψ2 = 0,3 (habitation, bureaux)

  // Section : épaisseur la plus faible (paillasse ou palier), hauteur utile d'un lit
  const bet = beton(fck), ac = acier(fyk);
  const hMin = Math.min(e, ep), dU = hMin - c - phi / 2;
  if (dU <= 0) return { erreur: "Épaisseur insuffisante pour l'enrobage." };
  const AsMin = Math.max(0.26 * bet.fctm / fyk, 0.0013) * 1000 * dU;
  const f = dimensionnerFlexion(elu.Mmax * 1e6, 1000, dU, 0, bet, ac);
  if (f.double) return { erreur: "Épaisseur insuffisante : aciers comprimés nécessaires (μ > μ_lim)." };
  const sMaxP = Math.min(3 * hMin, 400), sMaxS = Math.min(3.5 * hMin, 450);
  const AsReq = Math.max(f.As, AsMin);
  const princ = { As: f.As, AsReq, ...espacement(AsReq, phi, sMaxP) };
  const AsR = 0.2 * princ.AsProv;
  const repart = { AsReq: AsR, ...espacement(AsR, phiR, sMaxS) };
  const Mchap = 0.15 * elu.Mmax;
  const fc = dimensionnerFlexion(Mchap * 1e6, 1000, dU, 0, bet, ac);
  const chapeau = { M: Mchap, AsReq: fc.As, ...espacement(Math.max(fc.As, 1e-9), phi, sMaxP) };

  // Effort tranchant (dalle sans armatures d'effort tranchant)
  const VEd = Math.max(elu.RA, elu.RB);
  const k = Math.min(1 + Math.sqrt(200 / dU), 2);
  const rhoL = Math.min(0.02, princ.AsProv / (1000 * dU));
  const vmin = 0.34 / GAMMA_C * Math.sqrt(fck);
  const VRdc = Math.max(0.18 / GAMMA_C * k * (100 * rhoL * fck) ** (1 / 3), vmin) * 1000 * dU / 1e3;

  // Flèche : élancement limite, portée horizontale totale (prudent : la volée inclinée est plus raide)
  const rho = Math.max(AsReq / (1000 * dU), Math.sqrt(fck) * 1e-3);
  const facteurAcier = Math.min(1.5, (500 / fyk) * (princ.AsProv / AsReq));
  const facteurPortee = L > 7 ? 7 / L : 1;
  const Ld = elancementLimite(rho, fck, 1, facteurAcier) * facteurPortee;
  const LdReel = L * 1000 / dU;

  const verifs = [];
  const ajoute = (cle, nom, sol, res, unite, ref) => verifs.push({ cle, nom, sol, res, unite, ref, taux: sol / res });
  ajoute("mu", "Moment réduit μ ≤ μ_lim (pas d'aciers comprimés)", f.mu, f.lim.mu, "", "§6.1");
  ajoute("v", "Effort tranchant sans armatures : V_Ed ≤ V_Rd,c", VEd, VRdc, "kN/m", "§6.2.2 (6.2)");
  ajoute("fleche", "Flèche : élancement L/d", LdReel, Ld, "", "§7.4.2 (7.16)");
  ajoute("blondel-max", "Confort : 2h + g ≤ 650 mm (Blondel)", blondel, 650, "mm", "règle de l'art");
  ajoute("blondel-min", "Confort : 2h + g ≥ 600 mm (Blondel)", 600, blondel, "mm", "règle de l'art");
  const tauxMax = verifs.reduce((m, v) => Math.max(m, v.taux), 0);

  return {
    H, n, g, hm, lv, l1, l2, L, alpha, blondel, e, ep, rev, q, fck, fyk, c, phi, phiR,
    gPaillasse, gMarches, gRevV, Gv, Gp, elu, qp, bet, ac, hMin, dU, AsMin, f, princ, repart, chapeau,
    VEd, k, rhoL, vmin, VRdc, rho, facteurAcier, Ld, LdReel, verifs, tauxMax, ok: tauxMax <= 1,
  };
}

