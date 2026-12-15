# Revue des points « À vérifier »

Dernière reprise : décembre 2026. Chaque point a été repris : corrigé, complété (ajout de calcul), justifié par une
démonstration ou un test, ou laissé « À confirmer » quand il dépend d'un texte AFNOR non consultable ici (annexes
nationales, NF P 94-261/262, tableaux 4.3NF, EN 338). Les tests correspondants sont dans `tests/points-verifies.test.js`.

## Béton armé

Chaque point signalé dans l'interface a été repris. Statut :

- **Conforme** : la valeur est celle du texte de l'EC2 (ou la formule se retrouve par un calcul indépendant).
- **Prudent** : choix qui va dans le sens de la sécurité par rapport au texte ; gardé et signalé.
- **À confirmer** : dépend d'un choix national dont le texte AFNOR n'a pas pu être consulté ici ; valeur par défaut
  prudente et option dans l'interface.

| Module | Point | Choix retenu | Statut | Justification |
|---|---|---|---|---|
| Dalle, Poinçonnement | v_Rd,max au nu (§6.4.5(3)) | 0,4·ν·f_cd par défaut, 0,5 en option, **même valeur et même code dans les deux modules** | À confirmer | L'AN française renvoie à la « valeur recommandée » ; depuis l'amendement A1:2014 elle vaut 0,4·ν·f_cd (0,5 dans le texte de 2004). Harmonisé : la Dalle appelle désormais `calculerPoinconnement`. |
| Poinçonnement | k_max (A1:2014) | 1,5 par défaut, 2,5 en option | À confirmer | 1,5 est la valeur recommandée ; une compilation non officielle de l'AN 2016 donne 2,5. 1,5 est plus sévère. |
| Poinçonnement, Dalle, Fondations | v_min au poinçonnement | 0,035·k^1,5·√f_ck | Conforme | Valeur de (6.3N) ; retrouvée sur EGF 104, 105, 146 (écart < 0,6 %). |
| Dalle, Escalier, Balcon, Mur | v_min à l'effort tranchant des dalles | 0,34/γ_c·√f_ck | Conforme | AN française §6.2.2(1), dalles bénéficiant d'un effet de redistribution transversale. |
| Poutre, Té | v_min des poutres | 0,053/γ_c·k^1,5·√f_ck | Conforme | AN française §6.2.2(1) ; EGF 128 retrouvé. |
| Dalle, Escalier, Balcon, Poutre continue, Linteau | Élancement (7.16) avec ρ ≥ ρ0 | ρ pris au moins égal à ρ0 | Prudent | (7.16a) donne des L/d irréalistes pour ρ ≪ ρ0 ; prendre ρ = ρ0 réduit la limite. Pour s'en affranchir : calcul de flèche explicite. |
| Poutre continue | Redistribution δ sur toutes les combinaisons | δ appliqué à chaque cas de charge | Conforme | §5.5(1) admet la redistribution pour chaque combinaison si l'équilibre est conservé ; δ ≥ 0,44 + 1,25x_u/d et ≥ 0,7 (B500B). |
| Poutre continue | Tranchant pris au nu | V au nu (pas de réduction à d) | Prudent | §6.2.1(8) autorise le calcul à d du nu sous charge répartie ; ne pas réduire va dans le sens de la sécurité. |
| Corbeau | k1 = 1,0 (CCC), k2 = 0,85 (CCT) | valeurs recommandées | Conforme (texte EC2) / AN à confirmer | §6.5.4(4) ; l'AN française reprend, à notre connaissance, les valeurs recommandées. |
| Corbeau | 1 ≤ tan θ ≤ 2,5 | annexe J.3 | Conforme | Annexe J.3(2) (informative). |
| Semelle sur pieux | Tirants | formules de Blévot | Conforme | Les tests retrouvent N(2e − a)/(8d), N(e√3 − 0,9a)/(9√3·d), N(2e − a)/(16d). |
| Semelle sur pieux | 45° ≤ θ ≤ 55°, nœuds ν'f_cd et 0,85ν'f_cd sans confinement | gardé | Prudent | Domaine des essais de Blévot ; le confinement (§6.5.4(5)) n'est pas compté. |
| Linteau | Effet de voûte (triangle à 60°) | option, active par défaut | Règle de l'art | Hors Eurocode : à n'utiliser qu'avec une maçonnerie continue et des trumeaux suffisants. |
| Enrobage | XS2 : classe S4 (EGF : S3) | tableau 4.3N | À confirmer | EGF applique le tableau 4.3NF de l'AN ; nous appliquons la modulation recommandée (plus sévère ici). |
| Semelle circulaire | Tirant N(D − b)/(3π·d) | établi par intégration | À confirmer | Vérifié numériquement ; pas de référence publiée consultée. |
| Portance EC7 | γ_R;d;v = 2,0 (méthode c-φ), γ_R;d;h = 0,9 | valeurs saisissables | À confirmer | NF P 94-261 non consultée ici ; γ_R;v = 1,4 et γ_R;h = 1,1 sont ceux de l'approche 2. |
| Radier | 0,65 / 0,35 ; 75 % / 60 % | dans les fourchettes de l'annexe I | Prudent / à confirmer | Méthode des portiques simplifiée, panneau intérieur seulement. |

