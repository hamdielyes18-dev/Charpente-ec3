"use client";

// Planchers préfabriqués : un composant pour les trois familles (poutrelles et entrevous, prédalles, dalles alvéolées), chacune
// étant un onglet du domaine Préfabriqué. Calculs dans lib/prefa/planchers.js, gammes des fabricants dans lib/prefa/gammes.js.
import { useMemo, useRef, useState } from "react";
import { useVue3D } from "../../vue3d-donnees.js";
import { Bibliotheque } from "../Bibliotheque.js";
import { calculerPlancherPrefa, TYPES, SURFACES, POUTRELLES, ALVEOLAIRES } from "../../../lib/prefa/planchers.js";
import { POUTRELLES_DTA, ALVEOLAIRES_RECTOR, FABRICANTS_PREFA, SOURCE_RECTOR_DTA, SOURCE_RECTOR_DA, CAS_DTA, KP1_GP_SYSTEMES, SEAC_GF, ALVEOLAIRES_KP1,
  KP1_DA_USAGES, SOURCE_KP1_GP, SOURCE_KP1_DA, SOURCE_SEAC, SEAC_PREDALLES, SEAC_PLANCHER_PSE } from "../../../lib/prefa/gammes.js";
import { CLASSES_BETON } from "../../../lib/ba/materiaux.js";
import { fmt } from "../../../lib/format.js";
import { Verdict, BoutonCopier, Champ, ChoixCategorie } from "../../calculs/commun/Resultats.js";
import { Choix, TableVerifs } from "../../beton/commun/Outils.js";

// Poids indicatif d'une dalle alvéolée (kN/m²) interpolé sur les valeurs génériques selon la hauteur (À vérifier)
const poidsAlveolaire = h => {
  const t = ALVEOLAIRES, i = Math.max(1, t.findIndex(a => a.h >= h));
  const [a, b] = i < 0 ? [t[t.length - 2], t[t.length - 1]] : [t[i - 1], t[i]];
  return a.G0 + (b.G0 - a.G0) * (h - a.h) / (b.h - a.h);
};

