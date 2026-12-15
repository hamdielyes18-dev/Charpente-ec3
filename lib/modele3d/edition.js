// Modification géométrique du modèle 3D, comme dans les logiciels de calcul de structures : déplacer, copier (une ou
// plusieurs fois), miroir, rotation, prolonger une barre jusqu'à une autre, fusionner les nœuds confondus, inverser le sens.
// Fonctions pures : elles reçoivent un modèle (non modifié) et renvoient un nouveau modèle.
//
// Sélection : { n: [indices de nœuds], b: [indices de barres] }. Les nœuds traités sont les nœuds sélectionnés et ceux des
// barres sélectionnées, avec les nœuds intermédiaires posés sur ces barres (ils suivent la barre).
// Panneaux de charge : un panneau suit la transformation si ses trois sommets coïncident avec des nœuds traités.
// Charges : les charges réparties des barres copiées sont copiées ; les appuis des nœuds copiés aussi (comme un portique
// copié avec ses pieds) ; les forces nodales seulement pour les nœuds sélectionnés eux-mêmes.
import { noeudsAppui } from "./silos.js";

const TOL = 1e-6;
const cloner = m => JSON.parse(JSON.stringify(m));
const egal = (a, b, tol = TOL) => Math.abs(a.x - b.x) < tol && Math.abs(a.y - b.y) < tol && Math.abs(a.z - b.z) < tol;
const arr = x => Math.round(x * 1e6) / 1e6;     // supprime le bruit numérique (cos 90° = 6e-17)
const pt = p => ({ x: arr(p.x), y: arr(p.y), z: arr(p.z) });

// ---------- transformations ponctuelles ----------
export const translation = d => p => ({ x: p.x + d.x, y: p.y + d.y, z: p.z + d.z });
// rotation d'angle a (degrés) autour de l'axe passant par c, de direction « X », « Y » ou « Z » (règle de la main droite)
export const rotation = (c, a, axe = "Z") => {
  const r = a * Math.PI / 180, co = Math.cos(r), si = Math.sin(r);
  return p => {
    const u = p.x - c.x, v = p.y - c.y, w = p.z - c.z;
    if (axe === "X") return { x: p.x, y: c.y + co * v - si * w, z: c.z + si * v + co * w };
    if (axe === "Y") return { x: c.x + co * u + si * w, y: p.y, z: c.z - si * u + co * w };
    return { x: c.x + co * u - si * v, y: c.y + si * u + co * v, z: p.z };
  };
};
// symétrie par rapport au plan passant par p0, de normale n
export const symetrie = (p0, n) => {
  const l = Math.hypot(n.x, n.y, n.z) || 1, u = { x: n.x / l, y: n.y / l, z: n.z / l };
  return p => { const d = 2 * ((p.x - p0.x) * u.x + (p.y - p0.y) * u.y + (p.z - p0.z) * u.z); return { x: p.x - d * u.x, y: p.y - d * u.y, z: p.z - d * u.z }; };
};
// plan de symétrie vertical contenant la droite A–B (saisie en plan, comme une ligne miroir), ou plan horizontal z = A.z si A–B est vertical
export const planMiroir = (A, B) => {
  const dx = B.x - A.x, dy = B.y - A.y;
  if (Math.hypot(dx, dy) < TOL) return symetrie(A, { x: 0, y: 0, z: 1 });
  return symetrie(A, { x: -dy, y: dx, z: 0 });
};

