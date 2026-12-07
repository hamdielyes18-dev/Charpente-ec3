# Validation des modules béton armé contre les programmes EGF BTP

Les programmes Excel d'EGF BTP (H. Thonier) servent ici de **référence de comparaison**. Nos calculs sont écrits à
partir des normes (NF EN 1992-1-1 + AN, NF EN 1997-1) ; aucun tableau EGF n'est recopié. Seules les valeurs
numériques des exemples publiés ont été relues (résultats en cache, macros non exécutées). Les comparaisons
automatiques sont dans `tests/validation-egf.test.js`.

Légende : ✅ concordance (écart < 1 %), ≈ écart expliqué par une hypothèse différente, ⚠ divergence à arbitrer.

## 104, 105 et 146 – Poinçonnement

| Grandeur | EGF | Application | Écart |
|---|---|---|---|
| 104 : u_1 ; aire intérieure | 4,53628 m ; 1,49917 m² | identiques | 0 |
| 104 : v_Rd,c (σ_cp = 2,5 MPa) ; v_Ed ; v_Rd,max | 0,74497 ; 1,17764 ; 3,6 MPa | identiques | 0 |
| 104 : f_ywd,ef ; A_sw/s_r | 292,5 MPa ; 63,99 cm²/m | identiques | 0 |
| 105 : u_0 ; u_1 ; v_Ed,0 ; v_Ed ; v_Rd,c | 4,555 ; 9,582 m ; 1,691 ; 0,804 ; 0,4906 MPa | identiques | < 0,1 % |
| 105 : u_out ; A_sw/s_r | 15,705 m ; 79,60 cm²/m | identiques | < 0,2 % |
| 146 : Δu_1 ; Δu_0 (trémie) | 0,6079 ; 0,1274 m | 0,6072 ; 0,1267 m | −0,1 % ; −0,6 % |
| 146 : u_1 ; v_Rd,c ; v_Ed | 2,9054 m ; 0,7473 ; 0,7317 MPa | 2,9061 m ; 0,7473 ; 0,7315 MPa | < 0,1 % |

EGF calcule V_Ed à partir de l'aire reprise (coefficient de continuité, dégression α_A) ; l'application demande V_Ed
directement. Pour un poteau rectangulaire armé, EGF assimile le contour extérieur à un cercle (r_out = u_out/2π) et limite
s_r à 0,6d ; nous suivons le contour réel et s_r = 0,75d (§9.4.3(1)).

## 108 – Plaque de Navier

| Grandeur | EGF | Nous | |
|---|---|---|---|
| Charge uniforme 6,75 kPa, 12 × 12 m, M centre | 35,8 kN·m/m | 35,8 | ✅ |
| Charge concentrée, M centre (série à 15 termes, réglage EGF) | −3,05 | −3,05 (reproduction indépendante) | ✅ |
| Idem, série convergée | — | −13,5 | ⚠ EGF |

La série d'EGF tronquée à 15 termes ne converge pas sous une charge concentrée ; notre module (charge uniforme)
utilise 199 termes.

## 111 – Poteau (courbure nominale)

| Grandeur | EGF | Nous | |
|---|---|---|---|
| λ ; n ; ω | 51,96 ; 0,0734 ; 0,199 | identiques | ✅ |
| λ_lim (A = 1/(1 + 0,2φ_ef), B = √(1 + 2ω)) | 52,48 | 52,48 | ✅ (corrigé) |
| K_r | 1,409 | ≤ 1 | ⚠ EGF |

**Correction apportée :** λ_lim utilise désormais A et B calculés (§5.8.3.1) au lieu des valeurs par défaut 0,7 et
1,1, trop pénalisantes. **Divergence EGF :** K_r n'y est pas plafonné à 1 (éq. 5.36 l'impose) ; nous gardons K_r ≤ 1.

## 112 – Semelle isolée 1,6 × 1,6 × 0,4 m, N_Ed = 960 kN

| Grandeur | EGF | Nous | |
|---|---|---|---|
| k ; v_min | 1,7474 ; 0,4042 | identiques | ✅ |
| Taux de poinçonnement | 0,6461 | 0,6467 | ✅ |
| Aciers (mm²) | 873 / 904 (EC2 §9.8.2.2) | 986 / 1019 (bielles) | ≈ +5 à +13 % |
| l_b (mm) | 334 / 391 (α, σ_s réelle) | 484 (l_b,rqd sous f_yd) | ≈ prudent |

## 121 – Mur de soutènement H = 4 m

