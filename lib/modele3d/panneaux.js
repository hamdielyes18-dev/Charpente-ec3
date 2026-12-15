// Panneaux de charge (dalles, couvertures, bardages) : surfaces sans rigidité qui reçoivent des charges en kN/m² et les
// transmettent aux barres porteuses selon un sens porteur, par largeurs d'influence (méthode des aires tributaires).
//
// Panneau : { nom, type: "dalle" | "couverture" | "bardage", pts: [A, B, C] (parallélogramme A, B, C, D = A + C − B),
//   sens: "1" (porteur selon l'arête AB : appuis parallèles à BC) | "2" (selon BC : appuis parallèles à AB) | "deux" (moitié par sens),
//   charges: { G|Q|S|W: { q (kN/m², ≥ 0 ou signé), dir: "grav" (−Z) | "n" (normale) | "X" | "Y" | "Z", proj (par m² de projection horizontale) } } }
// Barres porteuses : barres situées dans le plan du panneau, à l'intérieur de son contour, parallèles aux lignes d'appui.
// Chaque ligne d'appui reçoit la bande comprise entre les milieux des intervalles voisins (les rives vont à la ligne la plus proche).

import { avecSilos } from "./silos.js";

export const TYPES_PANNEAU = {
  dalle: { nom: "Dalle", couleur: "#9aa7b4", defaut: { G: { q: 3, dir: "grav" }, Q: { q: 2.5, dir: "grav" } } },
  couverture: { nom: "Couverture", couleur: "#b98b5e", defaut: { G: { q: 0.25, dir: "grav" }, S: { q: 0.45, dir: "grav", proj: true }, W: { q: 0.5, dir: "n" } } },
  bardage: { nom: "Bardage", couleur: "#6f9fb3", defaut: { G: { q: 0.15, dir: "grav" }, W: { q: 0.6, dir: "n" } } },
};

const sub = (a, b) => [a.x - b.x, a.y - b.y, a.z - b.z];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norme = a => Math.hypot(...a);

// Géométrie : sommets, arêtes, normale unitaire, aire
export function geometriePanneau(P) {
  const [A, B, C] = P.pts, D = { x: A.x + C.x - B.x, y: A.y + C.y - B.y, z: A.z + C.z - B.z };
  const e1 = sub(B, A), e2 = sub(C, B), nn = cross(e1, e2), aire = norme(nn);
  return { A, B, C, D, e1, e2, n: aire > 0 ? nn.map(v => v / aire) : [0, 0, 1], aire, L1: norme(e1), L2: norme(e2) };
}

// Coordonnées (u, v, w) d'un point : X = A + u·e1 + v·e2 + w·n (w en m)
function local(g, p) {
  const r = sub(p, g.A), a11 = dot(g.e1, g.e1), a12 = dot(g.e1, g.e2), a22 = dot(g.e2, g.e2), b1 = dot(r, g.e1), b2 = dot(r, g.e2), det = a11 * a22 - a12 * a12;
  return { u: (b1 * a22 - b2 * a12) / det, v: (a11 * b2 - a12 * b1) / det, w: dot(r, g.n) };
}

// Vecteur unitaire de la charge (global)
function directionCharge(g, dir) {
  if (dir === "n") return g.n;
  if (dir === "X") return [1, 0, 0];
  if (dir === "Y") return [0, 1, 0];
  if (dir === "Z") return [0, 0, 1];
  return [0, 0, -1];
}

// Lignes d'appui d'un panneau pour un sens : { lignes: [{ t, barres: [k], largeur (m) }] }
export function appuisPanneau(P, noeuds, barres, sens, tol = 0.03) {
  const g = geometriePanneau(P), axe = sens === "1" ? "u" : "v", Lp = sens === "1" ? g.L1 : g.L2;
  const eps = tol / Math.max(g.L1, g.L2, 1e-9);
  const lignes = [];
  barres.forEach((b, k) => {
    const pi = local(g, noeuds[b.i]), pj = local(g, noeuds[b.j]);
    if (Math.abs(pi.w) > tol || Math.abs(pj.w) > tol) return;
    if ([pi, pj].some(p => p.u < -eps || p.u > 1 + eps || p.v < -eps || p.v > 1 + eps)) return;
    if (Math.abs(pi[axe] - pj[axe]) * Lp > tol) return; // pas parallèle aux lignes d'appui
    const t = Math.min(1, Math.max(0, (pi[axe] + pj[axe]) / 2));
    let l = lignes.find(x => Math.abs(x.t - t) * Lp <= tol);
    if (!l) lignes.push(l = { t, barres: [] });
    l.barres.push(k);
  });
  lignes.sort((a, b) => a.t - b.t);
  // largeur perpendiculaire à la ligne d'appui : Δt × aire / longueur de l'arête des appuis
  const larg = g.aire / (sens === "1" ? g.L2 : g.L1);
  lignes.forEach((l, i) => {
    const bas = i === 0 ? 0 : (lignes[i - 1].t + l.t) / 2, haut = i === lignes.length - 1 ? 1 : (l.t + lignes[i + 1].t) / 2;
    l.largeur = (haut - bas) * larg;
  });
  return { lignes, g };
}

