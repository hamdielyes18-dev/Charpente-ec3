// Poutre continue à travées égales, inertie constante, appuis simples (équation des trois moments).
// Charges ponctuelles mobiles (convoi de roues) et charge uniforme. Calculs seuls, sans affichage.
//
// Conventions : x global depuis l'appui de gauche (m) ; charges vers le bas positives ; moment positif en travée
// (fibre inférieure tendue) ; effort tranchant V = dM/dx ; flèche w positive vers le bas, donnée pour EI = 1
// (diviser par EI). Les moments et efforts tranchants ne dépendent pas de EI (inertie constante).

// Moments sur appuis M[0..N] (M[0] = M[N] = 0) pour des charges ponctuelles [{p, P}] et une charge uniforme w.
// Équation des trois moments, travées égales : M(i−1) + 4·M(i) + M(i+1) = −(1/L)·Σ termes de charge.
export function momentsAppuis(N, L, charges = [], w = 0) {
  const M = new Float64Array(N + 1);
  if (N < 2) return M;
  const r = new Float64Array(N + 1);                  // second membre aux appuis intermédiaires 1..N−1
  for (let i = 1; i < N; i++) r[i] = -w * L * L / 2;  // 2 × wL³/4, divisé par L
  for (const { p, P } of charges) {
    if (p < 0 || p > N * L) continue;
    const k = Math.min(Math.floor(p / L), N - 1), a = p - k * L, b = L - a;
    if (k + 1 <= N - 1) r[k + 1] -= P * a * (L * L - a * a) / (L * L);   // charge dans la travée de gauche de l'appui k+1
    if (k >= 1) r[k] -= P * b * (L * L - b * b) / (L * L);               // charge dans la travée de droite de l'appui k
  }
  // Système tridiagonal (diagonale 4, hors diagonale 1), méthode de Thomas
  const n = N - 1, c = new Float64Array(n), d = new Float64Array(n);
  for (let j = 0; j < n; j++) {
    const den = 4 - (j > 0 ? c[j - 1] : 0);
    c[j] = 1 / den;
    d[j] = (r[j + 1] - (j > 0 ? d[j - 1] : 0)) / den;
  }
  for (let j = n - 1; j >= 0; j--) M[j + 1] = d[j] - (j < n - 1 ? c[j] * M[j + 2] : 0);
  return M;
}

// Sections d'étude : nd intervalles par travée, plus les abscisses u = L/2 ± a/4 (moment maximal d'un convoi de deux
// roues d'entraxe a sur une travée isostatique). Les appuis intermédiaires apparaissent deux fois (fin de la travée
// k−1, début de la travée k) pour l'effort tranchant à gauche et à droite.
export function sections(N, L, nd = 48, entraxes = []) {
  const s = [];
  for (let k = 0; k < N; k++) {
    const us = new Set();
    for (let i = 0; i <= nd; i++) us.add(L * i / nd);
    for (const a of entraxes) for (const u of [L / 2 - a / 4, L / 2 + a / 4]) if (u > 0 && u < L) us.add(u);
    for (const u of [...us].sort((x, y) => x - y)) s.push({ k, u, x: k * L + u });
  }
  return s;
}

// Effets d'une charge unité placée en p (m) sur toutes les sections : M, V à gauche (VL) et à droite (VR) de la
// section, flèche (EI = 1). Renvoie aussi les moments sur appuis.
export function influence(N, L, secs, p) {
  const Ma = momentsAppuis(N, L, [{ p, P: 1 }]);
  const kc = p >= 0 && p <= N * L ? Math.min(Math.floor(p / L), N - 1) : -1;
  const a = p - kc * L, b = L - a;
  const n = secs.length;
  const M = new Float64Array(n), VL = new Float64Array(n), VR = new Float64Array(n), W = new Float64Array(n);
  for (let s = 0; s < n; s++) {
    const { k, u } = secs[s];
    const mA = Ma[k], mB = Ma[k + 1];
    let ms = 0, vl = 0, vr = 0, ws = 0;
    if (k === kc) {
      const RA = b / L;
      ms = u <= a ? RA * u : a * (L - u) / L;
      vl = RA - (a < u ? 1 : 0);       // juste à gauche de la section
      vr = RA - (a <= u ? 1 : 0);      // juste à droite
      ws = u <= a ? b * u * (L * L - b * b - u * u) / (6 * L) : a * (L - u) * (L * L - a * a - (L - u) ** 2) / (6 * L);
    }
    const dm = (mB - mA) / L;
    M[s] = ms + mA * (1 - u / L) + mB * u / L;
    VL[s] = vl + dm;
    VR[s] = vr + dm;
    W[s] = ws + (mA * u * (L - u) * (2 * L - u) + mB * u * (L * L - u * u)) / (6 * L);
  }
  return { M, VL, VR, W, Ma, kc, a };
}

