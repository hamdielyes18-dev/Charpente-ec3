// Mur de soutènement en T renversé (voile encastré sur une semelle avec patin et talon), terre-plein horizontal.
// Poussée de Rankine sur l'écran fictif vertical passant par l'extrémité du talon (K_a = tan²(π/4 − φ'/2), sol
// pulvérulent, sans eau ni butée). Stabilité selon EN 1997-1 et son annexe nationale (approche 2) :
//  - renversement (EQU, tableau A.2) : γ_G,dst = 1,1 ; γ_G,stb = 0,9 ; γ_Q,dst = 1,5 ;
//  - glissement (A1 + R2) : H_d = 1,35·P_a + 1,5·P_q ; R_d = V_k·tan δ / 1,1 (δ = φ' : semelle coulée en place) ;
//  - portance : contrainte de Meyerhof à l'ELS ≤ σ_adm, et semelle entièrement comprimée (e ≤ B/6).
// Ferraillage par mètre de mur (EC2, flexion simple) : voile à sa base, talon et patin au nu du voile.
// Unités : m, kN/m, kN·m/m, kPa ; épaisseurs saisies en m.

import { beton, acier, aireBarres, POIDS_BA, GAMMA_C } from "./materiaux.js";
import { dimensionnerFlexion } from "./section.js";

export const GAMMA = { EQU: { Gdst: 1.1, Gstb: 0.9, Qdst: 1.5 }, STR: { G: 1.35, Q: 1.5 }, Rh: 1.1 };
const rad = d => d * Math.PI / 180;
export const Ka = phi => Math.tan(Math.PI / 4 - rad(phi) / 2) ** 2;

// Prédimensionnement usuel (guides de conception) : B ≈ 0,5 à 0,7H (0,7H retenu), patin ≈ B/4, voile et semelle ≈ H/12
export function predimensionner(H) {
  const net = v => Math.round(v * 100) / 100;
  const r = (v, p = 0.05) => net(Math.max(Math.ceil(v / p - 1e-9) * p, 0.2));
  const hs = r(H / 12), eb = r(H / 12), B = r(0.7 * H, 0.1), Lp = r(B / 4);
  return { hs, eb, et: 0.2, Lp, Lt: net(Math.max(B - Lp - eb, 0.2)) };
}

// Répartition linéaire des contraintes sous la semelle (V en kN/m, xR position de la résultante depuis le bord du patin)
export function pression(V, xR, B) {
  const e = B / 2 - xR;                                              // e > 0 : résultante côté patin
  if (Math.abs(e) <= B / 6 + 1e-12) return x => V / B + 12 * V * e * (B / 2 - x) / B ** 3;
  if (e > 0) { const L = 3 * xR; return x => (x < L ? 2 * V / L * (1 - x / L) : 0); }
  const L = 3 * (B - xR); return x => (x > B - L ? 2 * V / L * (1 - (B - x) / L) : 0);
}
const integrer = (f, a, b, n = 400) => { let s = 0; const h = (b - a) / n; for (let i = 0; i < n; i++) s += f(a + (i + 0.5) * h) * h; return s; };

