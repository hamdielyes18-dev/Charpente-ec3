// Bibliothèque des fabricants et distributeurs de couverture et bardage métalliques en France.
// Informations publiques (sites des fabricants, fiches Batiproduits / Batiweb), sources citées ; liste non exhaustive,
// gammes et références à vérifier sur la documentation en vigueur. Aucune caractéristique mécanique n'est reprise ici :
// les valeurs de calcul (M_Rd, R_w,Rd, I_eff, charges admissibles) sont celles de la fiche ou de l'Avis Technique du produit.

export const FAMILLES = {
  bac: "Plaques nervurées (bacs acier) de couverture",
  bardage: "Tôles et cassettes de bardage",
  panneau: "Panneaux sandwich (toiture et bardage)",
  plateau: "Plateaux et supports d'étanchéité",
  collaborant: "Bacs collaborants (planchers mixtes)",
};

export const FABRICANTS_COUVERTURE = [
  { nom: "ArcelorMittal Construction France (marque Arval)", type: "Fabricant",
    familles: ["bac", "bardage", "panneau", "plateau"],
    gammes: [
      "Bacs métal nervurés de couverture et de bardage",
      "Panneaux sandwich de toiture et de bardage, âme PIR ou laine de roche (ex. Planéa à âme polyuréthane)",
      "Panneaux de bardage isolés Flamstyl, âme laine de roche de 35 à 200 mm",
    ],
    docs: [
      ["Catalogues ArcelorMittal Construction France (BIM&CO)", "https://www.bimandco.com/fr/fabricants/516-arcelormittal-construction-france/catalogs"],
      ["Fiches Arval sur Batiproduits", "https://www.batiproduits.com/amp/fiche/fabricant/arval-arcelormittal-construction-france-45398/"],
    ] },
  { nom: "Joris Ide (groupe Kingspan)", type: "Fabricant",
    familles: ["bac", "bardage", "panneau", "plateau", "collaborant"],
    gammes: [
      "22 sites de production en Europe dont 12 en France (dont Lempdes-sur-Allagnon, Riom, Sorgues, Hagetmau, Loisy-sur-Marne)",
      "Panneaux sandwich JI Roof 1000 (âme PIR), JI Vulcasteel Roof et Wall, JI FT Wall 1100 (fixations traversantes), JI FC Wall 1000 (fixations cachées)",
      "Plaques nervurées (ex. JI 29-283-850), plateaux de bardage (JI 72-400, JI 92-400), bac collaborant JI 60-160-800",
    ],
    docs: [
      ["Joris Ide — nos produits", "https://www.joriside.com/fr-fr/presentation-des-produits-joris-ide/nos-produits"],
      ["Joris Ide — panneaux sandwich", "https://www.joriside.com/fr-fr/presentation-des-produits-joris-ide/nos-produits/panneaux-sandwich"],
      ["Joris Ide — tôles de toiture", "https://www.joriside.com/fr-fr/presentation-des-produits-joris-ide/nos-produits/toles-de-toiture"],
      ["Joris Ide — tôles de bardage", "https://www.joriside.com/fr-fr/presentation-des-produits-joris-ide/nos-produits/toles-de-bardage"],
    ] },
  { nom: "Bacacier by Kingspan", type: "Fabricant",
    familles: ["bac", "bardage", "panneau"],
    gammes: [
      "Groupe créé en 1995, siège à Roches-Prémarie (Vienne) ; production en France",
      "Profils de couverture traditionnelle (plaques nervurées), tôles imitation tuile, Tuile R",
      "Bacs acier galvanisés prélaqués et panneaux sandwich ; distribution en négoce et en grandes surfaces de bricolage",
    ],
    docs: [["Gamme Bacacier chez Brico Dépôt", "https://www.bricodepot.fr/marque/bacacier"]] },
  { nom: "Isocab by Kingspan", type: "Fabricant",
    familles: ["panneau"],
    gammes: [
      "Fondé en 1973, groupe Kingspan depuis 2012, siège à Grande-Synthe (Nord)",
      "Panneaux sandwich pour environnements contrôlés (agroalimentaire, industrie) : parois, plafonds, toitures ; gamme QuadCore",
      "Panneau D-40 à âme laine de roche, classé A2-s1, d0",
    ],
    docs: [["Fiches Isocab France sur Batiproduits", "https://www.batiproduits.com/fiche/fabricant/isocab-france-129516/"]] },
];

export const DISTRIBUTEURS_COUVERTURE = [
  { nom: "BigMat", detail: "Négoce : catégorie couverture-bardage, plaques métalliques et accessoires (panneaux ArcelorMittal, Joris Ide…)",
    url: "https://www.bigmat.fr/produits/categories/couverture-bardage/plaque-metalliques-et-accessoires/" },
  { nom: "Brico Dépôt", detail: "Bacs acier Bacacier, faîtières, rives et fixations", url: "https://www.bricodepot.fr/marque/bacacier" },
  { nom: "Castorama", detail: "Plaques de toiture Bacacier", url: "https://www.castorama.fr/materiaux-et-gros-oeuvre/plaque-de-toiture-bacacier-dyn.cat" },
  { nom: "Leroy Merlin (vendeur Yousteel)", detail: "Couverture, bardage et clôture métalliques en ligne", url: "https://www.leroymerlin.fr/vendeurs/yousteel.html" },
  { nom: "Hellopro", detail: "Annuaire de fournisseurs de bardages muraux (demandes de devis)", url: "https://www.hellopro.fr/bardages-muraux-2003031-fr-1-feuille.html" },
];

export const NORMES_COUVERTURE = [
  "NF EN 1993-1-3 : profils et plaques minces formés à froid (calcul des bacs)",
  "NF EN 508-1 : plaques autoportantes en acier pour couverture et bardage (spécifications produit)",
  "NF EN 14509 : panneaux sandwich autoportants à double peau métallique",
  "NF DTU 40.35 : couvertures en plaques nervurées issues de tôles d'acier revêtues",
];