Les sources consultées en ligne (Dlubal, forums, compilations) ne remplacent pas le texte AFNOR : les trois points
« À confirmer » restent affichés dans l'interface avec l'option correspondante.

## Priorité 3

| Point | Statut | Remarque |
|---|---|---|
| Pieu : γR;d1 = 1,15, γR;d2 = 1,1, γb = γs = 1,1 | À confirmer | dépend de la méthode (pressiomètre / pénétromètre) de la NF P 94-262 |
| Réservoir : w_k1 entre 0,2 et 0,05 mm selon hD/t | À confirmer | valeurs recommandées de l'EN 1992-3 ; l'AN française n'a pas été vérifiée |
| Feu : poutres et dalles continues traitées comme isostatiques | Prudent | tableaux 5.6 et « continues » non utilisés |
| Treillis : longueurs de flambement | Ajouté (option) | L d'épure par défaut ; annexe BB.1.3 en option : membrures 0,9·L, barres de treillis soudées sur tout le pourtour 0,75·L |
| Portique : traverse avec C_m = 1 et C1 = 1 | Prudent | |
| Portique : limites ELS L/200 et h/150 | À confirmer | valeurs de l'AN française utilisées couramment |
| Portique : c_pe moyens par versant | À saisir | EN 1991-1-4 §7.2 ; zones locales F et G non traitées |
| Plancher : poutre principale | Ajouté (option) | intérieure (solives des deux côtés) ou de rive (un seul côté) ; torsion de la poutre de rive non comptée |

## Vent par zones, doubles cornières, pied de poteau

| Point | Statut | Remarque |
|---|---|---|
| c_pe,10 des tableaux 7.1 à 7.4 (valeurs recommandées) | À confirmer | l'AN française peut les modifier |
| Interpolation en pente entre valeurs de signes opposés | Prudent | la valeur la plus défavorable des deux pentes encadrantes est retenue |
| Facteur de manque de corrélation (§7.2.2(3)) | Ajouté | 0,85 (h/d ≤ 1) à 1 (h/d ≥ 5) sur la résultante horizontale D + E ; pressions des zones non réduites |
| Doubles cornières : excentricité côté support négligée | Usuel | à confirmer pour des cornières épaisses |
| Pied de poteau : β_j = 2/3, pas d'effet de levier | Usuel | calage courant, platine sur béton |
| Pied de poteau : ancrage des tiges (EN 1992-4) | Ajouté (cône) | rupture par cône de béton du groupe tendu §7.2.1.4 (k₁ = 8,9 béton fissuré, ψ_s,N, ψ_re,N ; ψ_ec,N = ψ_M,N = 1), contrôlée par un calcul à la main ; arrachement des tiges à crosse, fendage, éclatement latéral non traités |

## Tubes standard (Poutre, Poteau)

