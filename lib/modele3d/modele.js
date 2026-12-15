// Modèle 3D : matériaux, sections, combinaisons (EN 1990), analyse par cas puis superposition, vérifications EC3 des barres
// en acier, flèches et déplacements (ELS), optimisation des profilés par groupe. Calculs seuls (sans interface).
//
// Modèle : {
//   noeuds: [{ x, y, z (m), appui: "libre" | "encastre" | "rotule" | "appuiZ" | [6 booléens] }],
//   barres: [{ i, j, section: "IPE 300" | { b, h } (mm, rectangulaire), materiau, beta (°), rel: { i, j }, groupe, ky, kz, kLT,
//     maintenue (semelle comprimée tenue latéralement : pas de déversement), type (clé de ELEMENTS), fleche (L/… propre) }],
//   charges: { G|Q|S|W: { nodales: [{ n, F: [6] }], reparties: [{ b, q: [qx, qy, qz], repere }] } },
//   poidsPropre (bool), limites: { fleche (L/…), deplacement (H/…), cible (taux visé pour l'optimisation) } }
import { preparer, calculerCas, effortsEn, flecheEn } from "./solveur.js";
import { avecPanneaux } from "./panneaux.js";
import { AUTRES, AUTRE, verifierSimple } from "./sectionsAutres.js";
import { SECTIONS, aireCisaillementTube } from "../ec3/tubes.js";
import { famille } from "../ec3/profils.js";
import { geo, ALPHA, courbeFl, courbeLT, chiFl, chiLTProfil } from "../ec3/commun.js";
import { classesSection, modules } from "../ec3/poteau.js";

export const MATERIAUX = {
  S235: { nom: "Acier S235", E: 210000, G: 81000, poids: 78.5, fy: 235, acier: true },
  S275: { nom: "Acier S275", E: 210000, G: 81000, poids: 78.5, fy: 275, acier: true },
  S355: { nom: "Acier S355", E: 210000, G: 81000, poids: 78.5, fy: 355, acier: true },
  "C25/30": { nom: "Béton C25/30", E: 31000, G: 12900, poids: 25 },
  "C30/37": { nom: "Béton C30/37", E: 33000, G: 13750, poids: 25 },
  C24: { nom: "Bois C24", E: 11000, G: 690, poids: 4.2 },
  GL24h: { nom: "Lamellé-collé GL24h", E: 11500, G: 650, poids: 4.2 },
};

export const APPUIS = {
  libre: { nom: "Libre", v: [0, 0, 0, 0, 0, 0] },
  encastre: { nom: "Encastrement", v: [1, 1, 1, 1, 1, 1] },
  rotule: { nom: "Rotule (articulation)", v: [1, 1, 1, 0, 0, 0] },
  rotuleT: { nom: "Rotule, torsion bloquée", v: [1, 1, 1, 1, 0, 0] },
  appuiZ: { nom: "Appui simple (Z seul)", v: [0, 0, 1, 0, 0, 0] },
  glisseX: { nom: "Glissant selon X", v: [0, 1, 1, 0, 0, 0] },
  glisseY: { nom: "Glissant selon Y", v: [1, 0, 1, 0, 0, 0] },
};
export const vecteurAppui = a => (Array.isArray(a) ? a.map(Boolean) : (APPUIS[a] ?? APPUIS.libre).v.map(Boolean));

// Cas de charges et coefficients ψ (EN 1990, annexe A1, AN française)
export const CAS = {
  G: { nom: "Permanentes G", psi0: 1, psi2: 1 },
  Q: { nom: "Exploitation Q (cat. A/B)", psi0: 0.7, psi2: 0.3 },
  P: { nom: "Produit stocké P (silos)", psi0: 1, psi2: 1 },
  S: { nom: "Neige S (altitude ≤ 1000 m)", psi0: 0.5, psi2: 0 },
  W: { nom: "Vent W", psi0: 0.6, psi2: 0 },
};

export const PROFIL = Object.fromEntries(SECTIONS.map(p => [p.n, p]));
export const familleSection = p => (p.t === "AUTRE" ? p.famille : p.t === "TUBE" ? `Tube ${p.forme}` : famille(p));
// Toutes les sections proposées au modeleur : laminés, tubes, cornières, plats, ronds et carrés pleins, ébauches
export const SECTIONS_MODELE = [...SECTIONS, ...AUTRES];
export const sectionParNom = n => PROFIL[n] ?? AUTRE[n];

