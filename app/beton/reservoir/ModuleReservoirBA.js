"use client";

// Module Réservoir cylindrique en béton armé (paroi sous pression hydrostatique). Calculs dans lib/ba/reservoir.js.
import { useMemo, useRef, useState } from "react";
import { useVue3D } from "../../vue3d-donnees.js";
import { calculerReservoir } from "../../../lib/ba/reservoir.js";
import { CLASSES_BETON } from "../../../lib/ba/materiaux.js";
import { fmt } from "../../../lib/format.js";
import { Verdict, BoutonCopier, Champ } from "../../calculs/commun/Resultats.js";
import { Choix, TableVerifs } from "../commun/Outils.js";

function Paroi({ r }) {
  const W = 300, H = 220, haut = 14, bas = H - 22, k = (bas - haut) / r.H, Nmax = r.bandes[0].N, larg = 150;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", maxWidth: 340 }} role="img" aria-label="Traction annulaire le long de la paroi">
      <rect x={40} y={haut} width={8} height={bas - haut} fill="#bbb" stroke="#555" />
      <line x1={30} y1={bas} x2={280} y2={bas} stroke="#555" />
      <polygon points={`48,${haut} ${48 + larg},${bas} 48,${bas}`} fill="rgba(31,111,235,0.15)" stroke="#1f6feb" />
      {r.bandes.map((b, i) => (
        <g key={i}>
          <line x1={48} y1={haut + b.zb * k} x2={48 + larg * b.N / Nmax} y2={haut + b.zb * k} stroke="#1f6feb" strokeDasharray="3 2" />
          <text x={56 + larg * b.N / Nmax} y={haut + b.zb * k - 2} fontSize="9">HA{r.phi}/{b.s}</text>
        </g>
      ))}
      <text x={48 + larg} y={bas + 14} fontSize="10" textAnchor="middle">N = {fmt(Nmax, 0)} kN/m</text>
      <text x={4} y={haut + 10} fontSize="10">eau</text>
    </svg>
  );
}

