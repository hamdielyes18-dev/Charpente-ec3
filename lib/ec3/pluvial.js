// Module Eaux pluviales (DTU 60.11, partie II) : calculs seuls, sans affichage.
// Gouttières et chéneaux : tableau 1 ; descentes : tableaux 2 et 3.
// Tableaux et méthode repris du script d'origine, sans modification (valeurs lues sur les images du DTU, à vérifier).

import { valide } from "./commun.js";

// Tableau 1 : section de gouttière demi-circulaire (cm²), surface en plan (m²) × pente (mm/m)
export const PENTES_DTU = [1, 2, 3, 5, 7, 10, 15, 20];
export const DTU_GOUTTIERE = [
  [20,  [65,50,45,35,35,30,25,20]],     [30,  [85,70,60,50,45,40,35,30]],
  [40,  [105,80,70,60,55,50,40,35]],    [50,  [120,95,85,70,65,55,50,45]],
  [60,  [140,110,95,80,70,60,55,50]],   [70,  [155,120,105,90,80,70,60,55]],
  [80,  [170,135,115,95,85,75,65,60]],  [90,  [185,145,125,100,95,85,70,65]],
  [100, [200,155,135,115,100,90,80,70]], [110, [215,170,145,120,110,95,85,75]],
  [120, [230,180,155,130,115,100,90,80]], [130, [240,190,165,135,120,105,95,85]],
  [140, [255,200,170,145,130,115,100,90]], [150, [265,210,180,150,135,120,105,95]],
  [160, [280,220,190,160,140,125,110,100]], [170, [290,230,200,165,145,130,115,100]],
  [180, [305,240,205,170,150,135,120,105]], [200, [330,255,220,185,165,145,125,115]],
  [250, [385,300,260,215,190,170,145,135]], [300, [440,340,295,245,220,195,165,150]],
  [350, [490,380,330,275,245,215,185,170]], [400, [540,420,365,305,270,235,205,185]],
  [450, [585,460,395,330,290,255,225,200]], [500, [635,490,425,355,315,275,240,215]],
  [600, [720,560,485,405,360,315,275,245]], [700, [805,630,540,450,400,350,305,275]],
  [800, [890,690,595,495,440,385,335,305]], [900, [965,750,650,540,480,420,365,330]],
  [1000,[1045,810,700,585,515,455,395,355]]
];

// Tableaux 2 et 3 : diamètre intérieur (cm) -> surface en plan desservie maximale (m²)
export const DTU_DESCENTE = {
  "31":  [[6,40],[7,55],[8,71],[9,91],[10,113],[11,136],[12,161],[13,190],[14,220],[15,253],[16,287]],
  "32m": [[17,287],[18,287],[19,287],[20,314],[21,346],[22,380],[23,415],[24,452],[25,490],[26,530],[27,570],[28,615],[29,660],[30,700],[31,755],[32,805],[33,855],[34,908],[35,960],[36,1000]],
  "32c": [[17,324],[18,363],[19,406],[20,449],[21,494],[22,543],[23,593],[24,646],[25,700],[26,758],[27,815],[28,880],[29,945],[30,1000]]
};

export const FORMES = [
  ["1", "Demi-circulaire (tableau 1 tel quel)", "demi-circulaire"],
  ["1.1", "Rectangulaire ou trapézoïdale (+10 %)", "rectangulaire ou trapézoïdale"],
  ["1.2", "Triangulaire (+20 %)", "triangulaire"],
];
export const CAS_DESCENTE = [
  ["31", "Sans revêtement d'étanchéité (tableau 2)", "sans revêtement d'étanchéité (tableau 2)"],
  ["32m", "Revêtement d'étanchéité, moignon cylindrique (tableau 3)", "revêtement d'étanchéité, moignon cylindrique (tableau 3)"],
  ["32c", "Revêtement d'étanchéité, large cône ou cuvette (tableau 3)", "revêtement d'étanchéité, large cône ou cuvette (tableau 3)"],
];

// Surface équivalente à 3 l/min par m², par conduit
const surfaceEquivalente = (S, debit, n, cs) => (S / n) * (debit / 3) * cs;

// Gouttière ou chéneau. g = { S (m²), debit (l/min/m²), ng, pente (mm/m), forme (1 | 1,1 | 1,2), cs, sprop (cm², ou null) }
export function calculerGouttiere(g) {
  const { S, debit, ng, pente, forme, cs, sprop } = g;
  if (!valide(S, debit, ng, pente, forme, cs) || S <= 0 || debit <= 0 || ng < 1 || pente <= 0 || cs <= 0)
    return { erreur: "Vérifiez les données (surface, débit, nombre de gouttières, pente positifs)." };
  const Seff = surfaceEquivalente(S, debit, ng, cs);
  if (Seff > 1000)
    return { erreur: "Surface par gouttière supérieure à 1000 m² : hors tableau, calcul par la formule de Bazin (DTU 60.11, partie I §3.3)." };
  const [sRet, sections] = DTU_GOUTTIERE.find(r => Seff <= r[0]);   // ligne immédiatement supérieure
  let col = 0;
  PENTES_DTU.forEach((pc, i) => { if (pc <= pente) col = i; });     // pente tabulée immédiatement inférieure
  const pRet = PENTES_DTU[col];
  const base = sections[col], requise = base * forme;
  const libForme = FORMES.find(([v]) => +v === forme)?.[2] ?? `coefficient ${forme}`;
  const verif = sprop == null ? null : { sprop, ok: sprop >= requise };
  // La colonne 1 mm/m est retenue sous 1 mm/m : section sous-estimée (hors tableau)
  return { S, debit, ng, pente, forme, cs, Seff, sRet, pRet, base, requise, libForme, verif, horsTableauPente: pente < PENTES_DTU[0] };
}

// Descente. d = { S, debit, nd, mode ("31" | "32m" | "32c"), cs, dmin (mm), dprop (mm, ou null) }
export function calculerDescente(d) {
  const { S, debit, nd, mode, cs, dmin, dprop } = d;
  if (!valide(S, debit, nd, cs, dmin) || S <= 0 || debit <= 0 || nd < 1 || cs <= 0 || !DTU_DESCENTE[mode])
    return { erreur: "Vérifiez les données (surface, débit, nombre de descentes positifs)." };
  const Seff = surfaceEquivalente(S, debit, nd, cs);
  const ligne = DTU_DESCENTE[mode].find(r => Seff <= r[1]);
  if (!ligne)
    return { erreur: "Surface par descente trop grande pour un seul tuyau : augmenter le nombre de descentes ou regrouper (DTU 60.11, partie II, §5)." };
  let dcm = ligne[0];
  const dcmMin = Math.ceil(dmin / 10);
  const imposeParDmin = dcm < dcmMin;
  if (imposeParDmin) dcm = dcmMin;
  const section = Math.PI * (dcm / 2) ** 2;                         // cm²
  const cas = CAS_DESCENTE.find(([v]) => v === mode)[2];
  const verif = dprop == null ? null : { dprop, ok: dprop >= dcm * 10 };
  return { S, debit, nd, mode, cs, dmin, Seff, dTableau: ligne[0], capacite: ligne[1], imposeParDmin, diametre: dcm * 10, section, cas, verif };
}