| Grandeur | EGF | Nous | |
|---|---|---|---|
| P_a ; P_q ; H_d (kN/m) | 47,95 ; 6,66 ; 74,73 | 48,00 ; 6,67 ; 74,80 | ✅ (K_a = 1/3 contre 0,333) |
| M_Ed voile ; A_s voile | 85,41 kN·m ; 803 mm² | 85,49 ; 804 | ✅ |
| Terres aval sur le patin | 16,2 kN/m | 16,2 | ✅ (ajouté) |
| Résistance au glissement | 67,9 + butée 7,2 | 64,0 | ≈ prudent |
| M talon ; M patin | 35,3 ; 48,5 | 29,9 ; 55,1 | ≈ |

**Correction apportée :** saisie de la hauteur de terre au-dessus du patin (poids favorable en stabilité et dans le
moment du patin). **Écarts assumés :** EGF compte la surcharge q sur le talon et la butée comme favorables au
glissement ; l'EN 1997-1 prend une action variable favorable nulle et nous négligeons la butée (sol aval pouvant être
excavé). Les moments de semelle diffèrent par la répartition des contraintes (Meyerhof uniforme non pondéré chez
EGF, trapèze ELU chez nous).

## 128 – Effort tranchant et reprise de bétonnage (b_w = 0,25 m, d = 0,47 m, C25/30, cot θ = 1,5)

| Grandeur | EGF | Application | Écart |
|---|---|---|---|
| A_sw/s pour V = 145,63 kN | 5,279 cm²/m | 5,279 cm²/m | 0 |
| V_Rd,max | 0,43927 MN | 0,43927 MN | 0 |
| (A_sw/s)min = 0,08√f_ck/f_yk·b_w | 2,0 cm²/m | 2,0 cm²/m | 0 |
| v_0 = c·f_ctd + μ·σ_n (rugueuse, σ_n = 0,1998 MPa) | 0,6252 MPa | 0,6187 MPa | −1,0 % |

L'écart sur v_0 vient de f_ctd : EGF prend f_ctk,0,05 = 0,7 × 2,6 (f_ctm arrondi du tableau 3.1), nous f_ctm = 0,30·f_ck^(2/3) = 2,56 MPa.
EGF trace en plus l'épure de répartition des cadres le long de la travée, que ce module (calcul en une section) ne reproduit pas.
Pour une surface très lisse, EGF retient c = 0,10 ; nous prenons c = 0,025 (bas de la plage de l'EC2, côté sécurité).

## 137 et 196 – Poteau circulaire

| Grandeur | EGF | Nous | |
|---|---|---|---|
| 137 : 7 points (N_Rd ; M_Rd) du diagramme d'interaction, D = 0,60 m, 6 HA16 | — | écarts ≤ 1,3 % (souvent < 0,5 %) | ✅ |
| 196 : N_Rd du poteau D = 0,30 m, l0 = 1,895 m, 6 HA8, φ_ef = 1,36 | 963 kN (méthode générale) | 1 070 kN (courbure nominale) | ⚠ +11 % |

EGF 196 applique la méthode générale (§5.8.6 : lois non linéaires, fluage) **et** une imperfection forfaitaire
e_i = 20 mm ajoutée à e2. Nous appliquons la courbure nominale (§5.8.8) avec e_i = l0/400 = 4,7 mm et l'excentricité
minimale e0 = 20 mm du §6.1(4), qui n'est pas cumulée. Les deux sont conformes à l'EC2, mais la nôtre est ici moins
sévère : pour un poteau court et très comprimé, le résultat est à recouper.

## 168 – Dispense de calcul de flèche (dalle 7,15 m)

| Grandeur | EGF | Nous | |
|---|---|---|---|
| k2 = 7/l (portée > 7 m) | 0,979 | 0,979 | ✅ (ajouté) |
| k3 | 1,202 (σ_s estimée) | 500/f_yk·A_s,prov/A_s,req | ≈ prudent |
| k0 (ρ = 0,48 % < ρ0) | 29,19 | 24,98 (ρ pris ≥ ρ0) | ≈ prudent |

**Correction apportée :** facteur 7/l_x pour les portées de plus de 7 m. **Écart assumé :** pour ρ < ρ0, EGF
extrapole le tableau 7.4NF ; nous retenons la valeur « béton faiblement sollicité » (ρ = ρ0), plus prudente.

## 183 – Poutre continue (3 × 5 m entre nus, h = 0,17 m, appuis de 0,30 m, sans redistribution)

| Grandeur | EGF | Application | Écart |
|---|---|---|---|
| l_eff ; g_0 ; M_0 | 5,17 m ; 4,25 kN/m ; 36,209 kN·m | identiques | 0 |
| M sur appui 2 (travées 1 et 2 chargées) | −30,638 kN·m | −30,638 kN·m | 0 |
| M max travée 1 ; travée 2 | 25,222 ; 12,254 kN·m | identiques | 0 |

EGF limite les cas de charge à quatre combinaisons ; l'application examine les 2^N combinaisons (même résultat ici).
La redistribution et le moment au nu d'EGF ne sont pas reproduits terme à terme (règle d'application différente) ;
les quantités d'acier et de coffrage d'EGF ne sont pas calculées.

