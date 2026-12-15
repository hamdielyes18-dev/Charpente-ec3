"use client";

// Module Charges neige / vent en React. Les calculs sont dans lib/ec3/charges.js ; ce composant ne fait que la saisie et l'affichage.
import { useMemo, useRef, useState } from "react";
import { useVue3D } from "../../vue3d-donnees.js";
import { calculerCharges, ZONES_NEIGE, VB0, TERRAIN } from "../../../lib/ec3/charges.js";
import { departementDePostal, neigeDefavorable, ventDefavorable } from "../../../lib/ec3/zonesClimat.js";
import { fmt } from "../../../lib/format.js";
import { BoutonCopier, Champ } from "../../calculs/commun/Resultats.js";

const nombre = s => +s;   // même conversion que le script d'origine (champ vide → 0)

function Detail({ r }) {
  return (
    <div className="formula">
      Neige : s<sub>k</sub> = s<sub>k0</sub> + Δs = {fmt(r.sk0, 2)} + {fmt(r.dS, 3)} = <strong>{fmt(r.sk, 3)} kN/m²</strong> (zone {r.zone}, A = {fmt(r.A, 0)} m)<br />
      s = {fmt(r.mu, 2)} × {fmt(r.ce, 2)} × {fmt(r.ct, 2)} × {fmt(r.sk, 3)} = <strong>{fmt(r.s, 3)} kN/m²</strong><br /><br />
      Vent : q<sub>b</sub> = 0,5 × 1,225 × {fmt(r.vb, 0)}² / 1000 = <strong>{fmt(r.qb, 3)} kN/m²</strong> (région {r.region})<br />
      Terrain {r.terrain} : z<sub>0</sub> = {fmt(r.z0, 3)} m ; z<sub>min</sub> = {fmt(r.zmin, 0)} m ; k<sub>r</sub> = 0,19·(z<sub>0</sub>/0,05)<sup>0,07</sup> = {fmt(r.kr, 4)}<br />
      c<sub>e</sub>(z) à z = {fmt(r.z, 1)} m{r.zCalc > r.z && <> (pris égal à z<sub>min</sub> = {fmt(r.zCalc, 0)} m)</>} → <strong>{fmt(r.ceZ, 3)}</strong><br />
      q<sub>p</sub> = {fmt(r.ceZ, 3)} × {fmt(r.qb, 3)} = <strong>{fmt(r.qp, 3)} kN/m²</strong><br />
      w = {fmt(r.cpe, 2)} × {fmt(r.qp, 3)} = <strong>{fmt(r.w, 3)} kN/m²</strong>
    </div>
  );
}

