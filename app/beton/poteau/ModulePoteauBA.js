"use client";

// Module Poteau en béton armé. Les calculs sont dans lib/ba/poteau.js ; ce composant ne fait que la saisie et l'affichage.
import { useMemo, useRef, useState } from "react";
import { useVue3D } from "../../vue3d-donnees.js";
import { calculerPoteauBA, courbeInteraction } from "../../../lib/ba/poteau.js";
import { CLASSES_BETON, DIAMETRES } from "../../../lib/ba/materiaux.js";
import { PIEDS, TETES, longueurFlambement } from "../../../lib/ec3/poteau.js";
import { fmt } from "../../../lib/format.js";
import { Verdict, LigneVerif, BoutonCopier, Champ } from "../../calculs/commun/Resultats.js";
import { ChoixAppui } from "../../calculs/commun/Appuis.js";
import { SchemaPoteau } from "../../calculs/poteau/Graphiques.js";
import { CoupePoteau, Interaction } from "./GraphiquesPoteauBA.js";

const nombre = s => +s;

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
  return <>{t.split(/(\w_[\w,]+)/).map((m, i) => {
    const k = m.match(/^(\w)_([\w,]+)$/);
    return k ? <span key={i}>{k[1]}<sub>{k[2]}</sub></span> : <span key={i}>{m}</span>;
  })}</>;
}

const kNm = v => fmt(v / 1e6, 1);

function DetailAxe({ nom, q, plan }) {
  return (
    <>
      <strong>Axe {nom}</strong> : l<sub>0</sub> = {fmt(plan.K, plan.K === 0.699 ? 3 : 2)}·L = {fmt(plan.l0, 2)} m ; i = {fmt(q.i, 1)} mm ;
      λ = l<sub>0</sub>/i = <strong>{fmt(q.lam, 1)}</strong> ; n = {fmt(q.n, 3)} ; r<sub>m</sub> = {fmt(q.rm, 2)} ; C = {fmt(q.C, 2)}
      {plan.deplacable && " (nœuds déplaçables)"} ; A = 1/(1 + 0,2φ<sub>ef</sub>) = {fmt(q.A, 3)} ; B = √(1 + 2ω) = {fmt(q.B, 3)} ;
      λ<sub>lim</sub> = 20·A·B·C/√n = <strong>{fmt(q.lamLim, 1)}</strong>
      {q.secondOrdreActif ? " → second ordre pris en compte" : " → second ordre négligeable"}<br />
      Imperfection e<sub>i</sub> = l<sub>0</sub>/400 = {fmt(q.ei, 1)} mm : M<sub>02</sub> = {kNm(q.M02i)} kN·m, M<sub>01</sub> = {kNm(q.M01i)} kN·m ;
      M<sub>0e</sub> = {kNm(q.M0e)} kN·m ; e<sub>0</sub> = max(h/30 ; 20) = {fmt(q.e0, 1)} mm<br />
      {q.detail && <>Courbure nominale : ω = {fmt(q.detail.omega, 3)} ; K<sub>r</sub> = {fmt(q.detail.Kr, 3)} ; K<sub>φ</sub> = {fmt(q.detail.Kphi, 3)} ;
        1/r = {fmt(q.detail.courbure * 1e6, 2)}·10⁻⁶ mm⁻¹ ; e<sub>2</sub> = (1/r)·l<sub>0</sub>²/10 = {fmt(q.detail.e2, 1)} mm ;
        M<sub>2</sub> = {kNm(q.M2)} kN·m<br /></>}
      M<sub>Ed</sub> = <strong>{kNm(q.MEd)} kN·m</strong> ; M<sub>Rd</sub>(N<sub>Ed</sub>) = <strong>{kNm(q.MRd)} kN·m</strong><br /><br />
    </>
  );
}

