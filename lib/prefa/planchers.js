// Planchers préfabriqués (NF EN 1992-1-1 et AN française) : calculs seuls, sans affichage.
// Trois familles courantes sur le marché français :
//  - plancher à poutrelles précontraintes et entrevous (hourdis) avec table de compression coulée en place ;
//  - prédalle en béton armé + béton coulé en place (dalle pleine mixte) ;
//  - dalle alvéolée précontrainte (largeur 1,20 m), avec ou sans dalle de compression.
// Les résistances des produits précontraints (moment et effort tranchant par poutrelle ou par dalle, portée sans étai en
// phase provisoire) sont celles des fiches techniques et Avis Techniques des fabricants : elles sont saisies par
// l'utilisateur, le module calcule les sollicitations et les compare. La prédalle en béton armé est calculée entièrement
// (flexion, effort tranchant, élancement, cisaillement à l'interface). Plancher isostatique sous charges uniformes.

import { beton, acier, POIDS_BA, GAMMA_C } from "../ba/materiaux.js";
import { momentResistant, dimensionnerFlexion } from "../ba/section.js";
import { elancementLimite } from "../ba/dalle.js";
import { POUTRELLES_DTA, CAS_DTA, ALVEOLAIRES_RECTOR, KP1_GP_SYSTEMES, KP1_GP_CAS, SEAC_GF, ALVEOLAIRES_KP1, proposerDalleKP1, KP1_DA_ROULANTES } from "./gammes.js";

export const GAMMA_G = 1.35, GAMMA_Q = 1.5;
export const TYPES = { poutrelles: "Poutrelles et entrevous", predalle: "Prédalle BA + béton coulé en place", alveolaire: "Dalle alvéolée précontrainte" };

// Poids propres indicatifs (kN/m²), à remplacer par la valeur de la fiche du fabricant (« À vérifier »)
// Poutrelles + entrevous béton : hauteur entrevous + table (cm)
export const POUTRELLES = [
  { id: "12+4", he: 120, hc: 40, G0: 2.5 },
  { id: "16+4", he: 160, hc: 40, G0: 2.85 },
  { id: "20+4", he: 200, hc: 40, G0: 3.3 },
  { id: "25+5", he: 250, hc: 50, G0: 4.0 },
];
// Dalles alvéolées de 1,20 m : hauteurs proposées par les fabricants français (16 à 40 cm), poids estimé avec ~40 à 47 % de vide
export const ALVEOLAIRES = [
  { h: 160, G0: 2.4 }, { h: 200, G0: 2.9 }, { h: 265, G0: 3.7 }, { h: 320, G0: 4.3 }, { h: 400, G0: 5.3 },
];
// Interface béton ancien / béton nouveau (§6.2.5(2)) : coefficients c et μ
export const SURFACES = {
  tresLisse: { nom: "Très lisse (coffrage métallique)", c: 0.025, mu: 0.5 },
  lisse: { nom: "Lisse (extrudée, coffrage glissant)", c: 0.2, mu: 0.6 },
  rugueuse: { nom: "Rugueuse (≥ 3 mm tous les 40 mm)", c: 0.4, mu: 0.7 },
  indentee: { nom: "Avec indentations", c: 0.5, mu: 0.9 },
};
export const CHARGE_CHANTIER = 1.5;   // kN/m² en phase de bétonnage (EN 1991-1-6 §4.11.1, valeur haute retenue par prudence)

const ok = (...x) => x.every(Number.isFinite);
const fmtC = v => String(Math.round(v * 100) / 100).replace(".", ",");

// Sollicitations d'une bande de largeur b (m) sur deux appuis, portée L (m), charges surfaciques (kN/m²)
function efforts(L, b, Gt, Q) {
  const pu = (GAMMA_G * Gt + GAMMA_Q * Q) * b, ps = (Gt + Q) * b;
  return { pu, ps, MEd: pu * L * L / 8, VEd: pu * L / 2, Mser: ps * L * L / 8 };
}

