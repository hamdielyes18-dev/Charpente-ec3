"use client";

// Module Section en Té. Calculs dans lib/ba/sectionTe.js.
import { useMemo, useRef, useState } from "react";
import { useVue3D } from "../../vue3d-donnees.js";
import { calculerSectionTe, SURFACES, L0 } from "../../../lib/ba/sectionTe.js";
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

const unite = (v, u) => (u === "" ? fmt(v, 3) : `${fmt(v, u === "MPa" ? 2 : 0)} ${u}`);

// Coupe de la section : table, âme, axe neutre (zone comprimée du diagramme rectangulaire)
function CoupeTe({ r }) {
  const W = 300, H = 200, S = Math.min((W - 40) / r.beff, (H - 40) / r.h);
  const x0 = (W - r.beff * S) / 2, y0 = 20, xw = (W - r.bw * S) / 2;
  const yc = r.fl.x ? 0.8 * r.fl.x * S : 0, neg = r.MEd < 0;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", maxWidth: 360 }} role="img" aria-label="Coupe de la section en Té">
      <path d={`M${x0},${y0} h${r.beff * S} v${r.hf * S} H${xw + r.bw * S} V${y0 + r.h * S} H${xw} V${y0 + r.hf * S} H${x0} Z`}
        fill="#eef2f7" stroke="#334" strokeWidth="1.5" />
      {yc > 0 && !neg && <rect x={yc <= r.hf * S ? x0 : x0} y={y0} width={r.beff * S} height={Math.min(yc, r.hf * S)} fill="#f4b183" opacity="0.7" />}
      {yc > r.hf * S && !neg && <rect x={xw} y={y0 + r.hf * S} width={r.bw * S} height={yc - r.hf * S} fill="#f4b183" opacity="0.7" />}
      {yc > 0 && neg && <rect x={xw} y={y0 + r.h * S - yc} width={r.bw * S} height={yc} fill="#f4b183" opacity="0.7" />}
      <circle cx={W / 2} cy={y0 + (neg ? r.h - r.d : r.d) * S} r="4" fill="#c00" />
      <text x={x0} y={14} fontSize="11">b<tspan fontSize="8" dy="2">eff</tspan><tspan dy="-2"> = {fmt(r.beff, 0)} mm</tspan></text>
      <text x={xw + r.bw * S + 6} y={y0 + r.h * S - 4} fontSize="11">b<tspan fontSize="8" dy="2">w</tspan><tspan dy="-2"> = {fmt(r.bw, 0)}</tspan></text>
      <text x={W / 2 + 8} y={y0 + (neg ? r.h - r.d : r.d) * S + 4} fontSize="10" fill="#c00">A<tspan fontSize="8" dy="2">s</tspan></text>
    </svg>
  );
}