// Caractéristiques mécaniques d'une barre (mm, mm², mm⁴) et masse linéique (kg/m)
export function caracteristiques(barre) {
  const mat = MATERIAUX[barre.materiau] ?? MATERIAUX.S235;
  if (typeof barre.section === "string") {
    const p = PROFIL[barre.section];
    if (!p) {
      const q = AUTRE[barre.section]; if (!q) return null;
      return { p: null, autre: q, mat, nom: q.n, A: q.A, Iy: q.Iy, Iz: q.Iz, It: q.It, Iw: 0, m: q.m, h: q.h, b: q.b };
    }
    const g = geo(p);
    return { p, mat, nom: p.n, A: p.A * 100, Iy: p.Iy * 1e4, Iz: g.Iz, It: g.It, Iw: g.Iw, m: p.m, h: p.h, b: p.b };
  }
  const { b, h } = barre.section ?? {};
  if (!(b > 0 && h > 0)) return null;
  const c = Math.min(b, h), l = Math.max(b, h), r = c / l;
  const It = l * c ** 3 * (1 / 3 - 0.21 * r * (1 - r ** 4 / 12));
  return { p: null, mat, nom: `Rect. ${b} × ${h}`, A: b * h, Iy: b * h ** 3 / 12, Iz: h * b ** 3 / 12, It, m: mat.poids * b * h / 1e6 / 9.81 * 1e3, h, b };
}

// Combinaisons (EN 1990 éq. 6.10 ELU et caractéristique ELS) des cas présents
export function combinaisons(presents) {
  const vars = ["Q", "P", "S", "W"].filter(c => presents.includes(c));
  const elu = [{ nom: "1,35 G", type: "ELU", f: { G: 1.35 } }], els = [{ nom: "G", type: "ELS", f: { G: 1 } }];
  for (const v of vars) {
    const f = { G: 1.35, [v]: 1.5 }, g = { G: 1, [v]: 1 };
    let nom = `1,35 G + 1,5 ${v}`, nomS = `G + ${v}`;
    for (const o of vars) if (o !== v) {
      f[o] = 1.5 * CAS[o].psi0; g[o] = CAS[o].psi0;
      nom += ` + ${String(+(1.5 * CAS[o].psi0).toFixed(2)).replace(".", ",")} ${o}`; nomS += ` + ${String(CAS[o].psi0).replace(".", ",")} ${o}`;
    }
    elu.push({ nom, type: "ELU", f }); els.push({ nom: nomS, type: "ELS", f: g });
  }
  if (vars.includes("W")) elu.push({ nom: "G + 1,5 W (soulèvement)", type: "ELU", f: { G: 1, W: 1.5 } });
  return [...elu, ...els];
}