export default function ModulePoteauBA() {
  const [b, setB] = useState("300"), [h, setH] = useState("300"), [L, setL] = useState("3.5");
  const [fck, setFck] = useState("25"), [c, setC] = useState("30");
  const [phiL, setPhiL] = useState("14"), [phiT, setPhiT] = useState("8"), [phiEf, setPhiEf] = useState("1");
  const [NEd, setNEd] = useState("1200");
  const [MyT, setMyT] = useState("30"), [MyP, setMyP] = useState("-15"), [MzT, setMzT] = useState("0"), [MzP, setMzP] = useState("0");
  const [memes, setMemes] = useState(true);
  const [appuis, setAppuis] = useState({ y: { pied: "encastre", tete: "articulee" }, z: { pied: "encastre", tete: "articulee" } });
  const refResultats = useRef(null), refDetail = useRef(null);
  const changerAppui = (plan, ext, val) => setAppuis(a => memes
    ? { y: { ...a.y, [ext]: val }, z: { ...a.y, [ext]: val } }
    : { ...a, [plan]: { ...a[plan], [ext]: val } });
  const basculerMemes = v => { setMemes(v); if (v) setAppuis(a => ({ y: a.y, z: { ...a.y } })); };

  const r = useMemo(() => calculerPoteauBA({
    b: nombre(b), h: nombre(h), L: nombre(L), appuis, NEd: nombre(NEd), MyTete: nombre(MyT), MyPied: nombre(MyP),
    MzTete: nombre(MzT), MzPied: nombre(MzP), fck: nombre(fck), fyk: 500, c: nombre(c), phiL: nombre(phiL), phiT: nombre(phiT),
    phiEf: nombre(phiEf),
  }), [b, h, L, appuis, NEd, MyT, MyP, MzT, MzP, fck, c, phiL, phiT, phiEf]);

  const courbes = useMemo(() => {
    if (r.erreur) return null;
    const A = Math.PI * r.phiL ** 2 / 4;
    return {
      y: courbeInteraction(r.h, r.b, r.pos.map(p => ({ y: p.v, A })), r.bet, r.ac),
      z: courbeInteraction(r.b, r.h, r.pos.map(p => ({ y: p.u, A })), r.bet, r.ac),
    };
  }, [r]);

  const kY = longueurFlambement(appuis.y.pied, appuis.y.tete), kZ = longueurFlambement(appuis.z.pied, appuis.z.tete);
  const diam = DIAMETRES.map(v => [String(v), `HA${v}`]);

  useVue3D("ba-poteau", { b, h, L, c, phiL, phiT, pos: r?.pos, sCadres: r?.sCadres });
  return (
    <section id="ba-poteau" className="panel active">
      <div className="card">
        <h2>1. Section, matériaux et efforts</h2>
        <div className="grid">
          <Champ id="bp-b" label="Largeur b (mm, selon z)" valeur={b} onChange={setB} min="150" step="10" />
          <Champ id="bp-h" label="Hauteur h (mm, selon y)" valeur={h} onChange={setH} min="150" step="10"
            aide={<>M<sub>y</sub> fait travailler la section sur la hauteur h ; M<sub>z</sub> sur la largeur b.</>} />
          <Choix id="bp-beton" label="Classe de béton" valeur={fck} onChange={setFck} options={CLASSES_BETON.map(q => [String(q.fck), q.nom])} />
          <Choix id="bp-acier" label="Acier" valeur="500" onChange={() => {}} options={[["500", "B500 (classe B), fyk = 500 MPa"]]} />
          <Champ id="bp-c" label="Enrobage nominal des cadres c (mm)" valeur={c} onChange={setC} min="10" step="5" />
          <Choix id="bp-phil" label="Diamètre des barres longitudinales" valeur={phiL} onChange={setPhiL} options={diam.filter(([v]) => +v >= 10)} />
          <Choix id="bp-phit" label="Diamètre des cadres" valeur={phiT} onChange={setPhiT} options={diam.filter(([v]) => +v <= 12)} />
          <Champ id="bp-N" label={<>Effort normal de compression N<sub>Ed</sub> (kN, ELU)</>} valeur={NEd} onChange={setNEd} min="0" step="10" />
          <Champ id="bp-MyT" label={<>M<sub>y</sub> en tête (kN·m, 1<sup>er</sup> ordre)</>} valeur={MyT} onChange={setMyT} step="5" />
          <Champ id="bp-MyP" label={<>M<sub>y</sub> en pied (kN·m)</>} valeur={MyP} onChange={setMyP} step="5" />
          <Champ id="bp-MzT" label={<>M<sub>z</sub> en tête (kN·m)</>} valeur={MzT} onChange={setMzT} step="5" />
          <Champ id="bp-MzP" label={<>M<sub>z</sub> en pied (kN·m)</>} valeur={MzP} onChange={setMzP} step="5" />
          <Champ id="bp-phief" label={<>Coefficient de fluage effectif φ<sub>ef</sub></>} valeur={phiEf} onChange={setPhiEf} min="0" step="0.1"
            aide="φef = φ(∞,t0)·M0Eqp/M0Ed (§5.8.4), de l'ordre de 1 à 2." />
        </div>
        <div className="hint" style={{ marginTop: 10 }}>
          Mêmes signes en tête et en pied : courbure simple ; signes opposés : courbure double. Efforts de calcul ELU, poids propre compris dans N<sub>Ed</sub>.
        </div>
      </div>

      <div className="card">
        <h2>2. Hauteur et appuis</h2>
        <div className="grid">
          <Champ id="bp-L" label="Hauteur libre du poteau L (m)" valeur={L} onChange={setL} min="0.5" step="0.1" />
          <ChoixAppui id="bp-pied-y" label={memes ? "Pied (deux plans)" : "Pied, flexion autour de y"} valeur={appuis.y.pied}
            onChange={v => changerAppui("y", "pied", v)} options={PIEDS} />
          <ChoixAppui id="bp-tete-y" label={memes ? "Tête (deux plans)" : "Tête, flexion autour de y"} valeur={appuis.y.tete}
            onChange={v => changerAppui("y", "tete", v)} options={TETES} />
          {!memes && <>
            <ChoixAppui id="bp-pied-z" label="Pied, flexion autour de z" valeur={appuis.z.pied} onChange={v => changerAppui("z", "pied", v)} options={PIEDS} />
            <ChoixAppui id="bp-tete-z" label="Tête, flexion autour de z" valeur={appuis.z.tete} onChange={v => changerAppui("z", "tete", v)} options={TETES} />
          </>}
        </div>
        <div style={{ display: "flex", gap: 18, flexWrap: "wrap", marginTop: 12, fontSize: ".88rem" }}>
          <label className="case"><input id="bp-memes" type="checkbox" checked={memes} onChange={e => basculerMemes(e.target.checked)} /> <span>Mêmes appuis dans les deux plans</span></label>
        </div>
        <div id="bp-schema" style={{ marginTop: 12 }}>
          <SchemaPoteau N={nombre(NEd)} H={nombre(L)} Ly={(kY.K ?? NaN) * nombre(L)} Lz={(kZ.K ?? NaN) * nombre(L)}
            conditions={{ y: { ...appuis.y, K: kY.K ?? NaN }, z: { ...appuis.z, K: kZ.K ?? NaN } }} onAppui={changerAppui}
            moments={{ MyT: nombre(MyT), MyP: nombre(MyP), MzT: nombre(MzT), MzP: nombre(MzP) }} />
        </div>
        <div className="hint">
          Longueurs efficaces l<sub>0</sub> = K·L d'un poteau isolé aux appuis parfaits (K = 1 ; 0,7 ; 0,5 ; 2…). Pour un poteau de portique,
          l<sub>0</sub> dépend de la rigidité des poutres (§5.8.3.2, éq. 5.15 et 5.16) : à vérifier.
        </div>
      </div>

      <div className="card" ref={refResultats}>
        <h2>3. Résultats</h2>
        <div id="bp-verdict"><Verdict erreur={r.erreur} ok={r.ok} tauxMax={r.tauxMax}
          message={!r.erreur && !r.trouve ? "Aucune disposition ne convient : augmenter la section ou le diamètre" : undefined} /></div>
        <div style={{ overflowX: "auto" }}>
          <table>
            <thead><tr><th>Vérification</th><th>Sollicitation</th><th>Résistance / limite</th><th>Taux</th><th></th></tr></thead>
            <tbody id="bp-res">{!r.erreur && r.verifs.map(v => (
              <LigneVerif key={v.cle} nom={<><Indices t={v.nom} /><div className="hint">EN 1992-1-1 {v.ref}</div></>} taux={v.taux}
                sol={`${fmt(v.sol, v.unite ? 1 : 3)} ${v.unite}`} res={`${fmt(v.res, v.unite ? 1 : 2)} ${v.unite}`} />
            ))}</tbody>
          </table>
        </div>
        {!r.erreur && (
          <div className="note">
            <strong>Ferraillage {r.trouve ? "proposé" : "le plus résistant essayé"} :</strong> {r.n} HA{r.phiL} ({fmt(r.As, 0)} mm², soit
            {" "}{fmt(r.As / r.Ac * 100, 2)} % de la section) : {r.nb} barres sur chaque face de largeur b, {r.nh} sur chaque face de hauteur h ;
            cadres HA{r.phiT} espacés de {r.sCadres} mm au plus, {r.sCadresAbouts} mm sur une hauteur égale à max(b ; h) près des
            poutres et dalles et dans les zones de recouvrement (§9.5.3(4)).
            <br /><strong>Hypothèses :</strong> diagramme rectangulaire du béton (pivot ε<sub>c3</sub> = 1,75 ‰ en compression centrée),
            acier à palier horizontal, ferraillage symétrique ; second ordre par la courbure nominale (c = 10) ; flexion déviée par
            l'éq. (5.39), appliquée même quand les conditions (5.38) permettraient de s'en dispenser (côté sécurité).
          </div>
        )}
        <div className="actions"><BoutonCopier refResultats={refResultats} refDetail={refDetail} desactive={!!r.erreur} /></div>
      </div>

      {!r.erreur && (
        <>
          <div className="card"><h2>Coupe et ferraillage</h2>
            <div id="bp-coupe"><CoupePoteau b={r.b} h={r.h} c={r.c} phiL={r.phiL} phiT={r.phiT} pos={r.pos} sCadres={r.sCadres} /></div>
          </div>
          <div className="card"><h2>Diagrammes d'interaction N–M</h2>
            <Interaction titre="Flexion autour de y (hauteur h)" courbe={courbes.y} NEd={r.NEd} MEd={r.y.MEd / 1e6} />
            <div style={{ marginTop: 10 }}>
              <Interaction titre="Flexion autour de z (largeur b)" courbe={courbes.z} NEd={r.NEd} MEd={r.z.MEd / 1e6} />
            </div>
            <div className="hint" style={{ marginTop: 8 }}>Le point de calcul doit se trouver à l'intérieur de la courbe pour chaque axe.</div>
          </div>
        </>
      )}

      <div className="card"><h2>Détail des calculs</h2>
        <div id="bp-detail" ref={refDetail}>{!r.erreur && (
          <div className="formula">
            Béton C{r.fck} : f<sub>cd</sub> = {fmt(r.bet.fcd, 2)} MPa — Acier B500 : f<sub>yd</sub> = {fmt(r.ac.fyd, 1)} MPa ;
            A<sub>c</sub> = {fmt(r.Ac, 0)} mm² ; distance de l'axe des barres au parement {fmt(r.a, 1)} mm<br />
            A<sub>s,min</sub> = max(0,10·N<sub>Ed</sub>/f<sub>yd</sub> ; 0,002·A<sub>c</sub>) = {fmt(r.AsMin, 0)} mm² ; A<sub>s,max</sub> = 0,04·A<sub>c</sub> = {fmt(r.AsMax, 0)} mm² ;
            N<sub>Rd</sub> (compression centrée) = {fmt(r.NRd / 1e3, 0)} kN<br /><br />
            <DetailAxe nom="y" q={r.y} plan={r.plans.y} />
            <DetailAxe nom="z" q={r.z} plan={r.plans.z} />
            Flexion déviée : N<sub>Ed</sub>/N<sub>Rd</sub> = {fmt(r.NEd * 1e3 / r.NRd, 3)} → a = {fmt(r.aExp, 2)} ;
            (M<sub>Ed,y</sub>/M<sub>Rd,y</sub>)<sup>a</sup> + (M<sub>Ed,z</sub>/M<sub>Rd,z</sub>)<sup>a</sup> = <strong>{fmt(r.devie, 3)}</strong> ≤ 1<br />
            Cadres : φ<sub>t</sub> ≥ max(6 ; φ<sub>l</sub>/4) = {fmt(r.phiTmin, 1)} mm ; s<sub>cl,t,max</sub> = min(20φ<sub>l</sub> ; min(b, h) ; 400) = {fmt(r.sMax, 0)} mm
          </div>
        )}</div>
      </div>

      <div className="note">
        <strong>À vérifier :</strong> longueurs efficaces (poteau isolé, appuis parfaits) ; φ<sub>ef</sub> ; enrobage nominal ;
        A et B de λ<sub>lim</sub> calculés à partir de φ<sub>ef</sub> et de ω (§5.8.3.1) plutôt que les valeurs par défaut 0,7 et 1,1 ;
        K<sub>r</sub> plafonné à 1 (éq. 5.36) ; c = 10 dans e<sub>2</sub> (8 serait à prendre pour un
        moment du premier ordre constant).
        <br /><strong>Non traités :</strong> sections circulaires ou en T, poteaux de portique (méthode globale), voilement par
        effort tranchant, effort tranchant (à vérifier comme une poutre si les efforts horizontaux sont importants), recouvrements,
        situations sismiques et d'incendie.
      </div>
    </section>
  );
}
