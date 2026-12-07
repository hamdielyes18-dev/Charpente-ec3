// Poinçonnement des dalles sur poteau (NF EN 1992-1-1 §6.4, §9.4.3) : calculs seuls.
//  Contours de contrôle tracés à la distance a du nu (u_1 : a = 2d), poteau rectangulaire (intérieur, de rive, d'angle)
//  ou circulaire (intérieur) ; parties de contour masquées par une trémie située à moins de 6d (tangentes issues du centre
//  du poteau, §6.4.2(3)) ; bord libre supposé au nu du poteau (figure 6.15).
//  v_Ed = β·V_Ed,red/(u_i·d) (6.38) ; v_Rd,c = max(C_Rd,c·k·(100ρ_l·f_ck)^(1/3) ; v_min) + k1·σ_cp (6.47), v_min = 0,035·k^1,5·√f_ck ;
//  au nu : v_Ed,0 = β·V_Ed/(u_0·d) ≤ v_Rd,max = 0,4·ν·f_cd (6.53, EN 1992-1-1/A1:2014 ; 0,5 dans la version 2004) ;
//  armatures (6.52) : A_sw/s_r = (v_Ed − 0,75·v_Rd,c)·u_1/(1,5·f_ywd,ef·sin α), f_ywd,ef = 250 + 0,25d ≤ f_ywd ;
//  contour extérieur u_out,ef = β·V_Ed/(v_Rd,c·d) (6.54) ; dernier cours à 1,5d au plus en deçà ; s_r ≤ 0,75d ;
//  s_t ≤ 1,5d dans u_1 ; A_sw,min·(1,5 sin α + cos α)/(s_r·s_t) ≥ 0,08√f_ck/f_yk (9.11).
// Unités : mm, MPa, kN ; p en kN/m².

import { beton, acier, aireBarres, GAMMA_C } from "./materiaux.js";

// Tableau 6.1 : k selon c1/c2 (poteau rectangulaire intérieur)
const K_BETA = [[0.5, 0.45], [1, 0.6], [2, 0.7], [3, 0.8]];
export function kBeta(r) {
  if (r <= 0.5) return 0.45;
  if (r >= 3) return 0.8;
  for (let i = 1; i < K_BETA.length; i++) {
    const [x0, y0] = K_BETA[i - 1], [x1, y1] = K_BETA[i];
    if (r <= x1) return y0 + (y1 - y0) * (r - x0) / (x1 - x0);
  }
  return 0.8;
}
export const BETA_FORFAIT = { interieur: 1.15, rive: 1.4, angle: 1.5 };

// Morceaux (segments et arcs) du contour à la distance a du poteau, centre du poteau à l'origine.
// Rectangulaire : c1 selon x (perpendiculaire au bord libre pour un poteau de rive), c2 selon y.
// Bord libre de rive : x = −c1/2 ; d'angle : x = −c1/2 et y = −c2/2.
function morceaux(g, a, n = 1000) {
  const pts = [];
  const seg = (x0, y0, x1, y1) => {
    for (let i = 0; i < n; i++) {
      const t0 = i / n, t1 = (i + 1) / n;
      const xa = x0 + (x1 - x0) * t0, ya = y0 + (y1 - y0) * t0, xb = x0 + (x1 - x0) * t1, yb = y0 + (y1 - y0) * t1;
      pts.push({ x: (xa + xb) / 2, y: (ya + yb) / 2, l: Math.hypot(xb - xa, yb - ya) });
    }
  };
  const arc = (cx, cy, R, th0, th1) => {
    for (let i = 0; i < n; i++) {
      const t = th0 + (th1 - th0) * (i + 0.5) / n;
      pts.push({ x: cx + R * Math.cos(t), y: cy + R * Math.sin(t), l: R * Math.abs(th1 - th0) / n });
    }
  };
  if (g.forme === "circulaire") { arc(0, 0, g.D / 2 + a, 0, 2 * Math.PI); return pts; }
  const X = g.c1 / 2, Y = g.c2 / 2, P = Math.PI;
  seg(X + a, -Y, X + a, Y); arc(X, Y, a, 0, P / 2);
  seg(X, Y + a, -X, Y + a); arc(-X, Y, a, P / 2, P);
  seg(-X - a, Y, -X - a, -Y); arc(-X, -Y, a, P, 1.5 * P);
  seg(-X, -Y - a, X, -Y - a); arc(X, -Y, a, 1.5 * P, 2 * P);
  return pts;
}

