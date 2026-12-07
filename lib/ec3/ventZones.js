// Vent sur bâtiment rectangulaire fermé : coefficients de pression extérieure par zones et pression intérieure
// (NF EN 1991-1-4 §7.2) : calculs seuls.
//  Parois verticales (tableau 7.1, c_pe,10) : zones A, B, C (parois latérales), D (au vent), E (sous le vent),
//   interpolées en h/d entre 0,25, 1 et 5 ; e = min(b ; 2h).
//  Toitures (c_pe,10, grandes surfaces) : terrasse à rives vives (tableau 7.2), un versant (tableaux 7.3a et 7.3b),
//   deux versants (tableaux 7.4a et 7.4b) ; interpolation linéaire en pente entre valeurs de même signe (§7.2.5(2)) ;
//   les toitures de pente inférieure à 5° sont traitées comme des toitures-terrasses.
//  Pression intérieure (§7.2.9) : sans face dominante, c_pi = +0,2 et −0,3 (Note 2) ; face dominante dont la surface
//   des ouvertures vaut 2 fois (3 fois ou plus) celle des autres faces : c_pi = 0,75 (0,90)·c_pe de la zone, interpolé
//   linéairement entre 2 et 3.
//  Pressions : w_e = q_p·c_pe, w_net = q_p·(c_pe − c_pi) (positif vers la paroi).
// Unités : m, kN/m².

const fr = x => x.toFixed(2).replace(".", ",");
const lin = (x, x0, x1, y0, y1) => y0 + (y1 - y0) * (x - x0) / (x1 - x0);

// Tableau 7.1 : [h/d, A, B, C, D, E]
const MURS = [[0.25, -1.2, -0.8, -0.5, 0.7, -0.3], [1, -1.2, -0.8, -0.5, 0.8, -0.5], [5, -1.2, -0.8, -0.5, 0.8, -0.7]];
export function cpeMurs(hd) {
  const r = Math.min(Math.max(hd, 0.25), 5);
  const [a, b] = r <= 1 ? [MURS[0], MURS[1]] : [MURS[1], MURS[2]];
  const v = a.map((x, i) => lin(r, a[0], b[0], x, b[i]));
  return { A: v[1], B: v[2], C: v[3], D: v[4], E: v[5] };
}

// Tableaux de toiture : pentes [5, 15, 30, 45, 60, 75] ; chaque zone : [dépression, surpression] (null = valeur unique)
const PENTES = [5, 15, 30, 45, 60, 75];
const DEUX_0 = {           // tableau 7.4a, θ = 0°
  F: [[-1.7, 0], [-0.9, 0.2], [-0.5, 0.7], [0, 0.7], [0.7, 0.7], [0.8, 0.8]],
  G: [[-1.2, 0], [-0.8, 0.2], [-0.5, 0.7], [0, 0.7], [0.7, 0.7], [0.8, 0.8]],
  H: [[-0.6, 0], [-0.3, 0.2], [-0.2, 0.4], [0, 0.6], [0.7, 0.7], [0.8, 0.8]],
  I: [[-0.6, -0.6], [-0.4, 0], [-0.4, 0], [-0.2, 0], [-0.2, -0.2], [-0.2, -0.2]],
  J: [[-0.6, 0.2], [-1.0, 0], [-0.5, 0], [-0.3, 0], [-0.3, -0.3], [-0.3, -0.3]],
};
const DEUX_90 = {          // tableau 7.4b, θ = 90°
  F: [-1.6, -1.3, -1.1, -1.1, -1.1, -1.1], G: [-1.3, -1.3, -1.4, -1.4, -1.2, -1.2],
  H: [-0.7, -0.6, -0.8, -0.9, -0.8, -0.8], I: [-0.6, -0.5, -0.5, -0.5, -0.5, -0.5],
};
const UN_0 = {             // tableau 7.3a, θ = 0° (vent sur le côté bas)
  F: [[-1.7, 0], [-0.9, 0.2], [-0.5, 0.7], [0, 0.7], [0.7, 0.7], [0.8, 0.8]],
  G: [[-1.2, 0], [-0.8, 0.2], [-0.5, 0.7], [0, 0.7], [0.7, 0.7], [0.8, 0.8]],
  H: [[-0.6, 0], [-0.3, 0.2], [-0.2, 0.4], [0, 0.6], [0.7, 0.7], [0.8, 0.8]],
};
const UN_180 = {           // tableau 7.3a, θ = 180° (vent sur le côté haut)
  F: [-2.3, -2.5, -1.1, -0.6, -0.5, -0.5], G: [-2.5, -1.3, -0.8, -0.5, -0.5, -0.5], H: [-1.1, -0.9, -0.8, -0.7, -0.5, -0.5],
};
const UN_90 = {            // tableau 7.3b, θ = 90°
  Fhaut: [-2.1, -2.4, -2.1, -1.5, -1.2, -1.2], Fbas: [-2.1, -1.6, -1.3, -1.3, -1.2, -1.2],
  G: [-1.8, -1.9, -1.5, -1.4, -1.2, -1.2], H: [-0.6, -0.8, -1.0, -1.0, -1.0, -1.0], I: [-0.5, -0.7, -0.8, -0.9, -0.7, -0.5],
};
const TERRASSE = { F: [-1.8, -1.8], G: [-1.2, -1.2], H: [-0.7, -0.7], I: [-0.2, 0.2] };   // tableau 7.2, rives vives

