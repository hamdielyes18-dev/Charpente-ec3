// Dalle pleine rectangulaire en béton armé (NF EN 1992-1-1, AN française) : calculs seuls, sans affichage.
// Moments de référence : dalle sur appuis simples ; deux sens (α = lx/ly ≥ 0,4) par la solution de Navier
// (série double exacte, ν = 0 à l'ELU) ; un sens par la poutre-bande M0 = p·lx²/8. Continuité des bords par la
// méthode forfaitaire française : M_appui = 0,5·M0 sur un bord continu ou encastré, M_travée = 1,25·M0 − (Mw + Me)/2
// (≤ M0). Aciers par mètre (dimensionnerFlexion), effort tranchant sans armatures (§6.2.2), flèche par le
// rapport portée/hauteur utile (§7.4.2, éq. 7.16), poinçonnement sous charge localisée (§6.4).
// Unités : m, kN/m², kN ; section en mm.

import { beton, acier, aireBarres, POIDS_BA, GAMMA_C } from "./materiaux.js";
import { dimensionnerFlexion } from "./section.js";
import { calculerPoinconnement } from "./poinconnement.js";

export const GAMMA_G = 1.35, GAMMA_Q = 1.5;
export const BORDS = { appui: "Appui simple", continu: "Continu ou encastré" };

// Moments au centre d'une plaque rectangulaire a × b (a = petit côté, sens x) simplement appuyée sur ses quatre
// bords, charge uniforme q : série de Navier (m, n impairs). Renvoie mx, my en q·a² (coefficients), et la flèche
// w en q·a⁴/D.
export function navier(a, b, nu, nmax = 199) {
  let mx = 0, my = 0, w = 0;
  for (let m = 1; m <= nmax; m += 2) for (let n = 1; n <= nmax; n += 2) {
    const s = ((m - 1) / 2 + (n - 1) / 2) % 2 === 0 ? 1 : -1;      // sin(mπ/2)·sin(nπ/2)
    const A = m * m / (a * a) + n * n / (b * b);
    const base = s / (m * n * A * A);
    mx += base * (m * m / (a * a) + nu * n * n / (b * b));
    my += base * (nu * m * m / (a * a) + n * n / (b * b));
    w += base;
  }
  const k = 16 / Math.PI ** 4;
  return { mx: k * mx / (a * a), my: k * my / (a * a), w: k * w / Math.PI ** 2 / a ** 4 };
}

// Moments de travée et d'appui d'une direction : M0 (référence sur appuis simples), bords "appui" | "continu"
export function continuite(M0, bord1, bord2) {
  const Ma = t => (t === "continu" ? 0.5 * M0 : 0);
  const Mw = Ma(bord1), Me = Ma(bord2);
  const Mt = Math.min(M0, 1.25 * M0 - (Mw + Me) / 2);
  return { M0, Mw, Me, Mt };
}

// Élancement limite L/d (§7.4.2, éq. 7.16a/b), ρ' = 0. K : 1,0 appuis simples ; 1,3 une rive continue ; 1,5 deux.
export function elancementLimite(rho, fck, K, facteurAcier = 1) {
  const r0 = Math.sqrt(fck) * 1e-3, rf = Math.sqrt(fck);
  const base = rho <= r0
    ? 11 + 1.5 * rf * r0 / rho + 3.2 * rf * (r0 / rho - 1) ** 1.5
    : 11 + 1.5 * rf * r0 / rho;
  return K * base * facteurAcier;
}

// Choix d'un espacement de barres φ pour une section As (mm²/m) : multiple de 5 mm, ≤ sMax
export function espacement(As, phi, sMax) {
  const s = Math.floor(Math.min(1000 * aireBarres(1, phi) / As, sMax) / 5) * 5;
  return { s, AsProv: 1000 * aireBarres(1, phi) / s };
}