// Analyse : un calcul par cas, puis superposition linéaire pour chaque combinaison
export function analyser(modele0) {
  // charges des panneaux (dalles, couvertures, bardages) réparties sur les barres porteuses
  const ap = avecPanneaux(modele0);
  if (ap.erreur) return { erreur: ap.erreur };
  const modele = ap.modele, { noeuds, barres } = modele;
  if (!noeuds?.length || !barres?.length) return { erreur: "Modèle vide : ajoutez des nœuds et des barres." };
  const car = barres.map(caracteristiques);
  const ib = car.findIndex(c => !c);
  if (ib >= 0) return { erreur: `Barre ${ib + 1} : section inconnue.` };
  const N = noeuds.map(n => ({ x: n.x, y: n.y, z: n.z, appui: vecteurAppui(n.appui) }));
  if (!N.some(n => n.appui.some(Boolean))) return { erreur: "Aucun appui : bloquez au moins un nœud." };
  // maillage de calcul : chaque barre est découpée (en interne seulement) aux nœuds situés sur elle ; la barre reste un seul
  // élément du modèle (sélection, propriétés, vérification, longueur de flambement)
  const tron = troncons(noeuds, barres), B = [], segs = [];
  barres.forEach((b, k) => tron[k].forEach((t, m) => {
    const last = m === tron[k].length - 1;
    segs.push({ k, s0: t.s0 }); B.push({ i: t.i, j: t.j, E: car[k].mat.E, G: car[k].mat.G, A: car[k].A, Iy: car[k].Iy, Iz: car[k].Iz, It: car[k].It, beta: b.beta ?? 0, rel: { i: m === 0 && !!b.rel?.i, j: last && !!b.rel?.j } });
  }));
  const segsDe = barres.map(() => []); segs.forEach((g, e) => segsDe[g.k].push(e));
  let prepS;
  try { prepS = preparer(N, B); } catch (e) { return { erreur: e.message }; }
  const prep = barres.map((b, k) => { const e = segsDe[k]; return { ...prepS[e[0]], L: e.reduce((s, x) => s + prepS[x].L, 0) }; });
  const ch0 = { ...(modele.charges ?? {}) };
  if (modele.poidsPropre !== false) {
    const g = ch0.G ?? { nodales: [], reparties: [] };
    ch0.G = { nodales: g.nodales ?? [], reparties: [...(g.reparties ?? []), ...barres.map((_, k) => ({ b: k, q: [0, 0, -car[k].mat.poids * car[k].A / 1e6], repere: "global" }))] };
  }
  // charges réparties d'une barre → chacun de ses tronçons
  const ch = Object.fromEntries(Object.entries(ch0).map(([c, v]) => [c, { nodales: v?.nodales ?? [], reparties: (v?.reparties ?? []).flatMap(r => (segsDe[r.b] ?? []).map(e => ({ ...r, b: e }))) }]));
  const presents = Object.keys(CAS).filter(c => c === "G" || (ch[c] && ((ch[c].nodales?.length ?? 0) + (ch[c].reparties?.length ?? 0)) > 0));
  const cas = {};
  for (const c of presents) {
    const r = calculerCas(N, B, prepS, ch[c] ?? {});
    if (r.erreur) return { erreur: r.erreur };
    cas[c] = r;
  }
  const combos = combinaisons(presents).map(co => {
    const lin = (get, n) => { const o = new Float64Array(n); for (const [c, a] of Object.entries(co.f)) if (cas[c]) { const v = get(cas[c]); for (let k = 0; k < n; k++) o[k] += a * v[k]; } return o; };
    const d = lin(r => r.d, N.length * 6);
    const reactions = N.map((n, i) => (n.appui.some(Boolean) ? Array.from(lin(r => r.reactions[i], 6)) : null));
    const tr = B.map((_, e) => ({ s0: segs[e].s0, P: prepS[e], f: Array.from(lin(r => r.barres[e].f, 12)), dl: Array.from(lin(r => r.barres[e].dl, 12)), q: Array.from(lin(r => r.barres[e].q, 3)) }));
    const bars = barres.map((_, k) => { const t = segsDe[k].map(e => tr[e]); return { segs: t, f: t[0].f, dl: t[0].dl, q: t[0].q }; });
    return { ...co, d, reactions, barres: bars };
  });
  const res = { noeuds: N, barres: B, prep, car, cas, presents, combos, troncons: tron };
  res.verifs = barres.map((b, k) => verifierBarre(res, k, b, modele.limites ?? {}));
  res.tauxMax = Math.max(0, ...res.verifs.map(v => v.taux ?? 0));
  res.masse = car.reduce((s, c, k) => s + c.m * prep[k].L, 0);
  res.bilanPanneaux = ap.bilan ?? [];
  res.bilanSilos = ap.bilanSilos ?? [];
  return res;
}

// Tronçons de calcul d'une barre : nœuds du modèle situés sur la barre (hors extrémités), triés ; [{ i, j, s0 }]
export function troncons(noeuds, barres, tol = 1e-4) {
  return barres.map(b => {
    const A = noeuds[b.i], Bn = noeuds[b.j], d = [Bn.x - A.x, Bn.y - A.y, Bn.z - A.z], L2 = d[0] ** 2 + d[1] ** 2 + d[2] ** 2, L = Math.sqrt(L2);
    const ints = [];
    if (L2 > 0) noeuds.forEach((n, ni) => {
      if (ni === b.i || ni === b.j) return;
      const r = [n.x - A.x, n.y - A.y, n.z - A.z], t = (r[0] * d[0] + r[1] * d[1] + r[2] * d[2]) / L2;
      if (t <= 1e-6 || t >= 1 - 1e-6) return;
      if (Math.hypot(r[0] - t * d[0], r[1] - t * d[1], r[2] - t * d[2]) < tol) ints.push({ ni, t });
    });
    ints.sort((a, c) => a.t - c.t);
    const pts = [{ ni: b.i, t: 0 }, ...ints, { ni: b.j, t: 1 }];
    return pts.slice(1).map((p, m) => ({ i: pts[m].ni, j: p.ni, s0: pts[m].t * L }));
  });
}

