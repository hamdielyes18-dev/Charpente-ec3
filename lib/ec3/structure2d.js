// Calcul linéaire élastique (premier ordre) de structures planes par la méthode des déplacements : calculs seuls.
//  Nœuds : { x, y (m), appui: { ux, uy, rz } (bloqués si true) }.
//  Barres : { i, j (indices des nœuds), E (MPa), A (mm²), I (mm⁴), treillis (bool : barre articulée, effort normal seul) }.
//  Charges : nodales { n, Fx, Fy (kN), M (kN·m) } ; réparties sur barres { b, qx, qy (kN/m, repère global),
//   projetee (bool : par mètre de projection horizontale pour qy, verticale pour qx) }.
//  Les rotations des nœuds qui ne relient que des barres de treillis sont bloquées (sans effet sur les efforts).
//  Résultats : déplacements, réactions, efforts aux extrémités des barres dans le repère local (N > 0 traction,
//  V, M signe usuel) et fonction M(s), V(s), N(s) le long de chaque barre.
// Unités internes : kN, m (E en kN/m², A en m², I en m⁴).

function resoudre(K, F) {                                          // Gauss avec pivot partiel
  const n = F.length, A = K.map((r, i) => [...r, F[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    if (Math.abs(A[p][c]) < 1e-12) return null;
    [A[c], A[p]] = [A[p], A[c]];
    for (let r = c + 1; r < n; r++) {
      const f = A[r][c] / A[c][c];
      if (f) for (let k = c; k <= n; k++) A[r][k] -= f * A[c][k];
    }
  }
  const x = new Array(n).fill(0);
  for (let r = n - 1; r >= 0; r--) {
    let s = A[r][n];
    for (let k = r + 1; k < n; k++) s -= A[r][k] * x[k];
    x[r] = s / A[r][r];
  }
  return x;
}

export function calculerStructure({ noeuds, barres, chargesNodales = [], chargesReparties = [] }) {
  const nn = noeuds.length, ndl = 3 * nn;
  if (!nn || !barres.length) return { erreur: "Structure vide." };
  const geom = barres.map((b, k) => {
    const a = noeuds[b.i], c = noeuds[b.j];
    if (!a || !c || b.i === b.j) return null;
    const dx = c.x - a.x, dy = c.y - a.y, L = Math.hypot(dx, dy);
    if (!(L > 0) || !(b.E > 0) || !(b.A > 0) || (!b.treillis && !(b.I > 0))) return null;
    return { k, L, cos: dx / L, sin: dy / L, EA: b.E * 1e3 * b.A * 1e-6, EI: b.treillis ? 0 : b.E * 1e3 * b.I * 1e-12, treillis: !!b.treillis };
  });
  if (geom.some(g => !g)) return { erreur: "Barre mal définie (nœuds, longueur, section ou inertie)." };

  // Charges réparties en efforts locaux : q_n (perpendiculaire, vers +y local) et q_t (axiale)
  const locales = barres.map(() => ({ qt: 0, qn: 0 }));
  for (const q of chargesReparties) {
    const g = geom[q.b]; if (!g) continue;
    let qx = q.qx ?? 0, qy = q.qy ?? 0;
    if (q.projetee) { qy *= Math.abs(g.cos); qx *= Math.abs(g.sin); }
    locales[q.b].qt += qx * g.cos + qy * g.sin;
    locales[q.b].qn += -qx * g.sin + qy * g.cos;
  }

  const K = Array.from({ length: ndl }, () => new Array(ndl).fill(0));
  const F = new Array(ndl).fill(0);
  const T = g => {                                                 // local ← global (6 × 6)
    const { cos: c, sin: s } = g, R = Array.from({ length: 6 }, () => new Array(6).fill(0));
    for (const o of [0, 3]) { R[o][o] = c; R[o][o + 1] = s; R[o + 1][o] = -s; R[o + 1][o + 1] = c; R[o + 2][o + 2] = 1; }
    return R;
  };
  const kLocal = g => {
    const { L, EA, EI } = g, k = Array.from({ length: 6 }, () => new Array(6).fill(0));
    k[0][0] = k[3][3] = EA / L; k[0][3] = k[3][0] = -EA / L;
    if (!g.treillis) {
      const a = 12 * EI / L ** 3, b = 6 * EI / L ** 2, c = 4 * EI / L, e = 2 * EI / L;
      const v = [[1, 1, a], [1, 2, b], [1, 4, -a], [1, 5, b], [2, 2, c], [2, 4, -b], [2, 5, e], [4, 4, a], [4, 5, -b], [5, 5, c]];
      for (const [i, j, x] of v) { k[i][j] = x; k[j][i] = x; }
    }
    return k;
  };
  // Efforts d'encastrement parfait (repère local) pour q_t, q_n uniformes ; barre de treillis : moitié à chaque nœud
  const fep = (g, q) => {
    const { L } = g;
    if (g.treillis) return [-q.qt * L / 2, -q.qn * L / 2, 0, -q.qt * L / 2, -q.qn * L / 2, 0];
    return [-q.qt * L / 2, -q.qn * L / 2, -q.qn * L * L / 12, -q.qt * L / 2, -q.qn * L / 2, q.qn * L * L / 12];
  };
  const mult = (A, x) => A.map(r => r.reduce((s, v, i) => s + v * x[i], 0));
  const multT = (A, x) => A[0].map((_, j) => A.reduce((s, r, i) => s + r[j] * x[i], 0));

  const matrices = geom.map((g, k) => {
    const b = barres[k], R = T(g), kl = kLocal(g);
    const kg = R[0].map((_, i) => R[0].map((_, j) => { let s = 0; for (let p = 0; p < 6; p++) for (let q = 0; q < 6; q++) s += R[p][i] * kl[p][q] * R[q][j]; return s; }));
    const dl = [3 * b.i, 3 * b.i + 1, 3 * b.i + 2, 3 * b.j, 3 * b.j + 1, 3 * b.j + 2];
    for (let p = 0; p < 6; p++) for (let q = 0; q < 6; q++) K[dl[p]][dl[q]] += kg[p][q];
    const f0 = fep(g, locales[k]), f0g = multT(R, f0);
    for (let p = 0; p < 6; p++) F[dl[p]] -= f0g[p];
    return { R, kl, dl, f0 };
  });
  for (const c of chargesNodales) { F[3 * c.n] += c.Fx ?? 0; F[3 * c.n + 1] += c.Fy ?? 0; F[3 * c.n + 2] += c.M ?? 0; }

  // Degrés de liberté bloqués : appuis, et rotations des nœuds sans barre fléchie
  const bloque = new Array(ndl).fill(false);
  noeuds.forEach((n, i) => {
    if (n.appui?.ux) bloque[3 * i] = true;
    if (n.appui?.uy) bloque[3 * i + 1] = true;
    if (n.appui?.rz) bloque[3 * i + 2] = true;
    if (!barres.some(b => !b.treillis && (b.i === i || b.j === i))) bloque[3 * i + 2] = true;
  });
  const libres = [...Array(ndl).keys()].filter(i => !bloque[i]);
  const Kr = libres.map(i => libres.map(j => K[i][j])), Fr = libres.map(i => F[i]);
  const ur = resoudre(Kr, Fr);
  if (!ur) return { erreur: "Structure instable (mécanisme) : vérifiez les appuis et les liaisons." };
  const u = new Array(ndl).fill(0);
  libres.forEach((i, k) => { u[i] = ur[k]; });

  // Réactions : R = K·u − F (charges nodales et équivalentes)
  const Ku = mult(K, u);
  const reactions = noeuds.map((_, i) => ({
    Rx: bloque[3 * i] ? Ku[3 * i] - F[3 * i] : 0, Ry: bloque[3 * i + 1] ? Ku[3 * i + 1] - F[3 * i + 1] : 0,
    M: bloque[3 * i + 2] && noeuds[i].appui?.rz ? Ku[3 * i + 2] - F[3 * i + 2] : 0,
  }));

  const efforts = geom.map((g, k) => {
    const { R, kl, dl, f0 } = matrices[k];
    const ul = mult(R, dl.map(i => u[i]));
    const fl = mult(kl, ul).map((v, i) => v + f0[i]);
    // Convention : N > 0 traction ; V et M de la poutre (M > 0 tend la fibre inférieure locale, −y)
    const Ni = -fl[0], Vi = fl[1], Mi = -fl[2];
    const q = locales[k];
    const N = s => Ni - q.qt * s, V = s => Vi + q.qn * s, M = s => Mi + Vi * s + q.qn * s * s / 2;
    return { k, L: g.L, cos: g.cos, sin: g.sin, Ni, Nj: N(g.L), Vi, Vj: V(g.L), Mi, Mj: M(g.L), N, V, M, q };
  });
  const deplacements = noeuds.map((_, i) => ({ ux: u[3 * i], uy: u[3 * i + 1], rz: u[3 * i + 2] }));
  return { deplacements, reactions, efforts };
}

// Extrêmes de M le long d'une barre (échantillonnage)
export function extremes(e, n = 40) {
  let max = -Infinity, min = Infinity, sMax = 0, sMin = 0;
  for (let i = 0; i <= n; i++) {
    const s = e.L * i / n, m = e.M(s);
    if (m > max) { max = m; sMax = s; }
    if (m < min) { min = m; sMin = s; }
  }
  return { max, min, sMax, sMin };
}