// ---------- outils internes ----------
const indexNoeud = (m, p, appui = "libre") => {
  let k = m.noeuds.findIndex(n => egal(n, p));
  if (k < 0) { k = m.noeuds.length; m.noeuds.push({ ...pt(p), appui }); }
  return k;
};
const surSegment = (P, A, B, tol = 1e-4) => {
  const d = { x: B.x - A.x, y: B.y - A.y, z: B.z - A.z }, L2 = d.x * d.x + d.y * d.y + d.z * d.z;
  if (L2 < TOL) return false;
  const t = ((P.x - A.x) * d.x + (P.y - A.y) * d.y + (P.z - A.z) * d.z) / L2;
  if (t <= 1e-9 || t >= 1 - 1e-9) return false;
  return Math.hypot(A.x + t * d.x - P.x, A.y + t * d.y - P.y, A.z + t * d.z - P.z) < tol;
};
// nœuds entraînés par la sélection : nœuds choisis, extrémités et nœuds intermédiaires des barres choisies
export function noeudsDeSelection(m, sel) {
  const s = new Set(sel.n ?? []);
  for (const k of sel.b ?? []) {
    const b = m.barres[k]; if (!b) continue;
    s.add(b.i); s.add(b.j);
    m.noeuds.forEach((n, i) => { if (surSegment(n, m.noeuds[b.i], m.noeuds[b.j])) s.add(i); });
  }
  return [...s].filter(i => m.noeuds[i]).sort((a, b) => a - b);
}
// Silos qui suivent la transformation : ceux désignés (sel.silos) et ceux dont tous les nœuds d'appui sont traités
const silosAttaches = (m, nds, explicite = []) => {
  const set = new Set(nds);
  return (m.silos ?? []).map((S, k) => {
    if (explicite.includes(k)) return k;
    const ap = noeudsAppui(S, m.noeuds);
    return ap.length && ap.every(i => set.has(i)) ? k : -1;
  }).filter(k => k >= 0);
};
// Transforme le centre d'un silo ; un silo rectangulaire tourné d'un quart de tour échange ses côtés a et b
const transformerSilo = (S, f) => {
  const c = f({ x: S.x, y: S.y, z: S.z }), d = f({ x: S.x + 1, y: S.y, z: S.z });
  const Q = { ...S, x: +c.x.toFixed(6), y: +c.y.toFixed(6), z: +c.z.toFixed(6) };
  if (S.forme === "rectangulaire" && Math.abs(d.y - c.y) > Math.abs(d.x - c.x)) { Q.a = S.b; Q.b = S.a; }
  return Q;
};
const panneauxAttaches = (m, nds) => {
  const pts = nds.map(i => m.noeuds[i]);
  return (m.panneaux ?? []).map((P, k) => (P.pts.every(p => pts.some(q => egal(p, q, 1e-4))) ? k : -1)).filter(k => k >= 0);
};

// Fusion des nœuds confondus (distance < tol) ; barres de longueur nulle et doublons supprimés ; charges renumérotées.
// L'appui retenu est le plus contraint des nœuds fusionnés (le premier non libre).
export function fusionnerNoeuds(modele, tol = 1e-4) {
  const m = cloner(modele), map = [], garde = [];
  m.noeuds.forEach((n, i) => {
    const k = garde.findIndex(j => egal(m.noeuds[j], n, tol));
    if (k < 0) { map[i] = garde.length; garde.push(i); }
    else { map[i] = k; const g = m.noeuds[garde[k]]; if ((g.appui ?? "libre") === "libre" && n.appui && n.appui !== "libre") g.appui = n.appui; }
  });
  const fusionnes = m.noeuds.length - garde.length;
  m.noeuds = garde.map(i => m.noeuds[i]);
  const mapB = new Map(), barres = [];
  m.barres.forEach((b, k) => {
    const i = map[b.i], j = map[b.j];
    if (i === j) return;
    const d = barres.findIndex(x => (x.i === i && x.j === j) || (x.i === j && x.j === i));
    if (d >= 0) { mapB.set(k, d); return; }
    mapB.set(k, barres.length); barres.push({ ...b, i, j });
  });
  const supprimees = m.barres.length - barres.length;
  m.barres = barres;
  for (const c of Object.values(m.charges ?? {})) {
    c.reparties = (c.reparties ?? []).filter(x => mapB.has(x.b)).map(x => ({ ...x, b: mapB.get(x.b) }));
    c.nodales = (c.nodales ?? []).map(x => ({ ...x, n: map[x.n] })).filter(x => x.n !== undefined);
  }
  return { modele: m, fusionnes, supprimees };
}

