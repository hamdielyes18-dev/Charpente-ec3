"use client";

// Module Poteau circulaire. Calculs dans lib/ba/poteauCirculaire.js.
import { useMemo, useRef, useState } from "react";
import { useVue3D } from "../../vue3d-donnees.js";
import { calculerPoteauCirculaire } from "../../../lib/ba/poteauCirculaire.js";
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

// Coupe de la section : cercle, cerce, barres
function SectionCercle({ r }) {
  const W = 220, S = 180 / r.D, cx = W / 2, cy = W / 2;
  return (
    <svg viewBox={`0 0 ${W} ${W + 20}`} style={{ width: "100%", maxWidth: 260 }} role="img" aria-label="Section du poteau">
      <circle cx={cx} cy={cy} r={r.D / 2 * S} fill="#eef2f7" stroke="#334" strokeWidth="1.5" />
      <circle cx={cx} cy={cy} r={(r.rs + r.phiL / 2 + r.phiT / 2) * S} fill="none" stroke="#c0392b" strokeWidth="1.2" strokeDasharray="4 3" />
      {r.barres.map((b, i) => <circle key={i} cx={cx + b.z * S} cy={cy - (r.D / 2 - b.y) * S} r={Math.max(r.phiL / 2 * S, 2.5)} fill="#1f3b73" />)}
      <text x={cx} y={W + 14} textAnchor="middle" style={{ fontSize: 11, fill: "#334" }}>Ø {fmt(r.D, 0)} mm — {r.choix.n} HA{r.phiL}, cerces HA{r.phiT}</text>
    </svg>
  );
}

// Diagramme d'interaction N–M avec le point de calcul
function Interaction({ r }) {
  const W = 320, H = 240, m = 36;
  const pts = r.courbe.map(p => ({ N: p.N / 1e3, M: p.M / 1e6 }));
  const Nmin = Math.min(...pts.map(p => p.N)), Nmax = Math.max(...pts.map(p => p.N)), Mmax = Math.max(...pts.map(p => p.M), r.choix.so.MEd / 1e6) * 1.1;
  const X = M => m + (M / Mmax) * (W - m - 10), Y = N => H - m - (N - Nmin) / (Nmax - Nmin) * (H - m - 10);
  const d = pts.map((p, i) => `${i ? "L" : "M"}${X(p.M).toFixed(1)},${Y(p.N).toFixed(1)}`).join(" ");
  const ok = r.choix.taux <= 1;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", maxWidth: 380 }} role="img" aria-label="Diagramme d'interaction">
      <line x1={m} y1={10} x2={m} y2={H - m} stroke="#99a" /><line x1={m} y1={Y(0)} x2={W - 10} y2={Y(0)} stroke="#99a" />
      <path d={d} fill="rgba(31,59,115,.08)" stroke="#1f3b73" strokeWidth="1.6" />
      <circle cx={X(r.choix.so.MEd / 1e6)} cy={Y(r.NEd)} r="4.5" fill={ok ? "#1e8449" : "#c0392b"} />
      <text x={m + 40} y={18} style={{ fontSize: 10, fill: "#556" }}>N (kN)</text>
      <text x={W - 12} y={Y(0) - 4} textAnchor="end" style={{ fontSize: 10, fill: "#556" }}>M (kN·m)</text>
      <text x={X(r.choix.so.MEd / 1e6) - 8} y={Y(r.NEd) - 6} textAnchor="end" style={{ fontSize: 10, fill: "#334" }}>calcul</text>
      <text x={m - 4} y={Y(Nmax) + 4} textAnchor="end" style={{ fontSize: 9, fill: "#556" }}>{fmt(Nmax, 0)}</text>
      <text x={m - 4} y={Y(Nmin) + 4} textAnchor="end" style={{ fontSize: 9, fill: "#556" }}>{fmt(Nmin, 0)}</text>
    </svg>
  );
}

