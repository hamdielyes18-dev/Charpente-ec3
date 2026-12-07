// Poteau ou arbalétrier en bois (EN 1995-1-1) : compression axiale avec flexion éventuelle autour de l'axe fort y.
// N_G, N_Q (kN) et moment M_Q (kN·m, maximal le long de la barre, dû à l'action variable : vent sur un poteau de
// façade, charge de toiture sur un arbalétrier…). Combinaisons 1,35G (k_mod permanent) et 1,35G + 1,5Q (k_mod de Q).
// Vérifications : compression (6.2), flexion composée de section (6.19), flambement autour de y et z (6.23, 6.24),
// déversement combiné à la compression (6.35) lorsque λ_rel,m > 0,75.

import { CLASSES, ACTIONS_Q, kmod, gammaM, kh, KM, flambement, deversement } from "./materiaux.js";

const ok = (...x) => x.every(Number.isFinite);

// d = { classe, b, h (mm, h selon l'axe fort), Lcry, Lcrz (m), NG, NQ (kN), MQ (kN·m), MG (kN·m, défaut 0), typeQ, sc,
//       Ld (m, longueur de déversement, défaut Lcrz) }
export function calculerPoteauBois(d) {
  const m = CLASSES[d.classe], act = ACTIONS_Q[d.typeQ];
  const { b, h, Lcry, Lcrz, NG, NQ, sc } = d;
  const MQ = d.MQ ?? 0, MG = d.MG ?? 0, Ld = d.Ld || Lcrz;
  if (!m || !act || ![1, 2, 3].includes(sc)) return { erreur: "Classe de bois, action variable ou classe de service inconnue." };
  if (!ok(b, h, Lcry, Lcrz, NG, NQ, MQ, MG, Ld) || b <= 0 || h <= 0 || Lcry <= 0 || Lcrz <= 0 || NG < 0 || NQ < 0 || Ld <= 0)
    return { erreur: "Vérifiez les données (dimensions et longueurs positives, efforts de compression ≥ 0)." };
  if (b > h) return { erreur: "Prenez h ≥ b (h est la hauteur selon l'axe fort y)." };

  const A = b * h, Wy = b * h * h / 6, iy = h / Math.sqrt(12), iz = b / Math.sqrt(12);
  const gM = gammaM(m), khy = kh(m, h);
  const fy = flambement(m, Lcry * 1000 / iy), fz = flambement(m, Lcrz * 1000 / iz);
  const dev = deversement(m, b, h, Ld * 1000);          // moment constant : l_ef = L (tableau 6.1)

  const combis = [
    ["1,35G", 1.35 * NG, 1.35 * MG, kmod(sc, "permanente")],
    ["1,35G + 1,5Q", 1.35 * NG + 1.5 * NQ, 1.35 * MG + 1.5 * MQ, kmod(sc, act.duree)],
  ];
  const elu = combis.map(([nom, N, M, km]) => {
    const sc0 = N * 1e3 / A, sm = Math.abs(M) * 1e6 / Wy;
    const fc0d = km * m.fc0k / gM, fmd = km * khy * m.fmk / gM;
    const taux = {
      compression: sc0 / fc0d,
      section: (sc0 / fc0d) ** 2 + sm / fmd,                              // (6.19)
      flambY: sc0 / (fy.kc * fc0d) + sm / fmd,                            // (6.23)
      flambZ: sc0 / (fz.kc * fc0d) + KM * sm / fmd,                       // (6.24)
      deversement: dev.lamRelM > 0.75 ? (sm / (dev.kcrit * fmd)) ** 2 + sc0 / (fz.kc * fc0d) : 0,   // (6.35)
    };
    return { nom, N, M, km, sc0, sm, fc0d, fmd, taux };
  });
  const pire = cle => elu.reduce((a, e) => (e.taux[cle] > a.taux[cle] ? e : a));
  const verifs = [];
  const ajoute = (cle, nom, ref) => { const e = pire(cle); verifs.push({ cle, nom: `${nom} (${e.nom})`, sol: e.taux[cle], res: 1, unite: "", ref, taux: e.taux[cle] }); };
  ajoute("compression", "Compression axiale", "§6.1.4 (6.2)");
  ajoute("section", "Flexion composée de la section", "§6.2.4 (6.19)");
  ajoute("flambY", "Flambement autour de y", "§6.3.2 (6.23)");
  ajoute("flambZ", "Flambement autour de z", "§6.3.2 (6.24)");
  if (dev.lamRelM > 0.75 && (MQ || MG)) ajoute("deversement", "Déversement et compression", "§6.3.3 (6.35)");
  const tauxMax = Math.max(...verifs.map(v => v.taux));
  return { m, act, b, h, A, Wy, iy, iz, gM, khy, fy, fz, dev, elu, verifs, tauxMax, ok: tauxMax <= 1,
    elancementMax: Math.max(Lcry * 1000 / iy, Lcrz * 1000 / iz) };
}
