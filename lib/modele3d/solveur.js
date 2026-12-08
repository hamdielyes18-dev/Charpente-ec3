// Calcul linéaire élastique (premier ordre) des ossatures spatiales à barres par la méthode des déplacements : calculs seuls.
// Repère global : X, Y horizontaux, Z vertical vers le haut (gravité selon −Z).
// Nœuds : { x, y, z (m), appui: [ux, uy, uz, rx, ry, rz] (true = bloqué) }.
// Barres : { i, j (indices des nœuds), E, G (MPa), A (mm²), Iy, Iz, It (mm⁴), beta (°, rotation autour de l'axe de la barre),
//   rel: { i: bool, j: bool } (rotule : moments de flexion nuls à l'extrémité) }.
// Repère local d'une barre : x de i vers j ; pour une barre non verticale, y horizontal (Z × x) et z « vers le haut » (x × y) :
//   la flexion sous les charges verticales sollicite l'axe fort (I_y). Barre verticale : z local = X global (puis rotation beta).
// Cas de charges : { nodales: [{ n, F: [Fx, Fy, Fz, Mx, My, Mz] (kN, kN·m) }], reparties: [{ b, q: [qx, qy, qz] (kN/m), repere: "global" | "local" }] }.
// Unités internes : kN, m (E en kN/m², A en m², I en m⁴).
// Efforts le long d'une barre (abscisse s depuis i) : N (traction > 0), V_y, V_z, T, M_y (> 0 : fibre −z tendue, « moment positif »
//   d'une poutre sous charges de gravité), M_z.

const DDL = 6;

export function repereLocal(pi, pj, betaDeg = 0) {
  const d = [pj.x - pi.x, pj.y - pi.y, pj.z - pi.z], L = Math.hypot(...d);
  const x = d.map(v => v / L);
  let y, z;
  if (Math.abs(x[2]) > 0.999) {                       // barre verticale : z local = X global
    z = [1, 0, 0];
    y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]];
  } else {
    const yv = [-x[1], x[0], 0], n = Math.hypot(...yv);  // Z × x
    y = yv.map(v => v / n);
    z = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
  }
  const b = (betaDeg || 0) * Math.PI / 180, c = Math.cos(b), s = Math.sin(b);
  const y2 = y.map((v, k) => c * v + s * z[k]), z2 = z.map((v, k) => -s * y[k] + c * v);
  return { L, R: [x, y2, z2] };
}

// Matrice de rigidité locale 12 × 12 (ordre u, v, w, θx, θy, θz par nœud)
export function rigiditeLocale(L, E, G, A, Iy, Iz, It) {
  const k = Array.from({ length: 12 }, () => new Array(12).fill(0));
  const set = (a, b, v) => { k[a][b] += v; if (a !== b) k[b][a] += v; };
  const ea = E * A / L, gj = G * It / L;
  set(0, 0, ea); set(6, 6, ea); set(0, 6, -ea);
  set(3, 3, gj); set(9, 9, gj); set(3, 9, -gj);
  // flexion dans le plan x-y (I_z) : v, θz
  const a = E * Iz / L ** 3;
  set(1, 1, 12 * a); set(7, 7, 12 * a); set(1, 7, -12 * a);
  set(1, 5, 6 * L * a); set(1, 11, 6 * L * a); set(7, 5, -6 * L * a); set(7, 11, -6 * L * a);
  set(5, 5, 4 * L * L * a); set(11, 11, 4 * L * L * a); set(5, 11, 2 * L * L * a);
  // flexion dans le plan x-z (I_y) : w, θy (dw/dx = −θy)
  const c = E * Iy / L ** 3;
  set(2, 2, 12 * c); set(8, 8, 12 * c); set(2, 8, -12 * c);
  set(2, 4, -6 * L * c); set(2, 10, -6 * L * c); set(8, 4, 6 * L * c); set(8, 10, 6 * L * c);
  set(4, 4, 4 * L * L * c); set(10, 10, 4 * L * L * c); set(4, 10, 2 * L * L * c);
  return k;
}

// Forces nodales équivalentes (repère local) d'une charge uniforme locale q = [qx, qy, qz]
export function forcesEquivalentes(L, q) {
  const [qx, qy, qz] = q, f = new Array(12).fill(0);
  f[0] = f[6] = qx * L / 2;
  f[1] = f[7] = qy * L / 2; f[5] = qy * L * L / 12; f[11] = -qy * L * L / 12;
  f[2] = f[8] = qz * L / 2; f[4] = -qz * L * L / 12; f[10] = qz * L * L / 12;
  return f;
}

