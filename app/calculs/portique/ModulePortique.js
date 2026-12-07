"use client";

// Module Portique à deux versants. Calculs dans lib/ec3/portique.js (analyse par lib/ec3/structure2d.js).
import { useMemo, useRef, useState } from "react";
import { useVue3D, geo } from "../../vue3d-donnees.js";
import { calculerPortique } from "../../../lib/ec3/portique.js";
import { PROFILS } from "../../../lib/ec3/profils.js";
import { fmt } from "../../../lib/format.js";
import { Verdict, BoutonCopier, Champ, NUANCES } from "../commun/Resultats.js";
import { Choix, TableVerifs } from "../../beton/commun/Outils.js";

const LISTE = PROFILS.filter(p => p.t !== "UPN").map(p => [p.n, p.n]);
const libCas = k => `${k.nom}${k.cpi !== null ? ` (cpi ${k.cpi > 0 ? "+" : ""}${String(k.cpi).replace(".", ",")})` : ""}`;

// Portique et diagramme des moments d'une combinaison (tracé du côté de la fibre tendue)
function Diagramme({ r, k }) {
  const W = 560, H = 300, m = 40, sc = Math.min((W - 2 * m) / r.L, (H - 2 * m) / (r.h + r.f)), X = x => m + x * sc, Y = y => H - m - y * sc;
  const Mmax = Math.max(...k.ext.map(e => Math.max(Math.abs(e.max), Math.abs(e.min))), 1e-9), ech = 50 / Mmax;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", maxWidth: 640 }} role="img" aria-label="Diagramme des moments fléchissants du portique">
      {k.r.efforts.map((ef, i) => {
        const b = r.barres[i], a = r.noeuds[b.i], c = r.noeuds[b.j];
        // normale locale +y = (−sin, cos) ; M > 0 tend la fibre −y : tracé du côté −y
        const nx = -ef.sin, ny = ef.cos, pts = [];
        for (let s = 0; s <= 30; s++) {
          const t = s / 30, x = a.x + (c.x - a.x) * t, y = a.y + (c.y - a.y) * t, M = ef.M(ef.L * t);
          pts.push(`${X(x) + nx * M * ech},${Y(y) - ny * M * ech}`);
        }
        return (
          <g key={i}>
            <polygon points={`${X(a.x)},${Y(a.y)} ${pts.join(" ")} ${X(c.x)},${Y(c.y)}`} fill="rgba(209,36,47,0.15)" stroke="#d1242f" strokeWidth="1" />
            <line x1={X(a.x)} y1={Y(a.y)} x2={X(c.x)} y2={Y(c.y)} stroke="#333" strokeWidth="3" />
          </g>
        );
      })}
      {[1, 2, 3].map(n => <text key={n} x={X(r.noeuds[n].x)} y={Y(r.noeuds[n].y) - 8} fontSize="10" textAnchor="middle">
        {fmt(Math.abs(n === 2 ? k.r.efforts[1].Mj : n === 1 ? k.r.efforts[0].Mj : k.r.efforts[3].Mj), 0)} kN·m</text>)}
      {[0, 4].map(n => <polygon key={n} points={`${X(r.noeuds[n].x)},${Y(0)} ${X(r.noeuds[n].x) - 8},${Y(0) + 12} ${X(r.noeuds[n].x) + 8},${Y(0) + 12}`}
        fill={r.pieds === "encastres" ? "#333" : "none"} stroke="#333" />)}
      <text x={W / 2} y={H - 6} fontSize="10" textAnchor="middle">Moments fléchissants, {libCas(k)}{k.amp > 1 ? ` (effets horizontaux × ${fmt(k.amp, 3)})` : ""}</text>
    </svg>
  );
}

