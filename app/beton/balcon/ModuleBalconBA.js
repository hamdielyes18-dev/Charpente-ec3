"use client";

// Module Balcon (dalle en console). Calculs dans lib/ba/balcon.js.
import { useMemo, useRef, useState } from "react";
import { useVue3D } from "../../vue3d-donnees.js";
import { calculerBalcon } from "../../../lib/ba/balcon.js";
import { CLASSES_BETON, DIAMETRES } from "../../../lib/ba/materiaux.js";
import { fmt } from "../../../lib/format.js";
import { Verdict, LigneVerif, BoutonCopier, Champ, ChoixCategorie } from "../../calculs/commun/Resultats.js";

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
  return <>{t.split(/([\p{L}\d]_[\p{L}\d,]+)/u).map((m, i) => {
    const k = m.match(/^([\p{L}\d])_([\p{L}\d,]+)$/u);
    return k ? <span key={i}>{k[1]}<sub>{k[2]}</sub></span> : <span key={i}>{m}</span>;
  })}</>;
}

const unite = (v, u) => (u === "" ? fmt(v, 3) : `${fmt(v, 1)} ${u}`);

// Coupe : plancher, console, garde-corps et charges
function Coupe({ r }) {
  const W = 460, H = 200, S = Math.min(260 / r.L, 60 / (r.e / 1000) / 2.2);
  const x0 = 150, y0 = 110, e = r.e / 1000 * S * 2;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", maxWidth: 480 }} role="img" aria-label="Coupe du balcon">
      <rect x={20} y={y0} width={x0 - 20} height={e} fill="#dde3ea" stroke="#556" />
      <rect x={x0 - 30} y={y0 + e} width={30} height={60} fill="#dde3ea" stroke="#556" />
      <rect x={x0} y={y0} width={r.L * S} height={e} fill="#eef2f7" stroke="#334" strokeWidth="1.4" />
      <line x1={x0 + r.L * S - 4} y1={y0} x2={x0 + r.L * S - 4} y2={y0 - 60} stroke="#334" strokeWidth="3" />
      {r.H > 0 && <><line x1={x0 + r.L * S + 30} y1={y0 - 60} x2={x0 + r.L * S} y2={y0 - 60} stroke="#c00" markerEnd="url(#bb-fl)" />
        <text x={x0 + r.L * S + 6} y={y0 - 66} fontSize="10" fill="#c00">H</text></>}
      <defs><marker id="bb-fl" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 Z" fill="#c00" /></marker></defs>
      <line x1={x0 + 6} y1={y0 + 4} x2={x0 - 60} y2={y0 + 4} stroke="#c00" strokeWidth="2" />
      <text x={x0 - 60} y={y0 - 4} fontSize="10" fill="#c00">aciers supérieurs</text>
      <text x={x0 + r.L * S / 2} y={y0 + e + 16} fontSize="11" textAnchor="middle">L = {fmt(r.L, 2)} m</text>
    </svg>
  );
}

