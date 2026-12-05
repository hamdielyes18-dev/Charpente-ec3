"use client";

// Module Silo rectangulaire en React. Les calculs sont dans lib/ec3/silo.js ; ce composant ne fait que la saisie et l'affichage.
import { useMemo, useRef, useState } from "react";
import { calculerSilo, SILO_MAT, PAROIS } from "../../../lib/ec3/silo.js";
import { fmt } from "../../../lib/format.js";
import { BoutonCopier, Champ } from "../commun/Resultats.js";

const nombre = s => +s;   // même conversion que le script d'origine (champ vide → 0)
const CLASSES = {
  "elance": "silo élancé (§5.2)",
  "intermediaire": "silo d'élancement intermédiaire",
  "peu-elance": "silo peu élancé",
};

function VerdictSilo({ r }) {
  if (r.erreur) return <div className="verdict ko"><span>✖</span><div>{r.erreur}</div></div>;
  if (r.classe === "elance")
    return <div className="verdict ok"><span>✔</span><div>Charges calculées : {CLASSES.elance}<small>h<sub>c</sub>/d<sub>c</sub> = {fmt(r.elancement, 2)} ≥ 2.</small></div></div>;
  return (
    <div className="verdict ko"><span>✖</span><div>
      {r.classe === "intermediaire" ? <>Silo d'élancement intermédiaire (1 &lt; h<sub>c</sub>/d<sub>c</sub> &lt; 2)</> : <>Silo peu élancé (h<sub>c</sub>/d<sub>c</sub> ≤ 1)</>} : non traité ici (§5.3).
      <small>Les valeurs ci-dessous sont celles de la méthode des silos élancés, données à titre indicatif.</small>
    </div></div>
  );
}

function Detail({ r }) {
  return (
    <div className="formula">
      Matériau : γ = {fmt(r.gamma, 1)} kN/m³ ; K = {fmt(r.K, 2)} ; μ = {fmt(r.mu, 2)} ; C<sub>op</sub> = {fmt(r.Cop, 1)}<br />
      z<sub>o</sub> = A/(μ·K·U) = {fmt(r.A, 2)}/({fmt(r.mu, 2)}·{fmt(r.K, 2)}·{fmt(r.U, 2)}) = <strong>{fmt(r.zo, 3)} m</strong><br />
      p<sub>ho</sub> = γ·K·z<sub>o</sub> = {fmt(r.gamma, 1)}·{fmt(r.K, 2)}·{fmt(r.zo, 3)} = <strong>{fmt(r.pho, 2)} kN/m²</strong><br />
      Y<sub>J</sub>(z) = 1 − exp(−z/z<sub>o</sub>) ; p<sub>hf</sub>(z) = p<sub>ho</sub>·Y<sub>J</sub>(z) ; p<sub>wf</sub> = μ·p<sub>hf</sub> ; p<sub>vf</sub> = p<sub>hf</sub>/K<br />
      n<sub>zSk</sub>(z) = μ·p<sub>ho</sub>·(z − z<sub>o</sub>·Y<sub>J</sub>(z))<br />
      Contrôle d'équilibre à la base : p<sub>vf</sub>·A + U·n<sub>zSk</sub> = {fmt(r.base.pvf * r.A + r.U * r.base.nzSk, 0)} kN = γ·A·h<sub>c</sub> = {fmt(r.gamma * r.A * r.hc, 0)} kN<br />
      E = 2e<sub>f</sub>/d<sub>c</sub> = {fmt(r.E, 3)} ; C<sub>pf</sub> = 0,21·C<sub>op</sub>·(1+2E²)·(1−exp(−1,5(h<sub>c</sub>/d<sub>c</sub>−1))) = {fmt(r.Cpf, 3)}<br />
      s = π·d<sub>c</sub>/16 = π·{fmt(r.dc, 2)}/16 = <strong>{fmt(r.s, 2)} m</strong>
    </div>
  );
}

export default function ModuleSilo() {
  const [mat, setMat] = useState("0");
  const [paroi, setParoi] = useState("1");
  const [a, setA] = useState("6");
  const [b, setB] = useState("6");
  const [hc, setHc] = useState("15");
  const [ef, setEf] = useState("0");
  const refResultats = useRef(null), refDetail = useRef(null);

  const r = useMemo(() => calculerSilo({
    mat: +mat, paroi: +paroi, a: nombre(a), b: nombre(b), hc: nombre(hc), ef: nombre(ef),
  }), [mat, paroi, a, b, hc, ef]);

  const lignes = r.erreur ? [] : [
    ["Aire de la section", <>A = a·b</>, `${fmt(r.A, 2)} m²`],
    ["Périmètre intérieur", <>U = 2(a+b)</>, `${fmt(r.U, 2)} m`],
    ["Dimension caractéristique", <>d<sub>c</sub> = 4A/U</>, `${fmt(r.dc, 2)} m`],
    ["Élancement", <>h<sub>c</sub>/d<sub>c</sub></>, fmt(r.elancement, 2)],
    ["Profondeur caractéristique", <>z<sub>o</sub> = A/(μ·K·U)</>, `${fmt(r.zo, 3)} m`],
    ["Pression horizontale max. (base)", <>p<sub>hf</sub>(h<sub>c</sub>) = γ·K·z<sub>o</sub>·Y<sub>J</sub></>, `${fmt(r.base.phf, 2)} kN/m²`],
    ["Frottement de paroi max.", <>p<sub>wf</sub> = μ·p<sub>hf</sub></>, `${fmt(r.base.pwf, 2)} kN/m²`],
    ["Pression verticale max.", <>p<sub>vf</sub> = p<sub>hf</sub>/K</>, `${fmt(r.base.pvf, 2)} kN/m²`],
    ["Effort vertical dans la paroi max.", <>n<sub>zSk</sub>(h<sub>c</sub>)</>, `${fmt(r.base.nzSk, 2)} kN/m`],
    ["Coefficient de pression localisée", <>C<sub>pf</sub> (éq. 5.9)</>, fmt(r.Cpf, 3)],
    ["Pression localisée de référence", <>p<sub>pf</sub> = C<sub>pf</sub>·p<sub>hf</sub></>, `${fmt(r.ppf, 2)} kN/m²`],
    ["Pression localisée, paroi non circulaire", <>p<sub>pf,nc</sub> = 0,36·p<sub>pf</sub></>, `${fmt(r.ppfnc, 2)} kN/m²`],
    ["Hauteur de la zone localisée", <>s = π·d<sub>c</sub>/16</>, `${fmt(r.s, 2)} m`],
  ];

  return (
    <section id="silo" className="panel active">
      <div className="card">
        <h2>1. Géométrie et matériau (EN 1991-4, silo élancé, §5.2.1)</h2>
        <div className="grid">
          <div>
            <label htmlFor="s-mat">Matériau ensilé (tableau E.1)</label>
            <select id="s-mat" value={mat} onChange={e => setMat(e.target.value)}>
              {SILO_MAT.map((m, i) => <option key={m[0]} value={i}>{m[0]}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="s-mu">Type de paroi (frottement μ)</label>
            <select id="s-mu" value={paroi} onChange={e => setParoi(e.target.value)}>
              {PAROIS.map((p, i) => <option key={p} value={i}>{p}</option>)}
            </select>
          </div>
          <Champ id="s-a" label="Côté a en plan (m)" valeur={a} onChange={setA} min="0.5" step="0.1" />
          <Champ id="s-b" label="Côté b en plan (m)" valeur={b} onChange={setB} min="0.5" step="0.1" />
          <Champ id="s-hc" label="Hauteur de remplissage hc (m)" valeur={hc} onChange={setHc} min="0.5" step="0.1" />
          <Champ id="s-ef" label="Excentrement du talus ef (m)" valeur={ef} onChange={setEf} min="0" step="0.05" aide="0 si le remplissage est centré." />
        </div>
        <div className="hint" style={{ marginTop: 10 }}>
          Valeurs caractéristiques : γ = poids spécifique maximal, K = coefficient moyen de contrainte latérale, μ = frottement moyen
          de paroi, C<sub>op</sub> = coefficient de référence (tableau E.1).
        </div>
      </div>

      <div className="card" ref={refResultats}>
        <h2>2. Résultats</h2>
        <div id="s-verdict"><VerdictSilo r={r} /></div>
        <div style={{ overflowX: "auto" }}>
          <table>
            <thead><tr><th>Grandeur</th><th>Formule</th><th>Valeur</th></tr></thead>
            <tbody id="s-res">{lignes.map(([nom, formule, valeur]) => (
              <tr key={nom}><td>{nom}</td><td className="formula">{formule}</td><td className="num"><strong>{valeur}</strong></td></tr>
            ))}</tbody>
          </table>
        </div>
        <div id="s-notes">
          {!r.erreur && (
            <div className="note">
              <strong>Matériau :</strong> {r.nom} — γ = {fmt(r.gamma, 1)} kN/m³, K = {fmt(r.K, 2)}, μ = {fmt(r.mu, 2)} (type {r.paroi}),
              C<sub>op</sub> = {fmt(r.Cop, 1)}. Classe : {CLASSES[r.classe]}. Valeurs caractéristiques, sans coefficients partiels.
            </div>
          )}
        </div>
        <div className="actions">
          <BoutonCopier refResultats={refResultats} refDetail={refDetail} desactive={!!r.erreur} />
        </div>
      </div>

      <div className="card"><h2>Pressions en fonction de la profondeur (remplissage, valeurs caractéristiques)</h2>
        <div style={{ overflowX: "auto" }}>
          <table>
            <thead><tr><th>z (m)</th><th>p<sub>hf</sub> (kN/m²)</th><th>p<sub>wf</sub> (kN/m²)</th><th>p<sub>vf</sub> (kN/m²)</th><th>n<sub>zSk</sub> (kN/m)</th></tr></thead>
            <tbody id="s-prof">{!r.erreur && r.profil.map(p => (
              <tr key={p.z}>
                <td className="num">{fmt(p.z, 2)}</td><td className="num">{fmt(p.phf, 2)}</td><td className="num">{fmt(p.pwf, 2)}</td>
                <td className="num">{fmt(p.pvf, 2)}</td><td className="num">{fmt(p.nzSk, 2)}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      </div>

      <div className="card"><h2>Détail des calculs</h2>
        <div id="s-detail" ref={refDetail}>{!r.erreur && <Detail r={r} />}</div>
      </div>

      <div className="note">
        <strong>Limites :</strong> seuls les silos élancés (h<sub>c</sub>/d<sub>c</sub> ≥ 2) sont traités ; les silos d'élancement
        intermédiaire et peu élancés (§5.3) ne le sont pas. Les silos à angles arrondis sont hors norme (quatre faces planes supposées).
        La charge de vidange (§5.2.2) n'est pas calculée. Les coefficients partiels de charge (EN 1990) ne sont pas appliqués.
        <br /><strong>À vérifier :</strong> d<sub>c</sub> est pris égal à 4A/U (figure 1.1d de l'EN 1991-4 à confirmer pour une
        section rectangulaire) ; K et μ sont les valeurs moyennes du tableau E.1, alors que le tableau 3.1 de l'EN 1991-4 demande,
        pour la pression horizontale maximale, K majoré et μ minoré par les coefficients a<sub>K</sub> et a<sub>μ</sub>.
      </div>
    </section>
  );
}
