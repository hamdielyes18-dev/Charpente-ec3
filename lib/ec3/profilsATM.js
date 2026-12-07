// Profilés standard ATM (fichier « Standard ATM Profilés Version 7 ») : dimensions, longueurs de stock et matière
// reprises du fichier ; caractéristiques de section calculées ici à partir de la géométrie.
//  Tubes carrés et rectangulaires : angles arrondis, rayon extérieur r_o = 2t (t ≤ 6 mm), 2,5t (6 < t ≤ 10), 3t (t > 10)
//   pour les tubes formés à froid (EN 10219-2, tableau 2) ou 1,5t pour les tubes finis à chaud (EN 10210-2) ;
//   rayon intérieur r_i = r_o − t (r_i ≥ 0). Calcul exact sur un contour polygonal fin (arcs discrétisés).
//  Cornières à ailes égales : congé r1 et arrondi de bout d'aile r2 = r1/2 (EN 10056-1).
//  Tubes ronds, ronds, carrés pleins, ébauches (ronds creux) et plats : formules exactes.
//  Masse : ρ = 7 850 kg/m³ (acier), 7 900 kg/m³ (inox).
// Unités : mm, mm², mm⁴, mm³, kg/m.

const RHO = { Acier: 7850, Inox: 7900 };

// Données du fichier : [dimensions…, longueur (mm), matière]
const BRUT = {
  rond: [[21.3, 2, 6000, "Acier"], [26.2, 2, 6000, "Acier"], [33.7, 2.6, 6000, "Acier"], [42.4, 2.5, 6000, "Acier"], [48.3, 2.5, 6000, "Acier"], [60.3, 2.9, 6000, "Acier"],
    [70, 3, 6000, "Acier"], [88.9, 4, 12000, "Acier"], [101.6, 4, 12000, "Acier"], [114.3, 3.6, 12000, "Acier"], [133, 4, 12000, "Acier"], [139.7, 4, 12000, "Acier"],
    [152.4, 3, 12000, "Acier"], [168.3, 4, 12000, "Acier"], [193.7, 4, 12000, "Acier"], [219.1, 4, 12000, "Acier"], [273, 4, 12000, "Acier"], [323.9, 4, 12000, "Acier"],
    [355, 5, 12000, "Acier"], [406, 5, 12000, "Acier"], [26.9, 2, 6000, "Inox"], [42.4, 3, 6000, "Inox"], [60.3, 2, 6000, "Inox"]],
  carre: [[30, 30, 2, 6000, "Acier"], [40, 40, 2, 6000, "Acier"], [50, 50, 3, 6000, "Acier"], [60, 60, 3, 6000, "Acier"], [70, 70, 4, 6000, "Acier"], [80, 80, 4, 12000, "Acier"],
    [80, 80, 6, 12000, "Acier"], [90, 90, 4, 12000, "Acier"], [100, 100, 4, 12000, "Acier"], [120, 120, 4, 12000, "Acier"], [160, 160, 5, 12000, "Acier"]],
  rect: [[50, 30, 2, 6000, "Acier"], [60, 30, 1.5, 6000, "Acier"], [80, 60, 4, 12000, "Acier"], [100, 60, 3, 6000, "Acier"], [120, 60, 4, 12000, "Acier"], [160, 80, 4, 12000, "Acier"],
    [180, 80, 5, 12000, "Acier"], [200, 100, 3, 12000, "Acier"], [200, 120, 5, 12000, "Acier"], [300, 100, 5, 12000, "Acier"]],
  plat: [[20, 5, 6000, "Acier"], [20, 8, 6000, "Acier"], [30, 5, 6000, "Acier"], [30, 8, 6000, "Acier"], [30, 10, 6000, "Acier"], [35, 5, 6000, "Acier"], [40, 5, 6000, "Acier"],
    [40, 8, 6000, "Acier"], [45, 5, 6000, "Acier"], [50, 5, 6000, "Acier"], [50, 10, 6000, "Acier"], [60, 10, 6000, "Acier"], [80, 8, 6000, "Acier"], [100, 10, 6000, "Acier"],
    [150, 5, 6000, "Acier"], [40, 5, 6000, "Inox"], [50, 5, 6000, "Inox"], [50, 8, 6000, "Inox"], [60, 5, 6000, "Inox"], [60, 10, 6000, "Inox"], [80, 5, 6000, "Inox"]],
  corniere: [[25, 3, 6000, "Acier"], [30, 3, 6000, "Acier"], [40, 4, 6000, "Acier"], [50, 5, 12000, "Acier"], [60, 6, 12000, "Acier"], [70, 7, 12000, "Acier"],
    [80, 8, 12000, "Acier"], [90, 9, 12000, "Acier"], [100, 10, 12000, "Acier"], [120, 12, 12000, "Acier"], [150, 15, 12000, "Acier"], [40, 4, 6000, "Inox"], [50, 5, 6000, "Inox"]],
  ebauche: [[40, 20, 6000, "Acier"], [40, 25, 6000, "Acier"]],
  carrePlein: [[10, 6000, "Acier"], [20, 6000, "Acier"], [40, 6000, "Acier"]],
  rondPlein: [[6, 6000, "Acier"], [8, 6000, "Acier"], [10, 6000, "Acier"], [12, 6000, "Acier"], [20, 6000, "Acier"], [25, 6000, "Acier"], [30, 6000, "Acier"],
    [50, 6000, "Acier"], [15, 3000, "Inox"], [8, 3000, "Inox"], [5, 3000, "Inox"]],
};

