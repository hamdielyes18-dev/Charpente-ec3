// Bibliothèque des planchers préfabriqués vendus en France : valeurs relevées dans les documents publics des fabricants.
// Les valeurs reprises sont citées avec leur source ; elles restent à vérifier sur la version en vigueur du document.
// Aucun tableau de portées n'est recopié : le module recalcule les sollicitations et les compare aux valeurs d'utilisation.

// Rector — DTA n° 3.1/21-1049_V2 (CSTB, valide du 05/12/2025 au 05/12/2032), « Planchers RECTOR », poutrelles en béton
// précontraint par pré-tension, entrevous coffrants, table de compression complète. Tableau 3 (valeurs d'utilisation, par
// nervure d'entraxe χ) et tableau 2 (portée limite d'une travée isostatique sans armatures transversales, cas habitation :
// G3 = 0,40 kN/m², G4 = 1,00 kN/m², Q = 1,50 kN/m², ψ2 = 0,3, XC1, pose étayée). Unités du DTA : daN, daN·m, daN/m².
// v = [V_wu, V_cu, V_pu, M_bc, M_bcq, M_fi,0, M_fi,c, M_fi,0 (2e), M_fi,qp, M_Rd,u]
export const SOURCE_RECTOR_DTA = {
  titre: "DTA n° 3.1/21-1049 (version V2) — Planchers RECTOR (CSTB), valide jusqu'au 05/12/2032",
  url: "https://www.rector.fr/wp-inside/uploads/2022/12/atec-poutrelle-3-1-21-1049_v2.pdf",
};
const R = (montage, ht, chi, poids, poutrelle, v, Llim) => {
  const [Vwu, Vcu, Vpu, Mbc, Mbcq, Mfi0, Mfic, Mfi0b, Mfiqp, MRdu] = v;
  return { fabricant: "Rector", montage, ht, chi, poids, poutrelle, Vwu, Vcu, Vpu, Mbc, Mbcq, Mfi0, Mfic, Mfi0b, Mfiqp, MRdu, Llim };
};
const g124 = [962.0, 1312.7, 1040.8, 2069.6, 1552.2];
const g164a = [1244.8, 1698.1, 1449.3, 3173.1, 2379.8];
const g164b = [1525.6, 2033.6, 1989.0, 3343.1, 2507.3];
const g204 = [2642.5, 3455.3, 2870.4, 4837.7, 3628.3];
export const POUTRELLES_DTA = [
  R("12+4 Rectolight 2", 15.8, 59.3, 185, "112", [...g124, 449.3, 567.0, 438.4, 463.1, 647.4], 3.63),
  R("12+4 Rectolight 2", 15.8, 59.3, 185, "113", [...g124, 583.7, 701.5, 602.3, 597.6, 942.6], 4.30),
  R("12+4 Rectolight 2", 15.8, 59.3, 185, "114", [...g124, 739.6, 857.3, 774.7, 753.7, 1235.2], 4.36),
  R("12+4 Rectolight 2", 15.8, 59.3, 185, "115", [...g124, 834.4, 952.1, 908.1, 848.1, 1475.5], 4.42),
  R("12+4 Rectolight 2", 15.8, 59.3, 185, "115S", [933.1, 1273.2, 1050.7, 2043.5, 1532.6, 926.6, 1046.0, 947.7, 940.8, 1673.8], 4.41),
  R("16+4 Rectolight 2", 19.8, 59.3, 228, "112", [...g164a, 655.6, 827.4, 613.0, 675.8, 850.9], 3.98),
  R("16+4 Rectolight 2", 19.8, 59.3, 228, "113", [...g164a, 851.8, 1023.6, 835.7, 872.0, 1255.3], 4.84),
  R("16+4 Rectolight 2", 19.8, 59.3, 228, "114", [...g164a, 1079.2, 1251.0, 1083.2, 1099.9, 1657.0], 5.18),
  R("16+4 Rectolight 2", 19.8, 59.3, 228, "115", [...g164a, 1217.6, 1389.4, 1269.8, 1237.7, 1999.2], 5.26),
  R("16+4 Rectolight 2", 20, 60, 228, "133", [...g164b, 936.1, 1143.7, 893.7, 960.7, 1286.6], 4.90),
  R("16+4 Rectolight 2", 20, 60, 228, "134", [...g164b, 1126.2, 1333.7, 1109.5, 1150.8, 1667.8], 5.34),
  R("16+4 Rectolight 2", 20, 60, 228, "136", [...g164b, 1264.6, 1472.1, 1375.0, 1289.2, 2286.2], 5.44),
  R("16+4 Rectolight 2", 20, 60, 228, "135", [1494.7, 1991.4, 1999.7, 3326.2, 2494.7, 1155.6, 1365.6, 1129.6, 1180.5, 1898.3], 5.34),
  R("16+4 Rectolight 2", 20, 60, 228, "136S", [1494.7, 1991.4, 1999.7, 3326.2, 2494.7, 1384.9, 1594.9, 1432.9, 1409.8, 2497.2], 5.42),
  R("16+4 Rectolight 2", 20, 60, 228, "138", [1506.5, 2007.1, 1949.4, 3422.8, 2567.1, 1348.0, 1571.4, 1411.4, 1374.6, 2688.2], 5.50),
  R("16+4 Rectolight 2", 20, 60, 228, "139", [1491.7, 1987.4, 1956.1, 3415.8, 2561.8, 1380.4, 1605.1, 1427.2, 1407.1, 2782.2], 5.52),
  R("16+4 Rectolight 2", 20, 60, 228, "139S", [1477.0, 1967.8, 1964.6, 3399.5, 2549.7, 1412.9, 1639.3, 1445.3, 1439.8, 2892.5], 5.53),
  R("16+4 Rectolight 2", 20, 60, 228, "139HP", [1553.3, 2057.3, 1929.8, 3361.4, 2521.0, 1437.1, 1659.2, 1461.0, 1463.0, 2840.8], 5.50),
  R("20+4 RectoplastVS", 24, 61.5, 288, "176", [...g204, 1934.2, 2249.2, 1930.8, 1971.0, 3236.2], 6.28),
  R("20+4 RectoplastVS", 24, 61.5, 288, "179", [...g204, 2207.1, 2522.1, 2393.1, 2243.8, 4347.5], 6.42),
  R("20+4 RectoplastVS", 24, 61.5, 288, "179S", [2617.6, 3422.8, 2873.2, 4813.0, 3609.8, 2363.1, 2679.1, 2466.4, 2400.0, 4578.5], 6.42),
  R("20+4 RectoplastVS", 24, 61.5, 288, "179R", [2625.8, 3433.5, 2796.8, 4896.1, 3672.1, 2361.8, 2692.8, 2462.4, 2400.4, 4863.6], 6.49),
].map((p, i) => ({ id: `rector-${i}`, nom: `${p.montage} — poutrelle ${p.poutrelle} (entraxe ${String(p.chi).replace(".", ",")} cm)`, ...p }));
// Cas de charge du tableau 2 du DTA (portées limites)
export const CAS_DTA = { G2: 1.4, Q: 1.5, psi2: 0.3 };

