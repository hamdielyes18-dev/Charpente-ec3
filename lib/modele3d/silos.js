// Silos dans le modèle 3D : un silo est un volume (cylindre ou prisme, avec ou sans trémie) posé sur la structure porteuse.
// Il ne porte aucune rigidité : il transmet à la structure le poids du produit stocké (cas P) et le poids de son enveloppe (cas G)
// sous forme de charges nodales verticales, réparties à parts égales sur les nœuds d'appui situés sous son emprise,
// à la cote de la jonction virole/trémie. Les pressions sur les parois (EN 1991-4) sont calculées par lib/ec3/silo.js.
//
// Silo : { nom, x, y (centre en plan, m), z (cote de la jonction virole/trémie ou du fond plat, m), forme: "circulaire" | "rectangulaire",
//   dia | a, b (m), hv (hauteur de virole, m), matId, paroi (0-2), paroiTremie, aac (1-3), tremie: "plat" | "conique" | "pyramidale" | "coin",
//   beta (°), sortie (m), epaisseur (mm de tôle), equip (kN : toit, escalier, équipements), remplissage (%),
//   rayonAngle (m : angles arrondis d'un silo rectangulaire, 0 = angles vifs), nbAppuis (nombre de poteaux d'appui souhaité),
//   neige (kN/m² sur le toit, par m² de projection horizontale ; 0 = ignorée), qVent (pression dynamique de pointe qp, kN/m² ; 0 = ignorée),
//   cfVent (coefficient de force ; 0 = valeur par défaut : 0,8 circulaire, 1,3 rectangulaire), dirVent ("+X" | "-X" | "+Y" | "-Y"),
//   climatAuto (true : neige et vent pris au site du projet — code postal, altitude, terrain — sinon valeurs saisies),
//   rayonAppui (m : 0 = emprise du silo ; sinon les nœuds à la cote z situés à cette distance du centre au plus) }
import { climatSite } from "../ec3/zonesClimat.js";
import { calculerSilo, produitPerso, PERSO_DEFAUT } from "../ec3/silo.js";

const TOL_Z = 0.05, MARGE = 0.1, ACIER = 78.5;

