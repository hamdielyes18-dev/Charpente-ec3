"use client";

// Module Escalier droit. Calculs dans lib/ba/escalier.js.
import { useMemo, useRef, useState } from "react";
import { useVue3D } from "../../vue3d-donnees.js";
import { calculerEscalier } from "../../../lib/ba/escalier.js";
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

const unite = (v, u) => (u === "" ? fmt(v, 3) : `${fmt(v, u === "kN/m" ? 1 : 0)} ${u}`);

// Coupe : paliers, marches, paillasse et appuis
function Coupe({ r }) {
  const W = 620, Hs = 230, m = 24;
  const S = Math.min((W - 2 * m) / r.L, (Hs - 2 * m) / (r.H + r.ep / 1000));
  const X = x => m + x * S, Y = y => Hs - m - y * S;
  const n = r.n, hm = r.hm / 1000, g = r.g / 1000, e = r.e / 1000 / Math.cos(r.alpha), ep = r.ep / 1000;
  // dessus : palier bas (cote 0), marches, palier haut (cote H)
  const pts = [[0, 0], [r.l1, 0]];
  for (let i = 0; i < n; i++) {
    const x = r.l1 + i * g;
    pts.push([x, (i + 1) * hm]);
    if (i < n - 1) pts.push([x + g, (i + 1) * hm]);
  }
  pts.push([r.L, r.H]);
  // dessous : sous-face des paliers et de la paillasse (droite entre les nez de marche décalée de e)
  const t = Math.tan(r.alpha);
  const xHaut = r.l1 + r.lv + (e - ep) / t, xBas = r.l1 + (e - ep - hm) / t;
  const dessous = [[r.L, r.H - ep], [xHaut, r.H - ep], [xBas, -ep], [0, -ep]];
  const poly = [...pts, ...dessous].map(([x, y]) => `${X(x).toFixed(1)},${Y(y).toFixed(1)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${W} ${Hs}`} style={{ width: "100%", maxWidth: 640 }} role="img" aria-label="Coupe de l'escalier">
      <polygon points={poly} fill="#eef2f7" stroke="#334" strokeWidth="1.2" />
      <path d={`M${X(0)},${Y(-ep)} l-7,12 h14 Z`} fill="#555" />
      <path d={`M${X(r.L)},${Y(r.H - ep)} l-7,12 h14 Z`} fill="#555" />
      <text x={X(r.l1 + r.lv / 2) + 10} y={Y(r.H / 2) + 24} fontSize="11">α = {fmt(r.alpha * 180 / Math.PI, 1)}°</text>
      <text x={X(r.L / 2)} y={Hs - 4} fontSize="11" textAnchor="middle">L = {fmt(r.L, 2)} m</text>
    </svg>
  );
}

