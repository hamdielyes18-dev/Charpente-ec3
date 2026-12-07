"use client";

// Module Semelle circulaire. Calculs dans lib/ba/semelleCirculaire.js.
import { useMemo, useRef, useState } from "react";
import { useVue3D } from "../../vue3d-donnees.js";
import { calculerSemelleCirculaire } from "../../../lib/ba/semelleCirculaire.js";
import { CLASSES_BETON, DIAMETRES } from "../../../lib/ba/materiaux.js";
import { fmt } from "../../../lib/format.js";
import { Verdict, BoutonCopier, Champ } from "../../calculs/commun/Resultats.js";
import { Choix, TableVerifs } from "../../beton/commun/Outils.js";

function Plan({ r }) {
  const W = 260, S = 220 / r.D, cx = W / 2, R = r.D / 2 * S;
  const barres = [];
  for (let i = 0; i < r.nb; i++) {
    const x = -r.D / 2 + (i + 0.5) * r.D / r.nb, demi = Math.sqrt(Math.max(0, (r.D / 2) ** 2 - x * x)) - 0.05;
    barres.push(<line key={"v" + i} x1={cx + x * S} y1={cx - demi * S} x2={cx + x * S} y2={cx + demi * S} stroke="#06c" strokeWidth="1" />);
    barres.push(<line key={"h" + i} y1={cx + x * S} x1={cx - demi * S} y2={cx + x * S} x2={cx + demi * S} stroke="#06c" strokeWidth="1" />);
  }
  return (
    <svg viewBox={`0 0 ${W} ${W}`} style={{ width: "100%", maxWidth: 260 }} role="img" aria-label="Vue en plan de la semelle circulaire">
      <circle cx={cx} cy={cx} r={R} fill="#eef2f7" stroke="#334" strokeWidth="1.3" />
      {barres}
      {r.carre ? <rect x={cx - r.bReel / 2 * S} y={cx - r.bReel / 2 * S} width={r.bReel * S} height={r.bReel * S} fill="#9aa7b8" stroke="#334" />
        : <circle cx={cx} cy={cx} r={r.b / 2 * S} fill="#9aa7b8" stroke="#334" />}
      {r.pire.a && <circle cx={cx} cy={cx} r={(r.b / 2 + r.pire.a / 1000) * S} fill="none" stroke="#c60" strokeDasharray="5 3" />}
    </svg>
  );
}

