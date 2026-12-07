// Poutre, solive ou panne en bois sur deux appuis (EN 1995-1-1) : charges uniformes G et Q verticales, section b × h.
// Panne de toiture inclinée de α : charge décomposée perpendiculairement au versant (flexion autour de y) et dans le
// plan du versant (flexion autour de z) → flexion déviée (§6.1.6, k_m = 0,7). Vérifications ELU pour les deux
// combinaisons 1,35G (k_mod permanent) et 1,35G + 1,5Q (k_mod de l'action Q), la plus défavorable est retenue :
// flexion (6.11, 6.12), déversement (6.33), cisaillement (6.13, k_cr), compression transversale sur appui (6.3).
// ELS (§7.2 et §2.2.3) : flèches instantanée sous Q et finale nette avec fluage (k_def, ψ2), flexion + effort tranchant.
// Ajouts : entaille sur appui côté inférieur (§6.5.2, éq. 6.60 et 6.62, sans pente i = 0) ; vibrations des planchers
// (§7.3.3, fréquence propre f1 ≥ 8 Hz, masse des charges permanentes), vérification facultative pour les solives.

import { CLASSES, ACTIONS_Q, kmod, kdef, gammaM, kh, KCR, KM, deversement } from "./materiaux.js";

const ok = (...x) => x.every(Number.isFinite);

