// Portique à deux versants symétrique (poteaux et traverses en profilés laminés, sans jarrets modélisés) :
// calculs seuls.
//  Analyse élastique au premier ordre par calculerStructure (pieds articulés ou encastrés, nœuds d'angle et de
//  faîtage rigides). Charges par portique d'entraxe e :
//   G : couverture + pannes (kN/m² de versant) et poids propre des profilés ;
//   S : neige sur la toiture (kN/m² en projection horizontale, valeur s = μ·C_e·C_t·s_k déjà calculée, répartition
//       uniforme : la neige dissymétrique n'est pas traitée) ;
//   W : vent transversal (de la gauche) : pression nette (c_pe − c_pi)·q_p perpendiculaire aux parois et versants,
//       c_pe saisis (EN 1991-1-4 tableaux 7.1 et 7.4a), deux valeurs de c_pi (+0,2 et −0,3, §7.2.9(6) Note 2).
//  Combinaisons ELU (EN 1990, ψ0 neige = 0,5, ψ0 vent = 0,6) : 1,35G + 1,5S ; 1,35G + 1,5S + 0,9W ;
//   1,35G + 1,5W + 0,75S ; 1,0G + 1,5W (soulèvement).
//  Imperfections (EN 1993-1-1 §5.3.2) : φ = φ0·α_h·α_m, φ0 = 1/200, α_h = 2/√h (2/3 ≤ α_h ≤ 1), α_m = √(0,5(1 + 1/m)),
//   m = 2 poteaux ; forces horizontales équivalentes φ·N en tête de chaque poteau, dans le sens du vent.
//  Stabilité du portique (§5.2.1(4)B, méthode de Horne) : forces horizontales fictives H = V/200 en tête des
//   poteaux, α_cr = (H_Ed/V_Ed)·(h/δ_H,Ed). α_cr ≥ 10 : premier ordre ; 3 ≤ α_cr < 10 : effets horizontaux
//   (vent et imperfections) amplifiés par 1/(1 − 1/α_cr) (§5.2.2(6)B) ; α_cr < 3 : analyse au second ordre requise
//   (refusée). Validité : pente ≤ 26° et traverse peu comprimée, λ̄ ≤ 0,3·√(A·f_y/N_Ed) (§5.2.1(4)B Note 2B).
//  Vérification des barres par calculerPoteau (flambement et interaction N–M, annexe B) avec longueurs de
//   flambement de nœuds non déplaçables (§5.2.2(7)) : poteau L_cr,y = h, traverse L_cr,y = longueur du versant ;
//   hors plan et déversement : longueurs entre maintiens saisies. Traverse : moment pris uniforme sur la longueur
//   (C_m = 1, C1 = 1, prudent).
//  ELS : flèche verticale au faîtage sous G + S ≤ L/200 ; déplacement en tête sous G + W ≤ h/150 (AN français).
// Unités : m, kN, kN/m² ; profilés du catalogue.

import { PROFILS } from "./profils.js";
import { calculerStructure, extremes } from "./structure2d.js";
import { calculerPoteau } from "./poteau.js";
import { E } from "./commun.js";

export function imperfection(h, m = 2) {
  const ah = Math.min(1, Math.max(2 / 3, 2 / Math.sqrt(h))), am = Math.sqrt(0.5 * (1 + 1 / m));
  return { phi0: 1 / 200, ah, am, phi: ah * am / 200 };
}

export const COMBINAISONS = [
  { nom: "1,35G + 1,5S", G: 1.35, S: 1.5, W: 0 },
  { nom: "1,35G + 1,5S + 0,9W", G: 1.35, S: 1.5, W: 0.9 },
  { nom: "1,35G + 1,5W + 0,75S", G: 1.35, S: 0.75, W: 1.5 },
  { nom: "1,0G + 1,5W", G: 1.0, S: 0, W: 1.5 },
];

