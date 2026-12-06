// Poutre rectangulaire en béton armé (NF EN 1992-1-1 et AN française) : calculs seuls, sans affichage.
// Efforts : mêmes lignes d'influence que la poutre métallique (lib/ec3/poutre.js), appuis au choix aux deux
// extrémités. Dimensionnement des aciers longitudinaux (ELU, flexion simple), des cadres (§6.2.3, bielles
// d'inclinaison variable), vérifications ELS : contraintes (§7.2), ouverture des fissures (§7.3.4),
// flèche par intégration des courbures (§7.4.3, coefficient de distribution ζ).
//
// Unités d'entrée : longueurs de poutre en m, section en mm, charges en kN/m et kN, MPa.

import { discretiserCharges, abscisses, effetsPoutre, APPUIS, schemaStatique, SCHEMAS_VALIDES } from "../ec3/poutre.js";
import { beton, acier, aireBarres, ES, POIDS_BA, GAMMA_C } from "./materiaux.js";
import { dimensionnerFlexion, momentResistant, contraintesELS, ouvertureFissures } from "./section.js";

export const GAMMA_G = 1.35, GAMMA_Q = 1.5;
export const AE_ELS = 15;                         // coefficient d'équivalence des contraintes de service (usage français)
export const DG = 20;                             // dimension du plus gros granulat (mm), pour l'espacement des barres
// Ouverture maximale des fissures, éléments en béton armé, combinaison quasi permanente (AN française, tableau 7.1NF)
export const EXPOSITIONS = {
  XC1: { wmax: 0.4, nom: "XC1 (sec ou humide en permanence)" },
  XC2: { wmax: 0.3, nom: "XC2 (humide, rarement sec)" },
  XC3: { wmax: 0.3, nom: "XC3 (humidité modérée)" },
  XC4: { wmax: 0.3, nom: "XC4 (alternance humide et sec)" },
  XD1: { wmax: 0.2, nom: "XD1 (chlorures, humidité modérée)", sigmaC: true },
  XS1: { wmax: 0.2, nom: "XS1 (air salin)", sigmaC: true },
  XF1: { wmax: 0.3, nom: "XF1 (gel modéré, sans sels)", sigmaC: true },
};
export const LIMITES_FLECHE = [250, 300, 400, 500];

const max = a => a.reduce((m, v) => Math.max(m, v), -Infinity);
const min = a => a.reduce((m, v) => Math.min(m, v), Infinity);
const plancher5 = s => Math.floor(s / 5) * 5;

// Nombre de barres de diamètre φ pour une aire As (au moins 2 si des aciers sont nécessaires)
export const nombreBarres = (As, phi) => (As > 0 ? Math.max(2, Math.ceil(As / aireBarres(1, phi) - 1e-9)) : 0);

// Flèche par le théorème de réduction : δ(x0) = ∫ m̄(x; x0)·κ(x) dx, m̄ = moment d'une force unité en x0 sur une
// structure isostatique associée (poutre sur deux appuis, ou console du côté encastré).
export function flecheParCourbures(X, K, L, schema) {
  const mBarre = (x, x0) => {
    if (schema === "EL") return x < x0 ? -(x0 - x) : 0;
    if (schema === "LE") return x > x0 ? -(x - x0) : 0;
    return x <= x0 ? (L - x0) * x / L : x0 * (L - x) / L;
  };
  const D = X.map(x0 => {
    let s = 0;
    for (let i = 1; i < X.length; i++) {
      const dx = X[i] - X[i - 1];
      s += dx * (mBarre(X[i - 1], x0) * K[i - 1] + mBarre(X[i], x0) * K[i]) / 2;
    }
    return s;
  });
  return D;
}