function ModulePlancherPrefa({ id, type }) {
  const k = { poutrelles: "pf", predalle: "pd", alveolaire: "pa" }[type];   // préfixe des identifiants (trois onglets)
  const [L, setL] = useState("4.8"), [G2, setG2] = useState("1.4"), [Q, setQ] = useState("1.5"), [psi2, setPsi2] = useState("0.3"), [catQ, setCatQ] = useState("A-plancher");
  // Poutrelles
  const [produitP, setProduitP] = useState(POUTRELLES_DTA.find(p => p.montage === "16+4 Rectolight 2" && p.poutrelle === "134").id);
  const [expo, setExpo] = useState("XC1");
  const [e, setE] = useState("0.6"), [ht, setHt] = useState("200"), [G0p, setG0p] = useState("2.85"), [MRdP, setMRdP] = useState(""), [VRdP, setVRdP] = useState("");
  // Prédalle
  const [hp, setHp] = useState("50"), [hc, setHc] = useState("150"), [As, setAs] = useState("503"), [c, setC] = useState("20"), [phi, setPhi] = useState("8");
  const [fck, setFck] = useState("25"), [surface, setSurface] = useState("rugueuse"), [Asi, setAsi] = useState("0"), [Lprov, setLprov] = useState("");
  // Dalle alvéolée
  const [usageKP1, setUsageKP1] = useState(""), [essieu, setEssieu] = useState("");
  const [produitA, setProduitA] = useState("rector-SCF24"), [hA, setHA] = useState("265"), [G0a, setG0a] = useState("3.7"), [hcA, setHcA] = useState("50");
  const [MRdA, setMRdA] = useState(""), [VRdA, setVRdA] = useState("");
  const refResultats = useRef(null), refDetail = useRef(null);

  const dtaP = POUTRELLES_DTA.some(p => p.id === produitP), libreP = produitP === "libre", saisieP = !dtaP, libreA = produitA === "libre";
  const kp1A = produitA.startsWith("kp1-");
  const r = useMemo(() => calculerPlancherPrefa({
    type, L: +L, G2: +G2, Q: +Q, psi2: +psi2,
    produit: type === "poutrelles" ? (libreP ? null : produitP) : type === "alveolaire" ? (libreA ? null : produitA) : null,
    exposition: expo, e: +e, ht: +ht, G0: type === "poutrelles" ? +G0p : +G0a, usageKP1, essieu: +essieu, MRd: type === "poutrelles" ? +MRdP : +MRdA, VRd: type === "poutrelles" ? +VRdP : +VRdA,
    hp: +hp, hc: type === "alveolaire" ? +hcA : +hc, As: +As, c: +c, phi: +phi, fck: +fck, surface, Asi: +Asi, Lprov: +Lprov, h: +hA,
  }), [type, L, G2, Q, psi2, produitP, libreP, expo, e, ht, G0p, MRdP, VRdP, hp, hc, As, c, phi, fck, surface, Asi, Lprov, produitA, libreA, hA, G0a, hcA, MRdA, VRdA, usageKP1, essieu]);

  useVue3D(id, { type, L, hp, hc, h: type === "alveolaire" ? (r.h ?? hA) : null, ht: r.ht ?? ht, e: r.e ?? e, hcA });
  return (
    <section id={id} className="panel active">
      <div className="card">
        <h2>1. Portée et charges</h2>
        <div className="grid">
          <Champ id={`${k}-L`} label="Portée entre nus d'appuis L (m)" valeur={L} onChange={setL} min="1" step="0.1" aide="Travée isostatique." />
          <Champ id={`${k}-G2`} label={<>Charges permanentes ajoutées G<sub>2</sub> (kN/m²)</>} valeur={G2} onChange={setG2} min="0" step="0.1"
            aide="Revêtements, chape, cloisons, plafond (hors poids propre du plancher)." />
          <ChoixCategorie id={`${k}-cat`} valeur={catQ} codes={["A-plancher","B","C1","C2","C3","C4","C5","D1","D2","E1"]} onChoix={(code, c) => { setCatQ(code); if (c) { setQ(String(c.qk)); setPsi2(String(c.psi2)); } }} />
          <Champ id={`${k}-Q`} label="Charge d'exploitation Q (kN/m²)" valeur={Q} onChange={v => { setQ(v); setCatQ(""); }} min="0" step="0.5" />
          <Choix id={`${k}-psi2`} label={<>Coefficient ψ<sub>2</sub></>} valeur={psi2} onChange={setPsi2}
            options={[["0.3", "0,3 (habitation, bureaux)"], ["0.6", "0,6 (réunion, commerces, parkings)"], ["0.8", "0,8 (stockage)"]]} />
        </div>
      </div>

      <div className="card">
        <h2>2. Produit</h2>
        {type === "poutrelles" && (
          <div className="grid">
            <Choix id={`${k}-prodP`} label="Montage et poutrelle" valeur={produitP} onChange={v => { setProduitP(v); const g = KP1_GP_SYSTEMES.find(p => p.id === v); if (g) { setG0p(String(g.G0)); setHt(String(g.ht)); } }}
              options={[...POUTRELLES_DTA.map(p => [p.id, `Rector ${p.nom}`]), ...KP1_GP_SYSTEMES.map(p => [p.id, `${p.nom} — sans étais`]),
                ...SEAC_GF.map(p => [p.id, p.nom]), ["libre", "Autre fabricant : saisie des valeurs de la fiche"]]}
              aide={dtaP ? <>Valeurs d'utilisation du {SOURCE_RECTOR_DTA.titre}.</> : produitP.startsWith("kp1") ? <>Longueurs maximales sans étais : {SOURCE_KP1_GP.titre}.</>
                : produitP.startsWith("seac") ? <>Portées maximales annoncées : {SOURCE_SEAC.titre}.</> : "Valeurs de la fiche ou de l'Avis Technique du fabricant."} />
            {dtaP && <Choix id={`${k}-expo`} label="Classe d'exposition" valeur={expo} onChange={setExpo}
              options={[["XC1", "XC1 (intérieur sec)"], ["XC2", "XC2 à XC4, XD, XS (non-décompression)"]]} />}
            {saisieP && <>
              {libreP && <Choix id={`${k}-mont`} label="Hauteur de plancher (valeur indicative du poids)" valeur={ht} onChange={v => { setHt(v); setG0p(String(POUTRELLES.find(p => String(p.he + p.hc) === v)?.G0 ?? G0p)); }}
                options={POUTRELLES.map(p => [String(p.he + p.hc), `${p.id} (≈ ${fmt(p.G0, 2)} kN/m², entrevous béton)`])} />}
              <Champ id={`${k}-G0p`} label={<>Poids propre du plancher G<sub>0</sub> (kN/m²)</>} valeur={G0p} onChange={setG0p} min="0.5" step="0.05" aide="Valeur de la fiche du fabricant (valeur KP1 proposée : indicative, à vérifier)." />
              <Champ id={`${k}-e`} label="Entraxe des poutrelles (m)" valeur={e} onChange={setE} min="0.3" step="0.01" />
              <Champ id={`${k}-MRdP`} label={<>M<sub>Rd</sub> par poutrelle (kN·m)</>} valeur={MRdP} onChange={setMRdP} min="0" step="0.5" placeholder="fiche du fabricant" />
              <Champ id={`${k}-VRdP`} label={<>V<sub>Rd</sub> par poutrelle (kN)</>} valeur={VRdP} onChange={setVRdP} min="0" step="0.5" placeholder="fiche du fabricant" />
            </>}
          </div>
        )}
        {type === "predalle" && (<>
          <div className="grid">
            <Champ id={`${k}-hp`} label={<>Épaisseur de la prédalle h<sub>p</sub> (mm)</>} valeur={hp} onChange={setHp} min="40" step="5" aide="Prédalles BA courantes : 50 à 80 mm." />
            <Champ id={`${k}-hc`} label={<>Béton coulé en place h<sub>c</sub> (mm)</>} valeur={hc} onChange={setHc} min="40" step="10" />
            <Champ id={`${k}-As`} label={<>Armatures de la prédalle A<sub>s</sub> (mm²/m)</>} valeur={As} onChange={setAs} min="50" step="10" />
            <Champ id={`${k}-c`} label="Enrobage inférieur c (mm)" valeur={c} onChange={setC} min="10" step="5" />
            <Champ id={`${k}-phi`} label="Diamètre des barres φ (mm)" valeur={phi} onChange={setPhi} min="5" step="1" />
            <Choix id={`${k}-fck`} label="Béton" valeur={fck} onChange={setFck} options={CLASSES_BETON.map(b => [String(b.fck), b.nom])} />
            <Choix id={`${k}-surf`} label="État de surface de la prédalle" valeur={surface} onChange={setSurface} options={Object.entries(SURFACES).map(([k, s]) => [k, s.nom])} />
            <Champ id={`${k}-Asi`} label={<>Aciers traversant l'interface A<sub>si</sub> (mm²/m²)</>} valeur={Asi} onChange={setAsi} min="0" step="50"
              aide="Diagonales des raidisseurs ancrées de part et d'autre ; 0 si non justifiées." />
            <Champ id={`${k}-Lprov`} label="Portée maximale sans étai en phase provisoire (m)" valeur={Lprov} onChange={setLprov} min="0.5" step="0.1"
              placeholder="fiche ou plan d'étaiement" aide="Valeur du fabricant (plan de préconisation) : donne le nombre de files d'étais." />
          </div>
          <p className="hint">Prédalles précontraintes SEAC ({SEAC_PREDALLES.atec}) : largeur {fmt(SEAC_PREDALLES.largeur, 2)} m, épaisseurs {SEAC_PREDALLES.epaisseurs.map(x => x / 10).join(", ")} cm,
            béton {SEAC_PREDALLES.fck} MPa, portée ≤ {SEAC_PREDALLES.Lmax} m, appuis {SEAC_PREDALLES.appuiMaconnerie / 10} cm sur maçonnerie et {SEAC_PREDALLES.appuiBA / 10} cm sur béton armé
            (fiche SEAC). Le calcul ci-dessous concerne la prédalle en béton armé ; pour une prédalle précontrainte, saisir les valeurs de l'Avis Technique.</p>
        </>)}
        {type === "alveolaire" && (
          <div className="grid">
            <Choix id={`${k}-prodA`} label="Dalle alvéolée" valeur={produitA} onChange={v => { setProduitA(v); const k = ALVEOLAIRES_KP1.find(p => p.id === v); if (k) setG0a(fmt(poidsAlveolaire(k.h), 2).replace(",", ".")); }}
              options={[...ALVEOLAIRES_RECTOR.map(p => [p.id, p.nom]), ...ALVEOLAIRES_KP1.map(p => [p.id, p.nom]), ["libre", "Autre fabricant : saisie des valeurs de la fiche"]]}
              aide={kp1A ? <>Hauteurs et prédimensionnement : {SOURCE_KP1_DA.titre}.</> : <>Poids et longueurs : {SOURCE_RECTOR_DA.titre} (poids au transport + béton de clavetage).</>} />
            {(libreA || kp1A) && <>
              {libreA && <Choix id={`${k}-hA`} label="Hauteur de la dalle (poids indicatif)" valeur={hA} onChange={v => { setHA(v); setG0a(String(ALVEOLAIRES.find(a => String(a.h) === v)?.G0 ?? G0a)); }}
                options={ALVEOLAIRES.map(a => [String(a.h), `${fmt(a.h / 10, 1)} cm (≈ ${fmt(a.G0, 1)} kN/m²)`])} />}
              <Champ id={`${k}-G0a`} label={<>Poids propre G<sub>0</sub> (kN/m², clavetage compris)</>} valeur={G0a} onChange={setG0a} min="1" step="0.1"
                aide={kp1A ? "Valeur indicative selon la hauteur (KP1 ne publie pas le poids) : à remplacer par la fiche." : undefined} />
            </>}
            <Choix id={`${k}-usage`} label="Prédimensionnement KP1 : usage" valeur={usageKP1} onChange={setUsageKP1}
              options={[["", "Sans prédimensionnement"], ...Object.entries(KP1_DA_USAGES)]} aide="Épaisseur proposée par KP1 pour les portées de 6 à 18 m." />
            <Champ id={`${k}-essieu`} label="Charges roulantes : charge par essieu (t)" valeur={essieu} onChange={setEssieu} min="0" step="0.1" placeholder="sans"
              aide="Comparée aux exemples KP1 (ATEx n° 3552 (V1)) pour la dalle et la table saisies." />
            <Champ id={`${k}-hcA`} label="Dalle de compression rapportée (mm)" valeur={hcA} onChange={setHcA} min="0" step="10" aide="≥ 50 mm lorsqu'elle est prévue (fabricants)." />
            <Champ id={`${k}-MRdA`} label={<>M<sub>Rd</sub> par dalle de 1,20 m (kN·m)</>} valeur={MRdA} onChange={setMRdA} min="0" step="5" placeholder="fiche du fabricant" />
            <Champ id={`${k}-VRdA`} label={<>V<sub>Rd</sub> par dalle de 1,20 m (kN)</>} valeur={VRdA} onChange={setVRdA} min="0" step="5" placeholder="fiche du fabricant" />
          </div>
        )}
      </div>

      <div className="card" ref={refResultats}><h2>3. Résultats</h2>
        <div id={`${k}-verdict`}>{r.erreur || r.verifs.length
          ? <Verdict erreur={r.erreur} ok={r.ok} tauxMax={r.tauxMax} />
          : <div className="note">Saisissez les résistances de la fiche du fabricant pour obtenir les vérifications ; les sollicitations sont données ci-dessous.</div>}</div>
        {!r.erreur && (<>
          <p>Poids propre G<sub>0</sub> = {fmt(r.G0, 2)} kN/m²{r.Gc > 0 && <> + dalle de compression {fmt(r.Gc, 2)} kN/m²</>} ; total permanent {fmt(r.Gt, 2)} kN/m² ;
            {" "}{type === "poutrelles" ? <>par nervure (entraxe {fmt(r.e, 3)} m)</> : type === "alveolaire" ? "par dalle de 1,20 m" : "par mètre de largeur"} :
            p<sub>ELU</sub> = {fmt(r.pu, 2)} kN/m → M<sub>Ed</sub> = <strong>{fmt(r.MEd, 2)} kN·m</strong>, V<sub>Ed</sub> = <strong>{fmt(r.VEd, 2)} kN</strong> ;
            M<sub>ser</sub> (caractéristique) = {fmt(r.Mser, 2)} kN·m</p>
          {r.verifs.length > 0 && <TableVerifs id={`${k}-res`} verifs={r.verifs} />}
          {type === "poutrelles" && r.pr && !r.casCouvert && <div className="note"><strong>Flèche active non couverte :</strong> charges supérieures au cas du tableau 2
            du DTA (G<sub>2</sub> ≤ {fmt(CAS_DTA.G2, 2)} kN/m², Q ≤ {fmt(CAS_DTA.Q, 2)} kN/m²) : la portée limite affichée n'est qu'indicative, la flèche active
            (L/500) est à justifier par le fabricant.</div>}
          {type === "poutrelles" && <p className="hint">Prédimensionnement usuel : h<sub>t</sub> ≥ L/22,5 = {fmt(r.htMin, 0)} mm (h<sub>t</sub> = {fmt(r.ht, 0)} mm) — règle pratique, non normative.</p>}
          {type === "predalle" && <p>Phase provisoire : béton frais {fmt(r.Gfrais, 2)} kN/m² + charge de chantier 1,5 kN/m² ;
            {r.nEtais === null ? <> saisissez la portée sans étai du fabricant pour obtenir les files d'étais.</>
              : <> <strong>{r.nEtais} file{r.nEtais > 1 ? "s" : ""} d'étais</strong> (portée entre appuis provisoires {fmt(r.lProv, 2)} m) ;</>}
            {" "}moment provisoire M<sub>Ed</sub> = {fmt(r.MProv, 2)} kN·m/m à comparer à la résistance de la prédalle seule (fabricant).</p>}
          {type === "alveolaire" && r.kp1 && (r.kp1.horsDomaine ? <div className="note">Prédimensionnement KP1 : portée ou usage hors des cas publiés (consulter le fabricant).</div>
            : <p>Prédimensionnement KP1 : <strong>{r.kp1.montage.replace(/\.(\d)/g, ",$1")}</strong> (dalle + dalle de compression + contre-flèche estimée, en cm)
              {r.kp1.sousDomaine ? " — portée inférieure à 6 m : première tranche publiée" : ""}.</p>)}
          {type === "alveolaire" && r.roulHors && <div className="note">Charges roulantes : la dalle et la table saisies sont en dessous des exemples KP1 ; consulter le fabricant.</div>}
          {type === "poutrelles" && produitP.startsWith("seac") && <p className="hint">Plancher SEAC à poutrelles et entrevous polystyrène ({SEAC_PLANCHER_PSE.atec}) :
            poutrelles {SEAC_PLANCHER_PSE.poutrellesEtais} avec étais, {SEAC_PLANCHER_PSE.poutrellesSansEtai} sans étai ; table ≥ {SEAC_PLANCHER_PSE.table / 10} cm ; appuis {SEAC_PLANCHER_PSE.appuis}.
            La portée maximale annoncée dépend des charges : à confirmer sur l'Avis Technique.</p>}
          {type === "poutrelles" && r.gp && !r.lim?.cas && <div className="note"><strong>Hors des cas publiés par KP1</strong> (G<sub>2</sub> ≤ 2,4 et Q ≤ 4 kN/m²) : consulter le fabricant.</div>}
          {type === "alveolaire" && <p className="hint">Élancement L/(h + h<sub>c</sub>) = {fmt(r.elancement, 1)} ; longueur d'appui, feu (REI), réservations et
            continuités : selon l'Avis Technique et le NF DTU 23.2.</p>}
        </>)}
        <div className="actions"><BoutonCopier refResultats={refResultats} refDetail={refDetail} desactive={!!r.erreur} /></div>
      </div>

      <div className="card"><h2>Détail des calculs</h2>
        <div id={`${k}-detail`} ref={refDetail}>{!r.erreur && (
          <div className="formula">
            p<sub>ELU</sub> = (1,35·G + 1,5·Q)·b ; M<sub>Ed</sub> = p·L²/8 ; V<sub>Ed</sub> = p·L/2 ; M<sub>ser</sub> = (G + Q)·b·L²/8
            {type === "poutrelles" && <> ; M<sub>qp</sub> = (G + ψ<sub>2</sub>Q)·b·L²/8 = {fmt(r.Mqp, 2)} kN·m</>}<br />
            {r.pr && <>Valeurs d'utilisation (DTA, par nervure) : M<sub>Rd,u</sub> = {fmt(r.lim.MRd, 2)} kN·m ; min(V<sub>wu</sub> ; V<sub>cu</sub> ; V<sub>pu</sub>) = {fmt(r.lim.VRd, 2)} kN ;
              min(M<sub>bc</sub> ; M<sub>fi,c</sub>) = {fmt(r.lim.Mcar, 2)} kN·m ; min(M<sub>bcq</sub> ; M<sub>fi,qp</sub>) = {fmt(r.lim.Mqp, 2)} kN·m ; poids du montage {r.pr.poids} daN/m²</>}
            {type === "predalle" && <>
              h = h<sub>p</sub> + h<sub>c</sub> = {fmt(r.h, 0)} mm ; d = {fmt(r.dd, 1)} mm ; f<sub>cd</sub> = {fmt(r.bet.fcd, 2)} MPa ; f<sub>yd</sub> = {fmt(r.ac.fyd, 1)} MPa<br />
              M<sub>Rd</sub> = {fmt(r.MRd, 2)} kN·m/m (x = {fmt(r.mr.x, 1)} mm) ; A<sub>s,nécessaire</sub> = {fmt(r.dim.As, 0)} mm²/m ; A<sub>s,min</sub> = {fmt(r.AsMin, 0)} mm²/m<br />
              V<sub>Rd,c</sub> : k = {fmt(r.k, 3)}, ρ<sub>l</sub> = {fmt(r.rho * 100, 3)} %, v<sub>min</sub> = {fmt(r.vmin, 3)} MPa → {fmt(r.VRdc, 1)} kN/m<br />
              Interface : v<sub>Edi</sub> = V<sub>Ed</sub>/(z·b<sub>i</sub>) = {fmt(r.vEdi, 3)} MPa ; v<sub>Rdi</sub> = c·f<sub>ctd</sub> + ρ·f<sub>yd</sub>·μ = {fmt(r.sf.c, 3)}·{fmt(r.fctd, 3)} + {fmt(r.rhoI * 100, 3)} %·{fmt(r.ac.fyd, 0)}·{fmt(r.sf.mu, 1)} = {fmt(r.vRdi, 3)} MPa
              (≤ 0,5·ν·f<sub>cd</sub>, ν = {fmt(r.nu, 3)})<br />
              Élancement : L/d = {fmt(r.lsd, 1)} ≤ {fmt(r.lsdLim, 1)} (éq. 7.16, K = 1, facteur A<sub>s,prov</sub>/A<sub>s,req</sub> = {fmt(r.facteur, 2)})
            </>}
          </div>
        )}</div>
      </div>

      <div className="note">
        <strong>À vérifier :</strong> plancher isostatique sous charges uniformes ; valeurs du DTA Rector reprises pour les montages listés (version V2,
        valide jusqu'au 05/12/2032) : effort tranchant limité par min(V<sub>wu</sub> ; V<sub>cu</sub> ; V<sub>pu</sub>) (prudent) ; flèche active non recalculée
        (portée limite du tableau 2 pour son cas de charge) ; pour les autres fabricants, valeurs de la fiche à saisir ; poids indicatifs des montages
        génériques ; prédalle : β = 1 et σ<sub>n</sub> = 0 à l'interface (prudent), résistance en phase provisoire et plan d'étaiement à obtenir du
        fabricant ; feu, sismique, réservations, appuis et continuités selon les Avis Techniques et les NF DTU 23.2 / 23.5.
      </div>

      <Bibliotheque titre="Fabricants français et gammes" fabricants={FABRICANTS_PREFA} />
    </section>
  );
}

export const ModulePoutrelles = () => <ModulePlancherPrefa id="prefa-poutrelles" type="poutrelles" />;
export const ModulePredalle = () => <ModulePlancherPrefa id="prefa-predalle" type="predalle" />;
export const ModuleAlveolaire = () => <ModulePlancherPrefa id="prefa-alveolaire" type="alveolaire" />;