// Interpolation en pente : valeurs uniques, ou couples [dépression, surpression]
function enPente(tab, a) {
  const x = Math.min(Math.max(a, 5), 75);
  let k = PENTES.findIndex(p => p >= x); if (k <= 0) k = 1;
  const x0 = PENTES[k - 1], x1 = PENTES[k];
  const res = {};
  for (const [z, v] of Object.entries(tab)) {
    const y0 = v[k - 1], y1 = v[k];
    if (Array.isArray(y0)) {
      // §7.2.5 : pas d'interpolation entre valeurs de signes opposés ; si les signes diffèrent, la plus défavorable
      const f = (p, q) => (p * q < 0 ? (x === x0 ? p : x === x1 ? q : null) : lin(x, x0, x1, p, q));
      const dep = f(y0[0], y1[0]), sur = f(y0[1], y1[1]);
      res[z] = [dep ?? Math.min(y0[0], y1[0]), sur ?? Math.max(y0[1], y1[1])];
    } else res[z] = [lin(x, x0, x1, y0, y1), lin(x, x0, x1, y0, y1)];
  }
  return res;
}

export function cpi(mode, cpeFace, rapport) {
  if (mode === "aucune") return [0.2, -0.3];
  const f = rapport >= 3 ? 0.9 : rapport <= 2 ? 0.75 : lin(rapport, 2, 3, 0.75, 0.9);
  return [f * cpeFace];
}

