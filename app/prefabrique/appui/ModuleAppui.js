"use client";

// Module Appuis des éléments préfabriqués (EN 1992-1-1 §10.9.5) : calculs dans lib/prefa/appui.js.
import { useMemo, useRef, useState } from "react";
import { useVue3D } from "../../vue3d-donnees.js";
import { calculerAppui, TYPES_APPUI, SUPPORTS, ARMATURES } from "../../../lib/prefa/appui.js";
import { CLASSES_BETON } from "../../../lib/ba/materiaux.js";
import { fmt } from "../../../lib/format.js";
import { Verdict, BoutonCopier, Champ } from "../../calculs/commun/Resultats.js";
import { Choix, TableVerifs } from "../../beton/commun/Outils.js";

export default function ModuleAppui() {
  const [FEd, setFEd] = useState("150"), [b1, setB1] = useState("300"), [fck, setFck] = useState("30"), [sec, setSec] = useState("non");
  const [type, setType] = useState("ponctuel"), [support, setSupport] = useState("ba30"), [armature, setArmature] = useState("droites");
  const [cAbout, setCAbout] = useState("30"), [rM, setRM] = useState("20"), [L, setL] = useState("8"), [Ln, setLn] = useState("8.2");
  const [prefaS, setPrefaS] = useState("oui"), [aDispo, setADispo] = useState("150");
  const refResultats = useRef(null), refDetail = useRef(null);
  const r = useMemo(() => calculerAppui({ FEd: +FEd, b1: +b1, fck: +fck, sec: sec === "oui", type, support, armature, cAbout: +cAbout, rMandrin: +rM,
    L: +L, Ln: +Ln, prefaSupport: prefaS === "oui", aDispo: +aDispo }), [FEd, b1, fck, sec, type, support, armature, cAbout, rM, L, Ln, prefaS, aDispo]);
  useVue3D("prefa-appui", { type, a: r.a ?? aDispo, b1 });
  return (
    <section id="prefa-appui" className="panel active">
      <div className="card"><h2>1. Appui</h2>
        <div className="grid">
          <Choix id="ap-type" label="Type d'appui" valeur={type} onChange={setType} options={Object.entries(TYPES_APPUI)} />
          <Champ id="ap-F" label={<>Réaction d'appui F<sub>Ed</sub> (kN, ELU)</>} valeur={FEd} onChange={setFEd} min="0" step="5" aide="Par élément (poutre) ou par largeur b₁ (dalle)." />
          <Champ id="ap-b1" label={<>Largeur d'appui nette b<sub>1</sub> (mm)</>} valeur={b1} onChange={setB1} min="10" step="10" />
          <Choix id="ap-fck" label="Béton le plus faible au contact" valeur={fck} onChange={setFck} options={CLASSES_BETON.map(b => [String(b.fck), b.nom])} />
          <Choix id="ap-sec" label="Appui sec (sans mortier ni néoprène)" valeur={sec} onChange={setSec} options={[["non", "Non : résistance 0,85 × fcd"], ["oui", "Oui : résistance 0,4 × fcd"]]} />
          <Choix id="ap-sup" label="Élément porteur" valeur={support} onChange={setSupport} options={Object.entries(SUPPORTS).map(([k, x]) => [k, x.nom])} />
          <Choix id="ap-arm" label="Armatures de l'élément porté en about" valeur={armature} onChange={setArmature} options={Object.entries(ARMATURES).map(([k, x]) => [k, x.nom])} />
          <Champ id="ap-c" label="Enrobage d'extrémité (mm)" valeur={cAbout} onChange={setCAbout} min="0" step="5" />
          {armature === "boucles" && <Champ id="ap-r" label="Rayon intérieur de cintrage (mm)" valeur={rM} onChange={setRM} min="0" step="5" />}
          <Champ id="ap-L" label="Distance entre nus d'appuis (m)" valeur={L} onChange={setL} min="0.5" step="0.1" />
          <Champ id="ap-Ln" label="Longueur de l'élément (m)" valeur={Ln} onChange={setLn} min="0.5" step="0.1" />
          <Choix id="ap-pref" label="Porteurs préfabriqués ou en acier" valeur={prefaS} onChange={setPrefaS} options={[["oui", "Oui (tolérance 10 à 30 mm)"], ["non", "Non : maçonnerie ou coulé en place (15 à 40 mm)"]]} />
          <Champ id="ap-a" label="Longueur d'appui prévue (mm)" valeur={aDispo} onChange={setADispo} min="0" step="5" />
        </div>
      </div>
      <div className="card" ref={refResultats}><h2>2. Résultats</h2>
        <div id="ap-verdict">{r.erreur || r.verifs.length ? <Verdict erreur={r.erreur} ok={r.ok} tauxMax={r.tauxMax} /> : null}</div>
        {!r.erreur && <>
          <p>Longueur d'appui nominale nécessaire : <strong>a = {fmt(r.a, 0)} mm</strong> (a<sub>1</sub> = {fmt(r.a1, 0)} ; a<sub>2</sub> = {fmt(r.a2, 0)} ;
            a<sub>3</sub> = {fmt(r.a3, 0)} ; tolérances {fmt(Math.hypot(r.da2, r.da3), 1)} mm).</p>
          {r.verifs.length > 0 && <TableVerifs id="ap-res" verifs={r.verifs} />}
        </>}
        <div className="actions"><BoutonCopier refResultats={refResultats} refDetail={refDetail} desactive={!!r.erreur} /></div>
      </div>
      <div className="card"><h2>Détail des calculs</h2>
        <div id="ap-detail" ref={refDetail}>{!r.erreur && (
          <div className="formula">
            f<sub>Rd</sub> = {sec === "oui" ? "0,4" : "0,85"}·f<sub>cd</sub> = {fmt(r.fRd, 2)} MPa ; a<sub>1</sub> = F<sub>Ed</sub>/(b<sub>1</sub>·f<sub>Rd</sub>) = {fmt(r.a1calc, 1)} mm,
            minimum du tableau 10.2 pour σ<sub>Ed</sub>/f<sub>cd</sub> = {fmt(r.ratio, 3)} → a<sub>1</sub> = {fmt(r.a1, 0)} mm<br />
            a<sub>2</sub> (tableau 10.3) = {fmt(r.a2, 0)} mm ; a<sub>3</sub> (tableau 10.4) = {fmt(r.a3, 0)} mm<br />
            Δa<sub>2</sub> (tableau 10.5) = {fmt(r.da2, 1)} mm ; Δa<sub>3</sub> = l<sub>n</sub>/2500 = {fmt(r.da3, 1)} mm<br />
            a = a<sub>1</sub> + a<sub>2</sub> + a<sub>3</sub> + √(Δa<sub>2</sub>² + Δa<sub>3</sub>²) = {fmt(r.a, 1)} mm (éq. 10.6)
          </div>
        )}</div>
      </div>
      <div className="note"><strong>À vérifier :</strong> valeurs recommandées des tableaux 10.2 à 10.5 de l'EN 1992-1-1 (à confirmer avec l'annexe nationale) ;
        les longueurs minimales des Avis Techniques et des fabricants (ex. KP1 : appui nominal 9 à 13 cm pour les dalles alvéolées ; SEAC : 5 cm sur
        maçonnerie, 2 cm sur béton armé pour les prédalles) sont à respecter en plus ; appui sur néoprène : vérification propre de l'appareil d'appui.</div>
    </section>
  );
}