export default function ModuleBalconBA() {
  const [L, setL] = useState("1.2"), [e, setE] = useState("200"), [rev, setRev] = useState("1.0"), [q, setQ] = useState("3.5"), [catQ, setCatQ] = useState("A-balcon");
  const [P, setP] = useState("0.5"), [H, setH] = useState("1.0"), [hgc, setHgc] = useState("1.0");
  const [fck, setFck] = useState("25"), [c, setC] = useState("30"), [phi, setPhi] = useState("10"), [phiR, setPhiR] = useState("8");
  const refResultats = useRef(null), refDetail = useRef(null);

  const r = useMemo(() => calculerBalcon({ L: +L, e: +e, rev: +rev, q: +q, P: +P, H: +H, hgc: +hgc, fck: +fck, fyk: 500,
    c: +c, phi: +phi, phiR: +phiR }), [L, e, rev, q, P, H, hgc, fck, c, phi, phiR]);
  const diam = DIAMETRES.filter(v => v <= 20).map(v => [String(v), `HA${v}`]);

  useVue3D("ba-balcon", { L, e, H });
  return (
    <section id="ba-balcon" className="panel active">
      <div className="card">
        <h2>1. Géométrie et charges</h2>
        <div className="grid">
          <Champ id="bb-L" label="Porte-à-faux L depuis le nu de l'appui (m)" valeur={L} onChange={setL} min="0.2" step="0.05" />
          <Champ id="bb-e" label="Épaisseur e (mm)" valeur={e} onChange={setE} min="100" step="10" />
          <Champ id="bb-rev" label="Revêtement et étanchéité (kN/m²)" valeur={rev} onChange={setRev} min="0" step="0.1" />
          <ChoixCategorie id="bb-cat" valeur={catQ} codes={["A-balcon","B","C1","C2","C3","C4","C5","D1","D2"]} onChoix={(code, c) => { setCatQ(code); if (c) { setQ(String(c.qk)); } }} />
          <Champ id="bb-q" label="Exploitation q (kN/m²)" valeur={q} onChange={v => { setQ(v); setCatQ(""); }} min="0" step="0.5"
            aide="Balcons d'habitation : 3,5 kN/m² (NF EN 1991-1-1/NA, catégorie A) ; autres usages : voir la catégorie." />
          <Champ id="bb-P" label="Poids du garde-corps P (kN/m)" valeur={P} onChange={setP} min="0" step="0.1" />
          <Champ id="bb-H" label="Effort horizontal sur garde-corps H (kN/m)" valeur={H} onChange={setH} min="0" step="0.1"
            aide="Valeur selon l'usage (NF EN 1991-1-1/NA, tableau 6.12 ; NF P01-012)." />
          <Champ id="bb-hgc" label="Hauteur d'application de H (m)" valeur={hgc} onChange={setHgc} min="0" step="0.05" />
        </div>
        {!r.erreur && <Coupe r={r} />}
      </div>

      <div className="card">
        <h2>2. Matériaux</h2>
        <div className="grid">
          <Choix id="bb-beton" label="Classe de béton" valeur={fck} onChange={setFck} options={CLASSES_BETON.map(v => [String(v.fck), v.nom])}
            aide="Extérieur : au moins C25/30 pour XC4 (annexe E)." />
          <Champ id="bb-c" label="Enrobage nominal (mm)" valeur={c} onChange={setC} min="10" step="5" aide="Voir le module Enrobage (XC4 : 30 à 35 mm)." />
          <Choix id="bb-phi" label="Aciers supérieurs" valeur={phi} onChange={setPhi} options={diam} />
          <Choix id="bb-phir" label="Aciers de répartition" valeur={phiR} onChange={setPhiR} options={diam} />
        </div>
      </div>

      <div className="card" ref={refResultats}><h2>Résultats</h2>
        <div id="bb-verdict"><Verdict erreur={r.erreur} ok={r.ok} tauxMax={r.tauxMax} /></div>
        {!r.erreur && (<>
          <div style={{ overflowX: "auto" }}>
            <table id="bb-arm">
              <thead><tr><th>Armatures (par mètre)</th><th>Section requise</th><th>Disposition</th></tr></thead>
              <tbody>
                <tr><td>Aciers supérieurs à l'encastrement (M<sub>Ed</sub> = {fmt(r.MEd, 2)} kN·m/m, {r.det.nom})</td><td className="num">{fmt(r.princ.AsReq, 0)} mm²/m</td>
                  <td className="num"><strong>HA{r.phi} tous les {r.princ.s} mm</strong> ({fmt(r.princ.AsProv, 0)} mm²/m)</td></tr>
                <tr><td>Aciers de répartition (≥ 20 %)</td><td className="num">{fmt(r.repart.AsReq, 0)} mm²/m</td>
                  <td className="num"><strong>HA{r.phiR} tous les {r.repart.s} mm</strong></td></tr>
                <tr><td>Prolongement indicatif des aciers supérieurs dans le plancher</td><td className="num" colSpan={2}>≥ {fmt(r.ancrage, 2)} m (à justifier)</td></tr>
              </tbody>
            </table>
          </div>
          <div style={{ overflowX: "auto" }}>
            <table id="bb-res">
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
        <div id="bb-detail" ref={refDetail}>{!r.erreur && (
          <div className="formula">
            G = 25·e + revêtement = {fmt(r.g, 2)} kN/m² ; M<sub>G</sub> = G·L²/2 + P·L = {fmt(r.MG, 3)} ; M<sub>Q</sub> = q·L²/2 = {fmt(r.Mq, 3)} ;
            M<sub>H</sub> = H·h = {fmt(r.MH, 3)} kN·m/m<br />
            {r.cas.map(x => <span key={x.nom}>ELU, {x.nom} : M = {fmt(x.M, 3)} kN·m/m ; V = {fmt(x.V, 2)} kN/m<br /></span>)}
            d = e − c − φ/2 = {fmt(r.dU, 0)} mm ; μ = {fmt(r.f.mu, 4)} ; A<sub>s</sub> = {fmt(r.f.As, 0)} mm²/m ; A<sub>s,min</sub> = {fmt(r.AsMin, 0)} mm²/m<br />
            V<sub>Rd,c</sub> = {fmt(r.VRdc, 1)} kN/m (k = {fmt(r.k, 3)} ; ρ<sub>l</sub> = {fmt(r.rhoL * 100, 3)} % ; v<sub>min</sub> = 0,34√f<sub>ck</sub>/γ<sub>c</sub> = {fmt(r.vmin, 3)} MPa)<br />
            Élancement : L/d = {fmt(r.LdReel, 2)} ≤ 0,4 × (7.16) = {fmt(r.Ld, 2)} (ρ = {fmt(r.rho * 100, 3)} %, pris ≥ ρ<sub>0</sub>)
          </div>
        )}</div>
      </div>

      <div className="note">
        <strong>À vérifier :</strong> équilibre et ancrage des aciers supérieurs dans le plancher (longueur indiquée à titre de
        pré-dimensionnement : justifier avec le moment d'encastrement et le module Ancrages) ; rupteurs de pont thermique non traités ;
        élancement avec ρ ≥ ρ<sub>0</sub> (prudent) ; flèche réelle, fissuration et charges d'entretien non vérifiées ; ψ0 = 0,7 et ψ2 = 0,3 ;
        poids du garde-corps en charge permanente.
      </div>
    </section>
  );
}
