// Couverture et bardage métalliques : vérification de la portée d'une plaque nervurée (bac acier) ou d'un panneau sandwich
// entre pannes ou lisses. Calculs seuls, sans affichage.
// Bac acier (NF EN 1993-1-3) : poutre continue à n travées égales sous charge uniforme (coefficients élastiques), résistances
// par mètre de largeur issues de la fiche ou de l'Avis Technique du profil (M_Rd en travée et sur appui, R_w,Rd sur appui
// intermédiaire, I_eff) ; interaction moment – réaction sur appui intermédiaire (§6.1.11, éq. 6.28c) ; flèche.
// Panneau sandwich (NF EN 14509) : comparaison des charges aux charges admissibles du tableau du fabricant pour la portée
// et le nombre d'appuis (les tableaux des fabricants intègrent leurs propres coefficients : à préciser ELS ou ELU).
// Combinaisons : couverture 1,35G + 1,5S (descendante) et 1,0G − 1,5W (soulèvement) ; bardage ±1,5W.

export const SCHEMAS = {
  1: { nom: "1 travée", mT: 0.125, mA: 0, rI: 0, rE: 0.5, f: 5 / 384 },
  2: { nom: "2 travées", mT: 0.0703, mA: 0.125, rI: 1.25, rE: 0.375, f: 1 / 185 },
  3: { nom: "3 travées", mT: 0.08, mA: 0.1, rI: 1.1, rE: 0.4, f: 0.00677 },
  4: { nom: "4 travées ou plus", mT: 0.0772, mA: 0.1071, rI: 1.143, rE: 0.393, f: 0.00632 },
};
const ok = (...x) => x.every(Number.isFinite);
const E = 210000;   // MPa

