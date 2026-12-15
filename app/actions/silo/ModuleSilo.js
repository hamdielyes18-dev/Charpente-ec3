"use client";

// Module Silos : actions des produits stockés (NF EN 1991-4). Calculs dans lib/ec3/silo.js.
import { useMemo, useRef, useState } from "react";
import { useVue3D } from "../../vue3d-donnees.js";
import { calculerSilo, produitPerso, PERSO_DEFAUT, MATERIAUX_SILO, PAROIS_SILO, LIMITES } from "../../../lib/ec3/silo.js";
import { fmt } from "../../../lib/format.js";
import { BoutonCopier } from "../../calculs/commun/Resultats.js";

const GROUPES = [
  ["Agro-alimentaire et pet food", ["aliment-mix", "aliment-granules", "farine", "ble", "orge", "mais", "soja", "sucre", "pommes-de-terre", "pellets-betterave"]],
  ["Poudres et matériaux industriels", ["ciment", "cendres", "chaux", "calcaire", "alumine", "charbon", "charbon-poudre", "coke", "clinker-ciment", "laitier", "granulats", "sable", "phosphate", "minerai-fer"]],
  ["Autre", ["defaut"]],
];
const nomMat = id => MATERIAUX_SILO.find(m => m.id === id)?.nom;

export default function ModuleSilo() {
  const [matId, setMatId] = useState("aliment-granules");
  const [aac, setAac] = useState("2");
  const [forme, setForme] = useState("circulaire");
  const [dia, setDia] = useState("5"), [a, setA] = useState("4"), [b, setB] = useState("6");
  const [perso, setPerso] = useState({ ...PERSO_DEFAUT });
  const [hv, setHv] = useState("14"), [rc, setRc] = useState("0");
  const [ef, setEf] = useState("0"), [eo, setEo] = useState("0");
  const [paroi, setParoi] = useState("1"), [paroiTremie, setParoiTremie] = useState("1");
  const [vidange, setVidange] = useState("gravite");
  const [construction, setConstruction] = useState("mince"), [epaisseur, setEpaisseur] = useState("4");
  const [tremie, setTremie] = useState("conique"), [beta, setBeta] = useState("30"), [sortie, setSortie] = useState("0.5");
  // Explosion de poussières : champs de saisie seulement (aucun calcul de dimensionnement des évents ici)
  const [expl, setExpl] = useState({ kst: "", pmax: "", pstat: "", pred: "", av: "", recul: "", dist: "", note: "" });
  const majExpl = (k, v) => setExpl(e => ({ ...e, [k]: v }));
  const explSaisie = [["kst", <>K<sub>st</sub> de la poussière (bar·m/s)</>], ["pmax", <>P<sub>max</sub> de la poussière (bar)</>], ["pstat", <>P<sub>stat</sub> d'ouverture de l'évent (kPa)</>],
    ["pred", <>P<sub>red,max</sub> retenue pour la structure (kPa)</>], ["av", <>Surface d'évent A<sub>v</sub> (m²)</>], ["recul", "Force de recul de l'évent (kN)"], ["dist", "Distance de sécurité devant l'évent (m)"]];
  const [cohesif, setCohesif] = useState(false), [vitesse, setVitesse] = useState("5");
  const refResultats = useRef(null), refDetail = useRef(null);

  const pp = matId === "perso" ? produitPerso(perso) : {};
  const d = { matId, ...(pp.erreur ? { erreurProduit: pp.erreur } : pp.mat ? { mat: pp.mat } : {}), aac: +aac, forme, dia: +dia, a: +a, b: +b, rc: +rc, hv: +hv, ef: +ef, eo: +eo, paroi: +paroi, paroiTremie: +paroiTremie,
    vidange, construction, epaisseur: +epaisseur, tremie, beta: +beta, sortie: +sortie, cohesif, vitesseMontee: +vitesse };
  const r = useMemo(() => calculerSilo(d), [matId, perso, aac, forme, dia, a, b, rc, hv, ef, eo, paroi, paroiTremie, vidange, construction, epaisseur, tremie, beta, sortie, cohesif, vitesse]); // eslint-disable-line react-hooks/exhaustive-deps
  const ok = !r.erreur;
  useVue3D("silo", { forme, dia: +dia, a: +a, b: +b, rc: +rc, hv: +hv, tremie, beta: +beta });

  const champ = (id, lib, val, set, pas = "0.1", min = "0") => (
    <div><label htmlFor={id}>{lib}</label><input id={id} type="number" min={min} step={pas} value={val} onChange={e => set(e.target.value)} /></div>
  );
  const plat = tremie === "plat";

  return (
    <section id="silo" className="panel active">
      <div className="card">
        <h2>1. Produit stocké</h2>
        <div className="grid">
          <div style={{ gridColumn: "1 / -1" }}>
            <label htmlFor="si-mat">Produit (tableau E.1)</label>
            <select id="si-mat" value={matId} onChange={e => setMatId(e.target.value)}>
              {GROUPES.map(([g, ids]) => <optgroup key={g} label={g}>{ids.map(i => <option key={i} value={i}>{nomMat(i)}</option>)}</optgroup>)}
              <optgroup label="Votre produit"><option value="perso">Produit personnalisé (je saisis ses propriétés)</option></optgroup>
            </select>
            {matId === "perso" && (
              <div className="grid" style={{ marginTop: 8 }}>
                <div><label htmlFor="si-p-nom">Nom du produit</label><input id="si-p-nom" value={perso.nom} onChange={e => setPerso({ ...perso, nom: e.target.value })} /></div>
                {[["gu", "γ poids volumique haut (kN/m³)", "0.5"], ["phii", "φi frottement interne moyen (°)", "1"], ["phir", "φr angle de repos (°)", "1"], ["K", "K rapport de pression latérale moyen", "0.01"],
                  ["mu", "μ frottement sur la paroi choisie (moyen)", "0.01"], ["aK", "aK (valeurs haute et basse de K)", "0.01"], ["amu", "aμ (valeurs haute et basse de μ)", "0.01"],
                  ["aphi", "aφ (valeurs haute et basse de φi)", "0.01"], ["Cop", "Cop (charge localisée de vidange)", "0.1"]].map(([k, t, st]) => (
                  <div key={k}><label htmlFor={`si-p-${k}`}>{t}</label><input id={`si-p-${k}`} type="number" step={st} value={perso[k]} onChange={e => setPerso({ ...perso, [k]: e.target.value })} /></div>))}
                <div style={{ alignSelf: "end" }}><label><input type="checkbox" style={{ width: "auto", display: "inline-block", marginRight: 8 }} checked={!!perso.poudre} onChange={e => setPerso({ ...perso, poudre: e.target.checked })} /> Poudre fine (fluidisation possible)</label></div>
                <div className="hint" style={{ gridColumn: "1 / -1" }}>À renseigner d'après des essais (EN 1991-4 annexe C), une fiche fournisseur ou un produit voisin du tableau E.1. Les coefficients a donnent les valeurs hautes (a × valeur moyenne) et basses (valeur moyenne ÷ a) ; à défaut, gardez les valeurs proposées, prudentes. Valeurs initiales : indicatives, à remplacer.</div>
              </div>)}
            {ok && <div className="hint">γ = {fmt(r.mat.gu, 1)} kN/m³ (valeur haute) ; K<sub>m</sub> = {fmt(r.mat.K, 2)} ; φ<sub>i</sub> = {fmt(r.mat.phii, 0)}° ; φ<sub>r</sub> = {fmt(r.mat.phir, 0)}° ;
              C<sub>op</sub> = {fmt(r.mat.Cop, 1)}</div>}
          </div>
          <div>
            <label htmlFor="si-aac">Classe d'évaluation des actions</label>
            <select id="si-aac" value={aac} onChange={e => setAac(e.target.value)}>
              <option value="1">1 — petit silo (&lt; 100 t), valeurs moyennes</option>
              <option value="2">2 — cas courant (≤ 10 000 t)</option>
              <option value="3">3 — grand silo : essais requis</option>
            </select>
          </div>
          <div>
            <label htmlFor="si-paroi">Paroi verticale</label>
            <select id="si-paroi" value={paroi} onChange={e => setParoi(e.target.value)}>
              {PAROIS_SILO.map(([v, t], i) => <option key={v} value={i}>{t}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="si-paroit">Paroi de la trémie ou du fond</label>
            <select id="si-paroit" value={paroiTremie} onChange={e => setParoiTremie(e.target.value)}>
              {PAROIS_SILO.map(([v, t], i) => <option key={v} value={i}>{t}</option>)}
            </select>
          </div>
        </div>
      </div>

      <div className="card">
        <h2>2. Géométrie et exploitation</h2>
        <div className="grid">
          <div>
            <label htmlFor="si-forme">Section</label>
            <select id="si-forme" value={forme} onChange={e => setForme(e.target.value)}>
              <option value="circulaire">Circulaire</option><option value="rectangulaire">Rectangulaire</option>
            </select>
          </div>
          {forme === "circulaire" ? champ("si-dia", "Diamètre intérieur d (m)", dia, setDia, "0.1", "0.1")
            : <>{champ("si-a", "Côté a (m)", a, setA, "0.1", "0.1")}{champ("si-b", "Côté b ≥ a (m)", b, setB, "0.1", "0.1")}{champ("si-rc", "Rayon des angles arrondis (m, 0 = angles vifs)", rc, setRc, "0.05")}</>}
          {champ("si-hv", "Hauteur de paroi verticale h (m)", hv, setHv, "0.1", "0.1")}
          {champ("si-ef", <>Excentrement du remplissage e<sub>f</sub> (m)</>, ef, setEf)}
          {champ("si-eo", <>Excentrement de la sortie e<sub>o</sub> (m)</>, eo, setEo)}
          <div>
            <label htmlFor="si-vid">Vidange</label>
            <select id="si-vid" value={vidange} onChange={e => setVidange(e.target.value)}>
              <option value="gravite">Par gravité, en fond de silo</option>
              <option value="haut">Par le haut (aspiration, vis)</option>
            </select>
          </div>
          <div>
            <label htmlFor="si-cons">Paroi</label>
            <select id="si-cons" value={construction} onChange={e => setConstruction(e.target.value)}>
              <option value="mince">Mince (métallique, d/t &gt; 200)</option>
              <option value="epaisse">Épaisse (béton)</option>
            </select>
          </div>
          {champ("si-ep", "Épaisseur de paroi t (mm)", epaisseur, setEpaisseur, "1", "0")}
          <div>
            <label htmlFor="si-tr">Fond</label>
            <select id="si-tr" value={tremie} onChange={e => setTremie(e.target.value)}>
              <option value="plat">Fond plat</option><option value="conique">Trémie conique</option>
              <option value="pyramidale">Trémie pyramidale</option><option value="coin">Trémie en coin (à fente)</option>
            </select>
          </div>
          {!plat && champ("si-beta", "Demi-angle au sommet de la trémie β (°)", beta, setBeta, "1", "1")}
          {!plat && champ("si-sortie", "Largeur de la sortie (m)", sortie, setSortie, "0.05")}
          {nomMat(matId) && (
            <div>
              <label htmlFor="si-vit">Vitesse de remplissage (m/h)</label>
              <input id="si-vit" type="number" min="0" step="1" value={vitesse} onChange={e => setVitesse(e.target.value)} />
              <div className="hint">Pour les poudres : au-delà de 10 m/h, risque de fluidisation.</div>
            </div>
          )}
          <div style={{ alignSelf: "end" }}>
            <label><input type="checkbox" style={{ width: "auto", display: "inline-block", marginRight: 8 }} checked={cohesif} onChange={e => setCohesif(e.target.checked)} /> Produit cohésif (se voûte, s'agglomère)</label>
          </div>
        </div>
      </div>

      <div className="card" ref={refResultats}>
        <h2>3. Résultats</h2>
        {!ok ? <div className="verdict ko"><span>✖</span><div>{r.erreur}</div></div> : <>
          <div className="verdict ok" id="si-verdict"><span>⌀</span><div>
            Silo {r.classe} : h<sub>c</sub>/d<sub>c</sub> = {fmt(r.el, 2)} (h<sub>c</sub> = {fmt(r.g.hc, 2)} m, d<sub>c</sub> = {fmt(r.g.dc, 2)} m)
            <small>Pression horizontale en bas de paroi : {fmt(r.profil[r.profil.length - 1].phf, 1)} kPa au remplissage, {fmt(r.profil[r.profil.length - 1].phe, 1)} kPa à la vidange ;
              pression verticale sur le fond : {fmt(r.pvft, 1)} kPa</small></div></div>
          {r.avert.map((t, i) => <div key={i} className="verdict ko" style={{ marginTop: 8 }}><span>!</span><div>{t}</div></div>)}

          <h3 style={{ marginTop: 14 }}>Paroi verticale (kPa)</h3>
          <div style={{ overflowX: "auto" }}>
            <table id="si-paroi-res">
              <thead><tr><th>Profondeur z (m)</th><th>p<sub>hf</sub> remplissage</th><th>p<sub>wf</sub> frottement</th><th>n<sub>zSk</sub> (kN/m)</th>
                <th>p<sub>he</sub> vidange</th><th>p<sub>we</sub> frottement</th><th>n<sub>zSk,e</sub> (kN/m)</th></tr></thead>
              <tbody>{r.profil.map((l, i) => (
                <tr key={i}><td className="num">{fmt(l.z, 2)}</td><td className="num">{fmt(l.phf, 1)}</td><td className="num">{fmt(l.pwf, 1)}</td><td className="num">{fmt(l.nzSk, 1)}</td>
                  <td className="num">{fmt(l.phe, 1)}</td><td className="num">{fmt(l.pwe, 1)}</td><td className="num">{fmt(l.nzSke, 1)}</td></tr>
              ))}</tbody>
            </table>
          </div>

          <h3 style={{ marginTop: 14 }}>Charges localisées et majoration uniforme</h3>
          {r.aac === 1 ? <div className="hint">Classe 1 : charges localisées négligées.</div> : (
            <table id="si-loc"><tbody>
              <tr><td>Remplissage : C<sub>pf</sub> = {fmt(r.loc.Cpf, 3)}</td><td className="num">p<sub>pf</sub> = {fmt(r.ppf, 1)} kPa</td><td className="num">p<sub>pf,nc</sub> = {fmt(r.ppfnc, 1)} kPa</td></tr>
              <tr><td>Vidange : C<sub>pe</sub> = {fmt(r.loc.Cpe, 3)}</td><td className="num">p<sub>pe</sub> = {fmt(r.ppe, 1)} kPa</td><td className="num">p<sub>pe,nc</sub> = {fmt(r.ppenc, 1)} kPa</td></tr>
              <tr><td colSpan={3}>Surface d'application : s = π·d<sub>c</sub>/16 = {fmt(r.s, 2)} m</td></tr>
              {r.uniforme && <tr><td colSpan={3}>Majoration uniforme de remplacement {r.uniforme.ref} : p<sub>hf,u</sub> = {fmt(r.uniforme.phfu, 1)} kPa
                {r.uniforme.pheu !== undefined && <> ; p<sub>he,u</sub> = {fmt(r.uniforme.pheu, 1)} kPa</>}</td></tr>}
            </tbody></table>
          )}

          <h3 style={{ marginTop: 14 }}>{plat ? "Fond plat" : "Trémie"}</h3>
          {plat ? <div>Pression verticale sur le fond {r.fond.ref} : <strong>{fmt(r.fond.pv, 1)} kPa</strong> (C<sub>b</sub> = {fmt(r.Cb, 2)})</div> : (
            <>
              <div>Trémie {r.tremie.raide ? "raide" : "peu raide"} (tan β = {fmt(Math.tan(r.tremie.beta * Math.PI / 180), 3)} {r.tremie.raide ? "<" : "≥"} {fmt(r.tremie.limite, 3)}) ;
                p<sub>v</sub> à la transition = {fmt(r.pvft, 1)} kPa (C<sub>b</sub> = {fmt(r.Cb, 2)}) ; F<sub>f</sub> = {fmt(r.tremie.Ff, 3)} ; F<sub>e</sub> = {fmt(r.tremie.Fe, 3)}</div>
              <div style={{ overflowX: "auto" }}>
                <table id="si-tremie">
                  <thead><tr><th>x/h<sub>h</sub></th><th>p<sub>v</sub> rempl.</th><th>p<sub>n</sub> rempl.</th><th>p<sub>t</sub> rempl.</th><th>p<sub>v</sub> vidange</th><th>p<sub>n</sub> vidange</th><th>p<sub>t</sub> vidange</th></tr></thead>
                  <tbody>{r.tremie.lignes.map((l, i) => (
                    <tr key={i}><td className="num">{fmt(l.r, 2)}</td><td className="num">{fmt(l.pvF, 1)}</td><td className="num">{fmt(l.pnf, 1)}</td><td className="num">{fmt(l.ptf, 1)}</td>
                      <td className="num">{fmt(l.pvE, 1)}</td><td className="num">{fmt(l.pne, 1)}</td><td className="num">{fmt(l.pte, 1)}</td></tr>
                  ))}</tbody>
                </table>
              </div>
              <div className="hint">x : distance à l'apex virtuel de la trémie, h<sub>h</sub> = {fmt(r.tremie.hh, 2)} m ; p<sub>n</sub> normale, p<sub>t</sub> tangentielle à la paroi (kPa).</div>
            </>
          )}

          <h3 style={{ marginTop: 14 }}>Poids et frottement (pour la descente de charges)</h3>
          <div>Poids de produit ≈ <strong>{fmt(r.poids, 0)} kN</strong> ({fmt(r.poids / 9.81, 1)} t) ; effort vertical de frottement sur les parois ≈ <strong>{fmt(r.frottement, 0)} kN</strong>.</div>
          {r.notes.map((t, i) => <div key={i} className="hint" style={{ marginTop: 6 }}>{t}</div>)}
        </>}
        <div className="actions"><BoutonCopier refResultats={refResultats} refDetail={refDetail} desactive={!ok} /></div>
      </div>

      <div className="card"><h2>Détail des calculs</h2>
        <div id="si-detail" ref={refDetail}>{ok && (
          <div className="formula">
            <div>Valeurs caractéristiques (tableau 3.1, coefficients a du tableau E.1) : cas 1 (pression normale maximale) μ = {fmt(r.J1.mu, 3)}, K = {fmt(r.J1.K, 3)}, φ<sub>i</sub> = {fmt(r.J1.phi, 1)}° ;
              cas 2 (frottement maximal) μ = {fmt(r.J2.mu, 3)}, K = {fmt(r.J2.K, 3)}, φ<sub>i</sub> = {fmt(r.J2.phi, 1)}° ;
              cas 3 (charge verticale maximale) μ = {fmt(r.J3.mu, 3)}, K = {fmt(r.J3.K, 3)}, φ<sub>i</sub> = {fmt(r.J3.phi, 1)}°.</div>
            <div>Hauteur équivalente h<sub>o</sub> = {fmt(r.g.ho, 2)} m ; z<sub>o</sub> = {fmt(r.zo, 2)} m (Janssen) ; section A = {fmt(r.g.A, 2)} m², périmètre U = {fmt(r.g.U, 2)} m.</div>
            <div>Vidange : C<sub>h</sub> = {fmt(r.fv.Ch, 3)} ; C<sub>w</sub> = {fmt(r.fv.Cw, 3)} {r.fv.ref ? `(${r.fv.ref})` : ""}.</div>
            <div>Pressions de Janssen : p<sub>hf</sub> = γ·K·z<sub>V</sub>, p<sub>hf</sub> = p<sub>ho</sub>·(1 − e<sup>−z/zo</sup>) pour un silo élancé (5.1 à 5.7) ; silos trapus et intermédiaires : 5.71 à 5.81.</div>
            {explSaisie.some(([k]) => expl[k] !== "") && <div id="si-expl-recap">Explosion de poussières (valeurs saisies, non calculées) : {explSaisie.filter(([k]) => expl[k] !== "").map(([k, t], i) => <span key={k}>{i ? " ; " : ""}{t} = {expl[k]}</span>)}{expl.note ? ` ; référence : ${expl.note}` : ""}.</div>}
            <div>Valeurs caractéristiques, sans coefficient partiel : appliquer γ<sub>Q</sub> = 1,5 (EN 1990) à l'ELU.</div>
          </div>
        )}</div>
      </div>

      <div className="card"><h2>Explosion de poussières : données à renseigner</h2>
        <div className="hint">Champs de saisie seulement : le dimensionnement des évents (surface, pression réduite, force de recul) n'est pas calculé ici. Reprenez les valeurs de la note de calcul d'évent
          (NF EN 14491, fabricant d'évents ou bureau d'études) : elles sont rappelées dans le détail des calculs et à copier avec les résultats. La pression réduite P<sub>red,max</sub> relève d'une situation accidentelle, à vérifier à part.</div>
        <div className="grid" id="si-expl">
          {explSaisie.map(([k, t]) => <div key={k}><label htmlFor={`si-expl-${k}`}>{t}</label><input id={`si-expl-${k}`} type="number" min="0" step="any" value={expl[k]} onChange={e => majExpl(k, e.target.value)} /></div>)}
          <div style={{ gridColumn: "1 / -1" }}><label htmlFor="si-expl-note">Référence de la note de calcul d'évent</label><input id="si-expl-note" type="text" value={expl.note} onChange={e => majExpl("note", e.target.value)} placeholder="ex. note du fabricant, indice, date" /></div>
        </div>
      </div>

      <div className="note">
        <strong>À vérifier :</strong> valeurs du tableau E.1 pour les produits réels (granulométrie, humidité, taux de matières grasses des croquettes) : essais recommandés, surtout en pet food ;
        valeur par défaut de farine : produit à classer cohésif ; plafond ζ de la majoration uniforme (5.41) ; définition de h<sub>c</sub> et h<sub>o</sub> de la surface équivalente ;
        hauteur virtuelle de trémie pyramidale ou en coin ; fond plat de silo trapu (h<sub>tp</sub>).
        <br /><strong>Non traité :</strong> {LIMITES.slice(0, 3).join(" ")}
      </div>
    </section>
  );
}
