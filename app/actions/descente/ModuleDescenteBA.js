"use client";

// Module Descente de charges d'un poteau. Calculs dans lib/ba/descente.js.
import { categorie } from "../../../lib/ec3/exploitation.js";
import { useMemo, useRef, useState } from "react";
import { useVue3D } from "../../vue3d-donnees.js";
import { calculerDescente, CATEGORIES, alphaN } from "../../../lib/ba/descente.js";
import { fmt } from "../../../lib/format.js";
import { BoutonCopier } from "../../calculs/commun/Resultats.js";

// Catégorie de la descente → catégorie de la table commune (q renseigné au changement de catégorie ; C : C1 à C5 diffèrent, à saisir)
const Q_PAR_CAT = { toiture: "H-etanche", A: "A-plancher", B: "B", D: "D1", E: "E1", F: "F" };
const etage = (nom, o = {}) => ({
  nom, cat: "B", lx: "6", ly: "7", e: "0.20", gp: "1.5", q: "2.5", qp: "1.0",
  bx: "0.30", hx: "0.50", Lx: "5.6", by: "0.30", hy: "0.50", Ly: "6.6", pb: "0.40", ph: "0.40", pH: "3.0", ...o,
});
const DEPART = [
  etage("Terrasse", { cat: "toiture", gp: "2.5", q: "0.8", qp: "0" }),
  etage("R+3"), etage("R+2"), etage("R+1"), etage("RdC", { pH: "3.5" }),
];

// colonnes saisies : [clé, en-tête, largeur]
const COLS = [
  ["lx", <>l<sub>x</sub> (m)</>, "lx"], ["ly", <>l<sub>y</sub> (m)</>, "ly"], ["e", "e dalle (m)"], ["gp", "g' (kN/m²)"], ["q", "q (kN/m²)"], ["qp", "q' (kN/m²)"],
  ["bx", "b"], ["hx", "h"], ["Lx", "L"], ["by", "b"], ["hy", "h"], ["Ly", "L"], ["pb", "b"], ["ph", "h"], ["pH", "H"],
];

const vers = n => ({
  nom: n.nom, cat: n.cat, lx: +n.lx, ly: +n.ly, e: +n.e, gp: +n.gp, q: +n.q, qp: +n.qp,
  poutres: [{ b: +n.bx, h: +n.hx, L: +n.Lx }, { b: +n.by, h: +n.hy, L: +n.Ly }],
  poteau: { b: +n.pb, h: +n.ph, H: +n.pH },
});

