// Zones climatiques par département (France métropolitaine) : zone de neige (A1 à E) et région de vent (1 à 4).
// Source : tableaux « zones de neige » et « zones de vent » par département reproduits dans un cours de l'ENPC (extraits de
// Techniques de l'Ingénieur C 3 305 et C 3 306, 2014), d'après les annexes nationales NF EN 1991-1-3/NA (mai 2007, amendement A1)
// et NF EN 1991-1-4/NA. Lignes recopiées puis relues sur l'image des pages. À VÉRIFIER : l'amendement NF EN 1991-1-3/NA/A2 a
// remplacé la liste par cantons par une liste par communes ; un département à plusieurs zones se décide à la commune ou au canton.
import { SK0, VB0, TERRAIN, deltaS, coefExpo, RHO_AIR } from "./charges.js";

const T = [
  ["01", "Ain", "A2/C2", "1/2"],
  ["02", "Aisne", "A1/C1", "2"],
  ["03", "Allier", "A2", "2"],
  ["04", "Alpes-de-Haute-Provence", "C1", "1/2"],
  ["05", "Hautes-Alpes", "C1", "1/2"],
  ["06", "Alpes-Maritimes", "A2/C1", "1/2"],
  ["07", "Ardèche", "C2", "2"],
  ["08", "Ardennes", "A1/C1", "2"],
  ["09", "Ariège", "A2/C2", "2"],
  ["10", "Aube", "A1", "2"],
  ["11", "Aude", "C2/D", "2/3"],
  ["12", "Aveyron", "A2", "2"],
  ["13", "Bouches-du-Rhône", "A2", "3"],
  ["14", "Calvados", "A1", "2"],
  ["15", "Cantal", "A2", "1/2"],
  ["16", "Charente", "A2", "1"],
  ["17", "Charente-Maritime", "A2", "1/2/3"],
  ["18", "Cher", "A1", "2"],
  ["19", "Corrèze", "A2", "1"],
  ["21", "Côte d’Or", "A1", "1/2"],
  ["22", "Côtes-d’Armor", "A1", "3"],
  ["23", "Creuse", "A2", "1"],
  ["24", "Dordogne", "A2", "1"],
  ["25", "Doubs", "B1/C1/E", "1/2"],
  ["26", "Drôme", "C2", "2"],
  ["27", "Eure", "A1", "2"],
  ["28", "Eure-et-Loir", "A1", "2"],
  ["29", "Finistère", "A1", "3"],
  ["2A", "Corse-du-Sud", "A2", "3/4"],
  ["2B", "Haute-Corse", "A2", "3/4"],
  ["30", "Gard", "B2", "2/3"],
  ["31", "Haute-Garonne", "A2/C2", "1/2"],
  ["32", "Gers", "A2", "1"],
  ["33", "Gironde", "A2", "1/2"],
  ["34", "Hérault", "B2/C2", "3"],
  ["35", "Ille-et-Vilaine", "A1", "2"],
  ["36", "Indre", "A1", "2"],
  ["37", "Indre-et-Loire", "A1", "2"],
  ["38", "Isère", "C2", "1/2"],
  ["39", "Jura", "B1/C1", "1"],
  ["40", "Landes", "A2", "1/2"],
  ["41", "Loir-et-Cher", "A1", "2"],
  ["42", "Loire", "A2", "2"],
  ["43", "Haute-Loire", "A2", "2"],
  ["44", "Loire-Atlantique", "A1", "2/3"],
  ["45", "Loiret", "A1", "2"],
  ["46", "Lot", "A2", "1"],
  ["47", "Lot-et-Garonne", "A2", "1"],
  ["48", "Lozère", "A2", "2"],
  ["49", "Maine-et-Loire", "A1", "2"],
  ["50", "Manche", "A1", "2"],
  ["51", "Marne", "A1", "2"],
  ["52", "Haute-Marne", "A1", "2"],
  ["53", "Mayenne", "A1", "2"],
  ["54", "Meurthe-et-Moselle", "A1/B1/C1", "2"],
  ["55", "Meuse", "A1/C1", "2"],
  ["56", "Morbihan", "A1", "3"],
  ["57", "Moselle", "A1/B1/C1", "2"],
  ["58", "Nièvre", "A1", "2"],
  ["59", "Nord", "A1/C1", "2/3"],
  ["60", "Oise", "A1", "2"],
  ["61", "Orne", "A1", "2"],
  ["62", "Pas-de-Calais", "A1", "2/3"],
  ["63", "Puy-de-Dôme", "A2", "2"],
  ["64", "Pyrénées-Atlantiques", "A2", "2"],
  ["65", "Hautes-Pyrénées", "A2", "1"],
  ["66", "Pyrénées-Orientales", "C2/D", "3"],
  ["67", "Bas-Rhin", "B1/C1", "2"],
  ["68", "Haut-Rhin", "C1", "2"],
  ["69", "Rhône", "A2", "2"],
  ["70", "Haute-Saône", "B1/C1", "1/2"],
  ["71", "Saône-et-Loire", "A2/B1", "2"],
  ["72", "Sarthe", "A1", "2"],
  ["73", "Savoie", "C2/E", "1"],
  ["74", "Haute-Savoie", "C2/E", "1"],
  ["75", "Paris", "A1", "2"],
  ["76", "Seine-Maritime", "A1", "2/3"],
  ["77", "Seine-et-Marne", "A1", "2"],
  ["78", "Yvelines", "A1", "2"],
  ["79", "Deux-Sèvres", "A1", "2"],
  ["80", "Somme", "A1", "2/3"],
  ["81", "Tarn", "A2/C2", "1/2"],
  ["82", "Tarn-et-Garonne", "A2", "1"],
  ["83", "Var", "A2/C2", "2"],
  ["84", "Vaucluse", "B2/C2", "2"],
  ["85", "Vendée", "A1", "3"],
  ["86", "Vienne", "A1", "1"],
  ["87", "Haute-Vienne", "A2", "1"],
  ["88", "Vosges", "A1/B1/C1", "2"],
  ["89", "Yonne", "A1", "2"],
  ["90", "Territoire de Belfort", "C2", "2"],
  ["91", "Essonne", "A1", "2"],
  ["92", "Hauts-de-Seine", "A1", "2"],
  ["93", "Seine-Saint-Denis", "A1", "2"],
  ["94", "Val-de-Marne", "A1", "2"],
  ["95", "Val-d’Oise", "A1", "2"],
];
export const DEPARTEMENTS = Object.fromEntries(T.map(([code, nom, n, v]) => [code, { code, nom, neige: n.split("/"), vent: v.split("/") }]));

