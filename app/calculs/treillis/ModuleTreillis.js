"use client";

// Module Poutre treillis en tubes carrés (Pratt, Howe, Warren). Calculs dans lib/ec3/treillis.js et lib/ec3/structure2d.js.
import { useMemo, useRef, useState } from "react";
import { useVue3D } from "../../vue3d-donnees.js";
import { calculerTreillis, TYPES } from "../../../lib/ec3/treillis.js";
import { fmt } from "../../../lib/format.js";
import { Verdict, BoutonCopier, Champ, NUANCES } from "../commun/Resultats.js";
import { Choix } from "../../beton/commun/Outils.js";
import { PROFILS_ATM } from "../../../lib/ec3/profilsATM.js";

const TUBES_ATM = PROFILS_ATM.filter(p => p.famille === "carre" && p.matiere === "Acier");

const FAMILLES = [["sup", "Membrure supérieure"], ["inf", "Membrure inférieure"], ["mont", "Montants"], ["diag", "Diagonales"]];

function Schema({ r }) {
  const W = 560, m = 20, k = (W - 2 * m) / r.L, H = r.h * k + 50, X = x => m + x * k, Y = y => H - 25 - y * k;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", maxWidth: 640 }} role="img" aria-label="Efforts normaux dans les barres du treillis">
      {r.barres.map((b, i) => {
        const a = r.noeuds[b.i], c = r.noeuds[b.j], v = r.verifs[i], tr = v.N >= 0;
        return (
          <g key={i}>
            <line x1={X(a.x)} y1={Y(a.y)} x2={X(c.x)} y2={Y(c.y)} stroke={v.taux > 1 ? "#000" : tr ? "#1f6feb" : "#d1242f"}
              strokeWidth={1.5 + 3 * Math.min(v.taux, 1)} />
            {Math.abs(v.N) > 0.5 && <text x={(X(a.x) + X(c.x)) / 2} y={(Y(a.y) + Y(c.y)) / 2 - 3} fontSize="8" textAnchor="middle">{fmt(v.N, 0)}</text>}
          </g>
        );
      })}
      <polygon points={`${X(0)},${Y(0)} ${X(0) - 7},${Y(0) + 12} ${X(0) + 7},${Y(0) + 12}`} fill="#555" />
      <circle cx={X(r.L)} cy={Y(0) + 6} r="6" fill="none" stroke="#555" />
      <text x={W / 2} y={H - 4} fontSize="10" textAnchor="middle">N (kN, ELU) : bleu = traction, rouge = compression, noir = barre insuffisante</text>
    </svg>
  );
}

