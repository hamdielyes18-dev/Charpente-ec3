"use client";

// Module Ancrages et recouvrements. Calculs dans lib/ba/ancrage.js.
import { useMemo, useRef, useState } from "react";
import { useVue3D } from "../../vue3d-donnees.js";
import { calculerAncrage } from "../../../lib/ba/ancrage.js";
import { CLASSES_BETON, DIAMETRES } from "../../../lib/ba/materiaux.js";
import { fmt } from "../../../lib/format.js";
import { BoutonCopier, Champ } from "../../calculs/commun/Resultats.js";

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

const mm = v => `${fmt(v, 0)} mm`;

export default function ModuleAncrageBA() {
  const [phi, setPhi] = useState("16"), [fck, setFck] = useState("25"), [bonne, setBonne] = useState("1");
  const [traction, setTraction] = useState("1"), [forme, setForme] = useState("droite");
  const [sigmaMode, setSigmaMode] = useState("fyd"), [sigma, setSigma] = useState("300");
  const [a, setA] = useState("75"), [c, setC] = useState("30"), [c1, setC1] = useState("30");
  const [K, setK] = useState("0"), [nT, setNT] = useState("0"), [phiT, setPhiT] = useState("8"), [element, setElement] = useState("poutre");
  const [soudee, setSoudee] = useState(false), [p, setP] = useState("0"), [rho1, setRho1] = useState("100");
  const refResultats = useRef(null), refDetail = useRef(null);

  const r = useMemo(() => {
    const As = Math.PI * (+phi) ** 2 / 4;
    return calculerAncrage({
      phi: +phi, fck: +fck, fyk: 500, bonne: bonne === "1", traction: traction === "1", forme,
      sigma: sigmaMode === "fyd" ? null : +sigma, a: +a, c: +c, c1: +c1,
      K: +K, sumAst: +nT * Math.PI * (+phiT) ** 2 / 4, sumAstMin: element === "poutre" ? 0.25 * As : 0,
      soudee, p: +p, rho1: +rho1,
    });
  }, [phi, fck, bonne, traction, forme, sigmaMode, sigma, a, c, c1, K, nT, phiT, element, soudee, p, rho1]);

  const diam = DIAMETRES.map(v => [String(v), `HA${v}`]);
  const T = traction === "1";

  useVue3D("ba-ancrage", { phi, forme, lbd: r?.lbd });
  return (
    <section id="ba-ancrage" className="panel active">
      <div className="card">
        <h2>1. Barre, béton et conditions d'ancrage</h2>
        <div className="grid">
          <Choix id="ban-phi" label="Diamètre de la barre" valeur={phi} onChange={setPhi} options={diam} />
          <Choix id="ban-beton" label="Classe de béton" valeur={fck} onChange={setFck} options={CLASSES_BETON.map(v => [String(v.fck), v.nom])} />
          <Choix id="ban-adh" label="Conditions d'adhérence" valeur={bonne} onChange={setBonne}
            options={[["1", "Bonnes (η1 = 1)"], ["0", "Médiocres (η1 = 0,7)"]]}
            aide="Médiocres : barres horizontales en partie haute d'un élément de plus de 250 mm coulé en une fois (§8.4.2)." />
          <Choix id="ban-sens" label="Sollicitation" valeur={traction} onChange={setTraction} options={[["1", "Barre tendue"], ["0", "Barre comprimée"]]} />
          <Choix id="ban-forme" label="Forme de l'ancrage" valeur={forme} onChange={setForme}
            options={[["droite", "Barre droite"], ["courbe", "Crochet, coude ou boucle"]]} />
          <Choix id="ban-sig" label={<>Contrainte σ<sub>sd</sub> à ancrer</>} valeur={sigmaMode} onChange={setSigmaMode}
            options={[["fyd", "fyd = 435 MPa (barre pleinement sollicitée)"], ["saisie", "Contrainte saisie"]]}
            aide={<>σ<sub>sd</sub> = f<sub>yd</sub>·A<sub>s,req</sub>/A<sub>s,prov</sub> si la section est surabondante.</>} />
          {sigmaMode === "saisie" && <Champ id="ban-sigma" label={<>σ<sub>sd</sub> (MPa)</>} valeur={sigma} onChange={setSigma} min="1" max="435" step="5" />}
          <Champ id="ban-a" label="Espacement libre a entre barres (mm)" valeur={a} onChange={setA} min="0" step="5" />
          <Champ id="ban-c" label="Enrobage c, dessus ou dessous (mm)" valeur={c} onChange={setC} min="0" step="5" />
          <Champ id="ban-c1" label="Enrobage latéral c₁ (mm)" valeur={c1} onChange={setC1} min="0" step="5" />
        </div>
        <h3 style={{ fontSize: ".95rem", margin: "14px 0 6px" }}>Confinement</h3>
        <div className="grid">
          <Choix id="ban-K" label="Position des armatures transversales (K)" valeur={K} onChange={setK}
            options={[["0", "Aucune prise en compte (K = 0)"], ["0.05", "Barre transversale contre la barre (K = 0,05)"], ["0.1", "Barre dans l'angle d'un cadre (K = 0,1)"]]}
            aide="Figure 8.4 de l'EC2." />
          <Champ id="ban-nT" label={<>Nombre de barres transversales sur l<sub>bd</sub></>} valeur={nT} onChange={setNT} min="0" step="1" />
          <Choix id="ban-phiT" label="Diamètre des barres transversales" valeur={phiT} onChange={setPhiT} options={diam} />
          <Choix id="ban-elem" label="Élément" valeur={element} onChange={setElement}
            options={[["poutre", "Poutre (ΣAst,min = 0,25 As)"], ["dalle", "Dalle (ΣAst,min = 0)"]]} />
          <Champ id="ban-p" label="Pression transversale p (MPa, compression)" valeur={p} onChange={setP} min="0" step="0.5"
            aide="Compression perpendiculaire au plan de fendage (ex. réaction d'appui) ; α5 = 1 − 0,04p." />
          <Champ id="ban-rho" label="Barres recouvertes dans une même section ρ1 (%)" valeur={rho1} onChange={setRho1} min="0" max="100" step="5"
            aide="Pour le recouvrement : α6 = √(ρ1/25), entre 1 et 1,5." />
        </div>
        <div style={{ marginTop: 10, fontSize: ".88rem" }}>
          <label className="case"><input id="ban-soudee" type="checkbox" checked={soudee} onChange={e => setSoudee(e.target.checked)} /> <span>Barre transversale soudée sur la longueur d'ancrage (α4 = 0,7)</span></label>
        </div>
      </div>

      <div className="card" ref={refResultats}>
        <h2>2. Résultats</h2>
        {r.erreur
          ? <div className="verdict ko"><span>✖</span><div>{r.erreur}</div></div>
          : <div className="verdict ok" id="ban-verdict"><span>↔</span><div>
            Ancrage l<sub>bd</sub> = {mm(Math.ceil(r.lbd / 5) * 5)} ; recouvrement l<sub>0</sub> = {mm(Math.ceil(r.l0 / 5) * 5)}
            <small>soit {fmt(r.lbd / r.phi, 1)}φ et {fmt(r.l0 / r.phi, 1)}φ (valeurs arrondies aux 5 mm supérieurs)</small></div></div>}
        {!r.erreur && (
          <div style={{ overflowX: "auto" }}>
            <table id="ban-res">
              <thead><tr><th>Grandeur</th><th>Valeur</th><th>Référence</th></tr></thead>
              <tbody>
                <tr><td>Longueur de référence l<sub>b,rqd</sub> = (φ/4)·σ<sub>sd</sub>/f<sub>bd</sub></td><td className="num">{mm(r.lbrqd)}</td><td>§8.4.3 (8.3)</td></tr>
                <tr><td>Ancrage l<sub>bd</sub> (minimum l<sub>b,min</sub> = {mm(r.lbmin)})</td><td className="num"><strong>{mm(r.lbd)}</strong></td><td>§8.4.4 (8.4)</td></tr>
                {r.lbEq && <tr><td>Longueur équivalente simplifiée l<sub>b,eq</sub> = α1·l<sub>b,rqd</sub> (crochet)</td><td className="num">{mm(r.lbEq)}</td><td>§8.4.4(2)</td></tr>}
                <tr><td>Recouvrement l<sub>0</sub> (minimum l<sub>0,min</sub> = {mm(r.l0min)})</td><td className="num"><strong>{mm(r.l0)}</strong></td><td>§8.7.3 (8.10)</td></tr>
                {r.forme === "courbe" && <tr><td>Mandrin de cintrage φ<sub>m</sub> (minimum {mm(r.phimMin)} ; non-écrasement {mm(r.phimEcrasement)})</td>
                  <td className="num"><strong>{mm(r.phimReq)}</strong></td><td>tableau 8.1N, (8.1)</td></tr>}
              </tbody>
            </table>
          </div>
        )}
        <div className="actions"><BoutonCopier refResultats={refResultats} refDetail={refDetail} desactive={!!r.erreur} /></div>
      </div>

      <div className="card"><h2>Détail des calculs</h2>
        <div id="ban-detail" ref={refDetail}>{!r.erreur && (
          <div className="formula">
            f<sub>ctd</sub> = α<sub>ct</sub>·0,7·f<sub>ctm</sub>/γ<sub>c</sub> = {fmt(r.fctd, 3)} MPa ; η1 = {fmt(r.eta1, 2)} ; η2 = {fmt(r.eta2, 2)} ;
            f<sub>bd</sub> = 2,25·η1·η2·f<sub>ctd</sub> = <strong>{fmt(r.fbd, 3)} MPa</strong><br />
            σ<sub>sd</sub> = {fmt(r.sigma, 1)} MPa ; l<sub>b,rqd</sub> = {r.phi}/4 × {fmt(r.sigma, 1)}/{fmt(r.fbd, 3)} = {mm(r.lbrqd)}<br />
            c<sub>d</sub> = {r.forme === "courbe" ? "min(a/2 ; c₁)" : "min(a/2 ; c ; c₁)"} = {fmt(r.cd, 1)} mm ;
            α1 = {fmt(r.a1, 2)} ; α2 = {fmt(r.a2, 3)} ; λ = {fmt(r.lambda, 3)} → α3 = {fmt(r.a3, 3)} ; α4 = {fmt(r.a4, 2)} ; α5 = {fmt(r.a5, 3)} ;
            α2·α3·α5 retenu (≥ 0,7) = {fmt(r.a235, 3)}{!T && " (barre comprimée : α1 = α2 = α3 = α5 = 1)"}<br />
            l<sub>bd</sub> = {fmt(r.prodAnc, 3)} × {mm(r.lbrqd)} = {mm(r.lbdCalc)} ; l<sub>b,min</sub> = max({T ? "0,3" : "0,6"}·l<sub>b,rqd</sub> ; 10φ ; 100) = {mm(r.lbmin)}<br />
            α6 = √({fmt(r.rho1, 0)}/25) borné à [1 ; 1,5] = {fmt(r.a6, 3)} ; l<sub>0</sub> = α1·α2α3α5·α6·l<sub>b,rqd</sub> = {mm(r.l0Calc)} ;
            l<sub>0,min</sub> = max(0,3·α6·l<sub>b,rqd</sub> ; 15φ ; 200) = {mm(r.l0min)}
            {r.forme === "courbe" && <><br />Mandrin : φ<sub>m,min</sub> = {r.phi <= 16 ? "4φ" : "7φ"} = {mm(r.phimMin)} ; a<sub>b</sub> = {fmt(r.ab, 1)} mm ;
              F<sub>bt</sub> = A<sub>s</sub>·σ<sub>sd</sub> = {fmt(r.Fbt / 1e3, 1)} kN ; φ<sub>m</sub> ≥ F<sub>bt</sub>(1/a<sub>b</sub> + 1/(2φ))/f<sub>cd</sub> = {mm(r.phimEcrasement)}</>}
          </div>
        )}</div>
      </div>

      <div className="note">
        <strong>À vérifier :</strong> conditions d'adhérence réelles (bétonnage) ; F<sub>bt</sub> pris égal à l'effort total de la barre
        (prudent : l'adhérence avant la courbure n'est pas déduite) ; a<sub>b</sub> = min((a + φ)/2 ; c₁ + φ/2) ; dispositions
        constructives des recouvrements (§8.7.2 : distance libre ≤ 4φ ou 50 mm, décalage 0,3l<sub>0</sub>) et armatures transversales
        des recouvrements (§8.7.4) non vérifiées. Ancrages par barres soudées de treillis (§8.6) et paquets de barres (§8.9) non traités.
      </div>
    </section>
  );
}