// Code postal (5 chiffres) → département. Corse : 200xx-201xx → 2A, 202xx-206xx → 2B. Outre-mer et Monaco non traités.
export function departementDePostal(cp) {
  const s = String(cp ?? "").replace(/\s/g, "");
  if (!/^\d{5}$/.test(s)) return { erreur: "Code postal : 5 chiffres attendus (exemple 31000)." };
  if (s.startsWith("20")) { const n = +s.slice(0, 3); return { dep: DEPARTEMENTS[n <= 201 ? "2A" : "2B"] }; }
  if (s.startsWith("97") || s.startsWith("98")) return { erreur: "Outre-mer et Monaco : zones non intégrées, saisissez la zone à la main." };
  const dep = DEPARTEMENTS[s.slice(0, 2)];
  return dep ? { dep } : { erreur: `Aucun département pour le code postal ${s}.` };
}

// Zone la plus défavorable d'une liste (plus grand sk0 ; plus grande vitesse de base vb0)
export const neigeDefavorable = zs => zs.reduce((a, b) => (SK0[b] > SK0[a] ? b : a));
export const ventDefavorable = rs => rs.reduce((a, b) => (+b > +a ? b : a));

// Charges climatiques d'un site : { cp, altitude (m), terrain, zoneNeige?, regionVent? } ; zones choisies ou, à défaut, les plus
// défavorables du département. mu : coefficient de forme de la neige (0,8 : toiture de pente ≤ 30°). z : hauteur de référence du vent (m).
export function climatSite(site, { mu = 0.8, z = 10 } = {}) {
  if (!site?.cp) return null;
  const r = departementDePostal(site.cp);
  if (r.erreur) return { erreur: r.erreur };
  const { dep } = r, A = Number.isFinite(+site.altitude) ? +site.altitude : 0, terrain = site.terrain in TERRAIN ? site.terrain : "II";
  const zone = dep.neige.includes(site.zoneNeige) ? site.zoneNeige : neigeDefavorable(dep.neige);
  const region = dep.vent.includes(site.regionVent) ? site.regionVent : ventDefavorable(dep.vent);
  if (!(A >= 0 && A <= 2000)) return { erreur: "Altitude : entre 0 et 2000 m." };
  const sk = SK0[zone] + deltaS(zone, A), vb = VB0[region], qb = 0.5 * RHO_AIR * vb * vb / 1000;
  const qp = coefExpo(Math.max(+z, 0.1), terrain) * qb;
  return { dep, zone, region, altitude: A, terrain, sk, s: mu * sk, vb, qb, qp, z: +z, ambigu: { neige: dep.neige.length > 1, vent: dep.vent.length > 1 } };
}
