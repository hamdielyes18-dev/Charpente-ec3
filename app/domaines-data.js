// Domaines et éléments de calcul affichés sur l'accueil (données seules, utilisables côté serveur et client).

const modules = [
  { id: "poutre", titre: "Poutre", norme: "EN 1993-1-1", texte: "Flexion, déversement, effort tranchant et flèche. Charges ponctuelles et triangulaires, diagrammes V et M." },
  { id: "poteau", titre: "Poteau", norme: "EN 1993-1-1", texte: "Flambement y-y et z-z, classes de section, interaction effort normal – moments (annexe B)." },
  { id: "charges", titre: "Charges neige / vent", norme: "EN 1991-1-3 / 1-4", texte: "Neige avec surcharge d'altitude, pression de pointe du vent et coefficient d'exposition ce(z)." },
  { id: "vent", titre: "Vent par zones", norme: "EN 1991-1-4 §7.2", texte: "Coefficients de pression extérieure par zones (parois, toiture-terrasse, un ou deux versants), pression intérieure selon les ouvertures, pressions nettes." },
  { id: "assemblage", titre: "Assemblage boulonné", norme: "EN 1993-1-8", texte: "Cisaillement, pression diamétrale, traction et interaction pour boulons non précontraints." },
  { id: "cornieres", titre: "Attache par doubles cornières", norme: "EN 1993-1-8", texte: "Solive sur poutre ou poteau : boulons excentrés, pression diamétrale, cisaillement brut, net et de bloc des cornières, âme de la solive." },
  { id: "pied", titre: "Pied de poteau articulé", norme: "EN 1993-1-8 §6.2.5, §6.2.6.11", texte: "Platine sur béton (tronçons en T), soulèvement par les tiges et la platine, tranchant par frottement et tiges, soudures." },
  { id: "pluvial", titre: "Eaux pluviales", norme: "DTU 60.11", texte: "Dimensionnement des gouttières, chéneaux et descentes d'eaux pluviales." },
  { id: "pont", titre: "Ponts roulants", norme: "EN 1991-3 · EN 1993-6", texte: "Actions d'un pont posé ou suspendu et vérification de la poutre de roulement continue." },
  { id: "portique", titre: "Portique à deux versants", norme: "EN 1993-1-1 §5.2, §5.3", texte: "Analyse élastique du portique, neige et vent, imperfections, αcr de Horne et amplification, vérification des poteaux et traverses, flèches." },
  { id: "treillis", titre: "Poutre treillis", norme: "EN 1993-1-1 §6.2, §6.3", texte: "Treillis Pratt, Howe ou Warren en tubes carrés : efforts dans les barres, traction, flambement, classe des parois, flèche." },
  { id: "profils", titre: "Profilés standard", norme: "EN 10219 · EN 10056", texte: "Catalogue des profilés standard (tubes, plats, cornières, ronds, carrés) : masses, sections, inerties, modules et classes de section." },
  { id: "couverture", titre: "Couverture et bardage", norme: "EN 1993-1-3 · EN 14509", texte: "Portée d'un bac acier ou d'un panneau sandwich entre pannes ou lisses (moments, réaction d'appui, interaction, fixations, flèche) et bibliothèque des fabricants et distributeurs français." },
  { id: "plancher", titre: "Plancher métallique", norme: "EN 1993-1-1", texte: "Solives et poutre principale : choix du profilé le plus léger en flexion, tranchant, déversement entre solives et flèches." },
];

