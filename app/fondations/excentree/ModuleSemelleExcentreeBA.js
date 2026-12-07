"use client";

// Module Semelle excentrée avec longrine de redressement. Calculs dans lib/ba/semelleExcentree.js.
import { useMemo, useRef, useState } from "react";
import { useVue3D } from "../../vue3d-donnees.js";
import { calculerSemelleExcentree } from "../../../lib/ba/semelleExcentree.js";
import { CLASSES_BETON, DIAMETRES } from "../../../lib/ba/materiaux.js";
import { fmt } from "../../../lib/format.js";
import { Verdict, BoutonCopier, Champ } from "../../calculs/commun/Resultats.js";
import { Choix, TableVerifs } from "../../beton/commun/Outils.js";

function Schema({ r }) {
  const W = 460, H = 170, S = 400 / (r.L + r.A1 / 2 + 0.6), x1 = 30, yb = 110;
  const x2 = x1 + (r.a1 / 2 + r.L) * S;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", maxWidth: 480 }} role="img" aria-label="Élévation de la semelle excentrée et de la longrine">
      <line x1={x1 - 10} y1={20} x2={x1 - 10} y2={H - 10} stroke="#a33" strokeDasharray="6 4" />
      <text x={x1 - 6} y={30} fontSize="10" fill="#a33">limite</text>
      <rect x={x1} y={yb} width={r.A1 * S} height={r.h1 * S} fill="#eef2f7" stroke="#334" />
      <rect x={x2 - 0.5 * S} y={yb} width={1.0 * S} height={r.h1 * S} fill="#f5f7fa" stroke="#99a" strokeDasharray="4 3" />
      <rect x={x1} y={yb - r.hl / 1000 * S} width={x2 - x1 + 0.15 * S} height={r.hl / 1000 * S} fill="#cfd8e3" stroke="#334" />
      <rect x={x1} y={30} width={r.a1 * S} height={yb - 30 - r.hl / 1000 * S} fill="#9aa7b8" />
      <rect x={x2 - 0.15 * S} y={30} width={0.3 * S} height={yb - 30 - r.hl / 1000 * S} fill="#9aa7b8" />
      <line x1={x1 + r.A1 * S / 2} y1={yb + r.h1 * S + 22} x2={x1 + r.A1 * S / 2} y2={yb + r.h1 * S + 4} stroke="#06c" strokeWidth="2" markerEnd="url(#bse-fl)" />
      <text x={x1 + r.A1 * S / 2 + 4} y={yb + r.h1 * S + 20} fontSize="10" fill="#06c">R1 = {fmt(r.ser.R1, 0)} kN (ELS)</text>
      <text x={(x1 + x2) / 2} y={yb - r.hl / 1000 * S - 6} fontSize="10" textAnchor="middle">longrine, L = {fmt(r.L, 2)} m ; e = {fmt(r.e, 3)} m</text>
      <defs><marker id="bse-fl" markerWidth="8" markerHeight="8" refX="4" refY="7" orient="auto"><path d="M0,0 L8,0 L4,8 Z" fill="#06c" transform="rotate(180 4 4)" /></marker></defs>
    </svg>
  );
}

