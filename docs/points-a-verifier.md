# Revue des points « À vérifier » (béton armé)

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
| Treillis : L_cr = longueur d'épure | Prudent | l'annexe BB permet 0,9·L |
| Portique : traverse avec C_m = 1 et C1 = 1 | Prudent | |
| Portique : limites ELS L/200 et h/150 | À confirmer | valeurs de l'AN française utilisées couramment |
| Portique : c_pe moyens par versant | À saisir | EN 1991-1-4 §7.2 ; zones locales F et G non traitées |
| Plancher : poutre principale chargée des deux côtés | Choix | pour une poutre de rive, diviser les charges par deux |

## Vent par zones, doubles cornières, pied de poteau

| Point | Statut | Remarque |
|---|---|---|
| c_pe,10 des tableaux 7.1 à 7.4 (valeurs recommandées) | À confirmer | l'AN française peut les modifier |
| Interpolation en pente entre valeurs de signes opposés | Prudent | la valeur la plus défavorable des deux pentes encadrantes est retenue |
| Facteur 0,85 de manque de corrélation (§7.2.2(3)) | Prudent | non appliqué |
| Doubles cornières : excentricité côté support négligée | Usuel | à confirmer pour des cornières épaisses |
| Pied de poteau : β_j = 2/3, pas d'effet de levier | Usuel | calage courant, platine sur béton |
| Pied de poteau : ancrage des tiges (EN 1992-4) | Non traité | à vérifier séparément |

## Tubes standard (Poutre, Poteau)

| Point | Statut | Remarque |
|---|---|---|
| Fabrication des tubes standard (EN 10219 formés à froid ou EN 10210 finis à chaud) | À confirmer | courbe c retenue par défaut, côté sécurité |
| Tubes ronds : M_N = M_pl·(1 − n) | Prudent | relation plus favorable non utilisée |
| Tubes ronds : k_zz des sections rectangulaires (tableau B.1) | À vérifier | le tableau B.1 vise les sections creuses rectangulaires |
| Caractéristiques calculées à partir des dimensions | Contrôlé | écart < 0,3 % avec les catalogues EN 10219-2 sur les exemples testés |
| Portique en tubes | Non traité | module Portique limité aux profilés en I |

## Bois (EN 1995-1-1)

| Point | Statut | Remarque |
|---|---|---|
| Caractéristiques EN 338:2016 (C18, C24, C30) | À confirmer | f_t,0,k et f_v,k différents dans l'EN 338:2009 ; C18 f_v,k = 3,4 MPa à vérifier |
| Classes de durée : exploitation moyen terme, neige (≤ 1000 m), entretien et vent court terme | À confirmer | annexe nationale française NF EN 1995-1-1/NA |
| Déversement en flexion déviée : σ_m,y/(k_crit·f_m,y,d) + k_m·σ_m,z/f_m,z,d | À vérifier | cumul simple, non écrit tel quel dans l'EC5 |
| k_c,90 = 1 sur appui | Prudent | 1,5 (massif) ou 1,75 (lamellé-collé) admis sous conditions |
| Limites de flèche L/300 et L/250 par défaut | À adapter | tableau 7.2 et AN selon l'élément |
| Entailles, assemblages, feu (EN 1995-1-2) | Non traité | |

## Soudures (EN 1993-1-8)

| Point | Statut | Remarque |
|---|---|---|
| f_u S355 = 510 MPa (EN 1993-1-1 tableau 3.1) | Incohérence | Doubles cornières et Pied de poteau retiennent 490 MPa |
| Gorge maximale 0,7·t_min | Pratique | pas une règle de l'EN 1993-1-8 |
| Moment repris élastiquement par les cordons | Usuel | |

## Retrait des références BAEL / NF P06-001

| Point | Statut | Remarque |
|---|---|---|
| Descente de charges : majoration de continuité k = 1,10 à 1,15 | À justifier | usage hérité, non prévu par l'EC2 ; k = 1 avec calcul en poutre continue sinon |
| Validation EGF 170 : charges permanentes seules comparées | Modifié | l'exemple publié utilise la dégression NF P06-001, retirée |

## Interface : vues 3D

| Point | Statut | Remarque |
|---|---|---|
| Vues 3D des modules | Reliées aux saisies | dimensions principales à l'échelle (portées, sections, profilés, nombres d'éléments) ; contrôlé dans le navigateur : les 44 vues changent quand une donnée change |
| Armatures, cadres, soudures dans les vues 3D | À vérifier | épaisseur minimale d'affichage (non à l'échelle) ; nombre et espacement des cadres et des barres indicatifs, pas ceux du calcul |
| Scènes sans donnée géométrique saisie (charges neige-vent, descente de charges, fluage, feu) | Illustratives | bâtiment ou élément type ; seules les valeurs rappelées dans la légende viennent du module |

## Assistant Eurocodes

| Point | Statut | Remarque |
|---|---|---|
| Réponses de l'assistant | À vérifier | générées par une IA sans accès au texte officiel des normes : numéros d'articles et valeurs d'AN à contrôler (rappel affiché sous la zone de saisie) |
| Coût et abus de la route /api/assistant | À surveiller | pas de limitation de débit par visiteur : fixer un plafond de dépense sur la console Anthropic |
