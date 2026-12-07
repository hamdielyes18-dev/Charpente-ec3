// Répartition des efforts horizontaux (vent, séisme) entre voiles de contreventement d'un niveau : calculs seuls.
// Méthode classique des rigidités relatives (plancher infiniment rigide dans son plan, voiles en console de même
// hauteur et même béton : rigidité ∝ inertie I = t·l³/12 dans leur plan, raideur hors plan négligée).
//  Centre de torsion : x_r = Σ(I_y,i·x_i)/ΣI_y (voiles parallèles à y), y_r = Σ(I_x,i·y_i)/ΣI_x.
//  Rigidité de torsion J = ΣI_x,i·(y_i − y_r)² + ΣI_y,i·(x_i − x_r)².
//  Effort F_y appliqué en x_m (centre des masses ou de poussée), excentricité e = x_m − x_r ± e_a (accidentelle,
//  EC8 §4.3.2 : e_a = 0,05·L) : moment de torsion M_t = F_y·e ;
//   voile parallèle à y : F_i = F_y·I_i/ΣI_y + M_t·I_i·(x_i − x_r)/J ; voile parallèle à x : F_i = −M_t·I_i·(y_i − y_r)/J.
//  Symétriquement pour F_x. Chaque voile reçoit l'effort le plus grand (en valeur absolue) des cas étudiés.
// Unités : m, kN.

// voiles = [{ nom, x, y (centre, m), dir: "x" | "y", l (longueur, m), t (épaisseur, m) }]
// d = { voiles, Fx, Fy (kN), xm, ym (m), Lx, Ly (dimensions du bâtiment, m), ea (fraction, 0,05 par défaut), hF (m, hauteur
//   de la résultante au-dessus de la base, pour le moment) }
export function calculerContreventement(d) {
  const voiles = d.voiles ?? [];
  const Fx = d.Fx ?? 0, Fy = d.Fy ?? 0, ea = d.ea ?? 0.05, hF = d.hF ?? 0;
  const { xm, ym, Lx, Ly } = d;
  if (!voiles.length) return { erreur: "Ajoutez au moins un voile dans chaque direction." };
  for (const v of voiles)
    if (![v.x, v.y, v.l, v.t].every(Number.isFinite) || v.l <= 0 || v.t <= 0 || !["x", "y"].includes(v.dir))
      return { erreur: `Voile ${v.nom ?? ""} : position, longueur et épaisseur à renseigner.` };
  if (![Fx, Fy, xm, ym, Lx, Ly, ea, hF].every(Number.isFinite) || Lx <= 0 || Ly <= 0 || Fx < 0 || Fy < 0)
    return { erreur: "Vérifiez les efforts, le centre des masses et les dimensions du bâtiment." };

  const V = voiles.map(v => ({ ...v, I: v.t * v.l ** 3 / 12 }));
  const Ix = V.filter(v => v.dir === "x"), Iy = V.filter(v => v.dir === "y");
  if ((Fx > 0 && !Ix.length) || (Fy > 0 && !Iy.length)) return { erreur: "Il manque des voiles dans la direction de l'effort." };
  if (Ix.length + Iy.length < 3) return { erreur: "Au moins trois voiles (non tous concourants) sont nécessaires pour la stabilité en torsion." };
  const SIx = Ix.reduce((s, v) => s + v.I, 0), SIy = Iy.reduce((s, v) => s + v.I, 0);
  const xr = SIy > 0 ? Iy.reduce((s, v) => s + v.I * v.x, 0) / SIy : xm;
  const yr = SIx > 0 ? Ix.reduce((s, v) => s + v.I * v.y, 0) / SIx : ym;
  const J = Ix.reduce((s, v) => s + v.I * (v.y - yr) ** 2, 0) + Iy.reduce((s, v) => s + v.I * (v.x - xr) ** 2, 0);
  if (!(J > 0)) return { erreur: "Rigidité de torsion nulle : voiles tous concourants, système instable en torsion." };

  // Cas : F_y avec e = x_m − x_r ± e_a·L_x ; F_x avec e = y_m − y_r ± e_a·L_y
  const cas = [];
  if (Fy > 0) for (const s of [1, -1]) cas.push({ nom: `Fy, ea = ${s > 0 ? "+" : "−"}${String(ea).replace(".", ",")}·Lx`, F: Fy, dir: "y", e: xm - xr + s * ea * Lx });
  if (Fx > 0) for (const s of [1, -1]) cas.push({ nom: `Fx, ea = ${s > 0 ? "+" : "−"}${String(ea).replace(".", ",")}·Ly`, F: Fx, dir: "x", e: ym - yr + s * ea * Ly });
  for (const c of cas) {
    c.Mt = c.F * c.e;
    c.efforts = V.map(v => {
      // convention : M_t positif tourne dans le sens trigonométrique ; F_y en x_m > x_r → rotation positive
      const direct = v.dir === c.dir ? c.F * v.I / (c.dir === "y" ? SIy : SIx) : 0;
      const tors = c.dir === "y"
        ? (v.dir === "y" ? c.Mt * v.I * (v.x - xr) / J : -c.Mt * v.I * (v.y - yr) / J)
        : (v.dir === "x" ? c.Mt * v.I * (v.y - yr) / J : -c.Mt * v.I * (v.x - xr) / J);
      return direct + tors;
    });
  }
  const resultats = V.map((v, i) => {
    let max = 0, casMax = null;
    for (const c of cas) if (Math.abs(c.efforts[i]) > Math.abs(max)) { max = c.efforts[i]; casMax = c.nom; }
    return { ...v, part: v.dir === "y" ? v.I / SIy : v.I / SIx, F: max, casMax, M: Math.abs(max) * hF };
  });
  return { voiles: resultats, SIx, SIy, xr, yr, J, cas, Fx, Fy, xm, ym, Lx, Ly, ea, hF };
}
