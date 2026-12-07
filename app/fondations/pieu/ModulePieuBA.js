"use client";

// Module Pieu foré isolé (portance par couches et fût en béton armé). Calculs dans lib/ba/pieu.js.
import { useMemo, useRef, useState } from "react";
import { useVue3D } from "../../vue3d-donnees.js";
import { calculerPieu } from "../../../lib/ba/pieu.js";
import { CLASSES_BETON } from "../../../lib/ba/materiaux.js";
import { fmt } from "../../../lib/format.js";
import { Verdict, BoutonCopier, Champ } from "../../calculs/commun/Resultats.js";
import { Choix, TableVerifs } from "../../beton/commun/Outils.js";

const COUCHES0 = [{ nom: "Remblai, limon", e: "3", qs: "20" }, { nom: "Argile raide", e: "6", qs: "60" }, { nom: "Marne (ancrage)", e: "3", qs: "90" }];

function Coupe({ r }) {
  const W = 220, H = 260, haut = 14, bas = H - 20, k = (bas - haut) / r.L, x0 = 110, demi = 18;
  let z = haut;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", maxWidth: 240 }} role="img" aria-label="Coupe du pieu et des couches">
      {r.couches.map((c, i) => { const y = z; z += c.e * k; return (
        <g key={i}><rect x={0} y={y} width={W} height={c.e * k} fill={["#f3e9d2", "#e6d5b8", "#d9c4a0", "#cbb48a"][i % 4]} />
          <text x={4} y={y + 12} fontSize="9">{c.nom}</text><text x={4} y={y + 23} fontSize="9">qs = {fmt(c.qs, 0)} kPa</text></g>); })}
      <rect x={x0 - demi} y={haut - 8} width={2 * demi} height={bas - haut + 8} fill="#bbb" stroke="#555" />
      <line x1={x0} y1={0} x2={x0} y2={haut - 8} stroke="#d1242f" strokeWidth="2" markerEnd="url(#fl)" />
      <defs><marker id="fl" markerWidth="6" markerHeight="6" refX="3" refY="5" orient="auto"><path d="M0,0 L6,0 L3,6 z" fill="#d1242f" /></marker></defs>
      <text x={x0 + demi + 4} y={bas + 12} fontSize="9">qb = {fmt(r.qb, 0)} kPa</text>
    </svg>
  );
}