export default function ModuleEscalierBA() {
  const [H, setH] = useState("1.36"), [n, setN] = useState("8"), [g, setG] = useState("280");
  const [l1, setL1] = useState("0"), [l2, setL2] = useState("0.9"), [e, setE] = useState("180"), [ep, setEp] = useState("180");
  const [rev, setRev] = useState("1.5"), [q, setQ] = useState("2.5"), [fck, setFck] = useState("25"), [catQ, setCatQ] = useState("A-escalier");
  const [c, setC] = useState("25"), [phi, setPhi] = useState("12"), [phiR, setPhiR] = useState("8");
  const refResultats = useRef(null), refDetail = useRef(null);

  const r = useMemo(() => calculerEscalier({ H: +H, n: +n, g: +g, l1: +l1, l2: +l2, e: +e, ep: +ep, rev: +rev, q: +q,
    fck: +fck, fyk: 500, c: +c, phi: +phi, phiR: +phiR }), [H, n, g, l1, l2, e, ep, rev, q, fck, c, phi, phiR]);
  const diam = DIAMETRES.filter(v => v <= 20).map(v => [String(v), `HA${v}`]);

  useVue3D("ba-escalier", { H, n, g, l1, l2, e, ep });
  return (
    <section id="ba-escalier" className="panel active">
      <div className="card">
        <h2>1. Géométrie</h2>
        <div className="grid">
          <Champ id="be-H" label="Hauteur à monter H (m)" valeur={H} onChange={setH} min="0.3" step="0.01" />
          <Champ id="be-n" label="Nombre de contremarches n" valeur={n} onChange={setN} min="2" step="1" />
          <Champ id="be-g" label="Giron g (mm)" valeur={g} onChange={setG} min="150" step="5" />
          <Champ id="be-l1" label={<>Palier bas l<sub>1</sub> (m, depuis l'axe d'appui)</>} valeur={l1} onChange={setL1} min="0" step="0.05" />
          <Champ id="be-l2" label={<>Palier haut l<sub>2</sub> (m, jusqu'à l'axe d'appui)</>} valeur={l2} onChange={setL2} min="0" step="0.05" />
          <Champ id="be-e" label="Épaisseur de la paillasse e (mm, perpendiculaire)" valeur={e} onChange={setE} min="80" step="10" />
          <Champ id="be-ep" label={<>Épaisseur des paliers e<sub>p</sub> (mm)</>} valeur={ep} onChange={setEp} min="80" step="10" />
        </div>
        {!r.erreur && <Coupe r={r} />}
      </div>

      <div className="card">
        <h2>2. Charges et matériaux</h2>
        <div className="grid">
          <Champ id="be-rev" label="Revêtement (kN/m²)" valeur={rev} onChange={setRev} min="0" step="0.1" />
          <ChoixCategorie id="be-cat" valeur={catQ} codes={["A-escalier","B","C1","C2","C3","C4","C5","D1","D2"]} onChoix={(code, c) => { setCatQ(code); if (c) { setQ(String(c.qk)); } }} />
          <Champ id="be-q" label="Charge d'exploitation q (kN/m²)" valeur={q} onChange={v => { setQ(v); setCatQ(""); }} min="0" step="0.5"
            aide="Escaliers de logement : 2,5 kN/m² ; autres locaux : selon la catégorie (EN 1991-1-1) ; modifiable." />
          <Choix id="be-beton" label="Classe de béton" valeur={fck} onChange={setFck} options={CLASSES_BETON.map(v => [String(v.fck), v.nom])} />
          <Champ id="be-c" label="Enrobage nominal (mm)" valeur={c} onChange={setC} min="10" step="5" />
          <Choix id="be-phi" label="Aciers principaux" valeur={phi} onChange={setPhi} options={diam} />
          <Choix id="be-phir" label="Aciers de répartition" valeur={phiR} onChange={setPhiR} options={diam} />
        </div>
      </div>

      <div className="card" ref={refResultats}><h2>Résultats</h2>
        <div id="be-verdict"><Verdict erreur={r.erreur} ok={r.ok} tauxMax={r.tauxMax} /></div>
        {!r.erreur && (<>
          <div style={{ overflowX: "auto" }}>
            <table id="be-arm">
              <thead><tr><th>Armatures (par mètre de largeur)</th><th>Section requise</th><th>Disposition</th></tr></thead>
              <tbody>
                <tr><td>Aciers principaux inférieurs (M<sub>Ed</sub> = {fmt(r.elu.Mmax, 1)} kN·m/m)</td><td className="num">{fmt(r.princ.AsReq, 0)} mm²/m</td>
                  <td className="num"><strong>HA{r.phi} tous les {r.princ.s} mm</strong> ({fmt(r.princ.AsProv, 0)} mm²/m)</td></tr>
                <tr><td>Aciers de répartition (≥ 20 %)</td><td className="num">{fmt(r.repart.AsReq, 0)} mm²/m</td>
                  <td className="num"><strong>HA{r.phiR} tous les {r.repart.s} mm</strong></td></tr>
                <tr><td>Chapeaux sur appuis (0,15·M<sub>Ed</sub>)</td><td className="num">{fmt(r.chapeau.AsReq, 0)} mm²/m</td>
                  <td className="num"><strong>HA{r.phi} tous les {r.chapeau.s} mm</strong></td></tr>
              </tbody>
            </table>
          </div>
          <div style={{ overflowX: "auto" }}>
            <table id="be-res">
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
        <div id="be-detail" ref={refDetail}>{!r.erreur && (
          <div className="formula">
            h<sub>m</sub> = H/n = {fmt(r.hm, 1)} mm ; volée l<sub>v</sub> = (n − 1)·g = {fmt(r.lv, 3)} m ; α = arctan(h<sub>m</sub>/g) = {fmt(r.alpha * 180 / Math.PI, 2)}° ;
            2h<sub>m</sub> + g = {fmt(r.blondel, 0)} mm ; L = l<sub>1</sub> + l<sub>v</sub> + l<sub>2</sub> = {fmt(r.L, 3)} m<br />
            Volée : 25·e/cos α = {fmt(r.gPaillasse, 2)} + marches 25·h<sub>m</sub>/2 = {fmt(r.gMarches, 2)} + revêtement·(1 + h<sub>m</sub>/g) = {fmt(r.gRevV, 2)} →
            G<sub>v</sub> = {fmt(r.Gv, 2)} kN/m² ; paliers G<sub>p</sub> = 25·e<sub>p</sub> + revêtement = {fmt(r.Gp, 2)} kN/m²<br />
            ELU (1,35G + 1,5Q) : R<sub>A</sub> = {fmt(r.elu.RA, 2)} ; R<sub>B</sub> = {fmt(r.elu.RB, 2)} kN/m ; M<sub>max</sub> = {fmt(r.elu.Mmax, 2)} kN·m/m à x = {fmt(r.elu.xMax, 2)} m<br />
            d = min(e ; e<sub>p</sub>) − c − φ/2 = {fmt(r.dU, 0)} mm ; μ = {fmt(r.f.mu, 4)} ; A<sub>s</sub> = {fmt(r.f.As, 0)} mm²/m ; A<sub>s,min</sub> = {fmt(r.AsMin, 0)} mm²/m<br />
            V<sub>Rd,c</sub> = max(0,18/γ<sub>c</sub>·k(100ρ<sub>l</sub>f<sub>ck</sub>)<sup>1/3</sup> ; 0,34√f<sub>ck</sub>/γ<sub>c</sub>)·b·d = {fmt(r.VRdc, 1)} kN/m (k = {fmt(r.k, 3)}, ρ<sub>l</sub> = {fmt(r.rhoL * 100, 3)} %)<br />
            Élancement : L/d = {fmt(r.LdReel, 1)} ≤ {fmt(r.Ld, 1)} (K = 1, ρ = {fmt(r.rho * 100, 3)} %, facteur aciers {fmt(r.facteurAcier, 2)})
          </div>
        )}</div>
      </div>

      <div className="note">
        <strong>À vérifier :</strong> escalier porteur dans le sens de la volée, sur deux appuis simples (les encastrements partiels
        sont couverts par les chapeaux à 15 %) ; aciers calculés avec l'épaisseur la plus faible ; élancement contrôlé sur la portée
        horizontale totale avec ρ ≥ ρ<sub>0</sub> (même règle prudente que les modules Dalle et Poutre continue) ; ψ<sub>2</sub> = 0,3 ; ancrage des aciers dans les appuis et cassures (renvoi des efforts aux angles rentrants
        palier–paillasse, aciers à prolonger et croiser) non traités ; vibrations non vérifiées. La règle de Blondel est une règle de confort.
      </div>
    </section>
  );
}
