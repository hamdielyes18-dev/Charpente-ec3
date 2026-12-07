"use client";

// Module Voile de contreventement à ouvertures (méthode des trumeaux). Calculs dans lib/ba/voileOuvertures.js.
import { useMemo, useRef, useState } from "react";
import { useVue3D } from "../../vue3d-donnees.js";
import { calculerVoileOuvertures } from "../../../lib/ba/voileOuvertures.js";
import { CLASSES_BETON } from "../../../lib/ba/materiaux.js";
import { fmt } from "../../../lib/format.js";
import { Verdict, BoutonCopier, Champ } from "../../calculs/commun/Resultats.js";
import { Choix, Indices } from "../commun/Outils.js";

function Elevation({ L, hs, ho, ouvertures, r }) {
  const W = 480, H = 200, m = 20, k = Math.min((W - 2 * m) / L, (H - 50) / hs), y0 = H - 30;
  const X = x => m + x * k, Y = y => y0 - y * k;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", maxWidth: 520 }} role="img" aria-label="Élévation du voile et des trumeaux">
      <rect x={X(0)} y={Y(hs)} width={L * k} height={hs * k} fill="#ddd" stroke="#555" />
      {ouvertures.map((o, i) => <rect key={i} x={X(o.x)} y={Y(ho)} width={o.l * k} height={ho * k} fill="#fff" stroke="#555" />)}
      {r && !r.erreur && r.trumeaux.map(t => (
        <g key={t.nom}>
          <text x={X((t.x0 + t.x1) / 2)} y={Y(ho / 2)} fontSize="11" textAnchor="middle" fontWeight="bold">{t.nom}</text>
          <text x={X((t.x0 + t.x1) / 2)} y={Y(ho / 2) + 13} fontSize="9" textAnchor="middle">{fmt(t.part * 100, 0)} %</text>
        </g>
      ))}
      <line x1={X(0) - 4} y1={Y(hs) + 6} x2={X(0) + 30} y2={Y(hs) + 6} stroke="#d1242f" strokeWidth="2" />
      <text x={X(0) + 34} y={Y(hs) + 10} fontSize="10" fill="#d1242f">F</text>
      <line x1={X(0)} y1={y0} x2={X(L)} y2={y0} stroke="#555" strokeWidth="2" />
      <text x={X(L / 2)} y={H - 8} fontSize="10" textAnchor="middle">L = {fmt(L, 2)} m ; ouvertures de hauteur {fmt(ho, 2)} m</text>
    </svg>
  );
}