## 191 – Voile (compression hors plan)

| Grandeur | EGF | Nous | |
|---|---|---|---|
| Φ, voile 1 (h_w = 0,20 m, e_tot = 20 mm, l0 = 1,63 m) | 0,644 (1,07 ; 0,026) | 0,749 (1,14 ; 0,02) | ⚠ |

EGF utilise Φ = 1,07(1 − 2e/h_w) − 0,026·l0/h_w ; l'EN 1992-1-1 (12.11) donne 1,14 et 0,02. Nous n'avons pas trouvé
de texte de l'AN française qui modifie ces coefficients : **à confirmer** avec l'AN en vigueur. Le programme EGF
vérifie par ailleurs un ensemble de voiles en I ou en U avec ailes efficaces (tableau 12.1), hors du champ de notre
module (voile rectangulaire isolé).

## 170 – Descente de charges (8 niveaux, k = 1,15, dégression saisie)

| Grandeur | EGF | Nous | |
|---|---|---|---|
| ΣG, ΣQ, N_Ed, σ à chaque niveau | — | identiques (écart < 10⁻⁶) | ✅ |
| Charges g' saisies (0,45 à 1,28 kN/m²) | non reprises dans G | comptées | ⚠ EGF |

Dans l'exemple publié, G dalle = 1,15·25·7,56 = 217,35 kN : les charges g' saisies n'entrent pas dans G. La
comparaison est faite avec g' = 0 ; notre module les compte.

## 198 et 136 – Ancrages

| Grandeur | EGF | Nous | |
|---|---|---|---|
| 198, HA16 droite : f_bd ; l_b,rqd ; α2 ; α5 ; l_bd | 2,693 ; 465,4 ; 0,916 ; 0,85 ; 362,2 mm | identiques | ✅ |
| 198, HA16 crochet : l_b,rqd ; l_bd | 642,7 ; 546,3 mm | identiques | ✅ |
| 136, fil HA10 de treillis : α2 ; α3 ; l_bd | 0,775 ; 0,928 ; 286,5 mm | 0,775 ; 0,928 ; 290 mm | ✅ (f_ctm arrondi chez EGF) |

Mandrin : EGF prend a_b = min(a + φ ; c1 + φ/2) ; l'EC2 (§8.3(3)) définit a_b comme la **moitié** de l'entraxe,
que nous retenons (mandrin plus grand, côté sécurité).

## 203 – Enrobage (XC4 + XS2, C40/50, 50 ans)

| Grandeur | EGF | Application | Écart |
|---|---|---|---|
| XC4 : classe structurale | S3 | S3 | 0 |
| XC4 : c_min,dur | 25 mm | 25 mm | 0 |
| XS2 : classe structurale | S3 (AN, tableau 4.3NF) | S4 (tableau 4.3N recommandé) | 1 classe |
| XS2 : c_min,dur | 35 mm | 40 mm (35 mm avec S3 imposée) | +5 mm |

L'écart sur XS2 vient du seuil de résistance : C45/55 dans le tableau 4.3N recommandé, plus bas dans l'annexe nationale
française. Le résultat de l'application est du côté de la sécurité ; la classe structurale peut être imposée dans l'interface.

## 205 – Semelle filante, N_Ed = 306,75 kN/m

| Grandeur | EGF | Nous | |
|---|---|---|---|
| A_s (mm²/m) | 281 (moments) | 284 (bielles) | ✅ |
| l_b,rqd (mm) | 400 | 404 | ✅ |
| v_min (d = 250 mm) | 0,4563 MPa | 0,4563 | ✅ |
| Effort tranchant | v_Ed = 0,196 MPa à 15d/16 | 0,178 MPa à d (d = 265 mm) | ≈ |

**Correction apportée :** vérification de l'effort tranchant des semelles filantes (absente auparavant).
