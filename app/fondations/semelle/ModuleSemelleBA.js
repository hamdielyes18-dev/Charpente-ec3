"use client";

// Module Fondations superficielles (semelle isolée, semelle filante). Calculs dans lib/ba/semelle.js.
import { useMemo, useRef, useState } from "react";
import { useVue3D } from "../../vue3d-donnees.js";
import { calculerSemelle, S_MAX } from "../../../lib/ba/semelle.js";
import { CLASSES_BETON, DIAMETRES } from "../../../lib/ba/materiaux.js";
import { fmt } from "../../../lib/format.js";
import { Verdict, LigneVerif, BoutonCopier, Champ } from "../../calculs/commun/Resultats.js";
import { PlanSemelle, CoupeSemelle } from "./GraphiquesSemelle.js";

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
  return <>{t.split(/([\p{L}\d]_[\p{L}\d,]+)/u).map((m, i) => {
    const k = m.match(/^([\p{L}\d])_([\p{L}\d,]+)$/u);
    return k ? <span key={i}>{k[1]}<sub>{k[2]}</sub></span> : <span key={i}>{m}</span>;
  })}</>;
}

export default function ModuleSemelleBA() {
  const [type, setType] = useState("isolee");
  const [a, setA] = useState("0.30"), [b, setB] = useState("0.30");
  const [G, setG] = useState("500"), [Q, setQ] = useState("200"), [MG, setMG] = useState("0"), [MQ, setMQ] = useState("0");
  const [sigma, setSigma] = useState("250"), [D, setD] = useState("1.0"), [gs, setGs] = useState("18");
  const [fck, setFck] = useState("25"), [c, setC] = useState("50"), [phi, setPhi] = useState("12");
  const [imposer, setImposer] = useState(false);
  const [Ai, setAi] = useState("2.0"), [Bi, setBi] = useState("2.0"), [hi, setHi] = useState("");
  const refResultats = useRef(null), refDetail = useRef(null);
  const filante = type === "filante";
  const u = filante ? "kN/m" : "kN", um = filante ? "kN·m/m" : "kN·m";

  const r = useMemo(() => calculerSemelle({
    type, a: nombre(a), b: filante ? nombre(a) : nombre(b), G: nombre(G), Q: nombre(Q), MG: nombre(MG), MQ: nombre(MQ),
    sigmaAdm: nombre(sigma), D: nombre(D), gammaSol: nombre(gs), fck: nombre(fck), fyk: 500, c: nombre(c), phi: nombre(phi),
    imposer: imposer ? { A: nombre(Ai), B: nombre(Bi), h: hi === "" ? NaN : nombre(hi) } : null,
  }), [type, a, b, G, Q, MG, MQ, sigma, D, gs, fck, c, phi, imposer, Ai, Bi, hi, filante]);

  const diam = DIAMETRES.filter(v => v >= 8 && v <= 25).map(v => [String(v), `HA${v}`]);

  useVue3D("ba-semelle", { type, a, b, D, A: r?.A, B: r?.B, h: r?.h });
  return (
    <section id="ba-semelle" className="panel active">
      <div className="card">
        <h2>1. Type de fondation, charges et sol</h2>
        <div className="grid">
          <Choix id="bs-type" label="Type de semelle" valeur={type} onChange={setType}
            options={[["isolee", "Semelle isolée sous poteau"], ["filante", "Semelle filante sous mur"]]} />
          <Champ id="bs-a" label={filante ? "Épaisseur du mur b (m)" : "Poteau : dimension a (m, sens A)"} valeur={a} onChange={setA} min="0.1" step="0.05" />
          {!filante && <Champ id="bs-b" label="Poteau : dimension b (m, sens B)" valeur={b} onChange={setB} min="0.1" step="0.05" />}
          <Champ id="bs-G" label={<>Charge permanente G (pied de {filante ? "mur" : "poteau"}, {u})</>} valeur={G} onChange={setG} min="0" step="10" />
          <Champ id="bs-Q" label={<>Charge d'exploitation Q ({u})</>} valeur={Q} onChange={setQ} min="0" step="10" />
          <Champ id="bs-MG" label={<>Moment permanent M<sub>G</sub> ({um}, sens A)</>} valeur={MG} onChange={setMG} step="5" />
          <Champ id="bs-MQ" label={<>Moment d'exploitation M<sub>Q</sub> ({um})</>} valeur={MQ} onChange={setMQ} step="5" />
          <Champ id="bs-sigma" label={<>Contrainte admissible du sol σ<sub>adm</sub> (kPa, ELS)</>} valeur={sigma} onChange={setSigma} min="10" step="10"
            aide="Issue du rapport géotechnique (100 kPa = 1 bar)." />
          <Champ id="bs-D" label="Profondeur d'assise D (m sous le terrain)" valeur={D} onChange={setD} min="0" step="0.1"
            aide="Hors gel : 0,50 à 0,80 m selon la région." />
          <Champ id="bs-gs" label="Poids volumique des terres γ (kN/m³)" valeur={gs} onChange={setGs} min="10" step="1" />
          <Choix id="bs-beton" label="Classe de béton" valeur={fck} onChange={setFck} options={CLASSES_BETON.map(v => [String(v.fck), v.nom])} />
          <Champ id="bs-c" label="Enrobage c (mm)" valeur={c} onChange={setC} min="20" step="5" aide="Béton coulé sur béton de propreté : 30 à 50 mm ; contre le sol : 75 mm." />
          <Choix id="bs-phi" label="Diamètre des barres" valeur={phi} onChange={setPhi} options={diam} />
        </div>
        <div style={{ display: "flex", gap: 18, flexWrap: "wrap", marginTop: 12, fontSize: ".88rem" }}>
          <label className="case"><input id="bs-imposer" type="checkbox" checked={imposer} onChange={e => setImposer(e.target.checked)} /> <span>Imposer les dimensions de la semelle (sinon : plus petite semelle qui convient)</span></label>
        </div>
        {imposer && (
          <div className="grid" style={{ marginTop: 10 }}>
            <Champ id="bs-Ai" label={filante ? "Largeur A (m)" : "Longueur A (m)"} valeur={Ai} onChange={setAi} min="0.3" step="0.05" />
            {!filante && <Champ id="bs-Bi" label="Largeur B (m)" valeur={Bi} onChange={setBi} min="0.3" step="0.05" />}
            <Champ id="bs-hi" label="Hauteur h (m, vide = automatique)" valeur={hi} onChange={setHi} min="0.2" step="0.05" />
          </div>
        )}
        <div className="hint" style={{ marginTop: 10 }}>
          Charges non pondérées au pied du {filante ? "mur (par mètre)" : "poteau"} ; le poids de la semelle et des terres au-dessus est ajouté.
          Le moment crée une excentricité dans le sens A.
        </div>
      </div>

      <div className="card" ref={refResultats}>
        <h2>2. Résultats</h2>
        <div id="bs-verdict"><Verdict erreur={r.erreur} ok={r.ok} tauxMax={r.tauxMax} /></div>
        {!r.erreur && (
          <div className="note" id="bs-dims">
            <strong>Semelle {imposer ? "imposée" : "retenue"} :</strong> {filante ? <>largeur A = {fmt(r.A, 2)} m</> : <>A × B = {fmt(r.A, 2)} × {fmt(r.B, 2)} m</>},
            hauteur h = {fmt(r.h * 1000, 0)} mm (d = {fmt(r.dA, 0)} mm)
            <br /><strong>Aciers inférieurs :</strong>{" "}
            {filante
              ? <>transversaux HA{r.phi} e = {r.nappeA.s} mm ({fmt(r.nappeA.AsProv, 0)} mm²/m) ; répartition {r.nappeB.n} HA{r.phi} sur la largeur, e = {r.nappeB.s} mm</>
              : <>// A : {r.nappeA.n} HA{r.phi} (e = {r.nappeA.s} mm) ; // B : {r.nappeB.n} HA{r.phi} (e = {r.nappeB.s} mm), au-dessus</>}
            <br /><strong>Ancrage :</strong> l<sub>b,rqd</sub> = {fmt(r.anc.lb, 0)} mm {r.crochetsA || r.crochetsB
              ? <>&gt; A/4 → barres terminées par des crochets (ou retours) aux deux extrémités</>
              : <>≤ A/4 → barres droites possibles, sans crochets</>}
            {r.hTropHaute && <><br /><strong>Attention :</strong> la semelle (h = {fmt(r.h, 2)} m) est plus haute que la profondeur d'assise D.</>}
          </div>
        )}
        <div style={{ overflowX: "auto" }}>
          <table>
            <thead><tr><th>Vérification</th><th>Sollicitation</th><th>Résistance / limite</th><th>Taux</th><th></th></tr></thead>
            <tbody id="bs-res">{!r.erreur && r.verifs.map(v => (
              <LigneVerif key={v.cle} nom={<><Indices t={v.nom} /><div className="hint">{v.ref}</div></>} taux={v.taux}
                sol={`${fmt(v.sol, v.unite === "MPa" ? 3 : v.unite === "m" ? 3 : 1)} ${v.unite}`} res={`${fmt(v.res, v.unite === "MPa" ? 3 : v.unite === "m" ? 3 : 1)} ${v.unite}`} />
            ))}</tbody>
          </table>
        </div>
        <div className="actions"><BoutonCopier refResultats={refResultats} refDetail={refDetail} desactive={!!r.erreur} /></div>
      </div>

      {!r.erreur && (
        <div className="card"><h2>Plan et coupe</h2>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
            <div id="bs-plan" style={{ flex: "1 1 320px" }}><PlanSemelle r={r} /></div>
            <div id="bs-coupe" style={{ flex: "1 1 320px" }}><CoupeSemelle r={r} /></div>
          </div>
        </div>
      )}

      <div className="card"><h2>Détail des calculs</h2>
        <div id="bs-detail" ref={refDetail}>{!r.erreur && (
          <div className="formula">
            ELS : N<sub>ser</sub> = G + Q = {fmt(r.Nser, 1)} {u} ; poids semelle + terres W = A·B·(25·h + γ·(D − h)) = {fmt(r.els.W, 1)} {u} ;
            N = {fmt(r.els.N, 1)} {u} ; e = M<sub>ser</sub>/N = {fmt(r.els.e, 3)} m<br />
            Meyerhof : A′ = A − 2e = {fmt(r.els.Ar, 3)} m ; q = N/(A′·B) = <strong>{fmt(r.els.q, 1)} kPa</strong> ≤ σ<sub>adm</sub> = {fmt(r.sigmaAdm, 0)} kPa<br />
            Hauteur de semelle rigide : d ≥ max(A − a ; B − b)/4, h multiple de 50 mm, ≥ 200 mm → h = {fmt(r.h * 1000, 0)} mm ;
            d<sub>A</sub> = h − c − φ/2 = {fmt(r.dA, 0)} mm{!r.filante && <> ; d<sub>B</sub> = d<sub>A</sub> − φ = {fmt(r.dB, 0)} mm</>}<br /><br />
            ELU : N<sub>u</sub> = 1,35G + 1,5Q = {fmt(r.Nu, 1)} {u} ; M<sub>u</sub> = {fmt(r.Mu, 1)} {um} ; e<sub>u</sub> = {fmt(r.eu, 3)} m
            (A/6 = {fmt(r.A / 6, 3)} m) ; contrainte ELU au sol (information) q<sub>u</sub> = {fmt(r.qu, 1)} kPa<br />
            Sens A, {r.dirA.methode === "bielles"
              ? <>méthode des bielles : N′ = N<sub>u</sub>·(1 + 3e<sub>u</sub>/A) = {fmt(r.dirA.Nc, 1)} {u} ; A<sub>s</sub> = N′·(A − a)/(8·d·f<sub>yd</sub>) = <strong>{fmt(r.dirA.As, 0)} mm²{r.filante ? "/m" : ""}</strong></>
              : <>tirant de l'EN 1992-1-1 §9.8.2.2 (e<sub>u</sub> &gt; A/6) : M<sub>1</sub> = R·z<sub>e</sub> à 0,15a à l'intérieur du poteau (diagramme triangulaire) = {fmt(r.dirA.M1, 1)} {um} ;
                A<sub>s</sub> = M<sub>1</sub>/(0,9·d·f<sub>yd</sub>) = <strong>{fmt(r.dirA.As, 0)} mm²</strong></>}
            {" "}; minimum max(0,26f<sub>ctm</sub>/f<sub>yk</sub> ; 0,0013)·B·d = {fmt(r.AsMinA, 0)} mm² → {fmt(r.AsA, 0)} mm²<br />
            {r.filante
              ? <>Répartition (parallèle au mur) : A<sub>s</sub>·A/4 = {fmt(r.AsB, 0)} mm² sur la largeur A</>
              : <>Sens B, bielles : A<sub>s</sub> = N<sub>u</sub>·(B − b)/(8·d<sub>B</sub>·f<sub>yd</sub>) = {fmt(r.dirB.As, 0)} mm² ; minimum {fmt(r.AsMinB, 0)} mm² → {fmt(r.AsB, 0)} mm²</>}
            <br />Espacement des barres ≤ {S_MAX} mm (choix constructif) ; ancrage f<sub>bd</sub> = 2,25·f<sub>ctd</sub> = {fmt(r.anc.fbd, 2)} MPa ;
            l<sub>b,rqd</sub> = φ/4·f<sub>yd</sub>/f<sub>bd</sub> = {fmt(r.anc.lb, 0)} mm ; A/4 = {fmt(r.A * 250, 0)} mm
            {r.tranchant && <><br /><br />
              Effort tranchant (section à d du nu du mur) : console de {fmt(r.tranchant.Lv * 1000, 0)} mm ;
              V<sub>Ed</sub> = {fmt(r.tranchant.VEd, 1)} kN/m ; k = {fmt(r.tranchant.k, 3)} ; ρ<sub>l</sub> = {fmt(r.tranchant.rhoL * 100, 3)} % ;
              v<sub>min</sub> = 0,035k<sup>1,5</sup>·√f<sub>ck</sub> = {fmt(r.tranchant.vmin, 3)} MPa ;
              V<sub>Rd,c</sub> = <strong>{fmt(r.tranchant.VRdc, 1)} kN/m</strong></>}
            {r.poin?.pire && <><br /><br />
              Poinçonnement : σ<sub>net</sub> = N<sub>u</sub>/(A·B) = {fmt(r.poin.sigma, 1)} kPa ; contour critique à a = {fmt(r.poin.pire.x, 0)} mm du nu ;
              u = {fmt(r.poin.pire.u, 0)} mm ; V<sub>red</sub> = N<sub>u</sub> − σ·aire = {fmt(r.poin.pire.Vred, 1)} kN ;
              v<sub>Ed</sub> = V<sub>red</sub>/(u·d) = {fmt(r.poin.pire.vEd, 3)} MPa ; v<sub>Rd</sub> = v<sub>Rd,c</sub>·2d/a = {fmt(r.poin.vc, 3)}·2d/a = {fmt(r.poin.pire.vRd, 3)} MPa
            </>}
          </div>
        )}</div>
      </div>

      <div className="note">
        <strong>Hypothèses et points à vérifier :</strong> la contrainte admissible σ<sub>adm</sub> doit venir de l'étude géotechnique (mission G2) ;
        dimensionnement à l'ELS sur la contrainte uniforme de Meyerhof, sans vérification de portance ELU selon EN 1997-1 (facteurs
        partiels R) ni des tassements ; pas de glissement (effort horizontal non pris en compte). Semelle rigide : aciers par la méthode
        des bielles et tirants (EN 1992-1-1 §5.6.4), tirant de l'EN 1992-1-1 §9.8.2.2 pour e &gt; A/6 ; moment dans un seul sens. Charge du mur de la semelle
        filante uniforme. Radiers non traités.
      </div>
    </section>
  );
}