// Efforts et déplacements locaux à l'abscisse s d'une barre (tronçons de calcul) ; flèches vr, wr relatives à la corde de la barre
export function etatEn(res, combo, k, s) {
  const bb = combo.barres[k], segs = bb.segs ?? [{ s0: 0, P: res.prep[k], f: bb.f, dl: bb.dl, q: bb.q }];
  const en = x => { let g = segs[0]; for (const t of segs) if (x >= t.s0 - 1e-9) g = t; const sl = Math.min(Math.max(x - g.s0, 0), g.P.L); return { ...effortsEn(g.f, g.q, sl), ...flecheEn(g.P, g.dl, g.q, sl) }; };
  const e = en(s);
  if (segs.length === 1) return e;
  const L = res.prep[k].L, a = en(0), b = en(L), x = L > 0 ? s / L : 0;
  return { ...e, vr: e.v - ((1 - x) * a.v + x * b.v), wr: e.w - ((1 - x) * a.w + x * b.w) };
}

// Échantillonnage des efforts d'une barre pour une combinaison (points réguliers + nœuds intermédiaires, de part et d'autre)
export function diagramme(res, combo, k, n = 20) {
  const L = res.prep[k].L, segs = combo.barres[k].segs ?? [];
  const ss = Array.from({ length: n + 1 }, (_, i) => L * i / n);
  for (const t of segs.slice(1)) ss.push(t.s0 - 1e-7, t.s0 + 1e-7);
  ss.sort((a, b) => a - b);
  return ss.map(s => ({ s: Math.min(Math.max(s, 0), L), ...etatEn(res, combo, k, Math.min(Math.max(s, 0), L)) }));
}

const v2 = x => x.toFixed(2).replace(".", ",");
const absMax = (pts, c) => Math.max(...pts.map(p => Math.abs(p[c])));

// Vérifications EC3 (barres en acier) et ELS (toutes les barres)
export function verifierBarre(res, k, barre, lim) {
  const c = res.car[k], P = res.prep[k], L = P.L, details = [];
  const enveloppe = { N: [0, 0], Vy: 0, Vz: 0, T: 0, My: 0, Mz: 0 };
  const verticale = Math.abs(P.R[0][2]) > Math.SQRT1_2;
  for (const co of res.combos) {
    const pts = diagramme(res, co, k);
    if (co.type === "ELU") {
      enveloppe.N[0] = Math.min(enveloppe.N[0], ...pts.map(p => p.N)); enveloppe.N[1] = Math.max(enveloppe.N[1], ...pts.map(p => p.N));
      for (const e of ["Vy", "Vz", "T", "My", "Mz"]) enveloppe[e] = Math.max(enveloppe[e], absMax(pts, e));
      if (c.mat.acier && c.p) for (const d of verifierAcier(c, pts, L, barre)) details.push({ ...d, combo: co.nom });
      if (c.mat.acier && c.autre) for (const d of verifierSimple(c, c.autre, pts, L, barre)) details.push({ ...d, combo: co.nom });
    } else {
      // ELS : flèche relative à la corde (poutres) ou déplacement relatif des extrémités (poteaux)
      if (!verticale) {
        const lf = barre.fleche ?? lim.fleche ?? 250, f = Math.max(...pts.map(p => Math.hypot(p.vr, p.wr))), adm = L / lf;
        details.push({ cle: "fleche", nom: `Flèche (L/${lf})`, sol: f * 1000, res: adm * 1000, unite: "mm", taux: f / adm, combo: co.nom });
      } else {
        const d = co.d, a = barre.i * 6, b = barre.j * 6, x = P.R[0];
        const du = [0, 1, 2].map(m => d[b + m] - d[a + m]), ax = du[0] * x[0] + du[1] * x[1] + du[2] * x[2];
        const tr = Math.hypot(...du.map((v, m) => v - ax * x[m])), adm = L / (lim.deplacement ?? 150);
        details.push({ cle: "depl", nom: `Déplacement horizontal relatif (H/${lim.deplacement ?? 150})`, sol: tr * 1000, res: adm * 1000, unite: "mm", taux: tr / adm, combo: co.nom });
      }
    }
  }
  // on garde, pour chaque vérification, la combinaison la plus défavorable
  const pire = {};
  for (const d of details) if (!pire[d.cle] || d.taux > pire[d.cle].taux) pire[d.cle] = d;
  const liste = Object.values(pire);
  return { taux: Math.max(0, ...liste.map(d => d.taux)), details: liste, enveloppe, acier: !!(c.mat.acier && (c.p || c.autre)), L };
}

