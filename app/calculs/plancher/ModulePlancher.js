"use client";

// Module Plancher métallique (solives et poutre principale). Calculs dans lib/ec3/plancher.js.
import { useMemo, useRef, useState } from "react";
import { useVue3D } from "../../vue3d-donnees.js";
import { calculerPlancher } from "../../../lib/ec3/plancher.js";
import { fmt } from "../../../lib/format.js";
import { Verdict, BoutonCopier, Champ, NUANCES } from "../commun/Resultats.js";
import { Choix, TableVerifs } from "../../beton/commun/Outils.js";

function Plan({ r }) {
  const W = 360, H = 220, m = 26, k = Math.min((W - 2 * m) / r.Lp, (H - 2 * m) / (2 * r.Ls)), X = x => m + x * k, Y = y => m + y * k;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", maxWidth: 400 }} role="img" aria-label="Plan de la trame du plancher">
      {[0, r.Ls, 2 * r.Ls].map(y => <line key={y} x1={X(0)} y1={Y(y)} x2={X(r.Lp)} y2={Y(y)} stroke={y === r.Ls ? "#d1242f" : "#555"} strokeWidth={y === r.Ls ? 4 : 2} />)}
      {r.poutre.xs.map(x => <line key={x} x1={X(x)} y1={Y(0)} x2={X(x)} y2={Y(2 * r.Ls)} stroke="#1f6feb" strokeWidth="2" />)}
      {[0, r.Lp].map(x => <line key={x} x1={X(x)} y1={Y(0)} x2={X(x)} y2={Y(2 * r.Ls)} stroke="#555" strokeDasharray="4 3" />)}
      {[0, r.Lp].flatMap(x => [0, r.Ls, 2 * r.Ls].map(y => <rect key={`${x}-${y}`} x={X(x) - 5} y={Y(y) - 5} width="10" height="10" fill="#555" />))}
      <text x={X(r.Lp / 2)} y={Y(r.Ls) - 6} fontSize="10" textAnchor="middle" fill="#d1242f">{r.poutre.p.n} (L = {fmt(r.Lp, 2)} m)</text>
      <text x={X(r.poutre.xs[0]) + 4} y={Y(r.Ls / 2)} fontSize="10" fill="#1f6feb">{r.solive.p.n} tous les {fmt(r.e, 2)} m</text>
    </svg>
  );
}