// d = { lx, ly (m), h (mm), bords: { x0, x1, y0, y1 } (x0, x1 : bords perpendiculaires à x, appuis de la portée lx),
//   g (kN/m², hors poids propre), q, poidsPropre, fck, fyk, c (enrobage, mm), phi (mm), unSens (bool, forcé),
//   poinconnement: null | { VEd (kN), c1, c2 (mm), beta } }
export function calculerDalle(d) {
  const { lx: Lx, ly: Ly, h, g, q, fck, c, phi } = d;
  const fyk = d.fyk ?? 500;
  if (![Lx, Ly, h, g, q, fck, c, phi].every(Number.isFinite) || Lx <= 0 || Ly <= 0 || h <= 0 || g < 0 || q < 0 || c <= 0 || phi <= 0)
    return { erreur: "Vérifiez les données (portées, épaisseur, enrobage et charges positives)." };
  if (fck < 12 || fck > 50) return { erreur: "Classe de béton traitée : C12/15 à C50/60." };
  // lx = petite portée : si l'utilisateur saisit lx > ly, on échange les directions (et les bords)
  const echange = Lx > Ly;
  const lx = Math.min(Lx, Ly), ly = Math.max(Lx, Ly);
  const B = d.bords ?? { x0: "appui", x1: "appui", y0: "appui", y1: "appui" };
  const bords = echange ? { x0: B.y0, x1: B.y1, y0: B.x0, y1: B.x1 } : B;
  const bet = beton(fck), ac = acier(fyk);
  const alpha = lx / ly;
  const unSens = !!d.unSens || alpha < 0.4;

  const dx = h - c - phi / 2, dy = dx - phi;                       // lit inférieur dans le sens x (petite portée)
  if (dy <= 0) return { erreur: "Épaisseur insuffisante pour l'enrobage et le diamètre choisis." };

  const gPP = d.poidsPropre === false ? 0 : POIDS_BA * h / 1000;
  const G = g + gPP, pELU = GAMMA_G * G + GAMMA_Q * q, pELS = G + q;

  // Moments de référence (kN·m/m)
  let M0x, M0y, coefs = null;
  if (unSens) { M0x = pELU * lx * lx / 8; M0y = 0; }
  else {
    coefs = navier(lx, ly, 0);
    M0x = coefs.mx * pELU * lx * lx;
    M0y = coefs.my * pELU * lx * lx;
  }
  const X = continuite(M0x, bords.x0, bords.x1);
  const Y = unSens ? { M0: 0, Mw: 0, Me: 0, Mt: 0 } : continuite(M0y, bords.y0, bords.y1);
  if (!unSens) Y.Mt = Math.max(Y.Mt, X.Mt / 4);                    // My,t ≥ Mx,t/4 (usage, aciers de répartition)

  // Aciers par mètre
  const AsMin = dd => Math.max(0.26 * bet.fctm / fyk * 1000 * dd, 0.0013 * 1000 * dd);
  const sMaxP = Math.min(3 * h, 400), sMaxS = Math.min(3.5 * h, 450);   // §9.3.1.1(3), valeurs recommandées
  const nappe = (M, dd, sMax, minimum) => {
    const f = M > 1e-9 ? dimensionnerFlexion(M * 1e6, 1000, dd, 0, bet, ac) : { As: 0, mu: 0, double: false };
    if (f.double) return { erreur: "Épaisseur insuffisante : aciers comprimés nécessaires (μ > μ_lim)." };
    const AsReq = Math.max(f.As, minimum);
    return { M, d: dd, mu: f.mu, As: f.As, AsReq, ...espacement(AsReq, phi, sMax) };
  };
  const travX = nappe(X.Mt, dx, sMaxP, AsMin(dx));
  // Sens y : un sens → aciers de répartition ≥ 20 % des aciers principaux (§9.3.1.1(2))
  const travY = unSens
    ? nappe(0, dy, sMaxS, Math.max(0.2 * travX.AsReq, 0))
    : nappe(Y.Mt, dy, sMaxS, AsMin(dy));
  // Chapeaux sur appuis : bord continu → 0,5·M0 ; appui simple → au moins 15 % du moment de travée (§9.3.1.2(2))
  const chapeau = (Ma, Mt, dd, sMax) => nappe(Math.max(Ma, 0.15 * Mt), dd, sMax, 0);
  const dSup = h - c - phi / 2;
  const app = {
    x0: chapeau(X.Mw, X.Mt, dSup, sMaxP), x1: chapeau(X.Me, X.Mt, dSup, sMaxP),
    y0: unSens ? null : chapeau(Y.Mw, Y.Mt, dSup, sMaxS), y1: unSens ? null : chapeau(Y.Me, Y.Mt, dSup, sMaxS),
  };
  for (const n of [travX, travY, ...Object.values(app)]) if (n?.erreur) return { erreur: n.erreur };

  // Effort tranchant (kN/m) : un sens p·lx/2 (× 1,15 avec un bord continu) ; deux sens : Vx = p·lx/2/(1 + α/2), Vy = p·lx/3
  const contX = [bords.x0, bords.x1].includes("continu");
  const VEd = unSens ? pELU * lx / 2 * (contX ? 1.15 : 1) : Math.max(pELU * lx / 2 / (1 + alpha / 2), pELU * lx / 3) * (contX ? 1.15 : 1);
  const k = Math.min(1 + Math.sqrt(200 / dx), 2);
  const rhoL = Math.min(0.02, travX.AsProv / (1000 * dx));
  const vmin = 0.34 / GAMMA_C * Math.sqrt(fck);                      // AN française : dalles avec redistribution transversale
  const VRdc = Math.max(0.18 / GAMMA_C * k * (100 * rhoL * fck) ** (1 / 3), vmin) * 1000 * dx / 1e3;

  // Flèche : élancement limite (7.16) sur la petite portée, ρ des aciers requis en travée
  const nCont = [bords.x0, bords.x1].filter(t => t === "continu").length;
  const K = [1.0, 1.3, 1.5][nCont];
  // ρ pris au moins égal à ρ0 = √fck·10⁻³ (≈ 0,5 %) : la branche (7.16a) donne des élancements très grands pour les
  // dalles peu armées ; on retient la valeur « béton faiblement sollicité » du tableau 7.4N (choix prudent, à vérifier).
  const rhoReel = travX.AsReq / (1000 * dx);
  const rho = Math.max(rhoReel, Math.sqrt(fck) * 1e-3);
  const facteurAcier = Math.min(1.5, (500 / fyk) * (travX.AsProv / travX.AsReq));   // (7.17), plafonné à 1,5 (AN)
  // §7.4.2(2) : portée > 7 m supportant des cloisons susceptibles d'être endommagées → × 7/l_eff (appliqué par prudence)
  const facteurPortee = lx > 7 ? 7 / lx : 1;
  const Ld = elancementLimite(rho, fck, K, facteurAcier) * facteurPortee;
  const LdReel = lx * 1000 / dx;

  // Prédimensionnement de l'épaisseur (usage courant) et épaisseur minimale constructive
  const hPredim = { pleine: lx * 1000 / (unSens ? (nCont ? 35 : 30) : (nCont ? 45 : 40)), corpsCreux: lx * 1000 / 22.5 };

  // Poinçonnement (§6.4) sous une charge localisée intérieure : même calcul que le module Poinçonnement
  // (calculerPoinconnement), aciers tendus = aciers inférieurs de travée, sans armatures de poinçonnement.
  let poin = null;
  if (d.poinconnement) {
    const { VEd: V, c1, c2, beta } = d.poinconnement;
    if (![V, c1, c2, beta].every(Number.isFinite) || V <= 0 || c1 <= 0 || c2 <= 0 || beta < 1)
      return { erreur: "Poinçonnement : effort, dimensions de la charge et β ≥ 1 à renseigner." };
    const pc = calculerPoinconnement({ forme: "rectangulaire", position: "interieur", c1, c2, h, dx, dy,
      Asx: travX.AsProv, Asy: travY.AsProv, fck, fyk, VEd: V, betaMode: "saisi", beta, coefMax: d.poinconnement.coefMax ?? 0.4 });
    if (pc.erreur) return { erreur: "Poinçonnement : " + pc.erreur };
    poin = { V, c1, c2, beta, deff: pc.dm, u0: pc.u0, u1: pc.u1, k: pc.k, rhoP: pc.rhoL, vminP: pc.vmin, vRdc: pc.vRdc,
      vEd: pc.vEd, nu: pc.nu, vEd0: pc.vEd0, vRdMax: pc.vRdMax, coefMax: pc.coefMax };
  }

  const verifs = [];
  const ajoute = (cle, nom, sol, res, unite, ref) => verifs.push({ cle, nom, sol, res, unite, ref, taux: sol / res });
  ajoute("tranchant", "Effort tranchant sans armatures V_Ed ≤ V_Rd,c", VEd, VRdc, "kN/m", "§6.2.2 (6.2)");
  ajoute("fleche", "Flèche : élancement l_x/d ≤ valeur limite", LdReel, Ld, "", "§7.4.2 (7.16)");
  ajoute("mu", "Aciers comprimés inutiles en travée : μ ≤ μ_lim", travX.mu, 0.372, "", "§6.1");
  ajoute("esp-x", `Espacement des aciers principaux ≤ ${sMaxP} mm`, travX.s, sMaxP, "mm", "§9.3.1.1(3)");
  if (poin) {
    ajoute("poin", "Poinçonnement au contour u_1 (sans armatures)", poin.vEd, poin.vRdc, "MPa", "§6.4.4 (6.47)");
    ajoute("poin-max", `Poinçonnement au nu de la charge (contour u_0, v_Rd,max = ${String(poin.coefMax).replace(".", ",")}·ν·f_cd)`, poin.vEd0, poin.vRdMax, "MPa", "§6.4.5(3) (6.53)");
  }
  const tauxMax = Math.max(...verifs.map(v => v.taux));

  return {
    lx, ly, echange, h, bords, g, gPP, G, q, pELU, pELS, fck, fyk, c, phi, bet, ac, alpha, unSens, dx, dy, coefs,
    X, Y, travX, travY, app, sMaxP, sMaxS, VEd, k, rhoL, vmin, VRdc, K, rho, rhoReel, facteurAcier, facteurPortee, Ld, LdReel, hPredim, poin,
    verifs, tauxMax, ok: tauxMax <= 1,
  };
}
