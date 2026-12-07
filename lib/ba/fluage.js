// Fluage et retrait du béton (NF EN 1992-1-1 §3.1.4 et annexe B) : calculs seuls.
//  h0 = 2A_c/u (mm). Fluage (B.1 à B.8) : φ(t,t0) = φ0·β_c(t,t0), φ0 = φ_RH·β(f_cm)·β(t0) ;
//   φ_RH = 1 + (1 − RH/100)/(0,1·h0^(1/3)) si f_cm ≤ 35 MPa, sinon [1 + (1 − RH/100)/(0,1·h0^(1/3))·α1]·α2 ;
//   β(f_cm) = 16,8/√f_cm ; β(t0) = 1/(0,1 + t0^0,20) ; β_c = [(t − t0)/(β_H + t − t0)]^0,3 ;
//   β_H = 1,5[1 + (0,012RH)^18]·h0 + 250·α3 ≤ 1500·α3 (α3 = 1 si f_cm ≤ 35) ;
//   type de ciment (B.9) : t0 = t0,T·[9/(2 + t0,T^1,2) + 1]^α ≥ 0,5 (α = −1 S, 0 N, 1 R).
//   Fluage non linéaire (3.7) si σ_c > 0,45·f_ck(t0) : φ_nl = φ·exp(1,5(k_σ − 0,45)).
//  Retrait (3.8 à 3.13, B.11, B.12) : ε_cs = ε_cd + ε_ca ;
//   ε_cd,0 = 0,85[(220 + 110α_ds1)·exp(−α_ds2·f_cm/10)]·10⁻⁶·β_RH, β_RH = 1,55[1 − (RH/100)³] ;
//   ε_cd(t) = β_ds(t,ts)·k_h·ε_cd,0, β_ds = (t − ts)/((t − ts) + 0,04√h0³) ; k_h (tableau 3.3) ;
//   ε_ca(t) = β_as(t)·2,5(f_ck − 10)·10⁻⁶, β_as = 1 − exp(−0,2√t).
// Unités : jours, mm, MPa ; déformations sans dimension.

export const CIMENTS = { S: { alpha: -1, ads1: 3, ads2: 0.13 }, N: { alpha: 0, ads1: 4, ads2: 0.12 }, R: { alpha: 1, ads1: 6, ads2: 0.11 } };

// Tableau 3.3 : k_h en fonction de h0, interpolation linéaire
export function kh(h0) {
  const T = [[100, 1.0], [200, 0.85], [300, 0.75], [500, 0.70]];
  if (h0 <= 100) return 1.0;
  if (h0 >= 500) return 0.70;
  for (let i = 1; i < T.length; i++) if (h0 <= T[i][0]) {
    const [x0, y0] = T[i - 1], [x1, y1] = T[i];
    return y0 + (y1 - y0) * (h0 - x0) / (x1 - x0);
  }
  return 0.70;
}

export function fluage({ fck, RH, h0, t0, t, ciment = "N" }) {
  const fcm = fck + 8, a1 = (35 / fcm) ** 0.7, a2 = (35 / fcm) ** 0.2, a3 = (35 / fcm) ** 0.5;
  const base = (1 - RH / 100) / (0.1 * h0 ** (1 / 3));
  const phiRH = fcm <= 35 ? 1 + base : (1 + base * a1) * a2;
  const bfcm = 16.8 / Math.sqrt(fcm);
  const t0c = Math.max(0.5, t0 * (9 / (2 + t0 ** 1.2) + 1) ** CIMENTS[ciment].alpha);
  const bt0 = 1 / (0.1 + t0c ** 0.2);
  const phi0 = phiRH * bfcm * bt0;
  const a3e = fcm <= 35 ? 1 : a3;
  const bH = Math.min(1.5 * (1 + (0.012 * RH) ** 18) * h0 + 250 * a3e, 1500 * a3e);
  const bc = t <= t0 ? 0 : ((t - t0) / (bH + t - t0)) ** 0.3;
  return { fcm, phiRH, bfcm, t0c, bt0, phi0, bH, bc, phi: phi0 * bc };
}

