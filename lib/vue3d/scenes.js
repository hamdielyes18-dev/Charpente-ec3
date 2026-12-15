// Scènes 3D des modules, en mètres, construites à partir des valeurs saisies (texte) publiées par chaque module.
// Fichier sans JSX, testé par tests/vue3d.test.js ; le rendu CSS 3D est dans app/Vue3D.js.
// Repère : x vers la droite, y vers le haut, z vers l'observateur ; le sol est à y = 0 sauf indication.
import { fmt } from "../format.js";

// ---------- Outils de construction (mètres) ----------

const B = (x, y, z, w, h, d, m, o = {}) => ({ t: "b", x, y, z, w, h, d, m, ...o });
const C = (x, y, z, r, h, m, o = {}) => ({ t: "c", x, y, z, r, h, m, ...o });   // cylindre d'axe y (rz: 90 → axe x, rx: 90 → axe z)
// Nombre saisi (texte) : valeur > 0, sinon valeur par défaut ; n0 accepte 0
const n = (x, d) => { const v = parseFloat(String(x ?? "").replace(",", ".")); return Number.isFinite(v) && v > 0 ? v : d; };
const n0 = (x, d) => { const v = parseFloat(String(x ?? "").replace(",", ".")); return Number.isFinite(v) && v >= 0 ? v : d; };
const m2 = v => fmt(v, 2), mm = v => fmt(v, 0);
const IPE300 = { n: "IPE 300", h: 300, b: 150, tw: 7.1, tf: 10.7 };

// Section d'un profilé (dimensions en mm) le long d'un axe : "x" ou "z" (poutre), "y" (poteau)
function section(p = IPE300, axe, x, y, z, L, m = "acier") {
  const h = p.h / 1000, b = p.b / 1000, tw = Math.max(p.tw ?? p.ep ?? 8, 1) / 1000, tf = Math.max(p.tf ?? p.ep ?? 10, 1) / 1000;
  if (p.t === "TUBE" && p.forme === "rond")
    return [C(x, y, z, h / 2, L, m, axe === "x" ? { rz: 90 } : axe === "z" ? { rx: 90 } : {})];
  // lat : décalage perpendiculaire à l'âme, ver : décalage dans le plan de l'âme ; w × hh = section du pavé, l = longueur
  // Poutre selon x : âme verticale, semelles en z ; poutre selon z : semelles en x ; poteau (y) : âme selon x
  const pave = (lat, ver, w, hh, l) => axe === "x" ? B(x, y + ver, z + lat, l, hh, w, m)
    : axe === "z" ? B(x + lat, y + ver, z, w, hh, l, m)
    : B(x + ver, y, z + lat, hh, l, w, m);
  const ame = h - 2 * tf;
  if (p.t === "TUBE") return [pave(0, (h - tf) / 2, b, tf, L), pave(0, -(h - tf) / 2, b, tf, L),
    pave((b - tw) / 2, 0, tw, ame, L), pave(-(b - tw) / 2, 0, tw, ame, L)];
  const dw = p.t === "UPN" ? -(b - tw) / 2 : 0;
  return [pave(0, (h - tf) / 2, b, tf, L), pave(0, -(h - tf) / 2, b, tf, L), pave(dw, 0, tw, ame, L)];
}

// Barre droite entre deux points du plan (x, y) à la cote z, section s × s
const barre = (x1, y1, x2, y2, z, s, m = "acier", d = s) => {
  const L = Math.hypot(x2 - x1, y2 - y1), a = Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI;
  return B((x1 + x2) / 2, (y1 + y2) / 2, z, L, s, d, m, { rz: a });
};
// Cadre fermé dans le plan y-z à l'abscisse x (section h × b, barre φ)
const cadre = (x, y, h, b, f) => [B(x, y + h / 2, 0, f, f, b, "armature"), B(x, y - h / 2, 0, f, f, b, "armature"),
  B(x, y, b / 2, f, h, f, "armature"), B(x, y, -b / 2, f, h, f, "armature")];
// Cadre horizontal (plan x-z) à la hauteur y
const cadreH = (y, a, b, f) => [B(0, y, b / 2, a, f, f, "armature"), B(0, y, -b / 2, a, f, f, "armature"),
  B(a / 2, y, 0, f, f, b, "armature"), B(-a / 2, y, 0, f, f, b, "armature")];
const repartis = (nb, debut, fin) => nb <= 1 ? [(debut + fin) / 2] : Array.from({ length: nb }, (_, i) => debut + i * (fin - debut) / (nb - 1));

// Appui d'extrémité de poutre (x = abscisse de l'extrémité, y0 = sous-face, s = taille)
function appui(type, x, y0, s, cote, larg) {
  if (type === "libre") return [];
  if (type === "encastrement") return [B(x + cote * s / 2, y0 + s, 0, s, 4 * s, larg * 3, "beton")];
  return [B(x, y0 - s / 2, 0, s, s, larg * 2, "beton")];
}

// Bâtiment simple : b (x) × d (z) × h, toiture « terrasse », « un » ou « deux » versants de pente (degrés)
function batiment(b, d, h, toit = "deux", pente = 10) {
  const el = [B(0, h / 2, 0, b, h, d, "plaque"), B(-b * 0.25, h * 0.3, d / 2 + 0.01, b * 0.12, h * 0.3, 0.02, "vitre"),
    B(b * 0.12, h * 0.3, d / 2 + 0.01, b * 0.12, h * 0.3, 0.02, "vitre")];
  const t = Math.tan(pente * Math.PI / 180), ep = Math.max(b, d) * 0.015;
  if (toit === "deux") {
    const f = b / 2 * t;
    el.push(barre(-b / 2, h, 0, h + f, 0, ep, "acier2", d * 1.04), barre(0, h + f, b / 2, h, 0, ep, "acier2", d * 1.04));
    return { el, haut: h + f, f };
  }
  if (toit === "un") { const f = b * t; el.push(barre(-b / 2, h, b / 2, h + f, 0, ep, "acier2", d * 1.04)); return { el, haut: h + f, f, un: true }; }
  el.push(B(0, h + ep, 0, b, ep * 2, d, "acier2"));
  return { el, haut: h + ep, f: 0 };
}

// ---------- Scènes par module (p : valeurs publiées par le module, éventuellement absentes) ----------

