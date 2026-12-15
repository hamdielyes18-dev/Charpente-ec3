"use client";

// Éléments d'affichage communs aux modules migrés : verdict, ligne de vérification, copie de la note.
import { useState } from "react";
import { fmt } from "../../../lib/format.js";
import { CATEGORIES, categorie } from "../../../lib/ec3/exploitation.js";

// "M_c,Rd" → M<sub>c,Rd</sub>
export function Sym({ s }) {
  const [base, indice] = s.split("_");
  return indice ? <>{base}<sub>{indice}</sub></> : <>{base}</>;
}

export function Verdict({ erreur, ok, tauxMax, message }) {
  if (erreur) return <div className="verdict ko"><span>✖</span><div>{erreur}</div></div>;
  return (
    <div className={`verdict ${ok ? "ok" : "ko"}`}>
      <span>{ok ? "✔" : "✖"}</span>
      <div>
        {message ?? (ok ? "Vérification satisfaite" : "Vérification non satisfaite")}
        <small>Taux maximal : {fmt(tauxMax * 100, 0)} %</small>
      </div>
    </div>
  );
}

// sol et res : contenu déjà mis en forme
export function LigneVerif({ nom, sol, res, taux }) {
  const ok = taux <= 1, pct = Math.min(taux * 100, 100);
  return (
    <tr>
      <td>{nom}</td>
      <td className="num">{sol}</td>
      <td className="num">{res}</td>
      <td className="num"><strong>{fmt(taux * 100, 0)} %</strong></td>
      <td style={{ minWidth: 110 }}>
        <div className="bar"><span className={ok ? "" : "ko"} style={{ width: `${pct}%` }} /></div>
        <span className={`badge ${ok ? "ok" : "ko"}`}>{ok ? "OK" : "NON VÉRIFIÉ"}</span>
      </td>
    </tr>
  );
}

// Copie verdict + tableau des résultats + détail des calculs (même texte que le script d'origine).
export function BoutonCopier({ refResultats, refDetail, desactive }) {
  const [copie, setCopie] = useState(false);
  const copier = () => {
    const verdict = refResultats.current?.querySelector(".verdict")?.innerText ?? "";
    const tableau = refResultats.current?.querySelector("table")?.innerText ?? "";
    const txt = [verdict, tableau, refDetail.current?.innerText ?? ""].join("\n\n");
    navigator.clipboard.writeText(txt).then(
      () => { setCopie(true); setTimeout(() => setCopie(false), 1500); },
      () => alert(txt));
  };
  return <button className="copy" onClick={copier} disabled={desactive}>{copie ? "Copié ✔" : "Copier la note de calcul"}</button>;
}

// Champ numérique avec libellé et aide facultative
export function Champ({ id, label, valeur, onChange, aide, ...attrs }) {
  return (
    <div>
      <label htmlFor={id}>{label}</label>
      <input id={id} type="number" value={valeur} onChange={e => onChange(e.target.value)} {...attrs} />
      {aide && <div className="hint">{aide}</div>}
    </div>
  );
}

export const NUANCES = [["235", "S235"], ["275", "S275"], ["355", "S355"]];

// Sélecteur de catégorie d'usage (EN 1991-1-1) : renseigne q_k d'après la table commune lib/ec3/exploitation.js.
// `valeur` : code de catégorie ("" = valeur libre) ; `onChoix(code, cat)` reçoit la catégorie choisie. `codes` limite la liste.
export function ChoixCategorie({ id, valeur, onChoix, codes }) {
  const liste = codes ? CATEGORIES.filter(c => codes.includes(c.code)) : CATEGORIES, c = categorie(valeur);
  return (
    <div>
      <label htmlFor={id}>Catégorie d'usage (EN 1991-1-1)</label>
      <select id={id} value={valeur} onChange={e => onChoix(e.target.value, categorie(e.target.value))}>
        <option value="">Valeur libre</option>
        {liste.map(k => <option key={k.code} value={k.code}>{k.nom}</option>)}
      </select>
      <div className="hint">{c ? <>{c.usage} : q<sub>k</sub> = {c.qk} kN/m², Q<sub>k</sub> = {c.Qk} kN ; ψ<sub>0</sub> = {c.psi0}, ψ<sub>2</sub> = {c.psi2}. À vérifier avec l'annexe nationale.</> : "Choisissez une catégorie pour remplir q automatiquement, ou saisissez la valeur."}</div>
    </div>
  );
}