// Vérification EC3 d'une barre en acier pour une combinaison ELU (points d'échantillonnage pts)
export function verifierAcier(c, pts, L, barre) {
  const p = c.p, fy = c.mat.fy, E = 210000, G = 81000;
  const cl = classesSection(p, fy), classe = cl.classe;
  const W = modules(p, c.Iz);
  const Wy = classe <= 2 ? W.Wply : W.Wely, Wz = classe <= 2 ? W.Wplz : W.Welz;
  const NRk = c.A * fy / 1e3, MyRk = Wy * fy / 1e6, MzRk = Wz * fy / 1e6;           // kN, kN·m
  let Avz, Avy;
  if (p.t === "TUBE") { Avz = aireCisaillementTube(p); Avy = p.forme === "rond" ? Avz : p.A * 100 * p.b / (p.b + p.h); }
  else if (p.t === "UPN") { Avz = c.A - 2 * p.b * p.tf + (p.tw + p.r) * p.tf; Avy = 2 * p.b * p.tf; }
  else { Avz = Math.max(c.A - 2 * p.b * p.tf + (p.tw + 2 * p.r) * p.tf, (p.h - 2 * p.tf) * p.tw); Avy = 2 * p.b * p.tf; }
  const VzRd = Avz * fy / Math.sqrt(3) / 1e3, VyRd = Avy * fy / Math.sqrt(3) / 1e3;
  const out = [];
  // §6.2.1(7) : critère linéaire (prudent) en chaque point
  const sec = Math.max(...pts.map(q => Math.abs(q.N) / NRk + Math.abs(q.My) / MyRk + Math.abs(q.Mz) / MzRk));
  out.push({ cle: "section", nom: `Résistance de section N + My + Mz (classe ${classe}${classe === 4 ? ", section efficace non calculée" : ""})`, taux: sec, ref: "§6.2.1(7)" });
  const Vz = absMax(pts, "Vz"), Vy = absMax(pts, "Vy");
  out.push({ cle: "Vz", nom: "Effort tranchant Vz", sol: Vz, res: VzRd, unite: "kN", taux: Vz / VzRd, ref: "§6.2.6" });
  out.push({ cle: "Vy", nom: "Effort tranchant Vy", sol: Vy, res: VyRd, unite: "kN", taux: Vy / VyRd, ref: "§6.2.6" });
  // stabilité : flambement (§6.3.1), déversement (§6.3.2), interaction (§6.3.3, annexe B, Cm = 1)
  const Nc = Math.max(0, ...pts.map(q => -q.N)), My = absMax(pts, "My"), Mz = absMax(pts, "Mz");
  if (Nc > 0 || My > 0) {
    const ky = barre.ky ?? 1, kz = barre.kz ?? 1, kLT = barre.kLT ?? 1;
    const Ncr = (I, kk) => Math.PI ** 2 * E * I / (kk * L * 1000) ** 2 / 1e3;
    const ly = Math.sqrt(NRk / Ncr(c.Iy, ky)), lz = Math.sqrt(NRk / Ncr(c.Iz, kz));
    const chiY = chiFl(ly, ALPHA[courbeFl(p, "y")]), chiZ = chiFl(lz, ALPHA[courbeFl(p, "z")]);
    const Lc = kLT * L * 1000;
    const Mcr = Math.PI ** 2 * E * c.Iz / Lc ** 2 * Math.sqrt((c.Iw ?? 0) / c.Iz + Lc ** 2 * G * c.It / (Math.PI ** 2 * E * c.Iz)) / 1e6;
    const lLT = Math.sqrt(MyRk / Mcr), chiLT = barre.maintenue || p.forme === "rond" ? 1 : chiLTProfil(p, lLT, courbeLT(p));
    const ny = Nc / (chiY * NRk), nz = Nc / (chiZ * NRk);
    const kyy = classe <= 2 ? 1 + Math.min(ly - 0.2, 0.8) * ny : 1 + 0.6 * Math.min(ly, 1) * ny;
    const kzz = classe <= 2 ? 1 + Math.min(2 * lz - 0.6, 1.4) * nz : 1 + 0.6 * Math.min(lz, 1) * nz;
    const sensible = chiLT < 1;
    const kzy = sensible ? Math.max(1 - 0.1 * Math.min(lz, 1) * nz / 0.75, 1 - 0.1 * nz / 0.75) : 0.6 * kyy, kyz = 0.6 * kzz;
    const e61 = ny + kyy * My / (chiLT * MyRk) + kyz * Mz / MzRk;
    const e62 = nz + kzy * My / (chiLT * MyRk) + kzz * Mz / MzRk;
    out.push({ cle: "stab", nom: `Flambement et déversement (χy = ${v2(chiY)}, χz = ${v2(chiZ)}, χLT = ${v2(chiLT)}${barre.maintenue ? ", semelle maintenue" : ""})`, taux: Math.max(e61, e62), ref: "§6.3.3, éq. 6.61 et 6.62, annexe B" });
  }
  return out;
}