export const SCENES = {
  // Actions
  charges: (p = {}) => {
    const bt = batiment(12, 8, 5, "deux", 15);
    return { el: [...bt.el, barre(-6, 5.08, 0, 5 + bt.f + 0.08, 0, 0.15, "neige", 8.2), barre(0, 5 + bt.f + 0.08, 6, 5.08, 0, 0.15, "neige", 8.2)], sol: 0, fx: "neige",
      cotes: `Neige zone ${p.zone ?? "A2"} · altitude ${mm(n0(p.A, 150))} m · vent région ${p.region ?? "2"}, rugosité ${p.terrain ?? "II"}` };
  },
  vent: (p = {}) => {
    const b = n(p.b, 30), d = n(p.d, 20), h = n(p.h, 8), toit = p.toit ?? "deux", pente = n0(p.pente, 10);
    const bt = batiment(b, d, h, toit, toit === "terrasse" ? 0 : pente);
    return { el: bt.el, sol: 0, fx: "vent",
      cotes: `b × d × h = ${m2(b)} × ${m2(d)} × ${m2(h)} m · ${toit === "terrasse" ? "toiture-terrasse" : `${toit === "un" ? "un versant" : "deux versants"} à ${fmt(pente, 0)}°`}` };
  },
  "ba-descente": (p = {}) => {
    const nb = Math.max(1, Math.min(12, Math.round(n(p.niveaux, 5)))), he = 3;
    const el = [];
    for (let k = 0; k < nb; k++) {
      el.push(B(0, (k + 1) * he, 0, 12, 0.2, 8, "beton"));
      for (const x of [-5.5, 0, 5.5]) for (const z of [-3.5, 3.5]) el.push(B(x, k * he + he / 2, z, 0.3, he, 0.3, "beton"));
    }
    return { el, sol: 0, fx: "charges", cotes: `${nb} niveaux cumulés sur le poteau étudié` };
  },
  // Charpente métallique
  poutre: (p = {}) => {
    const pr = p.profil ?? IPE300, L = n(p.L, 6), h = pr.h / 1000, s = Math.min(Math.max(L * 0.04, 0.15), 0.5);
    const g = p.appuis?.gauche ?? "articulation", d = p.appuis?.droite ?? "appui";
    return { el: [...section(pr, "x", 0, h / 2, 0, L), ...appui(g, -L / 2, 0, s, -1, pr.b / 1000), ...appui(d, L / 2, 0, s, 1, pr.b / 1000)], fx: "charges",
      cotes: `${pr.n} · L = ${m2(L)} m · ${nomAppui(g)} / ${nomAppui(d)}${p.nCharges ? ` · ${p.nCharges} charge(s) ajoutée(s)` : ""}` };
  },
  poteau: (p = {}) => {
    const pr = p.profil ?? IPE300, H = n(p.H, 4), h = pr.h / 1000, b = pr.b / 1000;
    return { el: [B(0, 0.01, 0, h * 1.7, 0.02, b * 1.7, "plaque"), ...section(pr, "y", 0, H / 2 + 0.02, 0, H), B(0, H + 0.03, 0, h * 1.3, 0.02, b * 1.3, "plaque")],
      sol: 0, fx: "compression", cotes: `${pr.n} · hauteur ${m2(H)} m · L_{cr,y} = ${m2(n(p.Ly, H))} m · L_{cr,z} = ${m2(n(p.Lz, H))} m` };
  },
  assemblage: (p = {}) => {
    const d = n(p.d, 16) / 1000, nb = Math.min(Math.round(n(p.n, 4)), 16), plans = Math.min(Math.round(n(p.m, 1)), 4), t = n(p.t, 10) / 1000, e1 = n(p.e1, 40) / 1000;
    const lignes = nb > 4 ? 2 : 1, parLigne = Math.ceil(nb / lignes), pas = Math.max(3 * d, 2.2 * e1 * 0.75);
    const Lp = (parLigne - 1) * pas + 2 * e1, Hp = (lignes - 1) * pas + 2 * e1 * 1.2;
    const el = [];
    for (let k = 0; k <= plans; k++) el.push(B(k % 2 ? Lp * 0.35 : -Lp * 0.35, 0, (k - plans / 2) * t, Lp * 1.7, Hp, t, k % 2 ? "acier2" : "plaque"));
    let compte = 0;
    for (let l = 0; l < lignes; l++) for (let i = 0; i < parLigne && compte < nb; i++, compte++) {
      const x = -((parLigne - 1) * pas) / 2 + i * pas, y = lignes === 1 ? 0 : (l - 0.5) * pas;
      el.push(C(x, y, 0, d / 2, (plans + 1) * t + 1.6 * d, "charge", { rx: 90 }));
    }
    return { el, cotes: `${nb} boulons M${mm(d * 1000)} classe ${p.classe ?? "8.8"} · ${plans} plan(s) de cisaillement · t = ${mm(t * 1000)} mm` };
  },
  cornieres: (p = {}) => {
    const so = p.solive ?? { n: "IPE 270", h: 270, b: 135, tw: 6.6, tf: 10.2 }, nb = Math.max(1, Math.round(n(p.n, 3)));
    const p1 = n(p.p1, 70) / 1000, e1 = n(p.e1, 35) / 1000, [a, ta] = String(p.cor ?? "80-8").split("-").map(v => n(v, 8) / 1000);
    const ts = n(p.ts, 10) / 1000, tw = so.tw / 1000, Hc = (nb - 1) * p1 + 2 * e1, hs = so.h / 1000;
    const el = [B(-ts / 2, 0, 0, ts, Math.max(hs * 2.2, Hc * 1.6), p.support === "poteau" ? so.b / 1000 * 2.4 : 0.03, "plaque"),
      ...section(so, "x", a + hs * 1.4, 0, 0, hs * 2.8 + 0.02, "acier2")];
    for (const sz of [-1, 1]) {
      el.push(B(a / 2, 0, sz * (tw / 2 + ta / 2), a, Hc, ta, "acier"), B(ta / 2, 0, sz * (tw / 2 + a / 2), ta, Hc, a, "acier"));
      repartis(nb, Hc / 2 - e1, -Hc / 2 + e1).forEach(y => el.push(C(0.012, y, sz * (tw / 2 + a / 2), n(p.dB, 16) / 2000, 0.05, "charge", { rz: 90 })));
    }
    repartis(nb, Hc / 2 - e1, -Hc / 2 + e1).forEach(y => el.push(C(a / 2, y, 0, n(p.dB, 16) / 2000, tw + 2 * ta + 0.03, "charge", { rx: 90 })));
    return { el, cotes: `Solive ${so.n} sur ${p.support === "poteau" ? "semelle de poteau" : "âme de poutre"} · 2 L${p.cor ?? "80-8"} · ${nb} boulons M${mm(n(p.dB, 16))}, p_{1} = ${mm(p1 * 1000)} mm` };
  },
  soudure: (p = {}) => {
    const a = n(p.a, 5) / 1000, L = n(p.L, 200) / 1000, t = n(p.t, 12) / 1000, tS = n(p.tS, 15) / 1000, H = Math.max(L * 0.6, 12 * t);
    const c = a * Math.SQRT2;   // côté du cordon
    const el = [B(0, -tS / 2, 0, H * 1.3, tS, L * 1.4, "plaque"), B(0, H / 2, 0, t, H, L, "acier"),
      B(-(t / 2 + c / 3), c / 3, 0, c * 0.75, c * 0.75, L, "armature", { rz: 45 }), B(t / 2 + c / 3, c / 3, 0, c * 0.75, c * 0.75, L, "armature", { rz: 45 })];
    if (p.retour === "oui") for (const z of [-1, 1]) el.push(B(0, c / 3, z * (L / 2 + c / 3), t + 2 * c * 0.7, c * 0.75, c * 0.75, "armature"));
    return { el, cotes: `Cordons d'angle a = ${mm(a * 1000)} mm · longueur ${mm(L * 1000)} mm · pièce t = ${mm(t * 1000)} mm sur support ${mm(tS * 1000)} mm` };
  },
  pied: (p = {}) => {
    const pr = p.profil ?? { n: "IPE 400", h: 400, b: 180, tw: 8.6, tf: 13.5 }, bp = n(p.bp, 260) / 1000, lp = n(p.lp, 480) / 1000, tp = n(p.tp, 20) / 1000;
    const nT = Math.round(n(p.nT, 2)), dT = n(p.dT, 24) / 1000, s = n(p.s, 120) / 1000, pT = n(p.pT, 150) / 1000, Hb = lp * 1.3, Hc = Math.max(pr.h / 1000 * 3, 1);
    const tiges = nT >= 4 ? [[-s / 2, -pT / 2], [s / 2, -pT / 2], [-s / 2, pT / 2], [s / 2, pT / 2]] : [[-s / 2, 0], [s / 2, 0]];
    return { el: [B(0, -Hb / 2, 0, lp * 2, Hb, bp * 2.4, "betonT"), B(0, tp / 2, 0, lp, tp, bp, "plaque"),
      ...tiges.flatMap(([x, z]) => [C(x, tp - Hb * 0.35, z, dT / 2, Hb * 0.7 + 2 * tp, "charge"), B(x, tp + dT * 0.4, z, dT * 1.7, dT * 0.8, dT * 1.7, "acier2")]),
      ...section(pr, "y", 0, tp + Hc / 2, 0, Hc)], sol: 0, fx: "compression",
      cotes: `${pr.n} · platine ${mm(lp * 1000)} × ${mm(bp * 1000)} × ${mm(tp * 1000)} mm · ${nT} tiges M${mm(dT * 1000)}` };
  },
  pont: (p = {}) => {
    const l = n(p.l, 15), L = n(p.L, 6), nb = Math.min(Math.round(n(p.N, 3)), 8), pr = p.profil ?? { n: "HEB 300", h: 300, b: 300, tw: 11, tf: 19 };
    const Hc = Math.max(0.35 * l, 5), hr = pr.h / 1000, long = nb * L, el = [];
    for (const x of [-l / 2, l / 2]) {
      for (let k = 0; k <= nb; k++) el.push(...section({ h: 400, b: 300, tw: 11, tf: 21 }, "y", x + Math.sign(x) * 0.4, (Hc + hr + 1.2) / 2, -long / 2 + k * L, Hc + hr + 1.2, "acier2"));
      el.push(...section(pr, "z", x, Hc + hr / 2, 0, long));
    }
    el.push(B(0, Hc + hr + 0.35, 0, l + 0.6, 0.7, 0.5, "charge", { anime: "pont" }), B(0, Hc + hr + 0.85, 0, 1.4, 0.4, 1.4, "plaque", { anime: "pont" }));
    return { el, sol: 0, course: long * 0.35,
      cotes: `Pont ${p.type === "suspendu" ? "suspendu" : "posé"} de ${m2(l)} m · poutre de roulement ${pr.n} · ${nb} travée(s) de ${m2(L)} m` };
  },
  portique: (p = {}) => {
    const L = n(p.L, 20), h = n(p.h, 6), f = n0(p.f, 1.5), e = n(p.e, 6), po = p.pot ?? { n: "IPE 450", h: 450, b: 190, tw: 9.4, tf: 14.6 }, tr = p.tra ?? { n: "IPE 400", h: 400, b: 180, tw: 8.6, tf: 13.5 };
    const el = [];
    for (const z of [-e, 0, e]) {
      el.push(...section(po, "y", -L / 2, h / 2, z, h), ...section(po, "y", L / 2, h / 2, z, h));
      el.push(barre(-L / 2, h, 0, h + f, z, tr.h / 1000, "acier", tr.b / 1000), barre(0, h + f, L / 2, h, z, tr.h / 1000, "acier", tr.b / 1000));
    }
    for (const x of repartis(7, -L / 2, L / 2)) el.push(B(x, h + f * (1 - Math.abs(x) / (L / 2)) + tr.h / 1000 * 0.8, 0, 0.12, 0.16, 2 * e + 0.6, "acier2"));
    return { el, sol: 0, fx: "vent", cotes: `L = ${m2(L)} m · h = ${m2(h)} m · flèche ${m2(f)} m · entraxe ${m2(e)} m · ${po.n} / ${tr.n}` };
  },
  treillis: (p = {}) => {
    const L = n(p.L, 16), h = n(p.h, 1.6), nb = Math.max(2, Math.round(n(p.n, 8))), type = p.type ?? "pratt", a = L / nb;
    const s = k => n(p.sec?.[k]?.[0], 70) / 1000, x = i => -L / 2 + i * a, el = [];
    el.push(B(0, h, 0, L, s("sup"), s("sup"), "acier"), B(0, 0, 0, L, s("inf"), s("inf"), "acier"));
    for (let i = 0; i < nb; i++) {
      if (type !== "warren" || i === 0) el.push(B(x(i), h / 2, 0, s("mont"), h, s("mont"), "acier2"));
      // Pratt : diagonales descendant vers le milieu (tendues) ; Howe : l'inverse ; Warren : alternées
      const descend = type === "warren" ? i % 2 === 0 : (type === "pratt") === (x(i) + a / 2 <= 0);
      el.push(descend ? barre(x(i), h, x(i + 1), 0, 0, s("diag"), "acier2") : barre(x(i), 0, x(i + 1), h, 0, s("diag"), "acier2"));
    }
    el.push(B(L / 2, h / 2, 0, s("mont"), h, s("mont"), "acier2"), B(-L / 2, -0.25, 0, 0.4, 0.4, 0.5, "beton"), B(L / 2, -0.25, 0, 0.4, 0.4, 0.5, "beton"));
    return { el, fx: "charges", cotes: `${type === "pratt" ? "Pratt" : type === "howe" ? "Howe" : "Warren"} · L = ${m2(L)} m · h = ${m2(h)} m · ${nb} panneaux de ${m2(a)} m` };
  },
  plancher: (p = {}) => {
    const Ls = n(p.Ls, 6), e = n(p.e, 2), Lp = n(p.Lp, 8), hP = Math.max(Lp / 20, 0.2), hS = Math.max(Ls / 25, 0.14), el = [];
    for (const z of [-Ls / 2, Ls / 2]) el.push(...section({ h: hP * 1000, b: hP * 450, tw: 9, tf: 14 }, "x", 0, 3 + hP / 2, z, Lp));
    for (const x of [-Lp / 2, Lp / 2]) for (const z of [-Ls / 2, Ls / 2]) el.push(B(x, 1.5, z, 0.3, 3, 0.3, "acier2"));
    const nbS = Math.min(Math.floor(Lp / e + 1e-9) + 1, 30);
    repartis(nbS, -Lp / 2, -Lp / 2 + (nbS - 1) * e).forEach(x => el.push(...section({ h: hS * 1000, b: hS * 500, tw: 6, tf: 9 }, "z", x, 3 + hP + hS / 2, 0, Ls, "acier2")));
    el.push(B(0, 3 + hP + hS + 0.06, 0, Lp, 0.12, Ls, "betonT"));
    return { el, sol: 0, fx: "charges", cotes: `Solives de ${m2(Ls)} m tous les ${m2(e)} m · poutre principale de ${m2(Lp)} m` };
  },
  couverture: (p = {}) => {
    // Plaque nervurée ou panneau sur pannes (couverture) ou lisses (bardage), nombre de travées et entraxe saisis
    const nT = Math.min(Math.max(Math.round(n(p.n, 3)), 1), 4), L = Math.min(n(p.L, 2), 6), Lt = nT * L, larg = 2.4, el = [];
    const bard = p.usage === "bardage", panneau = p.produit === "panneau", ep = panneau ? 0.1 : 0.04;
    const appuis = Array.from({ length: nT + 1 }, (_, i) => -Lt / 2 + i * L);
    if (!bard) {
      appuis.forEach(x => el.push(...section({ h: 160, b: 82, tw: 5, tf: 7.4 }, "z", x, 3 + 0.08, 0, larg + 0.6, "acier2"), B(x, 1.5, -larg / 2 - 0.3, 0.14, 3, 0.14, "acier2", { opacite: 0.6 })));
      el.push(B(0, 3.16 + ep / 2, 0, Lt + 0.3, ep, larg, panneau ? "plaque" : "acier"));
      if (!panneau) repartis(Math.round(larg / 0.25), -larg / 2 + 0.1, larg / 2 - 0.1).forEach(z => el.push(B(0, 3.16 + ep + 0.02, z, Lt + 0.3, 0.04, 0.05, "acier")));
    } else {
      appuis.forEach(y => el.push(...section({ h: 140, b: 60, tw: 5, tf: 7 }, "x", 0, 0.3 + y + Lt / 2, -0.07, larg + 0.6, "acier2")));
      el.push(B(-larg / 2 - 0.3, 0.3 + Lt / 2, -0.07, 0.16, Lt + 0.6, 0.16, "acier2"), B(larg / 2 + 0.3, 0.3 + Lt / 2, -0.07, 0.16, Lt + 0.6, 0.16, "acier2"));
      el.push(B(0, 0.3 + Lt / 2, ep / 2, larg, Lt + 0.3, ep, panneau ? "plaque" : "acier"));
      if (!panneau) repartis(Math.round(larg / 0.25), -larg / 2 + 0.1, larg / 2 - 0.1).forEach(x => el.push(B(x, 0.3 + Lt / 2, ep + 0.02, 0.05, Lt + 0.3, 0.04, "acier")));
    }
    return { el, sol: 0, fx: bard ? "vent" : "charges",
      cotes: `${panneau ? "Panneau sandwich" : "Bac acier"} en ${bard ? "bardage" : "couverture"} · ${nT} travée(s) de ${m2(L)} m entre ${bard ? "lisses" : "pannes"}` };
  },
  profils: (p = {}) => {
    const f = p.fam ?? "carre", el = [], L = 0.6;
    if (f === "rond" || f === "ebauche") el.push(C(0, L / 2, 0, 0.06, L, "acier"), C(0, L / 2, 0, 0.05, L + 0.002, "rgba(10,24,38,.9)"));
    else if (f === "rondPlein") el.push(C(0, L / 2, 0, 0.05, L, "acier"));
    else if (f === "carrePlein") el.push(B(0, L / 2, 0, 0.09, L, 0.09, "acier"));
    else if (f === "plat") el.push(B(0, L / 2, 0, 0.16, L, 0.015, "acier"));
    else if (f === "corniere") el.push(B(0, L / 2, -0.035, 0.08, L, 0.01, "acier"), B(-0.035, L / 2, 0, 0.01, L, 0.08, "acier"));
    else el.push(...section({ t: "TUBE", forme: f, h: f === "rect" ? 160 : 120, b: f === "rect" ? 80 : 120, tw: 6, tf: 6 }, "y", 0, L / 2, 0, L));
    return { el, cotes: `Famille affichée : ${({ rond: "tubes ronds", carre: "tubes carrés", rect: "tubes rectangulaires", plat: "plats", corniere: "cornières", ebauche: "ébauches", carrePlein: "carrés pleins", rondPlein: "ronds pleins" })[f] ?? f}` };
  },
  // Béton armé
  "ba-poutre": (p = {}) => poutreBA({ L: n(p.L, 6), b: n(p.b, 250) / 1000, h: n(p.h, 500) / 1000, c: n(p.c, 30) / 1000, fl: n(p.phiL, 16) / 1000, ft: n(p.phiT, 8) / 1000,
    appuis: [p.appuis?.gauche ?? "articulation", p.appuis?.droite ?? "appui"], nInf: p.nInf, nSup: p.nSup, sCadres: p.sCadres }),
  "ba-continue": (p = {}) => {
    const tr = (p.travees?.length ? p.travees : [5.5, 5, 5.5]).map(v => n(v, 5)), b = n(p.b, 250) / 1000, h = n(p.h, 500) / 1000, L = tr.reduce((s, v) => s + v, 0);
    const r = poutreBA({ L, b, h, c: n(p.c, 30) / 1000, fl: n(p.phiL, 16) / 1000, ft: n(p.phiT, 8) / 1000, appuis: ["", ""] });
    let x = -L / 2; const app = [x];
    tr.forEach(v => { x += v; app.push(x); });
    r.el.push(...app.map(xa => B(xa, -0.2, 0, 0.3, 0.4, b * 1.8, "beton")));
    r.cotes = `${tr.length} travées : ${tr.map(m2).join(" – ")} m · section ${mm(b * 1000)} × ${mm(h * 1000)} mm`;
    return r;
  },
  "ba-te": (p = {}) => {
    const bw = n(p.bw, 300) / 1000, h = n(p.h, 700) / 1000, hf = n(p.hf, 150) / 1000, beff = n(p.beff, 1500) / 1000, L = n(p.L, 8), f = n(p.phiL, 20) / 1000;
    return { el: [B(0, h - hf / 2, 0, L, hf, beff, "betonT"), B(0, (h - hf) / 2, 0, L, h - hf, bw, "betonT"),
      ...repartis(3, -bw / 2 + 0.05, bw / 2 - 0.05).map(z => B(0, 0.05, z, L * 0.98, f, f, "armature")),
      ...repartis(Math.max(2, Math.round(beff / 0.2)), -beff / 2 + 0.04, beff / 2 - 0.04).map(z => B(0, h - 0.03, z, L * 0.98, 0.008, 0.008, "armature")),
      B(-L / 2, -0.2, 0, 0.3, 0.4, bw * 2, "beton"), B(L / 2, -0.2, 0, 0.3, 0.4, bw * 2, "beton")], fx: "charges",
      cotes: `Té : b_{eff} = ${mm(beff * 1000)} mm · b_{w} = ${mm(bw * 1000)} mm · h = ${mm(h * 1000)} mm · h_{f} = ${mm(hf * 1000)} mm · L = ${m2(L)} m` };
  },
  "ba-poteau": (p = {}) => {
    const b = n(p.b, 300) / 1000, h = n(p.h, 300) / 1000, L = n(p.L, 3.5), c = n(p.c, 30) / 1000, fl = n(p.phiL, 14) / 1000, ft = n(p.phiT, 8) / 1000;
    const el = [B(0, L / 2, 0, b, L, h, "betonT")];
    // Positions des barres issues du calcul (u le long de b, v le long de h, en mm depuis un coin), sinon 4 barres d'angle
    const pos = Array.isArray(p.pos) && p.pos.length ? p.pos.map(q => [q.u / 1000 - b / 2, q.v / 1000 - h / 2])
      : [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([i, j]) => [i * (b / 2 - c - ft - fl / 2), j * (h / 2 - c - ft - fl / 2)]);
    pos.forEach(([x, z]) => el.push(B(x, L / 2, z, fl, L, fl, "armature")));
    const s = n(p.sCadres, 0) / 1000 || Math.min(0.4, 20 * fl, b, h);
    const nbC = Math.min(Math.floor((L - 0.2) / s) + 1, 40);
    repartis(nbC, 0.1, 0.1 + (nbC - 1) * s).forEach(y => el.push(...cadreH(y, b - 2 * c, h - 2 * c, ft)));
    return { el, sol: 0, fx: "compression", cotes: `Section ${mm(b * 1000)} × ${mm(h * 1000)} mm · hauteur ${m2(L)} m · ${pos.length} HA${mm(fl * 1000)}` +
      `, cadres HA${mm(ft * 1000)}${p.sCadres ? ` e = ${mm(s * 1000)} mm` : ""}` };
  },
  "ba-poteau-circ": (p = {}) => {
    const D = n(p.D, 0.4), L = n(p.L, 3.5), c = n(p.c, 30) / 1000, fl = n(p.phiL, 16) / 1000, nb = Math.round(n(p.nb, 6)), rb = D / 2 - c - fl;
    return { el: [C(0, L / 2, 0, D / 2, L, "betonT"), ...Array.from({ length: nb }, (_, i) => B(rb * Math.cos(2 * Math.PI * i / nb), L / 2, rb * Math.sin(2 * Math.PI * i / nb), fl, L, fl, "armature"))],
      sol: 0, fx: "compression", cotes: `Ø ${mm(D * 1000)} mm · hauteur ${m2(L)} m · ${nb} HA${mm(fl * 1000)}` };
  },
  "ba-dalle": (p = {}) => {
    const lx = n(p.lx, 4), ly = n(p.ly, 5), h = n(p.h, 200) / 1000, f = n(p.phi, 10) / 1000, bords = p.bords ?? { x0: "appui", x1: "continu", y0: "appui", y1: "appui" };
    const H = 2.8, el = [B(0, H + h / 2, 0, lx, h, ly, "betonT")];
    const bord = (t, x, z, w, d) => t === "libre" ? [] : [B(x, H / 2, z, w, H, d, t === "continu" ? "plaque" : "beton")];
    el.push(...bord(bords.x0, -lx / 2, 0, 0.2, ly), ...bord(bords.x1, lx / 2, 0, 0.2, ly), ...bord(bords.y0, 0, -ly / 2, lx, 0.2), ...bord(bords.y1, 0, ly / 2, lx, 0.2));
    // Nappe inférieure : barres // x espacées de s_x (issu du calcul), barres // y espacées de s_y
    const sx = n(p.sx, 150) / 1000, sy = n(p.sy, 250) / 1000;
    const nx = Math.min(Math.floor((lx - 0.1) / sx) + 1, 60), ny = Math.min(Math.floor((ly - 0.1) / sy) + 1, 60);
    repartis(ny, -ly / 2 + 0.05, -ly / 2 + 0.05 + (ny - 1) * sy).forEach(z => el.push(B(0, H + 0.03, z, lx * 0.97, f, f, "armature")));
    if (!p.unSens || p.sy) repartis(nx, -lx / 2 + 0.05, -lx / 2 + 0.05 + (nx - 1) * sx).forEach(x => el.push(B(x, H + 0.03 + f, 0, f, f, ly * 0.97, "armature")));
    return { el, sol: 0, fx: "charges", cotes: `${m2(lx)} × ${m2(ly)} m · épaisseur ${mm(h * 1000)} mm · ${p.unSens ? "portant dans un sens" : "portant dans deux sens"}` +
      `${p.sx ? ` · HA${mm(f * 1000)} e = ${mm(sx * 1000)} mm (// l_{x})${p.sy ? `, ${mm(sy * 1000)} mm (// l_{y})` : ""}` : ""}` };
  },
  "prefa-poutrelles": (p = {}) => {
    // Plancher préfabriqué entre deux murs : poutrelles et entrevous, prédalles + béton coulé, ou dalles alvéolées
    const L = Math.min(n(p.L, 4.8), 12), larg = 3.6, H = 2.8, el = [];
    el.push(B(-L / 2 - 0.1, H / 2, 0, 0.2, H, larg + 0.4, "maconnerie"), B(L / 2 + 0.1, H / 2, 0, 0.2, H, larg + 0.4, "maconnerie"));
    let txt;
    if (p.type === "predalle") {
      const hp = n(p.hp, 50) / 1000, hc = n(p.hc, 150) / 1000, nb = Math.ceil(larg / 2.4);
      for (let i = 0; i < nb; i++) { const w = Math.min(2.4, larg - i * 2.4), z = -larg / 2 + i * 2.4 + w / 2; el.push(B(0, H + hp / 2, z, L + 0.1, hp, w - 0.02, "beton")); }
      repartis(Math.round(larg / 0.2), -larg / 2 + 0.1, larg / 2 - 0.1).forEach(z => el.push(B(0, H + 0.025, z, L, 0.01, 0.01, "armature")));
      repartis(4, -larg / 2 + 0.4, larg / 2 - 0.4).forEach(z => el.push(barre(-L / 2 + 0.1, H + hp, L / 2 - 0.1, H + hp, z, 0.06, "armature", 0.01)));
      el.push(B(0, H + hp + hc / 2, 0, L + 0.4, hc, larg + 0.4, "betonT"));
      txt = `Prédalle ${mm(hp * 1000)} mm + béton coulé ${mm(hc * 1000)} mm`;
    } else if (p.type === "alveolaire") {
      const h = n(p.h, 265) / 1000, hcA = n0(p.hcA, 50) / 1000, nb = Math.ceil(larg / 1.2);
      for (let i = 0; i < nb; i++) {
        const z = -larg / 2 + i * 1.2 + 0.6;
        el.push(B(0, H + h / 2, z, L + 0.1, h, 1.18, "beton"));
        repartis(5, z - 0.45, z + 0.45).forEach(za => el.push(C(L / 2 + 0.06, H + h / 2, za, h * 0.3, 0.012, "rgba(60,70,80,.75)", { rz: 90 })));
      }
      if (hcA > 0) el.push(B(0, H + h + hcA / 2, 0, L + 0.4, hcA, larg + 0.4, "betonT"));
      txt = `Dalles alvéolées de 1,20 m · h = ${mm(h * 1000)} mm${hcA > 0 ? ` + ${mm(hcA * 1000)} mm` : ""}`;
    } else {
      const e = Math.min(Math.max(n(p.e, 0.6), 0.3), 1.2), ht = n(p.ht, 200) / 1000, he = Math.max(ht - 0.04, 0.08);
      const nb = Math.floor(larg / e) + 1;
      repartis(nb, -((nb - 1) * e) / 2, ((nb - 1) * e) / 2).forEach((z, i) => {
        el.push(B(0, H + 0.03, z, L + 0.1, 0.06, 0.12, "beton"), B(0, H + 0.08, z, L, 0.1, 0.012, "armature"));
        if (i < nb - 1) el.push(B(0, H + he / 2, z + e / 2, L - 0.04, he, e - 0.14, "maconnerie", { opacite: 0.85 }));
      });
      el.push(B(0, H + he + 0.02, 0, L + 0.4, 0.04, larg + 0.4, "betonT"));
      txt = `Poutrelles tous les ${m2(e)} m · hauteur totale ${mm(ht * 1000)} mm`;
    }
    return { el, sol: 0, fx: "charges", cotes: `${txt} · portée ${m2(L)} m` };
  },
  "prefa-predalle": (p = {}) => SCENES["prefa-poutrelles"]({ ...p, type: "predalle" }),
  "prefa-alveolaire": (p = {}) => SCENES["prefa-poutrelles"]({ ...p, type: "alveolaire" }),
  "modele-3d": () => {
    // Ossature de démonstration : deux travées de 6 m, poteaux HEB, poutres IPE
    const el = [], H = 4;
    for (const x of [-6, 0, 6]) for (const z of [-2.5, 2.5]) el.push(B(x, H / 2, z, 0.2, H, 0.2, "acier"));
    for (const z of [-2.5, 2.5]) el.push(B(0, H, z, 12.2, 0.3, 0.15, "acier"));
    for (const x of [-6, 0, 6]) el.push(B(x, H, 0, 0.12, 0.24, 5, "acier2"));
    return { el, sol: 0, fx: "charges", cotes: "Modèle à barres · grille d'axes X, Y, Z · calcul et optimisation" };
  },
  "prefa-poutre": (p = {}) => {
    // Poutre précontrainte posée sur deux poteaux à corbeaux, section décrite par couches, torons en partie basse
    const L = Math.min(n(p.L, 9), 30), h = n(p.h, 650) / 1000, forme = p.forme ?? "Ti", mmv = (v, dft) => n(v, dft) / 1000;
    const cs = forme === "rect" ? [[mmv(p.b, 300), h]] : forme === "I" ? [[mmv(p.bs, 500), mmv(p.hs, 150)], [mmv(p.bw, 250), h - mmv(p.hs, 150) - mmv(p.hi, 200)], [mmv(p.bi, 500), mmv(p.hi, 200)]]
      : forme === "T" ? [[mmv(p.bs, 500), mmv(p.hs, 150)], [mmv(p.bw, 250), h - mmv(p.hs, 150)]] : [[mmv(p.bw, 250), h - mmv(p.hi, 200)], [mmv(p.bi, 500), mmv(p.hi, 200)]];
    const H = 4, el = [];
    let y = H + h;
    for (const [w, hh] of cs) { el.push(B(0, y - hh / 2, 0, L, Math.max(hh, 0.01), w, "betonT")); y -= hh; }
    const nb = Math.min(Math.max(Math.round(n(p.n, 10)), 1), 20), bInf = cs[cs.length - 1][0];
    repartis(Math.min(nb, 8), -bInf / 2 + 0.05, bInf / 2 - 0.05).forEach(z => el.push(B(0, H + 0.07, z, L, 0.013, 0.013, "armature")));
    for (let k = 0; k < Math.min(Math.round(n0(p.nS, 2)), 4); k++) el.push(B(0, H + h - 0.05, -0.05 + k * 0.1 / Math.max(1, Math.round(n0(p.nS, 2)) - 1), L, 0.013, 0.013, "armature"));
    for (const sx of [-1, 1]) el.push(B(sx * (L / 2 + 0.2), H / 2, 0, 0.4, H + 0.8, 0.4, "beton"), B(sx * (L / 2 - 0.05), H - 0.15, 0, 0.3, 0.3, 0.4, "beton"));
    if (forme === "Ti") { const bi = cs[1][0]; for (const sz of [-1, 1]) el.push(B(0, H + cs[1][1] + 0.03, sz * (bi / 2 + 0.6), L, 0.06, 1.2, "beton", { opacite: 0.6 })); }
    return { el, sol: 0, fx: "charges", cotes: `Poutre précontrainte ${({ rect: "rectangulaire", I: "en I", T: "en T", Ti: "porte-prédalles" })[forme] ?? forme} · h = ${mm(h * 1000)} mm · portée ${m2(L)} m · ${nb} torons` };
  },
  "prefa-poteau": (p = {}) => {
    const b = n(p.b, 450) / 1000, h = n(p.h, 450) / 1000, L = Math.min(n(p.L, 6), 20), fut = p.fut !== "non", l = fut ? Math.min(n(p.lEnc, 600) / 1000, 2) : 0, el = [];
    el.push(B(0, L / 2 - l, 0, h, L, b, "beton"), B(h / 2 + 0.2, L - 1, 0, 0.4, 0.45, b, "beton"));
    for (const x of [-h / 2 + 0.05, h / 2 - 0.05]) for (const z of [-b / 2 + 0.05, b / 2 - 0.05]) el.push(B(x, L / 2 - l, z, 0.02, L - 0.1, 0.02, "armature"));
    if (fut) el.push(B(0, -l / 2 - 0.15, 0, h + 0.5, l + 0.3, b + 0.5, "betonT"), B(0, -l - 0.55, 0, h + 1.6, 0.5, b + 1.6, "beton"));
    else el.push(B(0, -0.3, 0, h + 1.2, 0.6, b + 1.2, "beton"));
    return { el, sol: 0, fx: "compression", cotes: `Poteau ${mm(b * 1000)} × ${mm(h * 1000)} mm · hauteur ${m2(L)} m${fut ? ` · encuvement ${mm(l * 1000)} mm` : ""}` };
  },
  "prefa-premur": (p = {}) => {
    // Deux parois minces reliées par des raidisseurs ; noyau coulé en place (transparent) ; terres en option
    const H = Math.min(n(p.H, 2.7), 8), e = n(p.e, 200) / 1000, pp = Math.min(n(p.p, 55) / 1000, e / 3), a = Math.max(n(p.a, 0.6), 0.2), Lm = 3.6, el = [];
    el.push(B(0, H / 2, -(e - pp) / 2, Lm, H, pp, "beton"), B(0, H / 2, (e - pp) / 2, Lm, H, pp, "beton", { opacite: 0.55 }));
    el.push(B(0, H / 2, 0, Lm, H, e - 2 * pp, "betonT"));
    const nb = Math.floor(Lm / a);
    repartis(nb, -((nb - 1) * a) / 2, ((nb - 1) * a) / 2).forEach(x => {
      el.push(B(x, H / 2, -(e - 2 * pp) / 2 + 0.005, 0.012, H - 0.1, 0.01, "armature"), B(x, H / 2, (e - 2 * pp) / 2 - 0.005, 0.012, H - 0.1, 0.01, "armature"));
      for (let y = 0.2; y < H - 0.1; y += 0.4) el.push(B(x, y, 0, 0.01, 0.01, e - 2 * pp, "armature"));
    });
    if (p.enterre !== "non") { const Ht = Math.min(n(p.Ht, 2.5), H); el.push(B(0, Ht / 2, -e / 2 - 0.6, Lm, Ht, 1.2, "sol2")); }
    return { el, sol: 0, fx: "charges", cotes: `Prémur ${mm(e * 1000)} mm (parois ${mm(pp * 1000)} mm) · hauteur ${m2(H)} m · raidisseurs tous les ${m2(a)} m` };
  },
  "prefa-appui": (p = {}) => {
    // Poutre préfabriquée posée sur un corbeau de poteau, longueur d'appui a
    const a = Math.min(Math.max(n(p.a, 150) / 1000, 0.05), 0.4), b1 = Math.min(n(p.b1, 300) / 1000, 0.6), el = [];
    el.push(B(-0.25, 1.5, 0, 0.4, 3, 0.4, "beton"), B(0.05 + a / 2, 2.5, 0, a + 0.15, 0.3, 0.4, "beton"));
    el.push(B(0.05 + 0.1 + a / 2, 2.66, 0, a, 0.02, b1, "plaque"));
    el.push(B(0.1 + 0.05 + 1.5, 2.67 + 0.25, 0, 3, 0.5, Math.max(b1, 0.2), "betonT"));
    return { el, sol: 0, fx: p.type === "ponctuel" ? "charges" : "charges", cotes: `Longueur d'appui ${mm(a * 1000)} mm · largeur ${mm(b1 * 1000)} mm` };
  },
  "prefa-levage": (p = {}) => {
    const L = Math.min(n(p.L, 6), 12), l = Math.min(n(p.l, 2.4), 4), ep = Math.min(n(p.ep, 0.06), 0.5), beta = Math.min(n0(p.beta, 30), 60) * Math.PI / 180;
    const y0 = 1.2, xa = L / 2 - L * 0.2, za = l / 2 - 0.3, hc = Math.max(xa, za) / Math.tan(Math.max(beta, 0.2)), el = [B(0, y0 + ep / 2, 0, L, ep, l, "beton")];
    const yc = y0 + ep + hc, pal = p.pal === "oui";
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const x = sx * xa, z = sz * za, top = pal ? [x, yc - 0.6, z] : [0, yc, 0];
      // élingue figurée par une chaîne de maillons (orientation quelconque sans rotation)
      const nb = 16;
      for (let k = 0; k <= nb; k++) { const t = k / nb; el.push(B(x + (top[0] - x) * t, y0 + ep + (top[1] - y0 - ep) * t, z + (top[2] - z) * t, 0.05, 0.05, 0.05, "acier2")); }
    }
    if (pal) el.push(B(0, yc - 0.6, 0, 2 * xa + 0.2, 0.12, 0.12, "acier"), barre(0, yc - 0.6, 0, yc, 0, 0.03, "acier2"));
    el.push(C(0, yc + 0.15, 0, 0.08, 0.3, "acier"));
    return { el, sol: 0, cotes: `Élément ${m2(L)} × ${m2(l)} m · élingues à ${fmt(beta * 180 / Math.PI, 0)}°${pal ? " · palonnier" : ""}` };
  },
  "prefa-fabricants": () => {
    const el = [];
    for (let i = 0; i < 4; i++) el.push(B(-1.2, 0.04 + i * 0.09, 0, 3, 0.07, 1.2, "beton"));
    for (let i = 0; i < 3; i++) el.push(B(1.4, 0.15 + i * 0.3, 0, 2.5, 0.26, 1.2, "beton"));
    [-0.4, 0, 0.4].forEach(z => el.push(B(1.4, 1.0, z, 2.6, 0.14, 0.1, "beton")));
    return { el, sol: 0, cotes: "Stock d'usine : prédalles, dalles alvéolées et poutrelles" };
  },
  "ba-poinconnement": (p = {}) => {
    const rond = p.forme === "circulaire", c1 = n(p.c1, 400) / 1000, c2 = n(p.c2, 400) / 1000, D = n(p.D, 450) / 1000, h = n(p.h, 250) / 1000;
    const ext = 2.2, pos = p.position ?? "interieur";
    const x0 = pos === "interieur" ? -ext : -(rond ? D : c1) / 2, z0 = pos === "angle" ? -(rond ? D : c2) / 2 : -ext;
    const W = ext - x0, Dz = ext - z0, H = 2.8, col = (y, ht) => rond ? C(0, y, 0, D / 2, ht, "beton") : B(0, y, 0, c1, ht, c2, "beton");
    return { el: [B(x0 + W / 2, H + h / 2, z0 + Dz / 2, W, h, Dz, "betonT"), col(H / 2, H), col(H + h + 0.6, 1.2),
      C(0, H + h / 2, 0, (rond ? D : Math.max(c1, c2)) / 2 + 2 * h * 0.8, h * 1.02, "charge", { opacite: 0.3 })], sol: 0, fx: "charges",
      cotes: `Poteau ${rond ? `Ø ${mm(D * 1000)}` : `${mm(c1 * 1000)} × ${mm(c2 * 1000)}`} mm, ${pos === "interieur" ? "intérieur" : pos === "rive" ? "de rive" : "d'angle"} · dalle ${mm(h * 1000)} mm` };
  },
  "ba-escalier": (p = {}) => {
    const H = n(p.H, 1.36), nb = Math.max(2, Math.round(n(p.n, 8))), g = n(p.g, 280) / 1000, l1 = n0(p.l1, 0), l2 = n0(p.l2, 0.9), e = n(p.e, 180) / 1000, ep = n(p.ep, 180) / 1000;
    const hm = H / nb, lv = g * (nb - 1), x0 = -(l1 + lv + l2) / 2 + l1, larg = 1.2, el = [];
    if (l1 > 0) el.push(B(x0 - l1 / 2, -ep / 2, 0, l1, ep, larg, "beton"));
    for (let i = 0; i < nb - 1; i++) el.push(B(x0 + i * g + g / 2, (i + 0.5) * hm, 0, g, hm, larg, "beton"));
    const a = Math.atan2(H - hm, lv);
    el.push(barre(x0, -e / Math.cos(a) / 2, x0 + lv, H - hm - e / Math.cos(a) / 2, 0, e, "betonT", larg));
    el.push(B(x0 + lv + l2 / 2, H - ep / 2, 0, Math.max(l2, 0.3), ep, larg, "beton"));
    return { el, fx: "charges", cotes: `${nb} marches · hauteur ${m2(H)} m · giron ${mm(g * 1000)} mm · paillasse ${mm(e * 1000)} mm` };
  },
  "ba-balcon": (p = {}) => {
    const L = n(p.L, 1.2), e = n(p.e, 200) / 1000, Hg = n(p.H, 1), larg = 3.5, el = [B(-0.1, 1.2, 0, 0.2, 5, larg, "plaque"), B(L / 2, 2.8 + e / 2, 0, L, e, larg, "betonT")];
    repartis(Math.round(larg / 0.15), -larg / 2 + 0.05, larg / 2 - 0.05).forEach(z => el.push(B(L / 2 - 0.25, 2.8 + e - 0.03, z, L + 0.5, 0.01, 0.01, "armature")));
    el.push(B(L - 0.03, 2.8 + e + Hg / 2, 0, 0.04, Hg, larg, "vitre"), B(L - 0.03, 2.8 + e + Hg, 0, 0.06, 0.05, larg, "acier"));
    return { el, fx: "charges", cotes: `Porte-à-faux ${m2(L)} m · dalle ${mm(e * 1000)} mm · garde-corps ${m2(Hg)} m` };
  },
  "ba-corbeau": (p = {}) => {
    const b = n(p.b, 400) / 1000, hc = n(p.hc, 550) / 1000, ac = n(p.ac, 250) / 1000, Lc = ac + 0.2, H = 3;
    return { el: [B(0, H / 2, 0, b, H, b, "beton"), B(b / 2 + Lc / 2, H * 0.6 - hc / 2, 0, Lc, hc, b, "betonT"),
      B(b / 2 + Lc / 2, H * 0.6 - 0.05, 0, Lc + b * 0.6, 0.02, 0.02, "armature"),
      ...section({ h: 450, b: 200, tw: 9, tf: 15 }, "z", b / 2 + ac, H * 0.6 + 0.24, 0, 2.5, "acier2")], sol: 0, fx: "charges",
      cotes: `Corbeau ${mm(b * 1000)} mm de large · hauteur ${mm(hc * 1000)} mm · charge à a_{c} = ${mm(ac * 1000)} mm` };
  },
  "ba-linteau": (p = {}) => {
    const Lo = n(p.Lo, 2), a = n(p.a, 0.2), b = n(p.b, 200) / 1000, h = n(p.h, 250) / 1000, hm = n(p.hm, 2.5), Ht = 2.2, Lm = Lo + 2 * Math.max(a, 1.2);
    const tr = (Lm - Lo) / 2;
    return { el: [B(-(Lo + tr) / 2, Ht / 2, 0, tr, Ht, b, "maconnerie"), B((Lo + tr) / 2, Ht / 2, 0, tr, Ht, b, "maconnerie"),
      B(0, Ht + h / 2, 0, Lo + 2 * a, h, b, "betonT"), B(0, Ht + 0.04, 0, Lo + 2 * a - 0.05, 0.012, 0.012, "armature"),
      B(-(Lo + 2 * a + Lm) / 4, Ht + h / 2, 0, (Lm - Lo - 2 * a) / 2, h, b, "maconnerie"), B((Lo + 2 * a + Lm) / 4, Ht + h / 2, 0, (Lm - Lo - 2 * a) / 2, h, b, "maconnerie"),
      B(0, Ht + h + hm / 2, 0, Lm, hm, b, "maconnerie", { opacite: 0.75 })], sol: 0, fx: "charges",
      cotes: `Baie ${m2(Lo)} m · appuis ${mm(a * 1000)} mm · linteau ${mm(b * 1000)} × ${mm(h * 1000)} mm · maçonnerie ${m2(hm)} m` };
  },
  "ba-voile": (p = {}) => {
    const lw = n(p.lw, 4), t = n(p.t, 200) / 1000, hs = n(p.hs, 3), nb = Math.max(1, Math.min(10, Math.round(n(p.Ht, 12) / hs))), el = [];
    for (let k = 0; k < nb; k++) el.push(B(0, k * hs + hs / 2, 0, lw, hs - 0.2, t, "betonT"), B(0, (k + 1) * hs - 0.1, 0, lw + 3, 0.2, 4, "beton", { opacite: 0.5 }));
    repartis(Math.round(lw / 0.25), -lw / 2 + 0.1, lw / 2 - 0.1).forEach(x => el.push(B(x, nb * hs / 2, 0, 0.01, nb * hs, 0.01, "armature")));
    return { el, sol: 0, fx: "vent", cotes: `Voile ${m2(lw)} m × ${mm(t * 1000)} mm · ${nb} niveau(x) de ${m2(hs)} m` };
  },
  "ba-voile-ouvertures": (p = {}) => {
    const L = n(p.L, 8), t = n(p.t, 200) / 1000, hs = n(p.hs, 3), ho = Math.min(n(p.ho, 2.2), hs - 0.1);
    const ouv = (p.ouv?.length ? p.ouv : [{ x: 2, l: 1.2 }, { x: 5, l: 1 }]).map(o => ({ x: n0(o.x, 0), l: n(o.l, 1) })).sort((a, b) => a.x - b.x);
    const el = []; let x = 0;
    for (const o of ouv) {
      if (o.x > x) el.push(B(-L / 2 + (x + o.x) / 2, hs / 2, 0, o.x - x, hs, t, "beton"));
      el.push(B(-L / 2 + o.x + o.l / 2, (ho + hs) / 2, 0, o.l, hs - ho, t, "beton"), B(-L / 2 + o.x + o.l / 2, ho / 2, 0, o.l, ho, 0.01, "vitre"));
      x = Math.max(x, o.x + o.l);
    }
    if (x < L) el.push(B(-L / 2 + (x + L) / 2, hs / 2, 0, L - x, hs, t, "beton"));
    return { el, sol: 0, fx: "vent", cotes: `Voile ${m2(L)} m × ${mm(t * 1000)} mm · ${ouv.length} ouverture(s) de ${m2(ho)} m de haut` };
  },
  "ba-contreventement": (p = {}) => {
    const Lx = n(p.Lx, 12), Ly = n(p.Ly, 10), Hf = n(p.hF, 8);
    const voiles = (p.voiles?.length ? p.voiles : [{ x: 0, y: 5, dir: "y", l: 4, t: 0.2 }, { x: 12, y: 5, dir: "y", l: 6, t: 0.2 }, { x: 6, y: 0, dir: "x", l: 5, t: 0.2 }]);
    const el = [B(0, Hf + 0.1, 0, Lx, 0.2, Ly, "betonT")];
    voiles.forEach(v => { const l = n(v.l, 3), t = n(v.t, 0.2), x = n0(v.x, 0) - Lx / 2, z = n0(v.y, 0) - Ly / 2;
      el.push(v.dir === "x" ? B(x, Hf / 2, z, l, Hf, t, "beton") : B(x, Hf / 2, z, t, Hf, l, "beton")); });
    return { el, sol: 0, fx: "vent", cotes: `Plancher ${m2(Lx)} × ${m2(Ly)} m · ${voiles.length} voiles · hauteur ${m2(Hf)} m` };
  },
  "silo": (p = {}) => {
    const circ = p.forme !== "rectangulaire", hv = n(p.hv, 14), dia = n(p.dia, 5), a = n(p.a, 4), b = n(p.b, 6);
    const wx = circ ? dia : a, wz = circ ? dia : b, plat = p.tremie === "plat";
    const beta = Math.min(Math.max(n(p.beta, 30), 5), 80), hh = Math.min(Math.max(wx / 2 / Math.tan(beta * Math.PI / 180), 0.5), 2 * hv);
    const el = [];
    const corps = (y, h, f, m) => (circ ? C(0, y, 0, wx / 2 * f, h, m) : B(0, y, 0, wx * f, h, wz * f, m));
    const hb = plat ? 0 : hh;
    el.push(corps(hb + hv / 2, hv, 1, "betonT"), corps(hb + hv * 0.46, hv * 0.92, 0.94, "farine"));
    if (!plat) for (let k = 0; k < 5; k++) {
      const f = 1 - (k + 0.5) / 5 * 0.9;
      el.push(corps(hh * (1 - (k + 0.5) / 5), hh / 5, f, "acier"));
    }
    el.push(...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => B(i * (wx / 2 - 0.1), hb / 2, j * (wz / 2 - 0.1), 0.15, hb || 0.4, 0.15, "acier")));
    return { el, sol: 0, cotes: `Silo ${circ ? `⌀ ${m2(dia)} m` : `${m2(a)} × ${m2(b)} m`} · paroi verticale h = ${m2(hv)} m${plat ? " · fond plat" : ` · trémie β = ${mm(beta)}°`}` };
  },
  "ba-reservoir": (p = {}) => {
    const R = n(p.R, 5), H = n(p.H, 5), t = n(p.t, 250) / 1000;
    return { el: [B(0, -0.15, 0, 2 * R + 0.8, 0.3, 2 * R + 0.8, "beton"), C(0, H / 2, 0, R + t, H, "betonT"), C(0, H * 0.42, 0, R, H * 0.84, "eau")], sol: -0.3,
      cotes: `Réservoir R = ${m2(R)} m · H = ${m2(H)} m · paroi ${mm(t * 1000)} mm · base ${p.base === "articulee" ? "articulée" : "encastrée"}` };
  },
  "ba-feu": (p = {}) => {
    const type = p.type ?? "poutre";
    if (type === "poteau") {
      const b = n(p.pb, 400) / 1000, h = n(p.ph, 400) / 1000, l0 = n(p.l0, 3);
      return { el: [B(0, l0 / 2, 0, b, l0, h, "betonT"), B(0, 0.1, 0, b + 0.3, 0.2, h + 0.3, "charge", { anime: "feu" })], sol: 0,
        cotes: `Poteau ${mm(b * 1000)} × ${mm(h * 1000)} mm · l_{0,fi} = ${m2(l0)} m` };
    }
    if (type === "dalle") {
      const hs = n(p.hs, 200) / 1000;
      return { el: [B(0, 2.8 + hs / 2, 0, 5, hs, 4, "betonT"), B(0, 2.8 - 0.05, 0, 5, 0.05, 4, "charge", { anime: "feu" })], sol: 0,
        cotes: `Dalle ${mm(hs * 1000)} mm · axe des aciers a = ${mm(n(p.a, 45))} mm` };
    }
    const b = n(p.b, 250) / 1000, a = n(p.a, 45) / 1000;
    const r = poutreBA({ L: 5, b, h: Math.max(2 * b, 0.4), c: Math.max(a - 0.01, 0.015), fl: 0.016, ft: 0.008, appuis: ["", ""] });
    r.el.push(B(0, -0.05, 0, 5, 0.05, b, "charge", { anime: "feu" }));
    return { ...r, fx: undefined, cotes: `Poutre b = ${mm(b * 1000)} mm · distance de l'axe des aciers a = ${mm(a * 1000)} mm` };
  },
  "ba-fluage": (p = {}) => {
    const b = n(p.b, 300) / 1000, h = n(p.h, 500) / 1000;
    const r = poutreBA({ L: 6, b, h, c: 0.03, fl: 0.016, ft: 0.008, appuis: ["articulation", "appui"] });
    return { ...r, cotes: `Section ${mm(b * 1000)} × ${mm(h * 1000)} mm · HR = ${mm(n(p.RH, 60))} % · C${mm(n(p.fck, 30))}` };
  },
  "ba-ancrage": (p = {}) => {
    const f = n(p.phi, 16) / 1000, lbd = n(p.lbd, 40 * f * 1000) / 1000, el = [B(lbd * 0.1, 0, 0, lbd * 1.5, Math.max(30 * f, 0.3), Math.max(15 * f, 0.25), "betonT"),
      B(-lbd * 0.15, 0, 0, lbd + lbd * 0.5, f, f, "armature")];
    if (p.forme && p.forme !== "droite") el.push(B(-lbd * 0.15 + (lbd * 1.5) / 2, -f * 3, 0, f, f * 6, f, "armature"));
    el.push(B(lbd * 0.35, f * 1.5, 0, lbd, 0.002, 0.002, "charge"));
    return { el, cotes: `HA${mm(f * 1000)} · l_{bd} = ${mm(lbd * 1000)} mm (${fmt(lbd / f, 1)} φ)` };
  },
  "ba-enrobage": (p = {}) => {
    const f = n(p.phi, 12) / 1000, c = n(p.cnom, 35) / 1000, b = 0.3, h = 0.5, el = [B(0, h / 2, 0, b, h, 0.6, "betonT")];
    for (const x of [-b / 2 + c + f / 2, 0, b / 2 - c - f / 2]) for (const y of [c + f / 2, h - c - f / 2]) el.push(B(x, y, 0, f, f, 0.6, "armature"));
    el.push(B(-b / 2 + c / 2, c / 2, 0.3, c, c, 0.004, "charge"));
    return { el, cotes: `Enrobage nominal c_{nom} = ${mm(c * 1000)} mm · HA${mm(f * 1000)} · classe ${p.expos ?? "XC3"}` };
  },
  // Fondations
  "ba-semelle": (p = {}) => {
    const filante = p.type === "filante", a = n(p.a, 0.3), b = n(p.b, 0.3), A = n(p.A, 2), Bs = filante ? 3.5 : n(p.B, 2), h = n(p.h, 0.5), D = n(p.D, 1);
    const el = [B(0, -D + h / 2, 0, A, h, Bs, "betonT"), B(0, -D - 0.05, 0, A + 0.2, 0.1, Bs + 0.2, "beton", { opacite: 0.5 }),
      filante ? B(0, (-D + h + 1) / 2, 0, a, D - h + 1, Bs, "beton") : B(0, (-D + h + 1) / 2, 0, a, D - h + 1, b, "beton"),
      B(0, -D / 2 - 0.05, 0, A * 1.8, D + 0.1, Bs * 1.5, "sol", { opacite: 0.6 })];
    repartis(7, -A / 2 + 0.08, A / 2 - 0.08).forEach(x => el.push(B(x, -D + 0.06, 0, 0.012, 0.012, Bs - 0.1, "armature")));
    return { el, fx: "compression", cotes: filante ? `Semelle filante de largeur A = ${m2(A)} m · h = ${mm(h * 1000)} mm · assise à ${m2(D)} m`
      : `Semelle ${m2(A)} × ${m2(Bs)} m · h = ${mm(h * 1000)} mm · poteau ${mm(a * 1000)} × ${mm(b * 1000)} mm · assise à ${m2(D)} m` };
  },
  "ba-excentree": (p = {}) => {
    const a1 = n(p.a1, 0.3), b1 = n(p.b1, 0.3), L = n(p.L, 5), B1 = n(p.B1, 1.6), h1 = n(p.h1, 0.5), bl = n(p.bl, 400) / 1000, hl = n(p.hl, 900) / 1000;
    const x1 = -L / 2, A1 = Math.max(2 * a1, B1 * 0.8);
    return { el: [B(x1 - a1 / 2 + A1 / 2, -h1 / 2 - 0.3, 0, A1, h1, B1, "betonT"), B(x1, 0.4, 0, a1, 1.4, b1, "beton"),
      B(L / 2, -h1 / 2 - 0.3, 0, B1 * 0.9, h1, B1 * 0.9, "betonT"), B(L / 2, 0.4, 0, a1, 1.4, b1, "beton"),
      B(0, -0.3 - h1 + hl / 2, 0, L, hl, bl, "beton", { opacite: 0.8 }), B(x1 - a1 / 2 - 0.02, 0.3, 0, 0.03, 2.5, B1 * 2, "plaque", { opacite: 0.5 })], sol: 0,
      cotes: `Semelle excentrée en limite de propriété · entraxe ${m2(L)} m · longrine ${mm(bl * 1000)} × ${mm(hl * 1000)} mm` };
  },
  "ba-circulaire": (p = {}) => {
    const b = n(p.b, 0.4), D = n(p.Dsem, 2), h = n(p.h, 0.6);
    return { el: [C(0, -1 + h / 2, 0, D / 2, h, "betonT"), p.forme === "carre" ? B(0, -1 + h + 0.8, 0, b, 1.6, b, "beton") : C(0, -1 + h + 0.8, 0, b / 2, 1.6, "beton"),
      B(0, -0.55, 0, D * 1.6, 1.1, D * 1.6, "sol", { opacite: 0.6 })], fx: "compression",
      cotes: `Semelle circulaire Ø ${m2(D)} m · h = ${mm(h * 1000)} mm · poteau ${p.forme === "carre" ? "carré" : "rond"} ${mm(b * 1000)} mm` };
  },
  "ba-pieux": (p = {}) => {
    const nb = [2, 3, 4].includes(+p.n) ? +p.n : 2, e = n(p.e, 1.5), Dp = n(p.Dp, 500) / 1000, a = n(p.a, 500) / 1000, b = n(p.b, 500) / 1000, h = n(p.h, 900) / 1000, deb = n0(p.debord, 150) / 1000;
    const pos = nb === 2 ? [[-e / 2, 0], [e / 2, 0]] : nb === 4 ? [[-e / 2, -e / 2], [e / 2, -e / 2], [-e / 2, e / 2], [e / 2, e / 2]]
      : [[-e / 2, -e * Math.sqrt(3) / 6], [e / 2, -e * Math.sqrt(3) / 6], [0, e * Math.sqrt(3) / 3]];
    const xs = pos.map(q => q[0]), zs = pos.map(q => q[1]), mx = Math.max(...xs) - Math.min(...xs) + Dp + 2 * deb, mz = Math.max(...zs) - Math.min(...zs) + Dp + 2 * deb;
    const cz = (Math.max(...zs) + Math.min(...zs)) / 2, Lp = Math.max(3 * e, 4);
    return { el: [B(0, -h / 2, cz, mx, h, mz, "betonT"), B(0, 0.6, 0, a, 1.2, b, "beton"), ...pos.map(([x, z]) => C(x, -h - Lp / 2 + 0.1, z, Dp / 2, Lp, "beton")),
      B(0, -h - Lp / 2, cz, mx * 2, Lp, mz * 2, "sol", { opacite: 0.5 })], fx: "compression",
      cotes: `Massif sur ${nb} pieux Ø ${mm(Dp * 1000)} mm · entraxe ${m2(e)} m · h = ${mm(h * 1000)} mm` };
  },
  "ba-pieu": (p = {}) => {
    const D = n(p.D, 600) / 1000, couches = (p.couches?.length ? p.couches : [3, 6, 3]).map(v => n(v, 3)), L = couches.reduce((s, v) => s + v, 0);
    const el = [C(0, -L / 2 + 0.3, 0, D / 2, L + 0.6, "betonT"), B(0, 0.5, 0, D * 1.6, 0.4, D * 1.6, "beton")];
    let y = 0; couches.forEach((e, i) => { el.push(B(0, y - e / 2, 0, Math.max(L * 0.45, 3), e, Math.max(L * 0.3, 2.5), ["sol", "sol2", "sol3"][i % 3])); y -= e; });
    return { el, fx: "compression", cotes: `Pieu Ø ${mm(D * 1000)} mm · longueur ${m2(L)} m · ${couches.length} couche(s) de sol` };
  },
  "ba-radier": (p = {}) => {
    const lx = n(p.lx, 6), ly = n(p.ly, 6), h = n(p.h, 700) / 1000, c1 = n(p.c1, 400) / 1000, c2 = n(p.c2, 400) / 1000, el = [B(0, -h / 2, 0, 2 * lx + 1, h, 2 * ly + 1, "betonT")];
    for (const x of [-lx, 0, lx]) for (const z of [-ly, 0, ly]) el.push(B(x, 1.5, z, c1, 3, c2, "beton"));
    repartis(9, -lx, lx).forEach(x => el.push(B(x, -h + 0.06, 0, 0.016, 0.016, 2 * ly + 0.8, "armature")));
    return { el, sol: -h, fx: "charges", cotes: `Radier ${mm(h * 1000)} mm · trame ${m2(lx)} × ${m2(ly)} m · poteaux ${mm(c1 * 1000)} × ${mm(c2 * 1000)} mm` };
  },
  "ba-portance": (p = {}) => {
    const Bf = n(p.B, 2), Lf = n(p.L, 2), D = n0(p.D, 1), hs = 0.5;
    return { el: [B(0, -D / 2, 0, Bf * 2.6, D, Lf * 2.2, "sol", { opacite: 0.7 }), B(0, -D - 1.5, 0, Bf * 2.6, 3, Lf * 2.2, "sol2", { opacite: 0.6 }),
      B(0, -D + hs / 2, 0, Bf, hs, Lf, "betonT"), B(0, (-D + hs + 1) / 2, 0, 0.4, D - hs + 1, 0.4, "beton")], fx: "compression",
      cotes: `Fondation ${m2(Bf)} × ${m2(Lf)} m · encastrement D = ${m2(D)} m · ${p.mode === "draine" ? "conditions drainées" : "conditions non drainées"}` };
  },
  "ba-mur": (p = {}) => {
    const H = n(p.H, 4), et = n(p.et, 0.2), eb = n(p.eb, 0.3), hs = n(p.hs, 0.4), Lp = n0(p.Lp, 0.6), Lt = n0(p.Lt, 1.6), Lz = 4;
    // Semelle de -eb/2 - Lp à eb/2 + Lt ; voile d'épaisseur moyenne (eb + et)/2, parement côté terres vertical
    const largeur = Lp + eb + Lt, em = (eb + et) / 2;
    const el = [B(-eb / 2 - Lp + largeur / 2, hs / 2, 0, largeur, hs, Lz, "betonT"), B(eb / 2 - em / 2, hs + H / 2, 0, em, H, Lz, "betonT"),
      B(eb / 2 + Lt / 2, hs + H / 2, 0, Lt, H, Lz, "sol")];
    repartis(9, -Lz / 2 + 0.2, Lz / 2 - 0.2).forEach(z => el.push(B(eb / 2 - 0.05, hs + H / 2, z, 0.012, H, 0.012, "armature")));
    return { el, sol: 0, fx: "pousse", cotes: `Mur H = ${m2(H)} m · voile ${mm(et * 1000)} à ${mm(eb * 1000)} mm · semelle ${m2(largeur)} m (patin ${m2(Lp)}, talon ${m2(Lt)})` };
  },
  // Bois
  "bois-poutre": (p = {}) => {
    const b = n(p.b, 75) / 1000, h = n(p.h, 200) / 1000, L = n(p.L, 4), al = n0(p.alpha, 0);
    return { el: [B(0, h / 2, 0, b, h, L, "bois", { rz: al }), ...[-L / 2, L / 2].map(z => barre(-1.5, -0.75 * Math.tan(al * Math.PI / 180) * 2 - 0.1, 1.5, 0.75 * Math.tan(al * Math.PI / 180) * 2 - 0.1, z, 0.2, "bois", 0.08))],
      fx: "neige", cotes: `${p.classe ?? "C24"} · ${mm(b * 1000)} × ${mm(h * 1000)} mm · portée ${m2(L)} m${al ? ` · pente ${fmt(al, 0)}°` : ""}` };
  },
  "bois-poteau": (p = {}) => {
    const b = n(p.b, 150) / 1000, h = n(p.h, 150) / 1000, L = n(p.Ly, 3);
    return { el: [B(0, 0.01, 0, b + 0.1, 0.02, h + 0.1, "plaque"), B(0, L / 2 + 0.02, 0, b, L, h, "bois"), B(0, L + 0.12, 0, Math.max(1.5, 6 * b), 0.2, h, "bois")],
      sol: 0, fx: "compression", cotes: `${p.classe ?? "C24"} · ${mm(b * 1000)} × ${mm(h * 1000)} mm · hauteur ${m2(L)} m` };
  },
  // Hydraulique
  pluvial: (p = {}) => {
    const S = n(p.S, 100), b = Math.sqrt(S * 1.5), d = S / b, bt = batiment(b, d, 4, "un", 8), nd = Math.max(1, Math.round(n(p.nd, 1)));
    return { el: [...bt.el, B(0, 4 - 0.1, d / 2 + 0.12, b + 0.2, 0.15, 0.2, "acier"), ...repartis(nd, -b / 2 + 0.3, b / 2 - 0.3).map(x => C(x, 2, d / 2 + 0.15, 0.05, 4, "acier"))],
      sol: 0, fx: "pluie", cotes: `Surface en plan ${mm(S)} m² · ${nd} descente(s) EP` };
  },
};

