"use client";

// Module Vent par zones (EN 1991-1-4 §7.2). Calculs dans lib/ec3/ventZones.js ; q_p par lib/ec3/charges.js.
import { useMemo, useRef, useState } from "react";
import { useVue3D } from "../../vue3d-donnees.js";
import { calculerVentZones } from "../../../lib/ec3/ventZones.js";
import { calculerCharges, VB0, TERRAIN } from "../../../lib/ec3/charges.js";
import { fmt } from "../../../lib/format.js";
import { BoutonCopier, Champ } from "../../calculs/commun/Resultats.js";
import { Choix } from "../../beton/commun/Outils.js";

const c2 = v => (v > 0 ? "+" : "") + fmt(v, 2);
const cpeTxt = ([a, b]) => (Math.abs(a - b) < 1e-9 ? c2(a) : `${c2(a)} / ${c2(b)}`);

function Tableau({ id, titre, lignes }) {
  return (
    <div style={{ overflowX: "auto" }}>
      <table id={id}><thead><tr><th>{titre}</th><th>Étendue</th><th>c<sub>pe,10</sub></th><th>w<sub>e</sub> = q<sub>p</sub>·c<sub>pe</sub> (kN/m²)</th><th>w<sub>net</sub> mini / maxi (kN/m²)</th></tr></thead>
        <tbody>{lignes.map(l => (
          <tr key={l.z}><td><strong>{l.z}</strong></td><td>{l.dim}</td><td className="num">{cpeTxt(l.cpe)}</td>
            <td className="num">{cpeTxt(l.we)}</td><td className="num">{fmt(l.wnetMin, 2)} / {fmt(l.wnetMax, 2)}</td></tr>
        ))}</tbody>
      </table>
    </div>
  );
}

function Plan({ c, typeToit }) {
  const W = 340, H = 220, m = 30, k = Math.min((W - 2 * m) / c.B, (H - 2 * m) / c.D), X = x => m + x * k, Y = y => m + y * k;
  const e = c.e, band = Math.min(e / 10, c.D);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", maxWidth: 360 }} role="img" aria-label="Zones de toiture en plan">
      <rect x={X(0)} y={Y(0)} width={c.B * k} height={c.D * k} fill="#f4f6f8" stroke="#555" />
      <rect x={X(0)} y={Y(0)} width={c.B * k} height={band * k} fill="rgba(209,36,47,0.18)" />
      <rect x={X(0)} y={Y(0)} width={Math.min(e / 4, c.B / 2) * k} height={band * k} fill="rgba(209,36,47,0.35)" />
      <rect x={X(c.B - Math.min(e / 4, c.B / 2))} y={Y(0)} width={Math.min(e / 4, c.B / 2) * k} height={band * k} fill="rgba(209,36,47,0.35)" />
      {typeToit === "deux" && c.th === "0" && <line x1={X(0)} y1={Y(c.D / 2)} x2={X(c.B)} y2={Y(c.D / 2)} stroke="#555" strokeDasharray="5 3" />}
      <text x={X(0) + 3} y={Y(band / 2) + 4} fontSize="10">F</text><text x={X(c.B / 2)} y={Y(band / 2) + 4} fontSize="10" textAnchor="middle">G</text>
      <text x={X(c.B / 2)} y={Y(Math.min(c.D * 0.3, c.D / 2 - 0.5))} fontSize="10" textAnchor="middle">H</text>
      {[0.2, 0.5, 0.8].map(f => <line key={f} x1={X(c.B * f)} y1={8} x2={X(c.B * f)} y2={Y(0) - 4} stroke="#1f6feb" strokeWidth="2" markerEnd="url(#vfl)" />)}
      <defs><marker id="vfl" markerWidth="6" markerHeight="6" refX="3" refY="5" orient="auto"><path d="M0,0 L6,0 L3,6 z" fill="#1f6feb" /></marker></defs>
      <text x={W / 2} y={H - 6} fontSize="10" textAnchor="middle">Vent ↓ — face au vent {fmt(c.B, 1)} m, profondeur {fmt(c.D, 1)} m, e = {fmt(c.e, 2)} m</text>
    </svg>
  );
}

