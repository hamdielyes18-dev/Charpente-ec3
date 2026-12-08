"use client";

// Module Poteau préfabriqué : calculs dans lib/prefa/poteauPrefa.js.
import { useMemo, useRef, useState } from "react";
import { useVue3D } from "../../vue3d-donnees.js";
import { calculerPoteauPrefa } from "../../../lib/prefa/poteauPrefa.js";
import { TORONS } from "../../../lib/prefa/poutrePrecontrainte.js";
import { CLASSES_BETON } from "../../../lib/ba/materiaux.js";
import { fmt } from "../../../lib/format.js";
import { Verdict, BoutonCopier, Champ, LigneVerif } from "../../calculs/commun/Resultats.js";
import { Choix, Indices } from "../../beton/commun/Outils.js";

const BETONS = CLASSES_BETON.map(b => [String(b.fck), b.nom]);
const unite = (v, u) => u === "" ? fmt(v, 2) : `${fmt(v, u === "MPa" ? 2 : u === "mm²" || u === "mm" ? 0 : 1)} ${u}`;

export default function ModulePoteauPrefa() {
  const [b, setB] = useState("450"), [h, setH] = useState("450"), [L, setL] = useState("6"), [pied, setPied] = useState("encastre"), [tete, setTete] = useState("libre");
  const [NEd, setNEd] = useState("500"), [MyP, setMyP] = useState("100"), [MyT, setMyT] = useState("0"), [MzP, setMzP] = useState("0"), [VEd, setVEd] = useState("20");
  const [fck, setFck] = useState("40"), [c, setC] = useState("30"), [phiL, setPhiL] = useState("20"), [phiT, setPhiT] = useState("8"), [phiEf, setPhiEf] = useState("2");
  const [nT, setNT] = useState("0"), [toron, setToron] = useState("T125"), [sp, setSp] = useState("1100"), [fcki, setFcki] = useState("25"), [psi, setPsi] = useState("1.3");
  const [fut, setFut] = useState("oui"), [lEnc, setLEnc] = useState("600");
  const refResultats = useRef(null), refDetail = useRef(null);
  const r = useMemo(() => calculerPoteauPrefa({ b: +b, h: +h, L: +L, pied, tete, NEd: +NEd, MyPied: +MyP, MyTete: +MyT, MzPied: +MzP, VEd: +VEd, fck: +fck,
    c: +c, phiL: +phiL, phiT: +phiT, phiEf: +phiEf, nT: +nT, toron, sigmaPinf: +sp, fcki: +fcki, psiDyn: +psi, fut: fut === "oui", lEnc: +lEnc }),
  [b, h, L, pied, tete, NEd, MyP, MyT, MzP, VEd, fck, c, phiL, phiT, phiEf, nT, toron, sp, fcki, psi, fut, lEnc]);
  useVue3D("prefa-poteau", { b, h, L, fut, lEnc });
  return (
    <section id="prefa-poteau" className="panel active">
      <div className="card"><h2>1. Poteau</h2>
        <div className="grid">
          <Champ id="pt-b" label="Largeur b (mm)" valeur={b} onChange={setB} min="200" step="10" />
          <Champ id="pt-h" label="Hauteur de section h (mm)" valeur={h} onChange={setH} min="200" step="10" />
          <Champ id="pt-L" label="Hauteur du poteau L (m)" valeur={L} onChange={setL} min="1" step="0.1" />
          <Choix id="pt-pied" label="Pied" valeur={pied} onChange={setPied} options={[["encastre", "Encastré (fût ou platine)"], ["articule", "Articulé"]]} />
          <Choix id="pt-tete" label="Tête" valeur={tete} onChange={setTete} options={[["libre", "Libre (portique isostatique)"], ["articulee", "Maintenue, articulée"], ["guidee", "Guidée"], ["encastree", "Encastrée"]]} />
          <Choix id="pt-fck" label="Béton" valeur={fck} onChange={setFck} options={BETONS} />
          <Champ id="pt-c" label="Enrobage des cadres (mm)" valeur={c} onChange={setC} min="15" step="5" />
          <Champ id="pt-phiL" label="Barres longitudinales φ (mm)" valeur={phiL} onChange={setPhiL} min="8" step="2" />
          <Champ id="pt-phiT" label="Cadres φ (mm)" valeur={phiT} onChange={setPhiT} min="6" step="1" />
          <Champ id="pt-phiEf" label={<>Coefficient de fluage effectif φ<sub>ef</sub></>} valeur={phiEf} onChange={setPhiEf} min="0" step="0.1" />
        </div>
      </div>
      <div className="card"><h2>2. Efforts ELU (premier ordre)</h2>
        <div className="grid">
          <Champ id="pt-N" label={<>N<sub>Ed</sub> (kN)</>} valeur={NEd} onChange={setNEd} min="1" step="10" />
          <Champ id="pt-MyP" label={<>M<sub>y</sub> en pied (kN·m)</>} valeur={MyP} onChange={setMyP} step="5" />
          <Champ id="pt-MyT" label={<>M<sub>y</sub> en tête (kN·m)</>} valeur={MyT} onChange={setMyT} step="5" />
          <Champ id="pt-MzP" label={<>M<sub>z</sub> en pied (kN·m)</>} valeur={MzP} onChange={setMzP} step="5" />
          <Champ id="pt-V" label={<>V<sub>Ed</sub> en pied (kN)</>} valeur={VEd} onChange={setVEd} min="0" step="5" />
        </div>
      </div>
      <div className="card"><h2>3. Précontrainte, levage et encuvement</h2>
        <div className="grid">
          <Champ id="pt-nT" label="Torons centrés (0 = poteau armé)" valeur={nT} onChange={setNT} min="0" step="1" aide="Précontrainte souvent utilisée pour la manutention des poteaux élancés." />
          {+nT > 0 && <>
            <Choix id="pt-toron" label="Torons" valeur={toron} onChange={setToron} options={Object.entries(TORONS).map(([k, x]) => [k, x.nom])} />
            <Champ id="pt-sp" label={<>Tension finale estimée σ<sub>pm∞</sub> (MPa)</>} valeur={sp} onChange={setSp} min="500" step="50" aide="Après pertes (onglet Poutres pour un calcul détaillé)." /></>}
          <Choix id="pt-fcki" label="Béton au levage" valeur={fcki} onChange={setFcki} options={BETONS} />
          <Champ id="pt-psi" label="Coefficient dynamique au levage" valeur={psi} onChange={setPsi} min="1" step="0.05" />
          <Choix id="pt-fut" label="Encuvement dans un fût de fondation" valeur={fut} onChange={setFut} options={[["oui", "Oui (parois lisses)"], ["non", "Non (platine, liaison par armatures)"]]} />
          {fut === "oui" && <Champ id="pt-l" label="Profondeur d'encuvement (mm)" valeur={lEnc} onChange={setLEnc} min="100" step="10" />}
        </div>
      </div>
      <div className="card" ref={refResultats}><h2>4. Résultats</h2>
        <div id="pt-verdict"><Verdict erreur={r.erreur} ok={r.ok} tauxMax={r.tauxMax} /></div>
        {!r.erreur && <>
          <p>Ferraillage retenu : <strong>{r.n} barres φ{r.phiL}</strong> ({r.nb} × {r.nh}, A<sub>s</sub> = {fmt(r.As, 0)} mm²) ; cadres φ{r.phiT} tous les {r.sCadres} mm
            ({r.sCadresAbouts} mm près des appuis et des corbeaux) ; longueurs efficaces l<sub>0,y</sub> = {fmt(r.plans.y.l0, 2)} m.
            {r.P > 0 && <> Précontrainte centrée P = {fmt(r.P, 0)} kN ajoutée à N<sub>Ed</sub>.</>}</p>
          <div style={{ overflowX: "auto" }}><table id="pt-res">
            <thead><tr><th>Vérification</th><th>Sollicitation</th><th>Résistance / limite</th><th>Taux</th><th></th></tr></thead>
            <tbody>{r.verifs.map(v => <LigneVerif key={v.cle} nom={<><Indices t={v.nom} /><div className="hint"><Indices t={v.ref} /></div></>} taux={v.taux}
              sol={unite(v.sol, v.unite)} res={v.traction ? `≥ ${unite(v.res, v.unite)}` : unite(v.res, v.unite)} />)}</tbody>
          </table></div>
          {r.enc && <p>Encuvement : efforts sur les parois du fût F<sub>1</sub> = {fmt(r.enc.F1, 1)} kN (en haut) et F<sub>2</sub> = {fmt(r.enc.F2, 1)} kN (en bas),
            à reprendre par le ferraillage du fût (module Corbeau / Fondations).</p>}
        </>}
        <div className="actions"><BoutonCopier refResultats={refResultats} refDetail={refDetail} desactive={!!r.erreur} /></div>
      </div>
      <div className="card"><h2>Détail des calculs</h2>
        <div id="pt-detail" ref={refDetail}>{!r.erreur && (
          <div className="formula">
            Second ordre (courbure nominale) : M<sub>Ed,y</sub> = {fmt(r.y.MEd / 1e6, 1)} kN·m ; M<sub>Ed,z</sub> = {fmt(r.z.MEd / 1e6, 1)} kN·m ; N<sub>Rd</sub> = {fmt(r.NRd / 1e3, 0)} kN<br />
            Levage à plat (deux points à 0,207·L) : q = {fmt(r.lev.q, 2)} kN/m ; M = ψ·0,0214·q·L² = {fmt(r.lev.Mlev, 2)} kN·m ;
            σ = P/A − M/W = {fmt(r.lev.sigLev, 2)} MPa (f<sub>ctm</sub> = {fmt(r.lev.fctm, 2)} MPa) ; M<sub>Rd</sub> = {fmt(r.lev.MRd, 1)} kN·m<br />
            {r.enc && <>Encuvement : l = {fmt(r.enc.l * 1000, 0)} mm ; F<sub>1</sub> = (M + 0,9·V·l)/(0,8·l) ; F<sub>2</sub> = F<sub>1</sub> − V</>}
          </div>
        )}</div>
      </div>
      <div className="note"><strong>À vérifier :</strong> ferraillage et second ordre par le module Poteau du béton armé (méthode de la courbure nominale) ;
        précontrainte centrée traitée comme un effort extérieur et torons négligés comme armatures (prudent) ; levage à plat sans relevage (le relevage
        sur un point de pied modifie les moments) ; encuvement à parois lisses sans frottement (prudent), parois et fond du fût à vérifier ; corbeaux :
        module Corbeau du béton armé ; appuis des poutres : onglet Appuis.</div>
    </section>
  );
}