const nomAppui = t => ({ articulation: "articulation", appui: "appui simple", encastrement: "encastrement", libre: "extrémité libre" })[t] ?? t;

// nInf, nSup : barres longitudinales inférieures et supérieures ; sCadres (mm) : espacement des cadres. Issus du calcul
// quand le module les publie (sinon disposition indicative : 3 ou 4 barres, cadres à min(250 ; 0,75d)).
function poutreBA({ L, b, h, c, fl, ft, appuis, nInf, nSup, sCadres }) {
  const el = [B(0, h / 2, 0, L, h, b, "betonT")];
  const ni = Math.round(n(nInf, b >= 0.3 ? 4 : 3)), ns = Math.max(2, Math.round(n(nSup, 2)));
  repartis(ni, -b / 2 + c + ft + fl / 2, b / 2 - c - ft - fl / 2).forEach(z => el.push(B(0, c + ft + fl / 2, z, L - 2 * c, fl, fl, "armature")));
  repartis(ns, -b / 2 + c + ft + 0.006, b / 2 - c - ft - 0.006).forEach(z => el.push(B(0, h - c - ft - 0.006, z, L - 2 * c, 0.012, 0.012, "armature")));
  const s = n(sCadres, 0) / 1000 || Math.min(0.25, 0.75 * (h - c));
  const nbC = Math.min(Math.floor((L - 0.1) / s) + 1, 50);
  repartis(nbC, -L / 2 + 0.05, -L / 2 + 0.05 + (nbC - 1) * s).forEach(x => el.push(...cadre(x, h / 2, h - 2 * c, b - 2 * c, ft)));
  const t = Math.min(Math.max(L * 0.04, 0.2), 0.4);
  el.push(...appui(appuis[0], -L / 2, 0, t, -1, b), ...appui(appuis[1], L / 2, 0, t, 1, b));
  const reel = nInf !== undefined && sCadres !== undefined;
  return { el, fx: "charges", cotes: `L = ${m2(L)} m · section ${mm(b * 1000)} × ${mm(h * 1000)} mm · ${ni} HA${mm(fl * 1000)} en bas` +
    `${reel ? `, ${ns} en haut · cadres HA${mm(ft * 1000)} e = ${mm(s * 1000)} mm` : `, cadres HA${mm(ft * 1000)}`}${nbC === 50 && (nbC - 1) * s < L - 0.2 ? " (cadres affichés sur une partie)" : ""}` };
}