export default function ModuleSemelleExcentreeBA() {
  const [N1G, setN1G] = useState("400"), [N1Q, setN1Q] = useState("150"), [N2G, setN2G] = useState("600");
  const [a1, setA1] = useState("0.30"), [b1, setB1] = useState("0.30"), [L, setL] = useState("5.0");
  const [sigmaAdm, setSig] = useState("250"), [B1, setBB1] = useState("1.6"), [h1, setH1] = useState("0.5");
  const [bl, setBl] = useState("400"), [hl, setHl] = useState("900"), [fck, setFck] = useState("25"), [c, setC] = useState("35");
  const [phi, setPhi] = useState("20"), [phiT, setPhiT] = useState("8"), [phiS, setPhiS] = useState("12");
  const refResultats = useRef(null), refDetail = useRef(null);
  const r = useMemo(() => calculerSemelleExcentree({ N1G: +N1G, N1Q: +N1Q, N2G: +N2G, a1: +a1, b1: +b1, L: +L, sigmaAdm: +sigmaAdm, B1: +B1,
    h1: +h1, bl: +bl, hl: +hl, fck: +fck, fyk: 500, c: +c, phi: +phi, phiT: +phiT, phiS: +phiS }),
  [N1G, N1Q, N2G, a1, b1, L, sigmaAdm, B1, h1, bl, hl, fck, c, phi, phiT, phiS]);
  const diam = DIAMETRES.filter(v => v >= 8 && v <= 25).map(v => [String(v), `HA${v}`]);

  useVue3D("ba-excentree", { a1, b1, L, B1, h1, bl, hl });
  return (
    <section id="ba-excentree" className="panel active">
      <div className="card">
        <h2>1. Poteaux, sol et semelle de rive</h2>
        <div className="grid">
          <Champ id="bse-N1G" label={<>Poteau de rive : N<sub>G</sub> (kN)</>} valeur={N1G} onChange={setN1G} min="0" step="10" />
          <Champ id="bse-N1Q" label={<>Poteau de rive : N<sub>Q</sub> (kN)</>} valeur={N1Q} onChange={setN1Q} min="0" step="10" />
          <Champ id="bse-N2G" label={<>Poteau intérieur : N<sub>G</sub> (kN)</>} valeur={N2G} onChange={setN2G} min="0" step="10" aide="Sert à vérifier que le poteau intérieur n'est pas soulevé." />
          <Champ id="bse-a1" label="Poteau de rive a1 (m, le long de la longrine)" valeur={a1} onChange={setA1} min="0.1" step="0.05" />
          <Champ id="bse-b1" label="Poteau de rive b1 (m)" valeur={b1} onChange={setB1} min="0.1" step="0.05" />
          <Champ id="bse-L" label="Entraxe des poteaux L (m)" valeur={L} onChange={setL} min="1" step="0.1" />
          <Champ id="bse-sig" label="Contrainte admissible du sol (kPa, ELS)" valeur={sigmaAdm} onChange={setSig} min="20" step="10" />
          <Champ id="bse-B1" label="Largeur imposée de la semelle B1 (m)" valeur={B1} onChange={setBB1} min="0.3" step="0.05" />
          <Champ id="bse-h1" label="Hauteur de la semelle h1 (m)" valeur={h1} onChange={setH1} min="0.2" step="0.05" />
        </div>
      </div>
      <div className="card">
        <h2>2. Longrine et matériaux</h2>
        <div className="grid">
          <Champ id="bse-bl" label="Longrine : largeur (mm)" valeur={bl} onChange={setBl} min="150" step="10" />
          <Champ id="bse-hl" label="Longrine : hauteur (mm)" valeur={hl} onChange={setHl} min="200" step="50" />
          <Choix id="bse-beton" label="Classe de béton" valeur={fck} onChange={setFck} options={CLASSES_BETON.map(v => [String(v.fck), v.nom])} />
          <Champ id="bse-c" label="Enrobage (mm)" valeur={c} onChange={setC} min="20" step="5" />
          <Choix id="bse-phi" label="Aciers de la longrine" valeur={phi} onChange={setPhi} options={diam} />
          <Choix id="bse-phit" label="Cadres (2 brins)" valeur={phiT} onChange={setPhiT} options={[6, 8, 10, 12].map(v => [String(v), `HA${v}`])} />
          <Choix id="bse-phis" label="Aciers de la semelle" valeur={phiS} onChange={setPhiS} options={diam} />
        </div>
      </div>
      <div className="card" ref={refResultats}><h2>Résultats</h2>
        <div id="bse-verdict"><Verdict erreur={r.erreur} ok={r.ok} tauxMax={r.tauxMax} /></div>
        {!r.erreur && (<>
          <Schema r={r} />
          <div style={{ overflowX: "auto" }}>
            <table id="bse-arm"><thead><tr><th>Élément</th><th>Résultat</th></tr></thead><tbody>
              <tr><td>Semelle de rive A1 × B1 × h1</td><td className="num"><strong>{fmt(r.A1, 2)} × {fmt(r.B1, 2)} × {fmt(r.h1, 2)} m</strong> (e = {fmt(r.e, 3)} m)</td></tr>
              <tr><td>Réaction sous la semelle R1 ; soulagement du poteau intérieur ΔN (ELU)</td><td className="num">{fmt(r.elu.R1, 1)} kN ; {fmt(r.elu.dN, 1)} kN</td></tr>
              <tr><td>Longrine : aciers supérieurs (M<sub>Ed</sub> = {fmt(r.MEd, 1)} kN·m)</td><td className="num"><strong>{r.nb} HA{r.phi}</strong> ({fmt(r.AsReq, 0)} mm² requis)</td></tr>
              <tr><td>Longrine : cadres (V<sub>Ed</sub> = {fmt(r.VEd, 1)} kN)</td><td className="num"><strong>HA{r.phiT} tous les {r.s} mm</strong></td></tr>
              <tr><td>Semelle : aciers transversaux (sens B1)</td><td className="num"><strong>HA{r.phiS} tous les {r.sS} mm</strong> ({fmt(r.AsSm, 0)} mm²/m)</td></tr>
            </tbody></table>
          </div>
          <TableVerifs id="bse-res" verifs={r.verifs} />
        </>)}
        <div className="actions"><BoutonCopier refResultats={refResultats} refDetail={refDetail} desactive={!!r.erreur} /></div>
      </div>
      <div className="card"><h2>Détail des calculs</h2>
        <div id="bse-detail" ref={refDetail}>{!r.erreur && (
          <div className="formula">
            e = (A1 − a1)/2 = {fmt(r.e, 3)} m ; R1 = N1·L/(L − e) ; ΔN = N1·e/(L − e)<br />
            ELS : N1 = {fmt(r.Nser, 1)} kN → R1 = {fmt(r.ser.R1, 1)} kN ; poids de la semelle {fmt(r.Pp, 1)} kN ; q = (R1 + P)/(A1·B1) = {fmt(r.q, 1)} kPa<br />
            ELU : N1 = {fmt(r.Nu, 1)} kN → R1 = {fmt(r.elu.R1, 1)} kN ; ΔN = {fmt(r.elu.dN, 1)} kN ; M<sub>Ed</sub> = N1·e = {fmt(r.MEd, 2)} kN·m<br />
            Longrine : d = {fmt(r.dl, 0)} mm ; μ = {fmt(r.f.mu, 4)} ; A<sub>s</sub> = {fmt(r.f.As, 0)} mm² (min {fmt(r.AsMin, 0)}) ; cot θ = {fmt(r.cot, 2)} ; V<sub>Rd,s</sub> = {fmt(r.VRds, 1)} kN<br />
            Semelle : d = {fmt(r.ds, 0)} mm ; A<sub>s</sub> = R1·(B1 − b1)/(8·d·f<sub>yd</sub>) = {fmt(r.AsS, 0)} mm² sur A1
          </div>
        )}</div>
      </div>
      <div className="note">
        <strong>À vérifier :</strong> longrine supposée infiniment rigide et sol uniforme sous la semelle de rive (démarche usuelle) ;
        non-soulèvement vérifié avec N<sub>2,G</sub> seul (prudent) ; semelle du poteau intérieur à dimensionner avec N<sub>2</sub> − ΔN
        (ΔN pris favorable seulement s'il est permanent) dans le module Fondations ; ancrage des aciers supérieurs de la longrine
        dans la semelle de rive et aciers longitudinaux de la semelle non traités.
      </div>
    </section>
  );
}
