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
| Poteau, Charges neige / vent, Assemblage, Eaux pluviales, Silo | Script d'origine | `public/legacy/ec3.js` | `app/calculs/legacy/*.html` |

- `lib/ec3/profils.js` : bibliothèque de profilés (IPE, HEA, HEB, HEM, UPN), seule source, partagée avec le script d'origine.
- `lib/ec3/commun.js` : constantes et fonctions EC3 communes (γM, courbes α, χLT, inerties de torsion).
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