// ---------- Mise à l'échelle ----------

function etendue(e) {
  if (e.t === "c") {
    const axeX = e.rz && Math.abs(e.rz % 180) > 45, axeZ = e.rx && Math.abs(e.rx % 180) > 45;
    return axeX ? [e.h / 2, e.r, e.r] : axeZ ? [e.r, e.r, e.h / 2] : [e.r, e.h / 2, e.r];
  }
  let [x, y, z] = [e.w / 2, e.h / 2, e.d / 2];
  if (e.rz) { const a = e.rz * Math.PI / 180, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a)); [x, y] = [x * c + y * s, x * s + y * c]; }
  if (e.ry) { const a = e.ry * Math.PI / 180, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a)); [x, z] = [x * c + z * s, x * s + z * c]; }
  return [x, y, z];
}

const LARG = 340, HAUT = 190, MIN = 1.6;
export function aEchelle(scene) {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const e of scene.el) {
    const [ex, ey, ez] = etendue(e);
    x0 = Math.min(x0, e.x - ex); x1 = Math.max(x1, e.x + ex); y0 = Math.min(y0, e.y - ey); y1 = Math.max(y1, e.y + ey); z0 = Math.min(z0, e.z - ez); z1 = Math.max(z1, e.z + ez);
  }
  const sx = x1 - x0, sy = y1 - y0, sz = z1 - z0;
  // L'encombrement en plan est vu en biais : on retient la diagonale x-z pour la largeur
  const k = Math.min(LARG / Math.max(Math.hypot(sx, sz * 0.8), 1e-6), HAUT / Math.max(sy + 0.35 * sz, 1e-6), 4000);
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, cz = (z0 + z1) / 2, dim = v => Math.max(v * k, MIN);
  const el = scene.el.map(e => e.t === "c"
    ? { ...e, x: (e.x - cx) * k, y: (e.y - cy) * k, z: (e.z - cz) * k, r: Math.max(e.r * k, MIN / 2), h: dim(e.h) }
    : { ...e, x: (e.x - cx) * k, y: (e.y - cy) * k, z: (e.z - cz) * k, w: dim(e.w), h: dim(e.h), d: dim(e.d) });
  if (scene.sol !== undefined) el.unshift({ t: "b", x: 0, y: (scene.sol - cy) * k - 4, z: 0, w: Math.max(sx * k * 1.25, 120), h: 8, d: Math.max(sz * k * 1.4, 90), m: "sol" });
  return { el, course: (scene.course ?? 0) * k };
}

export const MODULES_3D = Object.keys(SCENES);
export const sceneDe = (module, donnees) => SCENES[module]?.(donnees ?? {});
