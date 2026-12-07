"use client";

// Module Contreventement : répartition des efforts horizontaux entre voiles. Calculs dans lib/ba/contreventement.js.
import { useMemo, useRef, useState } from "react";
import { useVue3D } from "../../vue3d-donnees.js";
import { calculerContreventement } from "../../../lib/ba/contreventement.js";
import { fmt } from "../../../lib/format.js";
import { BoutonCopier, Champ } from "../../calculs/commun/Resultats.js";

const DEPART = [
  { nom: "V1", x: "0", y: "5", dir: "y", l: "4", t: "0.20" },
  { nom: "V2", x: "12", y: "5", dir: "y", l: "6", t: "0.20" },
  { nom: "V3", x: "6", y: "0", dir: "x", l: "5", t: "0.20" },
  { nom: "V4", x: "6", y: "10", dir: "x", l: "5", t: "0.20" },
];

function Plan({ r }) {
  const W = 360, Hh = 300, S = Math.min((W - 40) / r.Lx, (Hh - 40) / r.Ly), x0 = 20, y0 = Hh - 20;
  const X = x => x0 + x * S, Y = y => y0 - y * S;
  return (
    <svg viewBox={`0 0 ${W} ${Hh}`} style={{ width: "100%", maxWidth: 380 }} role="img" aria-label="Plan des voiles de contreventement">
      <rect x={X(0)} y={Y(r.Ly)} width={r.Lx * S} height={r.Ly * S} fill="#f6f8fb" stroke="#bbc" strokeDasharray="4 3" />
      {r.voiles.map(v => {
        const dx = v.dir === "x" ? v.l / 2 : v.t / 2, dy = v.dir === "y" ? v.l / 2 : v.t / 2;
        return <g key={v.nom}><rect x={X(v.x - dx)} y={Y(v.y + dy)} width={Math.max(3, 2 * dx * S)} height={Math.max(3, 2 * dy * S)} fill="#556" />
          <text x={X(v.x) + 6} y={Y(v.y) - 6} fontSize="10">{v.nom}</text></g>;
      })}
      <circle cx={X(r.xm)} cy={Y(r.ym)} r="5" fill="#c00" /><text x={X(r.xm) + 7} y={Y(r.ym) + 12} fontSize="10" fill="#c00">G</text>
      <circle cx={X(r.xr)} cy={Y(r.yr)} r="5" fill="none" stroke="#06c" strokeWidth="2" /><text x={X(r.xr) + 7} y={Y(r.yr) - 6} fontSize="10" fill="#06c">C (torsion)</text>
    </svg>
  );
}

