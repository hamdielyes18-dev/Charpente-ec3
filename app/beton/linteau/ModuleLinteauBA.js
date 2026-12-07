"use client";

// Module Linteau (baie dans un mur en maçonnerie). Calculs dans lib/ba/linteau.js.
import { useMemo, useRef, useState } from "react";
import { useVue3D } from "../../vue3d-donnees.js";
import { calculerLinteau } from "../../../lib/ba/linteau.js";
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
  return <>{t.split(/([\p{L}\d]_[\p{L}\d,]+)/u).map((m, i) => {
    const k = m.match(/^([\p{L}\d])_([\p{L}\d,]+)$/u);
    return k ? <span key={i}>{k[1]}<sub>{k[2]}</sub></span> : <span key={i}>{m}</span>;
  })}</>;
}

const unite = (v, u) => (u === "" ? fmt(v, 2) : `${fmt(v, u === "MPa" ? 2 : 0)} ${u}`);

// Élévation : mur, baie, linteau, triangle de décharge, plancher
function Elevation({ r }) {
  const W = 460, H = 240;
  const largeur = r.Lo + 2 * r.a + 1.2, hauteur = Math.max(r.hm, r.ch.ht, r.hp + 0.3) + r.h / 1000 + 1.2;
  const S = Math.min(420 / largeur, 210 / hauteur);
  const x0 = (W - (r.Lo + 2 * r.a) * S) / 2 - 0.3 * S, yL = 20 + (Math.max(r.hm, r.ch.ht, r.hp + 0.3)) * S;
  const hL = Math.max(4, r.h / 1000 * S);
  const xB = x0 + r.a * S, xC = xB + r.Lo * S / 2;
  const xA1 = xB - r.ai * S, xA2 = xB + r.Lo * S + r.ai * S;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", maxWidth: 480 }} role="img" aria-label="Élévation du linteau">
      <rect x={10} y={yL - r.hm * S} width={W - 20} height={r.hm * S + hL + 60} fill="#f3efe8" stroke="#a99" />
      <rect x={xB} y={yL + hL} width={r.Lo * S} height={70} fill="#fff" stroke="#a99" />
      <rect x={x0} y={yL} width={(r.Lo + 2 * r.a) * S} height={hL} fill="#cfd8e3" stroke="#334" strokeWidth="1.3" />
      {r.ch.triangle && <path d={`M${xA1},${yL} L${xC},${yL - r.ch.ht * S} L${xA2},${yL} Z`} fill="rgba(200,60,0,.12)" stroke="#c60" strokeDasharray="5 3" />}
      {r.Gp + r.Qp > 0 && <><line x1={10} y1={yL - r.hp * S} x2={W - 10} y2={yL - r.hp * S} stroke={r.ch.plancher ? "#06c" : "#9ab"} strokeWidth="3" />
        <text x={14} y={yL - r.hp * S - 5} fontSize="10" fill="#06c">plancher {r.ch.plancher ? "(pris)" : "(reporté sur les trumeaux)"}</text></>}
      <text x={xC} y={yL + hL + 40} fontSize="11" textAnchor="middle">baie l<tspan fontSize="8" dy="2">n</tspan><tspan dy="-2"> = {fmt(r.Lo, 2)} m</tspan></text>
      <text x={xC} y={yL + hL + 56} fontSize="10" textAnchor="middle" fill="#555">l<tspan fontSize="8" dy="2">eff</tspan><tspan dy="-2"> = {fmt(r.leff, 2)} m</tspan></text>
    </svg>
  );
}