export default function ModuleSectionTeBA() {
  const [bw, setBw] = useState("300"), [h, setH] = useState("700"), [hf, setHf] = useState("150");
  const [c, setC] = useState("30"), [phiT, setPhiT] = useState("8"), [phiL, setPhiL] = useState("20");
  const [mode, setMode] = useState("calcul"), [beff, setBeff] = useState("1500");
  const [b1, setB1] = useState("1500"), [b2, setB2] = useState("1500"), [typeL0, setTypeL0] = useState("iso"), [L, setL] = useState("8");
  const [fck, setFck] = useState("25"), [MEd, setMEd] = useState("650"), [VEd, setVEd] = useState("300");
  const [cot, setCot] = useState("2.5"), [cotf, setCotf] = useState("2");
  const [rep, setRep] = useState(false), [surface, setSurface] = useState("rugueuse"), [beta, setBeta] = useState("1");
  const [bi, setBi] = useState("300"), [sigman, setSigman] = useState("0"), [AsRep, setAsRep] = useState("0");
  const refResultats = useRef(null), refDetail = useRef(null);

  const dU = +h - +c - +phiT - +phiL / 2, d2 = +c + +phiT + +phiL / 2;
  const r = useMemo(() => calculerSectionTe({
    bw: +bw, h: +h, hf: +hf, d: dU, d2, fck: +fck, fyk: 500, MEd: +MEd, VEd: +VEd, cot: +cot, cotf: +cotf,
    ...(mode === "saisie" ? { beff: +beff } : { b1: +b1, b2: +b2, l0: L0[typeL0] * +L * 1000 }),
    reprise: rep ? { surface, beta: +beta, bi: +bi, sigman: +sigman, As: +AsRep } : null,
  }), [bw, h, hf, dU, d2, fck, MEd, VEd, cot, cotf, mode, beff, b1, b2, typeL0, L, rep, surface, beta, bi, sigman, AsRep]);

  const nBarres = r.erreur ? 0 : Math.max(2, Math.ceil(r.AsRetenu / aireBarres(1, +phiL) - 1e-9));
  const cm2m = v => `${fmt(v * 10, 2)} cm²/m`;

  useVue3D("ba-te", { bw, h, hf, beff: r?.beff ?? beff, L, phiL });
  return (
    <section id="ba-te" className="panel active">
      <div className="card">
        <h2>1. Géométrie de la section</h2>
        <div className="grid">
          <Champ id="bt-bw" label={<>Largeur de l'âme b<sub>w</sub> (mm)</>} valeur={bw} onChange={setBw} min="100" step="10" />
          <Champ id="bt-h" label="Hauteur totale h (mm)" valeur={h} onChange={setH} min="150" step="10" />
          <Champ id="bt-hf" label={<>Épaisseur de la table h<sub>f</sub> (mm)</>} valeur={hf} onChange={setHf} min="40" step="10" />
          <Champ id="bt-c" label="Enrobage nominal des cadres (mm)" valeur={c} onChange={setC} min="10" step="5" />
          <Choix id="bt-phil" label="Diamètre des aciers longitudinaux" valeur={phiL} onChange={setPhiL} options={DIAMETRES.map(v => [String(v), `HA${v}`])} />
          <Choix id="bt-phit" label="Diamètre des cadres" valeur={phiT} onChange={setPhiT} options={[6, 8, 10, 12].map(v => [String(v), `HA${v}`])} />
        </div>
        <div className="hint">Hauteur utile d = h − c − φ<sub>t</sub> − φ<sub>l</sub>/2 = {fmt(dU, 0)} mm (un lit d'aciers).</div>
      </div>

      <div className="card">
        <h2>2. Largeur participante de la table (§5.3.2.1)</h2>
        <div className="grid">
          <Choix id="bt-mode" label={<>Largeur b<sub>eff</sub></>} valeur={mode} onChange={setMode}
            options={[["calcul", "Calculée (5.7)"], ["saisie", "Saisie"]]} />
          {mode === "saisie"
            ? <Champ id="bt-beff" label={<>b<sub>eff</sub> (mm)</>} valeur={beff} onChange={setBeff} min="100" step="10" />
            : <>
              <Champ id="bt-b1" label={<>Demi-distance libre b<sub>1</sub> (mm)</>} valeur={b1} onChange={setB1} min="0" step="10"
                aide="Moitié de la distance entre nus d'âmes voisines (ou débord réel)." />
              <Champ id="bt-b2" label={<>Demi-distance libre b<sub>2</sub> (mm)</>} valeur={b2} onChange={setB2} min="0" step="10" />
              <Choix id="bt-l0" label={<>Distance l<sub>0</sub> entre points de moment nul</>} valeur={typeL0} onChange={setTypeL0}
                options={[["iso", "Travée isostatique : l₀ = L"], ["rive", "Travée de rive continue : l₀ = 0,85 L"], ["inter", "Travée intermédiaire : l₀ = 0,70 L"]]} />
              <Champ id="bt-L" label="Portée L (m)" valeur={L} onChange={setL} min="0.5" step="0.1" />
            </>}
        </div>
        {!r.erreur && !r.saisie && <div className="hint">b<sub>eff,1</sub> = {fmt(r.beff1, 0)} mm ; b<sub>eff,2</sub> = {fmt(r.beff2, 0)} mm ;
          b<sub>eff</sub> = {fmt(r.beff, 0)} mm</div>}
      </div>

      <div className="card">
        <h2>3. Matériaux et sollicitations ELU</h2>
        <div className="grid">
          <Choix id="bt-beton" label="Classe de béton" valeur={fck} onChange={setFck} options={CLASSES_BETON.map(v => [String(v.fck), v.nom])} />
          <Champ id="bt-M" label={<>Moment M<sub>Ed</sub> (kN·m)</>} valeur={MEd} onChange={setMEd} step="10"
            aide="Positif : table comprimée (travée) ; négatif : table tendue (appui)." />
          <Champ id="bt-V" label={<>Effort tranchant V<sub>Ed</sub> (kN)</>} valeur={VEd} onChange={setVEd} min="0" step="10" />
          <Champ id="bt-cot" label="cot θ des bielles de l'âme (1 à 2,5)" valeur={cot} onChange={setCot} min="1" max="2.5" step="0.1" />
          <Champ id="bt-cotf" label={<>cot θ<sub>f</sub> dans la table</>} valeur={cotf} onChange={setCotf} min="1" max="2" step="0.05"
            aide="1 à 2 si la table est comprimée ; 1 à 1,25 si elle est tendue (borné automatiquement)." />
        </div>
        <label className="case"><input id="bt-rep" type="checkbox" checked={rep} onChange={e => setRep(e.target.checked)} />
          {" "}<span>Vérifier une reprise de bétonnage (§6.2.5), par exemple entre une poutre préfabriquée et sa dalle coulée en place</span></label>
        {rep && (
          <div className="grid">
            <Choix id="bt-surf" label="État de surface" valeur={surface} onChange={setSurface} options={Object.entries(SURFACES).map(([k, v]) => [k, v.nom])} />
            <Champ id="bt-beta" label="β (part de l'effort de membrure dans le béton rapporté)" valeur={beta} onChange={setBeta} min="0" max="1" step="0.05" />
            <Champ id="bt-bi" label={<>Largeur de l'interface b<sub>i</sub> (mm)</>} valeur={bi} onChange={setBi} min="50" step="10" />
            <Champ id="bt-sn" label={<>Contrainte normale σ<sub>n</sub> (MPa, compression &gt; 0)</>} valeur={sigman} onChange={setSigman} step="0.05" />
            <Champ id="bt-asr" label="Aciers traversant la reprise (mm²/m²)" valeur={AsRep} onChange={setAsRep} min="0" step="50"
              aide="Aire par mètre carré d'interface (par exemple cadres de l'âme : A_sw/s ÷ b_i)." />
          </div>
        )}
      </div>

      <div className="card" ref={refResultats}><h2>Résultats</h2>
        <div id="bt-verdict"><Verdict erreur={r.erreur} ok={r.ok} tauxMax={r.tauxMax} /></div>
        {!r.erreur && (<>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 16, alignItems: "flex-start" }}>
            <div style={{ flex: "1 1 280px", maxWidth: 400 }}><CoupeTe r={r} /></div>
            <div style={{ flex: "2 1 360px", overflowX: "auto" }}>
              <table id="bt-arm">
                <thead><tr><th>Armatures</th><th>Valeur</th></tr></thead>
                <tbody>
                  <tr><td>Aciers tendus A<sub>s</sub> ({r.MEd >= 0 ? "inférieurs" : "supérieurs, à répartir dans la table"})</td>
                    <td className="num"><strong>{fmt(r.AsRetenu, 0)} mm²</strong> → {nBarres} HA{phiL} ({fmt(aireBarres(nBarres, +phiL), 0)} mm²)</td></tr>
                  {r.fl.As2 > 0 && <tr><td>Aciers comprimés A<sub>s2</sub></td><td className="num">{fmt(r.fl.As2, 0)} mm²</td></tr>}
                  <tr><td>Cadres A<sub>sw</sub>/s {r.ame.sansCalcul ? "(V_Ed ≤ V_Rd,c : minimum)" : ""}</td><td className="num"><strong>{cm2m(r.ame.AswS)}</strong> ; s ≤ {fmt(r.ame.sMax, 0)} mm</td></tr>
                  <tr><td>Coutures de la table A<sub>sf</sub>/s<sub>f</sub></td>
                    <td className="num"><strong>{r.jonction.AsfSf > 0 ? cm2m(r.jonction.AsfSf) : "aucune (v_Ed ≤ k·f_ctd)"}</strong></td></tr>
                  {r.reprise && <tr><td>Aciers de couture de la reprise</td><td className="num"><strong>{fmt(r.reprise.AsReq, 0)} mm²/m²</strong></td></tr>}
                </tbody>
              </table>
            </div>
          </div>
          <div style={{ overflowX: "auto" }}>
            <table id="bt-res">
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
        <div id="bt-detail" ref={refDetail}>{!r.erreur && (
          <div className="formula">
            f<sub>cd</sub> = {fmt(r.bet.fcd, 2)} MPa ; f<sub>ctd</sub> = 0,7·f<sub>ctm</sub>/γ<sub>c</sub> = {fmt(r.fctd, 3)} MPa ; f<sub>yd</sub> = {fmt(r.ac.fyd, 1)} MPa ;
            ν = 0,6(1 − f<sub>ck</sub>/250) = {fmt(r.nu, 3)}<br />
            {r.fl.cas === "table" && <>M<sub>Tu</sub> = b<sub>eff</sub>·h<sub>f</sub>·f<sub>cd</sub>·(d − h<sub>f</sub>/2) = {fmt(r.MTu, 1)} kN·m ≥ M<sub>Ed</sub> : axe neutre dans la table,
              section rectangulaire b<sub>eff</sub> ; μ = {fmt(r.fl.mu, 4)} ; α = {fmt(r.fl.alpha, 4)} ; z = {fmt(r.fl.z, 1)} mm ; A<sub>s</sub> = M<sub>Ed</sub>/(z·f<sub>yd</sub>) = {fmt(r.As, 0)} mm²<br /></>}
            {r.fl.cas === "te" && <>M<sub>Tu</sub> = {fmt(r.MTu, 1)} kN·m &lt; M<sub>Ed</sub> : axe neutre dans l'âme. Débords : F<sub>1</sub> = (b<sub>eff</sub> − b<sub>w</sub>)·h<sub>f</sub>·f<sub>cd</sub> = {fmt(r.fl.F1 / 1e3, 1)} kN ;
              M<sub>1</sub> = F<sub>1</sub>(d − h<sub>f</sub>/2) = {fmt(r.fl.M1 / 1e6, 1)} kN·m ; âme : M<sub>2</sub> = {fmt(r.fl.M2 / 1e6, 1)} kN·m, μ = {fmt(r.fl.mu, 4)}, α = {fmt(r.fl.alpha, 4)} ;
              A<sub>s</sub> = F<sub>1</sub>/f<sub>yd</sub> + M<sub>2</sub>/(z<sub>w</sub>·f<sub>yd</sub>) = {fmt(r.As, 0)} mm²<br /></>}
            {r.fl.cas === "negatif" && <>Moment négatif : section rectangulaire b<sub>w</sub> × h ; μ = {fmt(r.fl.mu, 4)} ; α = {fmt(r.fl.alpha, 4)} ; A<sub>s</sub> = {fmt(r.As, 0)} mm²<br /></>}
            A<sub>s,min</sub> = max(0,26·f<sub>ctm</sub>/f<sub>yk</sub> ; 0,0013)·b<sub>t</sub>·d = {fmt(r.AsMin, 0)} mm² (b<sub>t</sub> = {fmt(r.bt, 0)} mm) ; A<sub>s,max</sub> = 0,04·A<sub>c</sub> = {fmt(r.AsMax, 0)} mm²<br />
            Âme : z = 0,9d = {fmt(r.ame.z, 0)} mm ; V<sub>Rd,c</sub> = {fmt(r.ame.VRdc, 1)} kN (ρ<sub>l</sub> = {fmt(r.ame.rhoL * 100, 2)} %) ;
            V<sub>Rd,max</sub> = b<sub>w</sub>·z·ν·f<sub>cd</sub>/(cot θ + tan θ) = {fmt(r.ame.VRdMax, 1)} kN (cot θ = {fmt(r.ame.cot, 2)}) ;
            A<sub>sw</sub>/s = V<sub>Ed</sub>/(z·f<sub>yd</sub>·cot θ) = {cm2m(r.ame.AswSCalc)} ≥ ρ<sub>w,min</sub>·b<sub>w</sub> = {cm2m(r.ame.rhoWmin * r.bw)}<br />
            Table : part d'un débord {fmt(r.jonction.part * 100, 1)} % ; ΔF<sub>d</sub>/Δx = (V<sub>Ed</sub>/z) × part = {fmt(r.jonction.dFdx, 1)} N/mm ;
            v<sub>Ed</sub> = ΔF<sub>d</sub>/(h<sub>f</sub>·Δx) = {fmt(r.jonction.vEd, 3)} MPa (seuil k·f<sub>ctd</sub> = {fmt(r.jonction.seuil, 3)} MPa) ;
            cot θ<sub>f</sub> = {fmt(r.jonction.cotf, 2)} ; A<sub>sf</sub>/s<sub>f</sub> = v<sub>Ed</sub>·h<sub>f</sub>/(f<sub>yd</sub>·cot θ<sub>f</sub>) = {cm2m(r.jonction.AsfSf)} ;
            ν·f<sub>cd</sub>·sin θ<sub>f</sub>·cos θ<sub>f</sub> = {fmt(r.jonction.vMax, 2)} MPa
            {r.reprise && <><br />Reprise : v<sub>Edi</sub> = β·V<sub>Ed</sub>/(z·b<sub>i</sub>) = {fmt(r.reprise.vEdi, 3)} MPa ; c = {fmt(r.reprise.c, 3)}, μ = {fmt(r.reprise.mu, 1)} ;
              c·f<sub>ctd</sub> + μ·σ<sub>n</sub> = {fmt(r.reprise.v0, 3)} MPa ; ρ<sub>req</sub> = (v<sub>Edi</sub> − c·f<sub>ctd</sub> − μσ<sub>n</sub>)/(f<sub>yd</sub>(μ sin α + cos α)) = {fmt(r.reprise.rhoReq * 100, 3)} % ;
              v<sub>Rdi</sub> = {fmt(r.reprise.vRdi, 3)} MPa ≤ 0,5·ν·f<sub>cd</sub> = {fmt(r.reprise.vMax, 2)} MPa</>}
          </div>
        )}</div>
      </div>

      <div className="note">
        <strong>À vérifier :</strong> ΔF<sub>d</sub>/Δx est pris égal à V<sub>Ed</sub>/z multiplié par la part de l'effort de membrure reprise par
        le plus grand débord (dérivée locale, côté sécurité près des appuis) ; l'EC2 autorise une moyenne sur Δx ≤ la moitié de la distance entre
        moment nul et moment maximal. Coefficient k = 0,4 (valeur recommandée) ; cumul avec la flexion transversale de la table (§6.2.4(5)) non vérifié.
        Surface « très lisse » : c = 0,025 (bas de la plage 0,025 à 0,10). Moment négatif : A<sub>s,min</sub> calculé avec b<sub>eff</sub> (prudent).
        La hauteur utile suppose un seul lit : vérifiez que les barres tiennent dans l'âme. Flèche, fissuration et ancrages non traités ici (voir le module Poutre pour une section rectangulaire).
      </div>
    </section>
  );
}