// d = { L, h, f (m : portée, hauteur des poteaux, flèche de toiture), e (entraxe des portiques, m),
//   pieds: "articules" | "encastres", poteau, traverse (noms de profilés), fy,
//   G, S (kN/m²), qp (kN/m², pression dynamique de pointe), cpe: { D, E, toitVent, toitSous },
//   LzPoteau, LzTraverse (m : longueurs entre maintiens hors plan / déversement) }
export function calculerPortique(d) {
  const { L, h, f, e, fy, G, S, qp } = d;
  const pieds = d.pieds ?? "articules";
  const cpe = { D: 0.8, E: -0.5, toitVent: -0.8, toitSous: -0.5, ...(d.cpe ?? {}) };
  const pPot = PROFILS.find(p => p.n === d.poteau), pTra = PROFILS.find(p => p.n === d.traverse);
  if (!pPot || !pTra) return { erreur: "Profilé de poteau ou de traverse inconnu." };
  if (pPot.t === "UPN" || pTra.t === "UPN") return { erreur: "Profilés en I ou en H uniquement (IPE, HEA, HEB, HEM)." };
  if (![L, h, f, e, fy, G, S, qp, cpe.D, cpe.E, cpe.toitVent, cpe.toitSous].every(Number.isFinite) || L <= 0 || h <= 0 || f < 0 || e <= 0
    || G < 0 || S < 0 || qp < 0)
    return { erreur: "Vérifiez les données : portée, hauteur, entraxe positifs ; flèche et charges ≥ 0." };
  const LzP = d.LzPoteau ?? h, Lv = Math.hypot(L / 2, f), LzT = d.LzTraverse ?? Lv;
  if (!(LzP > 0 && LzT > 0)) return { erreur: "Longueurs entre maintiens positives." };
  const theta = Math.atan2(f, L / 2), pente = theta * 180 / Math.PI;
  const c = Math.cos(theta), s = Math.sin(theta);

  const app = pieds === "encastres" ? { ux: true, uy: true, rz: true } : { ux: true, uy: true };
  const noeuds = [{ x: 0, y: 0, appui: app }, { x: 0, y: h }, { x: L / 2, y: h + f }, { x: L, y: h }, { x: L, y: 0, appui: app }];
  const sec = p => ({ E, A: p.A * 100, I: p.Iy * 1e4 });
  const barres = [{ i: 0, j: 1, ...sec(pPot) }, { i: 1, j: 2, ...sec(pTra) }, { i: 2, j: 3, ...sec(pTra) }, { i: 4, j: 3, ...sec(pPot) }];
  const ppP = pPot.m * 9.81e-3, ppT = pTra.m * 9.81e-3;
  const imp = imperfection(h);

  // Charges réparties élémentaires (kN/m), facteur f appliqué ; amp : amplification des effets horizontaux
  const chargesG = k => [{ b: 0, qy: -k * ppP }, { b: 3, qy: -k * ppP }, { b: 1, qy: -k * (G * e + ppT) }, { b: 2, qy: -k * (G * e + ppT) }];
  const chargesS = k => [{ b: 1, qy: -k * S * e, projetee: true }, { b: 2, qy: -k * S * e, projetee: true }];
  const chargesW = (k, cpi, amp) => {
    const w = x => (x - cpi) * qp * e * k;                         // pression nette, > 0 vers la paroi
    const pV = w(cpe.toitVent), pS = w(cpe.toitSous);
    return [
      { b: 0, qx: amp * w(cpe.D) }, { b: 3, qx: -amp * w(cpe.E) },
      { b: 1, qx: amp * pV * s, qy: -pV * c }, { b: 2, qx: -amp * pS * s, qy: -pS * c },
    ];
  };
  const analyse = (charges, nodales = []) => calculerStructure({ noeuds, barres, chargesReparties: charges, chargesNodales: nodales });

  const cas = [];
  for (const co of COMBINAISONS) for (const cpi of co.W ? [0.2, -0.3] : [null]) {
    const base = [...chargesG(co.G), ...chargesS(co.S), ...(co.W ? chargesW(co.W, cpi, 1) : [])];
    const r1 = analyse(base);
    if (r1.erreur) return { erreur: r1.erreur };
    const V = r1.reactions[0].Ry + r1.reactions[4].Ry;
    // Horne : forces fictives V_i/200 en tête de poteau, charges verticales seules
    const nf = [{ n: 1, Fx: r1.reactions[0].Ry / 200 }, { n: 3, Fx: r1.reactions[4].Ry / 200 }];
    const rH = analyse([], nf);
    const delta = (rH.deplacements[1].ux + rH.deplacements[3].ux) / 2;
    const alphaCr = V > 0 && delta > 0 ? (1 / 200) * h / delta : Infinity;
    const amp = alphaCr >= 10 ? 1 : alphaCr >= 3 ? 1 / (1 - 1 / alphaCr) : null;
    if (amp === null) { cas.push({ ...co, cpi, V, alphaCr, amp, refuse: true }); continue; }
    // Analyse finale : effets horizontaux amplifiés, imperfections φ·N en tête des poteaux (sens +x)
    const charges = [...chargesG(co.G), ...chargesS(co.S), ...(co.W ? chargesW(co.W, cpi, amp) : [])];
    const fImp = [{ n: 1, Fx: amp * imp.phi * Math.abs(r1.reactions[0].Ry) }, { n: 3, Fx: amp * imp.phi * Math.abs(r1.reactions[4].Ry) }];
    const r = analyse(charges, fImp);
    const ext = r.efforts.map(ef => extremes(ef, 60));
    cas.push({ ...co, cpi, V, alphaCr, amp, r, ext, refuse: false });
  }
  const valides = cas.filter(k => !k.refuse);
  if (!valides.length || cas.some(k => k.refuse))
    return { erreur: "α_cr < 3 pour au moins une combinaison : portique trop souple, analyse au second ordre nécessaire (non traitée).", cas };

  // Vérification des barres pour chaque combinaison
  const verifierBarre = (k, ef, ex) => {
    const poteau = k === 0 || k === 3, prof = poteau ? pPot : pTra;
    const N = Math.max(0, -Math.min(ef.Ni, ef.Nj));                  // compression (kN)
    const Mmax = Math.max(Math.abs(ex.max), Math.abs(ex.min));
    const finsDominent = Math.max(Math.abs(ef.Mi), Math.abs(ef.Mj)) >= 0.99 * Mmax;
    const moments = poteau && finsDominent
      ? { MyPied: ef.Mi, MyTete: ef.Mj } : { MyPied: Mmax, MyTete: Mmax };
    const res = calculerPoteau({ profil: prof, fy, N, Lcry: poteau ? h : Lv, Lcrz: poteau ? LzP : LzT,
      moments: { ...moments, MzTete: 0, MzPied: 0, LLT: poteau ? LzP : LzT, deplacableY: false, deplacableZ: false, sensibleDeversement: true } });
    return { N, Mmax, Vmax: Math.max(Math.abs(ef.Vi), Math.abs(ef.Vj)), res, taux: res.erreur ? Infinity : res.tauxMax };
  };
  for (const k of valides) k.barres = k.r.efforts.map((ef, i) => verifierBarre(i, ef, k.ext[i]));
  const NOMS = ["Poteau gauche", "Traverse gauche", "Traverse droite", "Poteau droit"];
  const enveloppe = NOMS.map((nom, i) => {
    const pire = valides.reduce((a, k) => (k.barres[i].taux > a.barres[i].taux ? k : a));
    return { nom, profil: i === 0 || i === 3 ? pPot.n : pTra.n, cas: pire.nom + (pire.cpi !== null ? ` (c_pi = ${pire.cpi > 0 ? "+" : ""}${String(pire.cpi).replace(".", ",")})` : ""),
      ...pire.barres[i] };
  });

  // Validité de la méthode de Horne : traverse peu comprimée
  const A = pTra.A * 100, Iy = pTra.Iy * 1e4;
  const NcrT = Math.PI ** 2 * E * Iy / (Lv * 1000) ** 2 / 1e3;
  const NTmax = Math.max(...valides.map(k => Math.max(k.barres[1].N, k.barres[2].N)));
  const lamT = Math.sqrt(A * fy / 1e3 / NcrT);
  const horneTraverse = NTmax <= 0 || lamT <= 0.3 * Math.sqrt(A * fy / 1e3 / NTmax);

  // ELS
  const sGS = analyse([...chargesG(1), ...chargesS(1)]);
  const flecheFaitage = -sGS.deplacements[2].uy * 1000;
  const depl = [0.2, -0.3].map(cpi => { const r = analyse([...chargesG(1), ...chargesW(1, cpi, 1)]); return Math.max(Math.abs(r.deplacements[1].ux), Math.abs(r.deplacements[3].ux)) * 1000; });
  const deplTete = Math.max(...depl);

  const verifs = [];
  const ajoute = (cle, nom, sol, res, unite, ref) => verifs.push({ cle, nom, sol, res, unite, ref, taux: sol / res });
  for (const b of [enveloppe[0], enveloppe[1]]) ajoute(b === enveloppe[0] ? "pot" : "tra", `${b.nom === "Poteau gauche" ? "Poteaux" : "Traverses"} (${b.profil}) : taux maximal, ${b.cas}`, b.taux, 1, "", "EN 1993-1-1 §6.2, §6.3, annexe B");
  // côté droit (le vent vient de la gauche) : pris en compte s'il est plus défavorable
  verifs[0].taux = Math.max(enveloppe[0].taux, enveloppe[3].taux); verifs[0].sol = verifs[0].taux;
  verifs[1].taux = Math.max(enveloppe[1].taux, enveloppe[2].taux); verifs[1].sol = verifs[1].taux;
  ajoute("fl", "Flèche au faîtage sous G + S ≤ L/200", flecheFaitage, L * 1000 / 200, "mm", "EN 1993-1-1/AN §7.2");
  ajoute("dep", "Déplacement en tête sous G + W ≤ h/150", deplTete, h * 1000 / 150, "mm", "EN 1993-1-1/AN §7.2");
  const tauxMax = Math.max(...verifs.map(v => v.taux));
  const alphaCrMin = Math.min(...valides.map(k => k.alphaCr));
  const reactions = valides.map(k => ({ nom: k.nom, cpi: k.cpi, g: k.r.reactions[0], d: k.r.reactions[4] }));

  return { L, h, f, e, fy, G, S, qp, cpe, pieds, pPot, pTra, Lv, LzP, LzT, pente, theta, imp, noeuds, barres, ppP, ppT, cas: valides,
    enveloppe, alphaCrMin, horneTraverse, horneValide: pente <= 26 && horneTraverse, flecheFaitage, deplTete, verifs, tauxMax, reactions,
    ok: tauxMax <= 1 };
}