| Point | Statut | Remarque |
|---|---|---|
| Fabrication des tubes standard (EN 10219 formés à froid ou EN 10210 finis à chaud) | À confirmer | courbe c retenue par défaut, côté sécurité |
| Tubes ronds : M_N = M_pl·(1 − n) | Prudent | relation plus favorable non utilisée |
| Tubes ronds : k_zz du tableau B.1 | Justifié | section de révolution : y et z sont équivalents, k_zz prend la forme de k_yy (formule des sections creuses) ; test : k_zz = k_yy et k_yz = k_zy |
| Poteau : C1 pour un diagramme linéaire | Corrigé | l'ancienne formule ENV surestimait C1 pour ψ ≤ 0 (2,70 au lieu de 2,33 à ψ = −0,5 : M_cr surévalué) ; valeurs tabulées NCCI SN003, minimum avec la formule ; hors EN 1993-1-1, à confirmer |
| Caractéristiques calculées à partir des dimensions | Contrôlé | écart < 0,3 % avec les catalogues EN 10219-2 sur les exemples testés |
| Portique en tubes | Non traité | module Portique limité aux profilés en I |

## Bois (EN 1995-1-1)

| Point | Statut | Remarque |
|---|---|---|
| Caractéristiques EN 338:2016 (C18, C24, C30) | À confirmer | valeurs cohérentes avec les tableaux couramment cités de l'édition 2016 ; tableau 1 officiel non consultable en ligne (norme payante) |
| Classes de durée : exploitation moyen terme, neige (≤ 1000 m), entretien et vent court terme | À confirmer | annexe nationale française NF EN 1995-1-1/NA |
| Déversement en flexion déviée : σ_m,y/(k_crit·f_m,y,d) + k_m·σ_m,z/f_m,z,d | Prudent | non écrit tel quel dans l'EC5 ; cumul linéaire plus sévère que la forme au carré de l'éq. (6.35) (x ≤ 1 ⇒ x² ≤ x) |
| k_c,90 = 1 sur appui | Prudent | 1,5 (massif) ou 1,75 (lamellé-collé) admis sous conditions |
| Limites de flèche L/300 et L/250 par défaut | À adapter | tableau 7.2 et AN selon l'élément |
| Entaille sur appui (§6.5.2) | Ajouté | entaille droite (i = 0) du côté de l'appui, k_n = 5 (massif) ou 6,5 (lamellé-collé) ; entaille côté opposé (k_v = 1) non proposée |
| Vibrations des planchers (§7.3.3) | Ajouté, partiel | seule la fréquence propre f1 ≥ 8 Hz est contrôlée ; flèche sous 1 kN (a) et vitesse impulsionnelle (b) : valeurs de l'AN à confirmer, non traitées |
| Poteau : flexion déviée et cisaillement | Ajouté | moments maximaux des deux axes supposés dans la même section (prudent) ; terme k_m·σ_m,z/f_m,z,d ajouté à (6.35) par prudence |
| Assemblages, feu (EN 1995-1-2) | Non traité | |

## Soudures (EN 1993-1-8)

| Point | Statut | Remarque |
|---|---|---|
| f_u des aciers (EN 1993-1-1 tableau 3.1, t ≤ 40 mm) | Corrigé | table unique `FU` (360 / 430 / 510 MPa) utilisée par Assemblage, Doubles cornières, Pied de poteau (platine, soudures, tiges S355) et Soudures ; test de cohérence |
| Gorge maximale 0,7·t_min | Pratique | pas une règle de l'EN 1993-1-8 |
| Moment repris élastiquement par les cordons | Usuel | |

## Retrait des références BAEL / NF P06-001

| Point | Statut | Remarque |
|---|---|---|
| Descente de charges : coefficient de continuité k | Justifié | réactions élastiques de poutres à travées égales sous charge uniforme (équation des trois moments, EN 1992-1-1 §5.4) : 1,25 (2 travées), 1,10 et 1,143 (premier appui intérieur, 3 et 4 travées) ; testé (5/8, 1,1, 8/7, équilibre) ; travées inégales : onglet Poutre continue |
| Validation EGF 170 : charges permanentes seules comparées | Modifié | l'exemple publié utilise la dégression NF P06-001, retirée |