// d = { type, L (m), G2, Q (kN/m², hors poids propre), psi2, ... selon le type }
export function calculerPlancherPrefa(d) {
  const { type, L, G2, Q } = d;
  if (!TYPES[type]) return { erreur: "Type de plancher inconnu." };
  if (!ok(L, G2, Q) || L <= 0 || G2 < 0 || Q < 0) return { erreur: "Vérifiez la portée (> 0) et les charges (≥ 0)." };
  const verifs = [];
  const ajoute = (cle, nom, sol, res, unite, ref) => verifs.push({ cle, nom, sol, res, unite, ref, taux: sol / res });
  let r;

  if (type === "poutrelles") {
    // Produit sous Avis Technique (valeurs d'utilisation par nervure, en daN et daN·m) ou saisie libre (MRd, VRd en kN·m, kN)
    const pr = d.produit ? POUTRELLES_DTA.find(x => x.id === d.produit) : null;
    const gp = d.produit ? KP1_GP_SYSTEMES.findIndex(x => x.id === d.produit) : -1;
    const gf = d.produit ? SEAC_GF.find(x => x.id === d.produit) : null;
    if (d.produit && !pr && gp < 0 && !gf) return { erreur: "Produit inconnu." };
    const gs = gp >= 0 ? KP1_GP_SYSTEMES[gp] : null;
    const e = pr ? pr.chi / 100 : d.e, G0 = pr ? pr.poids / 100 : d.G0 > 0 ? d.G0 : gs?.G0, ht = pr ? pr.ht * 10 : gs ? gs.ht : d.ht;
    if (!ok(e, G0, ht) || e <= 0 || G0 <= 0 || ht <= 0) return { erreur: "Vérifiez l'entraxe, la hauteur totale et le poids propre." };
    const psi2 = d.psi2 ?? 0.3, Gt = G0 + G2, f = efforts(L, e, Gt, Q);
    const Mqp = (Gt + psi2 * Q) * e * L * L / 8;
    const htMin = L * 1000 / 22.5;                       // règle pratique de prédimensionnement (non normative)
    let lim = null;
    if (pr) {
      const k = x => x / 100;                            // daN → kN, daN·m → kN·m
      lim = { MRd: k(pr.MRdu), VRd: k(Math.min(pr.Vwu, pr.Vcu, pr.Vpu)), Mcar: k(Math.min(pr.Mbc, pr.Mfic)),
        Mqp: k(Math.min(pr.Mbcq, pr.Mfiqp)), Mqp0: k(Math.min(pr.Mfi0, pr.Mfi0b)) };
      ajoute("M", "Moment ELU par nervure", f.MEd, lim.MRd, "kN·m", "M_Rd,u (DTA, tableau 3)");
      ajoute("V", "Effort tranchant ELU par nervure", f.VEd, lim.VRd, "kN", "min(V_wu ; V_cu ; V_pu) (DTA, tableau 3)");
      ajoute("Mcar", "Moment ELS caractéristique", f.Mser, lim.Mcar, "kN·m", "min(M_bc ; M_fi,c) (DTA)");
      ajoute("Mqp", "Moment ELS quasi permanent", Mqp, lim.Mqp, "kN·m", "min(M_bcq ; M_fi,qp) (DTA)");
      if (d.exposition && d.exposition !== "XC1")
        ajoute("Mqp0", "Non-décompression (quasi permanent)", Mqp, lim.Mqp0, "kN·m", `M_fi,0 (DTA), classe ${d.exposition}`);
      // Flèche active (critère fa du DTA) : non recalculée ; contrôle par la portée limite du tableau 2 pour son cas de charge
      ajoute("portee", "Portée ≤ portée limite du DTA (flèche active, cas habitation)", L, pr.Llim, "m", "DTA, tableau 2 (pose étayée)");
    } else {
      if (gp >= 0) {
        // KP1 GP : plus petit cas de charge publié qui couvre G2 et Q
        const c = KP1_GP_CAS.find(k => G2 <= k.G2 + 1e-9 && Q <= k.Q + 1e-9);
        lim = { cas: c ?? null, systeme: KP1_GP_SYSTEMES[gp] };
        if (c) ajoute("portee", `Portée ≤ longueur maximale sans étais KP1 (cas ${fmtC(c.G2)} + ${fmtC(c.Q)} kN/m²)`, L, c.Lmax[gp], "m",
          "brochure KP1 gamme GP, avec encastrement");
      } else if (gf) {
        lim = { gf };
        ajoute("portee", "Portée ≤ portée maximale annoncée par SEAC", L, gf.Lmax, "m", "fiche SEAC (valeur maximale de la gamme, selon charges)");
      }
      if (d.MRd > 0) ajoute("M", "Moment ELU par poutrelle", f.MEd, d.MRd, "kN·m", "fiche ou Avis Technique du fabricant");
      if (d.VRd > 0) ajoute("V", "Effort tranchant ELU par poutrelle", f.VEd, d.VRd, "kN", "fiche ou Avis Technique du fabricant");
    }
    const casCouvert = pr ? (G2 <= CAS_DTA.G2 + 1e-9 && Q <= CAS_DTA.Q + 1e-9) : gp >= 0 ? !!lim.cas : true;
    r = { Gt, ...f, Mqp, psi2, e, ht, htMin, G0, pr, gp: gp >= 0 ? KP1_GP_SYSTEMES[gp] : null, gf, lim, casCouvert };
  } else if (type === "alveolaire") {
    const pa = d.produit ? ALVEOLAIRES_RECTOR.find(x => x.id === d.produit) ?? ALVEOLAIRES_KP1.find(x => x.id === d.produit) : null;
    if (d.produit && !pa) return { erreur: "Produit inconnu." };
    const { hc, MRd, VRd } = d, b = 1.2, h = pa ? pa.h : d.h, G0 = pa?.G0 ?? d.G0;
    if (!ok(h, G0, hc) || h <= 0 || G0 <= 0 || hc < 0) return { erreur: "Vérifiez la hauteur, le poids propre et la dalle de compression." };
    const Gc = POIDS_BA * hc / 1000, Gt = G0 + Gc + G2, f = efforts(L, b, Gt, Q);
    if (MRd > 0) ajoute("M", "Moment par dalle de 1,20 m", f.MEd, MRd, "kN·m", "fiche ou Avis Technique du fabricant");
    if (VRd > 0) ajoute("V", "Effort tranchant par dalle de 1,20 m", f.VEd, VRd, "kN", "fiche ou Avis Technique du fabricant");
    if (pa) ajoute("Lmax", "Portée ≤ longueur maximale fabriquée", L, pa.Lmax, "m", "brochure du fabricant");
    // Prédimensionnement KP1 selon l'usage (portées de 6 à 18 m) et charges roulantes (ATEx n° 3552 (V1))
    const kp1 = d.usageKP1 ? proposerDalleKP1(d.usageKP1, L) : null;
    if (kp1 && !kp1.horsDomaine) ajoute("kp1", `Hauteur ≥ prédimensionnement KP1 (${kp1.montage.replace(/\.(\d)/g, ",$1")})`, kp1.h, h, "mm", "documentation KP1 dalles alvéolées");
    const roul = d.essieu > 0 ? KP1_DA_ROULANTES.filter(x => x.h <= h + 1e-9 && x.hc <= hc + 1e-9).pop() ?? null : null;
    if (d.essieu > 0) {
      if (roul) ajoute("essieu", `Charge par essieu ≤ admissible KP1 (${roul.montage})`, d.essieu, roul.essieu, "t", "ATEx de cas A n° 3552 (V1) (KP1)");
    }
    r = { Gt, Gc, ...f, b, h, hc, G0, pa, kp1, roul, roulHors: d.essieu > 0 && !roul, elancement: L * 1000 / (h + hc) };
  } else {
    // Prédalle BA (h_p) + béton coulé (h_c) : dalle pleine de hauteur h, armatures A_s de la prédalle
    const { hp, hc, As, c, phi, fck, surface, Asi, Lprov } = d, fyk = d.fyk ?? 500;
    if (!ok(hp, hc, As, c, phi, fck) || hp <= 0 || hc <= 0 || As <= 0 || c < 0 || phi <= 0 || fck <= 0)
      return { erreur: "Vérifiez les épaisseurs, les armatures et l'enrobage." };
    const sf = SURFACES[surface];
    if (!sf) return { erreur: "État de surface inconnu." };
    const h = hp + hc, dd = h - c - phi / 2;
    if (dd <= 0 || c + phi > hp) return { erreur: "Les armatures doivent se trouver dans l'épaisseur de la prédalle (enrobage + diamètre ≤ épaisseur de la prédalle)." };
    const bet = beton(fck), ac = acier(fyk), b = 1000;
    const G0 = POIDS_BA * h / 1000, Gt = G0 + G2, f = efforts(L, 1, Gt, Q);
    // Flexion ELU (§6.1)
    const mr = momentResistant(As, 0, b, dd, 0, bet, ac), MRd = mr.MRd / 1e6;
    const dim = dimensionnerFlexion(f.MEd * 1e6, b, dd, 0, bet, ac);
    const AsMin = Math.max(0.26 * bet.fctm / fyk, 0.0013) * b * dd;            // §9.3.1.1(1) → §9.2.1.1(1)
    // Effort tranchant sans armatures (§6.2.2), v_min de l'AN française pour les dalles : 0,34/γ_c·√f_ck
    const k = Math.min(1 + Math.sqrt(200 / dd), 2), rho = Math.min(As / (b * dd), 0.02);
    const vmin = 0.34 / GAMMA_C * Math.sqrt(fck);
    const VRdc = Math.max(0.18 / GAMMA_C * k * (100 * rho * fck) ** (1 / 3), vmin) * b * dd / 1e3;   // kN/m
    // Interface prédalle / béton coulé (§6.2.5) : β = 1 et σ_n = 0 (prudent), connecteurs perpendiculaires (α = 90°)
    const z = 0.9 * dd, vEdi = f.VEd * 1e3 / (z * b);
    const fctd = 1.0 * 0.7 * bet.fctm / GAMMA_C, nu = 0.6 * (1 - fck / 250);
    const rhoI = (Asi || 0) / 1e6;                                               // mm²/m² → sans dimension
    const vRdi = Math.min(sf.c * fctd + rhoI * ac.fyd * sf.mu, 0.5 * nu * bet.fcd);
    // Flèche par l'élancement limite (§7.4.2), K = 1 (appuis simples), 310/σ_s ≈ 500/(f_yk·A_s,req/A_s,prov) ≤ 1,5
    const AsReq = Math.max(dim.As ?? As, 1e-9);
    const facteur = Math.min(As / AsReq, 1.5) * 500 / fyk;
    const lsdLim = elancementLimite(rho, fck, 1, facteur), lsd = L * 1000 / dd;
    // Phase provisoire : prédalle seule portant le béton frais et la charge de chantier, entre lignes d'étais
    const Gfrais = POIDS_BA * h / 1000;
    const nEtais = Lprov > 0 ? Math.max(0, Math.ceil(L / Lprov - 1e-9) - 1) : null;
    const lProv = nEtais === null ? L : L / (nEtais + 1);
    const MProv = (GAMMA_G * Gfrais + GAMMA_Q * CHARGE_CHANTIER) * lProv * lProv / 8;

    ajoute("M", "Flexion (par mètre)", f.MEd, MRd, "kN·m/m", "§6.1, diagramme rectangulaire");
    ajoute("Asmin", "Section minimale A_s,min", AsMin, As, "mm²/m", "§9.3.1.1");
    ajoute("V", "Effort tranchant sans armatures (par mètre)", f.VEd, VRdc, "kN/m", "§6.2.2, v_min (AN)");
    ajoute("interface", `Cisaillement à l'interface (${sf.nom.split(" (")[0].toLowerCase()})`, vEdi, vRdi, "MPa", "§6.2.5, β = 1, σ_n = 0");
    ajoute("elancement", "Flèche par l'élancement L/d", lsd, lsdLim, "", "§7.4.2, K = 1");
    r = { Gt, G0, ...f, h, hp, hc, dd, bet, ac, MRd, mr, dim, AsMin, k, rho, vmin, VRdc, z, vEdi, fctd, nu, rhoI, vRdi, sf,
      AsReq, facteur, lsdLim, lsd, Gfrais, nEtais, lProv, MProv, As };
  }
  const tauxMax = verifs.length ? Math.max(...verifs.map(v => v.taux)) : null;
  return { type, L, G2, Q, ...r, verifs, tauxMax, ok: tauxMax === null ? null : tauxMax <= 1 };
}