export function retrait({ fck, RH, h0, ts, t, ciment = "N" }) {
  const fcm = fck + 8, { ads1, ads2 } = CIMENTS[ciment];
  const bRH = 1.55 * (1 - (RH / 100) ** 3);
  const ecd0 = 0.85 * (220 + 110 * ads1) * Math.exp(-ads2 * fcm / 10) * 1e-6 * bRH;
  const k = kh(h0);
  const bds = t <= ts ? 0 : (t - ts) / ((t - ts) + 0.04 * Math.sqrt(h0 ** 3));
  const ecd = bds * k * ecd0;
  const ecaInf = 2.5 * (fck - 10) * 1e-6;
  const bas = 1 - Math.exp(-0.2 * Math.sqrt(t));
  const eca = bas * ecaInf;
  return { bRH, ecd0, kh: k, bds, ecd, ecaInf, bas, eca, ecs: ecd + eca };
}

// d = { fck, RH (%), Ac (mm²), u (mm, périmètre exposé au séchage), t0 (âge au chargement, j), ts (fin de cure, j),
//   t (âge considéré, j ; 25 550 j ≈ 70 ans pour « l'infini »), ciment: "S" | "N" | "R", sigmaC (MPa, contrainte de compression
//   permanente, facultative), Ecm (MPa, facultatif pour le module effectif) }
export function calculerFluageRetrait(d) {
  const { fck, RH, Ac, u, t0, ts, t } = d;
  const ciment = d.ciment ?? "N", sigmaC = d.sigmaC ?? 0;
  if (![fck, RH, Ac, u, t0, ts, t, sigmaC].every(Number.isFinite) || Ac <= 0 || u <= 0 || t0 <= 0 || ts <= 0 || t <= 0 || sigmaC < 0)
    return { erreur: "Vérifiez les données : section, périmètre, âges et contrainte positifs." };
  if (!(ciment in CIMENTS)) return { erreur: "Type de ciment : S, N ou R." };
  if (fck < 12 || fck > 90) return { erreur: "Classe de béton traitée : C12/15 à C90/105." };
  if (RH < 20 || RH > 100) return { erreur: "Humidité relative entre 20 et 100 %." };
  if (t <= t0 || t <= ts) return { erreur: "L'âge considéré t doit dépasser l'âge au chargement t0 et la fin de cure ts." };
  if (ts > t0 + 1e6) return { erreur: "Âges incohérents." };
  const h0 = 2 * Ac / u;
  const fl = fluage({ fck, RH, h0, t0, t, ciment });
  const re = retrait({ fck, RH, h0, ts, t, ciment });
  // résistance au chargement (3.1.2) : f_cm(t0) = β_cc·f_cm, s = 0,20 / 0,25 / 0,38 pour R / N / S
  const s = { R: 0.20, N: 0.25, S: 0.38 }[ciment];
  const bcc = Math.exp(s * (1 - Math.sqrt(28 / t0)));
  const fckt0 = t0 >= 28 ? fck : bcc * fl.fcm - 8;
  const ks = sigmaC > 0 ? sigmaC / Math.max(fckt0, 1e-9) : 0;
  const phiNl = ks > 0.45 ? fl.phi * Math.exp(1.5 * (ks - 0.45)) : fl.phi;
  const Ecm = d.Ecm ?? 22000 * (fl.fcm / 10) ** 0.3;
  const EcEff = Ecm / (1 + phiNl);
  // courbes : t de t0 à t (échelle logarithmique)
  const courbe = [];
  const tMin = Math.max(Math.min(t0, ts), 1);
  for (let i = 0; i <= 60; i++) {
    const ti = tMin * (t / tMin) ** (i / 60);
    courbe.push({ t: ti, phi: ti > t0 ? fluage({ fck, RH, h0, t0, t: ti, ciment }).phi : 0, ecs: retrait({ fck, RH, h0, ts, t: ti, ciment }).ecs });
  }
  return { fck, RH, Ac, u, h0, t0, ts, t, ciment, sigmaC, fl, re, bcc, fckt0, ks, phiNl, nonLineaire: ks > 0.45, Ecm, EcEff, courbe };
}