// d = { H (m, du dessous de la semelle au terrain), et, eb (voile en tête / en pied), hs (semelle), Lp (patin), Lt (talon),
//   gamma (kN/m³), phi (°), q (kPa, surcharge sur le terre-plein), sigmaAdm (kPa, ELS), fck, fyk, c (mm), phi s (mm),
//   Dp (m, hauteur de terre au-dessus du patin, côté aval ; poids favorable, butée négligée) }
export function calculerMur(d) {
  const { H, et, eb, hs, Lp, Lt, gamma, phi, q, sigmaAdm, fck, c } = d;
  const fyk = d.fyk ?? 500, phiB = d.phiB ?? 12, Dp = d.Dp ?? 0;   // Dp : hauteur de terre au-dessus du patin (aval)
  if (![H, et, eb, hs, Lp, Lt, gamma, phi, q, sigmaAdm, fck, c, phiB].every(Number.isFinite) || H <= 0 || et <= 0 || eb < et
    || hs <= 0 || Lp < 0 || Lt <= 0 || gamma <= 0 || q < 0 || sigmaAdm <= 0 || c <= 0)
    return { erreur: "Vérifiez les données (dimensions positives, voile plus épais en pied qu'en tête)." };
  if (phi < 15 || phi > 45) return { erreur: "Angle de frottement φ' traité : 15° à 45°." };
  if (!Number.isFinite(Dp) || Dp < 0 || Dp > H - hs) return { erreur: "Hauteur de terre sur le patin : entre 0 et la hauteur du voile." };
  if (hs >= H) return { erreur: "La semelle doit être moins épaisse que la hauteur du mur." };
  if (fck < 12 || fck > 50) return { erreur: "Classe de béton traitée : C12/15 à C50/60." };
  const bet = beton(fck), ac = acier(fyk);
  const hm = H - hs, B = Lp + eb + Lt, ka = Ka(phi);

  // Poids (kN/m) et bras de levier depuis le bord du patin
  const poids = [
    { nom: "Semelle", W: B * hs * POIDS_BA, x: B / 2 },
    { nom: "Voile (partie rectangulaire)", W: et * hm * POIDS_BA, x: Lp + et / 2 },
    { nom: "Voile (fruit arrière)", W: (eb - et) * hm / 2 * POIDS_BA, x: Lp + et + (eb - et) / 3 },
    { nom: "Terres sur le talon", W: Lt * hm * gamma, x: Lp + eb + Lt / 2 },
    { nom: "Terres sur le fruit du voile", W: (eb - et) * hm / 2 * gamma, x: Lp + et + 2 * (eb - et) / 3 },
    { nom: "Terres sur le patin (aval)", W: Lp * Dp * gamma, x: Lp / 2 },
  ].filter(p => p.W > 0);
  const Wk = poids.reduce((s, p) => s + p.W, 0), MWk = poids.reduce((s, p) => s + p.W * p.x, 0);
  const lq = Lt + eb - et, Qv = q * lq, xQ = B - lq / 2;              // surcharge sur le talon (verticale)

  // Poussées (kN/m) sur l'écran fictif de hauteur H
  const Pa = ka * gamma * H * H / 2, Pq = ka * q * H;
  const Ma = Pa * H / 3, Mq = Pq * H / 2;                             // moments renversants autour du bord du patin

  // Renversement (EQU) : la surcharge verticale, favorable, est négligée
  const Mdst = GAMMA.EQU.Gdst * Ma + GAMMA.EQU.Qdst * Mq, Mstb = GAMMA.EQU.Gstb * MWk;
  // Glissement (DA2)
  const Hd = GAMMA.STR.G * Pa + GAMMA.STR.Q * Pq, Rd = Wk * Math.tan(rad(phi)) / GAMMA.Rh;
  // Portance à l'ELS (surcharge sur le talon comprise, défavorable pour la contrainte)
  const Vs = Wk + Qv, xRs = (MWk + Qv * xQ - Ma - Mq) / Vs;
  const es = B / 2 - xRs, Br = B - 2 * Math.abs(es), qref = Br > 0 ? Vs / Br : Infinity;
  // sans surcharge sur le talon (cas souvent le plus excentré)
  const xR0 = (MWk - Ma - Mq) / Wk, e0 = B / 2 - xR0;
  const eMax = Math.max(Math.abs(es), Math.abs(e0));

  // ELU structurel : contraintes linéaires sous la semelle
  const Vu = GAMMA.STR.G * Wk + GAMMA.STR.Q * Qv;
  const xRu = (GAMMA.STR.G * (MWk - Ma) + GAMMA.STR.Q * (Qv * xQ - Mq)) / Vu;
  const pu = pression(Vu, xRu, B);
  const xT = Lp + eb;                                                 // nu arrière du voile (départ du talon)
  // talon : poids (semelle + terres + surcharge) vers le bas, réaction du sol vers le haut ; M > 0 tend la face supérieure
  const wT = GAMMA.STR.G * (hs * POIDS_BA + hm * gamma) + GAMMA.STR.Q * q;
  const MTalon = wT * Lt * Lt / 2 - integrer(x => pu(x) * (x - xT), xT, B);
  const VTalon = Math.abs(wT * Lt - integrer(pu, xT, B));
  // patin : réaction du sol vers le haut moins le poids de la semelle et des terres aval ; M > 0 tend la face inférieure
  const wP = GAMMA.STR.G * (hs * POIDS_BA + Dp * gamma);
  const MPatin = Lp > 0 ? integrer(x => pu(x) * (Lp - x), 0, Lp) - wP * Lp * Lp / 2 : 0;
  const VPatin = Lp > 0 ? Math.abs(integrer(pu, 0, Lp) - wP * Lp) : 0;
  // voile : console de hauteur hm sous la poussée (terres + surcharge), encastré dans la semelle
  const MVoile = GAMMA.STR.G * ka * gamma * hm ** 3 / 6 + GAMMA.STR.Q * ka * q * hm ** 2 / 2;
  const VVoile = GAMMA.STR.G * ka * gamma * hm ** 2 / 2 + GAMMA.STR.Q * ka * q * hm;

  const AsMin = dd => Math.max(0.26 * bet.fctm / fyk, 0.0013) * 1000 * dd;
  const sMax = 250;
  const nappe = (nom, M, V, epaisseur) => {
    const dd = epaisseur * 1000 - c - phiB / 2;
    const f = M > 0 ? dimensionnerFlexion(M * 1e6, 1000, dd, 0, bet, ac) : { As: 0, mu: 0, double: false };
    const AsReq = Math.max(f.As, AsMin(dd));
    const s = Math.min(Math.floor(1000 * aireBarres(1, phiB) / AsReq / 5) * 5, sMax);
    const AsProv = 1000 * aireBarres(1, phiB) / s;
    const k = Math.min(1 + Math.sqrt(200 / dd), 2), rho = Math.min(AsProv / (1000 * dd), 0.02);
    const vmin = 0.34 / GAMMA_C * Math.sqrt(fck);                   // AN française, éléments de type dalle
    const VRdc = Math.max(0.18 / GAMMA_C * k * (100 * rho * fck) ** (1 / 3), vmin) * 1000 * dd / 1e3;
    return { nom, M, V, d: dd, mu: f.mu, double: f.double, As: f.As, AsReq, s, AsProv, VRdc, repartition: Math.max(0.2 * AsProv, 0) };
  };
  const voile = nappe("Voile, face côté terres (en pied)", MVoile, VVoile, eb);
  const talon = nappe(`Talon, face ${MTalon >= 0 ? "supérieure" : "inférieure"}`, Math.abs(MTalon), VTalon, hs);
  const patin = nappe(`Patin, face ${MPatin >= 0 ? "inférieure" : "supérieure"}`, Math.abs(MPatin), VPatin, hs);
  if ([voile, talon, patin].some(n => n.double)) return { erreur: "Épaisseur insuffisante : aciers comprimés nécessaires (μ > μ_lim). Épaissir le voile ou la semelle." };

  const verifs = [];
  const ajoute = (cle, nom, sol, res, unite, ref) => verifs.push({ cle, nom, sol, res, unite, ref, taux: sol / res });
  ajoute("renversement", "Renversement autour du patin : M_dst ≤ M_stb", Mdst, Mstb, "kN·m/m", "EN 1997-1 §2.4.7.2 (EQU)");
  ajoute("glissement", "Glissement sur la base : H_d ≤ R_d", Hd, Rd, "kN/m", "EN 1997-1 §6.5.3 (approche 2)");
  ajoute("portance", "Contrainte sous la semelle (ELS, Meyerhof) q ≤ σ_adm", qref, sigmaAdm, "kPa", "méthode admissible");
  ajoute("excentricite", "Semelle entièrement comprimée à l'ELS : e ≤ B/6", eMax, B / 6, "m", "usage");
  for (const [cle, n] of [["voile", voile], ["talon", talon], ["patin", patin]])
    if (n.V > 0) ajoute(`v-${cle}`, `Effort tranchant sans armatures (${cle})`, n.V, n.VRdc, "kN/m", "EN 1992-1-1 §6.2.2");
  const tauxMax = Math.max(...verifs.map(v => v.taux));

  return {
    H, et, eb, hs, Lp, Lt, Dp, hm, B, gamma, phi, q, sigmaAdm, fck, fyk, c, phiB, bet, ac, ka, poids, Wk, MWk, Qv, xQ, Pa, Pq, Ma, Mq,
    Mdst, Mstb, Hd, Rd, Vs, xRs, es, e0, Br, qref, Vu, xRu, pu, MTalon, MPatin, MVoile, voile, talon, patin, sMax,
    verifs, tauxMax, ok: tauxMax <= 1,
  };
}
