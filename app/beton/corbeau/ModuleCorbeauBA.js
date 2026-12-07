"use client";

// Module Corbeau (bielles et tirants). Calculs dans lib/ba/corbeau.js.
import { useMemo, useRef, useState } from "react";
import { useVue3D } from "../../vue3d-donnees.js";
import { calculerCorbeau } from "../../../lib/ba/corbeau.js";
import { CLASSES_BETON, DIAMETRES } from "../../../lib/ba/materiaux.js";
import { fmt } from "../../../lib/format.js";
import { Verdict, LigneVerif, BoutonCopier, Champ } from "../../calculs/commun/Resultats.js";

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

function Indices({ t }) {
  return <>{t.split(/([\p{L}\d]_[\p{L}\d,']+)/u).map((m, i) => {
    const k = m.match(/^([\p{L}\d])_([\p{L}\d,']+)$/u);
    return k ? <span key={i}>{k[1]}<sub>{k[2]}</sub></span> : <span key={i}>{m}</span>;
  })}</>;
}

const unite = (v, u) => (u === "" ? fmt(v, 2) : `${fmt(v, u === "MPa" ? 2 : 0)} ${u}`);

// Schéma : poteau, corbeau, tirant, bielle, charge
function Schema({ r }) {
  const W = 420, H = 280, S = Math.min(220 / (r.ac + r.a1 / 2 + 150), 200 / (r.hc + 100));
  const xf = 150, yt = 50;                                   // nu du poteau, dessus du corbeau
  const L = (r.ac + r.a1 / 2 + 100) * S;
  const yTir = yt + (r.hc - r.d) * S, yNode = yt + (r.d - r.y / 2) * S, xLoad = xf + r.ac * S;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", maxWidth: 440 }} role="img" aria-label="Schéma bielles et tirants du corbeau">
      <rect x={xf - 80} y={10} width={80} height={H - 20} fill="#dde3ea" stroke="#556" />
      <path d={`M${xf},${yt} h${L} v${r.hc * S * 0.45} L${xf},${yt + r.hc * S} Z`} fill="#eef2f7" stroke="#334" strokeWidth="1.3" />
      <rect x={xLoad - r.a1 * S / 2} y={yt - 6} width={r.a1 * S} height={6} fill="#555" />
      <line x1={xLoad} y1={yt - 40} x2={xLoad} y2={yt - 8} stroke="#c00" strokeWidth="2" markerEnd="url(#bco-fl)" />
      <text x={xLoad + 6} y={yt - 28} fontSize="11" fill="#c00">F<tspan fontSize="8" dy="2">Ed</tspan></text>
      <line x1={xf - 60} y1={yTir} x2={xLoad + 20} y2={yTir} stroke="#06c" strokeWidth="2.5" />
      <text x={xf + 4} y={yTir - 4} fontSize="10" fill="#06c">tirant F<tspan fontSize="8" dy="2">td</tspan><tspan dy="-2"> = {fmt(r.Ftd, 0)} kN</tspan></text>
      <line x1={xLoad} y1={yTir} x2={xf} y2={yNode} stroke="#c60" strokeWidth="2.5" strokeDasharray="7 4" />
      <rect x={xf - 2} y={yNode - r.y * S / 2} width={4} height={r.y * S} fill="#c60" />
      <text x={xf + 8} y={yNode + 16} fontSize="10" fill="#c60">bielle, θ = {fmt(r.theta * 180 / Math.PI, 1)}°</text>
      <defs><marker id="bco-fl" markerWidth="8" markerHeight="8" refX="4" refY="7" orient="auto"><path d="M0,0 L8,0 L4,8 Z" fill="#c00" transform="rotate(-90 4 4)" /></marker></defs>
    </svg>
  );
}

export default function ModuleCorbeauBA() {
  const [b, setB] = useState("400"), [hc, setHc] = useState("550"), [dd, setDd] = useState("500"), [ac, setAc] = useState("250");
  const [aH, setAH] = useState("50"), [a1, setA1] = useState("150"), [b1, setB1] = useState("300");
  const [FEd, setFEd] = useState("500"), [HEd, setHEd] = useState("100"), [fck, setFck] = useState("30");
  const [phi, setPhi] = useState("20"), [phiL, setPhiL] = useState("10");
  const refResultats = useRef(null), refDetail = useRef(null);

  const r = useMemo(() => calculerCorbeau({ b: +b, hc: +hc, d: +dd, ac: +ac, aH: +aH, a1: +a1, b1: +b1, FEd: +FEd, HEd: +HEd,
    fck: +fck, fyk: 500, phi: +phi, phiL: +phiL }), [b, hc, dd, ac, aH, a1, b1, FEd, HEd, fck, phi, phiL]);

  useVue3D("ba-corbeau", { b, hc, ac });
  return (
    <section id="ba-corbeau" className="panel active">
      <div className="card">
        <h2>1. Géométrie et efforts</h2>
        <div className="grid">
          <Champ id="bco-b" label="Largeur b (mm)" valeur={b} onChange={setB} min="100" step="10" />
          <Champ id="bco-hc" label={<>Hauteur au nu h<sub>c</sub> (mm)</>} valeur={hc} onChange={setHc} min="100" step="10" />
          <Champ id="bco-d" label="Hauteur utile d (mm)" valeur={dd} onChange={setDd} min="50" step="5" />
          <Champ id="bco-ac" label={<>Distance a<sub>c</sub> de la charge au nu (mm)</>} valeur={ac} onChange={setAc} min="10" step="10" />
          <Champ id="bco-a1" label={<>Appareil d'appui a<sub>1</sub> (mm, saillie)</>} valeur={a1} onChange={setA1} min="10" step="10" />
          <Champ id="bco-b1" label={<>Appareil d'appui b<sub>1</sub> (mm, largeur)</>} valeur={b1} onChange={setB1} min="10" step="10" />
          <Champ id="bco-F" label={<>Charge verticale F<sub>Ed</sub> (kN)</>} valeur={FEd} onChange={setFEd} min="0" step="10" />
          <Champ id="bco-H" label={<>Effort horizontal H<sub>Ed</sub> (kN)</>} valeur={HEd} onChange={setHEd} min="0" step="5"
            aide="Retrait, dilatation, frottement : au moins 0,2·FEd est une valeur courante en l'absence de calcul." />
          <Champ id="bco-aH" label={<>Hauteur a<sub>H</sub> de H<sub>Ed</sub> au-dessus du tirant (mm)</>} valeur={aH} onChange={setAH} min="0" step="5" />
          <Choix id="bco-beton" label="Classe de béton" valeur={fck} onChange={setFck} options={CLASSES_BETON.map(v => [String(v.fck), v.nom])} />
          <Choix id="bco-phi" label="Aciers principaux (tirant)" valeur={phi} onChange={setPhi} options={DIAMETRES.filter(v => v >= 10).map(v => [String(v), `HA${v}`])} />
          <Choix id="bco-phil" label="Cadres" valeur={phiL} onChange={setPhiL} options={[6, 8, 10, 12].map(v => [String(v), `HA${v}`])} />
        </div>
      </div>

      <div className="card" ref={refResultats}><h2>Résultats</h2>
        <div id="bco-verdict"><Verdict erreur={r.erreur} ok={r.ok} tauxMax={r.tauxMax} /></div>
        {!r.erreur && (<>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 16, alignItems: "flex-start" }}>
            <div style={{ flex: "1 1 300px", maxWidth: 440 }}><Schema r={r} /></div>
            <div style={{ flex: "2 1 340px", overflowX: "auto" }}>
              <table id="bco-arm">
                <thead><tr><th>Grandeur</th><th>Valeur</th></tr></thead>
                <tbody>
                  <tr><td>Bras de levier z<sub>0</sub> ; tan θ</td><td className="num">{fmt(r.z0, 0)} mm ; {fmt(r.tanT, 2)}</td></tr>
                  <tr><td>Effort dans le tirant F<sub>td</sub></td><td className="num"><strong>{fmt(r.Ftd, 1)} kN</strong></td></tr>
                  <tr><td>Aciers principaux A<sub>s</sub> = F<sub>td</sub>/f<sub>yd</sub></td><td className="num">{fmt(r.As, 0)} mm² → <strong>{r.nb} HA{r.phi}</strong></td></tr>
                  <tr><td>Cadres {r.cadres.type}</td><td className="num">{r.cadres.n > 0
                    ? <>{fmt(r.cadres.AsLnk, 0)} mm² → <strong>{r.cadres.n} cadres HA{r.phiL}</strong></> : "—"}</td></tr>
                </tbody>
              </table>
            </div>
          </div>
          <div style={{ overflowX: "auto" }}>
            <table id="bco-res">
              <thead><tr><th>Vérification</th><th>Sollicitation</th><th>Résistance / limite</th><th>Taux</th><th></th></tr></thead>
              <tbody>{r.verifs.map(v => (
                <LigneVerif key={v.cle} nom={<><Indices t={v.nom} /><div className="hint">{v.ref}</div></>} taux={v.taux}
                  sol={unite(v.sol, v.unite)} res={unite(v.res, v.unite)} />
              ))}</tbody>
            </table>
          </div>
        </>)}
        <div className="actions"><BoutonCopier refResultats={refResultats} refDetail={refDetail} desactive={!!r.erreur} /></div>
      </div>

      <div className="card"><h2>Détail des calculs</h2>
        <div id="bco-detail" ref={refDetail}>{!r.erreur && (
          <div className="formula">
            ν' = 1 − f<sub>ck</sub>/250 = {fmt(r.nup, 3)} ; nœud CCC : σ<sub>Rd</sub> = 1,0·ν'·f<sub>cd</sub> = {fmt(r.sCCC, 2)} MPa ; nœud CCT : 0,85·ν'·f<sub>cd</sub> = {fmt(r.sCCT, 2)} MPa<br />
            Itérations : y = (F<sub>td</sub> − H<sub>Ed</sub>)/(b·σ<sub>Rd</sub>) = {fmt(r.y, 1)} mm ; z<sub>0</sub> = d − y/2 = {fmt(r.z0, 1)} mm<br />
            F<sub>td</sub> = F<sub>Ed</sub>·a<sub>c</sub>/z<sub>0</sub> + H<sub>Ed</sub>·(a<sub>H</sub> + z<sub>0</sub>)/z<sub>0</sub> = {fmt(r.Ftd, 2)} kN ; bielle : {fmt(r.Fstrut, 1)} kN ; tan θ = z<sub>0</sub>/a<sub>c</sub> = {fmt(r.tanT, 3)}<br />
            A<sub>s</sub> = F<sub>td</sub>/f<sub>yd</sub> = {fmt(r.As, 0)} mm² ; {r.court
              ? <>a<sub>c</sub> ≤ 0,5h<sub>c</sub> : cadres horizontaux ≥ 0,25·A<sub>s</sub> (J.3(2))</>
              : <>a<sub>c</sub> &gt; 0,5h<sub>c</sub> : cadres verticaux ≥ 0,5·F<sub>Ed</sub>/f<sub>yd</sub> si F<sub>Ed</sub> &gt; V<sub>Rd,c</sub> = {fmt(r.VRdc, 1)} kN (J.3(3))</>}
          </div>
        )}</div>
      </div>

      <div className="note">
        <strong>À vérifier :</strong> modèle simple à une bielle (corbeau court, a<sub>c</sub> ≤ z<sub>0</sub>) ; k1 = 1,0 et k2 = 0,85 (valeurs
        recommandées §6.5.4) ; ancrage du tirant au-delà de l'appareil d'appui (boucles ou barre transversale soudée) et dans le poteau
        (module Ancrages), largeur effective de la bielle, poteau et hauteur à l'about non vérifiés ; H<sub>Ed</sub> à fixer selon les déformations
        imposées et l'appareil d'appui.
      </div>
    </section>
  );
}