export default function ModuleTreillis() {
  const [type, setType] = useState("pratt"), [L, setL] = useState("16"), [h, setH] = useState("1.6"), [n, setN] = useState("8");
  const [entraxe, setEntraxe] = useState("6"), [G, setG] = useState("0.4"), [Q, setQ] = useState("0.6"), [fy, setFy] = useState("355");
  const [fab, setFab] = useState("chaud"), [Lhp, setLhp] = useState("2.0"), [bb, setBb] = useState("non");
  const [sec, setSec] = useState({ sup: ["80", "4"], inf: ["70", "4"], mont: ["50", "3"], diag: ["60", "3"] });
  const refResultats = useRef(null), refDetail = useRef(null);
  const r = useMemo(() => calculerTreillis({ type, L: +L, h: +h, n: +n, entraxe: +entraxe, G: +G, Q: +Q, fy: +fy, fabrication: fab, LcrHorsPlan: +Lhp, annexeBB: bb === "oui",
    sections: Object.fromEntries(Object.entries(sec).map(([g, [b, t]]) => [g, [+b, +t]])) }), [type, L, h, n, entraxe, G, Q, fy, fab, Lhp, sec, bb]);
  const majSec = (g, i, v) => setSec(s => ({ ...s, [g]: s[g].map((x, k) => (k === i ? v : x)) }));
  const pire = g => (r.erreur ? null : r.verifs.filter(v => v.g === g).reduce((a, v) => (v.taux > a.taux ? v : a)));
  const tauxMax = r.erreur ? 0 : Math.max(r.tauxMax, r.fleche / r.flecheLim);

  useVue3D("treillis", { type, L, h, n, sec });
  return (
    <section id="treillis" className="panel active">
      <div className="card">
        <h2>1. Géométrie et charges</h2>
        <div className="grid">
          <Choix id="tr-type" label="Type de treillis" valeur={type} onChange={setType} options={Object.entries(TYPES)} />
          <Champ id="tr-L" label="Portée L (m)" valeur={L} onChange={setL} min="2" step="0.5" />
          <Champ id="tr-h" label="Hauteur entre axes des membrures h (m)" valeur={h} onChange={setH} min="0.3" step="0.1" aide="Usuellement L/10 à L/15." />
          <Champ id="tr-n" label="Nombre de panneaux (pair)" valeur={n} onChange={setN} min="2" step="2" />
          <Champ id="tr-e" label="Entraxe des fermes (m)" valeur={entraxe} onChange={setEntraxe} min="1" step="0.5" />
          <Champ id="tr-G" label="Charges permanentes G (kN/m², hors poids du treillis)" valeur={G} onChange={setG} min="0" step="0.05" />
          <Champ id="tr-Q" label="Charge variable Q (kN/m², neige ou entretien)" valeur={Q} onChange={setQ} min="0" step="0.05" />
          <Choix id="tr-fy" label="Nuance d'acier" valeur={fy} onChange={setFy} options={NUANCES} />
          <Choix id="tr-fab" label="Fabrication des tubes" valeur={fab} onChange={setFab} options={[["chaud", "Finis à chaud (courbe a)"], ["froid", "Formés à froid (courbe c)"]]} />
          <Champ id="tr-lhp" label="Longueur de flambement hors plan de la membrure supérieure (m)" valeur={Lhp} onChange={setLhp} min="0.5" step="0.1"
            aide="Entraxe des pannes contreventées ou des points du contreventement de toiture." />
          <Choix id="tr-bb" label="Longueurs de flambement" valeur={bb} onChange={setBb} options={[["non", "Longueurs d'épure L (prudent)"],
            ["oui", "Annexe BB.1.3 : membrures 0,9·L, barres de treillis 0,75·L (tubes soudés sur tout le pourtour)"]]} />
        </div>
        <h2>2. Sections (tubes carrés b × t, mm, standards ou libres)</h2>
        <div className="grid">
          {FAMILLES.map(([g, nom]) => (
            <div key={g}><label>{nom}</label>
              <select aria-label={`${nom} : tube standard`} value={TUBES_ATM.some(p => p.dims.B === +sec[g][0] && p.dims.t === +sec[g][1]) ? `${+sec[g][0]}-${+sec[g][1]}` : ""}
                onChange={e => e.target.value && setSec(s => ({ ...s, [g]: e.target.value.split("-") }))}>
                <option value="">Section libre (b × t ci-dessous)</option>
                {TUBES_ATM.map(p => <option key={p.n} value={`${p.dims.B}-${p.dims.t}`}>Standard : {p.n.replace("Tube ", "")}</option>)}
              </select>
              <div style={{ display: "flex", gap: 6, marginTop: 4 }}>
                <input aria-label={`${nom} : côté b`} type="number" min="20" step="10" value={sec[g][0]} onChange={e => majSec(g, 0, e.target.value)} />
                <input aria-label={`${nom} : épaisseur t`} type="number" min="2" step="0.5" value={sec[g][1]} onChange={e => majSec(g, 1, e.target.value)} />
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="card" ref={refResultats}><h2>Résultats</h2>
        <div id="tr-verdict"><Verdict erreur={r.erreur} ok={r.ok} tauxMax={tauxMax}
          message={!r.erreur && r.classe4 ? "Paroi de classe 4 : épaissir les tubes" : undefined} /></div>
        {!r.erreur && (<>
          <Schema r={r} />
          <div style={{ overflowX: "auto" }}>
            <table id="tr-res"><thead><tr><th>Famille</th><th>Section</th><th>Classe</th><th>Barre la plus sollicitée</th><th>N<sub>Ed</sub> (kN)</th><th>Résistance (kN)</th><th>Taux</th></tr></thead><tbody>
              {FAMILLES.map(([g, nom]) => {
                const v = pire(g), s = r.S[g];
                return (
                  <tr key={g}><td>{nom}</td><td>□ {s.b} × {s.t} ({fmt(s.m, 1)} kg/m)</td><td className="num">{s.classe}</td>
                    <td>{v.N >= 0 ? "traction" : `compression, λ̄ = ${fmt(v.lam, 2)}, χ = ${fmt(v.chi, 3)}`}</td>
                    <td className="num">{fmt(v.N, 1)}</td><td className="num">{fmt(v.N >= 0 ? v.NtRd : v.NbRd, 1)}</td>
                    <td className="num" style={{ color: v.taux > 1 ? "#d1242f" : undefined }}><strong>{fmt(v.taux * 100, 0)} %</strong></td></tr>
                );
              })}
              <tr><td colSpan={4}>Flèche à mi-portée sous G + Q (limite L/300)</td><td className="num">{fmt(r.fleche, 1)} mm</td><td className="num">{fmt(r.flecheLim, 1)} mm</td>
                <td className="num"><strong>{fmt(r.fleche / r.flecheLim * 100, 0)} %</strong></td></tr>
            </tbody></table>
          </div>
        </>)}
        <div className="actions"><BoutonCopier refResultats={refResultats} refDetail={refDetail} desactive={!!r.erreur} /></div>
      </div>
      <div className="card"><h2>Détail des calculs</h2>
        <div id="tr-detail" ref={refDetail}>{!r.erreur && (
          <div className="formula">
            Poids propre du treillis : {fmt(r.poids, 2)} kN ({fmt(r.poids / r.L / r.entraxe, 3)} kN/m²) ; charges aux nœuds de la membrure supérieure :
            (1,35G + 1,5Q)·p·e = {fmt((1.35 * r.G + 1.5 * r.Q) * r.L / r.n * r.entraxe, 2)} kN (nœuds courants)<br />
            Analyse : nœuds articulés, méthode des déplacements (efforts normaux seuls) ; traction N<sub>t,Rd</sub> = A·f<sub>y</sub>/γ<sub>M0</sub> ;
            compression N<sub>b,Rd</sub> = χ·A·f<sub>y</sub>/γ<sub>M1</sub>, L<sub>cr</sub> = {r.annexeBB ? <>0,9·L (membrures) et 0,75·L (montants, diagonales), EN 1993-1-1 annexe BB.1.3</> : "longueur d'épure"} (hors plan : {fmt(r.Lhp, 2)} m{r.annexeBB ? " × 0,9" : ""} pour la membrure supérieure)<br />
            Tubes : angles arrondis normalisés (r<sub>o</sub> = 2t à 3t formés à froid, 1,5t finis à chaud) ; classe de paroi c/t = (b − 3t)/t (tableau 5.2)
          </div>
        )}</div>
      </div>
      <div className="note">
        <strong>À vérifier :</strong> treillis isostatique sur deux appuis, charges descendantes appliquées aux nœuds supérieurs
        (pannes au droit des nœuds) ; soulèvement au vent (inversion des efforts) non traité ; longueurs de flambement égales aux
        longueurs d'épure par défaut ; les réductions de l'annexe BB.1.3 (option) supposent des tubes soudés sur tout leur
        pourtour, sans découpe ni écrasement des extrémités, et une membrure maintenue hors plan aux points indiqués ;
        assemblages soudés des tubes (EN 1993-1-8 chapitre 7) et excentricités aux nœuds non vérifiés.
      </div>
    </section>
  );
}