// d = { usage: "couverture" | "bardage", produit: "bac" | "panneau", n (travées), L (m), G, S, Wd (dépression), Wp (pression)
//       (kN/m², valeurs caractéristiques ≥ 0), limF (dénominateur de flèche, 200),
//   bac : MRdT, MRdA (kN·m/m), RwRd (kN/m), Ieff (cm⁴/m), nf (fixations par m de panne), PRd (kN par fixation)
//   panneau : qAdmD, qAdmU (daN/m², charges admissibles descendante / ascendante du tableau), tableauELU (bool) }
export function calculerCouverture(d) {
  const sch = SCHEMAS[d.n];
  const { usage, produit, L } = d, G = d.G ?? 0, S = d.S ?? 0, Wd = d.Wd ?? 0, Wp = d.Wp ?? 0, limF = d.limF ?? 200;
  if (!sch) return { erreur: "Nombre de travées inconnu." };
  if (!["couverture", "bardage"].includes(usage) || !["bac", "panneau"].includes(produit)) return { erreur: "Usage ou produit inconnu." };
  if (!ok(L, G, S, Wd, Wp, limF) || L <= 0 || G < 0 || S < 0 || Wd < 0 || Wp < 0 || limF <= 0)
    return { erreur: "Vérifiez la portée (> 0) et les charges (≥ 0, valeurs caractéristiques)." };

  // Cas de charge : q en kN/m² (positif = vers l'appui / descendante ou pression)
  const cas = usage === "couverture"
    ? [{ nom: "Descendante 1,35G + 1,5S", elu: 1.35 * G + 1.5 * S, els: G + S, sens: "D" },
       { nom: "Soulèvement 1,0G − 1,5W", elu: Math.max(1.5 * Wd - G, 0), els: Math.max(Wd - G, 0), sens: "U" }]
    : [{ nom: "Pression 1,5W", elu: 1.5 * Wp, els: Wp, sens: "D" },
       { nom: "Dépression 1,5W", elu: 1.5 * Wd, els: Wd, sens: "U" }];
  const L2 = L * L;
  for (const c of cas) {
    c.MT = sch.mT * c.elu * L2; c.MA = sch.mA * c.elu * L2;
    c.RI = sch.rI * c.elu * L; c.RE = sch.rE * c.elu * L;                  // kN/m de panne (largeur 1 m de plaque)
    c.Rmax = Math.max(c.RI, c.RE);
  }
  const verifs = [];
  const ajoute = (cle, nom, sol, res, unite, ref) => { if (res > 0) verifs.push({ cle, nom, sol, res, unite, ref, taux: sol / res }); };
  let r = {};
  if (produit === "bac") {
    const { MRdT, MRdA, RwRd, Ieff, nf, PRd } = d;
    if (!ok(MRdT, Ieff) || MRdT <= 0 || Ieff <= 0) return { erreur: "Saisissez au moins le moment résistant en travée et l’inertie efficace (fiche du profil)." };
    for (const c of cas) {
      const s = c.sens === "D" ? "" : " (soulèvement)";
      ajoute(`MT${c.sens}`, `Moment en travée — ${c.nom}`, c.MT, MRdT, "kN·m/m", "§6.1.4, fiche du profil");
      if (sch.mA > 0) {
        ajoute(`MA${c.sens}`, `Moment sur appui intermédiaire — ${c.nom}`, c.MA, MRdA > 0 ? MRdA : MRdT, "kN·m/m", "§6.1.4");
        if (c.sens === "D" && RwRd > 0) {
          ajoute("RI", `Réaction sur appui intermédiaire${s}`, c.RI, RwRd, "kN/m", "§6.1.7, fiche du profil");
          const inter = c.MA / (MRdA > 0 ? MRdA : MRdT) + c.RI / RwRd;
          verifs.push({ cle: "MR", nom: "Interaction moment – réaction sur appui", sol: inter, res: 1.25, unite: "", ref: "§6.1.11 (6.28c)", taux: inter / 1.25 });
        }
      }
      if (c.sens === "U" && nf > 0 && PRd > 0) ajoute("fix", "Arrachement des fixations (appui le plus chargé)", c.Rmax / nf, PRd, "kN", "fixation : valeur du fabricant");
    }
    // Flèche ELS (descendante) : f = k·q·L⁴/(E·I)
    const cD = cas[0], EI = E * Ieff * 1e4 * 1e-9;                        // kN·m² par m (Ieff cm⁴/m)
    const fleche = sch.f * cD.els * L ** 4 / EI * 1000;                   // mm
    ajoute("f", `Flèche ${cD.nom.split(" ")[0].toLowerCase()} (L/${limF})`, fleche, L * 1000 / limF, "mm", "valeur à confirmer : DTU 40.35 / Avis Technique");
    r = { EI, fleche };
  } else {
    const { qAdmD, qAdmU, tableauELU } = d;
    if (!(qAdmD > 0) && !(qAdmU > 0)) return { erreur: "Saisissez les charges admissibles du tableau du fabricant." };
    const [cD, cU] = cas, k = tableauELU ? "elu" : "els";
    ajoute("qD", `Charge ${usage === "couverture" ? "descendante" : "de pression"} (${tableauELU ? "ELU" : "ELS"})`, cD[k] * 100, qAdmD, "daN/m²", "tableau du fabricant");
    ajoute("qU", `Charge ${usage === "couverture" ? "de soulèvement" : "de dépression"} (${tableauELU ? "ELU" : "ELS"})`, cU[k] * 100, qAdmU, "daN/m²", "tableau du fabricant");
  }
  const tauxMax = verifs.length ? Math.max(...verifs.map(v => v.taux)) : 0;
  return { usage, produit, n: d.n, sch, L, G, S, Wd, Wp, limF, cas, ...r, verifs, tauxMax, ok: tauxMax <= 1,
    // Charge transmise à la panne ou à la lisse la plus sollicitée (kN/m) : à reprendre dans le module Poutre
    chargePanne: { D: cas[0].Rmax, U: cas[1].Rmax } };
}