export default function ModuleContreventementBA() {
  const [voiles, setVoiles] = useState(DEPART);
  const [Fx, setFx] = useState("0"), [Fy, setFy] = useState("300"), [xm, setXm] = useState("6"), [ym, setYm] = useState("5");
  const [Lx, setLx] = useState("12"), [Ly, setLy] = useState("10"), [ea, setEa] = useState("0.05"), [hF, setHF] = useState("8");
  const refResultats = useRef(null), refDetail = useRef(null);
  const r = useMemo(() => calculerContreventement({ voiles: voiles.map(v => ({ ...v, x: +v.x, y: +v.y, l: +v.l, t: +v.t })),
    Fx: +Fx, Fy: +Fy, xm: +xm, ym: +ym, Lx: +Lx, Ly: +Ly, ea: +ea, hF: +hF }), [voiles, Fx, Fy, xm, ym, Lx, Ly, ea, hF]);
  const maj = (i, k, val) => setVoiles(vs => vs.map((v, j) => (j === i ? { ...v, [k]: val } : v)));

  useVue3D("ba-contreventement", { voiles, Lx, Ly, hF });
  return (
    <section id="ba-contreventement" className="panel active">
      <div className="card">
        <h2>1. Voiles (plan d'un niveau)</h2>
        <div style={{ overflowX: "auto" }}>
          <table id="bcv-saisie" style={{ fontSize: ".85rem" }}>
            <thead><tr><th>Voile</th><th>x centre (m)</th><th>y centre (m)</th><th>Direction</th><th>Longueur l (m)</th><th>Épaisseur t (m)</th><th></th></tr></thead>
            <tbody>{voiles.map((v, i) => (
              <tr key={i}>
                <td><input aria-label="nom" value={v.nom} onChange={e => maj(i, "nom", e.target.value)} style={{ width: 60 }} /></td>
                {["x", "y"].map(k => <td key={k}><input type="number" aria-label={`${v.nom} ${k}`} id={`bcv-${i}-${k}`} value={v[k]} step="0.1" onChange={e => maj(i, k, e.target.value)} /></td>)}
                <td><select aria-label={`${v.nom} direction`} value={v.dir} onChange={e => maj(i, "dir", e.target.value)}>
                  <option value="x">// x</option><option value="y">// y</option></select></td>
                {["l", "t"].map(k => <td key={k}><input type="number" aria-label={`${v.nom} ${k}`} id={`bcv-${i}-${k}`} value={v[k]} min="0.05" step="0.05" onChange={e => maj(i, k, e.target.value)} /></td>)}
                <td><button type="button" className="copy" onClick={() => setVoiles(vs => vs.filter((_, j) => j !== i))} aria-label={`Supprimer ${v.nom}`}>✕</button></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
        <button type="button" id="bcv-ajouter" className="copy" onClick={() => setVoiles(vs => [...vs, { nom: `V${vs.length + 1}`, x: "0", y: "0", dir: "x", l: "3", t: "0.20" }])}>Ajouter un voile</button>
      </div>
      <div className="card">
        <h2>2. Efforts et bâtiment</h2>
        <div className="grid">
          <Champ id="bcv-Fx" label={<>Effort F<sub>x</sub> (kN)</>} valeur={Fx} onChange={setFx} min="0" step="10" />
          <Champ id="bcv-Fy" label={<>Effort F<sub>y</sub> (kN)</>} valeur={Fy} onChange={setFy} min="0" step="10" aide="Effort tranchant du niveau étudié (vent ou séisme), cas étudiés séparément." />
          <Champ id="bcv-xm" label={<>Point d'application x<sub>G</sub> (m)</>} valeur={xm} onChange={setXm} step="0.1" aide="Centre des masses (séisme) ou centre de poussée (vent)." />
          <Champ id="bcv-ym" label={<>Point d'application y<sub>G</sub> (m)</>} valeur={ym} onChange={setYm} step="0.1" />
          <Champ id="bcv-Lx" label={<>Dimension du bâtiment L<sub>x</sub> (m)</>} valeur={Lx} onChange={setLx} min="1" step="0.5" />
          <Champ id="bcv-Ly" label={<>Dimension du bâtiment L<sub>y</sub> (m)</>} valeur={Ly} onChange={setLy} min="1" step="0.5" />
          <Champ id="bcv-ea" label="Excentricité accidentelle (fraction de L)" valeur={ea} onChange={setEa} min="0" step="0.01" aide="EC8 §4.3.2 : 0,05 ; 0 pour le vent sans excentricité imposée." />
          <Champ id="bcv-hF" label="Hauteur de la résultante au-dessus de la base (m)" valeur={hF} onChange={setHF} min="0" step="0.5" aide="Pour un moment indicatif M = F·h à la base de chaque voile." />
        </div>
      </div>
      <div className="card" ref={refResultats}><h2>Résultats</h2>
        {r.erreur ? <div className="verdict ko" id="bcv-verdict"><span>✖</span><div>{r.erreur}</div></div> : (<>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 16, alignItems: "flex-start" }}>
            <div style={{ flex: "1 1 280px", maxWidth: 380 }}><Plan r={r} /></div>
            <div style={{ flex: "2 1 360px", overflowX: "auto" }}>
              <table id="bcv-res"><thead><tr><th>Voile</th><th>I (m⁴)</th><th>Part directe</th><th>Effort maximal</th><th>Moment indicatif</th></tr></thead>
                <tbody>{r.voiles.map(v => (
                  <tr key={v.nom}><td>{v.nom} ({v.dir})</td><td className="num">{fmt(v.I, 3)}</td><td className="num">{fmt(v.part * 100, 1)} %</td>
                    <td className="num"><strong>{fmt(Math.abs(v.F), 1)} kN</strong><div className="hint">{v.casMax}</div></td><td className="num">{fmt(v.M, 0)} kN·m</td></tr>
                ))}</tbody>
              </table>
            </div>
          </div>
          <div className="note" style={{ marginTop: 8 }}>Efforts à reporter dans le module Voile (V et M à la base).</div>
        </>)}
        <div className="actions"><BoutonCopier refResultats={refResultats} refDetail={refDetail} desactive={!!r.erreur} /></div>
      </div>
      <div className="card"><h2>Détail des calculs</h2>
        <div id="bcv-detail" ref={refDetail}>{!r.erreur && (
          <div className="formula">
            I = t·l³/12 ; ΣI<sub>x</sub> = {fmt(r.SIx, 3)} m⁴ ; ΣI<sub>y</sub> = {fmt(r.SIy, 3)} m⁴<br />
            Centre de torsion : x<sub>C</sub> = Σ(I<sub>y</sub>·x)/ΣI<sub>y</sub> = {fmt(r.xr, 3)} m ; y<sub>C</sub> = Σ(I<sub>x</sub>·y)/ΣI<sub>x</sub> = {fmt(r.yr, 3)} m ;
            J = ΣI<sub>x</sub>(y − y<sub>C</sub>)² + ΣI<sub>y</sub>(x − x<sub>C</sub>)² = {fmt(r.J, 3)} m⁶<br />
            {r.cas.map(c => <span key={c.nom}>{c.nom} : e = {fmt(c.e, 3)} m ; M<sub>t</sub> = {fmt(c.Mt, 1)} kN·m<br /></span>)}
            F<sub>i</sub> = F·I<sub>i</sub>/ΣI + M<sub>t</sub>·I<sub>i</sub>·r<sub>i</sub>/J (r<sub>i</sub> : distance au centre de torsion, perpendiculaire au voile)
          </div>
        )}</div>
      </div>
      <div className="note">
        <strong>À vérifier :</strong> plancher infiniment rigide dans son plan ; voiles pleins en console, de même hauteur et même
        béton (rigidité ∝ I, déformation d'effort tranchant négligée : prudent pour les voiles longs, pas pour les voiles courts) ;
        voiles à ouvertures, refends en L ou en U et portiques non traités ; excentricité accidentelle appliquée des deux côtés ;
        effets du second ordre et répartition verticale des forces (vent, séisme) à établir par ailleurs.
      </div>
    </section>
  );
}