// Optimisation : pour chaque groupe de barres en acier, plus léger profilé de la même famille respectant le taux visé.
// Itérations (les efforts d'une structure hyperstatique dépendent des rigidités) jusqu'à stabilité.
export function optimiser(modele, { cible, iterations = 8 } = {}) {
  const viser = cible ?? modele.limites?.cible ?? 1;
  let m = structuredClone(modele), journal = [];
  const masse0 = analyser(m).masse;
  for (let it = 0; it < iterations; it++) {
    const res = analyser(m);
    if (res.erreur) return { erreur: res.erreur };
    const groupes = {};
    m.barres.forEach((b, k) => { if (typeof b.section === "string" && MATERIAUX[b.materiau]?.acier) (groupes[b.groupe || b.section] ??= []).push(k); });
    let change = false;
    for (const [g, ks] of Object.entries(groupes)) {
      const actuel = sectionParNom(m.barres[ks[0]].section); if (!actuel) continue;
      const fam = familleSection(actuel);
      const cand = SECTIONS_MODELE.filter(p => familleSection(p) === fam).sort((a, b) => a.m - b.m);
      let choix = cand[cand.length - 1];
      for (const p of cand) {
        const passe = ks.every(k => {
          const b = { ...m.barres[k], section: p.n }, c = caracteristiques(b), r = { ...res, car: res.car.map((x, i) => (i === k ? c : x)) };
          // efforts inchangés (itération suivante pour la redistribution) ; flèches à l'échelle de la rigidité
          const v = verifierBarre(r, k, b, m.limites ?? {});
          const c0 = res.car[k], fr = c0.Iy / c.Iy;
          return v.details.every(d => (d.cle === "fleche" || d.cle === "depl" ? d.taux * fr : d.taux) <= viser);
        });
        if (passe) { choix = p; break; }
      }
      if (choix.n !== actuel.n) { ks.forEach(k => { m.barres[k].section = choix.n; }); change = true; journal.push({ iteration: it + 1, groupe: g, de: actuel.n, vers: choix.n }); }
    }
    if (!change) break;
  }
  const fin = analyser(m);
  return { modele: m, journal, masse0, masse: fin.masse, tauxMax: fin.tauxMax, res: fin };
}

// Grille d'axes : coordonnées cumulées d'une liste de travées (m)
export const coordonnees = travees => travees.reduce((a, t) => [...a, a[a.length - 1] + t], [0]);
// Lecture d'une saisie de travées « 6 6 2*5 » → [6, 6, 5, 5]
export function lireTravees(t) {
  const out = [];
  for (const m of String(t).replace(/,/g, ".").split(/[\s;]+/).filter(Boolean)) {
    const r = m.match(/^(\d+)\*([\d.]+)$/);
    if (r) for (let k = 0; k < Math.min(+r[1], 50); k++) out.push(+r[2]);
    else if (+m > 0) out.push(+m);
  }
  return out.slice(0, 60);
}