// Condensation statique des ddl libérés (rotules) : renvoie k et f modifiés, et de quoi retrouver les rotations libérées.
function condenser(k, f, libres) {
  if (!libres.length) return { k, f, rec: null };
  const garde = [...Array(12).keys()].filter(i => !libres.includes(i));
  const n = libres.length;
  // inverse de Krr (au plus 4 × 4) par Gauss-Jordan
  const M = libres.map((r, a) => [...libres.map(c => k[r][c]), ...libres.map((_, b) => (a === b ? 1 : 0))]);
  for (let c = 0; c < n; c++) {
    let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    [M[c], M[p]] = [M[p], M[c]];
    const d = M[c][c] || 1e-30;
    for (let j = 0; j < 2 * n; j++) M[c][j] /= d;
    for (let r = 0; r < n; r++) if (r !== c) { const t = M[r][c]; if (t) for (let j = 0; j < 2 * n; j++) M[r][j] -= t * M[c][j]; }
  }
  const inv = M.map(r => r.slice(n));
  const kc = Array.from({ length: 12 }, () => new Array(12).fill(0)), fc = new Array(12).fill(0);
  for (const a of garde) {
    fc[a] = f[a];
    for (let p = 0; p < n; p++) for (let q = 0; q < n; q++) fc[a] -= k[a][libres[p]] * inv[p][q] * f[libres[q]];
    for (const b of garde) {
      let v = k[a][b];
      for (let p = 0; p < n; p++) for (let q = 0; q < n; q++) v -= k[a][libres[p]] * inv[p][q] * k[libres[q]][b];
      kc[a][b] = v;
    }
  }
  return { k: kc, f: fc, rec: { libres, garde, inv } };
}

const versLocal = (R, v) => R.map(r => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]);
const versGlobal = (R, v) => [0, 1, 2].map(c => R[0][c] * v[0] + R[1][c] * v[1] + R[2][c] * v[2]);
const transf12 = (R, v, f) => { const o = []; for (let b = 0; b < 4; b++) o.push(...f(R, v.slice(3 * b, 3 * b + 3))); return o; };

// Résolution d'un système symétrique défini positif en bande (Cholesky). Renvoie null si singulier (mécanisme).
function choleskyBande(n, bw, get, F) {
  const W = bw + 1, L = new Float64Array(n * W);             // L[i][i-j] stocké en L[i*W + (i-j)]
  for (let i = 0; i < n; i++) {
    const j0 = Math.max(0, i - bw);
    for (let j = j0; j <= i; j++) {
      let s = get(i, j);
      const k0 = Math.max(j0, j - bw);
      for (let k = k0; k < j; k++) s -= L[i * W + (i - k)] * L[j * W + (j - k)];
      if (i === j) { if (!(s > 0)) return { singulier: i }; L[i * W] = Math.sqrt(s); }
      else L[i * W + (i - j)] = s / L[j * W];
    }
  }
  const y = new Float64Array(n);
  for (let i = 0; i < n; i++) { let s = F[i]; for (let k = Math.max(0, i - bw); k < i; k++) s -= L[i * W + (i - k)] * y[k]; y[i] = s / L[i * W]; }
  const x = new Float64Array(n);
  for (let i = n - 1; i >= 0; i--) { let s = y[i]; for (let k = i + 1; k <= Math.min(n - 1, i + bw); k++) s -= L[k * W + (k - i)] * x[k]; x[i] = s / L[i * W]; }
  return { x };
}

// Prépare les barres (repère, rigidité locale en kN-m) : partagé par tous les cas de charges.
export function preparer(noeuds, barres) {
  return barres.map((b, ib) => {
    const pi = noeuds[b.i], pj = noeuds[b.j];
    if (!pi || !pj || b.i === b.j) throw new Error(`Barre ${ib + 1} : nœuds invalides.`);
    const { L, R } = repereLocal(pi, pj, b.beta);
    if (!(L > 1e-6)) throw new Error(`Barre ${ib + 1} : longueur nulle.`);
    const E = b.E * 1e3, G = b.G * 1e3, A = b.A * 1e-6, Iy = b.Iy * 1e-12, Iz = b.Iz * 1e-12, It = Math.max(b.It ?? 0, 1e-3) * 1e-12;
    const libres = [...(b.rel?.i ? [4, 5] : []), ...(b.rel?.j ? [10, 11] : [])];
    return { L, R, E, G, A, Iy, Iz, It, k: rigiditeLocale(L, E, G, A, Iy, Iz, It), libres };
  });
}