// d = { b, h (mm), L (m), appuis: { gauche, droite }, gk, qk (kN/m, gk sans poids propre), psi2, charges (ponctuelles),
//   poidsPropre (bool), fck, fyk, c (enrobage nominal des cadres, mm), phiL, phiT (mm), brins, fluage (φ), expo, limFleche }
export function calculerPoutreBA(d) {
  const { b, h, L, gk, qk, psi2, fck, c, phiL, phiT, brins, fluage, limFleche } = d;
  const fyk = d.fyk ?? 500;
  const charges = d.charges ?? [];
  const nums = [b, h, L, gk, qk, psi2, fck, fyk, c, phiL, phiT, brins, fluage, limFleche];
  if (!nums.every(Number.isFinite) || b <= 0 || h <= 0 || L <= 0 || gk < 0 || qk < 0 || psi2 < 0 || psi2 > 1 || c <= 0
      || phiL <= 0 || phiT <= 0 || brins < 2 || fluage < 0 || !charges.every(q => Number.isFinite(q.valeur)))
    return { erreur: "Vérifiez les données (dimensions, portée, enrobage et charges positives ; ψ₂ entre 0 et 1 ; 2 brins au moins)." };
  if (fck < 12 || fck > 50) return { erreur: "Classe de béton traitée : C12/15 à C50/60." };
  const expo = EXPOSITIONS[d.expo];
  if (!expo) return { erreur: "Classe d'exposition inconnue." };
  const appuis = { gauche: d.appuis?.gauche ?? "articulation", droite: d.appuis?.droite ?? "appui" };
  if (!(appuis.gauche in APPUIS) || !(appuis.droite in APPUIS)) return { erreur: "Type d'appui inconnu." };
  const schema = schemaStatique(appuis.gauche, appuis.droite);
  if (!SCHEMAS_VALIDES.includes(schema))
    return { erreur: "Poutre instable : une extrémité libre exige un encastrement à l'autre extrémité." };

  const bet = beton(fck), ac = acier(fyk);
  const dUtile = h - c - phiT - phiL / 2;           // hauteur utile (un lit)
  const d2 = c + phiT + phiL / 2;                   // distance des aciers comprimés à la fibre comprimée
  if (dUtile <= d2 || dUtile <= 0) return { erreur: "Hauteur insuffisante pour l'enrobage et les diamètres choisis." };

  // Charges : poids propre ajouté aux charges permanentes
  const gPP = d.poidsPropre === false ? 0 : POIDS_BA * (b / 1000) * (h / 1000);
  const G = gk + gPP;
  const forces = discretiserCharges(L, G, qk, charges.map(q => ({ ...q, type: "p" })));
  if (forces === null) return { erreur: "Position d'une charge ponctuelle hors de la portée (0 à L)." };
  const xs = abscisses(L, forces);
  const elu = effetsPoutre(forces, L, 1, GAMMA_G, GAMMA_Q, xs, schema);
  const car = effetsPoutre(forces, L, 1, 1, 1, xs, schema);
  const qp = effetsPoutre(forces, L, 1, 1, psi2, xs, schema);

  // ---------- ELU : flexion ----------
  const MEdP = Math.max(0, max(elu.M)), MEdN = Math.max(0, -min(elu.M));      // kN·m
  const Ac = b * h;
  const AsMin = Math.max(0.26 * bet.fctm / fyk * b * dUtile, 0.0013 * b * dUtile);   // §9.2.1.1(1)
  const flexion = M => {
    if (M <= 1e-9) return null;
    const f = dimensionnerFlexion(M * 1e6, b, dUtile, d2, bet, ac);
    if (f.erreur) return f;
    const AsReq = Math.max(f.As, AsMin);
    const n = nombreBarres(AsReq, phiL);
    const n2 = f.As2 > 0 ? nombreBarres(f.As2, phiL) : 0;
    return { ...f, M, AsReq, n, AsProv: aireBarres(n, phiL), n2, As2Prov: aireBarres(n2, phiL) };
  };
  const trav = flexion(MEdP), app = flexion(MEdN);
  for (const f of [trav, app]) if (f?.erreur) return { erreur: f.erreur };
  // Aciers inférieurs = tendus en travée (+ comprimés éventuels de la zone d'appui) ; supérieurs : l'inverse
  const AsInf = Math.max(trav?.AsProv ?? 0, app?.As2Prov ?? 0);
  const AsSup = Math.max(app?.AsProv ?? 0, trav?.As2Prov ?? 0);
  const nInf = Math.max(trav?.n ?? 0, app?.n2 ?? 0), nSup = Math.max(app?.n ?? 0, trav?.n2 ?? 0);
  const res = (M, Ast, Asc) => momentResistant(Ast, Asc, b, dUtile, d2, bet, ac);
  if (trav) trav.MRd = res(MEdP, AsInf, AsSup).MRd / 1e6;
  if (app) app.MRd = res(MEdN, AsSup, AsInf).MRd / 1e6;
  const AsMax = 0.04 * Ac;                                                    // §9.2.1.1(3)

  // ---------- ELU : effort tranchant (§6.2) ----------
  const VEd = max(elu.V.map(Math.abs));                                      // kN, au nu théorique de l'appui
  const k = Math.min(1 + Math.sqrt(200 / dUtile), 2);
  // ρl : aciers tendus de la zone la moins armée (côté sécurité ; ancrage au-delà de l'appui supposé assuré)
  const AsTendus = [trav && AsInf, app && AsSup].filter(Boolean);
  const rhoL = AsTendus.length ? Math.min(0.02, Math.min(...AsTendus) / (b * dUtile)) : 0;
  const CRdc = 0.18 / GAMMA_C;
  const vmin = 0.053 / GAMMA_C * k ** 1.5 * Math.sqrt(fck);                   // AN française, poutres
  const VRdc = Math.max(CRdc * k * (100 * rhoL * fck) ** (1 / 3), vmin) * b * dUtile / 1e3;   // kN
  const z = 0.9 * dUtile, nu1 = 0.6 * (1 - fck / 250);
  const VRdMax45 = b * z * nu1 * bet.fcd / 2 / 1e3;                           // θ = 45° (valeur maximale)
  // V_Rd,max(θ) = V_Rd,max(45°)·sin 2θ : plus petit θ (≥ 21,8°, cot θ ≤ 2,5) tel que V_Rd,max ≥ V_Ed
  const theta = Math.max(Math.atan(1 / 2.5), Math.asin(Math.min(1, VEd / VRdMax45)) / 2);
  const cot = 1 / Math.tan(theta);
  const VRdMax = b * z * nu1 * bet.fcd / (cot + 1 / cot) / 1e3;
  const rhoWmin = 0.08 * Math.sqrt(fck) / fyk;                                // §9.2.2(5)
  const AswS = Math.max(VEd * 1e3 / (z * ac.fyd * cot), rhoWmin * b);         // mm²/mm
  const Asw = aireBarres(brins, phiT);
  const sMax = Math.min(0.75 * dUtile, 600);                                  // §9.2.2(6) (α = 90°)
  const sAdopte = plancher5(Math.min(Asw / AswS, sMax));
  const VRds = sAdopte > 0 ? Asw / sAdopte * z * ac.fyd * cot / 1e3 : 0;
  const cadres = { k, rhoL, vmin, VRdc, z, nu1, theta, cot, VRdMax, VRdMax45, rhoWmin, AswS, Asw, sMax, sAdopte, VRds,
    sReq: Asw / AswS, aL: z * cot / 2, sansCalcul: VEd <= VRdc };

  // ---------- Disposition des barres sur un lit ----------
  const eh = Math.max(phiL, 20, DG + 5);                                      // §8.2(2)
  const largeurDispo = b - 2 * (c + phiT);
  const largeurNec = n => (n > 0 ? n * phiL + (n - 1) * eh : 0);
  const espacementAxes = n => (n > 1 ? (largeurDispo - phiL) / (n - 1) : largeurDispo);

  // ---------- ELS : contraintes (§7.2) et fissures (§7.3.4) ----------
  const McarP = Math.max(0, max(car.M)), McarN = Math.max(0, -min(car.M));
  const MqpP = Math.max(0, max(qp.M)), MqpN = Math.max(0, -min(qp.M));
  const els = (Mc, Mq, Ast, Asc, n) => {
    if (Ast <= 0 || Mc <= 1e-9) return null;
    const sc = contraintesELS(Mc * 1e6, Ast, Asc, b, dUtile, d2, AE_ELS);
    const sq = contraintesELS(Mq * 1e6, Ast, Asc, b, dUtile, d2, AE_ELS);
    const fis = ouvertureFissures({ c: c + phiT, phi: phiL, espacement: espacementAxes(n), sigmaS: sq.sigmaS, x: sq.x, h,
      d: dUtile, As: Ast, b, fctEff: bet.fctm, Ecm: bet.Ecm });
    return { Mc, Mq, car: sc, qp: sq, fis };
  };
  const elsTrav = els(McarP, MqpP, AsInf, AsSup, nInf);
  const elsApp = els(McarN, MqpN, AsSup, AsInf, nSup);

  // ---------- ELS : flèche (§7.4.3) ----------
  const Eeff = bet.Ecm / (1 + fluage);
  const II = b * h ** 3 / 12;                                                  // section non fissurée (béton seul)
  const Mcr = bet.fctm * b * h * h / 6;                                        // N·mm
  const aeF = ES / Eeff;
  const IIIp = AsInf > 0 ? contraintesELS(1, AsInf, AsSup, b, dUtile, d2, aeF).I : null;
  const IIIn = AsSup > 0 ? contraintesELS(1, AsSup, AsInf, b, dUtile, d2, aeF).I : null;
  const zetas = [];
  const K = qp.M.map(m => {
    const M = m * 1e6, III = M >= 0 ? IIIp : IIIn;
    const zeta = III && Math.abs(M) > Mcr ? 1 - 0.5 * (Mcr / M) ** 2 : 0;    // β = 0,5 (longue durée)
    zetas.push(zeta);
    const kI = M / (Eeff * II), kII = III ? M / (Eeff * III) : kI;
    return (zeta * kII + (1 - zeta) * kI) * 1e3;                              // 1/mm → 1/m (× 1000)
  });
  const D = flecheParCourbures(xs, K, L, schema);                              // m
  const fleche = max(D.map(Math.abs)) * 1000;                                   // mm
  const flecheLim = L * 1000 / limFleche;

  // ---------- Vérifications ----------
  const verifs = [];
  const ajoute = (cle, nom, sol, resist, unite, ref) => verifs.push({ cle, nom, sol, res: resist, unite, ref, taux: sol / resist });
  if (trav) ajoute("flexion-trav", "Flexion ELU en travée (aciers inférieurs)", MEdP, trav.MRd, "kN·m", "§6.1");
  if (app) ajoute("flexion-app", "Flexion ELU sur appui (aciers supérieurs)", MEdN, app.MRd, "kN·m", "§6.1");
  ajoute("bielle", "Effort tranchant : compression des bielles", VEd, VRdMax, "kN", "§6.2.3 (6.9)");
  ajoute("cadres", "Effort tranchant : armatures d'âme", VEd, Math.max(VRds, 1e-9), "kN", "§6.2.3 (6.8)");
  ajoute("acier-max", "Section maximale d'aciers longitudinaux", AsInf + AsSup, AsMax, "mm²", "§9.2.1.1(3)");
  if (nInf > 0) ajoute("lit-inf", `Disposition sur un lit : ${nInf} HA${phiL} en partie inférieure`, largeurNec(nInf), largeurDispo, "mm", "§8.2");
  if (nSup > 0) ajoute("lit-sup", `Disposition sur un lit : ${nSup} HA${phiL} en partie supérieure`, largeurNec(nSup), largeurDispo, "mm", "§8.2");
  for (const [e, ou] of [[elsTrav, "travée"], [elsApp, "appui"]]) {
    if (!e) continue;
    if (expo.sigmaC) ajoute(`sc-car-${ou}`, `Compression du béton, ELS caractéristique (${ou})`, e.car.sigmaC, 0.6 * fck, "MPa", "§7.2(2)");
    ajoute(`sc-qp-${ou}`, `Compression du béton, ELS quasi permanent (${ou})`, e.qp.sigmaC, 0.45 * fck, "MPa", "§7.2(3)");
    ajoute(`ss-${ou}`, `Traction des aciers, ELS caractéristique (${ou})`, e.car.sigmaS, 0.8 * fyk, "MPa", "§7.2(5)");
    ajoute(`wk-${ou}`, `Ouverture des fissures w_k (${ou})`, e.fis.wk, expo.wmax, "mm", "§7.3.4, tableau 7.1NF");
  }
  ajoute("fleche", `Flèche quasi permanente (L/${limFleche})`, fleche, flecheLim, "mm", "§7.4.1(4), §7.4.3");
  const tauxMax = max(verifs.map(v => v.taux));

  return {
    b, h, L, appuis, schema, gk, gPP, G, qk, psi2, charges, fck, fyk, c, phiL, phiT, brins, fluage, expo: d.expo, wmax: expo.wmax,
    bet, ac, dUtile, d2, Ac, AsMin, AsMax, forces, elu, car, qp, MEdP, MEdN, trav, app, AsInf, AsSup, nInf, nSup,
    VEd, cadres, eh, largeurDispo, elsTrav, elsApp, Eeff, Mcr: Mcr / 1e6, II, IIIp, IIIn, zetas, D, fleche, flecheLim,
    limFleche, verifs, tauxMax, ok: tauxMax <= 1,
  };
}
