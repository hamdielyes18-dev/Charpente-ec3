"use client";

// Module Poutre continue BA. Calculs dans lib/ba/poutreContinue.js.
import { Fragment, useMemo, useRef, useState } from "react";
import { useVue3D } from "../../vue3d-donnees.js";
import { calculerPoutreContinue } from "../../../lib/ba/poutreContinue.js";
import { CLASSES_BETON, DIAMETRES, aireBarres } from "../../../lib/ba/materiaux.js";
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

const unite = (v, u) => (u === "" ? fmt(v, 2) : `${fmt(v, u === "MPa" ? 1 : u === "kN·m" ? 1 : 0)} ${u}`);

// Diagramme des moments ELU : enveloppes élastique (tirets) et redistribuée (trait plein), moments positifs vers le bas
function Diagramme({ r }) {
  const W = 760, H = 240, m = 30;
  const Ltot = r.Leff.reduce((s, l) => s + l, 0), Sx = (W - 2 * m) / Ltot;
  const Mabs = Math.max(...r.travees.flatMap(t => [...t.MmaxEl, ...t.MminEl].map(Math.abs)), 1);
  const y0 = H / 2, Sy = (H / 2 - 22) / Mabs;
  let x0 = m;
  const traces = r.travees.map(t => {
    const X = u => x0 + u * Sx;
    const pl = arr => t.us.map((u, i) => `${X(u).toFixed(1)},${(y0 + arr[i] * Sy).toFixed(1)}`).join(" ");
    const g = (
      <g key={t.k}>
        <polyline points={pl(t.MmaxEl)} fill="none" stroke="#999" strokeDasharray="4 3" />
        <polyline points={pl(t.MminEl)} fill="none" stroke="#999" strokeDasharray="4 3" />
        <polyline points={pl(t.Mmax)} fill="none" stroke="#06c" strokeWidth="1.6" />
        <polyline points={pl(t.Mmin)} fill="none" stroke="#c00" strokeWidth="1.6" />
        <text x={X(t.L / 2)} y={y0 + t.MtR * Sy + 14} fontSize="10" textAnchor="middle" fill="#06c">{fmt(t.MtR, 1)}</text>
      </g>
    );
    x0 += t.L * Sx;
    return g;
  });
  let xa = m;
  const appuis = r.appuis.map((a, i) => {
    const x = xa; if (i < r.N) xa += r.Leff[i] * Sx;
    return (
      <g key={i}>
        <path d={`M${x},${y0} l-6,10 h12 Z`} fill="#555" />
        {!a.rive && <text x={x} y={y0 + a.MrMin * Sy - 6} fontSize="10" textAnchor="middle" fill="#c00">{fmt(a.MrMin, 1)}</text>}
      </g>
    );
  });
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%" }} role="img" aria-label="Enveloppe des moments ELU">
      <line x1={m} y1={y0} x2={W - m} y2={y0} stroke="#333" />
      {traces}{appuis}
      <text x={m} y={14} fontSize="11">Moments ELU (kN·m) — tirets : élastique ; trait plein : après redistribution (δ = {fmt(r.delta, 2)})</text>
    </svg>
  );
}

const TRAVEE = { L: "5", g: "10", q: "8" };