export default function ModuleReservoirBA() {
  const [R, setR] = useState("5.0"), [H, setH] = useState("5.0"), [t, setT] = useState("250"), [base, setBase] = useState("encastree");
  const [classe, setClasse] = useState("1"), [fck, setFck] = useState("30"), [c, setC] = useState("40"), [phi, setPhi] = useState("12"),
    [phiV, setPhiV] = useState("12"), [bande, setBande] = useState("1.0");
  const refResultats = useRef(null), refDetail = useRef(null);
  const r = useMemo(() => calculerReservoir({ R: +R, H: +H, t: +t, base, classe: +classe, fck: +fck, fyk: 500, c: +c, phi: +phi, phiV: +phiV, bande: +bande }),
    [R, H, t, base, classe, fck, c, phi, phiV, bande]);

  useVue3D("ba-reservoir", { R, H, t, base });
  return (
    <section id="ba-reservoir" className="panel active">
      <div className="card">
        <h2>1. Réservoir et matériaux</h2>
        <div className="grid">
          <Champ id="bre-R" label="Rayon intérieur R (m)" valeur={R} onChange={setR} min="0.5" step="0.1" />
          <Champ id="bre-H" label="Hauteur d'eau H (m)" valeur={H} onChange={setH} min="0.5" step="0.1" />
          <Champ id="bre-t" label="Épaisseur de la paroi t (mm)" valeur={t} onChange={setT} min="150" step="10" />
          <Choix id="bre-base" label="Liaison paroi – radier" valeur={base} onChange={setBase}
            options={[["encastree", "Encastrée (monolithique)"], ["libre", "Libre (glissante, joint)"]]} />
          <Choix id="bre-classe" label="Classe d'étanchéité (EN 1992-3 §7.3.1)" valeur={classe} onChange={setClasse}
            options={[["0", "Classe 0 : fuites admises (w ≤ 0,3 mm)"], ["1", "Classe 1 : fuites limitées (w selon hD/t)"]]} />
          <Choix id="bre-beton" label="Classe de béton" valeur={fck} onChange={setFck} options={CLASSES_BETON.filter(v => v.fck >= 25 && v.fck <= 50).map(v => [String(v.fck), v.nom])} />
          <Champ id="bre-c" label="Enrobage (mm)" valeur={c} onChange={setC} min="25" step="5" />
          <Choix id="bre-phi" label="Aciers horizontaux (cerces), chaque face" valeur={phi} onChange={setPhi} options={[10, 12, 14, 16, 20].map(v => [String(v), `HA${v}`])} />
          <Choix id="bre-phiv" label="Aciers verticaux" valeur={phiV} onChange={setPhiV} options={[10, 12, 14, 16, 20].map(v => [String(v), `HA${v}`])} />
          <Champ id="bre-bande" label="Hauteur des bandes de ferraillage (m)" valeur={bande} onChange={setBande} min="0.25" step="0.25" />
        </div>
      </div>
      <div className="card" ref={refResultats}><h2>Résultats</h2>
        <div id="bre-verdict"><Verdict erreur={r.erreur} ok={r.ok} tauxMax={r.tauxMax} /></div>
        {!r.erreur && (<>
          <div style={{ display: "flex", gap: 16, flexWrap: "wrap", alignItems: "flex-start" }}>
            <Paroi r={r} />
            <div style={{ overflowX: "auto", flex: 1 }}>
              <table id="bre-bandes"><thead><tr><th>Bande (profondeur)</th><th>N<sub>θ</sub> ELS (kN/m)</th><th>Cerces par face</th><th>σ<sub>s</sub> (MPa)</th><th>w<sub>k</sub> (mm)</th></tr></thead><tbody>
                {r.bandes.map((b, i) => (
                  <tr key={i}><td>{fmt(b.zh, 2)} à {fmt(b.zb, 2)} m</td><td className="num">{fmt(b.N, 0)}</td>
                    <td className="num"><strong>HA{r.phi} / {b.s} mm</strong></td><td className="num">{fmt(b.sigmaS, 0)}</td><td className="num">{fmt(b.wk, 3)}</td></tr>
                ))}
                {r.vertical && <tr><td>Aciers verticaux, face mouillée en pied</td><td className="num">M<sub>0</sub> = {fmt(r.vertical.M0, 1)} kN·m/m</td>
                  <td className="num"><strong>HA{r.phiV} / {r.vertical.sV} mm</strong></td><td colSpan={2}>sur une hauteur ≈ π/β = {fmt(r.vertical.longueur, 2)} m</td></tr>}
              </tbody></table>
            </div>
          </div>
          <TableVerifs id="bre-res" verifs={r.verifs} />
        </>)}
        <div className="actions"><BoutonCopier refResultats={refResultats} refDetail={refDetail} desactive={!!r.erreur} /></div>
      </div>
      <div className="card"><h2>Détail des calculs</h2>
        <div id="bre-detail" ref={refDetail}>{!r.erreur && (
          <div className="formula">
            Volume = π·R²·H = {fmt(r.volume, 0)} m³ ; traction annulaire N<sub>θ</sub>(z) = γ<sub>w</sub>·z·R (γ<sub>w</sub> = 10 kN/m³), maximale en pied : {fmt(r.bandes[0].N, 0)} kN/m<br />
            Ouverture limite : h<sub>D</sub>/t = {fmt(r.H * 1000 / r.t, 1)} → w<sub>lim</sub> = {fmt(r.wlim, 3)} mm ;
            minimum (§7.3.2, traction pure, k = {fmt(r.k, 2)}) : A<sub>s,min</sub> = k·f<sub>ctm</sub>·A<sub>ct</sub>/f<sub>yk</sub> = {fmt(r.AsMinTot, 0)} mm²/m (deux faces)<br />
            En pied : A<sub>ELU</sub> = γ<sub>F</sub>·N/(2f<sub>yd</sub>) = {fmt(r.bandes[0].AeluFace, 0)} mm²/m par face ; h<sub>c,eff</sub> = {fmt(r.bandes[0].hceff, 0)} mm ;
            ρ<sub>p,eff</sub> = {fmt(r.bandes[0].rho * 100, 2)} % ; s<sub>r,max</sub> = {fmt(r.bandes[0].srMax, 0)} mm ; ε<sub>sm</sub> − ε<sub>cm</sub> = {fmt(r.bandes[0].de * 1e3, 3)} ‰<br />
            {r.vertical && <>Base encastrée : β = [3(1 − ν²)/(R²t²)]<sup>1/4</sup> = {fmt(r.vertical.beta, 3)} m⁻¹ (βH = {fmt(r.vertical.betaH, 2)}) ;
              M<sub>0</sub> = (1 − 1/(βH))·γ<sub>w</sub>·R·H·t/√(12(1 − ν²)) = {fmt(r.vertical.M0, 2)} kN·m/m ; M<sub>Ed</sub> = {fmt(r.vertical.Mu, 2)} kN·m/m ;
              μ = {fmt(r.vertical.f.mu, 4)} ; A<sub>s</sub> = max({fmt(r.vertical.f.As, 0)} ; {fmt(r.vertical.AsMinV, 0)}) = {fmt(r.vertical.AsV, 0)} mm²/m</>}
          </div>
        )}</div>
      </div>
      <div className="note">
        <strong>À vérifier :</strong> réservoir circulaire posé au sol, eau seule (pas de poussée des terres ni de couverture) ;
        traction annulaire de la paroi libre en pied prise en enveloppe sur toute la hauteur (prudent près d'une base encastrée) ;
        moment d'encastrement par la théorie des coques longues (βH &gt; 3) ; effets thermiques, retrait gêné au jeune âge
        (EN 1992-3 annexe L/M), essais d'étanchéité et radier non traités ; classe 1 : w<sub>k1</sub> interpolé entre 0,2 et 0,05 mm (AN à confirmer).
      </div>
    </section>
  );
}