// Applique f aux nœuds de la sélection.
// copies = 0 : déplacement (ou symétrie/rotation sur place). copies = n ≥ 1 : n copies, la k-ième obtenue en appliquant f k fois.
// Renvoie { modele, sel (éléments créés ou déplacés), nb: { noeuds, barres, panneaux } }.
export function transformer(modele, sel, f, { copies = 0 } = {}) {
  const m = cloner(modele), nds = noeudsDeSelection(m, sel);
  const brs = [...new Set(sel.b ?? [])].filter(k => m.barres[k]);
  const pans = panneauxAttaches(m, nds), sils = silosAttaches(m, nds, (sel.silos ?? []).filter(k => m.silos?.[k]));
  if (!nds.length && !sils.length) return { modele, sel, nb: { noeuds: 0, barres: 0, panneaux: 0, silos: 0 } };
  if (!copies) {
    for (const i of nds) Object.assign(m.noeuds[i], pt(f(m.noeuds[i])));
    for (const k of pans) m.panneaux[k].pts = m.panneaux[k].pts.map(p => pt(f(p)));
    for (const k of sils) m.silos[k] = transformerSilo(m.silos[k], f);
    const r = fusionnerNoeuds(m);
    // la sélection suit les éléments déplacés (retrouvés par leur position)
    const nouv = r.modele, pos = nds.map(i => m.noeuds[i]);
    const selN = (sel.n ?? []).map(i => nouv.noeuds.findIndex(n => egal(n, m.noeuds[i], 1e-4))).filter(i => i >= 0);
    const selB = brs.map(k => { const b = m.barres[k]; const i = nouv.noeuds.findIndex(n => egal(n, m.noeuds[b.i], 1e-4)), j = nouv.noeuds.findIndex(n => egal(n, m.noeuds[b.j], 1e-4)); return nouv.barres.findIndex(x => (x.i === i && x.j === j) || (x.i === j && x.j === i)); }).filter(k => k >= 0);
    return { modele: nouv, sel: { n: selN, b: selB }, nb: { noeuds: pos.length, barres: brs.length, panneaux: pans.length, silos: sils.length } };
  }
  const nN0 = m.noeuds.length, nB0 = m.barres.length, nP0 = m.panneaux?.length ?? 0, nS0 = m.silos?.length ?? 0;
  const selN = new Set(sel.n ?? []), creesN = [], creesB = [];
  let cur = new Map(nds.map(i => [i, { ...m.noeuds[i] }]));
  let curPans = pans.map(k => m.panneaux[k].pts);
  let curSils = sils.map(k => m.silos[k]);
  for (let r = 1; r <= copies; r++) {
    const suiv = new Map(), idx = new Map();
    for (const i of nds) {
      const p = pt(f(cur.get(i))); suiv.set(i, p);
      const avant = m.noeuds.length, k = indexNoeud(m, p, m.noeuds[i].appui ?? "libre");
      idx.set(i, k); if (k >= avant) creesN.push(k);
    }
    for (const k of brs) {
      const b = m.barres[k], i = idx.get(b.i), j = idx.get(b.j);
      if (i === j || m.barres.some(x => (x.i === i && x.j === j) || (x.i === j && x.j === i))) continue;
      const nk = m.barres.length; m.barres.push({ ...cloner(b), i, j }); creesB.push(nk);
      for (const c of Object.values(m.charges ?? {})) for (const q of (c.reparties ?? []).filter(x => x.b === k)) c.reparties.push({ ...cloner(q), b: nk });
    }
    for (const c of Object.values(m.charges ?? {})) for (const q of (c.nodales ?? []).filter(x => selN.has(x.n) && x.n < nN0)) c.nodales.push({ ...cloner(q), n: idx.get(q.n) });
    curPans = curPans.map(pts => pts.map(p => pt(f(p))));
    pans.forEach((k, a) => { const P = cloner(m.panneaux[k]); P.pts = curPans[a]; P.nom = `P${m.panneaux.length + 1}`; m.panneaux.push(P); });
    curSils = curSils.map(S => transformerSilo(S, f));
    curSils.forEach(S => { m.silos.push({ ...cloner(S), nom: `S${m.silos.length + 1}` }); });
    cur = suiv;
  }
  return { modele: m, sel: { n: brs.length ? [] : creesN, b: creesB },
    nb: { noeuds: m.noeuds.length - nN0, barres: m.barres.length - nB0, panneaux: (m.panneaux?.length ?? 0) - nP0, silos: (m.silos?.length ?? 0) - nS0 } };
}

