"use client";

// Module Poutre en béton armé. Les calculs sont dans lib/ba/poutre.js ; ce composant ne fait que la saisie et l'affichage.
import { useMemo, useRef, useState } from "react";
import { useVue3D } from "../../vue3d-donnees.js";
import { calculerPoutreBA, EXPOSITIONS, LIMITES_FLECHE, AE_ELS, DG } from "../../../lib/ba/poutre.js";
import { CLASSES_BETON, DIAMETRES } from "../../../lib/ba/materiaux.js";
import { APPUIS, NOMS_SCHEMAS } from "../../../lib/ec3/poutre.js";
import { fmt } from "../../../lib/format.js";
import { Verdict, LigneVerif, BoutonCopier, Champ } from "../../calculs/commun/Resultats.js";
import { ChoixAppui } from "../../calculs/commun/Appuis.js";
import SchemaPoutre from "../../calculs/poutre/SchemaPoutre.js";
import Diagramme from "../../calculs/poutre/Diagramme.js";
import SectionBA from "./SectionBA.js";

const nombre = s => +s;
const PSI2 = [["0.3", "Habitation, bureaux (ψ₂ = 0,3)"], ["0.6", "Commerces, lieux de réunion (ψ₂ = 0,6)"],
  ["0.8", "Stockage (ψ₂ = 0,8)"], ["0", "Toiture, neige < 1 000 m (ψ₂ = 0)"]];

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

// "w_k", "σ_c" … : indices des libellés calculés dans lib/
function Indices({ t }) {
  return <>{t.split(/(\w_\w+)/).map((m, i) => {
    const k = m.match(/^(\w)_(\w+)$/);
    return k ? <span key={i}>{k[1]}<sub>{k[2]}</sub></span> : <span key={i}>{m}</span>;
  })}</>;
}

const val = (v, u) => `${fmt(v, u === "mm" && v < 10 ? 2 : 1)} ${u}`;

