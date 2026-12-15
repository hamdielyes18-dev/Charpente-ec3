// Silos dans le modèle 3D : un silo est un volume (cylindre ou prisme, avec ou sans trémie) posé sur la structure porteuse.
// Il ne porte aucune rigidité : il transmet à la structure le poids du produit stocké (cas P) et le poids de son enveloppe (cas G)
// sous forme de charges nodales verticales, réparties à parts égales sur les nœuds d'appui situés sous son emprise,
// à la cote de la jonction virole/trémie. Les pressions sur les parois (EN 1991-4) sont calculées par lib/ec3/silo.js.
//
// Silo : { nom, x, y (centre en plan, m), z (cote de la jonction virole/trémie ou du fond plat, m), forme: "circulaire" | "rectangulaire",
//   dia | a, b (m), hv (hauteur de virole, m), matId, paroi (0-2), paroiTremie, aac (1-3), tremie: "plat" | "conique" | "pyramidale" | "coin",
//   beta (°), sortie (m), epaisseur (mm de tôle), equip (kN : toit, escalier, équipements), remplissage (%),
//   rayonAngle (m : angles arrondis d'un silo rectangulaire, 0 = angles vifs), nbAppuis (nombre de poteaux d'appui souhaité),
//   rayonAppui (m : 0 = emprise du silo ; sinon les nœuds à la cote z situés à cette distance du centre au plus) }
import { calculerSilo, produitPerso, PERSO_DEFAUT } from "../ec3/silo.js";

const TOL_Z = 0.05, MARGE = 0.1, ACIER = 78.5;

export const silo = (nom, x = 0, y = 0, z = 0) => ({
  nom, x, y, z, forme: "circulaire", dia: 5, a: 4, b: 6, hv: 12, matId: "aliment-granules", paroi: 1, paroiTremie: 1, aac: 2,
  tremie: "plat", beta: 30, sortie: 0.5, epaisseur: 4, equip: 0, remplissage: 100, rayonAppui: 0, rayonAngle: 0, nbAppuis: 4, perso: { ...PERSO_DEFAUT },
});

// Données d'entrée de lib/ec3/silo.js
export const entreeSilo = S => ({
  matId: S.matId, ...(S.matId === "perso" ? (({ mat, erreur }) => (erreur ? { erreurProduit: erreur } : { mat }))(produitPerso(S.perso)) : {}), paroi: +S.paroi, paroiTremie: +S.paroiTremie, aac: +S.aac, forme: S.forme, dia: +S.dia, a: +S.a, b: +S.b, hv: +S.hv, rc: +S.rayonAngle || 0,
  ef: 0, eo: 0, vidange: "gravite", construction: "mince", epaisseur: +S.epaisseur, tremie: S.tremie, beta: +S.beta, sortie: +S.sortie,
  cohesif: false, vitesseMontee: 0,
});

// Poids de l'enveloppe en tôle (virole + trémie) et équipements, en kN
export function poidsEnveloppe(S, r) {
  const t = Math.max(+S.epaisseur, 0) / 1000, circ = S.forme === "circulaire", U = r.g.U;
  let surf = U * S.hv;
  if (S.tremie !== "plat") {
    const sb = Math.sin(+S.beta * Math.PI / 180), so = Math.max(+S.sortie, 0);
    const pente = (r.g.dc / 2 - so / 2) / sb;                       // génératrice de la trémie
    const Us = circ ? Math.PI * so : S.tremie === "coin" ? 2 * (so + (+S.a || so)) : 4 * so;   // périmètre de la sortie
    surf += (U + Us) / 2 * pente;
  } else surf += r.g.A;                                  // fond plat en tôle
  return ACIER * t * surf + Math.max(+S.equip || 0, 0);
}

// Nœuds d'appui : à la cote z du silo, sous son emprise
export function noeudsAppui(S, noeuds) {
  const circ = S.forme === "circulaire";
  return noeuds.map((n, i) => ({ n, i })).filter(({ n }) => {
    if (Math.abs(n.z - S.z) > TOL_Z) return false;
    const dx = n.x - S.x, dy = n.y - S.y, R = +S.rayonAppui;
    if (R > 0) return Math.hypot(dx, dy) <= R + 1e-6;       // rayon d'appui imposé (cercle autour du centre)
    return circ ? Math.hypot(dx, dy) <= S.dia / 2 + MARGE : Math.abs(dx) <= S.a / 2 + MARGE && Math.abs(dy) <= S.b / 2 + MARGE;
  }).map(({ i }) => i);
}