export default function ModuleLinteauBA() {
  const [Lo, setLo] = useState("2.0"), [a, setA] = useState("0.20"), [b, setB] = useState("200"), [h, setH] = useState("250");
  const [gMac, setGMac] = useState("2.7"), [hm, setHm] = useState("2.5"), [voute, setVoute] = useState("oui");
  const [Gp, setGp] = useState("10"), [Qp, setQp] = useState("5"), [hp, setHp] = useState("2.6");
  const [fck, setFck] = useState("25"), [c, setC] = useState("25"), [phi, setPhi] = useState("12"), [phiT, setPhiT] = useState("6"), [fd, setFd] = useState("2.0");
  const refResultats = useRef(null), refDetail = useRef(null);

  const r = useMemo(() => calculerLinteau({ Lo: +Lo, a: +a, b: +b, h: +h, gMac: +gMac, hm: +hm, voute: voute === "oui", Gp: +Gp, Qp: +Qp, hp: +hp,
    fck: +fck, fyk: 500, c: +c, phi: +phi, phiT: +phiT, fd: +fd }), [Lo, a, b, h, gMac, hm, voute, Gp, Qp, hp, fck, c, phi, phiT, fd]);

  useVue3D("ba-linteau", { Lo, a, b, h, hm });
  return (
    <section id="ba-linteau" className="panel active">
      <div className="card">
        <h2>1. Baie, mur et charges</h2>
        <div className="grid">
          <Champ id="bl-Lo" label={<>Largeur de la baie l<sub>n</sub> (m)</>} valeur={Lo} onChange={setLo} min="0.3" step="0.05" />
          <Champ id="bl-a" label="Longueur d'appui de chaque côté (m)" valeur={a} onChange={setA} min="0.05" step="0.05" />
          <Champ id="bl-b" label="Largeur du linteau b (mm)" valeur={b} onChange={setB} min="100" step="10" aide="En général l'épaisseur du mur." />
          <Champ id="bl-h" label="Hauteur du linteau h (mm)" valeur={h} onChange={setH} min="100" step="10" />
          <Champ id="bl-gm" label="Poids du mur (kN/m²)" valeur={gMac} onChange={setGMac} min="0" step="0.1"
            aide="Ordre de grandeur : bloc creux de 20 cm enduit ≈ 2,7 kN/m² ; à adapter au matériau." />
          <Champ id="bl-hm" label="Hauteur de mur au-dessus du linteau (m)" valeur={hm} onChange={setHm} min="0" step="0.1" />
          <Choix id="bl-voute" label="Effet de voûte" valeur={voute} onChange={setVoute}
            options={[["oui", "Pris en compte (triangle à 60°)"], ["non", "Négligé (mur entier)"]]}
            aide="Seulement si la maçonnerie est continue et les trumeaux capables de reprendre la poussée." />
          <Champ id="bl-Gp" label="Plancher : charge permanente (kN/m)" valeur={Gp} onChange={setGp} min="0" step="0.5" />
          <Champ id="bl-Qp" label="Plancher : charge d'exploitation (kN/m)" valeur={Qp} onChange={setQp} min="0" step="0.5" />
          <Champ id="bl-hp" label="Hauteur du plancher au-dessus du linteau (m)" valeur={hp} onChange={setHp} min="0" step="0.1" />
        </div>
        {!r.erreur && <Elevation r={r} />}
      </div>

      <div className="card">
        <h2>2. Matériaux</h2>
        <div className="grid">
          <Choix id="bl-beton" label="Classe de béton" valeur={fck} onChange={setFck} options={CLASSES_BETON.map(v => [String(v.fck), v.nom])} />
          <Champ id="bl-c" label="Enrobage nominal (mm)" valeur={c} onChange={setC} min="10" step="5" />
          <Choix id="bl-phi" label="Aciers longitudinaux" valeur={phi} onChange={setPhi} options={DIAMETRES.filter(v => v >= 8 && v <= 25).map(v => [String(v), `HA${v}`])} />
          <Choix id="bl-phit" label="Cadres (2 brins)" valeur={phiT} onChange={setPhiT} options={[6, 8, 10].map(v => [String(v), `HA${v}`])} />
          <Champ id="bl-fd" label={<>Résistance de calcul de la maçonnerie f<sub>d</sub> (MPa)</>} valeur={fd} onChange={setFd} min="0.1" step="0.1"
            aide="fd = fk/γM (EN 1996-1-1) : à tirer de la fiche du bloc et du mortier." />
        </div>
      </div>

      <div className="card" ref={refResultats}><h2>Résultats</h2>
        <div id="bl-verdict"><Verdict erreur={r.erreur} ok={r.ok} tauxMax={r.tauxMax} /></div>
        {!r.erreur && (<>
          <div style={{ overflowX: "auto" }}>
            <table id="bl-arm">
              <thead><tr><th>Grandeur</th><th>Valeur</th></tr></thead>
              <tbody>
                <tr><td>Efforts ELU : M<sub>Ed</sub> ; V<sub>Ed</sub></td><td className="num">{fmt(r.MEd, 2)} kN·m ; {fmt(r.VEd, 2)} kN</td></tr>
                <tr><td>Aciers inférieurs (A<sub>s</sub> requis {fmt(r.AsReq, 0)} mm²)</td><td className="num"><strong>{r.nb} HA{r.phi}</strong> ({fmt(r.AsProv, 0)} mm²)</td></tr>
                <tr><td>Aciers supérieurs de montage</td><td className="num">2 HA{Math.max(8, Math.min(r.phi, 10))} (constructifs)</td></tr>
                <tr><td>Cadres</td><td className="num"><strong>HA{r.phiT} tous les {r.s} mm</strong></td></tr>
              </tbody>
            </table>
          </div>
          <div style={{ overflowX: "auto" }}>
            <table id="bl-res">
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
        <div id="bl-detail" ref={refDetail}>{!r.erreur && (
          <div className="formula">
            l<sub>eff</sub> = l<sub>n</sub> + 2·min(h/2 ; t/2) = {fmt(r.leff, 3)} m ; triangle à 60° : h<sub>t</sub> = l<sub>eff</sub>·√3/2 = {fmt(r.ch.ht, 2)} m
            {r.ch.triangle ? " (mur plus haut : effet de voûte)" : r.voute ? " (mur moins haut que le triangle : mur entier)" : " (effet de voûte négligé)"}<br />
            Poids propre {fmt(r.ch.g0, 2)} kN/m ; G uniforme = {fmt(r.ch.wG, 2)} kN/m ; G triangulaire (sommet) = {fmt(r.ch.pG, 2)} kN/m ; Q = {fmt(r.ch.wQ, 2)} kN/m<br />
            M<sub>Ed</sub> = w·L²/8 + p·L²/12 = {fmt(r.MEd, 3)} kN·m ; V<sub>Ed</sub> = w·L/2 + p·L/4 = {fmt(r.VEd, 3)} kN (w = {fmt(r.wE, 2)}, p = {fmt(r.pE, 2)} kN/m)<br />
            d = {fmt(r.dU, 0)} mm ; μ = {fmt(r.f.mu, 4)} ; A<sub>s</sub> = {fmt(r.f.As, 0)} mm² ; A<sub>s,min</sub> = {fmt(r.AsMin, 0)} mm²<br />
            cot θ = {fmt(r.cot, 2)} ; V<sub>Rd,max</sub> = {fmt(r.VRdMax, 1)} kN ; A<sub>sw</sub>/s requis = {fmt(r.AswS, 3)} mm²/mm ; s<sub>max</sub> = 0,75d = {fmt(r.sMax, 0)} mm ; V<sub>Rd,s</sub> = {fmt(r.VRds, 1)} kN<br />
            Appui : σ = V<sub>Ed</sub>/(b·t) = {fmt(r.sigmaApp, 2)} MPa ; élancement l<sub>eff</sub>/d = {fmt(r.LdReel, 1)} ≤ {fmt(r.Ld, 1)} (ρ pris ≥ ρ<sub>0</sub>)
          </div>
        )}</div>
      </div>

      <div className="note">
        <strong>À vérifier :</strong> l'effet de voûte (triangle à 60°) est une règle de l'art, valable seulement pour une maçonnerie
        continue, sans baie ni charge concentrée dans le triangle et avec des trumeaux suffisants ; les charges concentrées et
        planchers situés dans le triangle sont pris en charge uniforme (prudent). Compression localisée de la maçonnerie avec
        f<sub>d</sub> saisi, sans coefficient de majoration (EN 1996-1-1 §6.1.3) ; longueur d'appui à respecter selon le DTU 20.1 ;
        linteaux préfabriqués (avis techniques) et ELS de fissuration non traités.
      </div>
    </section>
  );
}