## Interface : vues 3D

| Point | Statut | Remarque |
|---|---|---|
| Vues 3D des modules | Reliées aux saisies | dimensions principales à l'échelle (portées, sections, profilés, nombres d'éléments) ; contrôlé dans le navigateur : les 44 vues changent quand une donnée change |
| Armatures dans les vues 3D | Corrigé | Poutre BA : barres inférieures et supérieures et espacement des cadres du calcul ; Poteau BA : positions des barres et espacement des cadres du calcul ; Dalle : espacements des nappes du calcul ; épaisseur minimale d'affichage maintenue (barres et soudures non à l'échelle) |
| Scènes sans donnée géométrique saisie (charges neige-vent, descente de charges, fluage, feu) | Illustratives | bâtiment ou élément type ; seules les valeurs rappelées dans la légende viennent du module |

## Compléments de charpente métallique

| Point | Statut | Remarque |
|---|---|---|
| Poutre : interaction M–V (§6.2.8) | Ajouté | section par section ; tubes : (1 − ρ) appliqué à toute la section (prudent, l'EN ne réduit que l'aire de cisaillement) |
| Assemblage : e2, p1, pinces minimales, poinçonnement B_p,Rd | Ajouté | α_b et k1 les plus défavorables appliqués à tous les boulons (prudent) ; d_m tiré de l'ouverture de clé s (ISO 4014 / 4032) |
| Assemblage : section nette, cisaillement de bloc, effet de levier | Non traité | |
| Poteau acier : effort tranchant ; portique : jarrets et assemblages | Non traité | |

## Préfabriqué et couverture