// Congé r1 des cornières à ailes égales (EN 10056-1), selon l'aile
const R1_CORNIERE = { 25: 3.5, 30: 5, 40: 6, 50: 7, 60: 8, 70: 9, 80: 10, 90: 11, 100: 12, 120: 13, 150: 16 };

// ---------- Géométrie de polygones (contour extérieur sens direct, trous sens inverse) ----------
function arc(cx, cy, r, a0, a1, n = 24) {
  const pts = [];
  for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); }
  return pts;
}
// Rectangle B (selon x) × H (selon y) centré, angles de rayon r, sens direct
function rectArrondi(B, H, r) {
  const x = B / 2 - r, y = H / 2 - r, P = Math.PI;
  if (r <= 1e-9) return [[B / 2, -H / 2], [B / 2, H / 2], [-B / 2, H / 2], [-B / 2, -H / 2]];
  return [...arc(x, -y, r, -P / 2, 0), ...arc(x, y, r, 0, P / 2), ...arc(-x, y, r, P / 2, P), ...arc(-x, -y, r, P, 1.5 * P)];
}
// Intégrales d'un contour : aire, moments statiques, moments quadratiques (signés selon le sens)
function integrales(pts) {
  let A = 0, Sx = 0, Sy = 0, Ixx = 0, Iyy = 0, Ixy = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % pts.length], c = x0 * y1 - x1 * y0;
    A += c / 2; Sx += (y0 + y1) * c / 6; Sy += (x0 + x1) * c / 6;
    Ixx += (y0 * y0 + y0 * y1 + y1 * y1) * c / 12; Iyy += (x0 * x0 + x0 * x1 + x1 * x1) * c / 12;
    Ixy += (x0 * y1 + 2 * x0 * y0 + 2 * x1 * y1 + x1 * y0) * c / 24;
  }
  return { A, Sx, Sy, Ixx, Iyy, Ixy };
}
const somme = (...l) => l.reduce((s, x) => ({ A: s.A + x.A, Sx: s.Sx + x.Sx, Sy: s.Sy + x.Sy, Ixx: s.Ixx + x.Ixx, Iyy: s.Iyy + x.Iyy, Ixy: s.Ixy + x.Ixy }),
  { A: 0, Sx: 0, Sy: 0, Ixx: 0, Iyy: 0, Ixy: 0 });