// Éléments de béton armé. pret: false → module pas encore construit : affiché sans lien, « en préparation ».
const modulesBA = [
  { id: "silo", pret: true, titre: "Silos : charges de stockage", norme: "EN 1991-4", texte: "Pressions de remplissage et de vidange sur parois et fond ou trémie : agro-alimentaire, farine, pet food, poudres. Charges localisées, poids et frottement." },
  { id: "ba-descente", pret: true, titre: "Descente de charges", norme: "EN 1991-1-1", texte: "Charges d'un poteau niveau par niveau : poids propres, revêtements, exploitation, dégression verticale, efforts ELU et ELS cumulés." },
  { id: "ba-poutre", pret: true, titre: "Poutre", norme: "EN 1992-1-1", texte: "Aciers longitudinaux (flexion ELU), cadres et étriers, contraintes, fissures et flèche à l'ELS. Appuis au choix." },
  { id: "ba-continue", pret: true, titre: "Poutre continue", norme: "EN 1992-1-1 §5.5", texte: "Travées de portées quelconques, cas de charge alternés, redistribution limitée des moments, aciers sur appuis et en travée, cadres." },
  { id: "ba-te", pret: true, titre: "Section en Té", norme: "EN 1992-1-1 §5.3, §6.1, §6.2", texte: "Largeur participante, flexion de la section en Té, effort tranchant dans l'âme, cisaillement table – âme et reprise de bétonnage." },
  { id: "ba-poteau", pret: true, titre: "Poteau", norme: "EN 1992-1-1", texte: "Flexion composée déviée, second ordre (courbure nominale), armatures longitudinales et cadres. Appuis au choix." },
  { id: "ba-poteau-circ", pret: true, titre: "Poteau circulaire", norme: "EN 1992-1-1", texte: "Section circulaire (parabole-rectangle), second ordre par la courbure nominale, nombre de barres et cerces." },
  { id: "ba-dalle", pret: true, titre: "Planchers et dalles", norme: "EN 1992-1-1", texte: "Dalle pleine portant dans un ou deux sens : épaisseur, ferraillage principal et de répartition, chapeaux, flèche, poinçonnement." },
  { id: "ba-poinconnement", pret: true, titre: "Poinçonnement", norme: "EN 1992-1-1 §6.4", texte: "Poteaux intérieurs, de rive, d'angle ou circulaires, trémie voisine, coefficient β, armatures de poinçonnement et contour extérieur." },
  { id: "ba-escalier", pret: true, titre: "Escalier droit", norme: "EN 1992-1-1", texte: "Paillasse et paliers sur deux appuis : charges selon la géométrie (Blondel), aciers principaux et de répartition, chapeaux, tranchant, élancement." },
  { id: "ba-balcon", pret: true, titre: "Balcon en console", norme: "EN 1992-1-1 · EN 1991-1-1", texte: "Dalle en porte-à-faux avec garde-corps : combinaisons, aciers supérieurs, tranchant, élancement d'une console." },
  { id: "ba-corbeau", pret: true, titre: "Corbeau", norme: "EN 1992-1-1 annexe J", texte: "Corbeau court par bielles et tirants : effort dans le tirant avec effort horizontal, nœuds CCC et CCT, inclinaison de la bielle, cadres." },
  { id: "ba-linteau", pret: true, titre: "Linteau", norme: "EN 1992-1-1 · EN 1996-1-1", texte: "Linteau au-dessus d'une baie : effet de voûte (triangle à 60°), plancher, flexion, cadres, appui sur la maçonnerie, élancement." },
  { id: "ba-voile", pret: true, titre: "Voiles de contreventement", norme: "EN 1992-1-1", texte: "Flexion composée dans le plan, potelets, ferraillage vertical et horizontal, compression hors plan ; efforts latéraux (vent, séisme)." },
  { id: "ba-voile-ouvertures", pret: true, titre: "Voile à ouvertures", norme: "EN 1992-1-1", texte: "Voile percé d'une file d'ouvertures : raideur des trumeaux (flexion et cisaillement), partage de l'effort horizontal, vérification de chaque trumeau." },
  { id: "ba-contreventement", pret: true, titre: "Contreventement", norme: "EN 1992-1-1 · EN 1998-1 §4.3.2", texte: "Répartition des efforts horizontaux entre voiles : centre de torsion, excentricité accidentelle, effort par voile." },
  { id: "ba-semelle", pret: true, titre: "Fondations", norme: "EN 1992 · EN 1997", texte: "Semelles isolées et filantes : dimensions selon la contrainte admissible du sol, hauteur, aciers (bielles), poinçonnement, ancrage." },
  { id: "ba-pieux", pret: true, titre: "Semelle sur pieux", norme: "EN 1992-1-1 §5.6.4, §9.8.1", texte: "Massif sur 2, 3 ou 4 pieux par la méthode des bielles : tirants, inclinaison des bielles, nœuds sous le poteau et sur les pieux, charge par pieu." },
  { id: "ba-pieu", pret: true, titre: "Pieu foré", norme: "EN 1997-1 §7.6 · NF P 94-262 · EN 1992-1-1 §2.3.4.2", texte: "Portance par couches (frottement et pointe), coefficients partiels, résistance du fût en béton armé et armatures minimales." },
  { id: "ba-excentree", pret: true, titre: "Semelle excentrée (longrine de redressement)", norme: "EN 1992-1-1", texte: "Semelle de rive en limite de propriété reliée à un poteau intérieur : équilibre, dimensions, longrine (flexion, cadres), non-soulèvement." },
  { id: "ba-circulaire", pret: true, titre: "Semelle circulaire", norme: "EN 1992-1-1 §6.4", texte: "Diamètre selon le sol, méthode des bielles en quadrillage, poinçonnement sur contours circulaires." },
  { id: "ba-radier", pret: true, titre: "Radier général", norme: "EN 1992-1-1 annexe I", texte: "Radier plat sous trame de poteaux : contrainte au sol, moments par bandes, aciers haut et bas, poinçonnement." },
  { id: "ba-portance", pret: true, titre: "Portance EC7", norme: "EN 1997-1 annexe D · NF P 94-261", texte: "Capacité portante drainée ou non drainée d'une fondation superficielle : surface effective, facteurs de forme et d'inclinaison, glissement." },
  { id: "ba-mur", pret: true, titre: "Mur de soutènement", norme: "EN 1992 · EN 1997", texte: "Poussée des terres, glissement, renversement, portance du sol et ferraillage." },
  { id: "ba-reservoir", pret: true, titre: "Réservoir cylindrique", norme: "EN 1992-3", texte: "Paroi sous pression hydrostatique : cerces par bandes avec maîtrise de la fissuration (classes d'étanchéité), moment d'encastrement en pied." },
  { id: "ba-feu", pret: true, titre: "Résistance au feu", norme: "EN 1992-1-2 §5", texte: "Méthodes tabulées : poutres et dalles (dimensions, distance a), poteaux par la méthode A ; classe R atteinte." },
  { id: "ba-fluage", pret: true, titre: "Fluage et retrait", norme: "EN 1992-1-1 §3.1.4, annexe B", texte: "Coefficient de fluage, retrait de dessiccation et endogène, module effectif, évolution dans le temps." },
  { id: "ba-ancrage", pret: true, titre: "Ancrages et recouvrements", norme: "EN 1992-1-1", texte: "Longueurs d'ancrage et de recouvrement (coefficients α1 à α6), barres droites ou courbées, mandrin de cintrage." },
  { id: "ba-enrobage", pret: true, titre: "Enrobage des armatures", norme: "EN 1992-1-1 §4.4", texte: "Enrobage nominal selon les classes d'exposition, la classe structurale (tableaux 4.3N et 4.4N), le diamètre et les tolérances." },
];