// Bâtiment à ossature : poteaux à chaque intersection, poutres selon X et Y à chaque niveau, pieds encastrés,
// plancher porteur dans le sens Y (charges sur les poutres selon X, largeur d'influence), vent selon X en nœuds de façade.
export function modeleBatiment({ tx = [6, 6], ty = [5, 5], tz = [3.5, 3.5], g = 3, q = 2.5, s = 0.45, w = 0.6, poteau = "HEB 200", poutreX = "IPE 300", poutreY = "IPE 240", materiau = "S235" } = {}) {
  const X = coordonnees(tx), Y = coordonnees(ty), Z = coordonnees(tz);
  const noeuds = [], id = {};
  for (const z of Z) for (const y of Y) for (const x of X) { id[`${x},${y},${z}`] = noeuds.length; noeuds.push({ x, y, z, appui: z === 0 ? "encastre" : "libre" }); }
  const barres = [], ch = { G: { nodales: [], reparties: [] }, Q: { nodales: [], reparties: [] }, S: { nodales: [], reparties: [] }, W: { nodales: [], reparties: [] } };
  const n = (x, y, z) => id[`${x},${y},${z}`];
  for (let k = 1; k < Z.length; k++) for (const y of Y) for (const x of X) barres.push({ i: n(x, y, Z[k - 1]), j: n(x, y, Z[k]), section: poteau, materiau, groupe: "Poteaux", type: "poteau" });
  for (let k = 1; k < Z.length; k++) {
    const toit = k === Z.length - 1;
    Y.forEach((y, iy) => {
      const larg = ((iy > 0 ? ty[iy - 1] : 0) + (iy < ty.length ? ty[iy] : 0)) / 2;
      for (let ix = 1; ix < X.length; ix++) {
        const b = barres.length;
        barres.push({ i: n(X[ix - 1], y, Z[k]), j: n(X[ix], y, Z[k]), section: poutreX, materiau, groupe: "Poutres X", type: "poutre", maintenue: true });
        ch.G.reparties.push({ b, q: [0, 0, -g * larg], repere: "global" });
        (toit ? ch.S : ch.Q).reparties.push({ b, q: [0, 0, -(toit ? s : q) * larg], repere: "global" });
      }
    });
    for (const x of X) for (let iy = 1; iy < Y.length; iy++) barres.push({ i: n(x, Y[iy - 1], Z[k]), j: n(x, Y[iy], Z[k]), section: poutreY, materiau, groupe: "Poutres Y", type: "poutre", maintenue: true });
    // vent : pression w (kN/m²) sur la façade x = 0, ramenée aux nœuds (hauteur et largeur d'influence)
    const hInf = ((tz[k - 1] ?? 0) + (tz[k] ?? 0)) / 2;
    Y.forEach((y, iy) => { const larg = ((iy > 0 ? ty[iy - 1] : 0) + (iy < ty.length ? ty[iy] : 0)) / 2; ch.W.nodales.push({ n: n(0, y, Z[k]), F: [w * hInf * larg, 0, 0, 0, 0, 0] }); });
  }
  return { grille: { x: X, y: Y, z: Z }, noeuds, barres, charges: ch, poidsPropre: true, limites: { fleche: 250, deplacement: 150, cible: 1 } };
}

// Types d'éléments de la saisie libre : profil, matériau, liaisons et options par défaut de chaque famille de barres.
// rel : rotules aux deux extrémités (barres articulées) ; beta : rotation autour de l'axe (lisses : inertie forte horizontale) ;
// fleche : limite L/… propre au type (valeurs usuelles, à confirmer selon l'annexe nationale et le marché).
export const ELEMENTS = {
  poteau: { nom: "Poteau", groupe: "Poteaux", section: "HEB 200", rel: false, beta: 0 },
  poutre: { nom: "Poutre", groupe: "Poutres", section: "IPE 300", rel: false, beta: 0, fleche: 250 },
  solive: { nom: "Solive", groupe: "Solives", section: "IPE 200", rel: true, beta: 0, maintenue: true, fleche: 250 },
  panne: { nom: "Panne", groupe: "Pannes", section: "IPE 140", rel: true, beta: 0, fleche: 200 },
  lisse: { nom: "Lisse de bardage", groupe: "Lisses", section: "UPN 120", rel: true, beta: 90, fleche: 150 },
  arbaletrier: { nom: "Arbalétrier", groupe: "Arbalétriers", section: "IPE 270", rel: false, beta: 0, fleche: 200 },
  contreventement: { nom: "Contreventement", groupe: "Contreventements", section: "Tube Ø60,3 × 2,9", rel: true, beta: 0 },
  treillis: { nom: "Barre de treillis", groupe: "Treillis", section: "Tube □ 80 × 80 × 4", rel: true, beta: 0 },
  autre: { nom: "Autre barre", groupe: "Autres", section: "IPE 200", rel: false, beta: 0 },
};

// Barre d'un type donné (section et matériau imposés si fournis)
export function barreType(type, i, j, { section, materiau = "S235" } = {}) {
  const e = ELEMENTS[type] ?? ELEMENTS.autre, b = { i, j, section: section ?? e.section, materiau, type: ELEMENTS[type] ? type : "autre", groupe: e.groupe, beta: e.beta, rel: { i: e.rel, j: e.rel } };
  if (e.maintenue) b.maintenue = true;
  if (e.fleche) b.fleche = e.fleche;
  return b;
}