export default function ModulePortique() {
  const [L, setL] = useState("20"), [h, setH] = useState("6"), [f, setF] = useState("1.5"), [e, setE] = useState("6"), [pieds, setPieds] = useState("articules");
  const [pot, setPot] = useState("IPE 450"), [tra, setTra] = useState("IPE 400"), [fy, setFy] = useState("235");
  const [G, setG] = useState("0.35"), [S, setS] = useState("0.6"), [qp, setQp] = useState("0.7");
  const [cD, setCD] = useState("0.8"), [cE, setCE] = useState("-0.5"), [cTV, setCTV] = useState("-0.8"), [cTS, setCTS] = useState("-0.5");
  const [LzP, setLzP] = useState("3.0"), [LzT, setLzT] = useState("1.5");
  const [vue, setVue] = useState("0");
  const refResultats = useRef(null), refDetail = useRef(null);
  const r = useMemo(() => calculerPortique({ L: +L, h: +h, f: +f, e: +e, pieds, poteau: pot, traverse: tra, fy: +fy, G: +G, S: +S, qp: +qp,
    cpe: { D: +cD, E: +cE, toitVent: +cTV, toitSous: +cTS }, LzPoteau: +LzP, LzTraverse: +LzT }),
  [L, h, f, e, pieds, pot, tra, fy, G, S, qp, cD, cE, cTV, cTS, LzP, LzT]);
  const kVue = r.erreur ? null : r.cas[Math.min(+vue, r.cas.length - 1)];

  useVue3D("portique", { L, h, f, e, pot: geo(PROFILS.find(p => p.n === pot)), tra: geo(PROFILS.find(p => p.n === tra)) });
  return (
    <section id="portique" className="panel active">
      <div className="card">
        <h2>1. Géométrie et profilés</h2>
        <div className="grid">
          <Champ id="po-L" label="Portée L (m, entre axes des poteaux)" valeur={L} onChange={setL} min="4" step="0.5" />
          <Champ id="po-h" label="Hauteur des poteaux h (m)" valeur={h} onChange={setH} min="2" step="0.25" />
          <Champ id="po-f" label="Flèche de la toiture f (m, faîtage − tête de poteau)" valeur={f} onChange={setF} min="0" step="0.1" />
          <Champ id="po-e" label="Entraxe des portiques (m)" valeur={e} onChange={setE} min="2" step="0.5" />
          <Choix id="po-pieds" label="Pieds de poteaux" valeur={pieds} onChange={setPieds} options={[["articules", "Articulés"], ["encastres", "Encastrés"]]} />
          <Choix id="po-pot" label="Profilé des poteaux" valeur={pot} onChange={setPot} options={LISTE} />
          <Choix id="po-tra" label="Profilé des traverses" valeur={tra} onChange={setTra} options={LISTE} />
          <Choix id="po-fy" label="Nuance d'acier" valeur={fy} onChange={setFy} options={NUANCES} />
          <Champ id="po-lzp" label="Poteau : distance entre maintiens hors plan (m)" valeur={LzP} onChange={setLzP} min="0.5" step="0.25" aide="Lisses de bardage avec bracons." />
          <Champ id="po-lzt" label="Traverse : distance entre maintiens latéraux (m)" valeur={LzT} onChange={setLzT} min="0.5" step="0.25" aide="Pannes avec bracons (semelle inférieure maintenue près des angles)." />
        </div>
        <h2>2. Charges</h2>
        <div className="grid">
          <Champ id="po-G" label="Couverture et pannes G (kN/m² de versant)" valeur={G} onChange={setG} min="0" step="0.05" aide="Poids propre des profilés ajouté automatiquement." />
          <Champ id="po-S" label="Neige sur la toiture s (kN/m², projection horizontale)" valeur={S} onChange={setS} min="0" step="0.05" aide="s = μ₁·Cₑ·Cₜ·sₖ (onglet Charges neige / vent)." />
          <Champ id="po-qp" label={<>Pression dynamique de pointe q<sub>p</sub> (kN/m²)</>} valeur={qp} onChange={setQp} min="0" step="0.05" aide="À la hauteur du faîtage (onglet Charges neige / vent)." />
          <Champ id="po-cD" label={<>c<sub>pe</sub> paroi au vent (zone D)</>} valeur={cD} onChange={setCD} step="0.1" />
          <Champ id="po-cE" label={<>c<sub>pe</sub> paroi sous le vent (zone E)</>} valeur={cE} onChange={setCE} step="0.1" />
          <Champ id="po-cTV" label={<>c<sub>pe</sub> versant au vent (moyenne F, G, H)</>} valeur={cTV} onChange={setCTV} step="0.1" />
          <Champ id="po-cTS" label={<>c<sub>pe</sub> versant sous le vent (moyenne I, J)</>} valeur={cTS} onChange={setCTS} step="0.1" />
        </div>
      </div>
      <div className="card" ref={refResultats}><h2>Résultats</h2>
        <div id="po-verdict"><Verdict erreur={r.erreur} ok={r.ok} tauxMax={r.tauxMax} /></div>
        {!r.erreur && (<>
          <div className="grid">
            <Choix id="po-vue" label="Combinaison affichée" valeur={String(Math.min(+vue, r.cas.length - 1))} onChange={setVue} options={r.cas.map((k, i) => [String(i), libCas(k)])} />
          </div>
          <Diagramme r={r} k={kVue} />
          <TableVerifs id="po-res" verifs={r.verifs} />
          <div style={{ overflowX: "auto" }}>
            <table id="po-cas"><thead><tr><th>Combinaison</th><th>α<sub>cr</sub></th><th>Amplification</th><th>Poteau : N / M (kN, kN·m)</th><th>Traverse : N / M</th><th>Réactions en pied (gauche) H / V (kN)</th></tr></thead><tbody>
              {r.cas.map((k, i) => {
                const bP = k.barres[0].taux >= k.barres[3].taux ? k.barres[0] : k.barres[3], bT = k.barres[1].taux >= k.barres[2].taux ? k.barres[1] : k.barres[2];
                return (
                  <tr key={i}><td>{libCas(k)}</td><td className="num">{Number.isFinite(k.alphaCr) ? fmt(k.alphaCr, 1) : "—"}</td><td className="num">{fmt(k.amp, 3)}</td>
                    <td className="num">{fmt(bP.N, 0)} / {fmt(bP.Mmax, 0)} ({fmt(bP.taux * 100, 0)} %)</td><td className="num">{fmt(bT.N, 0)} / {fmt(bT.Mmax, 0)} ({fmt(bT.taux * 100, 0)} %)</td>
                    <td className="num">{fmt(k.r.reactions[0].Rx, 1)} / {fmt(k.r.reactions[0].Ry, 1)}{r.pieds === "encastres" ? ` ; M ${fmt(Math.abs(k.r.reactions[0].M), 1)}` : ""}</td></tr>
                );
              })}
            </tbody></table>
          </div>
          {!r.horneValide && <div className="verdict ko"><span>✖</span><div>Méthode de Horne hors domaine (pente &gt; 26° ou traverse trop comprimée) : α<sub>cr</sub> à confirmer par une analyse de flambement.</div></div>}
        </>)}
        <div className="actions"><BoutonCopier refResultats={refResultats} refDetail={refDetail} desactive={!!r.erreur} /></div>
      </div>
      <div className="card"><h2>Détail des calculs</h2>
        <div id="po-detail" ref={refDetail}>{!r.erreur && (
          <div className="formula">
            Pente des versants {fmt(r.pente, 1)}° ; longueur d'un versant {fmt(r.Lv, 2)} m ; poids propres : poteau {fmt(r.ppP, 3)} kN/m, traverse {fmt(r.ppT, 3)} kN/m<br />
            Imperfection globale (§5.3.2) : φ = φ<sub>0</sub>·α<sub>h</sub>·α<sub>m</sub> = (1/200) × {fmt(r.imp.ah, 3)} × {fmt(r.imp.am, 3)} = 1/{fmt(1 / r.imp.phi, 0)} ;
            forces φ·N en tête des poteaux<br />
            Horne (§5.2.1(4)B) : α<sub>cr</sub> = (H<sub>Ed</sub>/V<sub>Ed</sub>)·h/δ<sub>H,Ed</sub> sous forces fictives V/200 ; minimum {fmt(r.alphaCrMin, 2)}
            {r.alphaCrMin >= 10 ? " ≥ 10 : premier ordre suffisant" : " < 10 : effets horizontaux amplifiés par 1/(1 − 1/α_cr)".replace("α_cr", "αcr")}<br />
            Barres : flambement dans le plan avec la longueur de nœuds non déplaçables (§5.2.2(7)), interaction N–M (annexe B) ;
            {r.enveloppe.map(b => <span key={b.nom}><br />{b.nom} ({b.profil}) : {b.cas} — N = {fmt(b.N, 0)} kN, M = {fmt(b.Mmax, 0)} kN·m, taux {fmt(b.taux * 100, 0)} %</span>)}<br />
            ELS : flèche au faîtage sous G + S = {fmt(r.flecheFaitage, 1)} mm (L/200 = {fmt(r.L * 5, 0)} mm) ; déplacement en tête sous G + W = {fmt(r.deplTete, 1)} mm (h/150 = {fmt(r.h * 1000 / 150, 1)} mm)
          </div>
        )}</div>
      </div>
      <div className="note">
        <strong>À vérifier :</strong> portique symétrique sans jarrets ni tirant, analyse élastique au premier ordre avec
        amplification des effets horizontaux (α<sub>cr</sub> ≥ 3) ; vent transversal seul (le vent longitudinal et la neige
        dissymétrique ou accumulée ne sont pas traités) ; coefficients c<sub>pe</sub> moyens par versant à saisir selon
        EN 1991-1-4 §7.2 ; traverse vérifiée avec un moment uniforme (prudent) ; assemblages d'angle et de faîtage, pieds de
        poteaux, pannes et lisses à vérifier séparément.
      </div>
    </section>
  );
}
