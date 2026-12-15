# Références Eurocodes retenues

Les pages Eurocode transmises par l'utilisateur sont la référence de ce projet pour les actions climatiques et d'exploitation :

| Sujet | Page de référence | Utilisé dans |
|---|---|---|
| Charges d'exploitation, catégories d'usage, garde-corps | icab.eu/guide/eurocode/en1991/en1991-1-1.htm (EN 1991-1-1 et annexe nationale) | `lib/ec3/exploitation.js`, sélecteur « Catégorie d'usage » |
| Neige : régions et valeurs s_k,0 | icab.eu/guide/eurocode/en1991-1-3/ (NA:2007) | `lib/ec3/zonesClimat.js`, `lib/ec3/charges.js` |
| Vent : régions, v_b,0, catégories de terrain | icab.eu/guide/eurocode/en1991-1-4/ (NA:2008) | `lib/ec3/charges.js`, aide « Catégorie de terrain » |

Ces pages sont des présentations : toutes les valeurs restent « À vérifier » avec le texte de la norme (voir `points-a-verifier.md`).
La liste par communes de l'amendement A2 n'y figure pas.