export default function ModuleVent() {
  const [b, setB] = useState("30"), [d, setD] = useState("20"), [h, setH] = useState("8"), [toit, setToit] = useState("deux"), [pente, setPente] = useState("10");
  const [modeQp, setModeQp] = useState("calcul"), [qpS, setQpS] = useState("0.7"), [region, setRegion] = useState("2"), [terrain, setTerrain] = useState("IIIa");
  const [ouv, setOuv] = useState("aucune"), [rap, setRap] = useState("3"), [vue, setVue] = useState("0");
  const refResultats = useRef(null), refDetail = useRef(null);
  const ch = useMemo(() => calculerCharges({ zone: "A1", A: 0, mu: 0.8, ce: 1, ct: 1, region, terrain, z: +h, cpe: 1 }), [region, terrain, h]);
  const qp = modeQp === "calcul" ? (ch.erreur ? NaN : ch.qp) : +qpS;
  const r = useMemo(() => calculerVentZones({ b: +b, d: +d, h: +h, qp, toiture: toit, pente: +pente, ouvertures: ouv, rapport: +rap }),
    [b, d, h, qp, toit, pente, ouv, rap]);
  const c = r.erreur ? null : r.cas[Math.min(+vue, r.cas.length - 1)];

  useVue3D("vent", { b, d, h, toit, pente });
  return (
    <section id="vent" className="panel active">
      <div className="card">
        <h2>1. Bâtiment</h2>
        <div className="grid">
          <Champ id="vz-b" label="Longueur b du long pan (m)" valeur={b} onChange={setB} min="1" step="1" />
          <Champ id="vz-d" label="Largeur d du pignon (m)" valeur={d} onChange={setD} min="1" step="1" />
          <Champ id="vz-h" label="Hauteur totale h (m, au faîtage)" valeur={h} onChange={setH} min="1" step="0.5" />
          <Choix id="vz-toit" label="Toiture" valeur={toit} onChange={setToit} options={[["terrasse", "Terrasse (rives vives)"], ["un", "Un versant"], ["deux", "Deux versants"]]} />
          {toit !== "terrasse" && <Champ id="vz-pente" label="Pente α (°)" valeur={pente} onChange={setPente} min="0" max="75" step="1" />}
        </div>
        <h2>2. Pression dynamique de pointe</h2>
        <div className="grid">
          <Choix id="vz-modeqp" label={<>q<sub>p</sub></>} valeur={modeQp} onChange={setModeQp} options={[["calcul", "Calculée (région, terrain, z = h)"], ["saisie", "Saisie"]]} />
          {modeQp === "calcul" ? (<>
            <Choix id="vz-region" label="Région de vent" valeur={region} onChange={setRegion} options={Object.keys(VB0).map(k => [k, `Région ${k} (vb,0 = ${VB0[k]} m/s)`])} />
            <Choix id="vz-terrain" label="Catégorie de terrain" valeur={terrain} onChange={setTerrain} options={Object.entries(TERRAIN).map(([k, v]) => [k, `${k} : ${v[2]}`])} />
          </>) : <Champ id="vz-qp" label={<>q<sub>p</sub> (kN/m²)</>} valeur={qpS} onChange={setQpS} min="0" step="0.05" />}
        </div>
        <h2>3. Ouvertures (pression intérieure)</h2>
        <div className="grid">
          <Choix id="vz-ouv" label="Face dominante" valeur={ouv} onChange={setOuv}
            options={[["aucune", "Aucune (cpi = +0,2 et −0,3)"], ["D", "Paroi au vent (D)"], ["E", "Paroi sous le vent (E)"], ["A", "Paroi latérale (zone A)"]]} />
          {ouv !== "aucune" && <Champ id="vz-rap" label="Rapport des ouvertures de la face dominante aux autres faces" valeur={rap} onChange={setRap} min="2" step="0.5"
            aide="2 → cpi = 0,75·cpe ; 3 ou plus → 0,90·cpe (§7.2.9(5))." />}
        </div>
      </div>
      <div className="card" ref={refResultats}><h2>Résultats</h2>
        {r.erreur ? <div className="verdict ko"><span>✖</span><div>{r.erreur}</div></div> : (<>
          <p>q<sub>p</sub> = <strong>{fmt(r.qp, 3)} kN/m²</strong>{r.typeToit !== r.toiture ? " — pente < 5° : toiture traitée comme une toiture-terrasse" : ""} ;
            c<sub>pi</sub> = {c.cpis.map(c2).join(" et ")}</p>
          <div className="grid"><Choix id="vz-vue" label="Direction du vent" valeur={String(Math.min(+vue, r.cas.length - 1))} onChange={setVue} options={r.cas.map((k, i) => [String(i), k.nom])} /></div>
          <Plan c={c} typeToit={r.typeToit} />
          <p>e = min(b ; 2h) = {fmt(c.e, 2)} m ; h/d = {fmt(c.hd, 2)}</p>
          <p>Résultante horizontale (faces D et E, §7.2.2(3)) : c<sub>pe,D</sub> − c<sub>pe,E</sub> = {fmt(c.resultante.cNet, 2)} ;
            facteur de corrélation {fmt(c.resultante.fcor, 3)} (0,85 pour h/d ≤ 1, 1 pour h/d ≥ 5) → w = {fmt(c.resultante.w, 3)} kN/m²,
            soit F<sub>w</sub> ≈ {fmt(c.resultante.F, 0)} kN sur la façade ({fmt(c.B, 2)} × h). Le facteur ne s'applique pas aux pressions locales ni aux zones ci-dessous.</p>
          <Tableau id="vz-murs" titre="Paroi (zone)" lignes={c.murs} />
          <Tableau id="vz-toit" titre="Toiture (zone)" lignes={c.toit} />
          {r.portique && (
            <div className="formula" id="vz-portique">
              Valeurs moyennes pour un portique courant (vent sur le long pan, hors bandes d'extrémité de largeur e/4), à reporter dans l'onglet Portique :
              c<sub>pe</sub> D = {c2(r.portique.D)} ; E = {c2(r.portique.E)} ; versant au vent (G sur e/10 puis H) = {c2(r.portique.toitVent)} (surpression {c2(r.portique.toitVentSur)}) ;
              versant sous le vent (J sur e/10 puis I) = {c2(r.portique.toitSous)} (surpression {c2(r.portique.toitSousSur)})
            </div>
          )}
        </>)}
        <div className="actions"><BoutonCopier refResultats={refResultats} refDetail={refDetail} desactive={!!r.erreur} /></div>
      </div>
      <div className="card"><h2>Détail des calculs</h2>
        <div id="vz-detail" ref={refDetail}>{!r.erreur && (
          <div className="formula">
            {modeQp === "calcul" && <>q<sub>b</sub> = {fmt(ch.qb, 3)} kN/m² ; c<sub>e</sub>(z = {fmt(ch.zCalc, 1)} m) = {fmt(ch.ceZ, 3)} → q<sub>p</sub> = {fmt(ch.qp, 3)} kN/m²<br /></>}
            Parois : tableau 7.1 interpolé en h/d ; toiture : tableau {r.typeToit === "terrasse" ? "7.2" : r.typeToit === "un" ? "7.3a / 7.3b" : "7.4a / 7.4b"}, valeurs c<sub>pe,10</sub>
            (surfaces chargées ≥ 10 m²) ; deux valeurs « dépression / surpression » lorsque la norme en donne deux (à combiner séparément).<br />
            w<sub>net</sub> = q<sub>p</sub>·(c<sub>pe</sub> − c<sub>pi</sub>), positif vers la paroi, extrêmes sur les valeurs de c<sub>pe</sub> et c<sub>pi</sub>.
          </div>
        )}</div>
      </div>
      <div className="note">
        <strong>À vérifier :</strong> valeurs c<sub>pe,10</sub> recommandées de l'EN 1991-1-4 (l'annexe nationale française peut les
        modifier) ; c<sub>pe,1</sub> pour les petites surfaces (fixations, bacs) non donné ; toiture-terrasse à rives vives seulement
        (acrotères, rives arrondies non traités) ; facteur de manque de corrélation (§7.2.2(3)) appliqué à la seule résultante
        horizontale, pas aux pressions des zones (prudent) ; z<sub>e</sub> = h pour toutes les parois (h ≤ b) ; bâtiments ouverts, toitures isolées, auvents non traités.
      </div>
    </section>
  );
}
