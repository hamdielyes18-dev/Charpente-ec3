"use client";

// Éléments d'interface communs aux modules de béton armé récents (liste déroulante, indices, tableau des vérifications).
import { fmt } from "../../../lib/format.js";
import { LigneVerif } from "../../calculs/commun/Resultats.js";

export function Choix({ id, label, valeur, onChange, options, aide }) {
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

// « f_cd » → f<sub>cd</sub>
export function Indices({ t }) {
  return <>{String(t).split(/([\p{L}\d]_[\p{L}\d,;']+)/u).map((m, i) => {
    const k = m.match(/^([\p{L}\d])_([\p{L}\d,;']+)$/u);
    return k ? <span key={i}>{k[1]}<sub>{k[2]}</sub></span> : <span key={i}>{m}</span>;
  })}</>;
}

const unite = (v, u) => (u === "" ? fmt(v, 2) : u === "°" ? `${fmt(v, 1)}°` : `${fmt(v, u === "MPa" || u === "m" ? 2 : u === "kPa" ? 0 : 1)} ${u}`);

export function TableVerifs({ id, verifs }) {
  return (
    <div style={{ overflowX: "auto" }}>
      <table id={id}>
        <thead><tr><th>Vérification</th><th>Sollicitation</th><th>Résistance / limite</th><th>Taux</th><th></th></tr></thead>
        <tbody>{verifs.map(v => (
          <LigneVerif key={v.cle} nom={<><Indices t={v.nom} /><div className="hint"><Indices t={v.ref} /></div></>} taux={v.taux}
            sol={unite(v.sol, v.unite)} res={unite(v.res, v.unite)} />
        ))}</tbody>
      </table>
    </div>
  );
}