// Applique le comportement d'un type à une barre existante (section conservée)
export function appliquerType(b, type) {
  const e = ELEMENTS[type]; if (!e) return b;
  Object.assign(b, { type, groupe: e.groupe, beta: e.beta, rel: { i: e.rel, j: e.rel } });
  if (e.maintenue) b.maintenue = true; else delete b.maintenue;
  if (e.fleche) b.fleche = e.fleche; else delete b.fleche;
  return b;
}

// Poteau posé d'un clic : du niveau inférieur de la grille jusqu'au point cliqué (ou jusqu'au niveau suivant depuis le premier)
export function tronconPoteau(Z, p) {
  const z = [...(Z ?? [])].sort((a, b) => a - b), k = z.findIndex(v => Math.abs(v - p.z) < 1e-6);
  if (k < 0 || z.length < 2) return null;
  const [z0, z1] = k > 0 ? [z[k - 1], z[k]] : [z[0], z[1]];
  return [{ x: p.x, y: p.y, z: z0 }, { x: p.x, y: p.y, z: z1 }];
}

// Modèle vide sur une grille d'axes (saisie libre : aucun élément n'est créé)
export const modeleVide = (tx = [6, 6], ty = [5], tz = [4]) => ({
  grille: { x: coordonnees(tx), y: coordonnees(ty), z: coordonnees(tz) }, noeuds: [], barres: [],
  charges: { G: { nodales: [], reparties: [] }, Q: { nodales: [], reparties: [] }, S: { nodales: [], reparties: [] }, W: { nodales: [], reparties: [] } },
  poidsPropre: true, limites: { fleche: 250, deplacement: 150, cible: 1 },
});

// Connexion automatique : toute barre qui passe par un nœud (hors extrémités) est coupée en ce nœud.
// Rotules conservées aux extrémités d'origine ; charges réparties uniformes recopiées sur les tronçons. Retourne le nombre de coupes.
export function decouperBarres(m, tol = 1e-4, seules = null) {
  let coupes = 0;
  for (let k = 0; k < m.barres.length; k++) {
    if (seules && !seules.has(k) && !seules.has(m.barres[k]._de)) continue;
    const b = m.barres[k], A = m.noeuds[b.i], B = m.noeuds[b.j];
    const d = [B.x - A.x, B.y - A.y, B.z - A.z], L2 = d[0] ** 2 + d[1] ** 2 + d[2] ** 2;
    if (!(L2 > 0)) continue;
    let best = null;
    m.noeuds.forEach((n, ni) => {
      if (ni === b.i || ni === b.j) return;
      const r = [n.x - A.x, n.y - A.y, n.z - A.z], t = (r[0] * d[0] + r[1] * d[1] + r[2] * d[2]) / L2;
      if (t <= 1e-6 || t >= 1 - 1e-6) return;
      const e = Math.hypot(r[0] - t * d[0], r[1] - t * d[1], r[2] - t * d[2]);
      if (e < tol && (!best || t < best.t)) best = { ni, t };
    });
    if (!best) continue;
    const nb = { ...structuredClone(b), i: best.ni, j: b.j, rel: { i: false, j: !!b.rel?.j } };
    if (seules) nb._de = seules.has(k) ? k : b._de;
    b.j = best.ni; b.rel = { i: !!b.rel?.i, j: false };
    const kn = m.barres.length; m.barres.push(nb);
    for (const c of Object.values(m.charges ?? {})) for (const q of [...(c.reparties ?? [])]) if (q.b === k) c.reparties.push({ ...structuredClone(q), b: kn });
    coupes++; k--; // la barre raccourcie peut contenir d'autres nœuds
  }
  for (const b of m.barres) delete b._de;
  // barres superposées (même paire de nœuds) : on garde la première
  const vus = new Map(), map = new Map(); let nk = 0;
  const garde = m.barres.filter((b, k) => { const c = `${Math.min(b.i, b.j)}-${Math.max(b.i, b.j)}`; if (vus.has(c)) return false; vus.set(c, k); map.set(k, nk++); return true; });
  if (garde.length < m.barres.length) {
    m.barres = garde;
    for (const c of Object.values(m.charges ?? {})) c.reparties = (c.reparties ?? []).filter(q => map.has(q.b)).map(q => ({ ...q, b: map.get(q.b) }));
  }
  return coupes;
}