function Detail({ r }) {
  const t = r.trav, a = r.app, cd = r.cadres, b = r.bet;
  const ligneFlexion = (f, ou) => f && (
    <>Flexion {ou} : M<sub>Ed</sub> = {fmt(f.M, 1)} kN·m ; μ = M/(b·d²·f<sub>cd</sub>) = {fmt(f.mu, 4)}
      {f.double
        ? <> &gt; μ<sub>lim</sub> = {fmt(f.lim.mu, 4)} → aciers comprimés A<sub>s2</sub> = {fmt(f.As2, 0)} mm² (σ<sub>s2</sub> = {fmt(f.sigma2, 0)} MPa)</>
        : <> ≤ μ<sub>lim</sub> = {fmt(f.lim.mu, 4)} ; α = 1,25(1 − √(1 − 2μ)) = {fmt(f.alpha, 4)} ; z = d(1 − 0,4α) = {fmt(f.z, 1)} mm</>}
      {" "}; A<sub>s</sub> = {fmt(f.As, 0)} mm² → retenu max(A<sub>s</sub>, A<sub>s,min</sub>) = {fmt(f.AsReq, 0)} mm² → <strong>{f.n} HA{r.phiL}</strong>
      {" "}({fmt(f.AsProv, 0)} mm²) ; M<sub>Rd</sub> = {fmt(f.MRd, 1)} kN·m<br /></>
  );
  const ligneEls = (e, ou) => e && (
    <>ELS {ou} : M<sub>car</sub> = {fmt(e.Mc, 1)} kN·m, M<sub>qp</sub> = {fmt(e.Mq, 1)} kN·m ; x = {fmt(e.car.x, 1)} mm ;
      σ<sub>c,car</sub> = {fmt(e.car.sigmaC, 2)} MPa ; σ<sub>c,qp</sub> = {fmt(e.qp.sigmaC, 2)} MPa ; σ<sub>s,car</sub> = {fmt(e.car.sigmaS, 1)} MPa ;
      σ<sub>s,qp</sub> = {fmt(e.qp.sigmaS, 1)} MPa<br />
      Fissures ({ou}) : h<sub>c,eff</sub> = {fmt(e.fis.hcEff, 1)} mm ; ρ<sub>p,eff</sub> = {fmt(e.fis.rho, 4)} ; ε<sub>sm</sub> − ε<sub>cm</sub> = {fmt(e.fis.deps * 1e3, 3)} ‰ ;
      s<sub>r,max</sub> = {fmt(e.fis.srMax, 1)} mm{e.fis.espaceLarge && " (barres espacées de plus de 5(c + φ/2) : éq. 7.14)"} ;
      w<sub>k</sub> = <strong>{fmt(e.fis.wk, 3)} mm</strong> ≤ {fmt(r.wmax, 1)} mm<br /></>
  );
  return (
    <div className="formula">
      Béton C{r.fck} : f<sub>cd</sub> = {fmt(b.fcd, 2)} MPa ; f<sub>ctm</sub> = {fmt(b.fctm, 2)} MPa ; E<sub>cm</sub> = {fmt(b.Ecm, 0)} MPa —
      Acier B{r.fyk} : f<sub>yd</sub> = {fmt(r.ac.fyd, 1)} MPa<br />
      d = h − c − φ<sub>t</sub> − φ<sub>l</sub>/2 = <strong>{fmt(r.dUtile, 1)} mm</strong> ; d<sub>2</sub> = {fmt(r.d2, 1)} mm ;
      A<sub>s,min</sub> = max(0,26·f<sub>ctm</sub>/f<sub>yk</sub> ; 0,0013)·b·d = {fmt(r.AsMin, 0)} mm²<br />
      Charges : g = {fmt(r.gk, 2)} + poids propre {fmt(r.gPP, 2)} = {fmt(r.G, 2)} kN/m ; q = {fmt(r.qk, 2)} kN/m ;
      ELU 1,35G + 1,5Q ; ELS caractéristique G + Q ; quasi permanent G + ψ<sub>2</sub>Q (ψ<sub>2</sub> = {fmt(r.psi2, 1)}) — {NOMS_SCHEMAS[r.schema]}<br /><br />
      {ligneFlexion(t, "en travée")}
      {ligneFlexion(a, "sur appui")}
      <br />
      Effort tranchant : V<sub>Ed</sub> = {fmt(r.VEd, 1)} kN ; V<sub>Rd,c</sub> = {fmt(cd.VRdc, 1)} kN (k = {fmt(cd.k, 3)}, ρ<sub>l</sub> = {fmt(cd.rhoL, 4)})
      {cd.sansCalcul ? <> ≥ V<sub>Ed</sub> : armatures minimales</> : <> &lt; V<sub>Ed</sub> : armatures d'effort tranchant calculées</>}<br />
      z = 0,9d = {fmt(cd.z, 1)} mm ; ν<sub>1</sub> = 0,6(1 − f<sub>ck</sub>/250) = {fmt(cd.nu1, 3)} ; θ = {fmt(cd.theta * 180 / Math.PI, 1)}° (cot θ = {fmt(cd.cot, 2)}) ;
      V<sub>Rd,max</sub> = {fmt(cd.VRdMax, 1)} kN<br />
      A<sub>sw</sub>/s = max(V<sub>Ed</sub>/(z·f<sub>ywd</sub>·cot θ) ; ρ<sub>w,min</sub>·b<sub>w</sub>) = {fmt(cd.AswS, 3)} mm²/mm (ρ<sub>w,min</sub> = {fmt(cd.rhoWmin * 1e3, 2)} ‰) ;
      cadre HA{r.phiT}, {r.brins} brins : A<sub>sw</sub> = {fmt(cd.Asw, 1)} mm² → s ≤ {fmt(cd.sReq, 0)} mm ; s<sub>max</sub> = 0,75d = {fmt(cd.sMax, 0)} mm →
      <strong> espacement retenu {cd.sAdopte} mm</strong> ; V<sub>Rd,s</sub> = {fmt(cd.VRds, 1)} kN ; décalage de la courbe des moments a<sub>l</sub> = z·cot θ/2 = {fmt(cd.aL, 0)} mm<br /><br />
      Contraintes de service avec α<sub>e</sub> = {AE_ELS} (section fissurée, béton tendu négligé)<br />
      {ligneEls(r.elsTrav, "en travée")}
      {ligneEls(r.elsApp, "sur appui")}
      <br />
      Flèche : E<sub>c,eff</sub> = E<sub>cm</sub>/(1 + φ) = {fmt(r.Eeff, 0)} MPa (φ = {fmt(r.fluage, 1)}) ; M<sub>cr</sub> = f<sub>ctm</sub>·b·h²/6 = {fmt(r.Mcr, 1)} kN·m ;
      courbure 1/r = ζ/r<sub>II</sub> + (1 − ζ)/r<sub>I</sub>, ζ = 1 − 0,5(M<sub>cr</sub>/M)² ; δ = ∫ m̄·(1/r) dx → <strong>{fmt(r.fleche, 2)} mm</strong>
      ≤ L/{r.limFleche} = {fmt(r.flecheLim, 1)} mm
    </div>
  );
}

let prochainId = 1;

export default function ModulePoutreBA() {
  const [b, setB] = useState("250"), [h, setH] = useState("500");
  const [fck, setFck] = useState("25"), [c, setC] = useState("30");
  const [phiL, setPhiL] = useState("16"), [phiT, setPhiT] = useState("8"), [brins, setBrins] = useState("2");
  const [expo, setExpo] = useState("XC1");
  const [L, setL] = useState("6"), [gk, setGk] = useState("10"), [qk, setQk] = useState("8");
  const [psi2, setPsi2] = useState("0.3"), [pp, setPp] = useState(true);
  const [fluage, setFluage] = useState("2"), [lim, setLim] = useState("250");
  const [appuis, setAppuis] = useState({ gauche: "articulation", droite: "appui" });
  const [charges, setCharges] = useState([]);
  const refResultats = useRef(null), refDetail = useRef(null);
  const changerAppui = (cote, type) => setAppuis(q => ({ ...q, [cote]: type }));

  const chargesNum = charges.map(q => ({ ...q, type: "p", valeur: nombre(q.valeur), position: nombre(q.position) }));
  const r = useMemo(() => calculerPoutreBA({
    b: nombre(b), h: nombre(h), L: nombre(L), appuis, gk: nombre(gk), qk: nombre(qk), psi2: nombre(psi2), charges: chargesNum,
    poidsPropre: pp, fck: nombre(fck), fyk: 500, c: nombre(c), phiL: nombre(phiL), phiT: nombre(phiT), brins: nombre(brins),
    fluage: nombre(fluage), expo, limFleche: nombre(lim),
  }), [b, h, L, appuis, gk, qk, psi2, charges, pp, fck, c, phiL, phiT, brins, fluage, expo, lim]); // eslint-disable-line react-hooks/exhaustive-deps

  const ajouter = () => setCharges(cs => [...cs, { id: prochainId++, valeur: "20", position: "3", nature: "Q" }]);
  const modifier = (id, champ, v) => setCharges(cs => cs.map(q => q.id === id ? { ...q, [champ]: v } : q));
  const supprimer = id => setCharges(cs => cs.filter(q => q.id !== id));
  const diam = DIAMETRES.map(v => [String(v), `HA${v}`]);

  useVue3D("ba-poutre", { b, h, L, c, phiL, phiT, appuis, nInf: r?.nInf || undefined, nSup: r?.nSup || undefined, sCadres: r?.cadres?.sAdopte || undefined });
  return (
    <section id="ba-poutre" className="panel active">
      <div className="card">
        <h2>1. Section et matériaux</h2>
        <div className="grid">
          <Champ id="ba-b" label="Largeur b (mm)" valeur={b} onChange={setB} min="100" step="10" />
          <Champ id="ba-h" label="Hauteur h (mm)" valeur={h} onChange={setH} min="150" step="10" />
          <Choix id="ba-beton" label="Classe de béton" valeur={fck} onChange={setFck} options={CLASSES_BETON.map(q => [String(q.fck), q.nom])} />
          <Choix id="ba-acier" label="Acier" valeur="500" onChange={() => {}} options={[["500", "B500 (classe B), fyk = 500 MPa"]]} />
          <Choix id="ba-expo" label="Classe d'exposition" valeur={expo} onChange={setExpo}
            options={Object.entries(EXPOSITIONS).map(([k, e]) => [k, e.nom])} aide={<>Fixe w<sub>max</sub> (tableau 7.1NF) et la limite 0,6f<sub>ck</sub> (XD, XS, XF).</>} />
          <Champ id="ba-c" label="Enrobage nominal des cadres c (mm)" valeur={c} onChange={setC} min="10" step="5"
            aide={<>c<sub>nom</sub> = c<sub>min</sub> + Δc<sub>dev</sub> selon la classe d'exposition et la classe structurale (§4.4.1), à déterminer.</>} />
          <Choix id="ba-phil" label="Diamètre des barres longitudinales" valeur={phiL} onChange={setPhiL} options={diam.filter(([v]) => +v >= 10)} />
          <Choix id="ba-phit" label="Diamètre des cadres" valeur={phiT} onChange={setPhiT} options={diam.filter(([v]) => +v <= 12)} />
          <Champ id="ba-brins" label="Nombre de brins par cours de cadres" valeur={brins} onChange={setBrins} min="2" step="1" />
        </div>
      </div>

      <div className="card">
        <h2>2. Portée, appuis et charges</h2>
        <div className="grid">
          <Champ id="ba-L" label="Portée L (m)" valeur={L} onChange={setL} min="0.5" step="0.1" />
          <ChoixAppui id="ba-appui-g" label="Appui gauche (A)" valeur={appuis.gauche} onChange={v => changerAppui("gauche", v)} options={APPUIS} />
          <ChoixAppui id="ba-appui-d" label="Appui droit (B)" valeur={appuis.droite} onChange={v => changerAppui("droite", v)} options={APPUIS} />
          <Champ id="ba-gk" label={<>Charge permanente g<sub>k</sub> hors poids propre (kN/m)</>} valeur={gk} onChange={setGk} min="0" step="0.5" />
          <Champ id="ba-qk" label={<>Charge d'exploitation q<sub>k</sub> (kN/m)</>} valeur={qk} onChange={setQk} min="0" step="0.5" />
          <Choix id="ba-psi2" label="Catégorie d'usage (combinaison quasi permanente)" valeur={psi2} onChange={setPsi2} options={PSI2} />
          <Champ id="bp-fluage" label="Coefficient de fluage φ(∞, t₀)" valeur={fluage} onChange={setFluage} min="0" step="0.1"
            aide="Environ 2 à 3 en intérieur (figure 3.1) : à préciser selon l'âge au chargement et l'humidité." />
          <Choix id="ba-flech" label="Limite de flèche (quasi permanente)" valeur={lim} onChange={setLim} options={LIMITES_FLECHE.map(n => [String(n), `L/${n}`])}
            aide="L/250 : aspect ; L/500 : éléments fragiles portés (§7.4.1)." />
        </div>
        <div style={{ display: "flex", gap: 18, flexWrap: "wrap", marginTop: 12, fontSize: ".88rem" }}>
          <label className="case"><input id="ba-pp" type="checkbox" checked={pp} onChange={e => setPp(e.target.checked)} /> <span>Ajouter le poids propre (25 kN/m³)</span></label>
        </div>
        <div style={{ overflowX: "auto", marginTop: 12 }}>
          <table>
            <thead><tr><th>Charge ponctuelle</th><th>Valeur (kN)</th><th>Position a (m)</th><th>Nature</th><th></th></tr></thead>
            <tbody id="ba-list">
              {charges.map((q, i) => (
                <tr key={q.id}>
                  <td>P{i + 1}</td>
                  <td><input type="number" step="1" value={q.valeur} onChange={e => modifier(q.id, "valeur", e.target.value)} /></td>
                  <td><input type="number" min="0" step="0.1" value={q.position} onChange={e => modifier(q.id, "position", e.target.value)} /></td>
                  <td>
                    <select value={q.nature} onChange={e => modifier(q.id, "nature", e.target.value)}>
                      <option value="Q">Exploitation Q</option><option value="G">Permanente G</option>
                    </select>
                  </td>
                  <td><button className="del" title="Supprimer" onClick={() => supprimer(q.id)}>✕</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="actions"><button className="copy" id="ba-add" onClick={ajouter}>+ Charge ponctuelle</button></div>
        {nombre(L) > 0 && (
          <div id="ba-schema" style={{ marginTop: 12 }}>
            <SchemaPoutre L={nombre(L)} gk={nombre(gk) + (r.erreur ? 0 : r.gPP)} qk={nombre(qk)} charges={chargesNum} appuis={appuis} onAppui={changerAppui} />
          </div>
        )}
      </div>

      <div className="card" ref={refResultats}>
        <h2>3. Résultats</h2>
        <div id="ba-verdict"><Verdict erreur={r.erreur} ok={r.ok} tauxMax={r.tauxMax} /></div>
        <div style={{ overflowX: "auto" }}>
          <table>
            <thead><tr><th>Vérification</th><th>Sollicitation</th><th>Résistance / limite</th><th>Taux</th><th></th></tr></thead>
            <tbody id="ba-res">{!r.erreur && r.verifs.map(v => (
              <LigneVerif key={v.cle} nom={<><Indices t={v.nom} /><div className="hint">EN 1992-1-1 {v.ref}</div></>} taux={v.taux}
                sol={val(v.sol, v.unite)} res={val(v.res, v.unite)} />
            ))}</tbody>
          </table>
        </div>
        {!r.erreur && (
          <div className="note">
            <strong>Ferraillage proposé :</strong>{" "}
            {r.nInf > 0 ? <>{r.nInf} HA{r.phiL} en partie inférieure ({fmt(r.AsInf, 0)} mm²)</> : "pas d'aciers inférieurs calculés (montage)"} ;{" "}
            {r.nSup > 0 ? <>{r.nSup} HA{r.phiL} en partie supérieure ({fmt(r.AsSup, 0)} mm²)</> : "pas d'aciers supérieurs calculés (montage)"} ;{" "}
            cadres HA{r.phiT} à {r.brins} brins, espacement {r.cadres.sAdopte} mm au droit de l'effort tranchant maximal.
            <br /><strong>Hypothèses :</strong> section rectangulaire (table de compression non prise en compte), un lit d'aciers, appuis
            parfaits ({NOMS_SCHEMAS[r.schema]}), moments élastiques sans redistribution. V<sub>Ed</sub> pris à l'axe de l'appui (sans réduction
            à d du nu) : côté sécurité. Arrêts de barres, ancrages et recouvrements non traités.
          </div>
        )}
        <div className="actions"><BoutonCopier refResultats={refResultats} refDetail={refDetail} desactive={!!r.erreur} /></div>
      </div>

      {!r.erreur && (
        <>
          <div className="card"><h2>Coupe et ferraillage</h2>
            <div id="ba-coupe"><SectionBA b={r.b} h={r.h} c={r.c} phiL={r.phiL} phiT={r.phiT} nInf={r.nInf} nSup={r.nSup} sCadres={r.cadres.sAdopte} /></div>
          </div>
          <div className="card"><h2>Diagrammes (ELU) et flèche (ELS quasi permanent)</h2>
            <Diagramme titre="Moment fléchissant M(x) (kN·m)" X={r.elu.X} Y={r.elu.M} unite="kN·m" couleur="#b42318" />
            <div style={{ marginTop: 10 }}>
              <Diagramme titre="Effort tranchant V(x) (kN)" X={r.elu.X} Y={r.elu.V} unite="kN" couleur="#1f5fa8" resistance={r.cadres.VRds} symetrique />
            </div>
            <div style={{ marginTop: 10 }}>
              <Diagramme titre="Flèche δ(x) (mm), vers le bas" X={r.elu.X} Y={r.D.map(v => -v * 1000)} unite="mm" couleur="#157347" />
            </div>
            <div className="hint" style={{ marginTop: 8 }}>
              Moment positif vers le haut (fibre inférieure tendue). Pointillés : V<sub>Rd,s</sub> des cadres à l'espacement retenu.
            </div>
          </div>
        </>
      )}

      <div className="card"><h2>Détail des calculs</h2>
        <div id="ba-detail" ref={refDetail}>{!r.erreur && <Detail r={r} />}</div>
      </div>

      <div className="note">
        <strong>À vérifier :</strong> enrobage nominal (§4.4.1, à justifier selon l'exposition et la classe structurale) ;
        v<sub>min</sub> = 0,053/γ<sub>c</sub>·k<sup>3/2</sup>·f<sub>ck</sub><sup>1/2</sup> pour les poutres (AN française) ; coefficient d'équivalence
        α<sub>e</sub> = {AE_ELS} pour les contraintes de service (usage français, l'EC2 ne le fixe pas) ; espacement des barres
        avec un granulat de {DG} mm ; flèche : section non fissurée sans les aciers, retrait non pris en compte, β = 0,5 (charges
        de longue durée) ; pour une console, la limite de flèche se rapporte usuellement à 2L.
        <br /><strong>Non traités :</strong> poutres en T, plusieurs lits d'armatures, torsion, redistribution des moments, arrêts de
        barres et ancrages (§8.4, §9.2.1.3), armatures de peau, effort normal, situations sismiques et d'incendie.
      </div>
    </section>
  );
}
