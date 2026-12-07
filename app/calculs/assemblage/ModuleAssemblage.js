"use client";

// Module Assemblage boulonné en React. Les calculs sont dans lib/ec3/assemblage.js ; ce composant ne fait que la saisie et l'affichage.
import { useMemo, useRef, useState } from "react";
import { useVue3D } from "../../vue3d-donnees.js";
import { calculerAssemblage, BOULONS, FUB, FU_PLAQUE } from "../../../lib/ec3/assemblage.js";
import { fmt } from "../../../lib/format.js";
import { Sym, Verdict, LigneVerif, BoutonCopier, Champ } from "../commun/Resultats.js";

const nombre = s => +s;   // même conversion que le script d'origine (champ vide → 0)

function Detail({ r }) {
  return (
    <div className="formula">
      d = M{r.d}, classe {r.classe} → f<sub>ub</sub> = {r.fub} MPa, A<sub>s</sub> = {fmt(r.As, r.As % 1 ? 1 : 0)} mm², d<sub>0</sub> = {r.d0} mm<br />
      F<sub>v,Rd</sub> = α<sub>v</sub>·f<sub>ub</sub>·A<sub>s</sub>·m/γ<sub>M2</sub> = {fmt(r.av, 1)}·{r.fub}·{fmt(r.As, r.As % 1 ? 1 : 0)}·{r.m}/1,25 = <strong>{fmt(r.Fv, 1)} kN</strong><br />
      α<sub>b</sub> = min(e<sub>1</sub>/(3d<sub>0</sub>) ; f<sub>ub</sub>/f<sub>u</sub> ; 1) = min({fmt(r.e1 / (3 * r.d0), 3)} ; {fmt(r.fub / r.fu, 3)} ; 1) = <strong>{fmt(r.alphaB, 3)}</strong><br />
      F<sub>b,Rd</sub> = 2,5·α<sub>b</sub>·f<sub>u</sub>·d·t/γ<sub>M2</sub> = <strong>{fmt(r.Fb, 1)} kN</strong><br />
      F<sub>t,Rd</sub> = 0,9·f<sub>ub</sub>·A<sub>s</sub>/γ<sub>M2</sub> = <strong>{fmt(r.Ft, 1)} kN</strong><br />
      Efforts par boulon : V/n = {fmt(r.V, 1)}/{r.n} = {fmt(r.Fvd, 2)} kN ; N/n = {fmt(r.Ftd, 2)} kN
    </div>
  );
}

export default function ModuleAssemblage() {
  const [d, setD] = useState("16");
  const [classe, setClasse] = useState("8.8");
  const [m, setM] = useState("2");
  const [n, setN] = useState("4");
  const [e1, setE1] = useState("40");
  const [t, setT] = useState("10");
  const [fu, setFu] = useState("360");
  const [V, setV] = useState("120");
  const [N, setNt] = useState("0");
  const refResultats = useRef(null), refDetail = useRef(null);

  const r = useMemo(() => calculerAssemblage({
    d: nombre(d), classe, m: nombre(m), n: nombre(n), e1: nombre(e1), t: nombre(t), fu: nombre(fu), V: nombre(V), N: nombre(N),
  }), [d, classe, m, n, e1, t, fu, V, N]);

  const choix = (id, label, valeur, set, options) => (
    <div>
      <label htmlFor={id}>{label}</label>
      <select id={id} value={valeur} onChange={e => set(e.target.value)}>
        {options.map(([v, lib]) => <option key={v} value={v}>{lib}</option>)}
      </select>
    </div>
  );

  useVue3D("assemblage", { d, classe, m, n, e1, t });
  return (
    <section id="assemblage" className="panel active">
      <div className="card">
        <h2>1. Boulons et plaque</h2>
        <div className="grid">
          {choix("a-d", "Diamètre du boulon", d, setD, Object.keys(BOULONS).map(k => [k, `M${k}`]))}
          {choix("a-classe", "Classe de boulon", classe, setClasse, Object.keys(FUB).map(k => [k, k]))}
          {choix("a-plans", "Plans de cisaillement m", m, setM, [["1", "1"], ["2", "2"]])}
          <Champ id="a-n" label="Nombre de boulons n" valeur={n} onChange={setN} min="1" step="1" />
          <Champ id="a-e1" label={<>Distance de bord e<sub>1</sub> (mm)</>} valeur={e1} onChange={setE1} min="10" step="5" />
          <Champ id="a-t" label="Épaisseur de la plaque t (mm)" valeur={t} onChange={setT} min="3" step="1" />
          {choix("a-fu", <>Résistance plaque f<sub>u</sub> (MPa)</>, fu, setFu, FU_PLAQUE.map(([v, nuance]) => [String(v), `${nuance} (${v})`]))}
        </div>
      </div>

      <div className="card">
        <h2>2. Efforts sur l'assemblage</h2>
        <div className="grid">
          <Champ id="a-V" label={<>Effort de cisaillement V<sub>Ed</sub> (kN)</>} valeur={V} onChange={setV} min="0" step="5" />
          <Champ id="a-N" label={<>Effort de traction N<sub>Ed</sub> (kN)</>} valeur={N} onChange={setNt} min="0" step="5" />
        </div>
        <div className="hint" style={{ marginTop: 8 }}>Efforts totaux répartis également entre les boulons.</div>
      </div>

      <div className="card" ref={refResultats}>
        <h2>3. Résultats</h2>
        <div id="a-verdict"><Verdict erreur={r.erreur} ok={r.ok} tauxMax={r.tauxMax} /></div>
        <div style={{ overflowX: "auto" }}>
          <table>
            <thead><tr><th>Vérification (par boulon)</th><th>Sollicitation</th><th>Résistance</th><th>Taux</th><th></th></tr></thead>
            <tbody id="a-res">{!r.erreur && r.verifs.map(v => (
              <LigneVerif key={v.cle} nom={v.nom} taux={v.taux}
                sol={v.sym ? <><Sym s={v.sym} /> = {fmt(v.sol, 1)} kN</>
                  : <>F<sub>v,Ed</sub>/F<sub>v,Rd</sub> + F<sub>t,Ed</sub>/(1,4·F<sub>t,Rd</sub>)</>}
                res={v.symR ? <><Sym s={v.symR} /> = {fmt(v.res, 1)} kN</> : "≤ 1"} />
            ))}</tbody>
          </table>
        </div>
        <div id="a-notes">
          {!r.erreur && (
            <div className="note">
              <strong>Hypothèses :</strong> boulons non précontraints (catégorie A), section résistante A<sub>s</sub> prise pour
              le cisaillement (plan dans les filets, prudent). Distance e<sub>1</sub> donnée par l'utilisateur ; pas de vérification
              des pinces e<sub>2</sub>, p<sub>1</sub>, p<sub>2</sub>, ni de la section nette de la plaque, ni de l'effet de levier en traction.
            </div>
          )}
        </div>
        <div className="actions">
          <BoutonCopier refResultats={refResultats} refDetail={refDetail} desactive={!!r.erreur} />
        </div>
      </div>

      <div className="card"><h2>Détail des calculs</h2>
        <div id="a-detail" ref={refDetail}>{!r.erreur && <Detail r={r} />}</div>
      </div>
    </section>
  );
}