// Modules ajoutés après le découpage en rubriques
const autres = [
  { id: "soudure", titre: "Soudures d'angle", norme: "EN 1993-1-8 §4.5", texte: "Plat soudé en T par deux cordons sous effort normal, tranchant et moment : méthode directionnelle et méthode simplifiée, gorge et longueur efficace." },
  { id: "bois-poutre", titre: "Poutre, solive, panne", norme: "EN 1995-1-1", texte: "Bois massif ou lamellé-collé sur deux appuis : flexion (déviée pour une panne), déversement, cisaillement, appui, flèches instantanée et finale avec fluage." },
  { id: "bois-poteau", titre: "Poteau, arbalétrier", norme: "EN 1995-1-1", texte: "Compression avec flambement selon les deux axes, flexion composée, déversement ; combinaisons avec le kmod de chaque action." },
];

// Domaine Préfabriqué (section 10 de l'EN 1992-1-1 et Avis Techniques des fabricants)
const modulesPrefa = [
  { id: "prefa-poutrelles", titre: "Poutrelles et entrevous", norme: "EN 1992-1-1 · DTA / ATEx", texte: "Rector (valeurs du DTA par nervure), KP1 gamme GP sans étais (longueurs par cas de charge), SEAC GF 170 / 180 ou saisie libre : moments, tranchant, ELS, portées." },
  { id: "prefa-predalle", titre: "Prédalles", norme: "EN 1992-1-1 §6.1, §6.2.5, §7.4", texte: "Prédalle BA + béton coulé : flexion, tranchant, cisaillement à l'interface, élancement, files d'étais ; données SEAC des prédalles précontraintes." },
  { id: "prefa-alveolaire", titre: "Dalles alvéolées", norme: "EN 1168 · Avis Techniques", texte: "Rector VSF / SCF et KP1 DSL / DSR : poids, longueurs, prédimensionnement KP1 selon l'usage, charges roulantes par essieu." },
  { id: "prefa-poutre", titre: "Poutres précontraintes", norme: "EN 1992-1-1 §5.10, §6.1, §7.2", texte: "Pré-tension par torons (section rectangulaire, en I, en T ou porte-prédalles) : pertes, contraintes au relâchement et en service, flexion ELU, tranchant, flèche." },
  { id: "prefa-poteau", titre: "Poteaux préfabriqués", norme: "EN 1992-1-1 §5.8, §10.9.6", texte: "Poteau armé ou précontraint : flexion composée déviée avec second ordre, levage à plat, encuvement dans un fût de fondation." },
  { id: "prefa-premur", titre: "Prémurs", norme: "EN 1992-1-1 §6.2.5, §12.6.5", texte: "Murs à coffrage intégré : poussée du béton frais, raidisseurs, parois ; mur en service : compression, poussée des terres, interface." },
  { id: "prefa-appui", titre: "Appuis des éléments", norme: "EN 1992-1-1 §10.9.5", texte: "Longueur d'appui nominale a = a1 + a2 + a3 + √(Δa2² + Δa3²) des poutres, dalles et prédalles préfabriquées." },
  { id: "prefa-levage", titre: "Levage et manutention", norme: "CEN/TR 15728", texte: "Effort par ancre de levage : poids, coefficient dynamique, adhérence au moule, ancres porteuses, inclinaison des élingues ; comparaison à la CMU." },
  { id: "prefa-fabricants", titre: "Fabricants et gammes", norme: "KP1 · Rector · SEAC…", texte: "Fabricants français du préfabriqué, valeurs publiées utilisées dans les calculs et liens vers les Avis Techniques et catalogues." },
];
const modulesModelisation = [
  { id: "modele-3d", titre: "Modeleur 3D", norme: "EN 1990 · EN 1993-1-1", texte: "Grille d'axes X, Y, Z, nœuds, barres, appuis et charges à la souris ; calcul de l'ossature 3D, diagrammes, déformée, vérifications EC3 et optimisation des profilés." },
];
const tous = Object.fromEntries([...modules, ...modulesBA, ...autres, ...modulesPrefa, ...modulesModelisation].map(m => [m.id, { pret: true, ...m }]));
const choix = ids => ids.map(id => tous[id]);

