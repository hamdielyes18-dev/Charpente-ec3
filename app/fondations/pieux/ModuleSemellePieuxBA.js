"use client";

// Module Semelle sur pieux (méthode des bielles). Calculs dans lib/ba/semellePieux.js.
import { useMemo, useRef, useState } from "react";
import { useVue3D } from "../../vue3d-donnees.js";
import { calculerSemellePieux } from "../../../lib/ba/semellePieux.js";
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

const unite = (v, u) => (u === "°" ? `${fmt(v, 1)}°` : `${fmt(v, 2)} ${u}`);

// Vue en plan : massif, pieux, poteau, tirants
function Plan({ r }) {
  const W = 300, ext = r.R + r.t + 0.1, S = (W / 2 - 10) / ext, cx = W / 2, cy = W / 2;
  const P = r.pieux.map(p => [cx + p.x * S, cy - p.y * S]);
  const t = r.t * S;
  let contour;
  if (r.n === 2) contour = <rect x={P[1][0] - t} y={cy - t} width={P[0][0] - P[1][0] + 2 * t} height={2 * t} />;
  else if (r.n === 4) { const xs = P.map(p => p[0]), ys = P.map(p => p[1]);
    contour = <rect x={Math.min(...xs) - t} y={Math.min(...ys) - t} width={Math.max(...xs) - Math.min(...xs) + 2 * t} height={Math.max(...ys) - Math.min(...ys) + 2 * t} />; }
  else                                                       // triangle arrondi : somme du triangle et d'un disque de rayon t
    contour = <polygon points={P.map(p => p.join(",")).join(" ")} stroke="#c9d3df" strokeWidth={2 * t} strokeLinejoin="round" />;
  const liens = r.n === 2 ? [[0, 1]] : P.map((_, i) => [i, (i + 1) % P.length]);
  return (
    <svg viewBox={`0 0 ${W} ${W}`} style={{ width: "100%", maxWidth: 300 }} role="img" aria-label="Vue en plan de la semelle sur pieux">
      <g fill="#eef2f7" stroke="#334" strokeWidth="1.3">{contour}</g>
      {liens.map(([i, j]) => <line key={i} x1={P[i][0]} y1={P[i][1]} x2={P[j][0]} y2={P[j][1]} stroke="#06c" strokeWidth="2.5" />)}
      {P.map((p, i) => <line key={"b" + i} x1={cx} y1={cy} x2={p[0]} y2={p[1]} stroke="#c60" strokeDasharray="5 3" />)}
      {P.map((p, i) => <circle key={"p" + i} cx={p[0]} cy={p[1]} r={r.Dp / 2000 * S} fill="#dde3ea" stroke="#556" />)}
      <rect x={cx - r.a / 2000 * S} y={cy - r.b / 2000 * S} width={r.a / 1000 * S} height={r.b / 1000 * S} fill="#9aa7b8" stroke="#334" />
    </svg>
  );
}

