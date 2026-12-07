"use client";

// Module Poteau ou arbalétrier en bois (EN 1995-1-1). Calculs dans lib/bois/poteau.js.
import { useMemo, useRef, useState } from "react";
import { useVue3D } from "../../vue3d-donnees.js";
import { calculerPoteauBois } from "../../../lib/bois/poteau.js";
import { NOMS_CLASSES, ACTIONS_Q, DUREES } from "../../../lib/bois/materiaux.js";
import { fmt } from "../../../lib/format.js";
import { Verdict, BoutonCopier, Champ } from "../../calculs/commun/Resultats.js";
import { Choix, TableVerifs } from "../../beton/commun/Outils.js";
import { SERVICES, TYPES_Q } from "../poutre/ModulePoutreBois.js";

export default function ModulePoteauBois() {
  const [classe, setClasse] = useState("C24"), [b, setB] = useState("150"), [h, setH] = useState("150");
  const [Ly, setLy] = useState("3"), [Lz, setLz] = useState("3"), [NG, setNG] = useState("20"), [NQ, setNQ] = useState("30");
  const [MG, setMG] = useState("0"), [MQ, setMQ] = useState("0"), [typeQ, setTypeQ] = useState("A"), [sc, setSc] = useState("1");
  const [MzG, setMzG] = useState("0"), [MzQ, setMzQ] = useState("0"), [VG, setVG] = useState("0"), [VQ, setVQ] = useState("0");
  const refResultats = useRef(null), refDetail = useRef(null);
  const r = useMemo(() => calculerPoteauBois({ classe, b: +b, h: +h, Lcry: +Ly, Lcrz: +Lz, NG: +NG, NQ: +NQ, MG: +MG, MQ: +MQ, MzG: +MzG, MzQ: +MzQ, VG: +VG, VQ: +VQ, typeQ, sc: +sc }),
    [classe, b, h, Ly, Lz, NG, NQ, MG, MQ, MzG, MzQ, VG, VQ, typeQ, sc]);

  useVue3D("bois-poteau", { classe, b, h, Ly });
  return (
    <section id="bois-poteau" className="panel active">
      <div className="card">
        <h2>1. Section, matériau, longueurs de flambement</h2>
        <div className="grid">
          <Choix id="bt-classe" label="Classe de résistance" valeur={classe} onChange={setClasse} options={NOMS_CLASSES} />
          <Champ id="bt-b" label="Largeur b (mm)" valeur={b} onChange={setB} min="20" step="5" />
          <Champ id="bt-h" label="Hauteur h ≥ b (mm, axe fort y)" valeur={h} onChange={setH} min="20" step="5" />
          <Champ id="bt-Ly" label={<>Longueur de flambement L<sub>cr,y</sub> (m)</>} valeur={Ly} onChange={setLy} min="0.2" step="0.1" />
          <Champ id="bt-Lz" label={<>Longueur de flambement L<sub>cr,z</sub> (m)</>} valeur={Lz} onChange={setLz} min="0.2" step="0.1"
            aide="Aussi longueur de déversement (moment constant)." />
          <Choix id="bt-sc" label="Classe de service" valeur={sc} onChange={setSc} options={SERVICES} />
        </div>
        <h2>2. Efforts caractéristiques</h2>
        <div className="grid">
          <Champ id="bt-NG" label={<>Compression permanente N<sub>G</sub> (kN)</>} valeur={NG} onChange={setNG} min="0" step="5" />
          <Champ id="bt-NQ" label={<>Compression variable N<sub>Q</sub> (kN)</>} valeur={NQ} onChange={setNQ} min="0" step="5" />
          <Champ id="bt-MG" label={<>Moment permanent M<sub>G</sub> (kN·m, axe y)</>} valeur={MG} onChange={setMG} step="0.5" />
          <Champ id="bt-MQ" label={<>Moment variable M<sub>Q</sub> (kN·m, axe y)</>} valeur={MQ} onChange={setMQ} step="0.5"
            aide="Moment maximal le long de la barre : vent sur un poteau de façade, flexion d'un arbalétrier…" />
          <Champ id="bt-MzG" label={<>Moment permanent M<sub>z,G</sub> (kN·m, axe z)</>} valeur={MzG} onChange={setMzG} step="0.5" />
          <Champ id="bt-MzQ" label={<>Moment variable M<sub>z,Q</sub> (kN·m, axe z)</>} valeur={MzQ} onChange={setMzQ} step="0.5"
            aide="Flexion autour de l'axe faible : vent de pignon, excentricité d'appui…" />
          <Champ id="bt-VG" label={<>Effort tranchant permanent V<sub>G</sub> (kN)</>} valeur={VG} onChange={setVG} min="0" step="0.5" />
          <Champ id="bt-VQ" label={<>Effort tranchant variable V<sub>Q</sub> (kN)</>} valeur={VQ} onChange={setVQ} min="0" step="0.5"
            aide="Effort tranchant maximal, résultante des deux directions (prudent)." />
          <Choix id="bt-typeQ" label="Nature de l'action variable" valeur={typeQ} onChange={setTypeQ} options={TYPES_Q} />
        </div>
      </div>
      <div className="card" ref={refResultats}><h2>Résultats</h2>
        <div id="bt-verdict"><Verdict erreur={r.erreur} ok={r.ok} tauxMax={r.tauxMax} /></div>
        {!r.erreur && (<>
          <p>Élancements λ<sub>y</sub> = {fmt(+Ly * 1000 / r.iy, 1)} et λ<sub>z</sub> = {fmt(+Lz * 1000 / r.iz, 1)} ;
            Q : durée {DUREES[r.act.duree].toLowerCase()} ; γ<sub>M</sub> = {fmt(r.gM, 2)}
            {r.elancementMax > 150 && <strong style={{ color: "#d1242f" }}> — élancement supérieur à 150, déconseillé</strong>}</p>
          <TableVerifs id="bt-res" verifs={r.verifs} />
        </>)}
        <div className="actions"><BoutonCopier refResultats={refResultats} refDetail={refDetail} desactive={!!r.erreur} /></div>
      </div>
      <div className="card"><h2>Détail des calculs</h2>
        <div id="bt-detail" ref={refDetail}>{!r.erreur && (
          <div className="formula">
            A = {fmt(r.A / 100, 1)} cm² ; i<sub>y</sub> = {fmt(r.iy, 1)} mm ; i<sub>z</sub> = {fmt(r.iz, 1)} mm ; k<sub>h,y</sub> = {fmt(r.khy, 3)} ; k<sub>h,z</sub> = {fmt(r.khz, 3)} ;
            β<sub>c</sub> = {r.m.type === "lc" ? "0,1" : "0,2"}<br />
            λ<sub>rel,y</sub> = {fmt(r.fy.lamRel, 3)} → k<sub>c,y</sub> = {fmt(r.fy.kc, 3)} ; λ<sub>rel,z</sub> = {fmt(r.fz.lamRel, 3)} → k<sub>c,z</sub> = {fmt(r.fz.kc, 3)}<br />
            Déversement : σ<sub>m,crit</sub> = {fmt(r.dev.smcrit, 1)} MPa ; λ<sub>rel,m</sub> = {fmt(r.dev.lamRelM, 3)} ; k<sub>crit</sub> = {fmt(r.dev.kcrit, 3)}<br />
            {r.elu.map(x => (
              <span key={x.nom}>{x.nom} : N = {fmt(x.N, 1)} kN, M<sub>y</sub> = {fmt(x.M, 2)} kN·m, M<sub>z</sub> = {fmt(x.Mz, 2)} kN·m, V = {fmt(x.V, 2)} kN
                (k<sub>mod</sub> = {fmt(x.km, 2)}) → σ<sub>c,0</sub> = {fmt(x.sc0, 2)} MPa, σ<sub>m,y</sub> = {fmt(x.sm, 2)} MPa, σ<sub>m,z</sub> = {fmt(x.smz, 2)} MPa,
                τ = 1,5V/(k<sub>cr</sub>·b·h) = {fmt(x.tau, 2)} MPa ; f<sub>c,0,d</sub> = {fmt(x.fc0d, 2)} MPa, f<sub>m,y,d</sub> = {fmt(x.fmd, 2)} MPa,
                f<sub>m,z,d</sub> = {fmt(x.fmzd, 2)} MPa, f<sub>v,d</sub> = {fmt(x.fvd, 2)} MPa<br /></span>
            ))}
            (6.23) : σ<sub>c,0</sub>/(k<sub>c,y</sub>f<sub>c,0,d</sub>) + σ<sub>m,y</sub>/f<sub>m,y,d</sub> + k<sub>m</sub>σ<sub>m,z</sub>/f<sub>m,z,d</sub> ≤ 1 ;
            (6.24) : σ<sub>c,0</sub>/(k<sub>c,z</sub>f<sub>c,0,d</sub>) + k<sub>m</sub>σ<sub>m,y</sub>/f<sub>m,y,d</sub> + σ<sub>m,z</sub>/f<sub>m,z,d</sub> ≤ 1 (k<sub>m</sub> = 0,7)
          </div>
        )}</div>
      </div>
      <div className="note">
        <strong>À vérifier :</strong> longueurs de flambement à justifier (appuis, contreventement) ; flexion déviée avec les moments maximaux des deux axes supposés dans la même section (prudent) ; terme k<sub>m</sub>σ<sub>m,z</sub>/f<sub>m,z,d</sub>
        ajouté à (6.35) par prudence ;
        classes de durée des actions selon l'annexe nationale française ; vent pris en court terme (k<sub>mod</sub> = 0,9 en classes 1 et 2) ;
        compression transversale aux appuis, assemblages et résistance au feu non traités.
      </div>
    </section>
  );
}
