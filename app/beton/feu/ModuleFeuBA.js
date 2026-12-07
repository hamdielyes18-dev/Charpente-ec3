"use client";

// Module Résistance au feu par les méthodes tabulées (NF EN 1992-1-2). Calculs dans lib/ba/feu.js.
import { useMemo, useRef, useState } from "react";
import { useVue3D } from "../../vue3d-donnees.js";
import { calculerFeu } from "../../../lib/ba/feu.js";
import { CLASSES_BETON, aireBarres } from "../../../lib/ba/materiaux.js";
import { fmt } from "../../../lib/format.js";
import { BoutonCopier, Champ } from "../../calculs/commun/Resultats.js";
import { Choix, Indices } from "../commun/Outils.js";

const Resultat = ({ R }) => (
  <div className={`verdict ${R >= 30 ? "ok" : "ko"}`}><span>{R >= 30 ? "✔" : "✖"}</span>
    <div>{R >= 30 ? `Résistance au feu atteinte : R ${R}` : "Moins de R 30 : dimensions ou distance a insuffisantes"}</div></div>
);

export default function ModuleFeuBA() {
  const [type, setType] = useState("poutre");
  const [b, setB] = useState("250"), [bw, setBw] = useState("250"), [a, setA] = useState("45"), [unLit, setUnLit] = useState("1");
  const [hs, setHs] = useState("200"), [sens, setSens] = useState("deux"), [rap, setRap] = useState("1.2");
  const [pb, setPb] = useState("400"), [ph, setPh] = useState("400"), [l0, setL0] = useState("3.0"), [nb, setNb] = useState("8"), [phi, setPhi] = useState("20");
  const [fck, setFck] = useState("30"), [NEdfi, setNEdfi] = useState("1100"), [NRd, setNRd] = useState("3800"), [ex, setEx] = useState("0");
  const refResultats = useRef(null), refDetail = useRef(null);
  const As = aireBarres(+nb, +phi);
  const r = useMemo(() => type === "poutre" ? calculerFeu({ type, b: +b, bw: +bw, a: +a, unLit: unLit === "1" })
    : type === "dalle" ? calculerFeu({ type, h: +hs, a: +a, sens, rapport: +rap })
    : calculerFeu({ type, b: +pb, h: +ph, a: +a, l0fi: +l0, As, fck: +fck, fyk: 500, NEdfi: +NEdfi, NRd: +NRd, nBarres: +nb, e: +ex }),
  [type, b, bw, a, unLit, hs, sens, rap, pb, ph, l0, As, fck, NEdfi, NRd, nb, ex]);

  useVue3D("ba-feu", { type, b, a, hs, pb, ph, l0 });
  return (
    <section id="ba-feu" className="panel active">
      <div className="card">
        <h2>1. Élément</h2>
        <div className="grid">
          <Choix id="bfe-type" label="Type d'élément" valeur={type} onChange={setType}
            options={[["poutre", "Poutre isostatique (tableau 5.5)"], ["dalle", "Dalle pleine isostatique (tableau 5.8)"], ["poteau", "Poteau, méthode A (expression 5.7)"]]} />
          <Champ id="bfe-a" label="Distance a de l'axe des aciers à la paroi exposée (mm)" valeur={a} onChange={setA} min="10" step="5"
            aide="a = enrobage + diamètre du cadre + φ/2 (distance moyenne am si plusieurs lits)." />
          {type === "poutre" && (<>
            <Champ id="bfe-b" label="Largeur de la poutre b (mm)" valeur={b} onChange={setB} min="80" step="10" />
            <Champ id="bfe-bw" label={<>Épaisseur d'âme b<sub>w</sub> (mm)</>} valeur={bw} onChange={setBw} min="80" step="10" aide="Égale à b pour une section rectangulaire." />
            <Choix id="bfe-lit" label="Disposition des aciers" valeur={unLit} onChange={setUnLit} options={[["1", "Un seul lit (barres d’angle : asd = a + 10 mm)"], ["0", "Plusieurs lits"]]} />
          </>)}
          {type === "dalle" && (<>
            <Champ id="bfe-hs" label={<>Épaisseur de la dalle h<sub>s</sub> (mm)</>} valeur={hs} onChange={setHs} min="50" step="10" />
            <Choix id="bfe-sens" label="Portée" valeur={sens} onChange={setSens} options={[["un", "Dans un sens"], ["deux", "Dans deux sens (appuis sur 4 côtés)"]]} />
            {sens === "deux" && <Champ id="bfe-rap" label={<>Rapport des portées l<sub>y</sub>/l<sub>x</sub></>} valeur={rap} onChange={setRap} min="1" max="2" step="0.1" />}
          </>)}
          {type === "poteau" && (<>
            <Champ id="bfe-pb" label="Côté b (mm)" valeur={pb} onChange={setPb} min="150" step="10" />
            <Champ id="bfe-ph" label="Côté h (mm)" valeur={ph} onChange={setPh} min="150" step="10" />
            <Champ id="bfe-l0" label={<>Longueur efficace en situation d'incendie l<sub>0,fi</sub> (m)</>} valeur={l0} onChange={setL0} min="1" step="0.1"
              aide="0,5·l pour un étage intermédiaire de bâtiment contreventé, 0,7·l au dernier étage (§5.3.2(2))." />
            <Champ id="bfe-nb" label="Nombre de barres" valeur={nb} onChange={setNb} min="4" step="1" />
            <Choix id="bfe-phi" label="Diamètre des barres" valeur={phi} onChange={setPhi} options={[12, 14, 16, 20, 25, 32].map(v => [String(v), `HA${v}`])} />
            <Choix id="bfe-beton" label="Classe de béton" valeur={fck} onChange={setFck} options={CLASSES_BETON.map(v => [String(v.fck), v.nom])} />
            <Champ id="bfe-nedfi" label={<>Effort en situation d'incendie N<sub>Ed,fi</sub> (kN)</>} valeur={NEdfi} onChange={setNEdfi} min="1" step="10"
              aide="Combinaison accidentelle G + ψ₂Q (≈ 0,7·N_Ed à défaut, §2.4.2(3))." />
            <Champ id="bfe-nrd" label={<>Résistance à froid N<sub>Rd</sub> (kN)</>} valeur={NRd} onChange={setNRd} min="1" step="10" aide="Issue du module Poteau (γ des situations durables)." />
            <Champ id="bfe-e" label="Excentricité au premier ordre e (mm)" valeur={ex} onChange={setEx} min="0" step="5" />
          </>)}
        </div>
      </div>
      <div className="card" ref={refResultats}><h2>Résultats</h2>
        {r.erreur ? <div className="verdict ko"><span>✖</span><div>{r.erreur}</div></div> : (<>
          <div id="bfe-verdict"><Resultat R={r.R} /></div>
          {r.lignes && (
            <div style={{ overflowX: "auto" }}>
              <table id="bfe-res"><thead><tr><th>Durée</th>{type === "poutre" ? <><th>b<sub>min</sub></th><th>b<sub>w,min</sub></th><th>a requis pour b = {r.b}</th><th>a<sub>sd</sub> (angles)</th></> : <><th>h<sub>min</sub></th><th>a<sub>min</sub></th></>}<th>Satisfait</th></tr></thead><tbody>
                {r.lignes.map(l => (
                  <tr key={l.R}><td>R {l.R}</td>
                    {type === "poutre"
                      ? <><td className="num">{l.bmin} mm</td><td className="num">{l.bwmin} mm</td><td className="num">{l.areq === null ? "b trop faible" : `${fmt(l.areq, 1)} mm`}</td><td className="num">{l.asd === null ? "—" : `${fmt(l.asd, 1)} mm`}</td></>
                      : <><td className="num">{l.hmin} mm</td><td className="num">{l.areq} mm</td></>}
                    <td>{l.ok ? "✔" : "✖"}</td></tr>
                ))}
              </tbody></table>
            </div>
          )}
          {type === "poteau" && r.horsDomaine && <div className="verdict ko"><span>✖</span><div>Hors du domaine de validité de la méthode A : {r.domaine.filter(([, ok]) => !ok).map(([t], k) => <span key={t}>{k ? " ; " : ""}<Indices t={t} /></span>)}</div></div>}
        </>)}
        <div className="actions"><BoutonCopier refResultats={refResultats} refDetail={refDetail} desactive={!!r.erreur} /></div>
      </div>
      <div className="card"><h2>Détail des calculs</h2>
        <div id="bfe-detail" ref={refDetail}>{!r.erreur && type === "poteau" && (
          <div className="formula">
            A<sub>s</sub> = {fmt(r.As, 0)} mm² ; ω = A<sub>s</sub>·f<sub>yd</sub>/(A<sub>c</sub>·f<sub>cd</sub>) = {fmt(r.omega, 3)} ; μ<sub>fi</sub> = N<sub>Ed,fi</sub>/N<sub>Rd</sub> = {fmt(r.mu, 3)} ; b′ = {fmt(r.bp, 0)} mm<br />
            R<sub>ηfi</sub> = 83[1 − μ<sub>fi</sub>(1 + ω)/(0,85/α<sub>cc</sub> + ω)] = {fmt(r.Reta, 1)} ; R<sub>a</sub> = 1,60(a − 30) = {fmt(r.Ra, 1)} ;
            R<sub>l</sub> = 9,60(5 − l<sub>0,fi</sub>) = {fmt(r.Rl, 1)} ; R<sub>b</sub> = 0,09·b′ = {fmt(r.Rb, 1)} ; R<sub>n</sub> = {r.Rn}<br />
            R = 120·[(Σ)/120]<sup>1,8</sup> = 120·({fmt(r.somme, 1)}/120)<sup>1,8</sup> = <strong>{fmt(r.R, 0)} min</strong>
            {" "}→ classe atteinte R {r.R >= 30 ? Math.max(...[30, 60, 90, 120, 180, 240].filter(x => x <= r.R)) : 0}
          </div>
        )}
        {!r.erreur && type !== "poteau" && <div className="formula">Valeurs des tableaux de la norme ; pour une poutre, a interpolé linéairement entre les colonnes (§5.6.1(1)). Classe retenue : la plus longue durée dont toutes les conditions sont satisfaites.</div>}
        </div>
      </div>
      <div className="note">
        <strong>À vérifier :</strong> exposition au feu normalisé (ISO 834) sur trois faces (poutre) ou en sous-face (dalle) ; poutres et
        dalles continues : tableaux 5.6 et 5.8 (colonnes « continues ») non traités, la méthode isostatique est prudente ;
        poteau : méthode A (bâtiments contreventés), N<sub>Rd</sub> à froid à fournir ; la classe atteinte est arrondie à la durée
        normalisée inférieure. Aciers de précontrainte non traités (a augmenté de 10 à 15 mm, §5.2(5)).
      </div>
    </section>
  );
}