export default function ModuleSemellePieuxBA() {
  const [n, setN] = useState("2"), [e, setE] = useState("1.5"), [Dp, setDp] = useState("500"), [a, setA] = useState("500"), [b, setB] = useState("500");
  const [h, setH] = useState("900"), [debord, setDebord] = useState("150"), [NEd, setNEd] = useState("1500");
  const [fck, setFck] = useState("30"), [c, setC] = useState("50"), [phi, setPhi] = useState("20");
  const refResultats = useRef(null), refDetail = useRef(null);

  const r = useMemo(() => calculerSemellePieux({ n: +n, e: +e, Dp: +Dp, a: +a, b: +b, h: +h, debord: +debord, NEd: +NEd,
    fck: +fck, fyk: 500, c: +c, phi: +phi }), [n, e, Dp, a, b, h, debord, NEd, fck, c, phi]);

  useVue3D("ba-pieux", { n, e, Dp, a, b, h, debord });
  return (
    <section id="ba-pieux" className="panel active">
      <div className="card">
        <h2>1. Pieux, poteau et massif</h2>
        <div className="grid">
          <Choix id="bsp-n" label="Nombre de pieux" valeur={n} onChange={setN}
            options={[["2", "2 pieux (en file)"], ["3", "3 pieux (triangle équilatéral)"], ["4", "4 pieux (carré)"]]} />
          <Champ id="bsp-e" label="Entraxe des pieux e (m)" valeur={e} onChange={setE} min="0.5" step="0.05" aide="Usuellement 2,5 à 3 fois le diamètre." />
          <Champ id="bsp-Dp" label="Diamètre des pieux (mm)" valeur={Dp} onChange={setDp} min="200" step="50" />
          <Champ id="bsp-a" label="Poteau a (mm, le long de la file)" valeur={a} onChange={setA} min="100" step="10" />
          <Champ id="bsp-b" label="Poteau b (mm)" valeur={b} onChange={setB} min="100" step="10" />
          <Champ id="bsp-h" label="Hauteur du massif h (mm)" valeur={h} onChange={setH} min="300" step="50" />
          <Champ id="bsp-deb" label="Débord au-delà du nu des pieux (mm)" valeur={debord} onChange={setDebord} min="0" step="10" />
          <Champ id="bsp-N" label={<>Effort du poteau N<sub>Ed</sub> (kN, ELU)</>} valeur={NEd} onChange={setNEd} min="1" step="10"
            aide="Poteau centré, sans moment ; le poids du massif est ajouté pour la charge des pieux." />
          <Choix id="bsp-beton" label="Classe de béton" valeur={fck} onChange={setFck} options={CLASSES_BETON.map(v => [String(v.fck), v.nom])} />
          <Champ id="bsp-c" label="Enrobage (mm)" valeur={c} onChange={setC} min="20" step="5" aide="Au contact du sol : voir le module Enrobage." />
          <Choix id="bsp-phi" label="Aciers des tirants" valeur={phi} onChange={setPhi} options={DIAMETRES.filter(v => v >= 10 && v <= 32).map(v => [String(v), `HA${v}`])} />
        </div>
      </div>

      <div className="card" ref={refResultats}><h2>Résultats</h2>
        <div id="bsp-verdict"><Verdict erreur={r.erreur} ok={r.ok} tauxMax={r.tauxMax} /></div>
        {!r.erreur && (<>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 16, alignItems: "flex-start" }}>
            <div style={{ flex: "1 1 240px", maxWidth: 300 }}><Plan r={r} /></div>
            <div style={{ flex: "2 1 340px", overflowX: "auto" }}>
              <table id="bsp-arm">
                <thead><tr><th>Grandeur</th><th>Valeur</th></tr></thead>
                <tbody>
                  <tr><td>Charge par pieu (ELU, avec le massif)</td><td className="num"><strong>{fmt(r.Rpieu, 1)} kN</strong></td></tr>
                  <tr><td>Inclinaison des bielles θ</td><td className="num">{fmt(r.theta * 180 / Math.PI, 1)}°</td></tr>
                  <tr><td>Effort dans {r.n === 2 ? "le tirant" : "chaque tirant de côté"}</td><td className="num">{fmt(r.T, 1)} kN</td></tr>
                  <tr><td>Aciers {r.n === 2 ? "du tirant" : "par côté, entre pieux"} (A<sub>s</sub> = {fmt(r.As, 0)} mm²)</td>
                    <td className="num"><strong>{r.nb} HA{r.phi}</strong> ({fmt(r.AsProv, 0)} mm²)</td></tr>
                </tbody>
              </table>
            </div>
          </div>
          <div style={{ overflowX: "auto" }}>
            <table id="bsp-res">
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
        <div id="bsp-detail" ref={refDetail}>{!r.erreur && (
          <div className="formula">
            Rayon des pieux R = {fmt(r.R, 3)} m ; nœud supérieur à r<sub>a</sub> = {fmt(r.offset, 0)} mm de l'axe ; d = h − c − φ = {fmt(r.dU, 0)} mm<br />
            tan θ = d/(R − r<sub>a</sub>) = {fmt(r.tanT, 3)} ; H = (N<sub>Ed</sub>/n)·(R − r<sub>a</sub>)/d = {fmt(r.H, 1)} kN
            {r.n === 2 ? " = T" : <> ; T = H/(2·cos β), β = {fmt(r.beta * 180 / Math.PI, 0)}° → T = {fmt(r.T, 1)} kN</>}<br />
            Massif : aire {fmt(r.aire, 2)} m², poids {fmt(r.Gpp, 1)} kN ; charge par pieu (N<sub>Ed</sub> + 1,35·G)/n = {fmt(r.Rpieu, 1)} kN<br />
            ν' = {fmt(r.nup, 3)} ; poteau : N<sub>Ed</sub>/(a·b·sin²θ) = {fmt(r.sigPot, 2)} MPa ; pieux : N<sub>Ed</sub>/(n·A<sub>p</sub>·sin²θ) = {fmt(r.sigPieu, 2)} MPa
          </div>
        )}</div>
      </div>

      <div className="note">
        <strong>À vérifier :</strong> poteau centré sans moment ni effort horizontal ; positions du nœud supérieur selon Blévot
        (a/4, 0,3a, a√2/4) ; domaine 45° ≤ θ ≤ 55° et limites des nœuds (ν'·f<sub>cd</sub>, 0,85·ν'·f<sub>cd</sub>, sans majoration
        pour le confinement) à confirmer ; ancrage des tirants au-delà des pieux (crosses), armatures de répartition et de
        peau (§9.8.1), poinçonnement d'un pieu d'angle et capacité portante des pieux non vérifiés ; 3 et 4 pieux : poteau
        pris carré de côté min(a ; b).
      </div>
    </section>
  );
}