export default function ModuleCharges() {
  const [zone, setZone] = useState("A2");
  const [A, setA] = useState("150");
  const [mu, setMu] = useState("0.8");
  const [ce, setCe] = useState("1");
  const [ct, setCt] = useState("1");
  const [region, setRegion] = useState("2");
  const [terrain, setTerrain] = useState("II");
  const [z, setZ] = useState("8");
  const [cpe, setCpe] = useState("0.8");
  const [cp, setCp] = useState("");
  const dep = departementDePostal(cp), choisirCp = v => {
    setCp(v); const d = departementDePostal(v).dep; if (d) { setZone(neigeDefavorable(d.neige)); setRegion(ventDefavorable(d.vent)); }
  };
  const refResultats = useRef(null), refDetail = useRef(null);

  const r = useMemo(() => calculerCharges({
    zone, A: nombre(A), mu: nombre(mu), ce: nombre(ce), ct: nombre(ct),
    region, terrain, z: nombre(z), cpe: nombre(cpe),
  }), [zone, A, mu, ce, ct, region, terrain, z, cpe]);

  const lignes = r.erreur ? [] : [
    ["Neige sur toiture", <>s = μ·C<sub>e</sub>·C<sub>t</sub>·s<sub>k</sub></>, `${fmt(r.s, 3)} kN/m²`],
    ["Pression de base du vent", <>q<sub>b</sub> = ½·ρ·v<sub>b</sub>²</>, `${fmt(r.qb, 3)} kN/m²`],
    ["Coefficient d'exposition", <>c<sub>e</sub>(z)</>, fmt(r.ceZ, 3)],
    ["Pression de pointe", <>q<sub>p</sub> = c<sub>e</sub>(z)·q<sub>b</sub></>, `${fmt(r.qp, 3)} kN/m²`],
    ["Pression sur surface", <>w = c<sub>pe</sub>·q<sub>p</sub></>, `${fmt(r.w, 3)} kN/m²`],
  ];

  useVue3D("charges", { zone, A, region, terrain });
  return (
    <section id="charges" className="panel active">
      <div className="card">
        <h2>1. Neige (EN 1991-1-3)</h2>
        <div className="grid">
          <div style={{ gridColumn: "1 / -1" }}>
            <label htmlFor="c-cp">Code postal du site (remplit la zone de neige et la région de vent)</label>
            <input id="c-cp" inputMode="numeric" maxLength={5} placeholder="ex. 31000" value={cp} onChange={e => choisirCp(e.target.value.trim())} style={{ maxWidth: 200 }} />
            {cp && dep.erreur && <div className="hint">{dep.erreur}</div>}
            {dep.dep && <div className="hint"><strong>{dep.dep.code} — {dep.dep.nom}</strong> : zone de neige {dep.dep.neige.join(" / ")}, région de vent {dep.dep.vent.join(" / ")}.
              {(dep.dep.neige.length > 1 || dep.dep.vent.length > 1) && " Le département compte plusieurs zones : la plus défavorable est choisie ; corrigez-la ci-dessous si votre commune est dans une autre zone."} À vérifier (annexes nationales de 2007, liste par communes depuis l'amendement A2). L'altitude reste à saisir.</div>}
          </div>
          <div>
            <label htmlFor="c-zone">Zone de neige</label>
            <select id="c-zone" value={zone} onChange={e => setZone(e.target.value)}>
              {ZONES_NEIGE.map(zn => <option key={zn} value={zn}>{zn}</option>)}
            </select>
            <div className="hint">Zone à confirmer d'après l'annexe nationale et la carte de votre département.</div>
          </div>
          <Champ id="c-alt" label="Altitude du site A (m)" valeur={A} onChange={setA} min="0" max="2000" step="10"
            aide={<>Surcharge d'altitude ajoutée à s<sub>k0</sub> au-delà de 200 m (0 à 2000 m).</>} />
          <Champ id="c-mu" label={<>Coefficient de forme μ<sub>1</sub></>} valeur={mu} onChange={setMu} min="0" max="1" step="0.05"
            aide="0,8 pour toiture à pente ≤ 30°." />
          <Champ id="c-ce" label={<>Coefficient d'exposition C<sub>e</sub></>} valeur={ce} onChange={setCe} min="0.6" max="1.4" step="0.05" />
          <Champ id="c-ct" label={<>Coefficient thermique C<sub>t</sub></>} valeur={ct} onChange={setCt} min="0.5" max="1" step="0.05" />
        </div>
      </div>

      <div className="card">
        <h2>2. Vent (EN 1991-1-4)</h2>
        <div className="grid">
          <div>
            <label htmlFor="c-region">Région de vent</label>
            <select id="c-region" value={region} onChange={e => setRegion(e.target.value)}>
              {Object.entries(VB0).map(([n, v]) => <option key={n} value={n}>Région {n} — vb,0 = {v} m/s</option>)}
            </select>
            <div className="hint">Région à confirmer d'après la carte de l'annexe nationale.</div>
          </div>
          <div>
            <label htmlFor="c-terrain">Catégorie de terrain</label>
            <select id="c-terrain" value={terrain} onChange={e => setTerrain(e.target.value)}>
              {Object.entries(TERRAIN).map(([c, [, , lib]]) => <option key={c} value={c}>{c} — {lib}</option>)}
            </select>
          </div>
          <Champ id="c-z" label="Hauteur de référence z (m)" valeur={z} onChange={setZ} min="1" step="0.5"
            aide="Hauteur du point étudié (ex. hauteur à l'égout ou au faîtage)." />
          <Champ id="c-cpe" label={<>Coefficient de pression c<sub>pe</sub></>} valeur={cpe} onChange={setCpe} step="0.1"
            aide="Positif = pression, négatif = dépression." />
        </div>
      </div>

      <div className="card" ref={refResultats}>
        <h2>3. Résultats</h2>
        <div id="c-verdict">
          {r.erreur
            ? <div className="verdict ko"><span>✖</span><div>{r.erreur}</div></div>
            : <div className="verdict ok"><span>ℹ</span><div>Charges de référence calculées
                <small>À combiner avec les coefficients de combinaison et les cas de charge (EN 1990).</small></div></div>}
        </div>
        <div style={{ overflowX: "auto" }}>
          <table>
            <thead><tr><th>Charge</th><th>Formule</th><th>Valeur</th></tr></thead>
            <tbody id="c-res">{lignes.map(([nom, formule, valeur]) => (
              <tr key={nom}><td>{nom}</td><td className="formula">{formule}</td><td className="num"><strong>{valeur}</strong></td></tr>
            ))}</tbody>
          </table>
        </div>
        <div id="c-notes">
          {!r.erreur && (
            <div className="note">
              <strong>À confirmer :</strong> zone de neige, région de vent et leurs valeurs (s<sub>k0</sub>, v<sub>b,0</sub>) doivent être
              reprises de l'annexe nationale française pour votre département. Les lois d'altitude et le coefficient c<sub>e</sub>(z)
              (éq. 4.7 de l'EN 1991-1-4) sont à vérifier dans le texte. Le vent ne traite pas ici les effets de site, la dépression
              sur acrotère ni les cas combinés de toiture.
            </div>
          )}
        </div>
        <div className="actions">
          <BoutonCopier refResultats={refResultats} refDetail={refDetail} desactive={!!r.erreur} />
        </div>
      </div>

      <div className="card"><h2>Détail des calculs</h2>
        <div id="c-detail" ref={refDetail}>{!r.erreur && <Detail r={r} />}</div>
      </div>
    </section>
  );
}
