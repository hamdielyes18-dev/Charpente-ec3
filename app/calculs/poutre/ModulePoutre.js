"use client";

// Module Poutre en React. Les calculs sont dans lib/ec3/poutre.js ; ce composant ne fait que la saisie et l'affichage.
import { useMemo, useRef, useState } from "react";
import { useVue3D, geo } from "../../vue3d-donnees.js";
import { SECTIONS as PROFILS, NB_LAMINES } from "../../../lib/ec3/tubes.js";
import { calculerPoutre, LIMITES_FLECHE, APPUIS, NOMS_SCHEMAS } from "../../../lib/ec3/poutre.js";
import { fmt } from "../../../lib/format.js";
import Diagramme from "./Diagramme.js";
import SchemaPoutre from "./SchemaPoutre.js";
import { Sym, Verdict, LigneVerif, BoutonCopier, Champ, NUANCES } from "../commun/Resultats.js";
import { ChoixAppui } from "../commun/Appuis.js";

const INDEX_DEFAUT = PROFILS.findIndex(p => p.n === "IPE 300");
const nombre = s => +s;   // même conversion que le script d'origine (champ vide → 0)

function Detail({ r }) {
  const p = r.profil;
  return (
    <div className="formula">
      Schéma statique : <strong>{NOMS_SCHEMAS[r.schema]}</strong> — réactions ELU R<sub>A</sub> = {fmt(r.extremites.RA, 2)} kN,
      R<sub>B</sub> = {fmt(r.extremites.RB, 2)} kN
      {(r.schema[0] === "E" || r.schema[1] === "E") && <> ; moments d'encastrement M<sub>A</sub> = {fmt(r.extremites.MA, 2)} kN·m,
        M<sub>B</sub> = {fmt(r.extremites.MB, 2)} kN·m</>}<br />
      Charges ELU : 1,35·G + 1,50·Q (G : g<sub>k</sub> et charges permanentes ; Q : q<sub>k</sub> et charges d'exploitation)<br />
      M<sub>Ed</sub> = max |M(x)| = <strong>{fmt(r.MEd, 2)} kN·m</strong> ; V<sub>Ed</sub> = max |V(x)| = <strong>{fmt(r.VEd, 2)} kN</strong><br />
      {r.tube && <>Tube : classe en flexion {r.classes.classe} ({r.classes.semelle.nom} : c/t = {fmt(r.classes.semelle.rapport, 1)}
        {!r.classes.rond && <> ; {r.classes.ame.nom} : c/t = {fmt(r.classes.ame.rapport, 1)}</>}) — tableau 5.2<br /></>}
      {r.tube && r.classes.classe === 3
        ? <>M<sub>c,Rd</sub> = W<sub>el,y</sub>·f<sub>y</sub>/γ<sub>M0</sub> = {fmt(p.Wel, 1)}·10³·{r.fy}/1,00 = <strong>{fmt(r.MRd, 2)} kN·m</strong><br /><br /></>
        : <>M<sub>c,Rd</sub> = W<sub>pl,y</sub>·f<sub>y</sub>/γ<sub>M0</sub> = {fmt(p.Wpl, 1)}·10³·{r.fy}/1,00 = <strong>{fmt(r.MRd, 2)} kN·m</strong><br /><br /></>}
      I<sub>z</sub> = {fmt(r.g.Iz / 1e4, 1)} cm⁴ — I<sub>t</sub> ≈ {fmt(r.g.It / 1e4, 2)} cm⁴ — {r.tube ? <>I<sub>w</sub> = 0 (section fermée)</> : <>I<sub>w</sub> ≈ {fmt(r.g.Iw / 1e6, 0)}·10³ cm⁶</>}<br />
      M<sub>cr</sub> = <strong>{fmt(r.Mcr / 1e6, 1)} kN·m</strong> ; λ̄<sub>LT</sub> = <strong>{fmt(r.lamLT, 3)}</strong> — courbe {r.cLT} (α<sub>LT</sub> = {r.alphaLT})<br />
      χ<sub>LT</sub> = <strong>{fmt(r.chi, 3)}</strong>{r.tube ? " (cas général, éq. 6.56)" : ""} ; M<sub>b,Rd</sub> = <strong>{fmt(r.MbRd, 2)} kN·m</strong><br /><br />
      {r.tube ? <>A<sub>v</sub> = {p.forme === "rond" ? "2A/π" : "A·h/(b + h)"} (§6.2.6(3))</> : <>h<sub>w</sub> = {fmt(r.hw, 1)} mm</>} ; A<sub>v</sub> retenu = <strong>{fmt(r.Av / 100, 2)} cm²</strong> → V<sub>pl,Rd</sub> = <strong>{fmt(r.VplRd, 2)} kN</strong><br />
      {r.mv.reduit
        ? <>Interaction M–V (§6.2.8) : en x = {fmt(r.mv.x, 2)} m, V<sub>Ed</sub> = {fmt(r.mv.VEd, 1)} kN &gt; 0,5·V<sub>pl,Rd</sub> → ρ = (2V<sub>Ed</sub>/V<sub>pl,Rd</sub> − 1)² = {fmt(r.mv.rho, 3)} ;
          {r.tube ? <> M<sub>V,Rd</sub> = (1 − ρ)·M<sub>c,Rd</sub></> : <> A<sub>w</sub> = h<sub>w</sub>·t<sub>w</sub> = {fmt(r.Aw, 0)} mm² ; M<sub>y,V,Rd</sub> = (W<sub>pl,y</sub> − ρ·A<sub>w</sub>²/(4t<sub>w</sub>))·f<sub>y</sub>/γ<sub>M0</sub></>}
          {" "}= <strong>{fmt(r.mv.MVRd, 2)} kN·m</strong> pour M<sub>Ed</sub> = {fmt(r.mv.MEd, 2)} kN·m (section la plus défavorable)<br /><br /></>
        : <>Interaction M–V (§6.2.8) : V<sub>Ed</sub> ≤ 0,5·V<sub>pl,Rd</sub> dans toute la poutre → pas de réduction du moment résistant<br /><br /></>}
      δ<sub>max</sub> (ELS, G + Q) = <strong>{fmt(r.delta, 2)} mm</strong> ; δ<sub>adm</sub> = L/{r.lim} = {fmt(r.deltaAdm, 2)} mm
    </div>
  );
}

let prochainId = 1;

export default function ModulePoutre() {
  const [profil, setProfil] = useState(String(INDEX_DEFAUT));
  const [fy, setFy] = useState("275");
  const [L, setL] = useState("6");
  const [Lc, setLc] = useState("6");
  const [gk, setGk] = useState("4");
  const [qk, setQk] = useState("6");
  const [lim, setLim] = useState("250");
  const [charges, setCharges] = useState([]);
  const [appuis, setAppuis] = useState({ gauche: "articulation", droite: "appui" });
  const changerAppui = (cote, type) => setAppuis(a => ({ ...a, [cote]: type }));   // valeurs saisies (texte) : { id, type, valeur, position, nature }
  const refResultats = useRef(null), refDetail = useRef(null);

  const chargesNum = charges.map(c => ({ ...c, valeur: nombre(c.valeur), position: nombre(c.position) }));
  const r = useMemo(() => calculerPoutre({
    profil: PROFILS[+profil], fy: nombre(fy), L: nombre(L), Lc: nombre(Lc) || nombre(L),
    gk: nombre(gk), qk: nombre(qk), limFleche: nombre(lim), charges: chargesNum, appuis,
  }), [profil, fy, L, Lc, gk, qk, lim, charges, appuis]); // eslint-disable-line react-hooks/exhaustive-deps

  const ajouter = type => setCharges(cs => [...cs,
    { id: prochainId++, type, valeur: type === "p" ? "10" : "2", position: "3", nature: "Q" }]);
  const modifier = (id, champ, val) => setCharges(cs => cs.map(c => c.id === id ? { ...c, [champ]: val } : c));
  const supprimer = id => setCharges(cs => cs.filter(c => c.id !== id));

  useVue3D("poutre", { profil: geo(PROFILS[+profil]), L, appuis, nCharges: charges.length });
  return (
    <section id="poutre" className="panel active">
      <div className="card">
        <h2>1. Profilé, matériau, chargement</h2>
        <div className="grid">
          <div>
            <label htmlFor="p-profil">Profilé</label>
            <select id="p-profil" value={profil} onChange={e => setProfil(e.target.value)}>
              <optgroup label="Profilés laminés">{PROFILS.slice(0, NB_LAMINES).map((p, i) => <option key={p.n} value={i}>{p.n}</option>)}</optgroup>
              <optgroup label="Tubes standard (acier)">{PROFILS.slice(NB_LAMINES).map((p, i) => <option key={p.n} value={NB_LAMINES + i}>{p.n}</option>)}</optgroup>
            </select>
          </div>
          <div>
            <label htmlFor="p-nuance">Nuance d'acier</label>
            <select id="p-nuance" value={fy} onChange={e => setFy(e.target.value)}>
              {NUANCES.map(([v, n]) => <option key={v} value={v}>{n}</option>)}
            </select>
          </div>
          <ChoixAppui id="p-appui-g" label="Appui gauche (A)" valeur={appuis.gauche} onChange={v => changerAppui("gauche", v)} options={APPUIS} />
          <ChoixAppui id="p-appui-d" label="Appui droit (B)" valeur={appuis.droite} onChange={v => changerAppui("droite", v)} options={APPUIS} />
          <Champ id="p-L" label="Portée L (m)" valeur={L} onChange={setL} min="0.5" step="0.1" />
          <Champ id="p-Lc" label="Longueur libre de déversement Lc (m)" valeur={Lc} onChange={setLc} min="0.5" step="0.1"
            aide="Distance entre maintiens latéraux. Par défaut : égale à L (pas de maintien)." />
          <Champ id="p-gk" label={<>Charge permanente g<sub>k</sub> (kN/m)</>} valeur={gk} onChange={setGk} min="0" step="0.1" />
          <Champ id="p-qk" label={<>Charge d'exploitation q<sub>k</sub> (kN/m)</>} valeur={qk} onChange={setQk} min="0" step="0.1" />
          <div>
            <label htmlFor="p-flech">Limite de flèche</label>
            <select id="p-flech" value={lim} onChange={e => setLim(e.target.value)}>
              {LIMITES_FLECHE.map(n => <option key={n} value={n}>L/{n}</option>)}
            </select>
          </div>
        </div>
        <div className="hint" style={{ marginTop: 10 }}>
          Appuis au choix aux deux extrémités (aussi en cliquant sur le schéma des charges). Pour des charges verticales,
          articulation et appui simple donnent les mêmes efforts ; une extrémité libre exige un encastrement à l'autre bout (console).
          ELU : 1,35·g<sub>k</sub> + 1,50·q<sub>k</sub> ; ELS : g<sub>k</sub> + q<sub>k</sub>.
        </div>
      </div>

      <div className="card">
        <h2>Charges ponctuelles et triangulaires</h2>
        <div style={{ overflowX: "auto" }}>
          <table>
            <thead><tr><th>Type</th><th>Valeur</th><th>Position a (m)</th><th>Nature</th><th></th></tr></thead>
            <tbody id="p-list">
              {charges.map(c => (
                <tr key={c.id} data-type={c.type}>
                  <td>{c.type === "p" ? "Ponctuelle" : "Triangulaire"}</td>
                  <td><input className="pv" type="number" step="0.5" value={c.valeur} onChange={e => modifier(c.id, "valeur", e.target.value)} /></td>
                  {c.type === "p"
                    ? <td><input className="pa" type="number" min="0" step="0.1" value={c.position} onChange={e => modifier(c.id, "position", e.target.value)} /></td>
                    : <td className="hint">toute la portée</td>}
                  <td>
                    <select className="pc" value={c.nature} onChange={e => modifier(c.id, "nature", e.target.value)}>
                      <option value="Q">Exploitation Q</option><option value="G">Permanente G</option>
                    </select>
                  </td>
                  <td><button className="del" title="Supprimer" onClick={() => supprimer(c.id)}>✕</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="actions" style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button className="copy" id="p-add-p" onClick={() => ajouter("p")}>+ Charge ponctuelle</button>
          <button className="copy" id="p-add-t" onClick={() => ajouter("t")}>+ Charge triangulaire</button>
        </div>
        <div className="hint" style={{ marginTop: 8 }}>
          Ponctuelle : valeur F en kN, position a depuis l'appui gauche. Triangulaire : valeur w en kN/m à l'appui droit,
          nulle à gauche, sur toute la portée. Les charges g<sub>k</sub> et q<sub>k</sub> de la section 1 restent uniformes.
        </div>
      </div>

      <div className="card" ref={refResultats}>
        <h2>2. Résultats</h2>
        <div id="p-verdict"><Verdict erreur={r.erreur} ok={r.ok} tauxMax={r.tauxMax}
          message={!r.erreur && r.classe4 ? "Tube de classe 4 en flexion : non traité (largeurs efficaces), choisir une paroi plus épaisse" : undefined} /></div>
        <div style={{ overflowX: "auto" }}>
          <table>
            <thead><tr><th>Vérification</th><th>Sollicitation</th><th>Résistance</th><th>Taux</th><th></th></tr></thead>
            <tbody id="p-res">{!r.erreur && r.verifs.map(v => (
              <LigneVerif key={v.cle} nom={v.nom} taux={v.taux}
                sol={<><Sym s={v.sym} /> = {fmt(v.sol, 1)} {v.unite}</>}
                res={<><Sym s={v.symR} /> = {fmt(v.res, 1)} {v.unite}</>} />
            ))}</tbody>
          </table>
        </div>
        <div id="p-notes">
          {!r.erreur && (
            <div className="note">
              <strong>Hypothèses :</strong> {r.tube
                ? <>tube de classe {r.classes.classe} en flexion ({r.classes.classe <= 2 ? "module plastique" : r.classes.classe === 3 ? "module élastique" : "non traité"}),
                    flexion autour de l'axe fort, caractéristiques calculées à partir des dimensions (angles arrondis EN 10219-2) ;</>
                : "classe de section 1 ou 2 supposée ;"} {NOMS_SCHEMAS[r.schema]}, appuis supposés
              parfaits (un encastrement réel est toujours partiellement souple : moment en travée sous-estimé si l'encastrement
              n'est pas assuré). Déversement pour une longueur libre L<sub>c</sub> = {fmt(r.Lc, 2)} m ;{" "}
              {r.schema === "AA"
                ? <>C<sub>1</sub> = 1,132 valable pour une charge uniforme seulement
                    {r.c1Approche && " : pour les charges ponctuelles et triangulaires, le moment critique est approché (à valider)"}.</>
                : <>C<sub>1</sub> = 1 retenu (moment uniforme, côté sécurité) pour ce schéma : valeur à affiner.</>}
              {r.schema.includes("L") && <> <strong>Console :</strong> L<sub>c</sub> = L ne convient que si l'extrémité libre est
                maintenue latéralement et en torsion ; sinon prendre une longueur de déversement plus grande (jusqu'à 2L et plus selon
                le maintien, à justifier). La limite de flèche d'une console se rapporte usuellement à 2L : à vérifier.</>}
              {" "}{r.tube ? " Section fermée : déversement calculé avec Iw = 0, pratiquement sans effet." : r.g.catalogue ? " Iz, It et Iw du catalogue." : " It approximatif (côté sécurité)."} Voilement de l'âme et assemblages non traités.
            </div>
          )}
        </div>
        <div className="actions">
          <BoutonCopier refResultats={refResultats} refDetail={refDetail} desactive={!!r.erreur} />
        </div>
      </div>

      <div className="card"><h2>Détail des calculs</h2>
        <div id="p-detail" ref={refDetail}>{!r.erreur && <Detail r={r} />}</div>
      </div>

      {nombre(L) > 0 && (
        <div className="card"><h2>Schéma des charges et des appuis</h2>
          <div id="p-schema"><SchemaPoutre L={nombre(L)} gk={nombre(gk)} qk={nombre(qk)} charges={chargesNum} appuis={appuis} onAppui={changerAppui} /></div>
        </div>
      )}
      {!r.erreur && (
        <>
          <div className="card"><h2>Diagrammes des efforts</h2>
            <div id="p-diagV">
              <Diagramme titre="Effort tranchant V(x) (kN)" X={r.elu.X} Y={r.elu.V} unite="kN" couleur="#1f5fa8" resistance={r.VplRd} symetrique />
            </div>
            <div id="p-diagM" style={{ marginTop: 10 }}>
              <Diagramme titre="Moment fléchissant M(x) (kN·m)" X={r.elu.X} Y={r.elu.M} unite="kN·m" couleur="#b42318" resistance={r.MRd} />
            </div>
            <div className="hint" style={{ marginTop: 8 }}>
              Traits pointillés : résistance V<sub>pl,Rd</sub> (tranchant) et M<sub>c,Rd</sub> (moment).
              Le moment est tracé positif vers le haut (fibres tendues en partie basse).
            </div>
            {!r.ame.sansObjet && <div id="p-web" className="note">
              <strong>Voilement de l'âme en cisaillement :</strong> h<sub>w</sub>/t<sub>w</sub> = {fmt(r.ame.ratio, 1)} ;
              limite sans raidisseur 72ε/η = {fmt(r.ame.lim, 1)} → {r.ame.ok
                ? "pas de voilement à vérifier (EN 1993-1-5)"
                : "limite dépassée : vérification du voilement par cisaillement à conduire (raidisseurs ou calcul complet)"}.
            </div>}
          </div>
        </>
      )}
    </section>
  );
}