// d = { classe, b, h (mm), L (m), alpha (°), G, Q (kN/m, verticales, hors poids propre), typeQ, sc (1 | 2 | 3),
//       Ld (m, longueur entre maintiens latéraux de la face comprimée, défaut L), chargeDessus (bool), lAppui (mm),
//       limInst (300), limFin (250), hef (mm, hauteur réduite à l'appui entaillé, vide si pas d'entaille),
//       xEnt (mm, distance de la réaction à l'angle de l'entaille), plancher (bool : vibration §7.3) }
export function calculerPoutreBois(d) {
  const m = CLASSES[d.classe], act = ACTIONS_Q[d.typeQ];
  const { b, h, L, G, Q, sc } = d;
  const alpha = d.alpha ?? 0, Ld = d.Ld || L, lAppui = d.lAppui ?? 100, limInst = d.limInst ?? 300, limFin = d.limFin ?? 250;
  if (!m || !act || ![1, 2, 3].includes(sc)) return { erreur: "Classe de bois, action variable ou classe de service inconnue." };
  if (!ok(b, h, L, G, Q, alpha, Ld, lAppui) || b <= 0 || h <= 0 || L <= 0 || G < 0 || Q < 0 || Ld <= 0 || lAppui <= 0 || alpha < 0 || alpha >= 90)
    return { erreur: "Vérifiez les données (dimensions et portée positives, charges ≥ 0, pente entre 0 et 90°)." };

  const A = b * h, Wy = b * h * h / 6, Wz = h * b * b / 6, Iy = b * h ** 3 / 12, Iz = h * b ** 3 / 12;   // mm², mm³, mm⁴
  const pp = m.rhomean * 9.81e-3 * A * 1e-6;          // kN/m (ρ_mean·g·A)
  const Gt = G + pp;
  const c = Math.cos(alpha * Math.PI / 180), s = Math.sin(alpha * Math.PI / 180);
  const gM = gammaM(m), khy = kh(m, h), khz = kh(m, b);
  const lef = 0.9 * Ld * 1000 + (d.chargeDessus === false ? 0 : 2 * h);   // tableau 6.1, charge uniforme, appuis simples
  const dev = deversement(m, b, h, lef);
  const lef90 = lAppui + Math.min(30, lAppui);          // §6.1.5(1) : appui d'extrémité, +30 mm du côté de la portée

  // Entaille sur appui, face inférieure, du même côté que l'appui (figure 6.11 a) : k_v (éq. 6.62), i = 0
  let ent = null;
  if (d.hef) {
    const hef = d.hef, x = d.xEnt ?? 0;
    if (!ok(hef, x) || hef <= 0 || hef >= h || x < 0) return { erreur: "Entaille : 0 < h_ef < h et x ≥ 0." };
    const a = hef / h, kn = m.type === "lc" ? 6.5 : 5;
    const kv = Math.min(1, kn / (Math.sqrt(h) * (Math.sqrt(a * (1 - a)) + 0.8 * x / h * Math.sqrt(1 / a - a * a))));
    ent = { hef, x, a, kn, kv };
  }

  // Combinaisons ELU : [nom, q (kN/m vertical), k_mod]
  const combis = [
    ["1,35G", 1.35 * Gt, kmod(sc, "permanente")],
    ["1,35G + 1,5Q", 1.35 * Gt + 1.5 * Q, kmod(sc, act.duree)],
  ];
  const elu = combis.map(([nom, q, km]) => {
    const qz = q * c, qy = q * s;                        // kN/m
    const My = qz * L * L / 8, Mz = qy * L * L / 8;      // kN·m
    const Vz = qz * L / 2, Vy = qy * L / 2, R = q * L / 2;   // kN
    const smy = My * 1e6 / Wy, smz = Mz * 1e6 / Wz;      // MPa
    const fmyd = km * khy * m.fmk / gM, fmzd = km * khz * m.fmk / gM, fvd = km * m.fvk / gM, fc90d = km * m.fc90k / gM;
    const tz = 1.5 * Vz * 1e3 / (KCR * b * h), ty = 1.5 * Vy * 1e3 / (KCR * b * h);
    const tau = Math.hypot(tz, ty);                      // composition vectorielle, prudente
    const sc90 = R * 1e3 / (b * lef90);
    const taux = {
      flexion: Math.max(smy / fmyd + KM * smz / fmzd, KM * smy / fmyd + smz / fmzd),
      deversement: smy / (dev.kcrit * fmyd) + (smz > 0 ? KM * smz / fmzd : 0),
      cisaillement: tau / fvd,
      appui: sc90 / fc90d,                               // k_c,90 = 1 (prudent)
    };
    // τ à l'appui entaillé (éq. 6.60) sur la hauteur réduite, avec la même composition des deux directions
    const tauEnt = ent ? Math.hypot(1.5 * Vz * 1e3 / (KCR * b * ent.hef), 1.5 * Vy * 1e3 / (KCR * b * ent.hef)) : 0;
    if (ent) taux.entaille = tauEnt / (ent.kv * fvd);
    return { nom, q, km, qz, qy, My, Mz, Vz, Vy, R, smy, smz, fmyd, fmzd, fvd, fc90d, tz, ty, tau, sc90, tauEnt, taux };
  });
  const pire = cle => elu.reduce((a, e) => (e.taux[cle] > a.taux[cle] ? e : a));

  // ELS : flèche à mi-portée = flexion + cisaillement (κ = 1,2), E_0,mean et G_mean, dans les deux directions
  const fl = (q, I) => 5 * q * (L * 1000) ** 4 / (384 * m.E0mean * I) + 1.2 * q * (L * 1000) ** 2 / (8 * m.Gmean * A);
  const uinst = q => Math.hypot(fl(q * c, Iy), fl(q * s, Iz));       // q en N/mm = kN/m
  const uG = uinst(Gt), uQ = uinst(Q), kd = kdef(sc);
  const winst = uQ, wfinG = uG * (1 + kd), wfinQ = uQ * (1 + act.psi2 * kd), wnetfin = wfinG + wfinQ;
  const Lmm = L * 1000;

  const verifs = [];
  const ajoute = (cle, nom, sol, res, unite, ref) => verifs.push({ cle, nom, sol, res, unite, ref, taux: sol / res });
  const ef = pire("flexion"), ed = pire("deversement"), ev = pire("cisaillement"), ea = pire("appui");
  ajoute("flexion", `Flexion${s > 0 ? " déviée" : ""} (${ef.nom})`, ef.taux.flexion, 1, "", "§6.1.6 (6.11), (6.12)");
  ajoute("deversement", `Déversement (${ed.nom})`, ed.taux.deversement, 1, "", "§6.3.3 (6.33)");
  ajoute("cisaillement", `Cisaillement (${ev.nom})`, ev.tau, ev.fvd, "MPa", "§6.1.7, kcr = 0,67");
  ajoute("appui", `Compression transversale sur appui (${ea.nom})`, ea.sc90, ea.fc90d, "MPa", "§6.1.5, kc,90 = 1");
  ajoute("winst", `Flèche instantanée sous Q (L/${limInst})`, winst, Lmm / limInst, "mm", "§7.2");
  ajoute("wfin", `Flèche finale nette (L/${limFin})`, wnetfin, Lmm / limFin, "mm", "§7.2, §2.2.3(5)");
  if (ent) { const ee = pire("entaille"); ajoute("entaille", `Cisaillement à l'appui entaillé (${ee.nom})`, ee.tauEnt, ent.kv * ee.fvd, "MPa", "§6.5.2 (6.60), (6.62)"); }

  // Vibrations (§7.3.3, éq. 7.5) : f1 = π/(2L²)·√(EI/m), ici rapporté à la solive (EI de la solive, m masse linéique des
  // charges permanentes G + poids propre) : identique à la formule par mètre de largeur pour des solives d'entraxe régulier.
  let vib = null;
  if (d.plancher) {
    const EI = m.E0mean * Iy * 1e-6;                     // N·m²
    const masse = Gt * 1000 / 9.81;                      // kg/m
    const f1 = Math.PI / (2 * L * L) * Math.sqrt(EI / masse);
    vib = { EI, masse, f1 };
    verifs.push({ cle: "vibration", nom: "Vibrations : fréquence propre", sol: f1, res: 8, unite: "Hz", ref: "§7.3.3, f1 ≥ 8 Hz", taux: 8 / f1 });
  }
  const tauxMax = Math.max(...verifs.map(v => v.taux));
  return {
    m, act, b, h, L, alpha, A, Wy, Wz, Iy, Iz, pp, Gt, gM, khy, khz, lef, dev, lef90, elu, ent, vib,
    uG, uQ, kd, winst, wfinG, wfinQ, wnetfin, verifs, tauxMax, ok: tauxMax <= 1,
  };
}