// Points les plus proches de deux droites (A1 + s·d1, A2 + t·d2) ; null si parallèles
export function plusProches(A1, B1, A2, B2) {
  const d1 = { x: B1.x - A1.x, y: B1.y - A1.y, z: B1.z - A1.z }, d2 = { x: B2.x - A2.x, y: B2.y - A2.y, z: B2.z - A2.z };
  const r = { x: A1.x - A2.x, y: A1.y - A2.y, z: A1.z - A2.z };
  const dot = (u, v) => u.x * v.x + u.y * v.y + u.z * v.z;
  const a = dot(d1, d1), b = dot(d1, d2), c = dot(d2, d2), d = dot(d1, r), e = dot(d2, r), den = a * c - b * b;
  if (Math.abs(den) < 1e-12 * a * c) return null;
  const s = (b * e - c * d) / den, t = (a * e - b * d) / den;
  const P = { x: A1.x + s * d1.x, y: A1.y + s * d1.y, z: A1.z + s * d1.z }, Q = { x: A2.x + t * d2.x, y: A2.y + t * d2.y, z: A2.z + t * d2.z };
  return { s, t, P, Q, d: Math.hypot(P.x - Q.x, P.y - Q.y, P.z - Q.z) };
}

// Prolonge (ou raccourcit) la barre k jusqu'à la droite de la barre cible : l'extrémité la plus proche de l'intersection est
// déplacée (ou, si cette extrémité porte d'autres barres, un nouveau nœud est créé). Erreur si les droites ne se coupent pas.
export function prolonger(modele, k, cible) {
  const m = cloner(modele), b = m.barres[k], c = m.barres[cible];
  if (!b || !c || k === cible) return { erreur: "Choisissez deux barres différentes." };
  const A = m.noeuds[b.i], B = m.noeuds[b.j];
  const r = plusProches(A, B, m.noeuds[c.i], m.noeuds[c.j]);
  if (!r) return { erreur: "Barres parallèles : pas d'intersection." };
  if (r.d > 1e-3) return { erreur: `Les deux barres ne sont pas concourantes (écart ${r.d.toFixed(3)} m).` };
  if (r.s > 1e-9 && r.s < 1 - 1e-9) return { erreur: "L'intersection est déjà sur la barre : rien à prolonger (utilisez « Diviser » pour un nœud)." };
  const bout = r.s >= 1 ? "j" : "i", nb = b[bout], P = pt(r.P);
  const partage = m.barres.some((x, i) => i !== k && (x.i === nb || x.j === nb));
  if (partage) b[bout] = indexNoeud(m, P); else Object.assign(m.noeuds[nb], P);
  const f = fusionnerNoeuds(m);
  return { modele: f.modele, point: P };
}

export function inverser(modele, brs) {
  const m = cloner(modele);
  for (const k of brs) { const b = m.barres[k]; if (!b) continue; [b.i, b.j] = [b.j, b.i]; if (b.rel) b.rel = { i: b.rel.j, j: b.rel.i }; }
  return m;
}