export default function ModulePieuBA() {
  const [D, setD] = useState("600"), [chemise, setChemise] = useState("0"), [qb, setQb] = useState("2500"), [NEd, setNEd] = useState("1300");
  const [couches, setCouches] = useState(COUCHES0);
  const [fck, setFck] = useState("25"), [nb, setNb] = useState("8"), [phi, setPhi] = useState("16");
  const [g1, setG1] = useState("1.15"), [g2, setG2] = useState("1.1"), [gb, setGb] = useState("1.1"), [gs, setGs] = useState("1.1");
  const refResultats = useRef(null), refDetail = useRef(null);
  const maj = (i, cle, v) => setCouches(cs => cs.map((c, k) => (k === i ? { ...c, [cle]: v } : c)));
  const r = useMemo(() => calculerPieu({ D: +D, chemise: chemise === "1", qb: +qb, NEd: +NEd, couches: couches.map(c => ({ nom: c.nom, e: +c.e, qs: +c.qs })),
    fck: +fck, fyk: 500, nBarres: +nb, phi: +phi, gRd1: +g1, gRd2: +g2, gb: +gb, gs: +gs }), [D, chemise, qb, NEd, couches, fck, nb, phi, g1, g2, gb, gs]);

  useVue3D("ba-pieu", { D, couches: couches.map(c => c.e) });
  return (
    <section id="ba-pieu" className="panel active">
      <div className="card">
        <h2>1. Pieu et effort</h2>
        <div className="grid">
          <Champ id="bpi-D" label="Diamètre nominal D (mm)" valeur={D} onChange={setD} min="300" step="50" />
          <Choix id="bpi-chem" label="Mise en œuvre" valeur={chemise} onChange={setChemise} options={[["0", "Foré sans chemisage permanent"], ["1", "Chemisage permanent"]]} />
          <Champ id="bpi-ned" label={<>Effort de compression en tête N<sub>Ed</sub> (kN, ELU)</>} valeur={NEd} onChange={setNEd} min="1" step="50" />
          <Champ id="bpi-qb" label={<>Résistance de pointe unitaire q<sub>b</sub> (kPa)</>} valeur={qb} onChange={setQb} min="0" step="100"
            aide="Valeur de l'étude géotechnique (pressiomètre ou pénétromètre, NF P 94-262)." />
          <Choix id="bpi-beton" label="Classe de béton" valeur={fck} onChange={setFck} options={CLASSES_BETON.filter(v => v.fck <= 50).map(v => [String(v.fck), v.nom])} />
          <Champ id="bpi-nb" label="Nombre de barres longitudinales" valeur={nb} onChange={setNb} min="0" step="1" />
          <Choix id="bpi-phi" label="Diamètre des barres" valeur={phi} onChange={setPhi} options={[12, 14, 16, 20, 25].map(v => [String(v), `HA${v}`])} />
        </div>
        <h2>2. Couches traversées (de haut en bas)</h2>
        <div style={{ overflowX: "auto" }}>
          <table id="bpi-couches"><thead><tr><th>Couche</th><th>Épaisseur (m)</th><th>Frottement q<sub>s</sub> (kPa)</th><th></th></tr></thead><tbody>
            {couches.map((c, i) => (
              <tr key={i}>
                <td><input aria-label={`Nom de la couche ${i + 1}`} value={c.nom} onChange={e => maj(i, "nom", e.target.value)} /></td>
                <td><input aria-label={`Épaisseur de la couche ${i + 1}`} type="number" min="0.1" step="0.5" value={c.e} onChange={e => maj(i, "e", e.target.value)} /></td>
                <td><input aria-label={`Frottement de la couche ${i + 1}`} type="number" min="0" step="5" value={c.qs} onChange={e => maj(i, "qs", e.target.value)} /></td>
                <td>{couches.length > 1 && <button type="button" onClick={() => setCouches(cs => cs.filter((_, k) => k !== i))}>Retirer</button>}</td>
              </tr>
            ))}
          </tbody></table>
        </div>
        <div className="actions"><button type="button" onClick={() => setCouches(cs => [...cs, { nom: `Couche ${cs.length + 1}`, e: "2", qs: "50" }])}>Ajouter une couche</button></div>
        <h2>3. Coefficients partiels</h2>
        <div className="grid">
          <Champ id="bpi-g1" label={<>γ<sub>R;d1</sub> (modèle)</>} valeur={g1} onChange={setG1} min="1" step="0.05" />
          <Champ id="bpi-g2" label={<>γ<sub>R;d2</sub> (corrélation)</>} valeur={g2} onChange={setG2} min="1" step="0.05" />
          <Champ id="bpi-gb" label={<>γ<sub>b</sub> (pointe)</>} valeur={gb} onChange={setGb} min="1" step="0.05" />
          <Champ id="bpi-gs" label={<>γ<sub>s</sub> (frottement)</>} valeur={gs} onChange={setGs} min="1" step="0.05" />
        </div>
      </div>
      <div className="card" ref={refResultats}><h2>Résultats</h2>
        <div id="bpi-verdict"><Verdict erreur={r.erreur} ok={r.ok} tauxMax={r.tauxMax} /></div>
        {!r.erreur && (<>
          <div style={{ display: "flex", gap: 16, flexWrap: "wrap", alignItems: "flex-start" }}>
            <Coupe r={r} />
            <div style={{ overflowX: "auto", flex: 1 }}>
              <table id="bpi-portance"><thead><tr><th>Terme</th><th>Valeur</th></tr></thead><tbody>
                {r.couches.map((c, i) => <tr key={i}><td>Frottement {c.nom} : q<sub>s</sub>·π·D·e</td><td className="num">{fmt(c.Rs, 0)} kN</td></tr>)}
                <tr><td>Frottement total R<sub>s</sub></td><td className="num">{fmt(r.Rs, 0)} kN</td></tr>
                <tr><td>Pointe R<sub>b</sub> = q<sub>b</sub>·π·D²/4</td><td className="num">{fmt(r.Rb, 0)} kN</td></tr>
                <tr><td><strong>Portance de calcul R<sub>c;d</sub></strong></td><td className="num"><strong>{fmt(r.Rcd, 0)} kN</strong></td></tr>
                <tr><td>Résistance du fût N<sub>Rd</sub></td><td className="num">{fmt(r.NRd, 0)} kN</td></tr>
              </tbody></table>
            </div>
          </div>
          <TableVerifs id="bpi-res" verifs={r.verifs} />
        </>)}
        <div className="actions"><BoutonCopier refResultats={refResultats} refDetail={refDetail} desactive={!!r.erreur} /></div>
      </div>
      <div className="card"><h2>Détail des calculs</h2>
        <div id="bpi-detail" ref={refDetail}>{!r.erreur && (
          <div className="formula">
            Longueur du pieu L = {fmt(r.L, 2)} m ; R<sub>b;k</sub> = R<sub>b</sub>/(γ<sub>R;d1</sub>·γ<sub>R;d2</sub>) = {fmt(r.Rbk, 0)} kN ; R<sub>s;k</sub> = {fmt(r.Rsk, 0)} kN<br />
            R<sub>c;d</sub> = R<sub>b;k</sub>/γ<sub>b</sub> + R<sub>s;k</sub>/γ<sub>s</sub> = {fmt(r.Rbk / r.gb, 0)} + {fmt(r.Rsk / r.gs, 0)} = {fmt(r.Rcd, 0)} kN<br />
            Fût : diamètre de calcul d = {fmt(r.dCalc, 0)} mm (§2.3.4.2) ; A<sub>c,calc</sub> = {fmt(r.AcCalc, 0)} mm² ; f<sub>cd</sub> = f<sub>ck</sub>/(γ<sub>c</sub>·k<sub>f</sub>) = {r.fck}/(1,5 × {fmt(r.kf, 1)}) = {fmt(r.fcdPieu, 2)} MPa<br />
            A<sub>s</sub> = {r.nBarres} HA{r.phi} = {fmt(r.As, 0)} mm² ; N<sub>Rd</sub> = A<sub>c,calc</sub>·f<sub>cd</sub> + A<sub>s</sub>·f<sub>yd</sub> = {fmt(r.NRd, 0)} kN<br />
            Armatures minimales (tableau 9.6N) pour A<sub>c</sub> = {fmt(r.Ac / 1e6, 3)} m² : {fmt(r.AsMin, 0)} mm²
          </div>
        )}</div>
      </div>
      <div className="note">
        <strong>À vérifier :</strong> frottements et pointe unitaires issus du rapport géotechnique (pas de calcul pressiométrique ici) ;
        coefficients partiels proposés par défaut (γ<sub>R;d1</sub> = 1,15, γ<sub>R;d2</sub> = 1,1, γ<sub>b</sub> = γ<sub>s</sub> = 1,1)
        à confirmer selon la méthode de la NF P 94-262 et la classe du pieu ; frottement négatif, effet de groupe, efforts
        horizontaux, tassement et flambement du fût (sols très mous) non traités ; fût vérifié en compression centrée (flexion non traitée).
      </div>
    </section>
  );
}
