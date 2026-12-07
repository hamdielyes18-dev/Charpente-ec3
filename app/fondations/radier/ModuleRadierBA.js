"use client";

// Module Radier général plat (panneau intérieur). Calculs dans lib/ba/radier.js.
import { useMemo, useRef, useState } from "react";
import { useVue3D } from "../../vue3d-donnees.js";
import { calculerRadier } from "../../../lib/ba/radier.js";
import { CLASSES_BETON, DIAMETRES } from "../../../lib/ba/materiaux.js";
import { fmt } from "../../../lib/format.js";
import { Verdict, BoutonCopier, Champ } from "../../calculs/commun/Resultats.js";
import { Choix, TableVerifs } from "../../beton/commun/Outils.js";

const LIGNES = [["appuiBande", "Au droit des poteaux, bande sur poteaux", "inférieurs (côté sol)"], ["appuiCentre", "Au droit des poteaux, bande centrale", "inférieurs (côté sol)"],
  ["traveeBande", "En travée, bande sur poteaux", "supérieurs"], ["traveeCentre", "En travée, bande centrale", "supérieurs"]];

export default function ModuleRadierBA() {
  const [lx, setLx] = useState("6.0"), [ly, setLy] = useState("6.0"), [NG, setNG] = useState("1200"), [NQ, setNQ] = useState("400");
  const [c1, setC1] = useState("400"), [c2, setC2] = useState("400"), [h, setH] = useState("700"), [sig, setSig] = useState("150");
  const [fck, setFck] = useState("25"), [c, setC] = useState("50"), [phi, setPhi] = useState("16"), [phiW, setPhiW] = useState("12");
  const refResultats = useRef(null), refDetail = useRef(null);
  const r = useMemo(() => calculerRadier({ lx: +lx, ly: +ly, NG: +NG, NQ: +NQ, c1: +c1, c2: +c2, h: +h, sigmaAdm: +sig, fck: +fck, fyk: 500,
    c: +c, phi: +phi, phiW: +phiW }), [lx, ly, NG, NQ, c1, c2, h, sig, fck, c, phi, phiW]);

  useVue3D("ba-radier", { lx, ly, h, c1, c2 });
  return (
    <section id="ba-radier" className="panel active">
      <div className="card">
        <h2>1. Trame, charges et sol</h2>
        <div className="grid">
          <Champ id="bra-lx" label={<>Portée l<sub>x</sub> entre poteaux (m)</>} valeur={lx} onChange={setLx} min="1" step="0.1" />
          <Champ id="bra-ly" label={<>Portée l<sub>y</sub> entre poteaux (m)</>} valeur={ly} onChange={setLy} min="1" step="0.1" />
          <Champ id="bra-NG" label={<>Poteau intérieur : N<sub>G</sub> (kN)</>} valeur={NG} onChange={setNG} min="1" step="10" />
          <Champ id="bra-NQ" label={<>Poteau intérieur : N<sub>Q</sub> (kN)</>} valeur={NQ} onChange={setNQ} min="0" step="10" />
          <Champ id="bra-c1" label={<>Poteau c<sub>1</sub> (mm)</>} valeur={c1} onChange={setC1} min="150" step="10" />
          <Champ id="bra-c2" label={<>Poteau c<sub>2</sub> (mm)</>} valeur={c2} onChange={setC2} min="150" step="10" />
          <Champ id="bra-h" label="Épaisseur du radier h (mm)" valeur={h} onChange={setH} min="200" step="50" />
          <Champ id="bra-sig" label="Contrainte admissible du sol (kPa, ELS)" valeur={sig} onChange={setSig} min="20" step="10" />
          <Choix id="bra-beton" label="Classe de béton" valeur={fck} onChange={setFck} options={CLASSES_BETON.map(v => [String(v.fck), v.nom])} />
          <Champ id="bra-c" label="Enrobage (mm)" valeur={c} onChange={setC} min="30" step="5" />
          <Choix id="bra-phi" label="Aciers de flexion" valeur={phi} onChange={setPhi} options={DIAMETRES.filter(v => v >= 10 && v <= 25).map(v => [String(v), `HA${v}`])} />
          <Choix id="bra-phiw" label="Armatures de poinçonnement (si nécessaires)" valeur={phiW} onChange={setPhiW} options={[8, 10, 12, 14, 16].map(v => [String(v), `HA${v}`])} />
        </div>
      </div>
      <div className="card" ref={refResultats}><h2>Résultats</h2>
        <div id="bra-verdict"><Verdict erreur={r.erreur} ok={r.ok} tauxMax={r.tauxMax} /></div>
        {!r.erreur && (<>
          <div style={{ overflowX: "auto" }}>
            <table id="bra-arm"><thead><tr><th>Zone</th><th>Aciers</th><th>Sens x (M kN·m/m)</th><th>Sens y (M kN·m/m)</th></tr></thead><tbody>
              {LIGNES.map(([k, nom, face]) => (
                <tr key={k}><td>{nom}</td><td>{face}</td>
                  {[r.X, r.Y].map(D => <td key={D.nom} className="num"><strong>HA{r.phi} / {D[k].s} mm</strong> ({fmt(D[k].Mm, 1)})</td>)}</tr>
              ))}
              <tr><td>Poinçonnement</td><td colSpan={3}>{r.poin.arme ? <>armatures nécessaires : {r.poin.armatures.nCours} cours de {r.poin.armatures.nParCours} HA{r.poin.armatures.phiW} (s<sub>r</sub> = {r.poin.armatures.sr} mm) — détail dans le module Poinçonnement</> : "sans armatures de poinçonnement"}</td></tr>
            </tbody></table>
          </div>
          <TableVerifs id="bra-res" verifs={r.verifs} />
        </>)}
        <div className="actions"><BoutonCopier refResultats={refResultats} refDetail={refDetail} desactive={!!r.erreur} /></div>
      </div>
      <div className="card"><h2>Détail des calculs</h2>
        <div id="bra-detail" ref={refDetail}>{!r.erreur && (
          <div className="formula">
            Sol : q = (N<sub>G</sub> + N<sub>Q</sub>)/(l<sub>x</sub>·l<sub>y</sub>) + 25h = {fmt(r.q, 1)} kPa ; réaction nette ELU p<sub>u</sub> = (1,35N<sub>G</sub> + 1,5N<sub>Q</sub>)/(l<sub>x</sub>·l<sub>y</sub>) = {fmt(r.pu, 2)} kPa<br />
            {[r.X, r.Y].map(D => <span key={D.nom}>Sens {D.nom} : M<sub>0</sub> = p<sub>u</sub>·{D.nom === "x" ? <>l<sub>y</sub>·l<sub>x</sub>²</> : <>l<sub>x</sub>·l<sub>y</sub>²</>}/8 = {fmt(D.M0, 1)} kN·m ; appuis 0,65·M<sub>0</sub> = {fmt(D.Ma, 1)} ; travée 0,35·M<sub>0</sub> = {fmt(D.Mt, 1)} ; d = {fmt(D.dU, 0)} mm<br /></span>)}
            Bande sur poteaux : largeur min(l<sub>x</sub> ; l<sub>y</sub>)/2 = {fmt(r.wb, 2)} m ; 75 % du moment sur appui, 60 % du moment en travée<br />
            Poinçonnement : u<sub>1</sub> = {fmt(r.poin.u1, 0)} mm ; V réduit de p<sub>u</sub> dans le contour = {fmt(r.poin.VEd1, 1)} kN ; v<sub>Ed</sub> = {fmt(r.poin.vEd, 3)} MPa ; v<sub>Rd,c</sub> = {fmt(r.poin.vRdc, 3)} MPa
          </div>
        )}</div>
      </div>
      <div className="note">
        <strong>À vérifier :</strong> panneau intérieur d'une trame régulière, radier rigide et réaction du sol uniforme ; coefficients
        0,65 / 0,35 (travée intérieure) et répartition 75 % / 60 % choisis dans les fourchettes de l'annexe I : panneaux de rive,
        poteaux de rive et d'angle, et charges non uniformes à traiter par un calcul sur sol élastique ; poinçonnement avec β forfaitaire 1,15.
        Les dallages sur terre-plein (NF DTU 13.3) relèvent d'une autre démarche et ne sont pas traités ici.
      </div>
    </section>
  );
}