export default function ModulePlancher() {
  const [Ls, setLs] = useState("6.0"), [e, setE] = useState("2.0"), [Lp, setLp] = useState("8.0"), [G, setG] = useState("3.5"), [Q, setQ] = useState("2.5");
  const [fy, setFy] = useState("235"), [fam, setFam] = useState("IPE"), [limQ, setLimQ] = useState("300"), [limT, setLimT] = useState("250"), [pos, setPos] = useState("int");
  const refResultats = useRef(null), refDetail = useRef(null);
  const r = useMemo(() => calculerPlancher({ Ls: +Ls, e: +e, Lp: +Lp, G: +G, Q: +Q, fy: +fy, famillePoutre: fam, limQ: +limQ, limT: +limT, rive: pos === "rive" }),
    [Ls, e, Lp, G, Q, fy, fam, limQ, limT, pos]);
  const tauxMax = r.ok ? Math.max(r.solive.tauxMax, r.poutre.tauxMax) : 0;

  useVue3D("plancher", { Ls, e, Lp });
  return (
    <section id="plancher" className="panel active">
      <div className="card">
        <h2>1. Trame et charges</h2>
        <div className="grid">
          <Champ id="pl-Ls" label="Portée des solives (m)" valeur={Ls} onChange={setLs} min="1" step="0.25" />
          <Champ id="pl-e" label="Entraxe des solives (m)" valeur={e} onChange={setE} min="0.3" step="0.25" />
          <Champ id="pl-Lp" label="Portée de la poutre principale (m)" valeur={Lp} onChange={setLp} min="1" step="0.25" />
          <Champ id="pl-G" label="Charges permanentes G (kN/m², dalle et revêtements)" valeur={G} onChange={setG} min="0" step="0.25"
            aide="Bac collaborant et dalle de 12 cm ≈ 2,5 à 3 kN/m², hors poids des profilés (ajouté automatiquement)." />
          <Champ id="pl-Q" label="Charge d'exploitation Q (kN/m²)" valeur={Q} onChange={setQ} min="0" step="0.25" aide="Bureaux 2,5 ; stockage 5 et plus (EN 1991-1-1/AN)." />
          <Choix id="pl-fy" label="Nuance d'acier" valeur={fy} onChange={setFy} options={NUANCES} />
          <Choix id="pl-fam" label="Profilés de la poutre principale" valeur={fam} onChange={setFam} options={[["IPE", "IPE"], ["HEA", "HEA"]]} />
          <Choix id="pl-pos" label="Position de la poutre principale" valeur={pos} onChange={setPos} options={[["int", "Intérieure (solives des deux côtés)"], ["rive", "De rive (solives d'un seul côté)"]]} />
          <Champ id="pl-limQ" label="Flèche limite sous Q : L/…" valeur={limQ} onChange={setLimQ} min="100" step="50" />
          <Champ id="pl-limT" label="Flèche limite sous G + Q : L/…" valeur={limT} onChange={setLimT} min="100" step="50" />
        </div>
      </div>
      <div className="card" ref={refResultats}><h2>Résultats</h2>
        <div id="pl-verdict"><Verdict erreur={r.erreur} ok={!!r.ok} tauxMax={tauxMax}
          message={r.ok ? `Solives ${r.solive.p.n}, poutre principale ${r.poutre.p.n}` : undefined} /></div>
        {r.ok && (<>
          <Plan r={r} />
          <h3>Solives : {r.solive.p.n} (profilé le plus léger qui convient)</h3>
          <TableVerifs id="pl-solive" verifs={r.solive.verifs} />
          <h3>Poutre principale : {r.poutre.p.n}</h3>
          <TableVerifs id="pl-poutre" verifs={r.poutre.verifs} />
          <p>Masse d'acier indicative : <strong>{fmt(r.masse, 1)} kg/m²</strong> de plancher (solives + poutres, hors poteaux et assemblages).</p>
        </>)}
        <div className="actions"><BoutonCopier refResultats={refResultats} refDetail={refDetail} desactive={!r.ok} /></div>
      </div>
      <div className="card"><h2>Détail des calculs</h2>
        <div id="pl-detail" ref={refDetail}>{r.ok && (
          <div className="formula">
            Solive : poids propre {fmt(r.solive.pp, 3)} kN/m ; q<sub>u</sub> = 1,35(G·e + pp) + 1,5Q·e = {fmt(r.solive.qu, 2)} kN/m ;
            M<sub>Ed</sub> = q<sub>u</sub>L²/8 = {fmt(r.solive.MEd, 1)} kN·m ; V<sub>Ed</sub> = {fmt(r.solive.VEd, 1)} kN ;
            M<sub>c,Rd</sub> = W<sub>pl</sub>·f<sub>y</sub> = {fmt(r.solive.McRd, 1)} kN·m ; flèches 5qL⁴/(384EI) : {fmt(r.solive.fQ, 1)} mm (Q), {fmt(r.solive.fT, 1)} mm (G + Q)<br />
            Réactions d'une solive (ELS) : G {fmt(r.solive.R.G, 1)} kN, Q {fmt(r.solive.R.Q, 1)} kN ; la poutre principale reçoit les solives {r.poutre.cotes === 2 ? "des deux côtés" : "d'un seul côté (rive)"} :
            P<sub>u</sub> = 1,35·{r.poutre.cotes === 2 ? "2" : ""}R<sub>G</sub> + 1,5·{r.poutre.cotes === 2 ? "2" : ""}R<sub>Q</sub> = {fmt(r.poutre.Pu, 1)} kN en {r.poutre.xs.length} points (x = {r.poutre.xs.map(x => fmt(x, 2)).join(" ; ")} m)<br />
            Poutre : M<sub>Ed</sub> = {fmt(r.poutre.MEd, 1)} kN·m ; V<sub>Ed</sub> = {fmt(r.poutre.VEd, 1)} kN ; déversement entre solives (L<sub>LT</sub> = {fmt(r.e, 2)} m, C<sub>1</sub> = 1) :
            M<sub>cr</sub> = {fmt(r.poutre.Mcr, 0)} kN·m, λ̄<sub>LT</sub> = {fmt(r.poutre.lamLT, 3)}, χ<sub>LT</sub> = {fmt(r.poutre.chi, 3)}, M<sub>b,Rd</sub> = {fmt(r.poutre.MbRd, 1)} kN·m ;
            flèches par superposition exacte des charges ponctuelles : {fmt(r.poutre.fQ, 1)} mm (Q), {fmt(r.poutre.fT, 1)} mm (G + Q)
          </div>
        )}</div>
      </div>
      <div className="note">
        <strong>À vérifier :</strong> profilés seuls (pas d'action mixte acier-béton, EN 1994 non traité, prudent) ; solives
        maintenues latéralement par le plancher ; poutre de rive : torsion due à l'excentrement des attaches et poids de la façade
        non comptés (à ajouter dans G si la façade est portée) ; classe de section déterminée par la semelle comprimée (W<sub>el</sub> en classe 3) ; vibrations du plancher (fréquence propre) et assemblages non vérifiés.
      </div>
    </section>
  );
}
