"use client";

// Module Mur de soutènement en T renversé. Calculs dans lib/ba/mur.js ; ce composant ne fait que la saisie et l'affichage.
import { useMemo, useRef, useState } from "react";
import { useVue3D } from "../../vue3d-donnees.js";
import { calculerMur, predimensionner } from "../../../lib/ba/mur.js";
import { CLASSES_BETON, DIAMETRES } from "../../../lib/ba/materiaux.js";
import { fmt } from "../../../lib/format.js";
import { Verdict, LigneVerif, BoutonCopier, Champ } from "../../calculs/commun/Resultats.js";

const nombre = s => +s;
const BLEU = "#1f5fa8", ROUGE = "#b3261e", BRUN = "#8a6a3b";

function Choix({ id, label, valeur, onChange, options }) {
  return (
    <div>
      <label htmlFor={id}>{label}</label>
      <select id={id} value={valeur} onChange={e => onChange(e.target.value)}>
        {options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
      </select>
    </div>
  );
}

function Indices({ t }) {
  return <>{t.split(/([\p{L}\d]_[\p{L}\d,]+)/u).map((m, i) => {
    const k = m.match(/^([\p{L}\d])_([\p{L}\d,]+)$/u);
    return k ? <span key={i}>{k[1]}<sub>{k[2]}</sub></span> : <span key={i}>{m}</span>;
  })}</>;
}

// Coupe du mur : béton, terres, surcharge, poussée sur l'écran fictif, contraintes ELU sous la semelle, aciers principaux
function CoupeMur({ r }) {
  const W = 470, Hs = 460, m = 50;
  const k = Math.min((W - 200) / (r.B + 0.6), (Hs - 170) / r.H);
  const X = x => m + 40 + x * k, Y = y => 60 + (r.H - y) * k;       // y vers le haut depuis le dessous de la semelle
  const txt = { fill: "var(--text)", fontSize: 12 };
  const xv = r.Lp, xb = r.Lp + r.eb, xt = r.Lp + r.et;
  const beton = `${X(0)},${Y(0)} ${X(r.B)},${Y(0)} ${X(r.B)},${Y(r.hs)} ${X(xb)},${Y(r.hs)} ${X(xt)},${Y(r.H)} ${X(xv)},${Y(r.H)} ${X(xv)},${Y(r.hs)} ${X(0)},${Y(r.hs)}`;
  const terres = `${X(xt)},${Y(r.H)} ${X(r.B + 0.6)},${Y(r.H)} ${X(r.B + 0.6)},${Y(0)} ${X(r.B)},${Y(0)} ${X(r.B)},${Y(r.hs)} ${X(xb)},${Y(r.hs)}`;
  // poussée sur l'écran fictif (x = B) : trapèze K_a(q + γz)
  const pTete = r.ka * r.q, pPied = r.ka * (r.q + r.gamma * r.H), sc = 70 / Math.max(pPied, 1);
  const xe = X(r.B + 0.6) + 8;
  // contraintes ELU sous la semelle
  const N = 40, pmax = Math.max(...[...Array(N + 1)].map((_, i) => r.pu(r.B * i / N)), 1), sp = 50 / pmax;
  const pts = [...Array(N + 1)].map((_, i) => { const x = r.B * i / N; return `${X(x)},${Y(0) + 4 + r.pu(x) * sp}`; });
  const c = r.c / 1000;
  return (
    <svg viewBox={`0 0 ${W} ${Hs}`} width="100%" style={{ maxWidth: W }} xmlns="http://www.w3.org/2000/svg">
      <polygon points={terres} fill="rgba(138,106,59,.15)" />
      <line x1={X(xt)} y1={Y(r.H)} x2={X(r.B + 0.6)} y2={Y(r.H)} stroke={BRUN} strokeWidth="1.5" />
      <line x1={X(-0.4)} y1={Y(r.hs + 0.3)} x2={X(xv)} y2={Y(r.hs + 0.3)} stroke={BRUN} strokeDasharray="5 4" />
      {r.q > 0 && <g stroke={ROUGE}>{[...Array(6)].map((_, i) => { const x = X(xt) + (X(r.B + 0.6) - X(xt)) * (i + 0.5) / 6;
        return <line key={i} x1={x} y1={Y(r.H) - 22} x2={x} y2={Y(r.H) - 3} markerEnd="url(#mr-fl)" />; })}</g>}
      <defs><marker id="mr-fl" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill={ROUGE} /></marker></defs>
      {r.q > 0 && <text x={X(r.B)} y={Y(r.H) - 26} textAnchor="middle" style={{ ...txt, fill: ROUGE }}>q = {fmt(r.q, 1)} kPa</text>}
      <polygon points={beton} fill="#d5dae2" stroke="var(--text)" strokeWidth="1.5" />
      {/* aciers principaux */}
      <polyline points={`${X(xt - c)},${Y(r.H - 0.05)} ${X(xb - c)},${Y(r.hs)} ${X(xb - c)},${Y(c)} ${X(xb - c + 0.3)},${Y(c)}`} fill="none" stroke={BLEU} strokeWidth="2.5" />
      <line x1={X(c)} y1={Y(r.hs - c)} x2={X(r.B - c)} y2={Y(r.hs - c)} stroke={BLEU} strokeWidth="2.5" />
      <line x1={X(c)} y1={Y(c)} x2={X(r.B - c)} y2={Y(c)} stroke={BLEU} strokeWidth="2.5" />
      {/* écran fictif et poussée */}
      <line x1={X(r.B)} y1={Y(r.H)} x2={X(r.B)} y2={Y(0)} stroke="var(--muted)" strokeDasharray="4 4" />
      <polygon points={`${xe},${Y(r.H)} ${xe + pTete * sc},${Y(r.H)} ${xe + pPied * sc},${Y(0)} ${xe},${Y(0)}`} fill="rgba(179,38,30,.12)" stroke={ROUGE} />
      <text x={xe + pPied * sc + 4} y={Y(0) - 4} style={{ ...txt, fill: ROUGE }}>{fmt(pPied, 1)} kPa</text>
      <text x={xe} y={Y(r.H) - 6} style={{ ...txt, fill: ROUGE, fontSize: 11 }}>poussée (K<tspan baselineShift="sub" fontSize="9">a</tspan> = {fmt(r.ka, 3)})</text>
      {/* contraintes ELU */}
      <polygon points={`${X(0)},${Y(0) + 4} ${pts.join(" ")} ${X(r.B)},${Y(0) + 4}`} fill="rgba(31,95,168,.15)" stroke={BLEU} />
      <text x={X(0)} y={Y(0) + 20 + pmax * sp} style={{ ...txt, fill: BLEU }}>contraintes ELU sous la semelle : {fmt(r.pu(0), 0)} → {fmt(r.pu(r.B), 0)} kPa</text>
      {/* cotes */}
      <line x1={X(0) - 18} y1={Y(0)} x2={X(0) - 18} y2={Y(r.H)} stroke="var(--muted)" />
      <text x={X(0) - 22} y={Y(r.H / 2)} textAnchor="end" style={txt}>H = {fmt(r.H, 2)} m</text>
      <text x={X(r.B / 2)} y={Hs - 6} textAnchor="middle" style={txt}>B = {fmt(r.B, 2)} m (patin {fmt(r.Lp, 2)} + voile {fmt(r.eb, 2)} + talon {fmt(r.Lt, 2)})</text>
    </svg>
  );
}

export default function ModuleMurBA() {
  const p0 = predimensionner(4);
  const [H, setH] = useState("4"), [et, setEt] = useState(String(p0.et)), [eb, setEb] = useState(String(p0.eb));
  const [hs, setHs] = useState(String(p0.hs)), [Lp, setLp] = useState(String(p0.Lp)), [Lt, setLt] = useState(String(p0.Lt));
  const [Dp, setDp] = useState("0");
  const [gamma, setGamma] = useState("18"), [phi, setPhi] = useState("30"), [q, setQ] = useState("10"), [sigma, setSigma] = useState("200");
  const [fck, setFck] = useState("25"), [c, setC] = useState("40"), [phiB, setPhiB] = useState("12");
  const refResultats = useRef(null), refDetail = useRef(null);
  const predim = () => {
    const p = predimensionner(nombre(H));
    if (!Number.isFinite(p.hs)) return;
    setEt(String(p.et)); setEb(String(p.eb)); setHs(String(p.hs)); setLp(String(p.Lp)); setLt(String(p.Lt));
  };

  const r = useMemo(() => calculerMur({
    H: nombre(H), et: nombre(et), eb: nombre(eb), hs: nombre(hs), Lp: nombre(Lp), Lt: nombre(Lt), Dp: nombre(Dp), gamma: nombre(gamma), phi: nombre(phi),
    q: nombre(q), sigmaAdm: nombre(sigma), fck: nombre(fck), fyk: 500, c: nombre(c), phiB: nombre(phiB),
  }), [H, et, eb, hs, Lp, Lt, Dp, gamma, phi, q, sigma, fck, c, phiB]);

  const diam = DIAMETRES.filter(v => v >= 8 && v <= 25).map(v => [String(v), `HA${v}`]);

  useVue3D("ba-mur", { H, et, eb, hs, Lp, Lt });
  return (
    <section id="ba-mur" className="panel active">
      <div className="card">
        <h2>1. Géométrie du mur</h2>
        <div className="grid">
          <Champ id="bm-H" label="Hauteur totale H (m, du dessous de la semelle au terre-plein)" valeur={H} onChange={setH} min="1" step="0.1" />
          <Champ id="bm-et" label="Épaisseur du voile en tête (m)" valeur={et} onChange={setEt} min="0.15" step="0.05" />
          <Champ id="bm-eb" label="Épaisseur du voile en pied (m)" valeur={eb} onChange={setEb} min="0.15" step="0.05" aide="Fruit côté terres ; parement avant vertical." />
          <Champ id="bm-hs" label="Épaisseur de la semelle (m)" valeur={hs} onChange={setHs} min="0.2" step="0.05" />
          <Champ id="bm-Lp" label="Longueur du patin, côté aval (m)" valeur={Lp} onChange={setLp} min="0" step="0.05" />
          <Champ id="bm-Lt" label="Longueur du talon, côté terres (m)" valeur={Lt} onChange={setLt} min="0.2" step="0.05" />
          <Champ id="bm-Dp" label="Hauteur de terre sur le patin, côté aval (m)" valeur={Dp} onChange={setDp} min="0" step="0.05" />
        </div>
        <div className="actions" style={{ marginTop: 10 }}>
          <button type="button" id="bm-predim" className="copy" onClick={predim}>Prédimensionner à partir de H</button>
          <span className="hint" style={{ marginLeft: 10 }}>B ≈ 0,7H, patin ≈ B/4, voile et semelle ≈ H/12</span>
        </div>
      </div>

      <div className="card">
        <h2>2. Terres, sol de fondation et matériaux</h2>
        <div className="grid">
          <Champ id="bm-gamma" label="Poids volumique du remblai γ (kN/m³)" valeur={gamma} onChange={setGamma} min="14" step="1" />
          <Champ id="bm-phi" label="Angle de frottement interne φ' (°)" valeur={phi} onChange={setPhi} min="15" max="45" step="1"
            aide="Remblai pulvérulent drainé, terre-plein horizontal." />
          <Champ id="bm-q" label="Surcharge sur le terre-plein q (kPa)" valeur={q} onChange={setQ} min="0" step="1" aide="Circulation légère : 10 kPa ; voirie : 10 à 20 kPa." />
          <Champ id="bm-sigma" label={<>Contrainte admissible du sol σ<sub>adm</sub> (kPa, ELS)</>} valeur={sigma} onChange={setSigma} min="10" step="10" />
          <Choix id="bm-beton" label="Classe de béton" valeur={fck} onChange={setFck} options={CLASSES_BETON.map(v => [String(v.fck), v.nom])} />
          <Champ id="bm-c" label="Enrobage c (mm)" valeur={c} onChange={setC} min="20" step="5" aide="Parement contre terre : 40 à 50 mm (XC2)." />
          <Choix id="bm-phiB" label="Diamètre des barres principales" valeur={phiB} onChange={setPhiB} options={diam} />
        </div>
      </div>

      <div className="card" ref={refResultats}>
        <h2>3. Résultats</h2>
        <div id="bm-verdict"><Verdict erreur={r.erreur} ok={r.ok} tauxMax={r.tauxMax} /></div>
        <div style={{ overflowX: "auto" }}>
          <table>
            <thead><tr><th>Vérification</th><th>Sollicitation</th><th>Résistance / limite</th><th>Taux</th><th></th></tr></thead>
            <tbody id="bm-res">{!r.erreur && r.verifs.map(v => (
              <LigneVerif key={v.cle} nom={<><Indices t={v.nom} /><div className="hint">{v.ref}</div></>} taux={v.taux}
                sol={`${fmt(v.sol, v.unite === "m" ? 3 : 1)} ${v.unite}`} res={`${fmt(v.res, v.unite === "m" ? 3 : 1)} ${v.unite}`} />
            ))}</tbody>
          </table>
        </div>
        {!r.erreur && (
          <>
            <h3 style={{ marginTop: 16 }}>Aciers principaux par mètre de mur</h3>
            <div style={{ overflowX: "auto" }}>
              <table id="bm-aciers">
                <thead><tr><th>Élément</th><th>M<sub>Ed</sub> (kN·m/m)</th><th>d (mm)</th><th>A<sub>s</sub> calcul</th><th>A<sub>s</sub> retenu (mm²/m)</th><th>Choix</th><th>Répartition</th></tr></thead>
                <tbody>{[r.voile, r.talon, r.patin].map(n => (
                  <tr key={n.nom}><td>{n.nom}</td><td className="num">{fmt(n.M, 1)}</td><td className="num">{fmt(n.d, 0)}</td>
                    <td className="num">{fmt(n.As, 0)}</td><td className="num">{fmt(n.AsReq, 0)}</td>
                    <td className="num"><strong>HA{r.phiB} e = {n.s}</strong></td><td className="num">≥ {fmt(n.repartition, 0)} mm²/m</td></tr>
                ))}</tbody>
              </table>
            </div>
            <div className="note">
              Les aciers du voile (face côté terres) se prolongent en attente dans la semelle et se recouvrent avec ceux du talon (face
              supérieure). Face avant du voile et faces opposées : treillis ou aciers minimaux (A<sub>s,min</sub>) ; aciers de
              répartition horizontaux ≥ 20 % des aciers principaux. Prévoir barbacanes et drain derrière le voile (hypothèse sans eau).
            </div>
          </>
        )}
        <div className="actions"><BoutonCopier refResultats={refResultats} refDetail={refDetail} desactive={!!r.erreur} /></div>
      </div>

      {!r.erreur && <div className="card"><h2>Coupe du mur</h2><div id="bm-coupe"><CoupeMur r={r} /></div></div>}

      <div className="card"><h2>Détail des calculs</h2>
        <div id="bm-detail" ref={refDetail}>{!r.erreur && (
          <div className="formula">
            K<sub>a</sub> = tan²(45° − φ'/2) = {fmt(r.ka, 4)} ; écran fictif vertical à l'extrémité du talon, hauteur H = {fmt(r.H, 2)} m<br />
            P<sub>a</sub> = K<sub>a</sub>·γ·H²/2 = {fmt(r.Pa, 2)} kN/m à H/3 ; P<sub>q</sub> = K<sub>a</sub>·q·H = {fmt(r.Pq, 2)} kN/m à H/2<br />
            Poids (kN/m, bras de levier depuis le bord du patin) : {r.poids.map(p => `${p.nom} ${fmt(p.W, 2)} × ${fmt(p.x, 3)} m`).join(" ; ")}<br />
            ΣW = {fmt(r.Wk, 2)} kN/m ; ΣW·x = {fmt(r.MWk, 2)} kN·m/m ; surcharge sur le talon {fmt(r.Qv, 2)} kN/m<br /><br />
            Renversement (EQU) : M<sub>dst</sub> = 1,1·P<sub>a</sub>·H/3 + 1,5·P<sub>q</sub>·H/2 = <strong>{fmt(r.Mdst, 2)}</strong> ;
            M<sub>stb</sub> = 0,9·ΣW·x = <strong>{fmt(r.Mstb, 2)} kN·m/m</strong> (surcharge favorable négligée)<br />
            Glissement (approche 2) : H<sub>d</sub> = 1,35·P<sub>a</sub> + 1,5·P<sub>q</sub> = <strong>{fmt(r.Hd, 2)}</strong> ;
            R<sub>d</sub> = ΣW·tan φ'/γ<sub>R;h</sub> = {fmt(r.Wk, 1)}·tan {fmt(r.phi, 0)}°/1,1 = <strong>{fmt(r.Rd, 2)} kN/m</strong> (butée négligée)<br />
            Portance (ELS) : V = {fmt(r.Vs, 2)} kN/m ; e = {fmt(r.es, 3)} m (sans surcharge : {fmt(r.e0, 3)} m) ; B′ = B − 2e = {fmt(r.Br, 3)} m ;
            q = V/B′ = <strong>{fmt(r.qref, 1)} kPa</strong><br /><br />
            ELU structurel (1,35G + 1,5Q) : V<sub>u</sub> = {fmt(r.Vu, 1)} kN/m, résultante à {fmt(r.xRu, 3)} m du bord du patin, contraintes linéaires<br />
            Voile : M = 1,35·K<sub>a</sub>·γ·h³/6 + 1,5·K<sub>a</sub>·q·h²/2 = {fmt(r.MVoile, 2)} kN·m/m (h = {fmt(r.hm, 2)} m) ;
            talon : M = {fmt(r.MTalon, 2)} ; patin : M = {fmt(r.MPatin, 2)} kN·m/m (au nu du voile)<br />
            A<sub>s</sub> par flexion simple (diagramme rectangulaire), minimum max(0,26f<sub>ctm</sub>/f<sub>yk</sub> ; 0,0013)·b·d,
            espacement ≤ {r.sMax} mm ; V<sub>Rd,c</sub> avec v<sub>min</sub> = 0,34/γ<sub>c</sub>·√f<sub>ck</sub> (éléments de type dalle)
          </div>
        )}</div>
      </div>

      <div className="note">
        <strong>Hypothèses et points à vérifier :</strong> remblai pulvérulent drainé (c' = 0), terre-plein horizontal, poussée de Rankine
        sur l'écran fictif (frottement sol–écran nul), pas d'eau, pas de séisme, butée devant le patin négligée ; contact
        semelle–sol δ = φ' (semelle coulée en place). Stabilité selon EN 1997-1 et AN (EQU ; approche 2 pour le glissement) ;
        portance contrôlée à l'ELS sur σ<sub>adm</sub>, sans calcul de portance ELU ni de tassements, et sans stabilité générale
        du talus (à confier au géotechnicien). Un glissement non vérifié se règle souvent par une bêche sous la semelle (non calculée ici).
        Fissuration du parement non vérifiée.
      </div>
    </section>
  );
}
