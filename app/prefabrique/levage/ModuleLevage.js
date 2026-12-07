"use client";

// Module Levage et manutention : calculs dans lib/prefa/levage.js.
import { useMemo, useRef, useState } from "react";
import { useVue3D } from "../../vue3d-donnees.js";
import { calculerLevage, ENGINS, MOULES } from "../../../lib/prefa/levage.js";
import { fmt } from "../../../lib/format.js";
import { Verdict, BoutonCopier, Champ } from "../../calculs/commun/Resultats.js";
import { Choix, TableVerifs } from "../../beton/commun/Outils.js";

export default function ModuleLevage() {
  const [L, setL] = useState("6"), [l, setLl] = useState("2.4"), [ep, setEp] = useState("0.06"), [poids, setPoids] = useState("");
  const [engin, setEngin] = useState("grue"), [psi, setPsi] = useState(""), [moule, setMoule] = useState("aucun"), [Am, setAm] = useState("");
  const [n, setN] = useState("4"), [pal, setPal] = useState("non"), [beta, setBeta] = useState("30"), [CMU, setCMU] = useState("");
  const refResultats = useRef(null), refDetail = useRef(null);
  const r = useMemo(() => calculerLevage({ L: +L, l: +l, ep: +ep, poids: +poids, engin, psi: +psi, moule, Amoule: +Am, n: +n, palonnier: pal === "oui", beta: +beta, CMU: +CMU }),
    [L, l, ep, poids, engin, psi, moule, Am, n, pal, beta, CMU]);
  useVue3D("prefa-levage", { L, l, ep, n, beta, pal });
  return (
    <section id="prefa-levage" className="panel active">
      <div className="card"><h2>1. Élément levé</h2>
        <div className="grid">
          <Champ id="lv-L" label="Longueur (m)" valeur={L} onChange={setL} min="0.1" step="0.1" />
          <Champ id="lv-l" label="Largeur (m)" valeur={l} onChange={setLl} min="0.1" step="0.1" />
          <Champ id="lv-ep" label="Épaisseur (m)" valeur={ep} onChange={setEp} min="0.02" step="0.01" aide="Volume plein × 25 kN/m³." />
          <Champ id="lv-p" label="Ou poids de l'étiquette (kN)" valeur={poids} onChange={setPoids} min="0" step="0.5" placeholder="prioritaire si saisi" aide="1 daN ≈ 1 kg ; 100 daN = 1 kN." />
        </div>
      </div>
      <div className="card"><h2>2. Levage</h2>
        <div className="grid">
          <Choix id="lv-eng" label="Engin" valeur={engin} onChange={setEngin} options={Object.entries(ENGINS).map(([k, x]) => [k, `${x.nom} (ψ = ${fmt(x.psi, 2)})`])} />
          <Champ id="lv-psi" label="Coefficient dynamique ψ (facultatif)" valeur={psi} onChange={setPsi} min="1" step="0.05" placeholder="selon l'engin" />
          <Choix id="lv-moule" label="Décoffrage : adhérence au moule" valeur={moule} onChange={setMoule} options={Object.entries(MOULES).map(([k, x]) => [k, `${x.nom}${x.q ? ` (${x.q} kN/m²)` : ""}`])} />
          {moule !== "aucun" && <Champ id="lv-Am" label="Surface en contact avec le moule (m²)" valeur={Am} onChange={setAm} min="0" step="0.5" />}
          <Champ id="lv-n" label="Nombre d'ancres de levage" valeur={n} onChange={setN} min="1" step="1" />
          <Choix id="lv-pal" label="Palonnier ou balancier répartiteur" valeur={pal} onChange={setPal} options={[["non", "Non (4 ancres : 2 porteuses)"], ["oui", "Oui : toutes les ancres portent"]]} />
          <Champ id="lv-beta" label="Angle des élingues avec la verticale β (°)" valeur={beta} onChange={setBeta} min="0" step="5" aide="Limiter à 30° (60° entre brins) sauf indication du fabricant." />
          <Champ id="lv-cmu" label="CMU d'une ancre (kN)" valeur={CMU} onChange={setCMU} min="0" step="0.5" placeholder="fabricant de l'ancre" aide="Pour la résistance du béton au moment du levage." />
        </div>
      </div>
      <div className="card" ref={refResultats}><h2>3. Résultats</h2>
        <div id="lv-verdict">{r.erreur || r.verifs.length ? <Verdict erreur={r.erreur} ok={r.ok} tauxMax={r.tauxMax} /> : null}</div>
        {!r.erreur && <>
          <p>Poids : {fmt(r.W, 2)} kN ; ancres porteuses : {r.nEff} sur {r.n} ; <strong>effort par ancre : {fmt(r.F, 2)} kN</strong>
            {r.Fdec > r.Fdyn ? " (décoffrage déterminant)" : " (levage déterminant)"}.</p>
          {r.verifs.length > 0 && <TableVerifs id="lv-res" verifs={r.verifs} />}
        </>}
        <div className="actions"><BoutonCopier refResultats={refResultats} refDetail={refDetail} desactive={!!r.erreur} /></div>
      </div>
      <div className="card"><h2>Détail des calculs</h2>
        <div id="lv-detail" ref={refDetail}>{!r.erreur && (
          <div className="formula">
            Levage : F = W·ψ/(n<sub>eff</sub>·cos β) = {fmt(r.W, 2)}·{fmt(r.psi, 2)}/({r.nEff}·{fmt(r.cosB, 3)}) = {fmt(r.Fdyn, 2)} kN<br />
            Décoffrage : F = (W + q<sub>adh</sub>·A)/(n<sub>eff</sub>·cos β) = ({fmt(r.W, 2)} + {fmt(r.Fadh, 2)})/({r.nEff}·{fmt(r.cosB, 3)}) = {fmt(r.Fdec, 2)} kN
          </div>
        )}</div>
      </div>
      <div className="note"><strong>À vérifier :</strong> démarche du CEN/TR 15728 ; coefficients dynamiques et adhérences au moule indicatifs ; sans palonnier,
        deux ancres seulement sont supposées porter sur un élément rigide ; la CMU (ex. KP1 : coefficient 3 sur l'arrachement caractéristique des boucles,
        Avis Technique n° 3.1/15-831 (V2)) dépend de la résistance du béton au levage, des distances aux bords et de la direction de l'effort : fiche de l'ancre.
        Vérifier aussi l'élément lui-même en flexion pendant le levage (points de levage).</div>
    </section>
  );
}