// Dalles alvéolées de 1,20 m — Rector, brochure « Dalle alvéolée » : poids au transport, béton de remplissage (clavetage),
// longueur maximale, béton C53/64.
export const SOURCE_RECTOR_DA = { titre: "Rector — brochure Dalle alvéolée", url: "https://www.rector.fr/documents/brochure-dalle-alveolee-pdf" };
export const ALVEOLAIRES_RECTOR = [
  ["VSF 12", 120, 225, 4, 6.3], ["VSF 15", 150, 252, 5, 8], ["VSF 18", 180, 286, 6, 10], ["VSF 20", 200, 311, 7, 11.5],
  ["SCF 20", 200, 277, 7, 11.5], ["SCF 24", 240, 336, 9, 14.5], ["SCF 27", 270, 355, 9, 17.2], ["SCF 32", 320, 399, 11, 17.5],
  ["SCF 36", 360, 429, 13, 18], ["SCF 40", 400, 456, 15, 18],
].map(([ref, h, kg, litres, Lmax]) => ({
  id: `rector-${ref.replace(" ", "")}`, fabricant: "Rector", ref, h, kg, litres, Lmax,
  // poids propre posé : dalle + béton de clavetage (25 kN/m³)
  G0: kg * 9.81 / 1000 + litres * 25 / 1000,
  nom: `Rector ${ref} — h = ${h / 10} cm, ${kg} kg/m², L ≤ ${String(Lmax).replace(".", ",")} m`,
}));