export default function ModulePoteauCirculaireBA() {
  const [D, setD] = useState("0.40"), [L, setL] = useState("3.5"), [beta, setBeta] = useState("1"), [depl, setDepl] = useState(false);
  const [N, setN] = useState("1500"), [Mt, setMt] = useState("40"), [Mp, setMp] = useState("-20");
  const [fck, setFck] = useState("30"), [c, setC] = useState("30"), [phiL, setPhiL] = useState("16"), [phiT, setPhiT] = useState("8");
  const [phiEf, setPhiEf] = useState("1.0"), [nImp, setNImp] = useState("");
  const refResultats = useRef(null), refDetail = useRef(null);

  const r = useMemo(() => calculerPoteauCirculaire({
    D: +D, L: +L, beta: +beta, deplacable: depl, NEd: +N, MTete: +Mt, MPied: +Mp, fck: +fck, fyk: 500, c: +c,
    phiL: +phiL, phiT: +phiT, phiEf: +phiEf, nImpose: nImp === "" ? NaN : +nImp,
  }), [D, L, beta, depl, N, Mt, Mp, fck, c, phiL, phiT, phiEf, nImp]);
  const diam = DIAMETRES.filter(v => v >= 6 && v <= 32).map(v => [String(v), `HA${v}`]);
  const so = r.erreur ? null : r.choix.so;

  useVue3D("ba-poteau-circ", { D, L, c, phiL, nb: r?.choix?.n ?? nImp });
  return (
    <section id="ba-poteau-circ" className="panel active">
      <div className="card">
        <h2>1. Géométrie, efforts et matériaux</h2>
        <div className="grid">
          <Champ id="bpc-D" label="Diamètre D (m)" valeur={D} onChange={setD} min="0.2" step="0.05" />
          <Champ id="bpc-L" label="Hauteur libre L (m)" valeur={L} onChange={setL} min="0.5" step="0.1" />
          <Choix id="bpc-beta" label={<>Longueur efficace l<sub>0</sub> = β·L</>} valeur={beta} onChange={setBeta}
            options={[["1", "β = 1 (articulé – articulé)"], ["0.7", "β = 0,7 (encastré – articulé)"], ["0.5", "β = 0,5 (encastré – encastré)"], ["2", "β = 2 (console)"]]} />
          <Champ id="bpc-N" label={<>Effort normal N<sub>Ed</sub> (kN, ELU, compression)</>} valeur={N} onChange={setN} min="1" step="50" />
          <Champ id="bpc-Mt" label="Moment du 1er ordre en tête (kN·m, ELU)" valeur={Mt} onChange={setMt} step="5" />
          <Champ id="bpc-Mp" label="Moment du 1er ordre en pied (kN·m, ELU)" valeur={Mp} onChange={setMp} step="5"
            aide="Signes opposés : courbure double. Section de révolution : saisir les moments résultants." />
          <Choix id="bpc-beton" label="Classe de béton" valeur={fck} onChange={setFck} options={CLASSES_BETON.map(v => [String(v.fck), v.nom])} />
          <Champ id="bpc-c" label="Enrobage des cerces c (mm)" valeur={c} onChange={setC} min="15" step="5" />
          <Choix id="bpc-phiL" label="Diamètre des barres longitudinales" valeur={phiL} onChange={setPhiL} options={diam} />
          <Choix id="bpc-phiT" label="Diamètre des cerces ou cadres" valeur={phiT} onChange={setPhiT} options={diam} />
          <Champ id="bpc-phiEf" label={<>Coefficient de fluage effectif φ<sub>ef</sub></>} valeur={phiEf} onChange={setPhiEf} min="0" step="0.1"
            aide="φ(∞,t0)·M0Eqp/M0Ed (§5.8.4) ; 0 pour un calcul à court terme." />
          <Champ id="bpc-n" label="Nombre de barres imposé (vide = recherche)" valeur={nImp} onChange={setNImp} min="4" step="1" />
        </div>
        <div style={{ marginTop: 10, fontSize: ".88rem" }}>
          <label className="case"><input id="bpc-depl" type="checkbox" checked={depl} onChange={e => setDepl(e.target.checked)} /> <span>Nœuds déplaçables (structure non contreventée)</span></label>
        </div>
      </div>

      <div className="card" ref={refResultats}>
        <h2>2. Résultats</h2>
        <div id="bpc-verdict"><Verdict erreur={r.erreur} ok={r.ok} tauxMax={r.tauxMax} /></div>
        {!r.erreur && (
          <div className="note" id="bpc-fer">
            <strong>Ferraillage :</strong> {r.choix.n} HA{r.phiL} (A<sub>s</sub> = {fmt(r.choix.As, 0)} mm², ρ = {fmt(r.choix.As / r.Ac * 100, 2)} %) sur un cercle
            de rayon {fmt(r.rs, 0)} mm ; cerces HA{r.phiT} espacées de {r.sT} mm ({r.sT06} mm sur une hauteur D au-dessus et au-dessous
            des poutres et dalles, et aux recouvrements).
          </div>
        )}
        <div style={{ overflowX: "auto" }}>
          <table>
            <thead><tr><th>Vérification</th><th>Sollicitation</th><th>Résistance / limite</th><th>Taux</th><th></th></tr></thead>
            <tbody id="bpc-res">{!r.erreur && r.verifs.map(v => (
              <LigneVerif key={v.cle} nom={<><Indices t={v.nom} /><div className="hint">{v.ref}</div></>} taux={v.taux}
                sol={`${fmt(v.sol, v.unite === "" ? 1 : 1)} ${v.unite}`} res={`${fmt(v.res, 1)} ${v.unite}`} />
            ))}</tbody>
          </table>
        </div>
        <div className="actions"><BoutonCopier refResultats={refResultats} refDetail={refDetail} desactive={!!r.erreur} /></div>
      </div>

      {!r.erreur && (
        <div className="card"><h2>Section et diagramme d'interaction</h2>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 16, alignItems: "center" }}>
            <div id="bpc-section" style={{ flex: "1 1 220px" }}><SectionCercle r={r} /></div>
            <div id="bpc-interaction" style={{ flex: "1 1 300px" }}><Interaction r={r} /></div>
          </div>
        </div>
      )}

      <div className="card"><h2>Détail des calculs</h2>
        <div id="bpc-detail" ref={refDetail}>{!r.erreur && (
          <div className="formula">
            A<sub>c</sub> = πD²/4 = {fmt(r.Ac / 1e6, 4)} m² ; l<sub>0</sub> = {fmt(r.l0 / 1000, 2)} m ; i = D/4 = {fmt(so.i, 1)} mm ;
            λ = <strong>{fmt(so.lam, 1)}</strong> ; n = {fmt(so.n, 3)} ; ω = {fmt(so.omega, 3)} ; r<sub>m</sub> = {fmt(so.rm, 2)}<br />
            A = 1/(1 + 0,2φ<sub>ef</sub>) = {fmt(so.A, 3)} ; B = √(1 + 2ω) = {fmt(so.B, 3)} ; C = {fmt(so.C, 2)} ;
            λ<sub>lim</sub> = 20·A·B·C/√n = <strong>{fmt(so.lamLim, 1)}</strong> → {so.actif ? "second ordre pris en compte" : "second ordre négligeable"}<br />
            e<sub>i</sub> = l<sub>0</sub>/400 = {fmt(so.ei, 1)} mm ; M<sub>02</sub> = {fmt(so.M02i / 1e6, 1)} kN·m ; M<sub>01</sub> = {fmt(so.M01i / 1e6, 1)} kN·m ;
            M<sub>0e</sub> = {fmt(so.M0e / 1e6, 1)} kN·m ; e<sub>0</sub> = max(D/30 ; 20) = {fmt(so.e0, 1)} mm<br />
            {so.detail && <>Courbure nominale : d = D/2 + r<sub>s</sub>/√2 = {fmt(so.detail.d, 1)} mm ; K<sub>r</sub> = {fmt(so.detail.Kr, 3)} ;
              K<sub>φ</sub> = {fmt(so.detail.Kphi, 3)} ; 1/r<sub>0</sub> = ε<sub>yd</sub>/(0,45d) ; e<sub>2</sub> = {fmt(so.detail.e2, 1)} mm ;
              M<sub>2</sub> = {fmt(so.M2 / 1e6, 1)} kN·m<br /></>}
            M<sub>Ed</sub> = <strong>{fmt(so.MEd / 1e6, 1)} kN·m</strong> ; M<sub>Rd</sub> (orientation la plus défavorable des barres) =
            <strong> {fmt(r.choix.pire.MRd / 1e6, 1)} kN·m</strong> (autre orientation : {fmt(Math.max(...r.choix.orient.map(o => o.MRd)) / 1e6, 1)} kN·m)<br />
            A<sub>s,min</sub> = max(0,10N<sub>Ed</sub>/f<sub>yd</sub> ; 0,002A<sub>c</sub>) = {fmt(r.AsMin, 0)} mm² ; espacement libre {fmt(r.espLibre, 0)} mm ;
            cerces s<sub>cl,max</sub> = min(20φ<sub>l</sub> ; D ; 400) = {r.sT} mm
          </div>
        )}</div>
      </div>

      <div className="note">
        <strong>Hypothèses et points à vérifier :</strong> section : diagramme parabole-rectangle (n = 2, ε<sub>c2</sub> = 2 ‰, ε<sub>cu2</sub> = 3,5 ‰),
        acier à palier horizontal, barres régulièrement réparties (6 au moins, usage) ; second ordre par la courbure nominale (§5.8.8),
        c = 10 ; φ<sub>ef</sub> à estimer (annexe B) ; longueur efficace d'un poteau isolé. La méthode générale (§5.8.6, EGF 196)
        donne une résistance plus faible sur l'exemple comparé (voir docs/validation-egf.md). Frettage (confinement) non pris en compte.
      </div>
    </section>
  );
}
