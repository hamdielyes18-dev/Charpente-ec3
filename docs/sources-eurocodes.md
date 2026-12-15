# Références Eurocodes retenues

Les pages Eurocode transmises par l'utilisateur sont la référence de ce projet pour les actions climatiques et d'exploitation :

| Sujet | Page de référence | Utilisé dans |
|---|---|---|
| Charges d'exploitation, catégories d'usage, garde-corps | icab.eu/guide/eurocode/en1991/en1991-1-1.htm (EN 1991-1-1 et annexe nationale) | `lib/ec3/exploitation.js`, sélecteur « Catégorie d'usage » |
| Neige : régions et valeurs s_k,0 | icab.eu/guide/eurocode/en1991-1-3/ (NA:2007) | `lib/ec3/zonesClimat.js`, `lib/ec3/charges.js` |
| Vent : régions, v_b,0, catégories de terrain | icab.eu/guide/eurocode/en1991-1-4/ (NA:2008) | `lib/ec3/charges.js`, aide « Catégorie de terrain » |

Ces pages sont des présentations : toutes les valeurs restent « À vérifier » avec le texte de la norme (voir `points-a-verifier.md`).
La liste par communes de l'amendement A2 n'y figure pas.

## Textes de référence conservés

Les extraits de ces pages sont gardés dans le dépôt (`docs/references/`), pour que les valeurs du code restent comparables à leur source :

- `exploitation-en1991-1-1.txt` : catégories d'usage, charges d'exploitation, garde-corps ;
- `neige-en1991-1-3.txt` : régions de neige par département et par canton ;
- `vent-en1991-1-4.txt` : régions de vent, v_b,0, catégories de terrain.

Chaque fichier indique son adresse d'origine et sa date de récupération. Ce sont des extraits de pages tierces, pas le texte officiel de la norme.
Le test `tests/references-eurocodes.test.js` vérifie que la table des charges d'exploitation, les vitesses de base et les catégories de terrain du code coïncident avec ces textes ; toute modification d'une valeur doit rester cohérente avec eux.
