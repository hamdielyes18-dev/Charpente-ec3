"use client";

// Module Enrobage des armatures. Calculs dans lib/ba/enrobage.js.
import { useMemo, useRef, useState } from "react";
import { useVue3D } from "../../vue3d-donnees.js";
import { calculerEnrobage, CLASSES_EXPO, LIBELLES_EXPO } from "../../../lib/ba/enrobage.js";
import { CLASSES_BETON, DIAMETRES } from "../../../lib/ba/materiaux.js";
import { fmt } from "../../../lib/format.js";
import { BoutonCopier, Champ } from "../../calculs/commun/Resultats.js";

function Choix({ id, label, valeur, onChange, options, aide }) {
  return (
    <div>
      <label htmlFor={id}>{label}</label>
      <select id={id} value={valeur} onChange={e => onChange(e.target.value)}>
        {options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
      </select>
      {aide && <div className="hint">{aide}</div>}
    </div>
  );
}

const mm = v => `${fmt(v, 0)} mm`;
const NOM_CLASSE = { 12: "C12/15", 20: "C20/25", 25: "C25/30", 30: "C30/37", 35: "C35/45" };

export default function ModuleEnrobageBA() {
  const [expos, setExpos] = useState(["XC3"]);
  const [duree, setDuree] = useState("50"), [fck, setFck] = useState("25");
  const [dalle, setDalle] = useState(false), [qualite, setQualite] = useState(false);
  const [phi, setPhi] = useState("12"), [dg, setDg] = useState("20"), [dcDev, setDcDev] = useState("10");
  const [imposee, setImposee] = useState("auto"), [sol, setSol] = useState("non");
  const refResultats = useRef(null), refDetail = useRef(null);

  const r = useMemo(() => calculerEnrobage({
    expos, duree: +duree, fck: +fck, dalle, qualite, phi: +phi, dg: +dg, dcDev: +dcDev,
    classeImposee: imposee === "auto" ? null : +imposee, contreSol: sol,
  }), [expos, duree, fck, dalle, qualite, phi, dg, dcDev, imposee, sol]);

  const basculer = e => setExpos(l => (l.includes(e) ? l.filter(x => x !== e) : [...l, e]));

  useVue3D("ba-enrobage", { phi, cnom: r?.cnomArrondi ?? r?.cnom, expos: expos.join(", ") });
  return (
    <section id="ba-enrobage" className="panel active">
      <div className="card">
        <h2>1. Classes d'exposition (EN 206 / tableau 4.1)</h2>
        <div className="hint">Cochez toutes les classes auxquelles l'élément est soumis : la plus exigeante gouverne.</div>
        <div className="grid" id="ben-expos">
          {CLASSES_EXPO.map(e => (
            <label key={e} className="case"><input id={`ben-${e}`} type="checkbox" checked={expos.includes(e)} onChange={() => basculer(e)} />
              {" "}<span><strong>{e}</strong> — {LIBELLES_EXPO[e]}</span></label>
          ))}
        </div>
      </div>

      <div className="card">
        <h2>2. Classe structurale, barre et tolérance</h2>
        <div className="grid">
          <Choix id="ben-duree" label="Durée d'utilisation de projet" valeur={duree} onChange={setDuree}
            options={[["50", "50 ans (bâtiments courants)"], ["100", "100 ans (ouvrages d'art, monuments)"]]} />
          <Choix id="ben-beton" label="Classe de béton" valeur={fck} onChange={setFck} options={CLASSES_BETON.map(v => [String(v.fck), v.nom])} />
          <Choix id="ben-classe" label="Classe structurale" valeur={imposee} onChange={setImposee}
            options={[["auto", "Calculée (tableau 4.3N)"], ...[1, 2, 3, 4, 5, 6].map(s => [String(s), `S${s} imposée`])]}
            aide="L'annexe nationale française (tableau 4.3NF) a ses propres critères : imposez la classe si vous l'avez déterminée autrement." />
          <Choix id="ben-phi" label="Diamètre de la barre (ou équivalent du paquet)" valeur={phi} onChange={setPhi} options={DIAMETRES.map(v => [String(v), `HA${v}`])} />
          <Champ id="ben-dg" label={<>Dimension du plus gros granulat d<sub>g</sub> (mm)</>} valeur={dg} onChange={setDg} min="4" step="1" />
          <Choix id="ben-dev" label={<>Tolérance d'exécution Δc<sub>dev</sub></>} valeur={dcDev} onChange={setDcDev}
            options={[["10", "10 mm (valeur recommandée)"], ["5", "5 mm (assurance qualité avec mesure des enrobages)"], ["0", "0 mm (mesure précise, rejet des éléments non conformes)"]]} />
          <Choix id="ben-sol" label="Béton coulé au contact du sol" valeur={sol} onChange={setSol}
            options={[["non", "Non"], ["prepare", "Sur sol préparé, béton de propreté (≥ 40 mm)"], ["sol", "Directement contre le sol (≥ 75 mm)"]]} />
        </div>
        <label className="case"><input id="ben-dalle" type="checkbox" checked={dalle} onChange={e => setDalle(e.target.checked)} />
          {" "}<span>Élément de type dalle (position des armatures non affectée par la construction) : −1 classe</span></label>
        <label className="case"><input id="ben-qualite" type="checkbox" checked={qualite} onChange={e => setQualite(e.target.checked)} />
          {" "}<span>Maîtrise particulière de la qualité de production du béton : −1 classe</span></label>
      </div>

      <div className="card" ref={refResultats}><h2>Résultats</h2>
        {r.erreur
          ? <div className="verdict ko" id="ben-verdict"><span>✖</span><div>{r.erreur}</div></div>
          : <div className="verdict ok" id="ben-verdict"><span>↔</span><div>
            Enrobage nominal c<sub>nom</sub> = {mm(r.cnomArrondi)}
            <small>c<sub>min</sub> = {mm(r.cmin)} ({r.cmin === r.cminB ? "adhérence" : r.cmin === r.det.cminDur ? `durabilité, ${r.det.expo} en S${r.det.S}` : "minimum 10 mm"})
              {" "}+ Δc<sub>dev</sub> = {mm(r.dcDev)}{r.minSol > r.cnom ? ` ; minimum ${r.minSol} mm contre le sol` : ""} ; arrondi aux 5 mm supérieurs</small></div></div>}
        {!r.erreur && (
          <div style={{ overflowX: "auto" }}>
            <table id="ben-res">
              <thead><tr><th>Exposition</th><th>Classe structurale</th><th>c<sub>min,dur</sub></th><th>Béton indicatif (annexe E)</th></tr></thead>
              <tbody>
                {r.parExpo.map(x => (
                  <tr key={x.expo}><td>{x.expo}{x.expo === r.det.expo ? " (gouverne)" : ""}</td><td className="num">S{x.S}</td>
                    <td className="num">{mm(x.cminDur)}</td><td className="num">≥ {NOM_CLASSE[x.fckIndicatif]}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {!r.erreur && !r.fckOk && (
          <div className="verdict ko" id="ben-fck"><span>✖</span><div>Classe de béton inférieure à la classe indicative {NOM_CLASSE[r.fckMin]} de l'annexe E pour ces expositions
            <small>L'annexe E est informative : vérifiez les exigences de la NF EN 206/CN (tableaux NA.F.1 et NA.F.2).</small></div></div>
        )}
        <div className="actions"><BoutonCopier refResultats={refResultats} refDetail={refDetail} desactive={!!r.erreur} /></div>
      </div>

      <div className="card"><h2>Détail des calculs</h2>
        <div id="ben-detail" ref={refDetail}>{!r.erreur && (
          <div className="formula">
            {r.parExpo.map(x => (
              <span key={x.expo}>{x.expo} : S4{x.mod.map(m => ` ${m.delta > 0 ? "+" : "−"} ${Math.abs(m.delta)} (${m.critere})`).join("")}
                {r.classeImposee ? ` → classe imposée S${r.classeImposee}` : ` → S${x.S}`} ; c<sub>min,dur</sub> = {mm(x.cminDur)} (tableau 4.4N)<br /></span>
            ))}
            c<sub>min,b</sub> = φ{+dg > 32 ? " + 5 mm (granulat > 32 mm)" : ""} = {mm(r.cminB)} (tableau 4.2)<br />
            c<sub>min</sub> = max(c<sub>min,b</sub> ; c<sub>min,dur</sub> ; 10 mm) = max({r.cminB} ; {r.det.cminDur} ; 10) = <strong>{mm(r.cmin)}</strong> (4.2)<br />
            c<sub>nom</sub> = c<sub>min</sub> + Δc<sub>dev</sub> = {r.cmin} + {r.dcDev} = {mm(r.cnom)} (4.1)
            {r.minSol > 0 && <> ; contact avec le sol (§4.4.1.3(4)) : ≥ {r.minSol} mm → {mm(r.cnomRetenu)}</>}
          </div>
        )}</div>
      </div>

      <div className="note">
        <strong>À vérifier :</strong> la modulation de la classe structurale suit le tableau 4.3N <em>recommandé</em> de l'EN 1992-1-1 ;
        l'annexe nationale française (tableau 4.3NF) retient d'autres seuils de résistance (par exemple XS2 en C40/50 : S3 selon l'AN, S4 ici)
        et des critères liés au liant : imposez la classe structurale si nécessaire. Les Δc<sub>dur,γ</sub>, Δc<sub>dur,st</sub>,
        Δc<sub>dur,add</sub> sont pris nuls. Surfaces irrégulières (§4.4.1.2(11)), abrasion (§4.4.1.2(13)), classes XF et XA (gel, attaque chimique)
        et enrobage pour la résistance au feu (EN 1992-1-2) non traités.
      </div>
    </section>
  );
}