// Effets d'une charge uniforme w (kN/m) sur toutes les travées.
export function effetsUniformes(N, L, secs, w) {
  const Ma = momentsAppuis(N, L, [], w);
  return secs.map(({ k, u }) => {
    const mA = Ma[k], mB = Ma[k + 1], dm = (mB - mA) / L;
    const V = w * (L / 2 - u) + dm;
    return {
      M: w * u * (L - u) / 2 + mA * (1 - u / L) + mB * u / L,
      VL: V, VR: V,
      W: w * u * (L ** 3 - 2 * L * u * u + u ** 3) / 24 + (mA * u * (L - u) * (2 * L - u) + mB * u * (L * L - u * u)) / (6 * L),
    };
  });
}

// Réactions d'appui d'une charge unité en p : R(i) = V à droite de l'appui − V à gauche (+ charge sur l'appui).
export function reactionsUnite(N, L, p) {
  const Ma = momentsAppuis(N, L, [{ p, P: 1 }]);
  const R = new Float64Array(N + 1);
  if (p < 0 || p > N * L) return R;
  const kc = Math.min(Math.floor(p / L), N - 1), a = p - kc * L;
  for (let i = 0; i <= N; i++) {
    // V juste à droite de l'appui i (travée i, u = 0⁺) et juste à gauche (travée i−1, u = L⁻)
    const vd = i < N ? (kc === i ? (L - a) / L : 0) + (Ma[i + 1] - Ma[i]) / L : 0;
    const vg = i > 0 ? (kc === i - 1 ? (L - a) / L - 1 : 0) + (Ma[i] - Ma[i - 1]) / L : 0;
    R[i] = vd - vg;
  }
  return R;
}

// Positions du convoi (abscisse de la première roue) : balayage régulier, plus chaque position mettant une roue
// exactement sur une section d'étude (les extrema sous charges ponctuelles sont atteints sous une roue).
export function positionsConvoi(N, L, secs, decalages, pas) {
  const pos = new Set();
  const dmax = Math.max(...decalages);
  for (let p = -dmax; p <= N * L + 1e-9; p += pas) pos.add(+p.toFixed(9));
  const eps = L * 1e-7;   // roue juste avant / juste après la section (valeurs limites de l'effort tranchant)
  for (const { x } of secs) for (const d of decalages) for (const e of [-eps, 0, eps]) pos.add(+(x - d + e).toFixed(9));
  return [...pos].filter(p => decalages.some(d => p + d >= 0 && p + d <= N * L));
}

// Enveloppes d'un convoi de roues (décalages fixes) pour plusieurs jeux de forces (linéarité : on calcule une fois
// les effets d'une force unité sous chaque roue). cas = [{ forces: [F roue 1, F roue 2, …] }].
// Renvoie, pour chaque cas : max/min de M, de V (à gauche et à droite), de la flèche, et des réactions.
export function enveloppeConvoi(N, L, secs, decalages, cas, pas = L / 48) {
  const n = secs.length;
  const env = cas.map(() => ({
    Mmax: new Float64Array(n).fill(-Infinity), Mmin: new Float64Array(n).fill(Infinity),
    Vmax: new Float64Array(n).fill(-Infinity), Vmin: new Float64Array(n).fill(Infinity),
    Wmax: new Float64Array(n).fill(-Infinity), Wmin: new Float64Array(n).fill(Infinity),
    Rmax: new Float64Array(N + 1).fill(-Infinity), Rmin: new Float64Array(N + 1).fill(Infinity),
  }));
  for (const p of positionsConvoi(N, L, secs, decalages, pas)) {
    const inf = decalages.map(d => influence(N, L, secs, p + d));
    const rea = decalages.map(d => reactionsUnite(N, L, p + d));
    cas.forEach(({ forces }, c) => {
      const e = env[c];
      for (let s = 0; s < n; s++) {
        let m = 0, vl = 0, vr = 0, w = 0;
        for (let j = 0; j < forces.length; j++) {
          const F = forces[j], I = inf[j];
          m += F * I.M[s]; vl += F * I.VL[s]; vr += F * I.VR[s]; w += F * I.W[s];
        }
        if (m > e.Mmax[s]) e.Mmax[s] = m;
        if (m < e.Mmin[s]) e.Mmin[s] = m;
        const vM = Math.max(vl, vr), vm = Math.min(vl, vr);
        if (vM > e.Vmax[s]) e.Vmax[s] = vM;
        if (vm < e.Vmin[s]) e.Vmin[s] = vm;
        if (w > e.Wmax[s]) e.Wmax[s] = w;
        if (w < e.Wmin[s]) e.Wmin[s] = w;
      }
      for (let i = 0; i <= N; i++) {
        let r = 0;
        for (let j = 0; j < forces.length; j++) r += forces[j] * rea[j][i];
        if (r > e.Rmax[i]) e.Rmax[i] = r;
        if (r < e.Rmin[i]) e.Rmin[i] = r;
      }
    });
  }
  return env;
}