// Chaque domaine (répertoire) a sa page : l'ordre des modules suit celui des onglets de la rubrique.
export const DOMAINES = [
  { id: "modelisation", titre: "Modélisation 3D", norme: "EN 1990 · Eurocode 3", chemin: "/modelisation",
    modules: choix(["modele-3d"]),
    texte: "Modeleur de structures à barres : grille d'axes, saisie à la souris, charges, calcul 3D, vérifications et optimisation des profilés." },
  { id: "actions", titre: "Actions sur les structures", norme: "Eurocodes 0 et 1", chemin: "/actions",
    modules: choix(["charges", "vent", "silo", "ba-descente"]),
    texte: "Neige et vent, coefficients de pression par zones, descente de charges des poteaux avec dégression, silos (EN 1991-4)." },
  { id: "charpente", titre: "Charpente métallique", norme: "Eurocode 3", chemin: "/calculs",
    modules: choix(["poutre", "poteau", "assemblage", "cornieres", "soudure", "pied", "pont", "portique", "treillis", "plancher", "couverture", "profils"]),
    texte: "Poutres, poteaux, assemblages boulonnés et soudés, attaches et pieds de poteaux, ponts roulants, portiques, treillis, planchers, couverture et bardage, profilés standard." },
  { id: "beton", titre: "Béton armé", norme: "Eurocode 2", chemin: "/beton",
    modules: choix(["ba-poutre", "ba-continue", "ba-te", "ba-poteau", "ba-poteau-circ", "ba-dalle", "ba-poinconnement", "ba-escalier", "ba-balcon",
      "ba-corbeau", "ba-linteau", "ba-voile", "ba-voile-ouvertures", "ba-contreventement", "ba-reservoir", "ba-feu", "ba-fluage", "ba-ancrage", "ba-enrobage"]),
    texte: "Poutres, poteaux, planchers et dalles, poinçonnement, voiles, réservoirs, feu, ancrages et enrobages." },
  { id: "geotechnique", titre: "Géotechnique et fondations", norme: "Eurocodes 7 et 2", chemin: "/fondations",
    modules: choix(["ba-semelle", "ba-excentree", "ba-circulaire", "ba-pieux", "ba-pieu", "ba-radier", "ba-portance", "ba-mur"]),
    texte: "Semelles isolées, filantes, excentrées et circulaires, pieux et semelles sur pieux, radier, portance, murs de soutènement." },
  { id: "bois", titre: "Charpente bois", norme: "Eurocode 5", chemin: "/bois",
    modules: choix(["bois-poutre", "bois-poteau"]),
    texte: "Bois massif et lamellé-collé : poutres, solives et pannes, poteaux et arbalétriers." },
  { id: "prefabrique", titre: "Préfabriqué", norme: "Eurocode 2 · Avis Techniques", chemin: "/prefabrique",
    modules: choix(["prefa-poutrelles", "prefa-predalle", "prefa-alveolaire", "prefa-poutre", "prefa-poteau", "prefa-premur", "prefa-appui", "prefa-levage", "prefa-fabricants"]),
    texte: "Planchers à poutrelles, prédalles, dalles alvéolées, poutres précontraintes, poteaux, prémurs, appuis et levage, avec les valeurs des fabricants français (KP1, Rector, SEAC)." },
  { id: "hydraulique", titre: "Hydraulique du bâtiment", norme: "NF DTU 60.11", chemin: "/hydraulique",
    modules: choix(["pluvial"]),
    texte: "Gouttières, chéneaux et descentes d'eaux pluviales." },
];

// Rubrique (chemin) de chaque module : sert à rediriger les anciens liens (/calculs#charges → /actions#charges).
export const CHEMIN_MODULE = Object.fromEntries(DOMAINES.flatMap(d => d.modules.map(m => [m.id, d.chemin])));
// Anciens identifiants de modules renommés
export const ALIAS_MODULES = { atm: "profils", "ba-prefa": "prefa-poutrelles" };
