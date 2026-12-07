"use client";

// Module Couverture et bardage : outil de portée (bac acier ou panneau sandwich) et bibliothèque des fabricants et
// distributeurs français. Calculs dans lib/ec3/couverture.js, bibliothèque dans lib/ec3/fournisseursCouverture.js.
import { useMemo, useRef, useState } from "react";
import { useVue3D } from "../../vue3d-donnees.js";
import { calculerCouverture, SCHEMAS } from "../../../lib/ec3/couverture.js";
import { FAMILLES, FABRICANTS_COUVERTURE, DISTRIBUTEURS_COUVERTURE, NORMES_COUVERTURE } from "../../../lib/ec3/fournisseursCouverture.js";
import { fmt } from "../../../lib/format.js";
import { Verdict, BoutonCopier, Champ } from "../commun/Resultats.js";
import { Choix, TableVerifs } from "../../beton/commun/Outils.js";
import { Bibliotheque } from "../../beton/prefa/ModulePrefaBA.js";

export default function ModuleCouverture() {
  const [usage, setUsage] = useState("couverture"), [produit, setProduit] = useState("bac"), [nT, setNT] = useState("3");
  const [L, setL] = useState("2"), [G, setG] = useState("0.1"), [S, setS] = useState("0.45"), [Wd, setWd] = useState("0.9"), [Wp, setWp] = useState("0.6");
  const [limF, setLimF] = useState("200");
  const [MRdT, setMRdT] = useState(""), [MRdA, setMRdA] = useState(""), [RwRd, setRwRd] = useState(""), [Ieff, setIeff] = useState("");
  const [nf, setNf] = useState("3"), [PRd, setPRd] = useState("");
  const [qAdmD, setQAdmD] = useState(""), [qAdmU, setQAdmU] = useState(""), [tabELU, setTabELU] = useState("non");
  const [famille, setFamille] = useState("toutes");
  const refResultats = useRef(null), refDetail = useRef(null);

  const r = useMemo(() => calculerCouverture({ usage, produit, n: +nT, L: +L, G: +G, S: +S, Wd: +Wd, Wp: +Wp, limF: +limF,
    MRdT: +MRdT, MRdA: +MRdA, RwRd: +RwRd, Ieff: +Ieff, nf: +nf, PRd: +PRd, qAdmD: +qAdmD, qAdmU: +qAdmU, tableauELU: tabELU === "oui" }),
  [usage, produit, nT, L, G, S, Wd, Wp, limF, MRdT, MRdA, RwRd, Ieff, nf, PRd, qAdmD, qAdmU, tabELU]);
  const fabricants = FABRICANTS_COUVERTURE.filter(f => famille === "toutes" || f.familles.includes(famille))
    .map(f => ({ ...f, gammes: [...f.gammes, `Familles : ${f.familles.map(k => FAMILLES[k].toLowerCase()).join(" ; ")}`] }));
  const couv = usage === "couverture";

  useVue3D("couverture", { usage, produit, n: nT, L });
  return (
    <section id="couverture" className="panel active">
      <div className="card">
        <h2>1. Ouvrage et produit</h2>
        <div className="grid">
          <Choix id="cv-usage" label="Usage" valeur={usage} onChange={setUsage} options={[["couverture", "Couverture (sur pannes)"], ["bardage", "Bardage (sur lisses)"]]} />
          <Choix id="cv-produit" label="Produit" valeur={produit} onChange={setProduit}
            options={[["bac", "Plaque nervurée (bac acier) — EN 1993-1-3"], ["panneau", "Panneau sandwich — EN 14509"]]} />
          <Choix id="cv-n" label="Nombre de travées de la plaque" valeur={nT} onChange={setNT} options={Object.entries(SCHEMAS).map(([k, s]) => [k, s.nom])} />
          <Champ id="cv-L" label={`Entraxe des ${couv ? "pannes" : "lisses"} L (m)`} valeur={L} onChange={setL} min="0.5" step="0.05" />
        </div>
      </div>

      <div className="card">
        <h2>2. Charges caractéristiques (kN/m²)</h2>
        <div className="grid">
          {couv && <Champ id="cv-G" label="Poids propre et isolant G" valeur={G} onChange={setG} min="0" step="0.01" aide="Bac seul ≈ 0,07 à 0,12 kN/m² ; panneau ≈ 0,10 à 0,20 kN/m²." />}
          {couv && <Champ id="cv-S" label="Neige s (EN 1991-1-3)" valeur={S} onChange={setS} min="0" step="0.05" aide="Module « Charges neige / vent »." />}
          <Champ id="cv-Wd" label={<>Vent en dépression |w<sub>e</sub> − w<sub>i</sub>|</>} valeur={Wd} onChange={setWd} min="0" step="0.05" aide="Zone la plus défavorable (rives, angles) : module « Vent par zones »." />
          {!couv && <Champ id="cv-Wp" label={<>Vent en pression w<sub>e</sub> − w<sub>i</sub></>} valeur={Wp} onChange={setWp} min="0" step="0.05" />}
        </div>
      </div>

      <div className="card">
        <h2>3. Caractéristiques du produit (fiche ou Avis Technique)</h2>
        {produit === "bac" ? (
          <div className="grid">
            <Champ id="cv-MRdT" label={<>M<sub>Rd</sub> en travée (kN·m/m)</>} valeur={MRdT} onChange={setMRdT} min="0" step="0.05" placeholder="fiche du profil" />
            <Champ id="cv-MRdA" label={<>M<sub>Rd</sub> sur appui (kN·m/m)</>} valeur={MRdA} onChange={setMRdA} min="0" step="0.05" placeholder="= travée si vide" />
            <Champ id="cv-Rw" label={<>R<sub>w,Rd</sub> sur appui intermédiaire (kN/m)</>} valeur={RwRd} onChange={setRwRd} min="0" step="0.5" placeholder="fiche du profil"
              aide="Résistance à l'écrasement local de l'âme pour la largeur d'appui de la panne." />
            <Champ id="cv-Ieff" label={<>Inertie efficace I<sub>eff</sub> (cm⁴/m)</>} valeur={Ieff} onChange={setIeff} min="0" step="1" placeholder="fiche du profil" />
            <Champ id="cv-limF" label="Flèche limite : L / …" valeur={limF} onChange={setLimF} min="50" step="10" aide="Valeur du DTU ou de l'Avis Technique selon l'usage." />
            <Champ id="cv-nf" label={`Fixations par mètre de ${couv ? "panne" : "lisse"}`} valeur={nf} onChange={setNf} min="0" step="1" />
            <Champ id="cv-PRd" label="Résistance de calcul d'une fixation à l'arrachement (kN)" valeur={PRd} onChange={setPRd} min="0" step="0.1" placeholder="fabricant de la fixation" />
          </div>
        ) : (
          <div className="grid">
            <Champ id="cv-qD" label={`Charge admissible ${couv ? "descendante" : "en pression"} (daN/m²)`} valeur={qAdmD} onChange={setQAdmD} min="0" step="5"
              placeholder="tableau du fabricant" aide="Pour l'épaisseur, la portée et le nombre d'appuis du projet." />
            <Champ id="cv-qU" label={`Charge admissible ${couv ? "ascendante" : "en dépression"} (daN/m²)`} valeur={qAdmU} onChange={setQAdmU} min="0" step="5" placeholder="tableau du fabricant" />
            <Choix id="cv-tab" label="Le tableau donne des charges pondérées (ELU) ?" valeur={tabELU} onChange={setTabELU}
              options={[["non", "Non : charges de service (comparées aux charges caractéristiques)"], ["oui", "Oui : comparées aux charges ELU"]]} />
          </div>
        )}
      </div>

      <div className="card" ref={refResultats}><h2>4. Résultats</h2>
        <div id="cv-verdict"><Verdict erreur={r.erreur} ok={r.ok} tauxMax={r.tauxMax} /></div>
        {!r.erreur && (<>
          <TableVerifs id="cv-res" verifs={r.verifs} />
          <p>Charge transmise à la {couv ? "panne" : "lisse"} la plus sollicitée (ELU, par mètre) : {couv ? "descendante" : "pression"} <strong>{fmt(r.chargePanne.D, 2)} kN/m</strong>,
            {" "}{couv ? "soulèvement" : "dépression"} <strong>{fmt(r.chargePanne.U, 2)} kN/m</strong> — à reprendre dans le module Poutre.</p>
        </>)}
        <div className="actions"><BoutonCopier refResultats={refResultats} refDetail={refDetail} desactive={!!r.erreur} /></div>
      </div>

      <div className="card"><h2>Détail des calculs</h2>
        <div id="cv-detail" ref={refDetail}>{!r.erreur && (
          <div className="formula">
            Schéma : {r.sch.nom} égales de {fmt(r.L, 2)} m, charge uniforme ; M<sub>travée</sub> = {fmt(r.sch.mT, 4)}·q·L² ; M<sub>appui</sub> = {fmt(r.sch.mA, 4)}·q·L² ;
            R<sub>int</sub> = {fmt(r.sch.rI, 3)}·q·L ; R<sub>rive</sub> = {fmt(r.sch.rE, 3)}·q·L<br />
            {r.cas.map(c => <span key={c.nom}>{c.nom} : q<sub>ELU</sub> = {fmt(c.elu, 3)} kN/m², q<sub>ELS</sub> = {fmt(c.els, 3)} kN/m² → M<sub>travée</sub> = {fmt(c.MT, 3)},
              M<sub>appui</sub> = {fmt(c.MA, 3)} kN·m/m ; R<sub>int</sub> = {fmt(c.RI, 2)}, R<sub>rive</sub> = {fmt(c.RE, 2)} kN/m<br /></span>)}
            {r.produit === "bac" && <>Flèche : f = k·q<sub>ELS</sub>·L⁴/(E·I<sub>eff</sub>), E·I<sub>eff</sub> = {fmt(r.EI, 1)} kN·m²/m → {fmt(r.fleche, 1)} mm</>}
          </div>
        )}</div>
      </div>

      <div className="note">
        <strong>À vérifier :</strong> plaque continue sur appuis égaux sous charge uniforme (coefficients élastiques, sans redistribution) ;
        résistances M<sub>Rd</sub>, R<sub>w,Rd</sub> et I<sub>eff</sub> à reprendre de la fiche ou de l'Avis Technique du profil, pour la largeur d'appui
        réelle ; interaction moment – réaction selon l'éq. 6.28c de l'EN 1993-1-3 ; les tableaux de panneaux sandwich intègrent les coefficients
        propres au fabricant (préciser ELS ou ELU) ; flèche limite, recouvrements, pentes minimales et fixations selon le NF DTU 40.35 et l'Avis
        Technique ; vent local de rive et d'angle à prendre dans la zone la plus défavorable.
      </div>

      <div className="card"><h2>Bibliothèque : filtrer par famille de produits</h2>
        <Choix id="cv-famille" label="Famille" valeur={famille} onChange={setFamille} options={[["toutes", "Toutes les familles"], ...Object.entries(FAMILLES)]} />
      </div>
      <Bibliotheque titre="Fabricants français de couverture et de bardage" fabricants={fabricants} />
      <div className="card"><h2>Distributeurs et négoces en France</h2>
        <ul className="biblio-liste">{DISTRIBUTEURS_COUVERTURE.map(d => (
          <li key={d.nom}><strong>{d.nom}</strong> — {d.detail}. <a href={d.url} target="_blank" rel="noopener noreferrer">Site ↗</a></li>
        ))}</ul>
        <h3>Textes de référence</h3>
        <ul className="biblio-liste">{NORMES_COUVERTURE.map(t => <li key={t}>{t}</li>)}</ul>
      </div>
    </section>
  );
}
