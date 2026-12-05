# Calculs charpente métallique — version Next.js

Même fonctionnalité que `calculs_charpente_ec3.html` et `accueil.html`, servie par Next.js.

- `/` : accueil (photo de charpente, logo ATM, six modules)
- `/calculs` : calculs (ouverture directe d'un onglet avec `/calculs#silo`, `#poutre`, etc.)

## Lancer

```bash
npm install
npm run dev      # développement : http://localhost:3000
npm run build    # production : génère les pages statiques
npm start
```

## Organisation

- `public/legacy/ec3.js` : script de calcul d'origine, inchangé, enveloppé dans `window.initEc3()`.
- `app/calculs/markup.html` : balisage d'origine du calcul.
- `app/calculs/calculs.css` : CSS d'origine du calcul.
- `app/calculs/Ec3Init.js` : composant client qui lance le script après affichage.
- `public/assets/` : photo de fond et logo.
