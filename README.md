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

Migration vers React en cours, module par module. Chaque module migré est séparé en deux couches :
les calculs (fonctions pures, testées, sans affichage) et l'interface React.

| Module | État | Calculs | Interface |
|---|---|---|---|
| Poutre | **Migré** | `lib/ec3/poutre.js` | `app/calculs/poutre/` |
| Poteau | **Migré** | `lib/ec3/poteau.js` | `app/calculs/poteau/` |
| Charges neige / vent, Assemblage, Eaux pluviales, Silo | Script d'origine | `public/legacy/ec3.js` | `app/calculs/legacy/*.html` |

- `lib/ec3/profils.js` : bibliothèque de profilés (IPE, HEA, HEB, HEM, UPN).
- `lib/ec3/commun.js` : constantes et fonctions EC3 communes (γM, courbes α, χ, χLT, inerties de torsion).
- `app/calculs/commun/Resultats.js` : affichage commun (verdict, ligne de vérification, copie de la note, champs).
- `lib/format.js` : format des nombres en français.
- `tests/` : tests `node:test`, sans dépendance.
- `app/calculs/Calculs.js` : onglets (React). Pose le balisage d'origine des modules non migrés et lance `public/legacy/ec3.js`.
- `app/calculs/calculs.css` : CSS d'origine du calcul.
- `public/assets/` : photo de fond et logo.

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
