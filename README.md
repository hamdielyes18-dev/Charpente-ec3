# Calculs charpente métallique — version Next.js

Outil d'essai, à valider avant tout usage professionnel.

- `/` : accueil (photo de charpente, logo ATM, six modules)
- `/calculs` : calculs (ouverture directe d'un onglet avec `/calculs#silo`, `#poutre`, etc.)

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
Chaque module est séparé en deux couches :
les calculs (fonctions pures, testées, sans affichage) et l'interface React.

| Module | État | Calculs | Interface |
|---|---|---|---|
| Poutre | **Migré** | `lib/ec3/poutre.js` | `app/calculs/poutre/` |
| Poteau | **Migré** | `lib/ec3/poteau.js` | `app/calculs/poteau/` |
| Charges neige / vent | **Migré** | `lib/ec3/charges.js` | `app/calculs/charges/` |
| Assemblage boulonné | **Migré** | `lib/ec3/assemblage.js` | `app/calculs/assemblage/` |
| Eaux pluviales | **Migré** | `lib/ec3/pluvial.js` | `app/calculs/pluvial/` |
| Silo rectangulaire | **Migré (formules corrigées)** | `lib/ec3/silo.js` | `app/calculs/silo/` |

- `lib/ec3/profils.js` : bibliothèque de profilés (IPE, HEA, HEB, HEM, UPN).
- `lib/ec3/commun.js` : constantes et fonctions EC3 communes (γM, courbes α, χ, χLT, inerties de torsion).
- `app/calculs/commun/Resultats.js` : affichage commun (verdict, ligne de vérification, copie de la note, champs).
- `lib/format.js` : format des nombres en français.
- `tests/` : tests `node:test`, sans dépendance.
- `app/calculs/Calculs.js` : en-tête et onglets (React).
- `next.config.mjs` : `reactStrictMode` réactivé (il était coupé pour le script d'origine).
- `app/calculs/calculs.css` : styles de la page des calculs.
- `public/assets/` : photo de structure (accueil) et logo.

## Module Charges neige / vent

Migré sans changement de formule ni de valeur : les cinq résultats (s, qb, ce(z), qp, w) sont identiques à ceux du script
d'origine sur cinq jeux de données (`tests/charges.test.js`). Le détail des calculs affiche en plus z0, zmin et kr, et signale
quand z est remplacé par zmin. La recherche par code postal du cahier des charges n'est pas faite : elle attend le fichier
`communes_charges_lookup.json`.

## Module Assemblage boulonné

Migré sans changement de formule ni de valeur : résistances F_v,Rd, F_b,Rd, F_t,Rd et les quatre taux identiques à ceux du
script d'origine sur quatre jeux de données (`tests/assemblage.test.js`), et contrôlées sur les valeurs usuelles des
tableaux de boulons (M16 8.8 : 60,3 kN par plan ; M20 8.8 : 94,1 kN par plan, 141,1 kN en traction). Le détail affiche en
plus les trois termes du minimum de α_b. Limites inchangées : catégorie A seulement, k1 = 2,5 (pince e2 et entraxes non
vérifiés), boulon de rive seulement (pas de α_d = p1/3d0 − 1/4), trou normal d0 = d + 2 mm.

## Module Eaux pluviales

Migré sans changement de tableau ni de méthode : sections, diamètres et verdicts identiques à ceux du script d'origine sur
sept jeux de données (`tests/pluvial.test.js`), dont les cas limites (diamètre minimal imposé, pente hors tableau, surface hors
tableau). Ajouts d'affichage : avertissement quand la pente est inférieure à 1 mm/m (la colonne 1 mm/m est alors retenue, ce
qui sous-estime la section), et mention du diamètre lu dans le tableau quand le diamètre minimal saisi l'emporte.

Point à vérifier : les listes du tableau 3 (revêtement d'étanchéité) commencent à 170 mm. Pour une petite toiture-terrasse,
le module retient donc 170 mm même quand un diamètre plus faible suffirait au sens du tableau 2.

## Module Silo rectangulaire

Migré **avec trois corrections de formules** (EN 1991-4, §5.2.1, remplissage des silos élancés). L'ancien script donnait
des résultats faux, ce que montre l'équilibre vertical du grain (poids = p_v·A + U·n_zSk) : sur le cas par défaut (blé,
6 × 6 m, h_c = 15 m, paroi D2), l'ancien script donnait 106,18·36 + 24·567,71 ≈ 17 447 kN pour un poids de 4 860 kN.

1. p_ho = γ·K·z_o (éq. 5.4) : le script prenait γ·z_o (facteur K oublié).
2. n_zSk = μ·p_ho·(z − z_o·Y_J) (éq. 5.7) : le facteur μ manquait.
3. s = π·d_c/16 ≈ 0,2·d_c (éq. 5.12) : le script prenait d_c/16.

| Cas par défaut, à la base | Ancien script | Nouveau |
|---|---|---|
| p_hf (kN/m²) | 57,34 | 30,96 |
| p_wf (kN/m²) | 21,79 | 11,77 |
| p_vf (kN/m²) | 106,18 | 57,34 |
| n_zSk (kN/m) | 567,71 | 116,49 |
| p_pf (kN/m²) | 5,39 | 2,91 |
| p_pf,nc (kN/m²) | 1,94 | 1,05 |
| s (m) | 0,38 | 1,18 |

Tests (`tests/silo.test.js`) : asymptotes de Janssen, équilibre vertical à toute profondeur, pression hydrostatique près de
la surface, valeurs de référence d'un calcul indépendant (script Python écrit à part). Le détail affiche le contrôle
d'équilibre.

Points à vérifier : d_c pris égal à 4A/U (figure 1.1d à confirmer pour une section rectangulaire) ; K et μ moyens du
tableau E.1, alors que le tableau 3.1 demande pour la pression horizontale maximale K majoré (a_K) et μ minoré (a_μ) —
les pressions sont donc probablement un peu sous-estimées. Non traités : silos intermédiaires et peu élancés (§5.3),
charges de vidange (§5.2.2), coefficients partiels.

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
- C1 = 1,88 − 1,40ψ + 0,52ψ² ≤ 2,70 : formule approchée usuelle, absente de l'EN 1993-1-1 ;
- W_pl,z calculé sans congés (≈ 1 % sous le catalogue, côté sécurité) ;
- section : moments maximaux supposés simultanés (côté sécurité) ; effort tranchant non pris en compte ;
- non traités : UPN (sections non symétriques), classe 4, charges transversales en travée, conditions d'encastrement.

## Version page unique (claude.ai)

`npm run artifact` construit dans `artifact/dist/` une version autonome de l'application (accueil + calculs dans une
seule page, navigation par ancre `#poutre`, `#poteau`, …), publiée comme page privée sur claude.ai. Elle reprend les
mêmes composants et calculs que l'application Next.js (`artifact/entree.js`, regroupement par esbuild).
