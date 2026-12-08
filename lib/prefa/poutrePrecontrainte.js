// Poutre préfabriquée précontrainte par pré-tension (torons adhérents), sur deux appuis : NF EN 1992-1-1 et AN française.
// Calculs seuls, sans affichage. Convention : contraintes de compression positives, traction négative.
// - Section rectangulaire, en I, en T ou en T renversé (porte-prédalles), décrite par des couches horizontales.
// - Pertes : raccourcissement élastique au relâchement (§5.10.4), relaxation (§3.3.2, classe 2, éq. 3.29),
//   fluage et retrait (§5.10.6, éq. 5.46) avec φ et ε_cs de l'annexe B (lib/ba/fluage.js).
// - Contraintes au relâchement (mi-travée et about) et en service (§5.10.2.2, §7.1, §7.2, tableau 7.1N), r_sup / r_inf (§5.10.9).
// - ELU de flexion par compatibilité des déformations (§6.1, §3.3.6), effort tranchant (§6.2.2, §6.2.3), flèche, longueur de transmission (§8.10.2.2).
import { beton, acier, POIDS_BA, GAMMA_C } from "../ba/materiaux.js";
import { fluage, retrait } from "../ba/fluage.js";

export const TORONS = {
  T93: { nom: "T 9,3 (52 mm²)", Ap: 52, phi: 9.3 },
  T125: { nom: "T 12,5 (93 mm²)", Ap: 93, phi: 12.5 },
  T129: { nom: "T 12,9 super (100 mm²)", Ap: 100, phi: 12.9 },
  T157: { nom: "T 15,7 (150 mm²)", Ap: 150, phi: 15.7 },
};
export const FPK = 1860, FP01K = 1640, EP = 195000, GAMMA_S = 1.15, RHO1000 = 2.5;   // Y1860S7, classe 2 (basse relaxation)
export const R_SUP = 1.05, R_INF = 0.95;
export const FORMES = { rect: "Rectangulaire", I: "En I", T: "En T (table supérieure)", Ti: "En T renversé (porte-prédalles)" };

// Couches horizontales {b, h} du haut vers le bas (mm)
export function couches(s) {
  const { forme, h } = s;
  if (forme === "rect") return [{ b: s.b, h }];
  if (forme === "I") return [{ b: s.bs, h: s.hs }, { b: s.bw, h: h - s.hs - s.hi }, { b: s.bi, h: s.hi }];
  if (forme === "T") return [{ b: s.bs, h: s.hs }, { b: s.bw, h: h - s.hs }];
  if (forme === "Ti") return [{ b: s.bw, h: h - s.hi }, { b: s.bi, h: s.hi }];
  return null;
}
export function proprietes(c) {
  let A = 0, S = 0, y = 0, u = 0;
  for (const k of c) { A += k.b * k.h; S += k.b * k.h * (y + k.h / 2); y += k.h; }
  const h = y, yG = S / A;
  let I = 0; y = 0;
  for (const k of c) { I += k.b * k.h ** 3 / 12 + k.b * k.h * (y + k.h / 2 - yG) ** 2; y += k.h; }
  // périmètre (séchage) : contour extérieur
  u = 2 * h + c[0].b + c[c.length - 1].b; for (let i = 1; i < c.length; i++) u += Math.abs(c[i].b - c[i - 1].b);
  return { A, h, yG, I, Wsup: I / yG, Winf: I / (h - yG), u };
}
// Largeur de la section à la profondeur y (depuis la fibre supérieure)
const largeur = (c, y) => { let z = 0; for (const k of c) { if (y < z + k.h) return k.b; z += k.h; } return c[c.length - 1].b; };
// Effort et moment (par rapport à la fibre supérieure) du bloc rectangulaire de hauteur a (≤ h)
function bloc(c, a, fcd) {
  let F = 0, M = 0, z = 0;
  for (const k of c) { const t = Math.max(0, Math.min(k.h, a - z)); if (t > 0) { F += k.b * t * fcd; M += k.b * t * fcd * (z + t / 2); } z += k.h; }
  return { F, M };
}
const ok = (...x) => x.every(Number.isFinite);