export const silo = (nom, x = 0, y = 0, z = 0) => ({
  nom, x, y, z, forme: "circulaire", dia: 5, a: 4, b: 6, hv: 12, matId: "aliment-granules", paroi: 1, paroiTremie: 1, aac: 2,
  tremie: "plat", beta: 30, sortie: 0.5, epaisseur: 4, equip: 0, remplissage: 100, rayonAppui: 0, rayonAngle: 0, nbAppuis: 4, climatAuto: true, neige: 0.45, qVent: 0.6, cfVent: 0, dirVent: "+X", perso: { ...PERSO_DEFAUT },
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

// Actions climatiques sur le silo, transmises aux nœuds d'appui. Neige : s × aire en plan (toit). Vent : force F = qp·cf·(largeur × hauteur)
// sur la virole (à mi-hauteur) et sur la trémie (moitié de sa hauteur, à un tiers sous la jonction) ; l'effet de renversement est repris par
// un couple de forces verticales sur les appuis (rotation du plan d'appui, répartition proportionnelle à la distance à l'axe neutre).
export function climatSilo(S, r, appuis, noeuds, site) {
  const A = r.g.A, circ = S.forme === "circulaire", hv = +S.hv, dirs = { "+X": [1, 0], "-X": [-1, 0], "+Y": [0, 1], "-Y": [0, -1] };
  const [ux, uy] = dirs[S.dirVent] ?? dirs["+X"];
  const hTot = (+S.z || 0) + hv, auto = S.climatAuto !== false ? climatSite(site, { mu: 0.8, z: hTot }) : null;   // site : valeurs du code postal
  if (auto?.erreur) return { erreur: auto.erreur };
  const neige = Math.max(auto ? auto.s : +S.neige || 0, 0) * A;
  const qp = Math.max(auto ? auto.qp : +S.qVent || 0, 0), cf = +S.cfVent > 0 ? +S.cfVent : circ ? 0.8 : 1.3;
  const larg = circ ? +S.dia : (ux ? +S.b : +S.a);                   // largeur du maître-couple perpendiculaire au vent
  const hh = S.tremie === "plat" ? 0 : Math.max(((r.g.dc - Math.max(+S.sortie, 0)) / 2) / Math.tan(Math.min(Math.max(+S.beta, 5), 80) * Math.PI / 180), 0);
  const Fv = qp * cf * larg * hv, Fh = qp * cf * larg * hh / 2;
  const F = Fv + Fh, moment = Fv * hv / 2 - Fh * hh / 3;              // moment par rapport au plan d'appui (kN·m), positif si renversant
  const pts = appuis.map(i => noeuds[i]), n = pts.length;
  const xc = pts.reduce((s, p) => s + p.x, 0) / n, yc = pts.reduce((s, p) => s + p.y, 0) / n;
  const braz = pts.map(p => (ux ? p.x - xc : p.y - yc)), I = braz.reduce((s, b) => s + b * b, 0);
  const vent = { F, moment, cf, qp, larg, nodales: [] };
  const source = auto ? { s: auto.s, qp: auto.qp } : null;
  if (F > 0) {
    if (I < 1e-9 && Math.abs(moment) > 1e-9) vent.erreur = `Silo ${S.nom} : les appuis sont alignés perpendiculairement au vent, le moment de renversement ne peut pas être repris. Ajoutez des appuis.`;
    else appuis.forEach((i, k) => vent.nodales.push({ n: i, F: [ux * F / n, uy * F / n, I > 1e-9 ? -(ux + uy) * moment * braz[k] / I : 0, 0, 0, 0], silo: true }));
  }
  return { neige, vent, site: auto, source };
}

// Analyse d'un silo : résultats EN 1991-4 et charges transmises
export function analyserSilo(S, noeuds, site) {
  const r = calculerSilo(entreeSilo(S));
  if (r.erreur) return { erreur: `Silo ${S.nom} : ${r.erreur}` };
  const taux = Math.min(Math.max(+S.remplissage, 0), 100) / 100;
  const produit = r.poids * taux, enveloppe = poidsEnveloppe(S, r);
  const appuis = noeudsAppui(S, noeuds);
  const clim = appuis.length ? climatSilo(S, r, appuis, noeuds, site) : { neige: 0, vent: { F: 0, moment: 0, nodales: [] } };
  return { r, produit, enveloppe, appuis, total: produit + enveloppe, ...clim };
}

// Modèle avec les charges des silos ajoutées aux cas P (produit) et G (enveloppe)
export function avecSilos(modele) {
  if (!modele.silos?.length) return { modele };
  const charges = { ...(modele.charges ?? {}) };
  const ajouter = (cas, n, Fz) => { const c = charges[cas] = { nodales: [...(charges[cas]?.nodales ?? [])], reparties: charges[cas]?.reparties ?? [] }; c.nodales.push({ n, F: [0, 0, -Fz, 0, 0, 0], silo: true }); };
  const bilan = [];
  for (const S of modele.silos) {
    const a = analyserSilo(S, modele.noeuds, modele.site);
    if (a.erreur) return { erreur: a.erreur };
    if (a.erreurClimat) return { erreur: `Silo ${S.nom} : ${a.erreurClimat}` };
    if (!a.appuis.length) return { erreur: `Silo ${S.nom} : aucun nœud d'appui à la cote z = ${(+S.z).toFixed(2)} m sous son emprise. Dessinez l'anneau d'appui ou les poteaux sous le silo, corrigez la cote z du silo, ou indiquez un rayon d'appui plus grand (poteaux hors de l'emprise).` };
    if (a.vent.erreur) return { erreur: a.vent.erreur };
    for (const n of a.appuis) { ajouter("P", n, a.produit / a.appuis.length); ajouter("G", n, a.enveloppe / a.appuis.length); }
    if (a.neige > 0) for (const n of a.appuis) ajouter("S", n, a.neige / a.appuis.length);
    for (const q of a.vent.nodales) { const c = charges.W = { nodales: [...(charges.W?.nodales ?? [])], reparties: charges.W?.reparties ?? [] }; c.nodales.push(q); }
    bilan.push({ nom: S.nom, produit: a.produit, enveloppe: a.enveloppe, neige: a.neige, vent: a.vent.F, nb: a.appuis.length });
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