// Répartition de tous les panneaux : { charges: { cas: [{ b, q, repere, panneau }] }, erreur?, bilan: [{ nom, cas, total, repris }] }
export function repartirPanneaux(modele) {
  const out = {}, bilan = [];
  const { noeuds = [], barres = [] } = modele;
  for (const [ip, P] of (modele.panneaux ?? []).entries()) {
    const nom = P.nom || `P${ip + 1}`;
    const charges = Object.entries(P.charges ?? {}).filter(([, c]) => c && Number.isFinite(+c.q) && +c.q !== 0);
    if (!charges.length) continue;
    const g = geometriePanneau(P);
    if (g.aire < 1e-6) return { erreur: `Panneau ${nom} : sommets alignés (aire nulle).` };
    const sens = P.sens === "deux" ? [["1", 0.5], ["2", 0.5]] : [[P.sens === "2" ? "2" : "1", 1]];
    const reps = sens.map(([s, part]) => ({ part, ...appuisPanneau(P, noeuds, barres, s) }));
    for (const r of reps) if (!r.lignes.length) return { erreur: `Panneau ${nom} : aucune barre porteuse dans son plan, parallèle aux lignes d'appui du sens ${P.sens === "deux" ? "1 ou 2" : P.sens === "2" ? "2" : "1"}. Vérifiez le sens porteur ou dessinez les solives, pannes ou lisses.` };
    for (const [cas, c] of charges) {
      const d = directionCharge(g, c.dir), f = +c.q * (c.proj ? Math.abs(g.n[2]) : 1);
      let repris = 0;
      for (const r of reps) for (const l of r.lignes) {
        // charge linéique = q × largeur × part ; chaque barre de la ligne reçoit sa longueur
        const ql = f * l.largeur * r.part;
        for (const k of l.barres) {
          (out[cas] ??= []).push({ b: k, q: d.map(v => v * ql), repere: "global", panneau: ip });
          const b = barres[k], L = Math.hypot(...sub(noeuds[b.j], noeuds[b.i]));
          repris += ql * L;
        }
      }
      bilan.push({ nom, cas, total: f * g.aire, repris });
    }
  }
  return { charges: out, bilan };
}

// Modèle avec les charges des panneaux ajoutées aux cas (pour le calcul et l'affichage)
function avecPanneauxSeuls(modele) {
  if (!modele.panneaux?.length) return { modele };
  const r = repartirPanneaux(modele);
  if (r.erreur) return { erreur: r.erreur };
  const charges = {};
  for (const c of new Set([...Object.keys(modele.charges ?? {}), ...Object.keys(r.charges)])) {
    const base = modele.charges?.[c] ?? {};
    charges[c] = { nodales: base.nodales ?? [], reparties: [...(base.reparties ?? []), ...(r.charges[c] ?? [])] };
  }
  return { modele: { ...modele, charges }, bilan: r.bilan };
}

// Charges des panneaux puis des silos
export function avecPanneaux(modele) {
  const p = avecPanneauxSeuls(modele);
  if (p.erreur) return p;
  const s = avecSilos(p.modele);
  if (s.erreur) return { erreur: s.erreur };
  return { modele: s.modele, bilan: p.bilan, bilanSilos: s.bilanSilos };
}

// Nouveau panneau d'un type, charges par défaut du type
export function panneau(type, pts, sens = "1", nom) {
  const t = TYPES_PANNEAU[type] ?? TYPES_PANNEAU.dalle;
  return { nom, type: TYPES_PANNEAU[type] ? type : "dalle", pts, sens, charges: structuredClone(t.defaut) };
}