// Analyse d'un silo : résultats EN 1991-4 et charges transmises
export function analyserSilo(S, noeuds) {
  const r = calculerSilo(entreeSilo(S));
  if (r.erreur) return { erreur: `Silo ${S.nom} : ${r.erreur}` };
  const taux = Math.min(Math.max(+S.remplissage, 0), 100) / 100;
  const produit = r.poids * taux, enveloppe = poidsEnveloppe(S, r);
  const appuis = noeudsAppui(S, noeuds);
  return { r, produit, enveloppe, appuis, total: produit + enveloppe };
}

// Modèle avec les charges des silos ajoutées aux cas P (produit) et G (enveloppe)
export function avecSilos(modele) {
  if (!modele.silos?.length) return { modele };
  const charges = { ...(modele.charges ?? {}) };
  const ajouter = (cas, n, Fz) => { const c = charges[cas] = { nodales: [...(charges[cas]?.nodales ?? [])], reparties: charges[cas]?.reparties ?? [] }; c.nodales.push({ n, F: [0, 0, -Fz, 0, 0, 0], silo: true }); };
  const bilan = [];
  for (const S of modele.silos) {
    const a = analyserSilo(S, modele.noeuds);
    if (a.erreur) return { erreur: a.erreur };
    if (!a.appuis.length) return { erreur: `Silo ${S.nom} : aucun nœud d'appui à la cote z = ${(+S.z).toFixed(2)} m sous son emprise. Dessinez l'anneau d'appui ou les poteaux sous le silo, corrigez la cote z du silo, ou indiquez un rayon d'appui plus grand (poteaux hors de l'emprise).` };
    for (const n of a.appuis) { ajouter("P", n, a.produit / a.appuis.length); ajouter("G", n, a.enveloppe / a.appuis.length); }
    bilan.push({ nom: S.nom, produit: a.produit, enveloppe: a.enveloppe, nb: a.appuis.length });
  }
  return { modele: { ...modele, charges }, bilanSilos: bilan };
}

// Positions en plan (x, y) de n appuis répartis sous le silo : cercle (rayon d'appui ou rayon du silo) ou périmètre du rectangle
// (4 appuis : aux angles, décalés vers l'intérieur si les angles sont arrondis)
export function positionsAppuis(S, n = +S.nbAppuis) {
  n = Math.max(0, Math.round(n));
  const out = [], R = +S.rayonAppui;
  if (S.forme === "circulaire" || R > 0) {
    const r = R > 0 ? R : S.dia / 2, ph = n % 4 === 0 ? Math.PI / 4 : Math.PI / 2;
    for (let k = 0; k < n; k++) out.push({ x: S.x + r * Math.cos(ph + 2 * Math.PI * k / n), y: S.y + r * Math.sin(ph + 2 * Math.PI * k / n) });
    return out;
  }
  const a = +S.a, b = +S.b, rc = Math.min(Math.max(+S.rayonAngle || 0, 0), Math.min(a, b) / 2), d = rc * (1 - Math.SQRT1_2);
  if (n === 4) return [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([i, j]) => ({ x: S.x + i * (a / 2 - d), y: S.y + j * (b / 2 - d) }));
  const P = 2 * (a + b);
  for (let k = 0; k < n; k++) {                       // abscisse curviligne depuis le milieu du côté +X, dans le sens trigonométrique
    let t = (k * P / n + b / 2) % P, x, y;
    if (t < b) { x = a / 2; y = -b / 2 + t; } else if ((t -= b) < a) { x = a / 2 - t; y = b / 2; } else if ((t -= a) < b) { x = -a / 2; y = b / 2 - t; } else { t -= b; x = -a / 2 + t; y = -b / 2; }
    out.push({ x: S.x + x, y: S.y + y });
  }
  return out;
}