// Fabricants et gammes (fiches de la bibliothèque) : informations publiques, sources citées
export const FABRICANTS_PREFA = [
  { nom: "KP1", siege: "France (40 sites dont 18 usines)",
    gammes: [
      "Poutrelles précontraintes et entrevous (béton, polystyrène, isolants Isoleader, Milliwatt) ; gammes sans étais LS (2,40 à 5,20 m) et GP (3,90 à 9,50 m) pour vide sanitaire",
      "Prédalles et ThermoPrédalles (rupteur thermique intégré) ; plan d'étaiement fourni par KP1 pour chaque chantier",
      "Dalles alvéolées DSL (série légère, 16 à 40 cm) et DSR (série renforcée, 20 à 36 cm), largeur 1,20 m, portées jusqu'à 19 m, dalle collaborante ≥ 5 cm",
      "Poutres et longrines précontraintes, prémurs, prélinteaux",
    ],
    docs: [
      ["Documentation dalle alvéolée KP1", "https://www.kp1.fr/sites/default/files/medias/documentation/Documentation_Dalle_Alveolee_KP1.pdf"],
      ["Prédalles et ThermoPrédalles (guide de mise en sécurité 2026)", "https://www.kp1.fr/sites/default/files/medias/documentation/KP1-GMS-Predalles-ThermoPredalle-2026.pdf"],
      ["Gamme GP (poutrelles sans étais)", "https://www.kp1.fr/sites/default/files/medias/documentation/KP1_gamme-GP.pdf"],
      ["Poutres (guide de mise en sécurité)", "https://www.kp1.fr/sites/default/files/medias/documentation/gms_poutre_v7.pdf"],
      ["Centre de documentation KP1 (certificats NF, DoP, Avis Techniques)", "https://www.kp1.fr/documentation"],
      ["Outil de calcul KP1 (épaisseurs et portées des dalles alvéolées)", "https://kalcul.kp1.fr"],
    ] },
  { nom: "Rector", siege: "Rector Lesage S.A.",
    gammes: [
      "Poutrelles précontraintes NR (hauteurs 108, 127, 132 et 170 mm), entrevous Rectolight (bois moulé), Rectosten (polystyrène), Plastivoute et RectoplastVS (polypropylène) — DTA 3.1/21-1049 (V2)",
      "Poutrelles sans étai RSE / RS (vide sanitaire), planchers Equatio VS et Équatio Étage",
      "Prédalles BA (5 et 6 cm), prédalles précontraintes BP, ThermoPrédalle, Prédalle Rsoft, prédalle balcon",
      "Dalles alvéolées VSF (12 à 20 cm) et SCF (20 à 40 cm), largeur 1,20 m, jusqu'à 18 m, béton C53/64, REI 60 à 120",
      "Poutres précontraintes PCS (0,60 à 6,50 m), poutres et poteaux préfabriqués",
    ],
    docs: [
      [SOURCE_RECTOR_DTA.titre, SOURCE_RECTOR_DTA.url],
      [SOURCE_RECTOR_DA.titre, SOURCE_RECTOR_DA.url],
      ["Rector — brochure planchers 2025", "https://rector.fr/wp-inside/uploads/2025/03/2025-rector-brochure-planchers.pdf"],
      ["Rector — catalogue La Référence, volume 1", "https://www.rector.fr/documents/catalogue-la-reference-volume-1-pdf"],
      ["Rector — brochure poutrelles RS sans étai", "https://rector.fr/documents/brochure-poutrelle-rs-se-pdf"],
    ] },
  { nom: "SEAC", siege: "Toulouse, depuis 1962",
    gammes: [
      "Prédalles précontraintes de 6 à 9 cm",
      "Poutrelles précontraintes grandes longueurs GF 170 et GF 180 ; plancher poutrelles + entrevous polystyrène (dalle ≥ 5 cm)",
      "Poutres jusqu'à 75 cm de hauteur, panneaux en béton précontraint",
    ],
    docs: [["Fiches SEAC sur Batiproduits", "https://www.batiproduits.com/fiche/fabricant/seac-52013/"]] },
  { nom: "Soprel", siege: "France",
    gammes: ["Dalles alvéolées de 1,20 m, 16 à 40 cm, portées de 4 à 18 m"],
    docs: [["Fiche Batiproduits", "https://www.batiproduits.com/fiche/produits/dalles-alveolees-precontraintes-de-16-a-40-cm-p69073853.html"]] },
  { nom: "Strudal", siege: "France",
    gammes: ["Dalles alvéolées GraphiDAL de 21 à 45 cm, largeur 1,20 m, modénature en sous-face"],
    docs: [["Fiche Batiproduits", "https://www.batiproduits.com/fiche/produits/plancher-precontraint-longue-portee-a-modenatu-p186562590.html"]] },
  { nom: "Elidal", siege: "France",
    gammes: ["Dalles alvéolées à levage intégré, largeur 1,20 m, 16 à 40 cm par pas de 4 cm"],
    docs: [["Fiche Batiproduits", "https://www.batiproduits.com/amp/fiche/produits/dalle-alveolee-en-beton-a-systeme-de-levage-i-p68896468.html"]] },
];
