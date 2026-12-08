"use client";

// Module Poutre précontrainte par pré-tension : calculs dans lib/prefa/poutrePrecontrainte.js.
import { useMemo, useRef, useState } from "react";
import { useVue3D } from "../../vue3d-donnees.js";
import { calculerPoutrePrecontrainte, TORONS, FORMES, FPK, FP01K } from "../../../lib/prefa/poutrePrecontrainte.js";
import { CLASSES_BETON } from "../../../lib/ba/materiaux.js";
import { fmt } from "../../../lib/format.js";
import { Verdict, BoutonCopier, Champ, LigneVerif } from "../../calculs/commun/Resultats.js";
import { Choix, Indices } from "../../beton/commun/Outils.js";

const BETONS = CLASSES_BETON.map(b => [String(b.fck), b.nom]);
const MPa = v => `${fmt(v, 2)} MPa`;
const unite = (v, u) => u === "" ? fmt(v, 2) : u === "MPa" ? MPa(v) : `${fmt(v, u === "mm²/mm" ? 3 : 1)} ${u}`;

export default function ModulePoutrePrecontrainte() {
  const [forme, setForme] = useState("Ti"), [h, setH] = useState("650"), [b, setB] = useState("300"), [bs, setBs] = useState("500"), [hs, setHs] = useState("150");
  const [bw, setBw] = useState("250"), [bi, setBi] = useState("500"), [hi, setHi] = useState("200");
  const [L, setL] = useState("9"), [g2, setG2] = useState("20"), [q, setQ] = useState("10"), [psi1, setPsi1] = useState("0.5"), [psi2, setPsi2] = useState("0.3");
  const [toron, setToron] = useState("T125"), [n, setN] = useState("10"), [ap, setAp] = useState("70"), [nG, setNG] = useState("4"), [nS, setNS] = useState("2"), [aS, setAS] = useState("50");
  const [sp0, setSp0] = useState("1400"), [fck, setFck] = useState("50"), [fcki, setFcki] = useState("35"), [RH, setRH] = useState("70"), [expo, setExpo] = useState("XC1");
  const [rel, setRel] = useState("progressif"), [As, setAs] = useState("0"), [phiW, setPhiW] = useState("8"), [sW, setSW] = useState("150");
  const refResultats = useRef(null), refDetail = useRef(null);

  const r = useMemo(() => calculerPoutrePrecontrainte({ section: { forme, h: +h, b: +b, bs: +bs, hs: +hs, bw: +bw, bi: +bi, hi: +hi }, L: +L, g2: +g2, q: +q,
    psi1: +psi1, psi2: +psi2, toron, n: +n, ap: +ap, nGaines: +nG, nSup: +nS, aSup: +aS, sigmaP0: +sp0, fck: +fck, fcki: +fcki, RH: +RH, exposition: expo,
    relachement: rel, As: +As, phiW: +phiW, sW: +sW }),
  [forme, h, b, bs, hs, bw, bi, hi, L, g2, q, psi1, psi2, toron, n, ap, nG, nS, aS, sp0, fck, fcki, RH, expo, rel, As, phiW, sW]);

  useVue3D("prefa-poutre", { forme, h, b, bs, hs, bw, bi, hi, L, n, nS });
  return (
    <section id="prefa-poutre" className="panel active">
      <div className="card"><h2>1. Section et portée</h2>
        <div className="grid">
          <Choix id="pp-forme" label="Forme de la section" valeur={forme} onChange={setForme} options={Object.entries(FORMES)} />
          <Champ id="pp-h" label="Hauteur h (mm)" valeur={h} onChange={setH} min="150" step="10" />
          {forme === "rect" && <Champ id="pp-b" label="Largeur b (mm)" valeur={b} onChange={setB} min="100" step="10" />}
          {(forme === "I" || forme === "T") && <>
            <Champ id="pp-bs" label="Largeur de la table supérieure (mm)" valeur={bs} onChange={setBs} min="100" step="10" />
            <Champ id="pp-hs" label="Épaisseur de la table supérieure (mm)" valeur={hs} onChange={setHs} min="40" step="10" /></>}
          {forme !== "rect" && <Champ id="pp-bw" label={<>Épaisseur de l'âme b<sub>w</sub> (mm)</>} valeur={bw} onChange={setBw} min="60" step="10" />}
          {(forme === "I" || forme === "Ti") && <>
            <Champ id="pp-bi" label="Largeur du talon (mm)" valeur={bi} onChange={setBi} min="100" step="10" aide={forme === "Ti" ? "Talon d'appui des prédalles ou des dalles." : undefined} />
            <Champ id="pp-hi" label="Hauteur du talon (mm)" valeur={hi} onChange={setHi} min="40" step="10" /></>}
          <Champ id="pp-L" label="Portée entre appuis L (m)" valeur={L} onChange={setL} min="1" step="0.1" />
          <Choix id="pp-fck" label="Béton" valeur={fck} onChange={setFck} options={BETONS} />
          <Choix id="pp-fcki" label={<>Résistance au relâchement f<sub>ck</sub>(t)</>} valeur={fcki} onChange={setFcki} options={BETONS} aide="Résistance atteinte au moment du relâchement des torons (étuvage)." />
        </div>
      </div>

      <div className="card"><h2>2. Charges (kN/m, caractéristiques)</h2>
        <div className="grid">
          <Champ id="pp-g2" label={<>Permanentes ajoutées g<sub>2</sub></>} valeur={g2} onChange={setG2} min="0" step="1" aide="Planchers portés, chape, cloisons (charge surfacique × largeur reprise). Poids propre ajouté automatiquement." />
          <Champ id="pp-q" label="Exploitation q" valeur={q} onChange={setQ} min="0" step="1" />
          <Choix id="pp-psi1" label={<>ψ<sub>1</sub></>} valeur={psi1} onChange={setPsi1} options={[["0.5", "0,5 (habitation, bureaux)"], ["0.7", "0,7 (réunion, commerces, parkings)"], ["0.9", "0,9 (stockage)"]]} />
          <Choix id="pp-psi2" label={<>ψ<sub>2</sub></>} valeur={psi2} onChange={setPsi2} options={[["0.3", "0,3"], ["0.6", "0,6"], ["0.8", "0,8"]]} />
          <Choix id="pp-expo" label="Classe d'exposition" valeur={expo} onChange={setExpo} options={[["XC1", "XC1 (intérieur sec)"], ["XC2", "XC2 / XC3 / XC4"], ["XD1", "XD, XS"]]} />
          <Champ id="pp-RH" label="Humidité relative (%)" valeur={RH} onChange={setRH} min="40" max="100" step="5" />
        </div>
      </div>

      <div className="card"><h2>3. Précontrainte et armatures</h2>
        <div className="grid">
          <Choix id="pp-toron" label={<>Torons (Y1860S7, f<sub>p0,1k</sub> = {FP01K} MPa)</>} valeur={toron} onChange={setToron} options={Object.entries(TORONS).map(([k, x]) => [k, x.nom])} />
          <Champ id="pp-n" label="Torons inférieurs (nombre)" valeur={n} onChange={setN} min="1" step="1" />
          <Champ id="pp-ap" label="Axe des torons inférieurs depuis le bas (mm)" valeur={ap} onChange={setAp} min="30" step="5" />
          <Champ id="pp-nG" label="Torons inférieurs gainés sur les abouts" valeur={nG} onChange={setNG} min="0" step="1" aide="Réduit la traction en fibre supérieure à l'about." />
          <Champ id="pp-nS" label="Torons supérieurs (nombre)" valeur={nS} onChange={setNS} min="0" step="1" />
          <Champ id="pp-aS" label="Axe des torons supérieurs depuis le haut (mm)" valeur={aS} onChange={setAS} min="30" step="5" />
          <Champ id="pp-sp0" label={<>Tension à la mise en tension σ<sub>p0</sub> (MPa)</>} valeur={sp0} onChange={setSp0} min="800" step="10" aide={<>≤ min(0,8 f<sub>pk</sub> ; 0,9 f<sub>p0,1k</sub>) = {fmt(Math.min(0.8 * FPK, 0.9 * FP01K), 0)} MPa</>} />
          <Choix id="pp-rel" label="Relâchement" valeur={rel} onChange={setRel} options={[["progressif", "Progressif (α₁ = 1)"], ["brutal", "Brutal, par sciage (α₁ = 1,25)"]]} />
          <Champ id="pp-As" label="Aciers passifs inférieurs (mm²)" valeur={As} onChange={setAs} min="0" step="50" />
          <Champ id="pp-phiW" label="Étriers : diamètre (mm)" valeur={phiW} onChange={setPhiW} min="5" step="1" />
          <Champ id="pp-sW" label="Étriers : espacement (mm)" valeur={sW} onChange={setSW} min="50" step="10" />
        </div>
      </div>

      <div className="card" ref={refResultats}><h2>4. Résultats</h2>
        <div id="pp-verdict"><Verdict erreur={r.erreur} ok={r.ok} tauxMax={r.tauxMax} /></div>
        {!r.erreur && <>
          <p>Section : A = {fmt(r.pr.A / 1e4, 0)} cm², I = {fmt(r.pr.I / 1e8, 0)}·10⁴ cm⁴, v = {fmt(r.pr.yG, 0)} mm ; excentricité de la précontrainte e = {fmt(r.e, 0)} mm ;
            poids propre {fmt(r.g0, 2)} kN/m. Précontrainte : P<sub>m0</sub> = {fmt(r.Pm0 / 1e3, 0)} kN, P<sub>m∞</sub> = {fmt(r.Pinf / 1e3, 0)} kN
            (pertes totales {fmt(r.pertes * 100, 1)} %). Longueur de transmission l<sub>pt</sub> = {fmt(r.lpt, 0)} mm.</p>
          <div style={{ overflowX: "auto" }}><table id="pp-res">
            <thead><tr><th>Vérification</th><th>Sollicitation</th><th>Limite</th><th>Taux</th><th></th></tr></thead>
            <tbody>{r.verifs.map(v => <LigneVerif key={v.cle} nom={<><Indices t={v.nom} /><div className="hint"><Indices t={v.ref} /></div></>} taux={v.taux}
              sol={unite(v.sol, v.unite)} res={v.traction ? `≥ ${MPa(v.res)}` : unite(v.res, v.unite)} />)}</tbody>
          </table></div>
          <p>Contre-flèche au relâchement ≈ {fmt(r.contreFleche, 1)} mm (vers le haut) ; flèche quasi permanente à long terme {fmt(r.fleche, 1)} mm
            {r.fleche < 0 ? " (vers le haut)" : ""}.</p>
        </>}
        <div className="actions"><BoutonCopier refResultats={refResultats} refDetail={refDetail} desactive={!!r.erreur} /></div>
      </div>

      <div className="card"><h2>Détail des calculs</h2>
        <div id="pp-detail" ref={refDetail}>{!r.erreur && (
          <div className="formula">
            A<sub>p</sub> = {fmt(r.Ap, 0)} mm² ; d<sub>p</sub> = {fmt(r.dp, 0)} mm ; E<sub>cm</sub>(t) = {fmt(r.Ecmi, 0)} MPa ; E<sub>cm</sub> = {fmt(r.Ecm, 0)} MPa<br />
            Relâchement : Δσ<sub>el</sub> = (E<sub>p</sub>/E<sub>cm</sub>(t))·σ<sub>c</sub> = {fmt(r.dSigEl, 1)} MPa → σ<sub>pm0</sub> = {fmt(r.sigPm0, 1)} MPa<br />
            Pertes différées (éq. 5.46) : φ = {fmt(r.phi, 2)} ; ε<sub>cs</sub> = {fmt(r.ecs * 1e3, 3)} ‰ ; Δσ<sub>pr</sub> = {fmt(r.dSigPr, 1)} MPa ;
            σ<sub>c,QP</sub> = {fmt(r.sigQP, 2)} MPa → Δσ<sub>p,c+s+r</sub> = {fmt(r.dSigDiff, 1)} MPa ; σ<sub>pm∞</sub> = {fmt(r.sigPinf, 1)} MPa<br />
            Contraintes (sup / inf, MPa) : relâchement mi-travée {fmt(r.cas.relMi.sup, 2)} / {fmt(r.cas.relMi.inf, 2)} ; about {fmt(r.cas.relAbout.sup, 2)} / {fmt(r.cas.relAbout.inf, 2)} ;
            caractéristique {fmt(r.cas.car.sup, 2)} / {fmt(r.cas.car.inf, 2)} ; fréquent {fmt(r.cas.fr.sup, 2)} / {fmt(r.cas.fr.inf, 2)} ; quasi permanent {fmt(r.cas.qp.sup, 2)} / {fmt(r.cas.qp.inf, 2)}<br />
            ELU : p<sub>u</sub> = {fmt(r.pu, 2)} kN/m ; M<sub>Ed</sub> = {fmt(r.MEd, 1)} kN·m ; x = {fmt(r.x, 1)} mm ; ε<sub>p</sub> = {fmt(r.epsP * 1e3, 2)} ‰ ; σ<sub>p</sub> = {fmt(r.sp, 0)} MPa → M<sub>Rd</sub> = {fmt(r.MRd, 1)} kN·m<br />
            Tranchant à d de l'appui : V<sub>Ed</sub> = {fmt(r.VEd, 1)} kN ; σ<sub>cp</sub> = {fmt(r.sigcp, 2)} MPa ; V<sub>Rd,c</sub> = {fmt(r.VRdc, 1)} kN ;
            A<sub>sw</sub>/s nécessaire = {fmt(r.AswSreq, 3)} mm²/mm (minimum {fmt(r.AswSmin, 3)})<br />
            Flèche : E<sub>eff</sub> = {fmt(r.Eeff, 0)} MPa ; charges {fmt(r.fG, 1)} mm − précontrainte {fmt(r.fP, 1)} mm
          </div>
        )}</div>
      </div>

      <div className="note"><strong>À vérifier :</strong> poutre isostatique sous charges uniformes, section brute non fissurée en service ; torons Y1860S7 classe 2
        (ρ<sub>1000</sub> = 2,5 %) ; relaxation avant relâchement et effet de la température d'étuvage négligés ; pertes différées par l'éq. 5.46 avec la résultante
        des torons ; r<sub>sup</sub> = 1,05 et r<sub>inf</sub> = 0,95 (§5.10.9) ; XC1 : non-fissuration sous combinaison fréquente retenue (ouverture de fissures non calculée) ;
        contraintes à l'about après la longueur de transmission ; tranchant à d de l'appui sans réduction dans la zone de transmission ; éclatement d'about,
        appuis (onglet Appuis), feu et stabilité au déversement en phase provisoire non traités ; valeurs des fabricants (KP1, Rector, SEAC) à demander pour chaque projet.</div>
    </section>
  );
}