// d = { b (largeur perpendiculaire au vent de la direction 0°, m), d (profondeur, m), h (hauteur totale, m),
//   toiture: "terrasse" | "un" | "deux", pente (°), qp (kN/m²), ouvertures: "aucune" | "D" | "E" | "A", rapport }
export function calculerVentZones(dd) {
  const { b, d, h, qp } = dd;
  const toiture = dd.toiture ?? "deux", pente = dd.pente ?? 0, ouv = dd.ouvertures ?? "aucune", rapport = dd.rapport ?? 3;
  if (![b, d, h, qp, pente, rapport].every(Number.isFinite) || b <= 0 || d <= 0 || h <= 0 || qp < 0)
    return { erreur: "Vérifiez les données : dimensions positives, q_p ≥ 0." };
  if (toiture !== "terrasse" && (pente < 0 || pente > 75)) return { erreur: "Pente de toiture entre 0 et 75°." };
  const typeToit = toiture !== "terrasse" && pente < 5 ? "terrasse" : toiture;

  // Deux directions : vent perpendiculaire à la longueur b (θ = 0°) et au pignon (θ = 90°) ; un versant : aussi θ = 180°
  const directions = typeToit === "un" ? [["0", "θ = 0° (vent sur le côté bas)"], ["180", "θ = 180° (vent sur le côté haut)"], ["90", "θ = 90° (vent sur le pignon)"]]
    : [["0", "θ = 0° (vent sur le long pan)"], ["90", "θ = 90° (vent sur le pignon)"]];
  const cas = directions.map(([th, nom]) => {
    const B = th === "90" ? d : b, D = th === "90" ? b : d;              // B : face au vent, D : profondeur
    const e = Math.min(B, 2 * h);
    const murs = cpeMurs(h / D);
    const zonesMurs = [];
    if (e < D) zonesMurs.push(["A", e / 5], ["B", 4 * e / 5], ["C", D - e]);
    else if (e < 5 * D) zonesMurs.push(["A", e / 5], ["B", D - e / 5]);
    else zonesMurs.push(["A", D]);
    let toit;
    if (typeToit === "terrasse") toit = TERRASSE;
    else if (typeToit === "deux") toit = th === "0" ? enPente(DEUX_0, pente) : enPente(DEUX_90, pente);
    else toit = th === "0" ? enPente(UN_0, pente) : th === "180" ? enPente(UN_180, pente) : enPente(UN_90, pente);
    const lignesMurs = [...zonesMurs.map(([z, l]) => ({ z, cpe: [murs[z], murs[z]], dim: `profondeur ${fr(l)} m` })),
      { z: "D", cpe: [murs.D, murs.D], dim: `face au vent, ${fr(B)} m` }, { z: "E", cpe: [murs.E, murs.E], dim: `face sous le vent, ${fr(B)} m` }];
    const lignesToit = Object.entries(toit).map(([z, v]) => ({ z, cpe: v, dim: dimToit(typeToit, th, z, e, B, D) }));
    // pression intérieure
    const cpeOuv = ouv === "aucune" ? null : ouv === "A" ? murs.A : murs[ouv];
    const cpis = cpi(ouv, cpeOuv, rapport);
    const net = l => cpis.flatMap(ci => l.cpe.map(ce => ce - ci));
    const ajoute = l => ({ ...l, we: l.cpe.map(c => qp * c), wnetMax: qp * Math.max(...net(l)), wnetMin: qp * Math.min(...net(l)) });
    // Résultante horizontale sur le bâtiment (faces D et E) : manque de corrélation entre faces au vent et sous le vent,
    // §7.2.2(3) : f = 0,85 pour h/d ≤ 1, 1 pour h/d ≥ 5, interpolation linéaire entre les deux (d = profondeur D ici)
    const hd = h / D, fcor = hd <= 1 ? 0.85 : hd >= 5 ? 1 : 0.85 + 0.15 * (hd - 1) / 4;
    const resultante = { fcor, cNet: murs.D - murs.E, w: qp * (murs.D - murs.E) * fcor, F: qp * (murs.D - murs.E) * fcor * B * h };
    return { th, nom, B, D, e, hd, murs: lignesMurs.map(ajoute), toit: lignesToit.map(ajoute), cpis, resultante };
  });

  // Valeurs moyennes pour un portique courant (hors bandes d'extrémité), vent θ = 0°, toiture à deux versants
  let portique = null;
  if (typeToit === "deux") {
    const c0 = cas[0], demi = c0.D / 2, bande = Math.min(c0.e / 10, demi);
    const T = Object.fromEntries(c0.toit.map(l => [l.z, l.cpe]));
    const moy = (z1, z2, k) => (T[z1][k] * bande + T[z2][k] * (demi - bande)) / demi;
    portique = { D: c0.murs.find(l => l.z === "D").cpe[0], E: c0.murs.find(l => l.z === "E").cpe[0],
      toitVent: moy("G", "H", 0), toitSous: moy("J", "I", 0), toitVentSur: moy("G", "H", 1), toitSousSur: moy("J", "I", 1) };
  }
  return { b, d, h, qp, toiture, typeToit, pente, ouvertures: ouv, rapport, cas, portique };
}

function dimToit(type, th, z, e, B, D) {
  const f = fr;
  if (type === "terrasse" || th === "90") {
    if (z === "F" || z === "Fhaut" || z === "Fbas") return `${f(e / 4)} × ${f(e / 10)} m (angles)`;
    if (z === "G") return `bande de ${f(e / 10)} m, largeur ${f(Math.max(B - e / 2, 0))} m`;
    if (z === "H") return `de ${f(e / 10)} à ${f(e / 2)} m`;
    return `au-delà de ${f(e / 2)} m`;
  }
  if (z === "F") return `${f(e / 4)} × ${f(e / 10)} m (angles, rive au vent)`;
  if (z === "G") return `bande de ${f(e / 10)} m le long de la rive au vent`;
  if (z === "H") return type === "deux" ? "reste du versant au vent" : "reste de la toiture";
  if (z === "J") return `bande de ${f(e / 10)} m le long du faîtage, versant sous le vent`;
  return "reste du versant sous le vent";
}