const inverse = pts => [...pts].reverse();
// Découpe d'un contour par le demi-plan y ≥ 0 (Sutherland–Hodgman)
function demiPlan(pts) {
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const P = pts[i], Q = pts[(i + 1) % pts.length], inP = P[1] >= 0, inQ = Q[1] >= 0;
    if (inP) out.push(P);
    if (inP !== inQ) { const t = P[1] / (P[1] - Q[1]); out.push([P[0] + t * (Q[0] - P[0]), 0]); }
  }
  return out;
}
const rot = pts => pts.map(([x, y]) => [y, -x]);           // échange des axes (pour W_pl selon l'autre axe)

// Section creuse rectangulaire : axe y (fort) parallèle à B, hauteur H
export function rhs(H, B, t, fabrication = "froid") {
  const ro = fabrication === "chaud" ? 1.5 * t : t <= 6 ? 2 * t : t <= 10 ? 2.5 * t : 3 * t, ri = Math.max(ro - t, 0);
  const ext = rectArrondi(B, H, ro), int = inverse(rectArrondi(B - 2 * t, H - 2 * t, ri));
  const g = somme(integrales(ext), integrales(int));
  const Wply = 2 * somme(integrales(demiPlan(ext)), integrales(demiPlan(int))).Sx;
  const Wplz = 2 * somme(integrales(demiPlan(rot(ext))), integrales(demiPlan(rot(int)))).Sx;
  return { A: g.A, Iy: g.Ixx, Iz: g.Iyy, Wely: g.Ixx / (H / 2), Welz: g.Iyy / (B / 2), Wply, Wplz, ro, ri,
    It: 4 * ((H - t) * (B - t)) ** 2 * t / (2 * (H - t + B - t)) };      // I_t approché (Bredt, ligne moyenne à angles vifs)
}

// Cornière à ailes égales a × t, congé r1, arrondi d'aile r2 ; repère au talon puis au centre de gravité
export function corniere(a, t, r1 = R1_CORNIERE[a] ?? t, r2 = r1 / 2) {
  const P = Math.PI;
  // contour : talon en (0,0), ailes le long de +x et +y, sens direct
  const pts = [[0, 0], [a, 0], ...arc(a - r2, t - r2, r2, 0, P / 2, 12).slice(0),
    ...arc(t + r1, t + r1, r1, -P / 2, -P, 24),
    ...arc(t - r2, a - r2, r2, 0, P / 2, 12), [0, a]];
  const g = integrales(pts);
  const e = g.Sy / g.A;                                                    // distance du centre de gravité au dos de l'aile
  const Iy = g.Ixx - g.A * e * e, Ixy = g.Ixy - g.A * e * e;
  const Iu = Iy + Math.abs(Ixy), Iv = Iy - Math.abs(Ixy);                 // axes principaux (ailes égales : à 45°)
  return { A: g.A, e, Iy, Iz: Iy, Iu, Iv, Wely: Iy / (a - e), Welz: Iy / (a - e), Wply: null, Wplz: null, It: 2 * a * t ** 3 / 3, iy: Math.sqrt(Iy / g.A), iv: Math.sqrt(Iv / g.A), r1, r2 };
}

const fx = x => String(+x.toFixed(1)).replace(".", ",");
function fiche(famille, nom, dims, L, matiere, c) {
  const m = c.A * 1e-6 * (RHO[matiere] ?? 7850);
  return { famille, n: nom, dims, L, matiere, ...c, m, masseBarre: m * L / 1000, i: c.iy ?? Math.sqrt(c.Iy / c.A) };
}

export const FAMILLES_ATM = {
  rond: "Tubes ronds", carre: "Tubes carrés", rect: "Tubes rectangulaires", plat: "Plats", corniere: "Cornières",
  ebauche: "Ébauches (ronds creux)", carrePlein: "Carrés pleins", rondPlein: "Ronds pleins",
};

