"use client";

// Module Portance d'une fondation superficielle (EN 1997-1 annexe D). Calculs dans lib/ba/portance.js.
import { useMemo, useRef, useState } from "react";
import { useVue3D } from "../../vue3d-donnees.js";
import { calculerPortance } from "../../../lib/ba/portance.js";
import { fmt } from "../../../lib/format.js";
import { Verdict, BoutonCopier, Champ } from "../../calculs/commun/Resultats.js";
import { Choix, TableVerifs } from "../../beton/commun/Outils.js";

export default function ModulePortanceBA() {
  const [B, setB] = useState("2.0"), [L, setL] = useState("2.0"), [D, setD] = useState("1.0"), [eB, setEB] = useState("0.10");
  const [V, setV] = useState("1000"), [H, setH] = useState("100"), [mode, setMode] = useState("draine");
  const [phi, setPhi] = useState("30"), [c, setC] = useState("5"), [cu, setCu] = useState("60"), [gamma, setGamma] = useState("18");
  const [nappe, setNappe] = useState("non"), [gRdv, setGRdv] = useState("2.0");
  const refResultats = useRef(null), refDetail = useRef(null);
  const r = useMemo(() => calculerPortance({ B: +B, L: +L, D: +D, eB: +eB, eL: 0, V: +V, H: +H, mode, phi: +phi, c: +c, cu: +cu,
    gamma: +gamma, nappe: nappe === "oui", gammaRdv: +gRdv }), [B, L, D, eB, V, H, mode, phi, c, cu, gamma, nappe, gRdv]);

  useVue3D("ba-portance", { B, L, D, mode });
  return (
    <section id="ba-portance" className="panel active">
      <div className="card">
        <h2>1. Fondation et efforts (ELU)</h2>
        <div className="grid">
          <Champ id="bpt-B" label="Largeur B (m)" valeur={B} onChange={setB} min="0.3" step="0.05" />
          <Champ id="bpt-L" label="Longueur L (m)" valeur={L} onChange={setL} min="0.3" step="0.05" aide="Semelle filante : L grand (par exemple 100 m) et efforts sur cette longueur." />
          <Champ id="bpt-D" label="Profondeur d'encastrement D (m)" valeur={D} onChange={setD} min="0" step="0.1" />
          <Champ id="bpt-eB" label={<>Excentricité e<sub>B</sub> (m)</>} valeur={eB} onChange={setEB} step="0.01" aide="e = M/V : B' = B − 2e." />
          <Champ id="bpt-V" label={<>Effort vertical V<sub>d</sub> (kN)</>} valeur={V} onChange={setV} min="1" step="10" aide="Poids de la semelle et des terres compris." />
          <Champ id="bpt-H" label={<>Effort horizontal H<sub>d</sub> (kN, selon B)</>} valeur={H} onChange={setH} min="0" step="5" />
        </div>
      </div>
      <div className="card">
        <h2>2. Sol</h2>
        <div className="grid">
          <Choix id="bpt-mode" label="Conditions" valeur={mode} onChange={setMode} options={[["draine", "Drainées (c', φ')"], ["non-draine", "Non drainées (cu)"]]} />
          {mode === "draine" ? <>
            <Champ id="bpt-phi" label="Angle de frottement φ' (°)" valeur={phi} onChange={setPhi} min="1" max="49" step="1" />
            <Champ id="bpt-c" label="Cohésion effective c' (kPa)" valeur={c} onChange={setC} min="0" step="1" />
          </> : <Champ id="bpt-cu" label={<>Cohésion non drainée c<sub>u</sub> (kPa)</>} valeur={cu} onChange={setCu} min="1" step="5" />}
          <Champ id="bpt-g" label="Poids volumique γ (kN/m³)" valeur={gamma} onChange={setGamma} min="10" step="0.5" />
          <Choix id="bpt-nappe" label="Nappe au niveau de la base" valeur={nappe} onChange={setNappe} options={[["non", "Non"], ["oui", "Oui (γ' = γ − 10 sous la base)"]]} />
          <Champ id="bpt-grdv" label={<>Coefficient de modèle γ<sub>R;d;v</sub></>} valeur={gRdv} onChange={setGRdv} min="1" step="0.1"
            aide="NF P 94-261 : valeur à prendre dans la norme selon la méthode (2,0 retenu par défaut pour la méthode c-φ, à vérifier)." />
        </div>
      </div>
      <div className="card" ref={refResultats}><h2>Résultats</h2>
        <div id="bpt-verdict"><Verdict erreur={r.erreur} ok={r.ok} tauxMax={r.tauxMax} /></div>
        {!r.erreur && (<>
          <div style={{ overflowX: "auto" }}>
            <table id="bpt-arm"><thead><tr><th>Grandeur</th><th>Valeur</th></tr></thead><tbody>
              <tr><td>Surface effective B' × L'</td><td className="num">{fmt(r.Bp, 2)} × {fmt(r.Lp, 2)} m = {fmt(r.Ap, 2)} m²</td></tr>
              <tr><td>Résistance caractéristique R<sub>k</sub> ; q<sub>k</sub> = R<sub>k</sub>/A'</td><td className="num">{fmt(r.Rk, 0)} kN ; {fmt(r.Rk / r.Ap, 0)} kPa</td></tr>
              <tr><td>Résistance de calcul R<sub>d</sub> = R<sub>k</sub>/(1,4·γ<sub>R;d;v</sub>) ; q<sub>d</sub></td><td className="num"><strong>{fmt(r.Rd, 0)} kN ; {fmt(r.qRd, 0)} kPa</strong></td></tr>
            </tbody></table>
          </div>
          <TableVerifs id="bpt-res" verifs={r.verifs} />
        </>)}
        <div className="actions"><BoutonCopier refResultats={refResultats} refDetail={refDetail} desactive={!!r.erreur} /></div>
      </div>
      <div className="card"><h2>Détail des calculs</h2>
        <div id="bpt-detail" ref={refDetail}>{!r.erreur && (
          <div className="formula">
            {r.mode === "draine" ? <>
              N<sub>q</sub> = e<sup>π tan φ'</sup>·tan²(45° + φ'/2) = {fmt(r.Nq, 3)} ; N<sub>c</sub> = (N<sub>q</sub> − 1)·cot φ' = {fmt(r.Nc, 3)} ; N<sub>γ</sub> = 2(N<sub>q</sub> − 1)·tan φ' = {fmt(r.Ng, 3)}<br />
              Forme : s<sub>q</sub> = {fmt(r.sq, 3)} ; s<sub>γ</sub> = {fmt(r.sg, 3)} ; s<sub>c</sub> = {fmt(r.sc, 3)} ; inclinaison : m = {fmt(r.m, 3)} ; i<sub>q</sub> = {fmt(r.iq, 3)} ; i<sub>γ</sub> = {fmt(r.ig, 3)} ; i<sub>c</sub> = {fmt(r.ic, 3)}<br />
              R/A' = c'N<sub>c</sub>s<sub>c</sub>i<sub>c</sub> + q'N<sub>q</sub>s<sub>q</sub>i<sub>q</sub> + ½γ'B'N<sub>γ</sub>s<sub>γ</sub>i<sub>γ</sub> = {fmt(r.termes.c, 1)} + {fmt(r.termes.q, 1)} + {fmt(r.termes.g, 1)} kPa (q' = {fmt(r.q, 1)} kPa ; γ' = {fmt(r.gp, 1)} kN/m³)
            </> : <>
              R/A' = (π + 2)·c<sub>u</sub>·s<sub>c</sub>·i<sub>c</sub> + q = {fmt(r.termes.c, 1)} + {fmt(r.termes.q, 1)} kPa (s<sub>c</sub> = {fmt(r.sc, 3)} ; i<sub>c</sub> = {fmt(r.ic, 3)})
            </>}<br />
            Glissement : R<sub>h;d</sub> = {r.mode === "draine" ? "V·tan φ'" : <>A'·c<sub>u</sub></>}/(1,1·{fmt(r.gammaRdh, 1)}) = {fmt(r.glissementRes, 1)} kN
          </div>
        )}</div>
      </div>
      <div className="note">
        <strong>À vérifier :</strong> méthode analytique c-φ de l'annexe D (informative) ; en France la NF P 94-261 privilégie les
        méthodes pressiométrique et pénétrométrique, et fixe les coefficients γ<sub>R;v</sub> = 1,4 et γ<sub>R;d;v</sub> (modèle) :
        contrôlez la valeur de γ<sub>R;d;v</sub> pour la méthode employée. Base et terrain horizontaux (b = 1, pas de talus) ;
        effort horizontal selon B seulement ; facteurs de profondeur non comptés ; nappe prise au niveau de la base ;
        glissement avec δ = φ' et γ<sub>R;d;h</sub> = 0,9 (à confirmer) ; tassements non calculés.
      </div>
    </section>
  );
}
