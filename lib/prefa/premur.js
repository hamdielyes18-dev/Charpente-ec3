// Prémur (mur à coffrage intégré) : deux parois préfabriquées en béton armé reliées par des raidisseurs (treillis), remplies
// de béton sur chantier. Calculs seuls, sans affichage (NF EN 1992-1-1 et AN française).
// Phase provisoire (coulage) : poussée du béton frais, effort dans les raidisseurs, flexion des parois entre raidisseurs.
// Phase définitive : mur plein d'épaisseur totale e : compression (méthode simplifiée §12.6.5.2, armatures négligées, prudent),
// et, pour un mur enterré, flexion et tranchant sous la poussée des terres (appuis en tête et en pied), cisaillement à
// l'interface paroi / béton coulé (§6.2.5) avec les diagonales des raidisseurs comme armatures de couture.
import { beton, acier, POIDS_BA, GAMMA_C } from "../ba/materiaux.js";
import { momentResistant } from "../ba/section.js";
import { SURFACES } from "./planchers.js";

const ok = (...x) => x.every(Number.isFinite);
export const GAMMA_FRAIS = 1.5;   // poussée du béton frais traitée comme action variable de construction (prudent)

// d = { H (m), e, p (mm, épaisseur totale et d'une paroi), a (m, entraxe des raidisseurs), s (mm, pas des diagonales),
//   phiD (mm, diamètre des diagonales), hFrais (m, hauteur de béton frais), Rraid (kN/m, résistance fabricant, facultatif),
//   AsP (mm²/m, aciers horizontaux d'une paroi), fckP (béton des parois), fck (béton coulé), N (kN/m ELU), e0 (mm),
//   enterre (bool), K, gammaSol (kN/m³), Hterre (m), q (kN/m²), As (mm²/m, aciers verticaux de la paroi tendue), c (mm), phi (mm),
//   surface (clé de SURFACES) }
export function calculerPremur(d) {
  const { H, e, p, a, s, phiD, hFrais } = d;
  if (!ok(H, e, p, a, s, phiD, hFrais) || H <= 0 || e <= 0 || p <= 0 || a <= 0 || s <= 0 || phiD <= 0 || hFrais <= 0)
    return { erreur: "Vérifiez la hauteur, les épaisseurs et les raidisseurs (valeurs > 0)." };
  if (2 * p >= e - 40) return { erreur: "Le noyau coulé en place doit faire au moins 40 mm (e − 2·p ≥ 40 mm)." };
  const fckP = d.fckP ?? 30, fck = d.fck ?? 25, betP = beton(fckP), bet = beton(fck), ac = acier(500);
  const verifs = [];
  const ajoute = (cle, nom, sol, res, unite, ref) => verifs.push({ cle, nom, sol, res, unite, ref, taux: sol / res });

  // --- Phase provisoire : pression hydrostatique du béton frais sur la hauteur non prise ---
  const hf = Math.min(hFrais, H), pk = POIDS_BA * hf, pd = GAMMA_FRAIS * pk;   // kN/m²
  const Fraid = pd * a;                                                         // kN par mètre de hauteur et par raidisseur
  // Résistance des diagonales (2 diagonales par pas s, inclinées : elles traversent le noyau sur e − 2·30 mm et montent de s/2)
  const traverse = Math.max(e - 60, 10), sinT = traverse / Math.hypot(traverse, s / 2);
  const Rdiag = 2 * Math.PI * phiD * phiD / 4 * ac.fyd * sinT / s;            // kN/m (N/mm → kN/m)
  const Rraid = d.Rraid > 0 ? d.Rraid : Rdiag;
  ajoute("raid", "Raidisseur : traction due au béton frais", Fraid, Rraid, "kN/m", d.Rraid > 0 ? "valeur du fabricant (Avis Technique)" : "diagonales, f_yd·A·sin θ (ancrages supposés suffisants)");
  // Paroi en flexion horizontale entre raidisseurs (continue) : M = p·a²/10, aciers du treillis soudé à mi-épaisseur
  const Mparoi = pd * a * a / 10;
  let mrP = null;
  if (d.AsP > 0) {
    mrP = momentResistant(d.AsP, 0, 1000, p / 2, 0, betP, ac);
    ajoute("paroi", "Paroi en flexion entre raidisseurs (par m de hauteur)", Mparoi, mrP.MRd / 1e6, "kN·m/m", "§6.1, aciers à mi-épaisseur de la paroi");
  }

  // --- Phase définitive : compression du mur plein d'épaisseur e (§12.6.5.2) ---
  const N = d.N ?? 0, e0 = d.e0 ?? 0, l0 = H, ei = l0 * 1000 / 400, etot = e0 + ei;
  const fcdPl = 0.8 * fck / GAMMA_C;                                            // α_cc,pl = 0,8 (AN)
  const Phi = Math.max(0, Math.min(1.14 * (1 - 2 * etot / e) - 0.02 * l0 * 1000 / e, 1 - 2 * etot / e));
  const NRd = 1000 * e * fcdPl * Phi / 1000;                                    // kN/m
  if (N > 0) ajoute("N", "Compression du mur (méthode simplifiée, armatures négligées)", N, NRd, "kN/m", "§12.6.5.2, l_0 = H (appuis en tête et en pied)");

  // --- Mur enterré : poussée des terres triangulaire + surcharge, mur articulé en tête et en pied ---
  let terre = null;
  if (d.enterre) {
    const { K, gammaSol, Hterre, q = 0, As, c, phi, surface = "rugueuse" } = d;
    if (!ok(K, gammaSol, Hterre, As, c, phi) || K <= 0 || gammaSol <= 0 || Hterre <= 0 || Hterre > H + 1e-9 || As <= 0)
      return { erreur: "Mur enterré : vérifiez K, le poids du sol, la hauteur de terre (≤ H) et les aciers." };
    // Triangle de 0 (à H − Hterre du pied) à K·γ·Hterre (pied) sur une portée H : moment maximal par intégration numérique
    const qt = 1.35 * K * gammaSol, qs = 1.5 * K * q;
    const pression = y => (y <= Hterre ? qt * (Hterre - y) + qs : 0);             // y depuis le pied
    const n = 400, dy = H / n;
    let R0 = 0, F = 0; for (let i = 0; i < n; i++) { const y = (i + 0.5) * dy, w = pression(y) * dy; F += w; R0 += w * (H - y) / H; }
    let M = 0, Mmax = 0, V = R0; for (let i = 0; i < n; i++) { const w = pression((i + 0.5) * dy) * dy; M += (V - w / 2) * dy; V -= w; Mmax = Math.max(Mmax, M); }
    const dd = e - c - phi / 2;
    const mr = momentResistant(As, 0, 1000, dd, 0, bet, ac);
    const k = Math.min(1 + Math.sqrt(200 / dd), 2), rho = Math.min(As / (1000 * dd), 0.02);
    const vmin = 0.34 / GAMMA_C * Math.sqrt(fck);
    const VRdc = Math.max(0.18 / GAMMA_C * k * (100 * rho * fck) ** (1 / 3), vmin) * dd;   // kN/m
    const sf = SURFACES[surface] ?? SURFACES.rugueuse;
    const vEdi = R0 * 1e3 / (0.9 * dd * 1000), fctd = 0.7 * bet.fctm / GAMMA_C, nu = 0.6 * (1 - fck / 250);
    const rhoI = 2 * Math.PI * phiD * phiD / 4 / (a * 1000 * s);                  // diagonales traversant l'interface
    const vRdi = Math.min(sf.c * fctd + rhoI * ac.fyd * sf.mu, 0.5 * nu * bet.fcd);
    ajoute("M", "Flexion sous la poussée des terres", Mmax, mr.MRd / 1e6, "kN·m/m", "§6.1, paroi intérieure tendue");
    ajoute("V", "Effort tranchant en pied sans armatures", R0, VRdc, "kN/m", "§6.2.2, v_min (AN)");
    ajoute("interface", "Cisaillement paroi / béton coulé", vEdi, vRdi, "MPa", "§6.2.5, diagonales en couture");
    terre = { qt, qs, F, R0, R1: F - R0, Mmax, dd, MRd: mr.MRd / 1e6, k, rho, vmin, VRdc, vEdi, vRdi, rhoI, sf, fctd };
  }
  const tauxMax = Math.max(...verifs.map(v => v.taux));
  return { H, e, p, a, s, phiD, noyau: e - 2 * p, hf, pk, pd, Fraid, Rdiag, Rraid, sinT, Mparoi, mrP, N, e0, ei, etot, l0, fcdPl, Phi, NRd,
    terre, verifs, tauxMax, ok: tauxMax <= 1 };
}