| Point | Statut |
|---|---|
| Valeurs Rector reprises du DTA 3.1/21-1049 (V2) ; à recontrôler à chaque révision du DTA | À vérifier |
| Flèche active des poutrelles non recalculée : portée limite du tableau 2 valable seulement pour G<sub>2</sub> ≤ 1,4 et Q ≤ 1,5 kN/m² | À vérifier |
| Effort tranchant des poutrelles : min(V<sub>wu</sub> ; V<sub>cu</sub> ; V<sub>pu</sub>), prudent | À vérifier |
| Poids indicatifs des montages génériques et des dalles alvéolées (G<sub>0</sub> dalles Rector = poids + clavetage) | À vérifier |
| Prédalle : β = 1, σ<sub>n</sub> = 0 à l'interface ; phase provisoire à justifier par le fabricant | À vérifier |
| KP1 : longueurs GP et prédimensionnement des dalles alvéolées repris de la documentation commerciale ; poids propres KP1 indicatifs (non publiés) | À vérifier |
| SEAC : portées maximales de gamme (sans tableau par charge) ; Avis Techniques non consultés (documents sur demande) | À vérifier |
| Modeleur 3D : calcul élastique linéaire au premier ordre (pas de P-Δ, d'imperfections globales ni de contrôle de α_cr) ; critère de section linéaire (§6.2.1(7)) et interaction annexe B avec C_m = 1 ; M_cr avec C_1 = 1 ; longueurs de flambement = k × longueur de barre ; classe 4 sur section brute ; tranchant sans réduction de M pour V > 0,5 V_pl,Rd ; barres en béton ou bois : efforts et flèches seulement ; optimisation par famille de profilés ; vent saisi en un seul cas (une direction) | À vérifier |
| Modeleur 3D, types d'éléments : limites de flèche par type (poutres et solives L/250, pannes et arbalétriers L/200, lisses L/150) à confirmer selon l'annexe nationale et les pièces du marché ; contreventements calculés en traction et en compression (pas de barres tendues seules) ; pannes et lisses sans maintien par la couverture ou le bardage (déversement compté) | À vérifier |
| Modeleur 3D, outils de modification : la copie reprend les appuis de tous les nœuds copiés (pieds de portique compris) : supprimer ceux qui ne conviennent pas ; après un déplacement, les nœuds distants de moins de 0,1 mm sont fusionnés ; l'accrochage « sur barre » est arrondi au centimètre ; le miroir saisi par deux points en plan est un plan vertical | À vérifier |
| Modeleur 3D, panneaux de charge : répartition à une direction par largeurs d'influence (pas de répartition trapézoïdale ni triangulaire) ; « deux directions » = moitié de la charge par sens, approximation à confirmer pour les dalles proches du carré ; charges uniformes sur toute la longueur des barres porteuses, même si la barre dépasse du panneau ; panneaux sans rigidité (pas d'effet diaphragme) | À vérifier |
| Modeleur 3D, cornières, plats, ronds et carrés pleins, ébauches : calcul de structure avec les inerties géométriques (cornières : produit d'inertie et excentricité des attaches ignorés) ; vérification élastique simplifiée (interaction N + M linéaire, flambement sur l'axe faible, courbes b ou c), sans déversement ni classe 4 ; nuances inox non proposées | À vérifier |
| Profilés ajoutés IPE 80, IPE 550, IPE 600, HEA/HEB/HEM 1000 : dimensions, A, I<sub>y</sub>, I<sub>z</sub>, W<sub>pl,y</sub> et masse du catalogue ArcelorMittal (recoupés sur des tables publiées) ; pour les HE 1000, I<sub>t</sub> et I<sub>w</sub> calculés (formule des parois calée sur les HE 900, I<sub>w</sub> = I<sub>z</sub>(h − t<sub>f</sub>)²/4) ; IPE : I<sub>z</sub>, I<sub>t</sub>, I<sub>w</sub> par les formules approchées de la bibliothèque | À vérifier |
| Poutre précontrainte : pertes différées à mi-travée par l'éq. 5.46 avec fluage à 70 ans ; tension après relâchement calculée à mi-travée (poids propre) ; torons gainés seulement aux abouts, sans vérification de la zone de transfert ni de l'éclatement ; flèche par module effectif simplifié ; tranchant sans prise en compte de la réduction de précontrainte sur l_pt | À vérifier |
| Poteau préfabriqué : précontrainte centrée ajoutée à N_Ed, torons négligés comme armatures ; levage à plat sur deux points à 0,207·L avec ψ = 1,3 ; encuvement : seules la profondeur et les efforts F1 / F2 sont donnés (fût, clavetage et parois non dimensionnés) ; corbeaux non calculés | À vérifier |
| Prémur : béton frais hydrostatique × 1,5 ; raidisseurs calculés sur l'acier des diagonales (ancrages non vérifiés) ; compression par la méthode du béton non armé (prudent) | À vérifier |
| Appuis §10.9.5 : valeurs recommandées des tableaux 10.2 à 10.5, à confirmer avec l'annexe nationale | À vérifier |
| Levage : coefficients dynamiques et adhérences au moule indicatifs (CEN/TR 15728) ; 2 ancres porteuses sans palonnier | À vérifier |
| Couverture : coefficients élastiques sans redistribution ; flèche limite et fixations selon NF DTU 40.35 / Avis Technique | À vérifier |
| Bibliothèques : informations publiques, liste non exhaustive, liens à recontrôler | À vérifier |

## Actions

| Point | Statut | Remarque |
|---|---|---|
| Vent : c_e(z) = k_r²·ln(z/z_0)·(ln(z/z_0) + 7) | Démontré | à partir des éq. 4.4, 4.5, 4.7 et 4.8 de l'EN 1991-1-4 (c_0 = k_I = 1) ; c_e(10 m, II) = 2,35 retrouvé (figure 4.2) |
| Descente de charges : dégression α_n = 0,5 + 1,36/n (option AN) | À confirmer | expression usuelle de l'AN française, texte non consulté ; α_n de l'EN (ψ₀ = 0,7) par défaut |

| Silos EN 1991-4 : valeurs du tableau E.1 | Lues sur le texte | relues sur l'image de la page ; produits réels (granulométrie, humidité, matières grasses) : essais recommandés |
| Silos : pet food | À vérifier | assimilé à « aliment pour animaux » du tableau E.1 ; croquettes grasses et ségrégation non couvertes |
| Silos : plafond de ζ (5.41), définitions de hc et ho, hauteur virtuelle des trémies pyramidale et en coin, htp du fond plat de silo trapu | À vérifier | sens de l'inégalité de ζ ambigu sur l'image du texte |
| Silos : farine classée cohésive (case à cocher) | À vérifier | choix de l'utilisateur ; modifie Cb pour les silos élancés |
| Silos : non traités | Limite | classe 3 (essais), excentrements > 0,25 dc, fond aéré ou fluidisé, parois ondulées, retenue (hc/dc ≤ 0,4), batteries, séisme, explosion ; valeurs caractéristiques sans coefficient partiel |