// Calcul d'un cas de charges. Renvoie { d (déplacements nodaux, 6 par nœud), reactions, barres: [{ f1 (efforts d'extrémité i, local),
//   f (12), dl (12 déplacements locaux, rotations libérées comprises), q (charge locale) }] } ou { erreur }.
export function calculerCas(noeuds, barres, prep, cas) {
  const nn = noeuds.length, nd = nn * DDL;
  // charges locales uniformes par barre
  const qloc = barres.map(() => [0, 0, 0]);
  for (const c of cas.reparties ?? []) {
    const P = prep[c.b]; if (!P) continue;
    const ql = c.repere === "local" ? c.q : versLocal(P.R, c.q);
    for (let k = 0; k < 3; k++) qloc[c.b][k] += ql[k];
  }
  // numérotation des ddl libres
  const bloque = new Array(nd).fill(false);
  noeuds.forEach((n, i) => (n.appui ?? []).forEach((v, k) => { if (v) bloque[i * DDL + k] = true; }));
  const num = new Int32Array(nd).fill(-1); let nl = 0;
  for (let i = 0; i < nd; i++) if (!bloque[i]) num[i] = nl++;
  // largeur de bande
  let bw = 0;
  const elems = barres.map((b, ib) => {
    const P = prep[ib], fe = forcesEquivalentes(P.L, qloc[ib]);
    const { k, f, rec } = condenser(P.k, fe, P.libres);
    // passage au global : K = Tᵀ k T, F = Tᵀ f
    const T = (i, j) => { const bi = Math.floor(i / 3), bj = Math.floor(j / 3); return bi === bj ? P.R[i % 3][j % 3] : 0; };
    const KG = Array.from({ length: 12 }, () => new Array(12).fill(0));
    const kT = Array.from({ length: 12 }, (_, a) => Array.from({ length: 12 }, (_, c) => { let s = 0; for (let m = 3 * Math.floor(c / 3); m < 3 * Math.floor(c / 3) + 3; m++) s += k[a][m] * T(m, c); return s; }));
    for (let a = 0; a < 12; a++) for (let c = 0; c < 12; c++) { let s = 0; for (let m = 3 * Math.floor(a / 3); m < 3 * Math.floor(a / 3) + 3; m++) s += T(m, a) * kT[m][c]; KG[a][c] = s; }
    const FG = transf12(P.R, f, versGlobal);
    const dofs = [...Array(6).keys()].map(m => b.i * DDL + m).concat([...Array(6).keys()].map(m => b.j * DDL + m));
    const libresG = dofs.map(d => num[d]).filter(v => v >= 0);
    if (libresG.length) bw = Math.max(bw, Math.max(...libresG) - Math.min(...libresG));
    return { KG, FG, dofs, fe, rec, kc: k };
  });
  // assemblage en bande (stockage par lignes, colonnes j ≤ i)
  const W = bw + 1, Kb = new Float64Array(nl * W), F = new Float64Array(nl);
  const add = (i, j, v) => { if (j > i) [i, j] = [j, i]; Kb[i * W + (i - j)] += v; };
  let kmax = 0;
  for (const e of elems) for (let a = 0; a < 12; a++) {
    const ga = num[e.dofs[a]];
    if (ga < 0) continue;
    F[ga] += e.FG[a];
    for (let c = 0; c <= 11; c++) { const gc = num[e.dofs[c]]; if (gc < 0 || gc > ga) continue; add(ga, gc, e.KG[a][c]); if (ga === gc) kmax = Math.max(kmax, Math.abs(e.KG[a][c])); }
  }
  // charges nodales
  const Fn = new Float64Array(nd);
  for (const c of cas.nodales ?? []) for (let k = 0; k < 6; k++) Fn[c.n * DDL + k] += c.F[k] ?? 0;
  for (let i = 0; i < nd; i++) if (num[i] >= 0) F[num[i]] += Fn[i];
  // petits ressorts sur les rotations (nœuds articulés partout, sans effet sur l'équilibre)
  const eps = Math.max(kmax, 1) * 1e-9;
  for (let i = 0; i < nd; i++) if (num[i] >= 0 && i % DDL >= 3) Kb[num[i] * W] += eps;
  // ddl sans aucune rigidité (nœud isolé) : mécanisme
  const sol = choleskyBande(nl, bw, (i, j) => Kb[i * W + (i - j)], F);
  if (sol.singulier !== undefined) {
    const g = num.indexOf(sol.singulier), n = Math.floor(g / DDL);
    return { erreur: `Structure instable (mécanisme) au nœud ${n + 1}, direction ${["X", "Y", "Z", "RX", "RY", "RZ"][g % DDL]} : ajoutez un appui, un encastrement ou un contreventement.` };
  }
  const d = new Float64Array(nd);
  for (let i = 0; i < nd; i++) if (num[i] >= 0) d[i] = sol.x[num[i]];
  // contrôle de mécanisme « mou » (rotation libre retenue seulement par les petits ressorts) : déplacements énormes
  const dmax = Math.max(...d.filter((_, i) => i % DDL < 3).map(Math.abs), 0);
  if (dmax > 1e3) return { erreur: "Structure instable (mécanisme) : déplacements infinis. Vérifiez les appuis, rotules et contreventements." };
  // efforts des barres
  const reac = new Float64Array(nd);
  for (let i = 0; i < nd; i++) if (bloque[i]) reac[i] = -Fn[i];
  const res = barres.map((b, ib) => {
    const P = prep[ib], e = elems[ib];
    const dg = e.dofs.map(x => d[x]);
    const dl = transf12(P.R, dg, versLocal);
    if (e.rec) {                                      // rotations libérées : dr = Krr⁻¹ (fr − Krk dk)
      const { libres, garde, inv } = e.rec;
      const rhs = libres.map(r => e.fe[r] - garde.reduce((s, g) => s + P.k[r][g] * dl[g], 0));
      libres.forEach((r, p) => { dl[r] = libres.reduce((s, _, q) => s + inv[p][q] * rhs[q], 0); });
    }
    const f = P.k.map((row, a) => row.reduce((s, v, c) => s + v * dl[c], 0) - e.fe[a]);
    const fg = transf12(P.R, f, versGlobal);
    e.dofs.forEach((x, a) => { if (bloque[x]) reac[x] += fg[a]; });
    return { f, dl, q: qloc[ib] };
  });
  // réactions : somme des efforts des barres aux ddl bloqués moins la charge nodale directe
  const reactions = noeuds.map((n, i) => (n.appui ?? []).some(Boolean) ? [...Array(6).keys()].map(k => (bloque[i * DDL + k] ? reac[i * DDL + k] : 0)) : null);
  return { d, reactions, barres: res };
}