// d = { section: { forme, h, b | bs, hs, bw, bi, hi }, L (m), g2, q (kN/m, charges linéiques ajoutées), psi1, psi2,
//   toron, n, ap (mm, axe des torons inférieurs depuis la fibre inférieure), nSup, aSup (torons supérieurs, axe depuis la fibre supérieure), sigmaP0 (MPa, tension à la mise en tension),
//   fck, fcki (résistance au relâchement), tRel (j), RH (%), t0 (j, mise en charge), exposition, As, as (mm, aciers passifs inférieurs),
//   nGaines (torons gainés sur les abouts), fyk, phiW, sW (étriers : diamètre, espacement mm), relachement: "progressif" | "brutal", limF (L/…) }
export function calculerPoutrePrecontrainte(d) {
  const c = couches(d.section ?? {});
  if (!c || !c.every(k => k.b > 0 && k.h > 0)) return { erreur: "Vérifiez les dimensions de la section (toutes > 0, semelles plus minces que la hauteur)." };
  const t = TORONS[d.toron];
  const { L, g2 = 0, q = 0, n, ap, sigmaP0, fck, fcki } = d;
  if (!t || !ok(L, g2, q, n, ap, sigmaP0, fck, fcki) || L <= 0 || g2 < 0 || q < 0 || n < 1 || ap <= 0 || sigmaP0 <= 0)
    return { erreur: "Vérifiez la portée, les charges, le nombre de torons, leur position et la tension initiale." };
  if (fcki > fck) return { erreur: "La résistance au relâchement ne peut dépasser f_ck." };
  const pr = proprietes(c), h = pr.h, dp = h - ap;
  // Torons supérieurs facultatifs (limitent la traction en fibre supérieure au relâchement)
  const nS = Math.max(Math.round(d.nSup ?? 0), 0), dS = d.aSup ?? 50;
  const ApI = n * t.Ap, ApS = nS * t.Ap, Ap = ApI + ApS, dpr = (ApI * dp + ApS * dS) / Ap;
  if (dpr <= pr.yG) return { erreur: "La résultante des torons doit être sous le centre de gravité (excentricité positive)." };
  const e = dpr - pr.yG;
  const psi1 = d.psi1 ?? 0.5, psi2 = d.psi2 ?? 0.3, fyk = d.fyk ?? 500, ac = acier(fyk);
  const bet = beton(fck), Ecm = bet.Ecm, beti = beton(fcki), Ecmi = beti.Ecm;
  const fctmT = beti.fctm, fctm = bet.fctm;
  const verifs = [];
  const ajoute = (cle, nom, sol, res, unite, ref) => verifs.push({ cle, nom, sol, res, unite, ref, taux: res > 0 ? sol / res : (sol > 0 ? 99 : 0) });
  // Limite de traction : sollicitation = −σ (traction), résistance = f_ctm → taux = −σ/f_ctm (≤ 0 si comprimé)
  const traction = (cle, nom, sig, lim, ref) => verifs.push({ cle, nom, sol: sig, res: -lim, unite: "MPa", ref, taux: sig >= 0 ? 0 : -sig / lim, traction: true });

  // Tensions limites (§5.10.2.1 et §5.10.3)
  const sigMax = Math.min(0.8 * FPK, 0.9 * FP01K), sigPm0Max = Math.min(0.75 * FPK, 0.85 * FP01K);
  ajoute("sp0", "Tension à la mise en tension σ_p,max", sigmaP0, sigMax, "MPa", "§5.10.2.1, k1 = 0,8, k2 = 0,9");

  // Charges
  const g0 = POIDS_BA * pr.A / 1e6;                                   // kN/m
  const L2 = L * L * 1e6, M = w => w * L * L / 8 * 1e6;               // N·mm
  const Mg0 = M(g0), Mg = M(g0 + g2), Mk = M(g0 + g2 + q), Mfr = M(g0 + g2 + psi1 * q), Mqp = M(g0 + g2 + psi2 * q);
  const sig = (P, Mx) => ({ sup: P / pr.A - P * e / pr.Wsup + Mx / pr.Wsup, inf: P / pr.A + P * e / pr.Winf - Mx / pr.Winf });
  const sigCp = (P, Mx) => P / pr.A + P * e * e / pr.I - Mx * e / pr.I;   // au niveau des torons

  // Relaxation (éq. 3.29, classe 2) sur la durée de vie (500 000 h)
  const relax = s => { const mu = s / FPK; return s * 0.66 * RHO1000 * Math.exp(9.1 * mu) * (500000 / 1000) ** (0.75 * (1 - mu)) * 1e-5; };
  // Relâchement : raccourcissement élastique sous P0 et poids propre (mi-travée)
  const P0 = Ap * sigmaP0;
  const dSigEl = EP / Ecmi * sigCp(P0, Mg0);
  const sigPm0 = sigmaP0 - dSigEl, Pm0 = Ap * sigPm0;
  ajoute("spm0", "Tension après relâchement σ_pm0", sigPm0, sigPm0Max, "MPa", "§5.10.3(2)");
  // Pertes différées (éq. 5.46)
  const h0 = 2 * pr.A / pr.u, RH = d.RH ?? 70, t0 = d.t0 ?? 28, tRel = d.tRel ?? 2;
  const phi = fluage({ fck, RH, h0, t0: Math.max(tRel, 1), t: 25550 }).phi;
  const ecs = retrait({ fck, RH, h0, ts: 1, t: 25550 }).ecs;
  const dSigPr = relax(sigPm0);
  const sigQP = sigCp(Pm0, Mqp);
  const zcp = e, num = ecs * EP + 0.8 * dSigPr + EP / Ecm * phi * Math.max(sigQP, 0);
  const den = 1 + EP / Ecm * Ap / pr.A * (1 + pr.A * zcp * zcp / pr.I) * (1 + 0.8 * phi);
  const dSigDiff = num / den, sigPinf = sigPm0 - dSigDiff, Pinf = Ap * sigPinf;
  const pertes = 1 - sigPinf / sigmaP0;

  // Longueur de transmission (§8.10.2.2) : f_bpt = η_p1·η_1·f_ctd(t), η_p1 = 3,2 (torons), α_2 = 0,19
  const fctdT = 0.7 * fctmT / GAMMA_C, fbpt = 3.2 * 1 * fctdT, a1 = d.relachement === "brutal" ? 1.25 : 1;
  const lpt = a1 * 0.19 * t.phi * sigPm0 / fbpt;

  // Contraintes (torons gainés : inactifs sur les abouts)
  const nG = Math.min(Math.max(Math.round(d.nGaines ?? 0), 0), n - 1);
  const cas = {
    relMi: sig(R_SUP * Pm0, Mg0), relAbout: (() => { const PA = R_SUP * sigPm0 * ((n - nG) * t.Ap + ApS), eA = (((n - nG) * t.Ap * dp + ApS * dS) / ((n - nG) * t.Ap + ApS)) - pr.yG;
      return { sup: PA / pr.A - PA * eA / pr.Wsup, inf: PA / pr.A + PA * eA / pr.Winf }; })(),
    car: sig(R_INF * Pinf, Mk), carP: sig(R_SUP * Pinf, Mg), fr: sig(R_INF * Pinf, Mfr), qp: sig(R_INF * Pinf, Mqp), qpSup: sig(R_SUP * Pinf, Mqp),
  };
  const lim06i = 0.6 * fcki;
  ajoute("relInf", "Relâchement, mi-travée : compression fibre inférieure", cas.relMi.inf, lim06i, "MPa", "§5.10.2.2(5) : 0,6·f_ck(t)");
  traction("relSup", "Relâchement, mi-travée : traction fibre supérieure", cas.relMi.sup, fctmT, "§7.1(2) : f_ctm(t)");
  ajoute("relInfA", "Relâchement, about : compression fibre inférieure", cas.relAbout.inf, lim06i, "MPa", "§5.10.2.2(5), r_sup = 1,05");
  traction("relSupA", "Relâchement, about : traction fibre supérieure", cas.relAbout.sup, fctmT, "§7.1(2) : gainer des torons si dépassé");
  ajoute("carSup", "Service caractéristique : compression fibre supérieure", cas.car.sup, 0.6 * fck, "MPa", "§7.2(2) : 0,6·f_ck");
  ajoute("qpSup", "Quasi permanent : compression fibre supérieure", cas.qpSup.sup, 0.45 * fck, "MPa", "§7.2(3) : 0,45·f_ck (fluage linéaire)");
  ajoute("qpInfP", "Quasi permanent : compression fibre inférieure (P maximal)", sig(R_SUP * Pinf, Mg0).inf, 0.45 * fck, "MPa", "§7.2(3), sous poids propre seul");
  const expo = d.exposition ?? "XC1";
  if (expo === "XC1") traction("frInf", "Fréquent : traction fibre inférieure (section non fissurée)", cas.fr.inf, fctm, "tableau 7.1N, XC1 : w ≤ 0,2 mm (non-fissuration retenue)");
  else traction("decomp", "Quasi permanent : décompression fibre inférieure", cas.qp.inf, 0, `tableau 7.1N, ${expo}`);

  // ELU de flexion par compatibilité (bloc rectangulaire λ = 0,8, ε_cu3 = 3,5 ‰)
  const fcd = bet.fcd, fpd = FP01K / GAMMA_S, eps0 = sigPinf / EP, As = d.As ?? 0, as = d.as ?? 50, ds = h - as;
  const sigP = (x, dd = dp) => Math.max(Math.min(EP * (eps0 + 3.5e-3 * (dd - x) / x), fpd), -fpd);
  const sigS = x => Math.max(Math.min(ac.fyd, 200000 * 3.5e-3 * (ds - x) / x), -ac.fyd);
  const resultante = x => bloc(c, Math.min(0.8 * x, h), fcd).F - ApI * sigP(x) - ApS * sigP(x, dS) - As * sigS(x);
  let lo = 1e-3, hi = h / 0.8;
  if (resultante(hi) < 0) return { erreur: "Section sur-armée : le béton comprimé ne peut équilibrer les armatures." };
  for (let i = 0; i < 100; i++) { const m = (lo + hi) / 2; if (resultante(m) > 0) hi = m; else lo = m; }
  const x = (lo + hi) / 2, bl = bloc(c, 0.8 * x, fcd), sp = sigP(x), ss = sigS(x);
  const MRd = ApI * sp * dp + ApS * sigP(x, dS) * dS + As * ss * ds - bl.M;                          // N·mm (moments par rapport à la fibre supérieure)
  const pu = 1.35 * (g0 + g2) + 1.5 * q, MEd = pu * L * L / 8;
  const epsP = eps0 + 3.5e-3 * (dp - x) / x;
  ajoute("M", "Flexion ELU à mi-travée", MEd, MRd / 1e6, "kN·m", "§6.1, compatibilité, f_pd = f_p0,1k/1,15");
  ajoute("ductilite", "Rupture ductile (x/d_p)", x / dp, 0.45, "", "recommandation de ductilité (x ≤ 0,45·d)");

  // Effort tranchant à d de l'appui (§6.2.2 et §6.2.3), âme b_w
  const bw = Math.min(...c.map(k => k.b)), dv = Math.max(dp, As > 0 ? ds : 0), z = 0.9 * dv;
  const VEd = pu * (L / 2 - dv / 1000);
  const sigcp = Math.min(Pinf / pr.A, 0.2 * fcd), k = Math.min(1 + Math.sqrt(200 / dv), 2), rhoL = Math.min((Ap + As) / (bw * dv), 0.02);
  const vmin = 0.035 * k ** 1.5 * Math.sqrt(fck);
  const VRdc = (Math.max(0.18 / GAMMA_C * k * (100 * rhoL * fck) ** (1 / 3), vmin) + 0.15 * sigcp) * bw * dv / 1e3;
  const nu1 = 0.6 * (1 - fck / 250), sc = Pinf / pr.A;
  const acw = sc <= 0 ? 1 : sc <= 0.25 * fcd ? 1 + sc / fcd : sc <= 0.5 * fcd ? 1.25 : 2.5 * (1 - sc / fcd);
  const VRdmax = cot => acw * bw * z * nu1 * fcd / (cot + 1 / cot) / 1e3;
  let cot = 2.5;
  if (VEd > VRdmax(2.5)) { let a = 1, b = 2.5; for (let i = 0; i < 60; i++) { const m = (a + b) / 2; if (VRdmax(m) >= VEd) a = m; else b = m; } cot = a; }
  const fywd = ac.fyd, AswSreq = VEd * 1e3 / (z * fywd * cot);              // mm²/mm
  const rhoWmin = 0.08 * Math.sqrt(fck) / fyk, AswSmin = rhoWmin * bw;
  const phiW = d.phiW ?? 8, sW = d.sW ?? 200, AswS = 2 * Math.PI * phiW * phiW / 4 / sW;
  ajoute("Vmax", "Effort tranchant : bielles V_Rd,max", VEd, VRdmax(cot), "kN", `§6.2.3, cot θ = ${cot.toFixed(2).replace(".", ",")}, α_cw = ${acw.toFixed(2).replace(".", ",")}`);
  ajoute("Vs", "Effort tranchant : étriers (2 brins)", Math.max(VEd > VRdc ? AswSreq : 0, AswSmin), AswS, "mm²/mm", "§6.2.3 (6.8) et §9.2.2 (ρ_w,min)");

  // Flèche (section non fissurée), module effectif
  const Eeff = Ecm / (1 + phi), Lmm = L * 1000;
  const fG = 5 * (g0 + g2 + psi2 * q) * Lmm ** 4 / (384 * Eeff * pr.I), fP = Pinf * e * Lmm ** 2 / (8 * Eeff * pr.I);
  const fleche = fG - fP, limF = d.limF ?? 250;
  const contreFleche = Pm0 * e * Lmm ** 2 / (8 * Ecmi * pr.I) - 5 * g0 * Lmm ** 4 / (384 * Ecmi * pr.I);
  ajoute("f", `Flèche quasi permanente (L/${limF})`, Math.abs(fleche), Lmm / limF, "mm", "§7.4.1(4), module effectif E_cm/(1 + φ)");

  const tauxMax = Math.max(...verifs.map(v => v.taux));
  return { c, pr, h, dp, dpr, e, Ap, ApI, ApS, nS, dS, n, t, g0, pu, MEd, MRd: MRd / 1e6, x, sp, ss, epsP, bl, sigMax, sigPm0Max, P0, dSigEl, sigPm0, Pm0,
    h0, phi, ecs, dSigPr, sigQP, dSigDiff, sigPinf, Pinf, pertes, fbpt, lpt, cas, VEd, VRdc, k, rhoL, vmin, sigcp, acw, cot, VRdmax: VRdmax(cot),
    AswSreq, AswSmin, AswS, bw, z, Eeff, fG, fP, fleche, contreFleche, Ecm, Ecmi, fctm, fctmT, fcki, fck, Mk: Mk / 1e6, Mqp: Mqp / 1e6, Mg0: Mg0 / 1e6,
    nG, verifs, tauxMax, ok: tauxMax <= 1, largeurAme: largeur(c, dp / 2) };
}