export default function ModuleDescenteBA() {
  const [niveaux, setNiveaux] = useState(DEPART);
  const [k, setK] = useState("1.1"), [deg, setDeg] = useState("en");
  const refResultats = useRef(null), refDetail = useRef(null);

  const r = useMemo(() => calculerDescente({ k: +k, gammaB: 25, degression: deg, niveaux: niveaux.map(vers) }), [niveaux, k, deg]);
  const maj = (i, cle, v) => setNiveaux(ns => ns.map((n, j) => (j === i ? { ...n, [cle]: v } : n)));
  const ajouter = () => setNiveaux(ns => [...ns, { ...ns[ns.length - 1], nom: `Niveau ${ns.length + 1}` }]);
  const supprimer = i => setNiveaux(ns => (ns.length > 1 ? ns.filter((_, j) => j !== i) : ns));
  const cellule = { width: 62, padding: "3px 4px" };

  useVue3D("ba-descente", { niveaux: niveaux.length });
  return (
    <section id="ba-descente" className="panel active">
      <div className="card">
        <h2>1. Niveaux (du haut vers le bas)</h2>
        <div className="grid">
          <div>
            <label htmlFor="bdc-k">Coefficient de continuité k</label>
            <select id="bdc-k" value={k} onChange={e => setK(e.target.value)}>
              <option value="1">1,00 — appui de rive, travées isostatiques, appuis intérieurs courants</option>
              <option value="1.1">1,10 — premier appui intérieur, 3 travées égales</option>
              <option value="1.143">1,143 — premier appui intérieur, 4 travées égales et plus</option>
              <option value="1.25">1,25 — appui central, 2 travées égales</option>
            </select>
            <div className="hint">Rapport réaction continue / réaction isostatique d'une poutre à travées égales sous charge uniforme (analyse élastique, EN 1992-1-1 §5.4). Pour des travées inégales, utiliser les réactions de l'onglet Poutre continue.</div>
          </div>
          <div>
            <label htmlFor="bdc-deg">Dégression des charges d'exploitation</label>
            <select id="bdc-deg" value={deg} onChange={e => setDeg(e.target.value)}>
              <option value="en">EN 1991-1-1 : αn = (2 + (n − 2)ψ0)/n, ψ0 = 0,7</option>
              <option value="an">Annexe nationale : αn = 0,5 + 1,36/n (à vérifier)</option>
              <option value="aucune">Aucune dégression</option>
            </select>
            <div className="hint">Le choix d'une catégorie renseigne q (EN 1991-1-1, annexe nationale ; catégorie C : 2,5 à 5 kN/m² selon C1 à C5, à saisir). S'applique aux catégories A à D ; toiture, E, F et cloisons q' non dégressives.</div>
          </div>
        </div>
        <div style={{ overflowX: "auto", marginTop: 12 }}>
          <table id="bdc-saisie" style={{ fontSize: ".82rem" }}>
            <thead>
              <tr><th rowSpan={2}>Niveau</th><th rowSpan={2}>Usage</th><th colSpan={6}>Plancher (aire tributaire l<sub>x</sub> × l<sub>y</sub>)</th>
                <th colSpan={3}>Poutre // x (m)</th><th colSpan={3}>Poutre // y (m)</th><th colSpan={3}>Poteau sous le niveau (m)</th>
<th rowSpan={2}></th></tr>
              <tr>{COLS.map(([c, t]) => <th key={c} style={{ fontWeight: 500 }}>{t}</th>)}</tr>
            </thead>
            <tbody>{niveaux.map((n, i) => (
              <tr key={i}>
                <td><input aria-label="Nom du niveau" value={n.nom} onChange={e => maj(i, "nom", e.target.value)} style={{ width: 80, padding: "3px 4px" }} /></td>
                <td><select aria-label="Catégorie d'usage" value={n.cat} onChange={e => { const t = Q_PAR_CAT[e.target.value]; setNiveaux(ns => ns.map((m, j) => (j === i ? { ...m, cat: e.target.value, ...(t ? { q: String(categorie(t).qk) } : {}) } : m))); }} style={{ width: 150, padding: "3px 4px" }}>
                  {CATEGORIES.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></td>
                {COLS.map(([c, t]) => (
                  <td key={c}><input type="number" aria-label={`${n.nom} ${typeof t === "string" ? t : c}`} id={`bdc-${i}-${c}`} value={n[c]} min="0" step="0.05"
                    onChange={e => maj(i, c, e.target.value)} style={cellule} /></td>
                ))}
                <td><button type="button" className="copy" onClick={() => supprimer(i)} title="Supprimer ce niveau" aria-label={`Supprimer ${n.nom}`}>✕</button></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
        <div className="actions" style={{ marginTop: 10 }}>
          <button type="button" id="bdc-ajouter" className="copy" onClick={ajouter}>Ajouter un niveau en dessous</button>
        </div>
        <div className="hint" style={{ marginTop: 8 }}>
          Béton 25 kN/m³. Poutres : seule la retombée sous la dalle (h − e) est comptée ; longueur nulle s'il n'y en a pas.
          Poteau : hauteur d'étage H, compté sous la dalle (H − e), sans coefficient k. g' : revêtements, chapes, faux plafonds,
          cloisons fixes ; q' : cloisons mobiles (EN 1991-1-1 §6.3.1.2(8)), non dégressives.
        </div>
      </div>

      <div className="card" ref={refResultats}>
        <h2>2. Résultats</h2>
        {r.erreur
          ? <div className="verdict ko"><span>✖</span><div>{r.erreur}</div></div>
          : <div className="verdict ok" id="bdc-verdict"><span>↓</span><div>
            Pied du poteau ({r.lignes[r.lignes.length - 1].nom}) : N<sub>Ed</sub> = {fmt(r.NEd, 1)} kN (ELU) ; N<sub>ser</sub> = {fmt(r.Nser, 1)} kN (ELS)
            <small>G = {fmt(r.G, 1)} kN ; Q = {fmt(r.Q, 1)} kN après dégression — à reporter dans les modules Poteau et Fondations</small></div></div>}
        {!r.erreur && (
          <div style={{ overflowX: "auto" }}>
            <table id="bdc-res">
              <thead><tr><th>Niveau</th><th>G niveau</th><th>Q niveau</th><th>ΣG</th><th>ΣQ brut</th><th>n ; α<sub>n</sub></th>
                <th>ΣQ retenu</th><th>N<sub>Ed</sub> (ELU)</th><th>N<sub>ser</sub></th><th>σ poteau</th></tr></thead>
              <tbody>{r.lignes.map((l, i) => (
                <tr key={i}>
                  <td>{l.nom}</td><td className="num">{fmt(l.G, 1)}</td><td className="num">{fmt(l.Q, 1)}</td>
                  <td className="num">{fmt(l.Gc, 1)}</td><td className="num">{fmt(l.QcBrut, 1)}</td>
                  <td className="num">{`${l.nDeg} ; ${fmt(l.alpha, 3)}`}</td>
                  <td className="num">{fmt(l.Qc, 1)}</td><td className="num"><strong>{fmt(l.NEd, 1)}</strong></td>
                  <td className="num">{fmt(l.Nser, 1)}</td><td className="num">{fmt(l.sigma, 2)} MPa</td>
                </tr>
              ))}</tbody>
            </table>
            <div className="hint">Efforts en kN, cumulés au pied du poteau de chaque niveau ; σ = N<sub>Ed</sub>/(b·h) sur la section brute du poteau.</div>
          </div>
        )}
        <div className="actions"><BoutonCopier refResultats={refResultats} refDetail={refDetail} desactive={!!r.erreur} /></div>
      </div>

      <div className="card"><h2>Détail des calculs</h2>
        <div id="bdc-detail" ref={refDetail}>{!r.erreur && (
          <div className="formula">
            {r.lignes.map((l, i) => (
              <div key={i} style={{ marginBottom: 6 }}>
                <strong>{l.nom}</strong> : aire A = {fmt(l.A, 2)} m² ; dalle k·25·A·e = {fmt(l.Gdalle, 1)} ; g' k·g'·A = {fmt(l.Gfinitions, 1)} ;
                retombées k·25·Σb(h − e)L = {fmt(l.Gpoutres, 1)} ; poteau 25·b·h·(H − e) = {fmt(l.Gpoteau, 1)} → G = {fmt(l.G, 1)} kN ;
                q : k·q·A = {fmt(l.Qq, 1)} kN {l.degressif ? "(dégressive)" : "(non dégressive)"} ; q' : k·q'·A = {fmt(l.Qcloisons, 1)} kN
              </div>
            ))}
            Combinaisons : N<sub>Ed</sub> = 1,35·ΣG + 1,5·ΣQ ; N<sub>ser</sub> = ΣG + ΣQ.
            {deg === "en" && <> Dégression : ΣQ = α<sub>n</sub>·ΣQ<sub>A–D</sub> + ΣQ<sub>autres</sub>, α<sub>n</sub> = (2 + (n − 2)·0,7)/n
              (α<sub>5</sub> = {fmt(alphaN(5, "en"), 3)}).</>}
            {deg === "an" && <> Dégression : α<sub>n</sub> = 0,5 + 1,36/n ≤ 1 (α<sub>5</sub> = {fmt(alphaN(5, "an"), 3)}).</>}
          </div>
        )}</div>
      </div>

      <div className="note">
        <strong>À vérifier :</strong> aires tributaires (moitié des portées adjacentes) ; k établi pour des travées égales sous charge uniforme (travées inégales : réactions de l'onglet Poutre continue) ;
        expression de la dégression de l'annexe nationale française (NF EN 1991-1-1/NA) à confirmer sur le texte en vigueur ;
        la réduction α<sub>A</sub> des planchers de grande surface n'est pas appliquée. Charges de neige, de vent et sismiques non comprises ;
        poids des façades et murs portés à ajouter dans g' (en kN/m² équivalents sur l'aire tributaire).
      </div>
    </section>
  );
}