export const PROFILS_ATM = [
  ...BRUT.rond.map(([D, t, L, mat]) => {
    const d = D - 2 * t, A = Math.PI * (D * D - d * d) / 4, I = Math.PI * (D ** 4 - d ** 4) / 64;
    return fiche("rond", `Tube Ø${fx(D)} × ${fx(t)}${mat === "Inox" ? " inox" : ""}`, { D, t }, L, mat,
      { A, Iy: I, Iz: I, Wely: I / (D / 2), Welz: I / (D / 2), Wply: (D ** 3 - d ** 3) / 6, Wplz: (D ** 3 - d ** 3) / 6, It: 2 * I });
  }),
  ...BRUT.carre.map(([H, B, t, L, mat]) => fiche("carre", `Tube □ ${H} × ${B} × ${fx(t)}`, { H, B, t }, L, mat, rhs(H, B, t))),
  ...BRUT.rect.map(([H, B, t, L, mat]) => fiche("rect", `Tube ▭ ${H} × ${B} × ${fx(t)}`, { H, B, t }, L, mat, rhs(H, B, t))),
  ...BRUT.plat.map(([b, t, L, mat]) => fiche("plat", `Plat ${b} × ${t}${mat.toLowerCase() === "inox" ? " inox" : ""}`, { b, t }, L, mat === "inox" ? "Inox" : mat,
    { A: b * t, Iy: b * t ** 3 / 12, Iz: t * b ** 3 / 12, Wely: b * t * t / 6, Welz: t * b * b / 6, Wply: b * t * t / 4, Wplz: t * b * b / 4, It: b * t ** 3 / 3 * (1 - 0.63 * t / b) })),
  ...BRUT.corniere.map(([a, t, L, mat]) => fiche("corniere", `L ${a} × ${a} × ${t}${mat === "Inox" ? " inox" : ""}`, { a, t }, L, mat, corniere(a, t))),
  ...BRUT.ebauche.map(([D, d, L, mat]) => {
    const A = Math.PI * (D * D - d * d) / 4, I = Math.PI * (D ** 4 - d ** 4) / 64;
    return fiche("ebauche", `Ébauche Ø${D} / Ø${d}`, { D, d }, L, mat, { A, Iy: I, Iz: I, Wely: I / (D / 2), Welz: I / (D / 2), Wply: (D ** 3 - d ** 3) / 6, Wplz: (D ** 3 - d ** 3) / 6, It: 2 * I });
  }),
  ...BRUT.carrePlein.map(([c, L, mat]) => fiche("carrePlein", `Carré plein ${c} × ${c}`, { c }, L, mat,
    { A: c * c, Iy: c ** 4 / 12, Iz: c ** 4 / 12, Wely: c ** 3 / 6, Welz: c ** 3 / 6, Wply: c ** 3 / 4, Wplz: c ** 3 / 4, It: 0.1406 * c ** 4 })),
  ...BRUT.rondPlein.map(([D, L, mat]) => fiche("rondPlein", `Rond Ø${D}${mat === "Inox" ? " inox" : ""}`, { D }, L, mat,
    { A: Math.PI * D * D / 4, Iy: Math.PI * D ** 4 / 64, Iz: Math.PI * D ** 4 / 64, Wely: Math.PI * D ** 3 / 32, Welz: Math.PI * D ** 3 / 32, Wply: D ** 3 / 6, Wplz: D ** 3 / 6, It: Math.PI * D ** 4 / 32 })),
];

// Classe de section en compression pure (EN 1993-1-1 tableau 5.2) pour les tubes (acier au carbone)
export function classeCompression(p, fy) {
  const eps = Math.sqrt(235 / fy);
  if (p.famille === "rond") { const r = p.dims.D / p.dims.t; return r <= 50 * eps * eps ? 1 : r <= 70 * eps * eps ? 2 : r <= 90 * eps * eps ? 3 : 4; }
  if (p.famille === "carre" || p.famille === "rect") {
    const ct = (Math.max(p.dims.H, p.dims.B) - 3 * p.dims.t) / p.dims.t;
    return ct <= 33 * eps ? 1 : ct <= 38 * eps ? 2 : ct <= 42 * eps ? 3 : 4;
  }
  if (p.famille === "corniere") { const h = p.dims.a / p.dims.t; return h <= 15 * eps && 2 * p.dims.a / (2 * p.dims.t) <= 11.5 * eps ? 3 : 4; }
  return null;
}