// Efforts internes à l'abscisse s (repère local) d'après les efforts d'extrémité f et la charge locale q
export function effortsEn(f, q, s) {
  const [qx, qy, qz] = q;
  return {
    N: -(f[0] + qx * s), Vy: f[1] + qy * s, Vz: f[2] + qz * s, T: -f[3],
    My: f[4] + f[2] * s + qz * s * s / 2, Mz: f[5] - f[1] * s - qy * s * s / 2,
  };
}

// Flèches locales v(s), w(s) (déplacement total et relatif à la corde) : Hermite + solution particulière de la charge uniforme
export function flecheEn(P, dl, q, s) {
  const L = P.L, x = s / L;
  const N1 = 1 - 3 * x * x + 2 * x ** 3, N2 = L * (x - 2 * x * x + x ** 3), N3 = 3 * x * x - 2 * x ** 3, N4 = L * (-x * x + x ** 3);
  const part = (qq, EI) => qq * s * s * (L - s) ** 2 / (24 * EI);
  const v = N1 * dl[1] + N2 * dl[5] + N3 * dl[7] + N4 * dl[11] + part(q[1], P.E * P.Iz);
  const w = N1 * dl[2] - N2 * dl[4] + N3 * dl[8] - N4 * dl[10] + part(q[2], P.E * P.Iy);
  const u = (1 - x) * dl[0] + x * dl[6];
  return { u, v, w, vr: v - ((1 - x) * dl[1] + x * dl[7]), wr: w - ((1 - x) * dl[2] + x * dl[8]) };
}
