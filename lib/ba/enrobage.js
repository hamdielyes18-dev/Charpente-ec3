// Enrobage des armatures de béton armé (NF EN 1992-1-1 §4.4.1).
//  c_nom = c_min + Δc_dev ; c_min = max(c_min,b ; c_min,dur + Δc_dur,γ − Δc_dur,st − Δc_dur,add ; 10 mm) (4.2),
//  les Δc_dur valant 0 (valeurs recommandées et AN française).
//  c_min,b = φ de la barre (+ 5 mm si d_g > 32 mm) (tableau 4.2) ;
//  c_min,dur : tableau 4.4N (armatures de béton armé) selon la classe structurale et la classe d'exposition ;
//  classe structurale : S4 pour 50 ans, modulée selon le tableau 4.3N (valeurs recommandées) ; l'annexe nationale
//  française (tableau 4.3NF) prévoit ses propres critères : la classe peut être imposée par l'utilisateur.
//  Classes de résistance indicatives : annexe E (tableau E.1N).
// Unités : mm, MPa.

// Colonnes du tableau 4.4N : X0, XC1, XC2/XC3, XC4, XD1/XS1, XD2/XS2, XD3/XS3
const COLONNE = { X0: 0, XC1: 1, XC2: 2, XC3: 2, XC4: 3, XD1: 4, XS1: 4, XD2: 5, XS2: 5, XD3: 6, XS3: 6 };
export const CMIN_DUR = [            // S1 … S6
  [10, 10, 10, 15, 20, 25, 30],
  [10, 10, 15, 20, 25, 30, 35],
  [10, 10, 20, 25, 30, 35, 40],
  [10, 15, 25, 30, 35, 40, 45],
  [15, 20, 30, 35, 40, 45, 50],
  [20, 25, 35, 40, 45, 50, 55],
];
export const CLASSES_EXPO = ["X0", "XC1", "XC2", "XC3", "XC4", "XD1", "XD2", "XD3", "XS1", "XS2", "XS3"];
export const LIBELLES_EXPO = {
  X0: "Aucun risque (intérieur très sec, béton non armé)", XC1: "Carbonatation : sec ou humide en permanence",
  XC2: "Carbonatation : humide, rarement sec", XC3: "Carbonatation : humidité modérée (extérieur abrité)",
  XC4: "Carbonatation : alternance humidité – séchage", XD1: "Chlorures (hors mer) : humidité modérée",
  XD2: "Chlorures (hors mer) : humide, rarement sec", XD3: "Chlorures (hors mer) : alternance (sels de déverglaçage)",
  XS1: "Eau de mer : air salin, sans contact", XS2: "Eau de mer : immergé en permanence", XS3: "Eau de mer : marnage, embruns",
};
// Tableau 4.3N : classe de résistance permettant de réduire la classe structurale d'une unité
const SEUIL_RESISTANCE = { X0: 30, XC1: 30, XC2: 35, XC3: 35, XC4: 40, XD1: 40, XD2: 40, XS1: 40, XD3: 45, XS2: 45, XS3: 45 };
// Annexe E, tableau E.1N : classe de résistance minimale indicative (f_ck)
export const FCK_INDICATIF = { X0: 12, XC1: 20, XC2: 25, XC3: 30, XC4: 30, XD1: 30, XD2: 30, XD3: 35, XS1: 30, XS2: 35, XS3: 35 };

const NOM = { 30: "C30/37", 35: "C35/45", 40: "C40/50", 45: "C45/55" };

// Classe structurale (1 à 6) selon le tableau 4.3N
export function classeStructurale({ expo, duree = 50, fck, dalle = false, qualite = false }) {
  const mod = [];
  if (duree >= 100) mod.push({ critere: "Durée d'utilisation de projet de 100 ans", delta: 2 });
  if (fck >= SEUIL_RESISTANCE[expo]) mod.push({ critere: `Classe de résistance ≥ ${NOM[SEUIL_RESISTANCE[expo]]} pour ${expo}`, delta: -1 });
  if (dalle) mod.push({ critere: "Élément de forme comparable à une dalle (position des armatures non affectée par la construction)", delta: -1 });
  if (qualite) mod.push({ critere: "Maîtrise particulière de la qualité de production du béton", delta: -1 });
  const S = Math.min(6, Math.max(1, 4 + mod.reduce((s, m) => s + m.delta, 0)));
  return { S, mod, seuil: SEUIL_RESISTANCE[expo] };
}

// d = { expos: [..], duree, fck, dalle, qualite, phi, dg, dcDev, classeImposee (1..6 ou null), contreSol: "non"|"prepare"|"sol" }
export function calculerEnrobage(d) {
  const expos = (d.expos ?? []).filter(e => e in COLONNE);
  if (!expos.length) return { erreur: "Choisissez au moins une classe d'exposition." };
  const { fck, phi } = d;
  if (![fck, phi].every(Number.isFinite) || fck <= 0 || phi <= 0) return { erreur: "Classe de béton ou diamètre invalide." };
  const dg = d.dg ?? 20, dcDev = d.dcDev ?? 10;
  const imposee = Number.isInteger(d.classeImposee) && d.classeImposee >= 1 && d.classeImposee <= 6 ? d.classeImposee : null;
  const parExpo = expos.map(e => {
    const cs = classeStructurale({ expo: e, duree: d.duree, fck, dalle: d.dalle, qualite: d.qualite });
    const S = imposee ?? cs.S;
    return { expo: e, ...cs, S, cminDur: CMIN_DUR[S - 1][COLONNE[e]], fckIndicatif: FCK_INDICATIF[e] };
  });
  const det = parExpo.reduce((p, x) => (x.cminDur > p.cminDur ? x : p));
  const cminB = phi + (dg > 32 ? 5 : 0);
  const cmin = Math.max(cminB, det.cminDur, 10);
  let cnom = cmin + dcDev;
  // §4.4.1.3(4) : béton coulé au contact du sol
  const minSol = d.contreSol === "sol" ? 75 : d.contreSol === "prepare" ? 40 : 0;
  const cnomSol = Math.max(cnom, minSol);
  const fckMin = Math.max(...parExpo.map(x => x.fckIndicatif));
  return {
    expos, parExpo, det, cminB, cmin, dcDev, cnom, minSol, cnomRetenu: cnomSol, cnomArrondi: Math.ceil(cnomSol / 5) * 5,
    fck, fckMin, fckOk: fck >= fckMin, classeImposee: imposee,
  };
}