## Modeleur 3D : silos

| Point | Statut | Remarque |
|---|---|---|
| Coefficients ψ0 et ψ2 du cas P (produit stocké) pris égaux à 1 | À vérifier | valeur prudente ; à confirmer sur l'EN 1991-4 annexe A et l'annexe nationale |
| Répartition du poids à parts égales sur les nœuds d'appui | Hypothèse | appuis non symétriques : ajouter des charges nodales ou ajuster le rayon d'appui |
| Non ajoutés au modèle | Limite | vent sur le silo, vidange excentrée, actions dynamiques, pressions sur les parois (calculées dans le module Silos) |
| Silo rectangulaire à angles arrondis | À vérifier | aire et périmètre corrigés ; dc = plus petit côté ; pressions de la norme établies pour un silo rectangulaire sans arrondi : effet des arrondis sur les pressions non démontré |
| Silos : produits hors tableau E.1 | À renseigner | pas de valeurs publiques vérifiées trouvées (riz, avoine, colza, tournesol, lait en poudre, cacao, sel…) : produit personnalisé à saisir d'après essais ou fiche fournisseur |
| Zones de neige et de vent par code postal | À vérifier | table par département recopiée d'un cours de l'ENPC (extraits Techniques de l'Ingénieur, 2014, annexes nationales de 2007 avec amendement A1) et relue sur l'image des pages ; l'amendement A2 est par communes : zones à confirmer pour un département partagé (zone la plus défavorable par défaut) ; outre-mer non traité |
| Altitude et terrain automatiques (bouton « Localiser ») | À vérifier | altitude du centre de la commune (IGN, secours Open-Meteo) : un site en relief peut différer de plusieurs dizaines de mètres ; terrain déduit de la densité de population, simple suggestion (la rugosité réelle autour du bâtiment n'est pas dans une base communale) ; services externes non testés en réel depuis l'environnement de développement (réponses simulées) |
| Silos : neige et vent | À vérifier | neige = s × aire en plan ; vent = qp·cf·largeur·hauteur (cf 0,8 cercle, 1,3 rectangle, valeurs de départ à confirmer sur l'EN 1991-1-4 §7.6 et §7.9 : élancement, rugosité, effets d'extrémité) ; qp et s saisis par l'utilisateur ; un seul sens de vent par modèle ; trémie : moitié de la hauteur |
| Poids de l'enveloppe | Estimation | tôle d'épaisseur uniforme ; toit et équipements saisis à la main |

## Assistant Eurocodes

| Point | Statut | Remarque |
|---|---|---|
| Réponses de l'assistant | À vérifier | générées par une IA sans accès au texte officiel des normes : numéros d'articles et valeurs d'AN à contrôler (rappel affiché sous la zone de saisie) |
| Coût et abus de la route /api/assistant | À surveiller | pas de limitation de débit par visiteur : fixer un plafond de dépense sur la console Anthropic |
| Charges d'exploitation par catégorie (table commune, sélecteur) | À vérifier | valeurs q_k et Q_k relevées sur la page EN 1991-1-1 d'icab.eu (annexe nationale) ; E1 = 7,5 kN/m² est la valeur européenne, valeur française non confirmée ; ψ de l'EN 1990 non relus sur la norme |
| Explosion de poussières (module Silo) | Non calculé | champs de saisie seulement (K_st, P_max, P_stat, P_red,max, surface d'évent, force de recul, distance de sécurité, référence de la note) : aucune formule de la NF EN 14491 n'est reprise, le texte de cette norme étant protégé (usage AFNOR non collectif) ; valeurs à fournir par la note de calcul d'évent |
