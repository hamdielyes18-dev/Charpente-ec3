"use client";

// Module Planchers préfabriqués (poutrelles et entrevous, prédalles, dalles alvéolées). Calculs dans lib/prefa/planchers.js,
// bibliothèque des gammes françaises dans lib/prefa/gammes.js (valeurs citées des documents des fabricants).
import { useMemo, useRef, useState } from "react";
import { useVue3D } from "../../vue3d-donnees.js";
import { calculerPlancherPrefa, TYPES, SURFACES, POUTRELLES, ALVEOLAIRES } from "../../../lib/prefa/planchers.js";
import { POUTRELLES_DTA, ALVEOLAIRES_RECTOR, FABRICANTS_PREFA, SOURCE_RECTOR_DTA, SOURCE_RECTOR_DA, CAS_DTA } from "../../../lib/prefa/gammes.js";
import { CLASSES_BETON } from "../../../lib/ba/materiaux.js";
import { fmt } from "../../../lib/format.js";
import { Verdict, BoutonCopier, Champ } from "../../calculs/commun/Resultats.js";
import { Choix, TableVerifs } from "../commun/Outils.js";

const Lien = ({ href, children }) => <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>;

export function Bibliotheque({ fabricants, titre }) {
  return (
    <div className="card"><h2>{titre}</h2>
      <div className="hint" style={{ marginBottom: 10 }}>Informations publiques des fabricants, sources citées ; liste non exhaustive, à vérifier
        sur la documentation en vigueur (Avis Technique, DTA, certificat NF, fiche technique).</div>
      <div className="biblio">
        {fabricants.map(f => (
          <div key={f.nom} className="biblio-fiche">
            <h3>{f.nom}</h3>
            {f.siege && <div className="hint">{f.siege}</div>}
            {f.type && <div className="hint">{f.type}</div>}
            <ul>{f.gammes.map(g => <li key={g}>{g}</li>)}</ul>
            <div className="biblio-docs">{f.docs.map(([t, u]) => <div key={u}><Lien href={u}>{t} ↗</Lien></div>)}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function ModulePrefaBA() {
  const [type, setType] = useState("poutrelles");
  const [L, setL] = useState("4.8"), [G2, setG2] = useState("1.4"), [Q, setQ] = useState("1.5"), [psi2, setPsi2] = useState("0.3");
  // Poutrelles
  const [produitP, setProduitP] = useState(POUTRELLES_DTA.find(p => p.montage === "16+4 Rectolight 2" && p.poutrelle === "134").id);
  const [expo, setExpo] = useState("XC1");
  const [e, setE] = useState("0.6"), [ht, setHt] = useState("200"), [G0p, setG0p] = useState("2.85"), [MRdP, setMRdP] = useState(""), [VRdP, setVRdP] = useState("");
  // Prédalle
  const [hp, setHp] = useState("50"), [hc, setHc] = useState("150"), [As, setAs] = useState("503"), [c, setC] = useState("20"), [phi, setPhi] = useState("8");
  const [fck, setFck] = useState("25"), [surface, setSurface] = useState("rugueuse"), [Asi, setAsi] = useState("0"), [Lprov, setLprov] = useState("");
  // Dalle alvéolée
  const [produitA, setProduitA] = useState("rector-SCF24"), [hA, setHA] = useState("265"), [G0a, setG0a] = useState("3.7"), [hcA, setHcA] = useState("50");
  const [MRdA, setMRdA] = useState(""), [VRdA, setVRdA] = useState("");
  const refResultats = useRef(null), refDetail = useRef(null);

  const libreP = produitP === "libre", libreA = produitA === "libre";
  const r = useMemo(() => calculerPlancherPrefa({
    type, L: +L, G2: +G2, Q: +Q, psi2: +psi2,
    produit: type === "poutrelles" ? (libreP ? null : produitP) : type === "alveolaire" ? (libreA ? null : produitA) : null,
    exposition: expo, e: +e, ht: +ht, G0: type === "poutrelles" ? +G0p : +G0a, MRd: type === "poutrelles" ? +MRdP : +MRdA, VRd: type === "poutrelles" ? +VRdP : +VRdA,
    hp: +hp, hc: type === "alveolaire" ? +hcA : +hc, As: +As, c: +c, phi: +phi, fck: +fck, surface, Asi: +Asi, Lprov: +Lprov, h: +hA,
  }), [type, L, G2, Q, psi2, produitP, libreP, expo, e, ht, G0p, MRdP, VRdP, hp, hc, As, c, phi, fck, surface, Asi, Lprov, produitA, libreA, hA, G0a, hcA, MRdA, VRdA]);

  useVue3D("ba-prefa", { type, L, hp, hc, h: type === "alveolaire" ? (r.h ?? hA) : null, ht: r.ht ?? ht, e: r.e ?? e, hcA });
  return (
    <section id="ba-prefa" className="panel active">
      <div className="card">
        <h2>1. Type de plancher et charges</h2>
        <div className="grid">
          <Choix id="pf-type" label="Type de plancher préfabriqué" valeur={type} onChange={setType} options={Object.entries(TYPES)} />
          <Champ id="pf-L" label="Portée entre nus d'appuis L (m)" valeur={L} onChange={setL} min="1" step="0.1" aide="Travée isostatique." />
          <Champ id="pf-G2" label={<>Charges permanentes ajoutées G<sub>2</sub> (kN/m²)</>} valeur={G2} onChange={setG2} min="0" step="0.1"
            aide="Revêtements, chape, cloisons, plafond (hors poids propre du plancher)." />
          <Champ id="pf-Q" label="Charge d'exploitation Q (kN/m²)" valeur={Q} onChange={setQ} min="0" step="0.5" />
          <Choix id="pf-psi2" label={<>Coefficient ψ<sub>2</sub></>} valeur={psi2} onChange={setPsi2}
            options={[["0.3", "0,3 (habitation, bureaux)"], ["0.6", "0,6 (réunion, commerces, parkings)"], ["0.8", "0,8 (stockage)"]]} />
        </div>
      </div>

      <div className="card">
        <h2>2. Produit</h2>
        {type === "poutrelles" && (
          <div className="grid">
            <Choix id="pf-prodP" label="Montage et poutrelle" valeur={produitP} onChange={setProduitP}
              options={[...POUTRELLES_DTA.map(p => [p.id, `Rector ${p.nom}`]), ["libre", "Autre fabricant : saisie des valeurs de la fiche"]]}
              aide={<>Valeurs d'utilisation du {SOURCE_RECTOR_DTA.titre}.</>} />
            {!libreP && <Choix id="pf-expo" label="Classe d'exposition" valeur={expo} onChange={setExpo}
              options={[["XC1", "XC1 (intérieur sec)"], ["XC2", "XC2 à XC4, XD, XS (non-décompression)"]]} />}
            {libreP && <>
              <Choix id="pf-mont" label="Hauteur de plancher (valeur indicative du poids)" valeur={ht} onChange={v => { setHt(v); setG0p(String(POUTRELLES.find(p => String(p.he + p.hc) === v)?.G0 ?? G0p)); }}
                options={POUTRELLES.map(p => [String(p.he + p.hc), `${p.id} (≈ ${fmt(p.G0, 2)} kN/m², entrevous béton)`])} />
              <Champ id="pf-G0p" label={<>Poids propre du plancher G<sub>0</sub> (kN/m²)</>} valeur={G0p} onChange={setG0p} min="0.5" step="0.05" aide="Valeur de la fiche du fabricant." />
              <Champ id="pf-e" label="Entraxe des poutrelles (m)" valeur={e} onChange={setE} min="0.3" step="0.01" />
              <Champ id="pf-MRdP" label={<>M<sub>Rd</sub> par poutrelle (kN·m)</>} valeur={MRdP} onChange={setMRdP} min="0" step="0.5" placeholder="fiche du fabricant" />
              <Champ id="pf-VRdP" label={<>V<sub>Rd</sub> par poutrelle (kN)</>} valeur={VRdP} onChange={setVRdP} min="0" step="0.5" placeholder="fiche du fabricant" />
            </>}
          </div>
        )}
        {type === "predalle" && (
          <div className="grid">
            <Champ id="pf-hp" label={<>Épaisseur de la prédalle h<sub>p</sub> (mm)</>} valeur={hp} onChange={setHp} min="40" step="5" aide="Prédalles BA courantes : 50 à 80 mm." />
            <Champ id="pf-hc" label={<>Béton coulé en place h<sub>c</sub> (mm)</>} valeur={hc} onChange={setHc} min="40" step="10" />
            <Champ id="pf-As" label={<>Armatures de la prédalle A<sub>s</sub> (mm²/m)</>} valeur={As} onChange={setAs} min="50" step="10" />
            <Champ id="pf-c" label="Enrobage inférieur c (mm)" valeur={c} onChange={setC} min="10" step="5" />
            <Champ id="pf-phi" label="Diamètre des barres φ (mm)" valeur={phi} onChange={setPhi} min="5" step="1" />
            <Choix id="pf-fck" label="Béton" valeur={fck} onChange={setFck} options={CLASSES_BETON.map(b => [String(b.fck), b.nom])} />
            <Choix id="pf-surf" label="État de surface de la prédalle" valeur={surface} onChange={setSurface} options={Object.entries(SURFACES).map(([k, s]) => [k, s.nom])} />
            <Champ id="pf-Asi" label={<>Aciers traversant l'interface A<sub>si</sub> (mm²/m²)</>} valeur={Asi} onChange={setAsi} min="0" step="50"
              aide="Diagonales des raidisseurs ancrées de part et d'autre ; 0 si non justifiées." />
            <Champ id="pf-Lprov" label="Portée maximale sans étai en phase provisoire (m)" valeur={Lprov} onChange={setLprov} min="0.5" step="0.1"
              placeholder="fiche ou plan d'étaiement" aide="Valeur du fabricant (plan de préconisation) : donne le nombre de files d'étais." />
          </div>
        )}
        {type === "alveolaire" && (
          <div className="grid">
            <Choix id="pf-prodA" label="Dalle alvéolée" valeur={produitA} onChange={setProduitA}
              options={[...ALVEOLAIRES_RECTOR.map(p => [p.id, p.nom]), ["libre", "Autre fabricant : saisie des valeurs de la fiche"]]}
              aide={<>Poids et longueurs : {SOURCE_RECTOR_DA.titre} (poids au transport + béton de clavetage).</>} />
            {libreA && <>
              <Choix id="pf-hA" label="Hauteur de la dalle (poids indicatif)" valeur={hA} onChange={v => { setHA(v); setG0a(String(ALVEOLAIRES.find(a => String(a.h) === v)?.G0 ?? G0a)); }}
                options={ALVEOLAIRES.map(a => [String(a.h), `${fmt(a.h / 10, 1)} cm (≈ ${fmt(a.G0, 1)} kN/m²)`])} />
              <Champ id="pf-G0a" label={<>Poids propre G<sub>0</sub> (kN/m², clavetage compris)</>} valeur={G0a} onChange={setG0a} min="1" step="0.1" />
            </>}
            <Champ id="pf-hcA" label="Dalle de compression rapportée (mm)" valeur={hcA} onChange={setHcA} min="0" step="10" aide="≥ 50 mm lorsqu'elle est prévue (fabricants)." />
            <Champ id="pf-MRdA" label={<>M<sub>Rd</sub> par dalle de 1,20 m (kN·m)</>} valeur={MRdA} onChange={setMRdA} min="0" step="5" placeholder="fiche du fabricant" />
            <Champ id="pf-VRdA" label={<>V<sub>Rd</sub> par dalle de 1,20 m (kN)</>} valeur={VRdA} onChange={setVRdA} min="0" step="5" placeholder="fiche du fabricant" />
          </div>
        )}
      </div>

      <div className="card" ref={refResultats}><h2>3. Résultats</h2>
        <div id="pf-verdict">{r.erreur || r.verifs.length
          ? <Verdict erreur={r.erreur} ok={r.ok} tauxMax={r.tauxMax} />
          : <div className="note">Saisissez les résistances de la fiche du fabricant pour obtenir les vérifications ; les sollicitations sont données ci-dessous.</div>}</div>
        {!r.erreur && (<>
          <p>Poids propre G<sub>0</sub> = {fmt(r.G0, 2)} kN/m²{r.Gc > 0 && <> + dalle de compression {fmt(r.Gc, 2)} kN/m²</>} ; total permanent {fmt(r.Gt, 2)} kN/m² ;
            {" "}{type === "poutrelles" ? <>par nervure (entraxe {fmt(r.e, 3)} m)</> : type === "alveolaire" ? "par dalle de 1,20 m" : "par mètre de largeur"} :
            p<sub>ELU</sub> = {fmt(r.pu, 2)} kN/m → M<sub>Ed</sub> = <strong>{fmt(r.MEd, 2)} kN·m</strong>, V<sub>Ed</sub> = <strong>{fmt(r.VEd, 2)} kN</strong> ;
            M<sub>ser</sub> (caractéristique) = {fmt(r.Mser, 2)} kN·m</p>
          {r.verifs.length > 0 && <TableVerifs id="pf-res" verifs={r.verifs} />}
          {type === "poutrelles" && r.pr && !r.casCouvert && <div className="note"><strong>Flèche active non couverte :</strong> charges supérieures au cas du tableau 2
            du DTA (G<sub>2</sub> ≤ {fmt(CAS_DTA.G2, 2)} kN/m², Q ≤ {fmt(CAS_DTA.Q, 2)} kN/m²) : la portée limite affichée n'est qu'indicative, la flèche active
            (L/500) est à justifier par le fabricant.</div>}
          {type === "poutrelles" && <p className="hint">Prédimensionnement usuel : h<sub>t</sub> ≥ L/22,5 = {fmt(r.htMin, 0)} mm (h<sub>t</sub> = {fmt(r.ht, 0)} mm) — règle pratique, non normative.</p>}
          {type === "predalle" && <p>Phase provisoire : béton frais {fmt(r.Gfrais, 2)} kN/m² + charge de chantier 1,5 kN/m² ;
            {r.nEtais === null ? <> saisissez la portée sans étai du fabricant pour obtenir les files d'étais.</>
              : <> <strong>{r.nEtais} file{r.nEtais > 1 ? "s" : ""} d'étais</strong> (portée entre appuis provisoires {fmt(r.lProv, 2)} m) ;</>}
            {" "}moment provisoire M<sub>Ed</sub> = {fmt(r.MProv, 2)} kN·m/m à comparer à la résistance de la prédalle seule (fabricant).</p>}
          {type === "alveolaire" && <p className="hint">Élancement L/(h + h<sub>c</sub>) = {fmt(r.elancement, 1)} ; longueur d'appui, feu (REI), réservations et
            continuités : selon l'Avis Technique et le NF DTU 23.2.</p>}
        </>)}
        <div className="actions"><BoutonCopier refResultats={refResultats} refDetail={refDetail} desactive={!!r.erreur} /></div>
      </div>

      <div className="card"><h2>Détail des calculs</h2>
        <div id="pf-detail" ref={refDetail}>{!r.erreur && (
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

      <Bibliotheque titre="Bibliothèque : fabricants français et gammes" fabricants={FABRICANTS_PREFA} />
    </section>
  );
}
