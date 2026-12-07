// Résistance au feu des éléments en béton armé par les méthodes tabulées (NF EN 1992-1-2 §5) : calculs seuls.
//  Poutres isostatiques (tableau 5.5) : couples (b_min ; a) ; l'élément satisfait la durée si b ≥ b_min et a ≥ a(b),
//   a interpolé linéairement entre les colonnes (§5.6.1(1)) ; épaisseur d'âme b_w ≥ b_w,min ; distance latérale
//   a_sd = a + 10 mm pour les barres d'angle d'un seul lit (§5.6.3(3)).
//  Dalles pleines isostatiques (tableau 5.8) : h_s ≥ h_min, a ≥ a_min (un sens ; deux sens selon l_y/l_x).
//  Poteaux (méthode A, §5.3.2, expression 5.7) : R = 120·[(R_ηfi + R_a + R_l + R_b + R_n)/120]^1,8 avec
//   R_ηfi = 83[1 − μ_fi(1 + ω)/((0,85/α_cc) + ω)], R_a = 1,60(a − 30), R_l = 9,60(5 − l_0,fi), R_b = 0,09·b',
//   R_n = 0 (4 barres) ou 12 (plus de 4 barres), ω = A_s·f_yd/(A_c·f_cd), b' = 2A_c/(b + h) pour h ≤ 1,5b.
//   Domaine : 25 ≤ a ≤ 80 mm, 2 ≤ l_0,fi ≤ 6 m, 200 ≤ b' ≤ 450 mm, h ≤ 1,5b, e ≤ 0,15b, A_s/A_c < 4 %.
// Unités : mm, m pour l_0,fi.

export const DUREES = [30, 60, 90, 120, 180, 240];

// Tableau 5.5 (poutres isostatiques) : [ [b_min, a] × 4 ], b_w,min
export const TAB_POUTRES = {
  30: { c: [[80, 25], [120, 20], [160, 15], [200, 15]], bw: 80 },
  60: { c: [[120, 40], [160, 35], [200, 30], [300, 25]], bw: 100 },
  90: { c: [[150, 55], [200, 45], [300, 40], [400, 35]], bw: 110 },
  120: { c: [[200, 65], [240, 60], [300, 55], [500, 50]], bw: 130 },
  180: { c: [[240, 80], [300, 70], [400, 65], [600, 60]], bw: 150 },
  240: { c: [[280, 90], [350, 80], [500, 75], [700, 70]], bw: 170 },
};

// Tableau 5.8 (dalles isostatiques) : h_min, a (un sens), a (deux sens l_y/l_x ≤ 1,5), a (1,5 < l_y/l_x ≤ 2)
export const TAB_DALLES = {
  30: { h: 60, a1: 10, a2: 10, a3: 10 }, 60: { h: 80, a1: 20, a2: 10, a3: 15 }, 90: { h: 100, a1: 30, a2: 15, a3: 20 },
  120: { h: 120, a1: 40, a2: 20, a3: 25 }, 180: { h: 150, a1: 55, a2: 30, a3: 40 }, 240: { h: 175, a1: 65, a2: 40, a3: 50 },
};

// a requis pour une poutre de largeur b (interpolation entre colonnes) ; null si b < b_min de la 1re colonne
export function aPoutre(R, b) {
  const c = TAB_POUTRES[R].c;
  if (b < c[0][0]) return null;
  if (b >= c[3][0]) return c[3][1];
  for (let i = 1; i < 4; i++) if (b <= c[i][0]) {
    const [b0, a0] = c[i - 1], [b1, a1] = c[i];
    return a0 + (a1 - a0) * (b - b0) / (b1 - b0);
  }
  return c[3][1];
}

export function calculerFeu(d) {
  const type = d.type;
  if (type === "poutre") {
    const { b, bw, a, unLit } = d;
    if (![b, bw, a].every(Number.isFinite) || b <= 0 || bw <= 0 || a <= 0) return { erreur: "Largeur, épaisseur d'âme et distance a positives." };
    const lignes = DUREES.map(R => {
      const areq = aPoutre(R, b);
      const asd = areq === null ? null : areq + (unLit ? 10 : 0);
      const ok = areq !== null && a >= areq - 1e-9 && bw >= TAB_POUTRES[R].bw;
      return { R, bmin: TAB_POUTRES[R].c[0][0], bwmin: TAB_POUTRES[R].bw, areq, asd, ok };
    });
    return { type, b, bw, a, unLit, lignes, R: Math.max(0, ...lignes.filter(l => l.ok).map(l => l.R)) };
  }
  if (type === "dalle") {
    const { h, a, sens, rapport } = d;
    if (![h, a].every(Number.isFinite) || h <= 0 || a <= 0) return { erreur: "Épaisseur et distance a positives." };
    const cle = sens === "un" ? "a1" : (rapport ?? 1) <= 1.5 ? "a2" : "a3";
    if (sens !== "un" && (rapport ?? 1) > 2) return { erreur: "Dalle portant dans deux sens : l_y/l_x ≤ 2 (sinon un sens)." };
    const lignes = DUREES.map(R => {
      const t = TAB_DALLES[R];
      return { R, hmin: t.h, areq: t[cle], ok: h >= t.h && a >= t[cle] };
    });
    return { type, h, a, sens, rapport, cle, lignes, R: Math.max(0, ...lignes.filter(l => l.ok).map(l => l.R)) };
  }
  if (type === "poteau") {
    const { b, h, a, l0fi, As, fck, fyk, NEdfi, NRd, nBarres, e } = d;
    const alphaCC = d.alphaCC ?? 1;
    if (![b, h, a, l0fi, As, fck, fyk, NEdfi, NRd].every(Number.isFinite) || b <= 0 || h <= 0 || a <= 0 || l0fi <= 0 || As <= 0 || NEdfi <= 0 || NRd <= 0)
      return { erreur: "Vérifiez les données du poteau (dimensions, aciers, efforts positifs)." };
    const bb = Math.min(b, h), hh = Math.max(b, h);
    const Ac = b * h;
    const bp = hh <= 1.5 * bb ? 2 * Ac / (b + h) : 1.2 * bb;
    const omega = As * fyk / 1.15 / (Ac * alphaCC * fck / 1.5);
    const mu = NEdfi / NRd;
    const Reta = 83 * (1 - mu * (1 + omega) / (0.85 / alphaCC + omega));
    const Ra = 1.6 * (a - 30), Rl = 9.6 * (5 - l0fi), Rb = 0.09 * bp, Rn = nBarres > 4 ? 12 : 0;
    const somme = Reta + Ra + Rl + Rb + Rn;
    const R = somme > 0 ? 120 * (somme / 120) ** 1.8 : 0;
    const domaine = [
      ["25 ≤ a ≤ 80 mm", a >= 25 && a <= 80], ["2 ≤ l_0,fi ≤ 6 m", l0fi >= 2 && l0fi <= 6], ["200 ≤ b' ≤ 450 mm", bp >= 200 && bp <= 450],
      ["h ≤ 1,5·b", hh <= 1.5 * bb], ["A_s/A_c < 4 %", As / Ac < 0.04], ["e ≤ 0,15·b", (e ?? 0) <= 0.15 * bb],
    ];
    return { type, b, h, a, l0fi, As, fck, fyk, NEdfi, NRd, nBarres, alphaCC, Ac, bp, omega, mu, Reta, Ra, Rl, Rb, Rn, somme, R, domaine,
      horsDomaine: domaine.some(([, ok]) => !ok) };
  }
  return { erreur: "Type d'élément inconnu." };
}