export default function ModulePoutreContinueBA() {
  const [travees, setTravees] = useState([{ ...TRAVEE, L: "5.5" }, { ...TRAVEE }, { ...TRAVEE, L: "5.5" }]);
  const [b, setB] = useState("250"), [h, setH] = useState("500"), [t, setT] = useState("0.30");
  const [c, setC] = useState("30"), [phiL, setPhiL] = useState("16"), [phiT, setPhiT] = useState("8"), [brins, setBrins] = useState("2");
  const [fck, setFck] = useState("25"), [delta, setDelta] = useState("1"), [mono, setMono] = useState(true), [pp, setPp] = useState(true);
  const refResultats = useRef(null), refDetail = useRef(null);

  const r = useMemo(() => calculerPoutreContinue({
    travees: travees.map(s => ({ L: +s.L, g: +s.g, q: +s.q })), t: +t, b: +b, h: +h, c: +c, phiL: +phiL, phiT: +phiT,
    brins: +brins, fck: +fck, fyk: 500, delta: +delta, monolithique: mono, poidsPropre: pp,
  }), [travees, t, b, h, c, phiL, phiT, brins, fck, delta, mono, pp]);

  const maj = (i, cle, v) => setTravees(l => l.map((s, j) => (j === i ? { ...s, [cle]: v } : s)));
  const barres = n => (n > 0 ? `${n} HA${phiL} (${fmt(aireBarres(n, +phiL), 0)} mm²)` : "—");

  useVue3D("ba-continue", { travees: travees.map(t => t.L), b, h, c, phiL, phiT });
  return (
    <section id="ba-continue" className="panel active">
      <div className="card">
        <h2>1. Travées et charges (non pondérées)</h2>
        <div style={{ overflowX: "auto" }}>
          <table id="bc-travees">
            <thead><tr><th>Travée</th><th>Portée entre nus (m)</th><th>g hors poids propre (kN/m)</th><th>q (kN/m)</th><th></th></tr></thead>
            <tbody>{travees.map((s, i) => (
              <tr key={i}>
                <td>{i + 1}</td>
                {["L", "g", "q"].map(k => (
                  <td key={k}><input id={`bc-${k}-${i}`} type="number" value={s[k]} step={k === "L" ? "0.1" : "1"} min="0"
                    onChange={e => maj(i, k, e.target.value)} style={{ width: 110 }} /></td>
                ))}
                <td>{travees.length > 2 && <button type="button" className="copy" onClick={() => setTravees(l => l.filter((_, j) => j !== i))}>Retirer</button>}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
        {travees.length < 8 && <button id="bc-ajout" type="button" className="copy" onClick={() => setTravees(l => [...l, { ...l[l.length - 1] }])}>Ajouter une travée</button>}
        <label className="case"><input id="bc-pp" type="checkbox" checked={pp} onChange={e => setPp(e.target.checked)} />
          {" "}<span>Ajouter le poids propre de la poutre (25 kN/m³)</span></label>
      </div>

      <div className="card">
        <h2>2. Section, matériaux et redistribution</h2>
        <div className="grid">
          <Champ id="bc-b" label="Largeur b (mm)" valeur={b} onChange={setB} min="100" step="10" />
          <Champ id="bc-h" label="Hauteur h (mm)" valeur={h} onChange={setH} min="100" step="10" />
          <Champ id="bc-t" label="Largeur des appuis t (m)" valeur={t} onChange={setT} min="0" step="0.05"
            aide="Portée de calcul : ln + 2·min(h/2 ; t/2) (§5.3.2.2)." />
          <Champ id="bc-c" label="Enrobage nominal des cadres (mm)" valeur={c} onChange={setC} min="10" step="5" />
          <Choix id="bc-phil" label="Aciers longitudinaux" valeur={phiL} onChange={setPhiL} options={DIAMETRES.map(v => [String(v), `HA${v}`])} />
          <Choix id="bc-phit" label="Cadres" valeur={phiT} onChange={setPhiT} options={[6, 8, 10, 12].map(v => [String(v), `HA${v}`])} />
          <Choix id="bc-brins" label="Brins par cours" valeur={brins} onChange={setBrins} options={[["2", "2"], ["4", "4"]]} />
          <Choix id="bc-beton" label="Classe de béton" valeur={fck} onChange={setFck} options={CLASSES_BETON.map(v => [String(v.fck), v.nom])} />
          <Champ id="bc-delta" label="Coefficient de redistribution δ (0,7 à 1)" valeur={delta} onChange={setDelta} min="0.7" max="1" step="0.05"
            aide="1 : analyse élastique sans redistribution. Acier B500B (k5 = 0,7)." />
        </div>
        <label className="case"><input id="bc-mono" type="checkbox" checked={mono} onChange={e => setMono(e.target.checked)} />
          {" "}<span>Appuis intermédiaires monolithiques (moment au nu ; sinon écrêtement F·t/8)</span></label>
      </div>

      <div className="card" ref={refResultats}><h2>Résultats</h2>
        <div id="bc-verdict"><Verdict erreur={r.erreur} ok={r.ok} tauxMax={r.tauxMax} /></div>
        {!r.erreur && (<>
          <Diagramme r={r} />
          <div style={{ overflowX: "auto" }}>
            <table id="bc-sections">
              <thead><tr><th>Section</th><th>M<sub>Ed</sub> élastique</th><th>M<sub>Ed</sub> de calcul</th><th>Aciers requis</th><th>Aciers proposés</th><th>Cadres HA{phiT}</th></tr></thead>
              <tbody>
                {r.appuis.map((a, i) => (<Fragment key={i}>
                  <tr>
                    <td>Appui {i + 1}{a.rive ? " (rive)" : ""}</td>
                    <td className="num">{a.rive ? "0" : fmt(a.MelMin, 1)} kN·m</td>
                    <td className="num">{fmt(a.rive ? a.M : a.Mcalc, 1)} kN·m{a.rive ? " (0,15 M travée)" : ""}</td>
                    <td className="num">{fmt(a.fl.AsReq, 0)} mm² (haut)</td>
                    <td className="num"><strong>{barres(a.fl.n)}</strong></td>
                    <td className="num"></td>
                  </tr>
                  {i < r.N && (
                    <tr>
                      <td>Travée {i + 1} (l<sub>eff</sub> = {fmt(r.Leff[i], 2)} m)</td>
                      <td className="num">{fmt(r.travees[i].MtE, 1)} kN·m</td>
                      <td className="num">{fmt(r.travees[i].MtR, 1)} kN·m</td>
                      <td className="num">{fmt(r.travees[i].fl.AsReq, 0)} mm² (bas)</td>
                      <td className="num"><strong>{barres(r.travees[i].fl.n)}</strong></td>
                      <td className="num">s = {r.travees[i].cg.s} / {r.travees[i].cd.s} mm
                        <div className="hint">V<sub>Ed</sub> au nu {fmt(r.travees[i].cg.V, 0)} / {fmt(r.travees[i].cd.V, 0)} kN</div></td>
                    </tr>
                  )}
                </Fragment>))}
              </tbody>
            </table>
          </div>
          <div style={{ overflowX: "auto" }}>
            <table id="bc-res">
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
        <div id="bc-detail" ref={refDetail}>{!r.erreur && (
          <div className="formula">
            d = h − c − φ<sub>t</sub> − φ<sub>l</sub>/2 = {fmt(r.dU, 0)} mm ; a<sub>i</sub> = min(h/2 ; t/2) = {fmt(r.ai * 1000, 0)} mm ;
            poids propre g<sub>0</sub> = {fmt(r.g0, 2)} kN/m ; {r.nbCas} cas de charge (1,35G partout, 1,5Q sur chaque combinaison de travées)<br />
            Équation des trois moments : L<sub>i−1</sub>M<sub>i−1</sub> + 2(L<sub>i−1</sub> + L<sub>i</sub>)M<sub>i</sub> + L<sub>i</sub>M<sub>i+1</sub> = −(w<sub>i−1</sub>L<sub>i−1</sub>³ + w<sub>i</sub>L<sub>i</sub>³)/4<br />
            {r.travees.map(t => (
              <span key={t.k}>Travée {t.k + 1} : G = {fmt(t.G, 2)} ; Q = {fmt(t.Q, 2)} kN/m ; M<sub>0</sub> = p<sub>u</sub>l<sub>eff</sub>²/8 = {fmt(r.M0[t.k], 1)} kN·m ;
                M<sub>t</sub> élastique {fmt(t.MtE, 1)}, de calcul {fmt(t.MtR, 1)} kN·m ; μ = {fmt(t.fl.mu, 4)} ; ELS M<sub>ser</sub> = {fmt(t.MtS, 1)} kN·m ;
                l<sub>eff</sub>/d = {fmt(t.LdReel, 1)} ≤ {fmt(t.Ld, 1)} (K = {fmt(t.K, 1)})<br /></span>
            ))}
            {r.appuis.filter(a => !a.rive).map(a => (
              <span key={a.i}>Appui {a.i + 1} : M élastique {fmt(a.MelMin, 1)} ; × δ = {fmt(a.MrMin, 1)} kN·m ;
                {r.monolithique ? <> au nu {fmt(a.Mnu, 1)} ; 0,65·M<sub>enc</sub> = {fmt(0.65 * a.Menc, 1)}</> : <> F = {fmt(a.F, 1)} kN, M + F·t/8</>} → M<sub>calc</sub> = {fmt(a.Mcalc, 1)} kN·m ;
                x<sub>u</sub>/d = {fmt(a.fl.xu / r.dU, 3)} → δ<sub>min</sub> = {fmt(a.deltaMin, 3)}<br /></span>
            ))}
            A<sub>s,min</sub> = {fmt(r.AsMin, 0)} mm² ; rapports des portées adjacentes : {r.rapports.map(x => fmt(x, 2)).join(" ; ")}
          </div>
        )}</div>
      </div>

      <div className="note">
        <strong>À vérifier :</strong> extrémités sur appuis simples ; δ appliqué aux moments sur appuis de tous les cas (côté sécurité en
        travée) ; section rectangulaire constante (pour une poutre en Té, utiliser le module Section en Té sur les moments obtenus) ;
        effort tranchant pris au nu (la réduction à la distance d n'est pas faite) ; arrêt des barres (épure, décalage a<sub>l</sub>),
        ancrages, fissuration et flèche calculée non traités : la flèche est contrôlée par l'élancement limite (7.16), ρ ≥ ρ<sub>0</sub>.
        Contraintes ELS sur appui : moment élastique non redistribué (au nu si l'appui est monolithique) ; une forte redistribution peut donc être limitée par l'ELS.
      </div>
    </section>
  );
}