export default function ModuleVoileOuverturesBA() {
  const [L, setL] = useState("8.0"), [t, setT] = useState("200"), [hs, setHs] = useState("3.0"), [ho, setHo] = useState("2.2");
  const [ouv, setOuv] = useState([{ x: "2.0", l: "1.2" }, { x: "5.0", l: "1.0" }]);
  const [q, setQ] = useState("150"), [qMin, setQMin] = useState("80"), [F, setF] = useState("300");
  const [fck, setFck] = useState("25"), [c, setC] = useState("25"), [phiV, setPhiV] = useState("10"), [phiH, setPhiH] = useState("8"), [phiB, setPhiB] = useState("12");
  const refResultats = useRef(null), refDetail = useRef(null);
  const ouvertures = ouv.map(o => ({ x: +o.x, l: +o.l }));
  const r = useMemo(() => calculerVoileOuvertures({ L: +L, t: +t, hs: +hs, ho: +ho, ouvertures: ouv.map(o => ({ x: +o.x, l: +o.l })), q: +q, qMin: +qMin,
    F: +F, fck: +fck, fyk: 500, c: +c, phiV: +phiV, phiH: +phiH, phiB: +phiB }), [L, t, hs, ho, ouv, q, qMin, F, fck, c, phiV, phiH, phiB]);
  const maj = (i, cle, v) => setOuv(os => os.map((o, k) => (k === i ? { ...o, [cle]: v } : o)));

  useVue3D("ba-voile-ouvertures", { L, t, hs, ho, ouv });
  return (
    <section id="ba-voile-ouvertures" className="panel active">
      <div className="card">
        <h2>1. Voile, ouvertures et charges du niveau</h2>
        <div className="grid">
          <Champ id="bvo-L" label="Longueur du voile L (m)" valeur={L} onChange={setL} min="1" step="0.1" />
          <Champ id="bvo-t" label="Épaisseur t (mm)" valeur={t} onChange={setT} min="150" step="10" />
          <Champ id="bvo-hs" label={<>Hauteur d'étage h<sub>s</sub> (m)</>} valeur={hs} onChange={setHs} min="2" step="0.1" />
          <Champ id="bvo-ho" label={<>Hauteur des ouvertures h<sub>o</sub> (m)</>} valeur={ho} onChange={setHo} min="0.5" step="0.1"
            aide="Hauteur libre des trumeaux entre allège (ou plancher) et linteau." />
          <Champ id="bvo-F" label="Effort horizontal du niveau F (kN, ELU)" valeur={F} onChange={setF} min="0" step="10" aide="Part reprise par ce voile (module Contreventement)." />
          <Champ id="bvo-q" label={<>Charge verticale en tête q<sub>max</sub> (kN/m, ELU)</>} valeur={q} onChange={setQ} min="0" step="5" />
          <Champ id="bvo-qmin" label={<>Charge verticale minimale q<sub>min</sub> (kN/m)</>} valeur={qMin} onChange={setQMin} min="0" step="5" aide="Combinaison 1,0G + vent ou séisme." />
          <Choix id="bvo-beton" label="Classe de béton" valeur={fck} onChange={setFck} options={CLASSES_BETON.filter(v => v.fck <= 50).map(v => [String(v.fck), v.nom])} />
          <Champ id="bvo-c" label="Enrobage (mm)" valeur={c} onChange={setC} min="15" step="5" />
          <Choix id="bvo-phiv" label="Aciers verticaux d'âme" valeur={phiV} onChange={setPhiV} options={[8, 10, 12].map(v => [String(v), `HA${v}`])} />
          <Choix id="bvo-phih" label="Aciers horizontaux" valeur={phiH} onChange={setPhiH} options={[8, 10, 12].map(v => [String(v), `HA${v}`])} />
          <Choix id="bvo-phib" label="Barres des potelets" valeur={phiB} onChange={setPhiB} options={[10, 12, 14, 16, 20].map(v => [String(v), `HA${v}`])} />
        </div>
        <h2>2. Ouvertures</h2>
        <div style={{ overflowX: "auto" }}>
          <table id="bvo-ouv"><thead><tr><th>Ouverture</th><th>Bord gauche x (m)</th><th>Largeur l (m)</th><th></th></tr></thead><tbody>
            {ouv.map((o, i) => (
              <tr key={i}><td>O{i + 1}</td>
                <td><input aria-label={`Position de l'ouverture ${i + 1}`} type="number" min="0" step="0.1" value={o.x} onChange={e => maj(i, "x", e.target.value)} /></td>
                <td><input aria-label={`Largeur de l'ouverture ${i + 1}`} type="number" min="0.1" step="0.1" value={o.l} onChange={e => maj(i, "l", e.target.value)} /></td>
                <td><button type="button" onClick={() => setOuv(os => os.filter((_, k) => k !== i))}>Retirer</button></td></tr>
            ))}
          </tbody></table>
        </div>
        <div className="actions"><button type="button" onClick={() => setOuv(os => [...os, { x: "1.0", l: "0.9" }])}>Ajouter une ouverture</button></div>
        <Elevation L={+L} hs={+hs} ho={+ho} ouvertures={ouvertures} r={r} />
      </div>
      <div className="card" ref={refResultats}><h2>Résultats</h2>
        <div id="bvo-verdict"><Verdict erreur={r.erreur} ok={r.ok} tauxMax={r.tauxMax} /></div>
        {!r.erreur && (
          <div style={{ overflowX: "auto" }}>
            <table id="bvo-res"><thead><tr><th>Trumeau</th><th>Largeur</th><th>Part de F</th><th>V (kN)</th><th>M (kN·m)</th><th>N<sub>max</sub> / N<sub>min</sub> (kN)</th><th>Ferraillage</th><th>Taux</th></tr></thead><tbody>
              {r.trumeaux.map(t => (
                <tr key={t.nom}><td><strong>{t.nom}</strong></td><td className="num">{fmt(t.l, 2)} m</td><td className="num">{fmt(t.part * 100, 1)} %</td>
                  <td className="num">{fmt(t.V, 1)}</td><td className="num">{fmt(t.M, 1)}</td><td className="num">{fmt(t.NMax, 0)} / {fmt(t.NMin, 0)}</td>
                  {t.voile.erreur ? <td colSpan={2}><Indices t={t.voile.erreur} /></td> : <>
                    <td>potelets {t.voile.choix.k} × 2 HA{t.voile.phiB} ; âme HA{t.voile.phiV}/{t.voile.sV} ; horizontaux HA{t.voile.phiH}/{t.voile.sH}</td>
                    <td className="num" style={{ color: t.voile.tauxMax <= 1 ? undefined : "#d1242f" }}><strong>{fmt(t.voile.tauxMax * 100, 0)} %</strong></td></>}
                </tr>
              ))}
            </tbody></table>
          </div>
        )}
        <div className="actions"><BoutonCopier refResultats={refResultats} refDetail={refDetail} desactive={!!r.erreur} /></div>
      </div>
      <div className="card"><h2>Détail des calculs</h2>
        <div id="bvo-detail" ref={refDetail}>{!r.erreur && (
          <div className="formula">
            Trumeaux encastrés en tête et en pied sur h<sub>o</sub> : k<sub>i</sub> = 1/(h<sub>o</sub>³/(12EI<sub>i</sub>) + 1,2h<sub>o</sub>/(GA<sub>i</sub>)), G = E/2,4 ;
            V<sub>i</sub> = F·k<sub>i</sub>/Σk ; M<sub>i</sub> = V<sub>i</sub>·h<sub>o</sub>/2<br />
            Charge verticale par largeur d'influence (trumeau + demi-ouvertures voisines), avec le poids propre du voile au-dessus des ouvertures
            ({fmt(r.ppMur, 1)} kN/m ELU) et du trumeau jusqu'à mi-hauteur<br />
            {r.trumeaux.map(t => <span key={t.nom}>{t.nom} : l = {fmt(t.l, 2)} m, largeur d'influence {fmt(t.linfl, 2)} m, k relatif = {fmt(t.part, 3)}<br /></span>)}
            Chaque trumeau est ensuite vérifié comme un voile (module Voile : flexion composée, bielles, compression hors plan sur h<sub>o</sub>).
          </div>
        )}</div>
      </div>
      <div className="note">
        <strong>À vérifier :</strong> méthode simplifiée des trumeaux (linteaux et allèges supposés infiniment raides, trumeaux
        bi-encastrés) : elle surestime la raideur pour des linteaux élancés — un calcul aux éléments finis ou par la méthode
        des voiles couplés est préférable dans ce cas ; les linteaux sont à dimensionner séparément (module Linteau) ;
        les trumeaux de largeur inférieure à 4t sont des poteaux (module Poteau).
      </div>
    </section>
  );
}
