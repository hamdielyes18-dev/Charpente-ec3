// Sections du fichier de profilés standard autres que laminés et tubes, pour le modeleur 3D : cornières à ailes égales, plats,
// ronds et carrés pleins, ébauches (ronds creux). Caractéristiques de lib/ec3/profilsATM.js (calculées à partir des dimensions).
// Vérification EC3 élastique simplifiée (verifierSimple) : section §6.2.1(7) avec W_el, tranchant §6.2.6, flambement §6.3.1
// sur le rayon de giration minimal (cornières : axe v), interaction N + M linéaire (k = 1), sans déversement.
import { PROFILS_ATM } from "../ec3/profilsATM.js";
import { ALPHA, chiFl } from "../ec3/commun.js";

export const FAMILLES_AUTRES = { corniere: "Cornière", plat: "Plat", rondPlein: "Rond plein", carrePlein: "Carré plein", ebauche: "Ébauche" };

// Unités : A en mm², I en mm⁴, W en mm³, dimensions en mm, m en kg/m (acier seulement ; les nuances inox ne sont pas proposées)
export const AUTRES = PROFILS_ATM.filter(q => FAMILLES_AUTRES[q.famille] && q.matiere === "Acier").map(q => {
  const Imin = q.famille === "corniere" ? q.Iv : Math.min(q.Iy, q.Iz);
  const h = q.dims.a ?? q.dims.D ?? q.dims.c ?? q.dims.t, b = q.dims.a ?? q.dims.D ?? q.dims.c ?? q.dims.b;
  return {
    n: q.n, t: "AUTRE", famille: FAMILLES_AUTRES[q.famille], forme: q.famille, dims: q.dims,
    A: q.A, Iy: q.Iy, Iz: q.Iz, It: q.It, Imin, Wely: q.Wely, Welz: q.Welz, m: q.m, e: q.e, h, b,
  };
});
export const AUTRE = Object.fromEntries(AUTRES.map(p => [p.n, p]));

// Courbes de flambement (tableau 6.2) : cornières b, sections pleines et plats c, ébauches (ronds creux usinés) c (prudent)
const COURBE = { corniere: "b", plat: "c", rondPlein: "c", carrePlein: "c", ebauche: "c" };

// Aires de cisaillement (mm²) : effort selon z (hauteur) et selon y
function airesCisaillement(p) {
  const { forme: f, dims: d, A } = p;
  if (f === "corniere") return { z: d.a * d.t, y: d.a * d.t };       // une aile
  if (f === "plat") return { z: A / 1.5, y: A / 1.5 };                 // section rectangulaire : τ_max = 1,5 V/A
  if (f === "carrePlein") return { z: A / 1.5, y: A / 1.5 };
  if (f === "rondPlein") return { z: A * 0.75, y: A * 0.75 };          // τ_max = 4V/3A
  return { z: 2 * A / Math.PI, y: 2 * A / Math.PI };                   // ébauche (tube épais)
}

// c : { A, mat: { fy } } ; p : section ; pts : échantillonnage ELU ; L (m)
export function verifierSimple(c, p, pts, L, barre) {
  const fy = c.mat.fy, E = 210000;
  const absMax = k => Math.max(...pts.map(q => Math.abs(q[k])));
  const NRk = p.A * fy / 1e3, MyRk = p.Wely * fy / 1e6, MzRk = p.Welz * fy / 1e6;
  const out = [];
  const sec = Math.max(...pts.map(q => Math.abs(q.N) / NRk + Math.abs(q.My) / MyRk + Math.abs(q.Mz) / MzRk));
  out.push({ cle: "section", nom: "Résistance de section N + My + Mz (élastique)", taux: sec, ref: "§6.2.1(7)" });
  const Av = airesCisaillement(p), VzRd = Av.z * fy / Math.sqrt(3) / 1e3, VyRd = Av.y * fy / Math.sqrt(3) / 1e3;
  const Vz = absMax("Vz"), Vy = absMax("Vy");
  out.push({ cle: "Vz", nom: "Effort tranchant Vz", sol: Vz, res: VzRd, unite: "kN", taux: Vz / VzRd, ref: "§6.2.6" });
  out.push({ cle: "Vy", nom: "Effort tranchant Vy", sol: Vy, res: VyRd, unite: "kN", taux: Vy / VyRd, ref: "§6.2.6" });
  const Nc = Math.max(0, ...pts.map(q => -q.N));
  if (Nc > 0) {
    const k = Math.max(barre.ky ?? 1, barre.kz ?? 1), Lcr = k * L * 1000;
    const Ncr = Math.PI ** 2 * E * p.Imin / Lcr ** 2 / 1e3, lam = Math.sqrt(NRk / Ncr), chi = chiFl(lam, ALPHA[COURBE[p.forme]]);
    const e = Nc / (chi * NRk) + absMax("My") / MyRk + absMax("Mz") / MzRk;
    out.push({ cle: "stab", nom: `Flambement sur l'axe faible (χ = ${chi.toFixed(2).replace(".", ",")}, courbe ${COURBE[p.forme]}) + flexion`, taux: e, ref: "§6.3.1, interaction linéaire" });
  }
  return out;
}