// La demi-droite issue du centre et passant par P rencontre-t-elle la trémie [x1, x2] × [y1, y2] ?
// (la partie de contour comprise entre les tangentes issues du centre est inefficace, figure 6.14 ; méthode de Liang–Barsky)
function masque(P, t) {
  let u0 = 0, u1 = Infinity;
  const dx = P.x, dy = P.y;
  for (const [p, q] of [[-dx, -t.x1], [dx, t.x2], [-dy, -t.y1], [dy, t.y2]]) {
    if (p === 0) { if (q < 0) return false; continue; }
    const r = q / p;
    if (p < 0) { if (r > u1) return false; if (r > u0) u0 = r; } else { if (r < u0) return false; if (r < u1) u1 = r; }
  }
  return u0 <= u1;
}

// Distance minimale entre le poteau (rectangle ou cercle) et la trémie (rectangle)
function distanceTremie(g, t) {
  if (g.forme === "circulaire") {
    const cx = Math.max(t.x1, Math.min(0, t.x2)), cy = Math.max(t.y1, Math.min(0, t.y2));
    return Math.max(0, Math.hypot(cx, cy) - g.D / 2);
  }
  const dx = Math.max(0, t.x1 - g.c1 / 2, -g.c1 / 2 - t.x2), dy = Math.max(0, t.y1 - g.c2 / 2, -g.c2 / 2 - t.y2);
  return Math.hypot(dx, dy);
}

// Longueur du contour à la distance a (bords libres et trémie déduits) et aire intérieure (bords libres déduits)
export function contour(g, a, tremie = null) {
  const pts = morceaux(g, a);
  let u = 0;
  for (const p of pts) {
    if (g.position !== "interieur" && p.x < -g.c1 / 2 - 1e-9) continue;
    if (g.position === "angle" && p.y < -g.c2 / 2 - 1e-9) continue;
    if (tremie && masque(p, tremie)) continue;
    u += p.l;
  }
  let A;
  if (g.forme === "circulaire") A = Math.PI * (g.D / 2 + a) ** 2;
  else {
    const { c1, c2 } = g, P = Math.PI;
    A = g.position === "interieur" ? c1 * c2 + 2 * a * (c1 + c2) + P * a * a
      : g.position === "rive" ? c1 * c2 + 2 * a * c1 + a * c2 + P * a * a / 2
        : c1 * c2 + a * (c1 + c2) + P * a * a / 4;
  }
  return { u, A };
}

// Périmètre au nu u_0 (§6.4.5(3))
export function perimetreU0(g, d) {
  if (g.forme === "circulaire") return Math.PI * g.D;
  if (g.position === "interieur") return 2 * (g.c1 + g.c2);
  if (g.position === "rive") return g.c2 + Math.min(3 * d, 2 * g.c1);
  return Math.min(3 * d, g.c1 + g.c2);
}