export default function ModuleSemelleCirculaireBA() {
  const [b, setB] = useState("0.40"), [forme, setForme] = useState("rond"), [G, setG] = useState("800"), [Q, setQ] = useState("300");
  const [sig, setSig] = useState("300"), [h, setH] = useState("0.6"), [fck, setFck] = useState("25"), [c, setC] = useState("50"), [phi, setPhi] = useState("14");
  const refResultats = useRef(null), refDetail = useRef(null);
  const r = useMemo(() => calculerSemelleCirculaire({ b: +b, carre: forme === "carre", G: +G, Q: +Q, sigmaAdm: +sig, h: +h, fck: +fck, fyk: 500, c: +c, phi: +phi }),
    [b, forme, G, Q, sig, h, fck, c, phi]);

  useVue3D("ba-circulaire", { b, forme, h, Dsem: r?.D });
  return (
    <section id="ba-circulaire" className="panel active">
      <div className="card">
        <h2>1. Poteau, charges, sol</h2>
        <div className="grid">
          <Choix id="bsc-forme" label="Poteau" valeur={forme} onChange={setForme} options={[["rond", "Circulaire"], ["carre", "Carré"]]}
            aide="Poteau carré : diamètre de même aire 1,13·a." />
          <Champ id="bsc-b" label={forme === "carre" ? "Côté du poteau a (m)" : "Diamètre du poteau (m)"} valeur={b} onChange={setB} min="0.15" step="0.05" />
          <Champ id="bsc-G" label={<>Charge permanente N<sub>G</sub> (kN)</>} valeur={G} onChange={setG} min="0" step="10" />
          <Champ id="bsc-Q" label={<>Charge d'exploitation N<sub>Q</sub> (kN)</>} valeur={Q} onChange={setQ} min="0" step="10" />
          <Champ id="bsc-sig" label="Contrainte admissible du sol (kPa, ELS)" valeur={sig} onChange={setSig} min="20" step="10"
            aide="Ou capacité portante de calcul : voir le module Portance EC7." />
          <Champ id="bsc-h" label="Hauteur de la semelle h (m)" valeur={h} onChange={setH} min="0.2" step="0.05" />
          <Choix id="bsc-beton" label="Classe de béton" valeur={fck} onChange={setFck} options={CLASSES_BETON.map(v => [String(v.fck), v.nom])} />
          <Champ id="bsc-c" label="Enrobage (mm)" valeur={c} onChange={setC} min="30" step="5" />
          <Choix id="bsc-phi" label="Aciers (quadrillage)" valeur={phi} onChange={setPhi} options={DIAMETRES.filter(v => v >= 10 && v <= 25).map(v => [String(v), `HA${v}`])} />
        </div>
      </div>
      <div className="card" ref={refResultats}><h2>Résultats</h2>
        <div id="bsc-verdict"><Verdict erreur={r.erreur} ok={r.ok} tauxMax={r.tauxMax} /></div>
        {!r.erreur && (<>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 16, alignItems: "flex-start" }}>
            <div style={{ flex: "1 1 220px", maxWidth: 260 }}><Plan r={r} /></div>
            <div style={{ flex: "2 1 320px", overflowX: "auto" }}>
              <table id="bsc-arm"><thead><tr><th>Grandeur</th><th>Valeur</th></tr></thead><tbody>
                <tr><td>Diamètre de la semelle D</td><td className="num"><strong>{fmt(r.D, 2)} m</strong> (calcul : {fmt(r.Dcalc, 3)} m)</td></tr>
                <tr><td>Effort par direction T = N<sub>Ed</sub>(D − b)/(3π·d)</td><td className="num">{fmt(r.T, 1)} kN</td></tr>
                <tr><td>Aciers par direction (A<sub>s</sub> = {fmt(r.AsReq, 0)} mm²)</td><td className="num"><strong>{r.nb} HA{r.phi}</strong> dans chaque sens, espacement {fmt(r.s, 0)} mm</td></tr>
              </tbody></table>
            </div>
          </div>
          <TableVerifs id="bsc-res" verifs={r.verifs} />
        </>)}
        <div className="actions"><BoutonCopier refResultats={refResultats} refDetail={refDetail} desactive={!!r.erreur} /></div>
      </div>
      <div className="card"><h2>Détail des calculs</h2>
        <div id="bsc-detail" ref={refDetail}>{!r.erreur && (
          <div className="formula">
            D ≥ √(4·N<sub>ser</sub>/(π·(σ<sub>adm</sub> − 25h))) = {fmt(r.Dcalc, 3)} m ; q = {fmt(r.q, 1)} kPa ; d = h − c − φ = {fmt(r.dU, 0)} mm<br />
            Bielles : un élément de sol en (r, φ) est relié au poteau en r·b/D ; la poussée projetée sur x, intégrée sur le demi-disque, donne
            T = N<sub>Ed</sub>(D − b)/(3π·d) = {fmt(r.T, 2)} kN (N<sub>Ed</sub> = {fmt(r.Nu, 1)} kN) ; A<sub>s</sub> = T/f<sub>yd</sub> = {fmt(r.As, 0)} mm² ; minimum 0,13 % : {fmt(r.AsMin, 0)} mm²<br />
            {r.pire.vRd && <>Poinçonnement : contour le plus défavorable à a = {fmt(r.pire.a, 0)} mm ; V réduit = {fmt(r.pire.V, 1)} kN ; v<sub>Ed</sub> = {fmt(r.pire.vEd, 3)} MPa ≤ v<sub>Rd</sub> = v<sub>Rd,c</sub>·2d/a = {fmt(r.pire.vRd, 3)} MPa</>}
          </div>
        )}</div>
      </div>
      <div className="note">
        <strong>À vérifier :</strong> formule du tirant établie ici par intégration (nœud supérieur en r·b/D, analogue au b/4 de la
        semelle filante) et contrôlée numériquement dans les tests, mais pas confrontée à un programme de référence ; quadrillage
        orthogonal de même section dans les deux sens ; pas de moment ni d'effort horizontal ; minimum de 0,13 % indicatif ;
        ancrage des barres (crochets si nécessaire) non vérifié.
      </div>
    </section>
  );
}
