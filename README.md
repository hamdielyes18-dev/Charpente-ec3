# Calculs charpente métallique — version Next.js

Outil d'essai, à valider avant tout usage professionnel.

- `/` : accueil. Le bandeau contient :
  - le bouton « Choisir un domaine », qui fait défiler la page par script jusqu'aux domaines (sans ancre, pour la version page unique) ;
  - une recherche instantanée parmi tous les éléments de calcul. Elle porte sur le titre, la norme, le domaine et la description, ignore les accents et se pilote au clavier : flèches, Entrée, Échap ;
  - un bouton par domaine, qui ouvre ce domaine directement (`app/AccesRapide.js`).
- `/calculs` : calculs (ouverture directe d'un onglet avec `/calculs#pont`, `#poutre`, etc.)

## Lancer

```bash
npm install
npm run dev      # développement : http://localhost:3000
npm run build    # production : génère les pages statiques
npm start
npm test         # tests des calculs (formules fermées et non-régression)
```

## Organisation

Migration vers React terminée : les six modules sont en React, le script d'origine (`public/legacy/ec3.js`) est supprimé.
Le module Silo rectangulaire a été retiré (décembre 2026) et remplacé par le module Ponts roulants.
Un nouveau module **Silos** (EN 1991-4, rubrique Actions) a été ajouté : pressions de remplissage et de vidange (Janssen), charges localisées, trémie ou fond plat, silos circulaires et rectangulaires, produits agro-alimentaires, farine, pet food et poudres (tableau E.1). Points à vérifier et cas non traités : `docs/points-a-verifier.md`.
Le modeleur 3D accepte aussi des **silos** (outil Silo) : le poids du produit (cas P) et de l'enveloppe (cas G) est transmis aux nœuds d'appui de la structure porteuse. Les silos rectangulaires peuvent avoir des **angles arrondis** (rayon saisi : aire et périmètre corrigés, EN 1991-4) et le nombre d'appuis du silo est réglable (bouton « Créer les appuis » : poteaux et anneau de poutres). Les outils Déplacer, Copier, Miroir et Rotation prennent en compte les silos (avec leur structure, ou un silo choisi seul). Un **produit personnalisé** (propriétés saisies : γ, φi, φr, K, μ, coefficients a, Cop) complète les 26 produits du tableau E.1. La **neige** (sur le toit) et le **vent** (force sur la virole et la trémie, avec moment de renversement) sont transmis aux appuis du silo dans les cas S et W. Chaque case du modeleur 3D a maintenant une aide détaillée (icône « i », survol ou clavier ; textes dans `app/modelisation/aides3d.js`).
Chaque module est séparé en deux couches :
les calculs (fonctions pures, testées, sans affichage) et l'interface React.

| Module | État | Calculs | Interface |
|---|---|---|---|
| Poutre | **Migré** | `lib/ec3/poutre.js` | `app/calculs/poutre/` |
| Poteau | **Migré** | `lib/ec3/poteau.js` | `app/calculs/poteau/` |
| Charges neige / vent | **Migré** | `lib/ec3/charges.js` | `app/actions/charges/` |
| Assemblage boulonné | **Migré** | `lib/ec3/assemblage.js` | `app/calculs/assemblage/` |
| Eaux pluviales | **Migré** | `lib/ec3/pluvial.js` | `app/hydraulique/pluvial/` |
| Ponts roulants | **Nouveau** | `lib/ec3/pontRoulant.js`, `lib/ec3/poutreContinue.js` | `app/calculs/pont/` |

- `lib/ec3/profils.js` : bibliothèque de profilés (IPE, HEA, HEB, HEM, UPN).
- `lib/ec3/commun.js` : constantes et fonctions EC3 communes (γM, courbes α, χ, χLT, inerties de torsion).
- `app/calculs/commun/Resultats.js` : affichage commun (verdict, ligne de vérification, copie de la note, champs).
- `lib/format.js` : format des nombres en français.
- `tests/` : tests `node:test`, sans dépendance.
- `app/calculs/Calculs.js` : en-tête et onglets (React).
- `next.config.mjs` : `reactStrictMode` réactivé (il était coupé pour le script d'origine).
- `app/calculs/calculs.css` : styles de la page des calculs.
- `public/assets/` : photo de structure (accueil) et logo.

## Interface : fond animé et vues 3D

- **Fond animé** (`app/Fond.js`) : papier de plan bleu nuit dont la grille défile, grue à tour qui pivote et lève sa charge, treillis qui se dessine. Commun à l'accueil et aux six rubriques, décoratif (`aria-hidden`), masqué à l'impression.
- **Mise en page des rubriques** (`app/calculs/commun/Rubrique.js`, styles dans `app/calculs/calculs.css`) :
  - rail d'icônes des six rubriques à gauche (barre en haut sur téléphone) ;
  - en-tête avec fil d'Ariane, titre du module et onglets en pastilles ;
  - bandeau de présentation avec la vue 3D ;
  - formulaires et résultats sur un plateau clair.
- **Vues 3D** (`app/Vue3D.js`) : une scène par module (44), dessinée en CSS 3D, sans bibliothèque. Exemples :
  - poutre en I sur appuis et poteau sur platine ;
  - portique de hangar avec pannes, pont roulant qui se déplace ;
  - treillis ;
  - poutre et poteau BA avec armatures et cadres ;
  - dalle sur poteaux, semelle, semelle sur pieux, pieu dans le sol ;
  - mur de soutènement, réservoir ;
  - pannes bois sur arbalétriers ;
  - bâtiment sous vent, neige ou pluie.
  Charges, vent, neige, pluie et poussée des terres sont animés en surimpression.
- **Vues reliées aux saisies** : chaque module publie ses dimensions et choix principaux (`useVue3D` dans `app/vue3d-donnees.js`), la vue 3D les lit et redessine la scène.
  - Scène construite en mètres à l'échelle réelle, puis mise à l'échelle du cadre (encombrement calculé, scène recentrée).
  - Exemples : profilé choisi (hauteur, largeur, épaisseurs ; IPE, HE, UPN, tubes), portée et appuis, nombre de boulons, de tiges, de pieux, de travées, de niveaux, d'ouvertures et de voiles ; dimensions de semelle calculées (A, B, h) ; l<sub>bd</sub> et c<sub>nom</sub> calculés.
  - Une légende rappelle les cotes affichées (indices en `<sub>`).
  - Les très petites pièces (armatures, soudures) gardent une épaisseur minimale à l'écran : elles ne sont pas à l'échelle. Le nombre et l'espacement des cadres et des barres sont indicatifs.
- **Moins d'animations** : quand le système le demande (`prefers-reduced-motion`), le fond, la caméra 3D et les effets s'arrêtent, et le décor reste fixe.

## Assistant Eurocodes (chatbot)

Bouton « Assistant Eurocodes » en bas à droite, sur l'accueil et dans toutes les rubriques. Il répond à toute question de calcul ou de conception :
- il cite la norme, l'article, l'équation ou le tableau, et l'annexe nationale française ;
- pour un calcul, il donne les hypothèses, les formules, l'application numérique pas à pas, le taux de travail et la conclusion ;
- il renvoie vers le module de l'application qui traite la question.

Le module ouvert est transmis comme contexte. Les références incertaines sont marquées « À vérifier ». BAEL, CM66 et NV65 sont écartés au profit des Eurocodes.

- **Consigne** : `lib/assistant/consigne.js`, commune aux deux voies d'accès.
- **Site Next.js / Vercel** : route `app/api/assistant/route.js`.
  - Modèle `claude-opus-5-5`, effort `high`, réponse en flux.
  - Consigne mise en cache ; repli serveur en cas de refus (`fallbacks: "default"`).
  - **À configurer** : variable d'environnement `ANTHROPIC_API_KEY` dans les réglages du projet Vercel (Settings › Environment Variables), puis redéploiement. Sans clé, l'assistant affiche « L'assistant n'est pas configuré sur ce serveur ». La clé est créée sur console.anthropic.com et l'usage est facturé sur ce compte.
- **Page publiée sur claude.ai** : capacité `sample` de la page (Claude est appelé depuis le compte claude.ai de la personne qui consulte, sans clé).
- **Interface** : `app/Assistant.js`. Mise en forme Markdown sans HTML brut : indices M_{Ed} et exposants x^{2} affichés en indice et exposant, tableaux et blocs de calcul.
  - Historique limité à 16 messages ; question limitée à 6 000 caractères.

## Module Charges neige / vent

Migré sans changement de formule ni de valeur : les cinq résultats (s, qb, ce(z), qp, w) sont identiques à ceux du script
d'origine sur cinq jeux de données (`tests/charges.test.js`). Le détail des calculs affiche en plus z0, zmin et kr, et signale
quand z est remplacé par zmin. La recherche par code postal donne maintenant le département, sa zone de neige et sa région de vent (`lib/ec3/zonesClimat.js`, tableaux par département) ; un département partagé entre plusieurs zones prend par défaut la zone la plus défavorable, à corriger à la commune. La liste officielle par communes (amendement A2) n'est pas disponible gratuitement : la commune est identifiée (code INSEE) mais la zone d'un département partagé se choisit à la main. Le bouton « Localiser » du modeleur (`lib/ec3/geoSite.js`) interroge geo.api.gouv.fr (communes du code postal), l'IGN puis Open-Meteo (altitude du centre de la commune) et suggère la catégorie de terrain d'après la densité de population ; il demande une connexion et tout reste modifiable. Le code postal est aussi saisi dans « Données du projet » du modeleur 3D, qui en déduit la neige et le vent des silos et du générateur d'ossature.

## Module Assemblage boulonné

Migré sans changement de formule ni de valeur : résistances F_v,Rd, F_b,Rd, F_t,Rd et les quatre taux identiques à ceux du
script d'origine sur quatre jeux de données (`tests/assemblage.test.js`), et contrôlées sur les valeurs usuelles des
tableaux de boulons (M16 8.8 : 60,3 kN par plan ; M20 8.8 : 94,1 kN par plan, 141,1 kN en traction). Le détail affiche en
plus les termes du minimum de α_b. Ajouts (tableaux 3.3 et 3.4) : pince transversale e2 (k1 = min(2,8e2/d0 − 1,7 ; 2,5)),
entraxe p1 (α_d = p1/3d0 − 1/4 des boulons intérieurs), le plus défavorable appliqué à tous les boulons ; pinces minimales
e1, e2 ≥ 1,2d0 et p1 ≥ 2,2d0 ; poinçonnement B_p,Rd = 0,6π·d_m·t·f_u/γ_M2 lorsque N_Ed > 0. Sans e2 ni p1, les résultats
d'origine sont inchangés. Limites : catégorie A seulement, trou normal d0 = d + 2 mm, section nette, cisaillement de bloc et
effet de levier non traités.

## Rubrique Modélisation 3D (`/modelisation`)

Modeleur de structures à barres (`app/modelisation/Modeleur3D.js`, calculs dans `lib/modele3d/`, tests dans `tests/modele3d.test.js`) :

- **Saisie libre** : le modeleur démarre sur une grille d'axes vide ; appliquer la grille ne crée aucun élément. On choisit un type d'élément dans le ruban (Poteau, Poutre, Solive, Panne, Lisse de bardage, Arbalétrier, Contreventement, Barre de treillis, Autre barre) ou par la commande du même nom, puis on dessine sur la grille. Chaque type apporte son profilé par défaut, ses liaisons (solives, pannes, lisses, contreventements et treillis articulés aux deux extrémités), son orientation (lisses tournées de 90°) et sa limite de flèche (`ELEMENTS` dans `modele.js`). Un poteau se pose d'un clic au niveau voulu (il descend au niveau inférieur). Le générateur d'ossature et le modèle d'exemple restent disponibles en option.
- **Grille d'axes** X, Y, Z saisie par travées (« 6 6 2*5 »), axes repérés A, B, C… et 1, 2, 3…, niveaux en cotes ; niveau de travail pour l'accrochage.
- **Interface de travail** (organisation des logiciels de calcul de structures, rendu modernisé, sans en reprendre l'identité) : barre supérieure (projet, annuler / rétablir, stations Structure, Charges, Calcul, Résultats, Projet, recherche de commandes au clavier — Espace puis le nom —, cas actif, Calculer, Optimiser, plein écran) ; **panneau de saisie** à gauche par catégories (grilles et niveaux, éléments 1D, éléments 2D, appuis, charges, calcul, résultats, projet) avec filtre et raccourcis (Ctrl+G grille, Ctrl+B barre, Maj+B poutre, Ctrl+Maj+B poteau, Ctrl+T dalle, Ctrl+Entrée calcul) ; propriétés à droite, avec les données du projet quand rien n'est choisi ; outils de saisie et de vue flottants sur la vue ; ligne de commande (coordonnées « x ; y ; z » ou relatives « @dx ; dy ; dz », noms d'éléments) avec journal.
- **Vue 3D WebGL** (`moteur3d.js`, three.js) : profilés extrudés à leur forme réelle (rendu volumique ou filaire), ombres portées, cube de navigation cliquable (faces, vue 3D), orbite au clic droit, déplacement au clic milieu, zoom à la molette vers le curseur ; sélection au clic, par fenêtre (glisser de gauche à droite) ou par capture (de droite à gauche), Ctrl ou Maj pour ajouter ; outils Barre, Nœud, Appui, Charge, Supprimer ; annuler / rétablir (Ctrl+Z / Ctrl+Y) ; plein écran ; génération d'une ossature (poteaux, poutres X et Y, charges de plancher, neige, vent) ; enregistrement JSON et sauvegarde dans le navigateur.
- **Accrochage** (barre d'état sous la ligne de commande, ou panneau « Modification et accrochage ») :
  - points accrochés : nœuds, points de la grille, milieux, tiers et quarts de barre, intersections de barres, point quelconque sur une barre (arrondi au centimètre) ;
  - chaque type se coche ou se décoche ; F3 active ou coupe tout l'accrochage ;
  - mode orthogonal (F8) : à partir du point de départ, le point est ramené parallèle à X, Y ou Z ;
  - l'info-bulle indique le type de point accroché.
- **Modification** (`lib/modele3d/edition.js`, testé) : barre d'outils verticale, catégorie « Modification » et ligne de commande. Les outils agissent sur la sélection : clic, Ctrl + clic, fenêtre ou capture, Ctrl+A pour tout sélectionner.
  - **Déplacer** (Ctrl+M) et **Copier** (Ctrl+D, n copies) : point de base puis destination, avec aperçu orange des barres déplacées, ou vecteur « @dx ; dy ; dz » ;
  - **Miroir** : ligne de symétrie en deux points (plan vertical ; deux points à la verticale donnent un plan horizontal), avec ou sans conservation de l'original ;
  - **Rotation** : angle, axe parallèle à X, Y ou Z, et copies polaires ;
  - **Prolonger** une barre jusqu'à la droite d'une autre barre ;
  - **Fusionner** les nœuds confondus ;
  - **Inverser** le sens des barres (rotules échangées).

  Ce qui suit la transformation :
  - les nœuds intermédiaires des barres ;
  - les panneaux de charge dont les sommets sont sur les nœuds traités ;
  - pour une copie : les charges réparties des barres copiées, les appuis de tous les nœuds copiés, et les forces des nœuds sélectionnés eux-mêmes.

  Après un déplacement, les nœuds confondus sont fusionnés.
- **Nœuds sur les barres sans les couper** : accrochage au milieu, aux tiers et aux quarts des barres ; « Diviser en n parties » ajoute des nœuds intermédiaires. Une barre qui se raccorde sur un nœud d'une autre barre la relie sans la couper : la barre reste un seul élément (sélection, propriétés, longueur de flambement, vérification) et le calcul la découpe en interne (`troncons`, `etatEn`) ; la flèche est mesurée par rapport à la corde de la barre entière. « Scinder aux nœuds » la coupe réellement si on le souhaite (`decouperBarres`).
- **Sections** : tous les profilés de la bibliothèque (IPE, HEA, HEB, HEM, UPN), les tubes ronds, carrés et rectangulaires, et les autres profilés du fichier standard (`sectionsAutres.js`) : cornières à ailes égales, plats, ronds et carrés pleins, ébauches ; ces dernières sont vérifiées en élastique (section, tranchant, flambement sur l'axe faible, cornières sur l'axe v), sans déversement.
- **Panneaux de charge** (`panneaux.js`) : dalles, couvertures et bardages sans rigidité, définis par deux coins opposés (rectangle horizontal ou vertical), trois sommets (rampant) ou sur tout un niveau. Charges par cas en kN/m² (gravité, normale au panneau, ±X, ±Y, ±Z ; neige par m² de projection horizontale). Sens porteur modifiable (arête 1, arête 2 ou deux directions à parts égales) : la charge va aux barres du plan parallèles aux lignes d'appui, par largeurs d'influence (milieu à milieu, rives reprises par la ligne la plus proche) ; bilan vérifié (charge reprise = charge appliquée). Les charges obtenues s'affichent sur les barres et entrent dans le calcul.
- **Propriétés** : profilés IPE, HEA, HEB, HEM, UPN, tubes ronds, carrés et rectangulaires, ou section rectangulaire ; aciers S235 à S355, béton C25/30 et C30/37, bois C24 et GL24h ; rotation β ; rotules d'extrémité ; longueurs de flambement et de déversement ; semelle maintenue.
- **Calcul** (`solveur.js`) : méthode des déplacements en 3D (12 ddl par barre), condensation des rotules, résolution de Cholesky en bande, détection des mécanismes ; charges réparties (repère global ou local) et nodales ; poids propre.
- **Combinaisons** (`modele.js`) : cas G, Q, S, W ; ELU 6.10 (chaque variable dominante, 1,0 G + 1,5 W) et ELS caractéristiques.
- **Résultats** : déformée, diagrammes N, Vz, My, Mz, taux colorés, réactions, détail par barre ; vérifications EN 1993-1-1 (section §6.2.1(7), tranchant, flambement, déversement, interaction annexe B) et flèches L/… ou déplacements H/….
- **Optimisation** : par groupe de barres, plus léger profilé de la même famille respectant le taux visé et les flèches, avec recalcul jusqu'à stabilité.

## Rubrique Préfabriqué (`/prefabrique`)

Domaine indépendant (EN 1992-1-1 section 10 et Avis Techniques des fabricants), calculs dans `lib/prefa/`, tests dans `tests/prefa-couverture.test.js` et `tests/prefabrique.test.js`.

- **Poutrelles et entrevous** (`planchers.js`, `gammes.js`) : Rector — valeurs d'utilisation par nervure du DTA n° 3.1/21-1049 (V2) pour 22 montages ; à la portée limite du DTA le moment ELU calculé atteint 0,996 à 1,010 de M<sub>Rd,u</sub> quand il gouverne (test). KP1 — gamme GP sans étais : longueurs maximales par cas de charge publiées (EcoVS 16+5, Milliwatt Isoleader 13+3+4, IsoGP 18+5 ; brochure GP, ATEx n° 2939). SEAC — portées maximales GF 170 / GF 180 (simple ou jumelé, avec ou sans étais) ; plancher à entrevous polystyrène (Avis Technique n° 3/87 152). Saisie libre pour les autres fabricants.
- **Prédalles** : prédalle BA + béton coulé (flexion, A<sub>s,min</sub>, tranchant, interface §6.2.5, élancement, files d'étais) ; données des prédalles précontraintes SEAC (6 à 9 cm, 2,40 m, Avis Technique n° 3/87 143).
- **Dalles alvéolées** : Rector VSF / SCF (poids + clavetage, longueurs) ; KP1 DSL / DSR : prédimensionnement de l'épaisseur selon l'usage (H, D1/D2, E1, F, B) et la portée (6 à 18 m), charges roulantes par essieu (ATEx de cas A n° 3552 (V1)). Seule la valeur utile au projet est affichée.
- **Poutres précontraintes** (`poutrePrecontrainte.js`) : pré-tension par torons T93 à T157 (Y1860S7, classe 2), section rectangulaire, en I, en T ou en T renversé (porte-prédalles) ; tensions limites (§5.10.2.1, §5.10.3), pertes instantanées et différées (éq. 5.46, fluage et retrait de l'annexe B), longueur de transmission (§8.10.2.2), contraintes au relâchement à mi-travée et aux abouts (torons gainés), contraintes en service (§7.2, tableau 7.1N), flexion ELU par compatibilité des déformations, tranchant et flèche.
- **Poteaux préfabriqués** (`poteauPrefa.js`) : poteau armé ou précontraint par torons centrés, flexion composée déviée avec second ordre (module poteau BA, précontrainte ajoutée comme compression), levage à plat à 0,207·L, encuvement dans un fût lisse (§10.9.6.3).
- **Prémurs** (`premur.js`) : poussée du béton frais, traction des raidisseurs (diagonales), flexion des parois ; mur en service : compression (§12.6.5.2), poussée des terres (flexion, tranchant), interface paroi / béton coulé.
- **Appuis** (`appui.js`) : longueur d'appui nominale §10.9.5.2, tableaux 10.2 à 10.5.
- **Levage** (`levage.js`) : effort par ancre (poids, coefficient dynamique, adhérence au moule, ancres porteuses, angle des élingues) comparé à la CMU ; démarche du CEN/TR 15728.
- **Fabricants et gammes** : KP1, Rector, SEAC, Soprel, Strudal, Elidal, avec liens vers les documents. L'ancien lien `/beton#ba-prefa` redirige vers `/prefabrique#prefa-poutrelles`.

## Module Couverture et bardage (`lib/ec3/couverture.js`, `lib/ec3/fournisseursCouverture.js`)

- Bac acier (EN 1993-1-3) sur 1 à 4 travées et plus : moments en travée et sur appui, réaction sur appui intermédiaire, interaction moment – réaction (éq. 6.28c), arrachement des fixations, flèche ; résistances M<sub>Rd</sub>, R<sub>w,Rd</sub>, I<sub>eff</sub> de la fiche du profil.
- Panneau sandwich (EN 14509) : comparaison aux charges admissibles du tableau du fabricant (ELS ou ELU).
- Couverture : 1,35G + 1,5S et 1,0G − 1,5W ; bardage : ±1,5W. Charge transmise à la panne ou à la lisse.
- Bibliothèque : ArcelorMittal Construction France (Arval), Joris Ide, Bacacier et Isocab (Kingspan) ; distributeurs (BigMat, Brico Dépôt, Castorama, Leroy Merlin / Yousteel, Hellopro) ; textes de référence.

## Module Eaux pluviales

Migré sans changement de tableau ni de méthode : sections, diamètres et verdicts identiques à ceux du script d'origine sur
sept jeux de données (`tests/pluvial.test.js`), dont les cas limites (diamètre minimal imposé, pente hors tableau, surface hors
tableau). Ajouts d'affichage : avertissement quand la pente est inférieure à 1 mm/m (la colonne 1 mm/m est alors retenue, ce
qui sous-estime la section), et mention du diamètre lu dans le tableau quand le diamètre minimal saisi l'emporte.

Point à vérifier : les listes du tableau 3 (revêtement d'étanchéité) commencent à 170 mm. Pour une petite toiture-terrasse,
le module retient donc 170 mm même quand un diamètre plus faible suffirait au sens du tableau 2.

## Module Ponts roulants

Pont posé (galets sur rail, semelle supérieure) ou suspendu (galets sur l'aile inférieure), poutre de roulement continue
de 1 à 6 travées égales. Formules et tableaux lus dans les textes de l'EN 1991-3:2006 et de l'EN 1993-6:2007.

Actions (EN 1991-3) : charges de galets du pont chargé et à vide (figure 2.1), φ1 = 1,1, φ2 (tableau 2.5), φ4 = 1, φ5 saisi ;
effort d'entraînement K, efforts H_L et H_T (§2.7.2, 2.7.3) ; mise en crabe : angle α (tableau 2.7), f, distance h et
facteurs λ (tableaux 2.8 et 2.9) pour IFF, CFF, IFM, CFM. Groupes de charges 1 et 5 (tableau 2.2), γ_Q = 1,35 (tableau A.1).

Analyse : équation des trois moments, convoi de deux galets déplacé sur toute la poutre (`lib/ec3/poutreContinue.js`),
enveloppes des moments, efforts tranchants, flèches et réactions.

Vérifications (EN 1993-6) : contraintes normales en flexion déviée, effort tranchant, contrainte de comparaison
âme-semelle, déversement par la semelle comprimée + 1/5 de l'âme (§6.3.2.3), âme sous galet (§6.5 → EN 1993-1-5 §6 et
§7.2, ℓ_eff du tableau 5.1), aile inférieure des ponts suspendus (§6.7, tableau 6.2), réversibilité (§7.5, contraintes
locales §5.7 et tableau 5.2), flèches δ_z (sans coefficient dynamique) et δ_y (tableaux 7.1 et 7.2), §7.4 et §7.6.

Tests : `tests/poutreContinue.test.js` (formules fermées des formulaires) et `tests/pontRoulant.test.js` (actions
recalculées à la main, équilibre S = ΣH_S,T pour les quatre systèmes, tableau 5.2 contrôlé sur le tableau 5.3,
résistance de l'âme, bornes du moment en isostatique).

Points à vérifier :
- méthode de déversement du §6.3.2.3 (écrite pour une poutre isostatique) appliquée à la poutre continue, interaction de
  l'éq. (6.62) avec k_zz de l'annexe B et C_mz = 1 ; méthode de l'annexe A non traitée ;
- torsion (excentrement e_y = 0,25·b_r et bras h_r des efforts horizontaux) reprise par un couple de semelles, sans
  rigidité de Saint-Venant : prudent, et souvent dimensionnant ;
- organes de guidage au droit de la paire de galets avant ; pont suspendu : deux galets par position, un de chaque côté
  de l'âme ;
- tableau 5.2 : à μ = 0,15, c_y1 = 0,76 alors que le tableau 5.3 donne 0,6 (écart propre à la norme ; le tableau 5.2 est retenu) ;
- rail profilé : inertie et hauteur du rail usé à saisir (pas de catalogue de rails dans l'outil).

Non traités : fatigue (§9), plusieurs ponts, charges d'essai, tampons, basculement, vent, raidisseurs, voilement par
cisaillement, assemblages et fixations du rail, écart de flèche entre poutres, galets près d'une extrémité (tableau 6.2 a, c, d).

## Rubrique Béton armé (`/beton`)

Validation croisée avec les exemples des programmes EGF BTP : `docs/validation-egf.md` et
`tests/validation-egf.test.js` (écarts expliqués, corrections apportées).

Eurocode 2 (NF EN 1992-1-1) et annexe nationale française : γ_c = 1,50, γ_s = 1,15, α_cc = 1. Calculs dans `lib/ba/`
(matériaux, section rectangulaire, poutre), interface dans `app/beton/`. Mise en page commune aux deux rubriques :
`app/calculs/commun/Rubrique.js`. Modules livrés un par un ; les six éléments de la photo sont livrés
(poutre, poteau, dalle, voile, fondations, mur de soutènement) ; un module futur s'ajoute avec `pret: false` dans
`app/domaines-data.js` (affiché « en préparation », sans lien) puis `pret: true` et une entrée dans `ONGLETS_BA`.

### Module Descente de charges (`lib/ba/descente.js`)

- Poteau d'un bâtiment, niveau par niveau du haut vers le bas : dalle (aire tributaire l_x × l_y × e), retombées de
  poutres b·(h − e)·L, poteau b·h·(H − e) ; g' (revêtements, cloisons fixes), q (exploitation), q' (cloisons mobiles).
- Coefficient de continuité k sur les charges du plancher, pas sur le poteau : réactions élastiques de poutres à travées égales sous charge uniforme (1 ; 1,10 et 1,143 au premier appui intérieur pour 3 et 4 travées ; 1,25 à l'appui central de 2 travées), calculées par l'équation des trois moments (`reactionContinue`).
- Dégression verticale (EN 1991-1-1 §6.3.1.2(11)) sur les catégories A à D : α_n = (2 + (n − 2)·0,7)/n, ou
  0,5 + 1,36/n (annexe nationale, à vérifier), ou coefficient saisi par niveau, ou aucune.
- N_Ed = 1,35ΣG + 1,5ΣQ, N_ser = ΣG + ΣQ et σ = N_Ed/(b·h) au pied du poteau de chaque niveau.
- Tests (`tests/ba-descente.test.js`) et exemple EGF 170 reproduit sur les 8 niveaux (`tests/validation-egf.test.js`).

**À vérifier (descente) :** expression de la dégression de l'AN française ; aires tributaires ; ni neige, ni vent, ni
séisme ; réduction α_A des planchers non appliquée.

### Module Poutre (`lib/ba/poutre.js`)

- Efforts : mêmes lignes d'influence que la poutre métallique, appuis au choix aux deux extrémités (clic sur le schéma),
  poids propre ajouté (25 kN/m³), charges ponctuelles ; ELU 1,35G + 1,5Q, ELS caractéristique et quasi permanent (ψ₂).
- Flexion ELU : diagramme rectangulaire (λ = 0,8, η = 1), μ_lim = 0,372 (palier des aciers atteint), aciers comprimés
  au-delà ; A_s,min (§9.2.1.1) ; nombre de barres du diamètre choisi ; moment résistant recalculé par équilibre.
- Effort tranchant : V_Rd,c (6.2) avec v_min de l'AN française pour les poutres, bielles d'inclinaison variable
  (cot θ ≤ 2,5), A_sw/s, ρ_w,min, s ≤ 0,75d ; espacement retenu arrondi à 5 mm.
- ELS : contraintes (α_e = 15), 0,45f_ck en quasi permanent, 0,6f_ck en caractéristique pour XD, XS, XF, 0,8f_yk pour
  les aciers ; ouverture des fissures (§7.3.4) contre w_max du tableau 7.1NF ; flèche par intégration des courbures
  (§7.4.3, ζ, β = 0,5, E_c,eff = E_cm/(1 + φ)).
- Tests (`tests/ba-poutre.test.js`) : calculs à la main (μ, α, z, A_s ≈ 834 mm² pour M = 150 kN·m, b = 300, d = 450,
  C25/30), équilibre des sections, V_Rd,c, w_k, flèches 5qL⁴/384EI, qL⁴/384EI, qL⁴/8EI, moments ±pL²/12 et pL²/24.

### Module Poutre continue (`lib/ba/poutreContinue.js`)

- 2 à 8 travées de portées quelconques, section rectangulaire constante, extrémités sur appuis simples ;
  l_eff = l_n + 2·min(h/2 ; t/2) (§5.3.2.2).
- Équation des trois moments ; 1,35G sur toutes les travées et 1,5Q sur chacune des 2^N combinaisons de travées chargées ;
  maximum exact en travée (sommet de la parabole).
- Redistribution (§5.5) : moments sur appuis × δ dans tous les cas, travées recalculées par équilibre ;
  δ ≥ 0,44 + 1,25·x_u/d et ≥ 0,7 ; portées adjacentes dans un rapport de 0,5 à 2.
- Moment de calcul au nu des appuis monolithiques (≥ 0,65 M d'encastrement) ou écrêtement F·t/8 ; 0,15 M travée sur les rives.
- Aciers (§6.1, A_s,min), cadres au nu (§6.2.3), contraintes ELS caractéristiques (élastique, non redistribué),
  flèche par l'élancement limite (K = 1,3 / 1,5).
- Tests : `tests/ba-poutre-continue.test.js` (coefficients classiques des trois travées) ; EGF 183 dans `tests/validation-egf.test.js`.
- **À vérifier :** δ appliqué à tous les cas ; tranchant pris au nu (pas à d) ; épure d'arrêt des barres, ancrages,
  fissuration et flèche calculée non traités ; pas d'extrémité encastrée ni de console.

### Module Section en Té (`lib/ba/sectionTe.js`)

- Largeur participante (§5.3.2.1) : b_eff,i = 0,2·b_i + 0,1·l_0 ≤ 0,2·l_0 et ≤ b_i ; l_0 = L, 0,85 L ou 0,70 L (figure 5.2), ou b_eff saisie.
- Flexion ELU : M_Tu = b_eff·h_f·f_cd·(d − h_f/2) ; table seule comprimée → section b_eff ; sinon débords
  F_1 = (b_eff − b_w)·h_f·f_cd et âme b_w (aciers comprimés si μ > μ_lim) ; moment négatif : section b_w.
- Effort tranchant dans l'âme (§6.2.2, §6.2.3) ; jonction table – âme (§6.2.4) ; reprise de bétonnage (§6.2.5).
- Tests : `tests/ba-section-te.test.js` (équilibre des efforts et des moments) ; EGF 128 dans `tests/validation-egf.test.js`.
- **À vérifier :** ΔF_d/Δx pris égal à (V_Ed/z) × part du plus grand débord (dérivée locale, côté sécurité) ; k = 0,4 ;
  cumul avec la flexion transversale de la table non vérifié ; c = 0,025 pour une surface très lisse (EGF : 0,10) ;
  A_s,min sur appui avec b_eff (prudent) ; un seul lit d'aciers supposé.

### Module Poteau (`lib/ba/poteau.js`)

- Section rectangulaire b × h, N_Ed et moments du premier ordre en tête et en pied autour de y et z ; appuis du poteau
  isolé (mêmes symboles cliquables que la charpente) → l0 = K·L.
- Élancement λ, λ_lim = 20·A·B·C/√n (A = 1/(1 + 0,2φ_ef), B = √(1 + 2ω), C = 1,7 − r_m ou 0,7 si nœuds déplaçables) ; imperfection
  l0/400 ; excentricité minimale max(h/30 ; 20 mm) ; second ordre par la courbure nominale (K_r, K_φ, c = 10) ;
  moment équivalent M0e.
- Résistance : domaine d'interaction N–M par compatibilité des déformations (diagramme rectangulaire, pivot ε_c3 en
  compression centrée, béton déplacé déduit) ; flexion déviée éq. (5.39).
- Ferraillage : disposition symétrique la plus légère (barres sur les quatre faces) respectant A_s,min, A_s,max et
  l'espacement libre ; cadres φ_t ≥ max(6 ; φ_l/4), s ≤ min(20φ_l ; b ; 400 mm), × 0,6 près des planchers.
- Tests (`tests/ba-poteau.test.js`) : N_Rd centré, M_Rd à N = 0 identique à la poutre, point du domaine à la main,
  λ_lim, M2 et M0e à la main, exposant a, excentricité minimale.

### Module Poteau circulaire (`lib/ba/poteauCirculaire.js`)

- Section circulaire, diagramme parabole-rectangle (n = 2, ε_c2 = 2 ‰, ε_cu2 = 3,5 ‰) intégré par changement de
  variable angulaire (Simpson), acier à palier horizontal, béton déplacé déduit ; deux orientations des barres, la plus
  défavorable retenue.
- Second ordre par la courbure nominale : i = D/4, d = D/2 + r_s/√2, λ_lim avec A et B calculés ; e_i = l0/400,
  e_0 = max(D/30 ; 20 mm). Recherche du nombre de barres (≥ 6) ; A_s,min, A_s,max, espacement, cerces (§9.5.3).
- Tests (`tests/ba-poteau-circulaire.test.js`) ; diagramme d'interaction EGF 137 retrouvé à moins de 1,3 %.

**À vérifier (poteau circulaire) :** φ_ef ; longueur efficace ; la méthode générale (EGF 196, §5.8.6, avec
e_i = 20 mm ajouté) donne N_Rd = 963 kN contre 1 070 kN par la courbure nominale sur le même poteau ; frettage non pris
en compte.

### Module Planchers et dalles (`lib/ba/dalle.js`)

- Dalle pleine rectangulaire sous charge uniforme (g, q, poids propre 25 kN/m³), ELU 1,35G + 1,5Q. Chaque rive est
  « appui simple » ou « continue/encastrée » (liste ou clic sur la vue en plan). La plus petite portée devient l_x.
- α = l_x/l_y < 0,4 (ou case cochée) : un seul sens, M0 = p·l_x²/8. Sinon deux sens : moments de la plaque de Navier
  appuyée sur ses quatre bords (série double, ν = 0 à l'ELU ; contrôlée contre les tables de Timoshenko).
- Continuité par la méthode forfaitaire : M_appui = 0,5·M0 sur rive continue, M_travée = min(M0 ; 1,25M0 − (Mw + Me)/2) ;
  M_t,y ≥ M_t,x/4 ; chapeaux ≥ 15 % du moment de travée sur appui simple (§9.3.1.2).
- Aciers par mètre : A_s,min, aciers de répartition ≥ 20 % (§9.3.1.1(2)), espacements ≤ min(3h ; 400) et
  min(3,5h ; 450) ; d_y = d_x − φ (second lit).
- Effort tranchant sans armatures (6.2) avec v_min = 0,34/γ_c·√f_ck (AN française, dalles) ; flèche par l'élancement
  limite (7.16) avec K = 1 ; 1,3 ; 1,5 et le facteur 500/f_yk·A_s,prov/A_s,req ≤ 1,5. **Choix prudent :** ρ est pris au
  moins égal à ρ0 = √f_ck·10⁻³, car (7.16a) donne des élancements irréalistes (> 100) pour les dalles peu armées. Portée > 7 m : facteur 7/l_x appliqué (§7.4.2(2)), même sans cloisons fragiles.
- Poinçonnement (§6.4) sous une charge localisée intérieure : calculé par `calculerPoinconnement` (même code que le
  module Poinçonnement), aciers inférieurs de travée, β saisi ; au nu v_Rd,max = 0,4·ν·f_cd par défaut (0,5 en option),
  comme le module Poinçonnement.
- Plancher à corps creux : épaisseur indicative l/22,5 seulement (poutrelles sous avis technique, non calculées).
- Tests (`tests/ba-dalle.test.js`) : tables de Timoshenko (carré 0,0479qa², b/a = 2 : 0,1017 et 0,0464), limite de la
  poutre-bande qa²/8 et 5qa⁴/384D, méthode forfaitaire, (7.16a/b), dalle d'un sens à la main, échange des portées,
  poinçonnement à la main.

**À vérifier (dalle) :** moments de deux sens simplifiés (Navier + forfaitaire ; dalles d'angle, tables de plaques élastiques §5.4 ou éléments
finis peuvent différer) ; condition q ≤ max(2g ; 5 kN/m²) ; fissuration non calculée (dispense §7.3.3 pour h ≤ 200 mm) ;
poinçonnement sans armatures et sans trémies (module Poinçonnement pour ces cas) ; pas d'arrêts de barres ni d'ancrages.

### Module Poinçonnement (`lib/ba/poinconnement.js`)

- Poteau rectangulaire (intérieur, de rive, d'angle ; bord libre au nu) ou circulaire intérieur ; contours tracés
  à la distance a du nu, longueur intégrée numériquement ; trémie à moins de 6d : partie masquée par les demi-droites
  tangentes issues du centre (§6.4.2(3)), déduite de u_0, u_1 et u_out.
- β forfaitaire (1,15 / 1,4 / 1,5), saisi, ou calculé (6.39, tableau 6.1 ; 6.42 pour un poteau circulaire).
- v_Rd,c (6.47) avec v_min = 0,035k^1,5√f_ck et k1·σ_cp ; au nu v_Rd,max = 0,4νf_cd (A1:2014, ou 0,5) ;
  armatures (6.52), f_ywd,ef = 250 + 0,25d ; u_out,ef (6.54) ; k_max = 1,5 par défaut (2,5 en option) ; s_r = 0,75d, premier cours à 0,5d ;
  s_t ≤ 1,5d sur u_1 ; A_sw,min (9.11). Charge répartie facultative déduite à l'intérieur des contours.
- Tests : `tests/ba-poinconnement.test.js` ; EGF 104, 105 et 146 dans `tests/validation-egf.test.js`.
- **À vérifier :** l'AN française renvoie à la valeur recommandée de v_Rd,max, soit 0,4νf_cd depuis A1:2014 ;
  k_max = 2,5 est donné par une compilation non officielle de l'AN 2016, non confirmée : 1,5 est conservé par défaut ; contour réduit u_1* des poteaux de rive
  non utilisé ; EGF place les armatures sur des cercles centrés (u_out ≈ cercle), nous suivons le contour réel.

### Module Fondations (`lib/ba/semelle.js`)

- Semelle isolée sous poteau a × b ou semelle filante sous mur (par mètre) ; charges G, Q non pondérées et moment
  dans le sens A ; poids de la semelle (25 kN/m³) et des terres au-dessus (γ, profondeur d'assise D) ajoutés.
- Dimensions : plus petite semelle (pas de 5 cm, homothétique au poteau) telle que q = N/((A − 2e)·B) ≤ σ_adm à l'ELS
  (Meyerhof) et e ≤ A/6 ; ou dimensions imposées. Hauteur de semelle rigide : d ≥ max(A − a ; B − b)/4, h multiple
  de 50 mm, ≥ 200 mm.
- Aciers (ELU 1,35G + 1,5Q) : méthode des bielles N·(A − a)/(8·d·f_yd), majorée par (1 + 3e/A) si e ≤ A/6 ; méthode des
  moments au-delà (M1 = (4A + 0,3a − 9e)·((A/2 − 0,35a)/(A/2 − e))²·N/27) ; minimum max(0,26f_ctm/f_yk ; 0,0013)·b·d ;
  espacement ≤ 250 mm (choix constructif) ; filante : répartition A_s·A/4.
- Poinçonnement EC2 §6.4.4(2) : contours à a ≤ 2d du nu, effort réduit de la réaction du sol intérieure,
  v_Rd = v_Rd,c·2d/a, contour le plus défavorable retenu. Filante : effort tranchant par mètre à d du nu du mur
  (réaction nette sous N_Ed, trapèze selon e), v_min = 0,035k^1,5·√f_ck (choix prudent). Ancrage : l_b,rqd = φ/4·f_yd/f_bd, crochets si l_b > A/4.
- Tests (`tests/ba-semelle.test.js`) : bielles et majoration, M1 à la main, f_bd et l_b, dimension minimale (5 cm de
  moins ne suffit pas), Meyerhof, poinçonnement à la main, semelle filante.

**À vérifier (fondations) :** σ_adm issue d'une étude géotechnique ; pas de portance ELU EN 1997-1 (facteurs R), ni
tassements, ni glissement ; méthode des bielles et tirants (EC2 §5.6.4) et tirant de l'EC2 §9.8.2.2 pour e > B/6 ;
moment dans un seul sens ; radiers non traités. Méthode des bielles : environ 5 % plus d'aciers que l'EC2 §9.8.2.2
(bielles et tirant avec palier horizontal), écart prudent constaté sur l'exemple EGF 112.

### Module Mur de soutènement (`lib/ba/mur.js`)

- Mur en T renversé : voile à fruit arrière (épaisseurs en tête et en pied), semelle avec patin et talon ;
  bouton de prédimensionnement (B ≈ 0,7H, patin ≈ B/4, voile et semelle ≈ H/12) ; hauteur de terre aval sur le
  patin (poids favorable, butée négligée).
- Poussée de Rankine K_a = tan²(45° − φ'/2) sur l'écran fictif vertical passant par l'extrémité du talon (terres et
  surcharge q) ; poids du béton et des terres sur le talon et sur le fruit.
- Stabilité EN 1997-1 + AN : renversement EQU (1,1 / 0,9 / 1,5 ; surcharge favorable négligée) ; glissement en
  approche 2 (H_d = 1,35P_a + 1,5P_q ≤ ΣW·tan φ'/1,1) ; contrainte de Meyerhof à l'ELS ≤ σ_adm ; e ≤ B/6 avec et sans
  surcharge sur le talon.
- Béton armé (ELU 1,35G + 1,5Q, contraintes linéaires sous la semelle) : voile en console à sa base, talon et patin au
  nu du voile ; A_s par mètre, minimum, espacement ≤ 250 mm, répartition 20 % ; V_Rd,c sans armatures.
- Tests (`tests/ba-mur.test.js`) : K_a, équilibre des diagrammes de contraintes (trapèze et triangle), poussées, poids et
  moments à la main, M_dst, M_stb, H_d, R_d, q_ref, moment du voile, équilibre vertical de la semelle.

**À vérifier (mur) :** remblai pulvérulent drainé, terre-plein horizontal, pas d'eau ni de séisme, butée négligée,
δ = φ' sous la semelle ; pas de portance ELU EN 1997-1, de tassements ni de stabilité générale ; pas de bêche ;
fissuration du parement non vérifiée.

### Module Escalier droit (`lib/ba/escalier.js`)

- n contremarches h_m = H/n, volée l_v = (n − 1)·g, α = arctan(h_m/g), règle de Blondel 600 ≤ 2h_m + g ≤ 650 mm.
- Charges par m² de projection : paillasse 25e/cos α + marches 25h_m/2 + revêtement·(1 + h_m/g) ; paliers 25e_p + revêtement.
- Poutre sur deux appuis sous charges par morceaux (moment maximal exact) ; aciers par mètre, répartition 20 %,
  chapeaux 15 % ; V_Rd,c (v_min = 0,34√f_ck/γ_c) ; élancement limite K = 1 sur la portée horizontale.
- Tests : `tests/ba-escalier.test.js` (charges par morceaux : R_A = 3wL/8, M = 9wL²/128). Pas de programme EGF comparable.
- **À vérifier :** appuis simples ; épaisseur la plus faible retenue ; ρ ≥ ρ_0 pour l'élancement ; ψ2 = 0,3 ;
  aciers aux angles palier–paillasse et ancrages non traités.

### Module Balcon en console (`lib/ba/balcon.js`)

- Par mètre : G = 25e + revêtement, q, garde-corps (poids P en bout, effort H à la hauteur h) ; ELU (6.10) avec
  chaque action variable dominante à son tour (ψ0 = 0,7) ; aciers supérieurs à l'encastrement, répartition 20 %,
  V_Rd,c, élancement d'une console (K = 0,4).
- Tests : `tests/ba-balcon.test.js` (moments et combinaisons à la main).
- **À vérifier :** ancrage et équilibre dans le plancher (prolongement indicatif 1,5 L), rupteurs thermiques,
  ρ ≥ ρ0 pour l'élancement, valeur de H selon l'usage.

### Module Corbeau (`lib/ba/corbeau.js`)

- Modèle bielle–tirant de l'annexe J.3 et §6.5 : itération sur la hauteur y du nœud comprimé au nu
  (y = (F_td − H_Ed)/(b·ν'·f_cd), z_0 = d − y/2), F_td = F_Ed·a_c/z_0 + H_Ed·(a_H + z_0)/z_0 ; A_s = F_td/f_yd.
- Vérifications : 1 ≤ tan θ ≤ 2,5 ; nœud CCT sous l'appareil d'appui F_Ed/(a_1·b_1) ≤ 0,85·ν'·f_cd ; a_c ≤ z_0.
- Cadres : horizontaux ≥ 0,25·A_s si a_c ≤ 0,5h_c ; verticaux ≥ 0,5·F_Ed/f_yd si a_c > 0,5h_c et F_Ed > V_Rd,c.
- Tests : `tests/ba-corbeau.test.js` (équilibre des moments et des forces au nœud, refus si tan θ hors limites).
  Pas de programme EGF comparable.
- **À vérifier :** k1 = 1,0 et k2 = 0,85 (valeurs recommandées) ; ancrage du tirant au-delà de l'appareil d'appui et
  dans le poteau ; H_Ed (0,2·F_Ed courant) ; poteau, hauteur à l'about et largeur de bielle non vérifiés.

### Module Linteau (`lib/ba/linteau.js`)

- Portée l_eff = l_n + 2·min(h/2 ; t/2) (§5.3.2.2) ; h ≥ l_eff/3 refusé (poutre-cloison).
- Effet de voûte (règle de l'art) : si le mur dépasse le triangle équilatéral h_t = l_eff·√3/2, charge triangulaire
  g_m·h_t au sommet et plancher pris seulement s'il est dans le triangle ; sinon mur entier et plancher.
  M = wL²/8 + pL²/12, V = wL/2 + pL/4.
- Flexion, A_s,min, cadres (cot θ ≤ 2,5, s ≤ 0,75d), compression de la maçonnerie V_Ed/(b·t) ≤ f_d, élancement (K = 1).
- Tests : `tests/ba-linteau.test.js` (charges et efforts à la main, cas avec et sans voûte, poutre-cloison).
- **À vérifier :** domaine de validité de l'effet de voûte (maçonnerie continue, trumeaux, pas de baie dans le
  triangle) ; charges concentrées prises uniformes ; f_d sans majoration de compression localisée ; longueur d'appui
  selon le DTU 20.1 ; fissuration non vérifiée.

### Module Semelle sur pieux (`lib/ba/semellePieux.js`)

- Massif sur 2, 3 (triangle) ou 4 (carré) pieux sous poteau centré, méthode des bielles : nœud supérieur à a/4, 0,3a
  ou a√2/4 de l'axe (Blévot), H = (N/n)(R − r_a)/d, tirants de côté T = H/(2cos β).
- Vérifications : 45° ≤ θ ≤ 55° ; nœud sous poteau N/(ab·sin²θ) ≤ ν'f_cd ; nœud sur pieu N/(n·A_p·sin²θ) ≤ 0,85ν'f_cd ;
  charge par pieu avec le poids du massif.
- Tests : `tests/ba-semelle-pieux.test.js` (on retrouve N(2e − a)/(8d), N(e√3 − 0,9a)/(9√3·d), N(2e − a)/(16d)).
- **À vérifier :** limites des nœuds sans effet du confinement, domaine de θ, poteau carré min(a ; b) pour 3 et 4 pieux ;
  moments, ancrages, armatures de répartition (§9.8.1), poinçonnement et portance des pieux non traités.

### Module Semelle excentrée (`lib/ba/semelleExcentree.js`)

- Semelle de rive en limite de propriété reliée par une longrine de redressement au poteau intérieur :
  e = (A1 − a1)/2, R1 = N1·L/(L − e), ΔN = N1·e/(L − e) ; A1 cherché par itération (B1 imposé) pour q ≤ σ_adm.
- Longrine : M = N1·e (aciers supérieurs), V = ΔN (cadres) ; non-soulèvement ΔN_ELU ≤ N2,G ; semelle rigide et aciers
  transversaux par les bielles R1(B1 − b1)/(8d).
- Tests : `tests/ba-priorite2b.test.js` (équilibre vertical et des moments, contrainte au sol).
- **À vérifier :** longrine infiniment rigide, sol uniforme ; semelle intérieure à calculer avec N2 − ΔN ; ancrages.

### Module Semelle circulaire (`lib/ba/semelleCirculaire.js`)

- D par la contrainte admissible ; bielles en quadrillage : T = N(D − b)/(3π·d) par direction (établi par
  intégration sur le demi-disque, nœud en r·b/D) ; poinçonnement sur contours circulaires a ≤ 2d (6.51).
- Tests : intégration numérique de la poussée (écart < 10⁻⁴).
- **À vérifier :** formule du tirant non confrontée à un programme de référence ; minimum 0,13 % indicatif.

### Module Radier général (`lib/ba/radier.js`)

- Panneau intérieur d'une trame régulière, radier rigide : q = ΣN/(l_x·l_y) + 25h ≤ σ_adm ; p_u net ELU ;
  M_0 = p_u·l_t·l²/8, 0,65 / 0,35 entre appuis et travée, 75 % / 60 % sur la bande sur poteaux (annexe I) ;
  aciers inférieurs au droit des poteaux, supérieurs en travée ; poinçonnement par `calculerPoinconnement` avec p_u.
- **À vérifier :** coefficients choisis dans les fourchettes de l'annexe I ; panneaux de rive et sol élastique non
  traités ; les dallages sur terre-plein (NF DTU 13.3) ne sont pas traités.

### Module Portance EC7 (`lib/ba/portance.js`)

- Annexe D de l'EN 1997-1 : surface effective, N_q, N_c, N_γ = 2(N_q − 1)tan φ', facteurs de forme et
  d'inclinaison ; non drainé (π + 2)c_u·s_c·i_c + q. R_d = R_k/(1,4·γ_R;d;v) ; glissement V·tan φ'/(1,1·0,9).
- Tests : N_q = 18,40, N_c = 30,14, N_γ = 20,09 pour φ' = 30° ; cas non drainé et filante à la main.
- **À vérifier :** γ_R;d;v (2,0 par défaut) et γ_R;d;h selon la NF P 94-261 ; méthodes pressiométrique et
  pénétrométrique non traitées ; facteurs de profondeur et de base inclinée non comptés ; tassements non calculés.

### Module Contreventement (`lib/ba/contreventement.js`)

- Rigidités ∝ I = t·l³/12 dans le plan, centre de torsion, J, excentricité accidentelle ±e_a·L (EC8 §4.3.2) ;
  F_i = F·I_i/ΣI + M_t·I_i·r_i/J ; effort maximal par voile et moment indicatif F·h.
- Tests : équilibre des forces et du moment de torsion pour chaque cas.
- **À vérifier :** plancher rigide, voiles pleins de même hauteur, déformation d'effort tranchant négligée,
  voiles à ouvertures et en L/U non traités.

### Module Voiles de contreventement (`lib/ba/voile.js`)

- Voile rectangulaire l_w × t (l_w ≥ 4t, sinon module Poteau), section de base ; N_Ed,max et N_Ed,min ; efforts
  latéraux saisis à la base, ou force en tête F (V = F, M = F·H), ou charge répartie w (V = wH, M = wH²/2).
- Flexion composée dans le plan : domaine d'interaction du module Poteau (`momentResistantN`) avec aciers d'âme
  (2 nappes, ≥ 0,2 %, s ≤ min(3t ; 400)) et potelets d'extrémité (rangées de 2 barres tous les 150 mm, nombre
  cherché jusqu'à M_Rd ≥ M_Ed pour les deux valeurs de N) ; A_s,v ≤ 4 %.
- Effort tranchant : θ = 45°, z = 0,8l_w, V_Rd,max = t·z·ν1·f_cd/2, A_sh/s = V/(z·f_yd) ≥ max(0,25A_s,v ; 0,001A_c).
- Hors plan : bande la plus comprimée n = N/l_w + 6M/l_w², formule simplifiée (12.10–12.11) avec
  e_tot = l0/400 + max(t/30 ; 20 mm), l0 = β·h_s ; l0/t ≤ 25. Option sismique : t ≥ max(150 ; h_s/20) (EC8).
- Tests (`tests/ba-voile.test.js`) : efforts à la base, Φ à la main, minimums §9.6, V_Rd,max, A_sh, n_Rd, M_Rd identique
  au module Poteau, potelets les plus légers (une rangée de moins ne suffit pas), symétrie.

**À vérifier (voile) :** répartition des efforts horizontaux entre voiles non faite ; hors plan prudent (aciers ignorés) ; coefficients 1,14 et 0,02 de (12.11) (EGF 191 utilise 1,07 et 0,026 : à confirmer avec l'AN) ;
séisme : pas de dimensionnement en capacité, confinement, amplification de V ni longueur critique ; voiles avec
ouvertures, en L ou U, linteaux non traités.

**À vérifier (poutre) :** enrobage nominal (à justifier par l'utilisateur) ; v_min de l'AN ; α_e = 15 (usage français) ;
granulat de 20 mm pour l'espacement des barres ; flèche sans retrait, section non fissurée sans aciers.
**Non traités :** poutres en T, plusieurs lits, torsion, redistribution, arrêts de barres et ancrages, armatures de peau,
effort normal, sismique, incendie.

### Module Ancrages et recouvrements (`lib/ba/ancrage.js`)

- f_bd = 2,25·η1·η2·f_ctd (f_ctd = 0,7f_ctm/γ_c, α_ct = 1) ; l_b,rqd = (φ/4)·σ_sd/f_bd, σ_sd = f_yd ou saisie.
- l_bd = α1·α2·α3·α4·α5·l_b,rqd ≥ l_b,min (tableau 8.2 : c_d, K et λ, barre soudée, pression p ; α2α3α5 ≥ 0,7) ;
  l_0 = α1·α2·α3·α5·α6·l_b,rqd ≥ l_0,min, α6 = √(ρ1/25) ∈ [1 ; 1,5] ; mandrin : 4φ / 7φ et non-écrasement (8.1).
- Tests (`tests/ba-ancrage.test.js`) ; exemples EGF 198 (barre droite et crochet) reproduits exactement, EGF 136 à
  1,3 % près (f_ctm arrondi du tableau 3.1 chez EGF).

**À vérifier (ancrages) :** F_bt = A_s·σ_sd au début de la courbure (prudent) ; dispositions des recouvrements
(§8.7.2, §8.7.4), treillis soudés (§8.6) et paquets de barres (§8.9) non traités.

### Module Enrobage des armatures (`lib/ba/enrobage.js`)

- c_nom = c_min + Δc_dev (4.1) ; c_min = max(c_min,b ; c_min,dur ; 10 mm) (4.2), les Δc_dur pris nuls.
- c_min,b = φ, plus 5 mm si d_g > 32 mm (tableau 4.2) ; c_min,dur selon le tableau 4.4N (armatures de béton armé).
- Classe structurale : S4 pour 50 ans, modulée selon le tableau 4.3N recommandé (+2 pour 100 ans ; −1 pour la classe de
  résistance, la forme de dalle, la maîtrise de la qualité) ; plusieurs classes d'exposition : la plus exigeante gouverne.
- Béton coulé au contact du sol : 40 mm (sol préparé) ou 75 mm (§4.4.1.3(4)). Classe de béton indicative de l'annexe E.
- Tests : `tests/ba-enrobage.test.js` ; comparaison EGF 203 dans `tests/validation-egf.test.js`.
- **À vérifier :** l'annexe nationale française (tableau 4.3NF) module la classe structurale avec d'autres seuils
  (exemple EGF 203 : XS2 en C40/50 → S3 selon l'AN, S4 selon le tableau 4.3N) : la classe peut être imposée.
  Classes XF et XA, abrasion, surfaces irrégulières et feu non traités.

## Conditions d'appui (Poutre, Poteau, Ponts roulants)

Sur chaque schéma mécanique, un clic sur un symbole d'appui change son type (aussi au clavier : Tab puis Entrée) ;
les mêmes choix existent en listes déroulantes. Les calculs sont refaits à chaque changement.

- **Poutre** (`lib/ec3/poutre.js`, fonction `unite`) : articulation, appui simple, encastrement ou extrémité libre à chaque
  bout. Schémas traités : sur deux appuis, encastrée-articulée (dans les deux sens), bi-encastrée, console (à gauche ou à
  droite). Une extrémité libre sans encastrement à l'autre bout est refusée (mécanisme). Lignes d'influence exactes en
  formules fermées ; tests : −qL²/12, qL⁴/384EI, −3PL/16, 9qL²/128, qL⁴/185EI, console qL²/2, qL⁴/8EI, PL³/3EI.
  Réactions et moments d'encastrement affichés dans le détail.
- **Poteau** (`lib/ec3/poteau.js`, fonction `longueurFlambement`) : pied articulé ou encastré, tête articulée, encastrée,
  encastrée à déplacement libre ou libre, par plan de flambement (ou identiques dans les deux plans). L_cr = K·L avec les
  coefficients d'Euler 1 ; 0,699 ; 0,5 ; 2 ; 1 ; 2. Tête libre ou guidée → nœuds déplaçables (C_m = 0,9). Le mode « Saisies »
  garde les longueurs de flambement saisies (portiques, cas particuliers). Les formes de flambement tracées sont les modes
  d'Euler correspondants.
- **Ponts roulants** (`lib/ec3/poutreContinue.js`, `momentsAppuis(…, enc)`) : extrémités articulées ou encastrées dans le
  plan vertical (équation des trois moments avec 2·M₀ + M₁ à un encastrement) ; tests : −wL²/12, −PL/8, −Pab²/L²,
  PL³/192EI, 5P/16. Moments d'encastrement ELU donnés dans le tableau des réactions.

**À vérifier :**
- appuis supposés parfaits ; un encastrement réel est partiellement souple : le moment en travée est alors sous-estimé.
  Poteau : prendre plutôt 0,85 / 0,65 / 2,1 au lieu de 0,7 / 0,5 / 2 sans justification de la rigidité (mode « Saisies ») ;
- Poutre hors « deux appuis » : C₁ = 1 (moment uniforme) pris côté sécurité pour le déversement ; pour une console, L_c = L
  ne vaut que si le bout libre est tenu latéralement et en torsion, et la limite de flèche se rapporte usuellement à 2L ;
- Ponts roulants : l'encastrement ne concerne que le plan vertical ; les semelles restent articulées en plan horizontal, et la
  méthode de déversement du §6.3.2.3 est appliquée travée par travée comme pour les appuis articulés.

## Écarts volontaires avec le script d'origine (module Poutre)

- Les efforts sont aussi évalués exactement sous chaque charge ponctuelle. L'ancien script ne les évaluait qu'en 101 points
  et pouvait sous-estimer le moment (ex. 15 kN à 1 m sur 3 m : 14,9 au lieu de 15,0 kN·m).
- La note d'hypothèses indique « Iz, It et Iw du catalogue » pour les HE et UPN, au lieu de « It approximatif ».
- L'étiquette du maximum des diagrammes reste dans le cadre quand le maximum est près d'un appui.

## Écarts volontaires avec le script d'origine (module Poteau)

- UPN : débord de semelle c = b − tw − r (semelle d'un seul côté de l'âme). L'ancien script prenait (b − tw − 2r)/2
  comme pour un profilé en I et sous-estimait c/t (UPN 160 : 1,7 au lieu de 4,5).
- Section de classe 4 : le verdict est « non satisfaite ». L'ancien script affichait « satisfaite » alors que la résistance,
  calculée avec la section brute, n'est pas valable (largeurs efficaces non traitées).
- Iz affiché « = » (et non « ≈ ») quand il vient du catalogue (HE, UPN).
- Données invalides : les graphiques ne sont plus affichés (l'ancien script laissait ceux du calcul précédent).

## Poteau : interaction flexion + compression (N–M)

Saisie : moments d'extrémité M_y et M_z en tête et en pied (diagramme linéaire), longueur entre maintiens au déversement,
poteau sensible ou non au déversement, nœuds fixes ou déplaçables par axe. Tous les moments à 0 : compression centrée seule.

Vérifications (EN 1993-1-1) :
- section sous N + M (§6.2.9.1 plastique pour les classes 1 et 2, §6.2.9.2 élastique pour la classe 3) ;
- élément, éq. (6.61) et (6.62), facteurs k_ij de l'**annexe B** (méthode 2), tableaux B.1, B.2 (k_zy si sensible au déversement) et B.3 ;
- χ_LT par l'éq. (6.57), moment critique avec C1 du diagramme linéaire.

Tests : `tests/poteau-nm.test.js`, valeurs attendues issues d'un calcul indépendant (script Python écrit à part).

Points à valider :
- choix de la méthode (annexe A ou B) au regard de l'annexe nationale française ;
- C1 (diagramme linéaire, k = 1) : valeurs tabulées NCCI SN003 interpolées, absentes de l'EN 1993-1-1 ; l'ancienne formule ENV 1,88 − 1,40ψ + 0,52ψ² surestimait C1 pour ψ ≤ 0 et n'est plus retenue qu'en borne ;
- W_pl,z calculé sans congés (≈ 1 % sous le catalogue, côté sécurité) ;
- section : moments maximaux supposés simultanés (côté sécurité) ; effort tranchant non pris en compte ;
- non traités : UPN (sections non symétriques), classe 4, charges transversales en travée.

## Version page unique (claude.ai)

`npm run artifact` construit dans `artifact/dist/` une version autonome de l'application (accueil + calculs dans une
seule page, navigation par ancre `#poutre`, `#poteau`, …), publiée comme page privée sur claude.ai. Elle reprend les
mêmes composants et calculs que l'application Next.js (`artifact/entree.js`, regroupement par esbuild).

## Priorité 3 : modules ajoutés

Chaque module a des tests (`tests/ba-priorite3.test.js`, `tests/ec3-structure.test.js`) qui le comparent à des formules en forme fermée ou aux tableaux de la norme.

| Module | Onglet | Méthode | Validation | À vérifier |
|---|---|---|---|---|
| Fluage et retrait | Béton | EN 1992-1-1 §3.1.4, annexe B | ε_cd,0 retrouve le tableau 3.2 ; φ0 recalculé à la main | modèle moyen (±20 %), pas de correction de température |
| Résistance au feu | Béton | EN 1992-1-2 tableaux 5.5 et 5.8, méthode A (5.7) | interpolation du tableau 5.5, expression 5.7 recalculée | éléments isostatiques seulement (prudent), N_Rd à froid à fournir |
| Pieu foré | Béton | EN 1997-1 §7.6, NF P 94-262, EN 1992-1-1 §2.3.4.2 | frottement et pointe recalculés, diamètre de calcul, tableau 9.6N | coefficients partiels par défaut (1,15 ; 1,1 ; 1,1) à confirmer |
| Réservoir cylindrique | Béton | EN 1992-3 §7.3, coque de Timoshenko | N = γw·z·R, M0 en forme fermée | traction annulaire en enveloppe, w_k1 interpolé (AN à confirmer) |
| Voile à ouvertures | Béton | trumeaux bi-encastrés, flexion + cisaillement | somme des efforts, symétrie, largeurs d'influence | linteaux supposés raides |
| Analyse de structure plane | (moteur) | méthode des déplacements | qL²/8, qL²/12, PL³/3EI, Kleinlogel, Ritter | premier ordre |
| Poutre treillis | Charpente | EN 1993-1-1 §6.2.3, §6.3.1 | Ritter, M/h au centre | longueurs de flambement prudentes, soulèvement et nœuds soudés non traités |
| Plancher métallique | Charpente | EN 1993-1-1 §6.2, §6.3.2 | qL²/8, superposition des charges ponctuelles, IPE précédent refusé ; poutre intérieure ou de rive | pas d'action mixte, vibrations non vérifiées |
| Portique à deux versants | Charpente | EN 1993-1-1 §5.2.1(4)B (Horne), §5.3.2, annexe B | α_cr et poussée H contre les formules du portique bi-articulé | sans jarrets, vent transversal seul, c_pe à saisir |

## Vent par zones, attaches par doubles cornières, pieds de poteaux articulés

Ces trois modules complètent les modules de charpente. Ils sont écrits à partir des normes ; les feuilles du site coursconstructionacier.fr n'ont été ni copiées ni exécutées. Leurs tests sont dans `tests/ec3-assemblages-vent.test.js`.

| Module | Méthode | Validation | À vérifier |
|---|---|---|---|
| Vent par zones | EN 1991-1-4 §7.2 : tableaux 7.1, 7.2, 7.3a/b, 7.4a/b ; c_pi selon §7.2.9 | valeurs des tableaux, interpolations en h/d et en pente, zones e/5, 4e/5, d − e | valeurs recommandées (AN à confirmer), c_pe,1 non donnés ; facteur de corrélation §7.2.2(3) sur la résultante seule |
| Doubles cornières | EN 1993-1-8 tableau 3.4, §3.10.2, groupe de boulons excentré | effort du boulon par la méthode élastique, pression diamétrale, cisaillement de bloc recalculés | solive non grugée, résultats non comparés à CorniX |
| Pied de poteau articulé | EN 1993-1-8 §6.2.5 (tronçons en T), §6.2.6.11, §6.2.2 | aire efficace contre la formule fermée (sans recouvrement), F_t,Rd, F_vb,Rd | cône de béton EN 1992-4 §7.2.1.4 vérifié si h_ef est donné (tiges à tête) ; arrachement des tiges à crosse et bêche non traités |

## Profilés standard

Le catalogue `lib/ec3/profilsATM.js` reprend la liste du fichier « Standard ATM Profilés Version 7 » : 94 articles (tubes ronds, carrés et rectangulaires, plats, cornières, ébauches, carrés et ronds pleins), avec leur longueur de barre et leur matière.

- **Caractéristiques calculées** à partir des dimensions : tubes avec les angles arrondis de l'EN 10219-2, cornières avec les congés de l'EN 10056-1. Le test les compare aux catalogues (□ 100 × 4, ▭ 120 × 60 × 4, Ø 88,9 × 4, L 80 × 8).
- **Utilisation** :
  - onglet « Profilés standard » (consultation) ;
  - choix des tubes du module Treillis ;
  - liste des cornières du module Doubles cornières.
- **À vérifier** :
  - la nuance des tubes et de l'inox ;
  - l'inox (EN 1993-1-4), qui n'est pas utilisé dans les vérifications.

## Tubes standard dans les modules Poutre et Poteau

Les 41 tubes acier du stock standard (ronds, carrés, rectangulaires) sont proposés à la suite des profilés laminés
(`lib/ec3/tubes.js`). Règles propres aux sections creuses (EN 1993-1-1) :

- classes du tableau 5.2 : parois c = b − 3t et h − 3t (âme fléchie 72ε / 83ε / 124ε pour la poutre), D/t ≤ 50ε², 70ε², 90ε² pour les tubes ronds ;
  classe 3 : module élastique ; classe 4 : refusée (largeurs efficaces non traitées) ;
- flambement : courbe c (formés à froid, par défaut) ou a (finis à chaud), au choix dans le module Poteau ;
- déversement : I_w = 0, cas général éq. 6.56, courbe d (poutre) ; pas de déversement pour le poteau (tableau B.1) ;
- tranchant : A_v = A·h/(b + h) ou 2A/π ;
- N + M en section : éq. 6.39 et 6.40, α = β = 1,66/(1 − 1,13n²) ≤ 6 ; tubes ronds : M_N = M_pl·(1 − n) (prudent) ;
- k_zz des sections creuses rectangulaires (tableau B.1).

Tests : `tests/ec3-tubes.test.js` (classes, χ contre la formule fermée, M_cr = C1·π/L·√(E·I_z·G·I_t), A_v, M_N,y).
Le module Portique reste limité aux profilés en I.

## Rubriques (répertoires) et domaine Bois

Chaque domaine a sa page et son dossier :

| Rubrique | Page | Dossier | Modules |
|---|---|---|---|
| Actions sur les structures (EC0, EC1) | `/actions` | `app/actions/` | neige et vent, vent par zones, descente de charges |
| Charpente métallique (EC3) | `/calculs` | `app/calculs/` | poutre, poteau, assemblages boulonnés, doubles cornières, **soudures**, pied de poteau, ponts roulants, portique, treillis, plancher, profilés ATM |
| Béton armé (EC2) | `/beton` | `app/beton/` | poutres, poteaux, dalles, poinçonnement, escalier, balcon, corbeau, linteau, voiles, contreventement, réservoir, feu, fluage, ancrages, enrobage |
| Géotechnique et fondations (EC7, EC2) | `/fondations` | `app/fondations/` | semelles (isolée, filante, excentrée, circulaire), semelle sur pieux, pieu foré, radier, portance, mur de soutènement |
| Charpente bois (EC5) | `/bois` | `app/bois/`, `lib/bois/` | poutre, solive, panne (flexion déviée) ; poteau, arbalétrier |
| Hydraulique du bâtiment | `/hydraulique` | `app/hydraulique/` | eaux pluviales (NF DTU 60.11) |

Les anciens liens (`/calculs#charges`, `/beton#ba-semelle`…) redirigent vers la nouvelle rubrique (`CHEMIN_MODULE` dans `app/domaines-data.js`).

**Eurocodes seulement.** Les dernières références BAEL et NF P06-001 ont été retirées :
- semelle à e > B/6 : effort du tirant de l'EC2 §9.8.2.2 (moment exact du diagramme triangulaire à 0,15b dans le poteau, au lieu de la formule approchée en 0,3b) ;
- descente de charges : dégression NF P06-001 (coefficients saisis) supprimée, seules l'EN 1991-1-1 §6.3.1.2(11) et l'AN restent ;
- dalle : renvoi aux tables de plaques élastiques (EC2 §5.4) au lieu de l'annexe F du BAEL.

**Soudures (EN 1993-1-8 §4.5)** : plat en T soudé par deux cordons d'angle (N, V, M), méthode directionnelle (éq. 4.1) et simplifiée.
Tests : `tests/ec3-soudure.test.js`.

**Bois (EN 1995-1-1)** : classes C18, C24, C30 (EN 338:2016) et GL24h, GL28h, GL32h (EN 14080) ; k_mod, k_def, γ_M (1,3 / 1,25),
k_h, k_cr = 0,67, k_m = 0,7, k_c (β_c), k_crit (σ_m,crit = 0,78b²E_0,05/(h·l_ef)) ; combinaisons 1,35G et 1,35G + 1,5Q avec le k_mod de
chaque combinaison ; flèches avec cisaillement et fluage (u_fin = u_G(1 + k_def) + u_Q(1 + ψ2·k_def)). Tests : `tests/bois.test.js`.
Compléments : poutre — entaille sur appui (§6.5.2, k_v de l'éq. 6.62, entaille droite) et fréquence propre des solives
(§7.3.3, f1 = π/(2L²)·√(EI/m) ≥ 8 Hz, facultative) ; poteau — moments autour de l'axe faible z (flexion déviée composée,
éq. 6.19, 6.20, 6.23, 6.24 avec k_m) et cisaillement (6.13).

**Poutre acier** : interaction flexion – effort tranchant (EN 1993-1-1 §6.2.8, éq. 6.30) évaluée section par section
lorsque V_Ed > 0,5V_pl,Rd ; tubes : (1 − ρ)·M_c,Rd. Tests des compléments : `tests/calculs-complementaires.test.js`.

Les pages Eurocode transmises par l'utilisateur servent de référence (`docs/sources-eurocodes.md`). Les charges d'exploitation par catégorie d'usage sont dans une table commune (`lib/ec3/exploitation.js`), choisie par un sélecteur dans les modules dalle, balcon, escalier, plancher préfabriqué, descente de charges et le générateur du modeleur 3D.
Le module Silo propose des champs à renseigner pour l'explosion de poussières (valeurs d'une note de calcul d'évent, reprises dans le détail des calculs) ; le dimensionnement des évents n'est pas calculé.
