"use client";

// Module Soudures d'angle (EN 1993-1-8 §4.5). Calculs dans lib/ec3/soudure.js.
import { useMemo, useRef, useState } from "react";
import { useVue3D } from "../../vue3d-donnees.js";
import { calculerSoudure } from "../../../lib/ec3/soudure.js";
import { fmt } from "../../../lib/format.js";
import { Verdict, BoutonCopier, Champ, NUANCES } from "../commun/Resultats.js";
import { Choix, TableVerifs } from "../../beton/commun/Outils.js";

function Coupe({ r }) {
  const k = 160 / Math.max(r.L, 1), W = 300, H = 230, x0 = 150, yb = 200;
  const h = Math.min(r.L * k, 170), t = Math.max(r.t * 1.2, 6), a = Math.max(r.a * 1.6, 5);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", maxWidth: 300 }} role="img" aria-label="Plat soudé en T par deux cordons d'angle">
      <rect x={20} y={yb} width={260} height={18} fill="#ddd" stroke="#555" />
      <rect x={x0 - t / 2} y={yb - h} width={t} height={h} fill="#cfe0f5" stroke="#1f6feb" />
      <polygon points={`${x0 - t / 2},${yb} ${x0 - t / 2 - a},${yb} ${x0 - t / 2},${yb - a}`} fill="#d1242f" />
      <polygon points={`${x0 + t / 2},${yb} ${x0 + t / 2 + a},${yb} ${x0 + t / 2},${yb - a}`} fill="#d1242f" />
      <line x1={x0} y1={yb - h - 30} x2={x0} y2={yb - h - 4} stroke="#333" markerEnd="url(#fl)" />
      <defs><marker id="fl" markerWidth="8" markerHeight="8" refX="4" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#333" /></marker></defs>
      <text x={x0 + 8} y={yb - h - 18} fontSize="11">N, V, M</text>
      <text x={x0 + t / 2 + a + 4} y={yb - 4} fontSize="11">a = {fmt(r.a, 1)} mm</text>
      <text x={24} y={H - 2} fontSize="10">Coupe : deux cordons de longueur L = {fmt(r.L, 0)} mm</text>
    </svg>
  );
}