// d = { forme: "rectangulaire" | "circulaire", position: "interieur" | "rive" | "angle", c1, c2, D (mm), h, dx, dy (mm),
//   Asx, Asy (mm²/m, aciers tendus traversant la zone du poteau), fck, fyk, VEd (kN), p (kN/m², charge ELU déduite
//   à l'intérieur des contours, 0 par défaut), betaMode: "forfait" | "saisi" | "calcul", beta, MEd (kN·m, betaMode calcul),
//   sigmaCp (MPa), coefMax (0,4 ou 0,5), kmax (1,5 recommandé ; 2,5 à confirmer pour l'AN), phiW (mm), brins (1 épingle, 2 étrier), tremie: null | { x1, x2, y1, y2 } (mm) }
export function calculerPoinconnement(d) {
  const forme = d.forme === "circulaire" ? "circulaire" : "rectangulaire";
  const position = forme === "circulaire" ? "interieur" : (d.position ?? "interieur");
  if (!(position in BETA_FORFAIT)) return { erreur: "Position du poteau inconnue." };
  const g = forme === "circulaire" ? { forme, position, D: d.D } : { forme, position, c1: d.c1, c2: d.c2 };
  const { h, dx, dy, Asx, Asy, fck, VEd } = d;
  const fyk = d.fyk ?? 500, p = d.p ?? 0, sigmaCp = d.sigmaCp ?? 0, coefMax = d.coefMax ?? 0.4, kmax = d.kmax ?? 1.5;
  const dims = forme === "circulaire" ? [d.D] : [d.c1, d.c2];
  if (![...dims, h, dx, dy, Asx, Asy, fck, VEd, p, sigmaCp].every(Number.isFinite) || dims.some(v => v <= 0)
    || h <= 0 || dx <= 0 || dy <= 0 || dx > h || dy > h || Asx < 0 || Asy < 0 || VEd <= 0 || p < 0)
    return { erreur: "Vérifiez les données : dimensions et hauteurs utiles positives (d ≤ h), aciers ≥ 0, V_Ed > 0, p ≥ 0." };
  if (fck < 12 || fck > 50) return { erreur: "Classe de béton traitée : C12/15 à C50/60." };

  const bet = beton(fck), ac = acier(fyk);
  const dm = (dx + dy) / 2;
  const nu = 0.6 * (1 - fck / 250);

  // Trémie : prise en compte si elle est à moins de 6d du nu
  let tremie = null, distT = null;
  if (d.tremie) {
    const t = d.tremie;
    if (![t.x1, t.x2, t.y1, t.y2].every(Number.isFinite) || t.x2 <= t.x1 || t.y2 <= t.y1)
      return { erreur: "Trémie : bornes x₁ < x₂ et y₁ < y₂ à renseigner." };
    distT = distanceTremie(g, t);
    if (distT <= 0) return { erreur: "La trémie empiète sur le poteau." };
    if (distT <= 6 * dm) tremie = t;
  }

  // β (§6.4.3)
  let beta, betaDet = null;
  if (d.betaMode === "saisi") beta = d.beta;
  else if (d.betaMode === "calcul") {
    if (position !== "interieur") return { erreur: "β calculé : poteau intérieur seulement (sinon β forfaitaire ou saisi)." };
    const M = Math.abs(d.MEd ?? 0) * 1e3;                         // kN·mm
    const e = M / VEd;                                             // mm
    if (forme === "circulaire") { beta = 1 + 0.6 * Math.PI * e / (d.D + 4 * dm); betaDet = { e }; }
    else {
      const { c1, c2 } = g, k = kBeta(c1 / c2);
      const W1 = c1 * c1 / 2 + c1 * c2 + 4 * c2 * dm + 16 * dm * dm + 2 * Math.PI * dm * c1;
      const u1b = 2 * (c1 + c2) + 4 * Math.PI * dm;
      beta = 1 + k * e * u1b / W1; betaDet = { e, k, W1 };
    }
  } else beta = BETA_FORFAIT[position];
  if (!Number.isFinite(beta) || beta < 1) return { erreur: "β doit être au moins égal à 1." };

  // Résistance du béton seul (6.47)
  const k = Math.min(1 + Math.sqrt(200 / dm), 2);
  const rhox = Asx / (1000 * dx), rhoy = Asy / (1000 * dy);
  const rhoL = Math.min(0.02, Math.sqrt(rhox * rhoy));
  const vc = 0.18 / GAMMA_C * k * (100 * rhoL * fck) ** (1 / 3);
  const vmin = 0.035 * k ** 1.5 * Math.sqrt(fck);
  const vRdc = Math.max(vc, vmin) + 0.1 * sigmaCp;

  // Au nu du poteau
  const u0 = perimetreU0(g, dm) - (tremie ? contour(g, 0).u - contour(g, 0, tremie).u : 0);
  const vEd0 = beta * VEd * 1e3 / (u0 * dm);
  const vRdMax = coefMax * nu * bet.fcd;

  // Contour de référence u1 (a = 2d)
  const c1 = contour(g, 2 * dm, tremie);
  const red = a => Math.max(0, VEd - p * contour(g, a).A / 1e6);   // kN
  const VEd1 = red(2 * dm);
  const vEd = beta * VEd1 * 1e3 / (c1.u * dm);
  const arme = vEd > vRdc;

  // Contour extérieur : plus petite distance a ≥ 2d telle que v_Ed(a) = β·V_Ed,red(a)/(u(a)·d) ≤ v_Rd,c
  const vA = a => beta * red(a) * 1e3 / (contour(g, a, tremie).u * dm);
  let aOut = 2 * dm;
  if (arme) {
    let lo = 2 * dm, hi = 4 * dm;
    while (vA(hi) > vRdc && hi < 100 * dm) hi *= 1.5;
    for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; if (vA(m) > vRdc) lo = m; else hi = m; }
    aOut = hi;
  }
  const cOut = contour(g, aOut, tremie);

  // Armatures de poinçonnement (6.52), cadres verticaux (α = 90°)
  let armatures = null;
  if (arme) {
    const fywdef = Math.min(250 + 0.25 * dm, ac.fyd);
    const AswSr = (vEd - 0.75 * vRdc) * c1.u / (1.5 * fywdef);      // mm²/mm (par cours, ramené au mètre radial)
    const sr = Math.floor(0.75 * dm / 5) * 5;
    const s0 = Math.floor(0.5 * dm / 5) * 5;                        // premier cours (0,3d à 0,5d)
    const AswCours = AswSr * sr;                                     // mm² par cours
    const phiW = d.phiW ?? 8, brins = d.brins ?? 1;
    const Aleg = aireBarres(brins, phiW);
    // nombre d'armatures par cours : section, et s_t ≤ 1,5d mesuré sur u1
    const nSection = Math.ceil(AswCours / Aleg - 1e-9);
    const nEsp = Math.ceil(c1.u / (1.5 * dm * brins) - 1e-9);
    const nParCours = Math.max(nSection, nEsp);
    const st = c1.u / (nParCours * brins);
    const AswMinLeg = 0.08 * Math.sqrt(fck) / fyk * sr * st / 1.5;  // (9.11), une branche, α = 90°
    const legOk = aireBarres(1, phiW) >= AswMinLeg;
    const dernier = aOut - 1.5 * dm;                                 // le dernier cours doit être au moins à cette distance du nu
    const nCours = Math.max(2, Math.ceil(Math.max(0, dernier - s0) / sr - 1e-9) + 1);
    armatures = { fywdef, AswSr, sr, s0, AswCours, phiW, brins, Aleg, nSection, nEsp, nParCours, st, AswMinLeg, legOk,
      dernier, nCours, distDernier: s0 + (nCours - 1) * sr, total: nCours * nParCours, AswProv: nParCours * Aleg };
  }

  // Vérifications
  const verifs = [];
  const ajoute = (cle, nom, sol, res, unite, ref) => verifs.push({ cle, nom, sol, res, unite, ref, taux: sol / res });
  ajoute("u0", `Compression des bielles au nu du poteau (v_Rd,max = ${String(coefMax).replace(".", ",")}·ν·f_cd)`, vEd0, vRdMax, "MPa", "§6.4.5(3) (6.53)");
  if (!arme) ajoute("u1", "Contour u_1 sans armatures : v_Ed ≤ v_Rd,c", vEd, vRdc, "MPa", "§6.4.4 (6.47)");
  else {
    ajoute("kmax", `Contour u_1 avec armatures : v_Ed ≤ k_max·v_Rd,c (k_max = ${String(kmax).replace(".", ",")})`, vEd, kmax * vRdc, "MPa", "§6.4.5, A1:2014");
    const vRdcs = 0.75 * vRdc + 1.5 * dm / armatures.sr * armatures.AswProv * armatures.fywdef / (c1.u * dm);
    armatures.vRdcs = vRdcs;
    ajoute("ucs", "Contour u_1 : v_Ed ≤ v_Rd,cs (armatures mises en place)", vEd, vRdcs, "MPa", "§6.4.5(1) (6.52)");
    ajoute("asmin", "Section minimale d'une branche A_sw,min", armatures.AswMinLeg, aireBarres(1, armatures.phiW), "mm²", "§9.4.3(2) (9.11)");
  }
  const tauxMax = verifs.reduce((m, v) => Math.max(m, v.taux), 0);

  return {
    forme, position, ...g, h, dx, dy, dm, Asx, Asy, fck, fyk, VEd, p, sigmaCp, coefMax, kmax, bet, ac, nu, beta, betaDet,
    k, rhox, rhoy, rhoL, vc, vmin, vRdc, u0, vEd0, vRdMax, u1: c1.u, A1: c1.A, VEd1, vEd, arme, aOut, uOut: cOut.u,
    tremie, distT, tremieIgnoree: d.tremie && !tremie, armatures, verifs, tauxMax, ok: tauxMax <= 1,
  };
}