export default function ModuleSoudure() {
  const [fy, setFy] = useState("235"), [a, setA] = useState("5"), [L, setL] = useState("200"), [t, setT] = useState("12"), [tS, setTS] = useState("15");
  const [N, setN] = useState("150"), [V, setV] = useState("60"), [M, setM] = useState("5"), [retour, setRetour] = useState("non");
  const refResultats = useRef(null), refDetail = useRef(null);
  const r = useMemo(() => calculerSoudure({ fy: +fy, a: +a, L: +L, t: +t, tSupport: +tS, N: +N, V: +V, M: +M, retour: retour === "oui" }),
    [fy, a, L, t, tS, N, V, M, retour]);

  useVue3D("soudure", { a, L, t, tS, retour });
  return (
    <section id="soudure" className="panel active">
      <div className="card">
        <h2>1. Assemblage et efforts (ELU)</h2>
        <div className="grid">
          <Choix id="sd-fy" label="Nuance (métal de base le plus faible)" valeur={fy} onChange={setFy} options={NUANCES} />
          <Champ id="sd-a" label="Gorge des cordons a (mm)" valeur={a} onChange={setA} min="3" step="0.5" />
          <Champ id="sd-L" label="Longueur de chaque cordon L (mm)" valeur={L} onChange={setL} min="20" step="10" />
          <Choix id="sd-ret" label="Retours aux extrémités" valeur={retour} onChange={setRetour}
            options={[["non", "Non : longueur efficace L − 2a"], ["oui", "Oui : longueur efficace L"]]} />
          <Champ id="sd-t" label="Épaisseur du plat soudé t (mm)" valeur={t} onChange={setT} min="3" step="1" />
          <Champ id="sd-ts" label="Épaisseur du support (mm)" valeur={tS} onChange={setTS} min="3" step="1" />
          <Champ id="sd-N" label={<>Effort normal N<sub>Ed</sub> (kN, perpendiculaire au support)</>} valeur={N} onChange={setN} step="10" />
          <Champ id="sd-V" label={<>Effort tranchant V<sub>Ed</sub> (kN, parallèle aux cordons)</>} valeur={V} onChange={setV} step="10" />
          <Champ id="sd-M" label={<>Moment M<sub>Ed</sub> dans le plan du plat (kN·m)</>} valeur={M} onChange={setM} step="1" />
        </div>
      </div>
      <div className="card" ref={refResultats}><h2>Résultats</h2>
        <div id="sd-verdict"><Verdict erreur={r.erreur} ok={r.ok} tauxMax={r.tauxMax} /></div>
        {!r.erreur && (<>
          <div style={{ display: "flex", gap: 16, flexWrap: "wrap", alignItems: "flex-start" }}>
            <Coupe r={r} />
            <ul id="sd-disp" style={{ flex: 1 }}>{r.disp.map(([txt, v]) => <li key={txt} style={{ color: v ? undefined : "#d1242f" }}>{v ? "✔" : "✖"} {txt}</li>)}</ul>
          </div>
          <TableVerifs id="sd-res" verifs={r.verifs} />
          <p className="hint">Le verdict retient la méthode directionnelle (§4.5.3.1) ; la méthode simplifiée, plus prudente, est donnée pour information
            (taux {fmt(r.tauxSimple * 100, 0)} %).</p>
        </>)}
        <div className="actions"><BoutonCopier refResultats={refResultats} refDetail={refDetail} desactive={!!r.erreur} /></div>
      </div>
      <div className="card"><h2>Détail des calculs</h2>
        <div id="sd-detail" ref={refDetail}>{!r.erreur && (
          <div className="formula">
            f<sub>u</sub> = {r.fu} MPa ; β<sub>w</sub> = {fmt(r.betaW, 2)} ; γ<sub>M2</sub> = 1,25 ; L<sub>eff</sub> = {fmt(r.Leff, 0)} mm<br />
            w<sub>⊥</sub> = N/(2L<sub>eff</sub>) + 6M/(2L<sub>eff</sub>²) = {fmt(r.wPerp, 1)} N/mm ; w<sub>∥</sub> = V/(2L<sub>eff</sub>) = {fmt(r.wPar, 1)} N/mm<br />
            σ<sub>⊥</sub> = τ<sub>⊥</sub> = w<sub>⊥</sub>/(√2·a) = {fmt(r.sPerp, 1)} MPa ; τ<sub>∥</sub> = w<sub>∥</sub>/a = {fmt(r.tPar, 1)} MPa<br />
            √(σ<sub>⊥</sub>² + 3(τ<sub>⊥</sub>² + τ<sub>∥</sub>²)) = {fmt(r.sEq, 1)} MPa ≤ f<sub>u</sub>/(β<sub>w</sub>γ<sub>M2</sub>) = {fmt(r.fEq, 1)} MPa ;
            σ<sub>⊥</sub> ≤ 0,9f<sub>u</sub>/γ<sub>M2</sub> = {fmt(r.fPerp, 1)} MPa<br />
            Méthode simplifiée : F<sub>w,Ed</sub> = √(w<sub>⊥</sub>² + w<sub>∥</sub>²) = {fmt(r.FwEd, 1)} N/mm ≤ F<sub>w,Rd</sub> = a·f<sub>u</sub>/(√3·β<sub>w</sub>·γ<sub>M2</sub>) = {fmt(r.FwRd, 1)} N/mm
          </div>
        )}</div>
      </div>
      <div className="note">
        <strong>À vérifier :</strong> cordons d'angle symétriques sur un plat en T, plan de gorge à 45° ; moment repris par les cordons avec
        une répartition linéaire (élastique) ; f<sub>u</sub> du tableau 3.1 de l'EN 1993-1-1 (S355 : 510 MPa pour t ≤ 40 mm ; les modules
        Doubles cornières et Pied de poteau retiennent 490 MPa, plus prudent) ; gorge maximale 0,7·t<sub>min</sub> = règle de pratique ;
        cordons très longs (L &gt; 150a, §4.11) et pénétration partielle non traités. Résistance du plat et du support à vérifier à part.
      </div>
    </section>
  );
}
