"use client";

// Module Attache par doubles cornières. Calculs dans lib/ec3/doublesCornieres.js.
import { useMemo, useRef, useState } from "react";
import { useVue3D, geo } from "../../vue3d-donnees.js";
import { calculerDoublesCornieres, PROFILS_SOLIVE } from "../../../lib/ec3/doublesCornieres.js";
import { fmt } from "../../../lib/format.js";
import { Verdict, BoutonCopier, Champ, NUANCES } from "../commun/Resultats.js";
import { Choix, TableVerifs, Indices } from "../../beton/commun/Outils.js";

import { FU } from "../../../lib/ec3/commun.js";
import { PROFILS_ATM } from "../../../lib/ec3/profilsATM.js";
// Cornières du stock standard (acier, aile ≥ 40 mm)
const CORNIERES = PROFILS_ATM.filter(p => p.famille === "corniere" && p.matiere === "Acier" && p.dims.a >= 40).map(p => [p.dims.a, p.dims.t]);

function Vue({ r }) {
  const k = 1.1, H = r.Lc * k + 40, W = 260, x0 = 60, y0 = 20;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", maxWidth: 280 }} role="img" aria-label="Élévation de l'attache">
      <rect x={x0 - 14} y={0} width={14} height={H} fill="#ddd" stroke="#555" />
      <rect x={x0} y={y0} width={r.a * k} height={r.Lc * k} fill="#cfe0f5" stroke="#1f6feb" />
      <rect x={x0 + 6} y={y0 - 10} width={W - x0} height={r.Lc * k + 20} fill="none" stroke="#888" strokeDasharray="4 3" />
      {r.ys.map((y, i) => <circle key={i} cx={x0 + r.g * k} cy={y0 + (r.Lc / 2 + y) * k} r={r.d0 * k / 2} fill="#fff" stroke="#333" />)}
      <text x={x0 + r.g * k} y={H - 4} fontSize="10" textAnchor="middle">z = g = {fmt(r.g, 0)} mm</text>
      <text x={4} y={12} fontSize="9">support</text>
      <text x={W - 4} y={y0 + r.Lc * k / 2} fontSize="9" textAnchor="end">{r.p.n}</text>
    </svg>
  );
}

export default function ModuleCornieres() {
  const [V, setV] = useState("80"), [solive, setSolive] = useState("IPE 270"), [support, setSupport] = useState("poutre"), [ts, setTs] = useState("10.2");
  const [cor, setCor] = useState("80-8"), [n, setN] = useState("3"), [p1, setP1] = useState("70"), [e1, setE1] = useState("35"), [e2, setE2] = useState("35");
  const [dB, setDB] = useState("16"), [classe, setClasse] = useState("8.8"), [fy, setFy] = useState("235");
  const refResultats = useRef(null), refDetail = useRef(null);
  const [a, t] = cor.split("-").map(Number);
  const r = useMemo(() => calculerDoublesCornieres({ V: +V, solive, support, tSupport: +ts, a, t, n: +n, p1: +p1, e1: +e1, e2: +e2, dB: +dB, classe,
    fy: +fy, fu: FU[fy], fuSupport: FU[fy] }), [V, solive, support, ts, a, t, n, p1, e1, e2, dB, classe, fy]);

  useVue3D("cornieres", { solive: geo(PROFILS_SOLIVE.find(p => p.n === solive)), support, ts, cor, n, p1, e1, dB });
  return (
    <section id="cornieres" className="panel active">
      <div className="card">
        <h2>1. Éléments assemblés et effort</h2>
        <div className="grid">
          <Champ id="dc-V" label={<>Réaction d'appui V<sub>Ed</sub> (kN, ELU)</>} valeur={V} onChange={setV} min="1" step="5" />
          <Choix id="dc-solive" label="Solive (poutre portée)" valeur={solive} onChange={setSolive} options={PROFILS_SOLIVE.map(p => [p.n, p.n])} />
          <Choix id="dc-support" label="Support" valeur={support} onChange={setSupport} options={[["poutre", "Âme d'une poutre porteuse"], ["poteau", "Semelle d'un poteau"]]} />
          <Champ id="dc-ts" label="Épaisseur de la paroi du support (mm)" valeur={ts} onChange={setTs} min="3" step="0.1" aide="tw de la poutre porteuse ou tf du poteau." />
          <Choix id="dc-fy" label="Nuance (cornières, solive, support)" valeur={fy} onChange={setFy} options={NUANCES} />
        </div>
        <h2>2. Cornières et boulons</h2>
        <div className="grid">
          <Choix id="dc-cor" label="Cornières (×2)" valeur={cor} onChange={setCor} options={CORNIERES.map(([a, t]) => [`${a}-${t}`, `L ${a} × ${a} × ${t}`])} />
          <Champ id="dc-n" label="Boulons par file (n)" valeur={n} onChange={setN} min="1" step="1" />
          <Champ id="dc-p1" label="Entraxe vertical p1 (mm)" valeur={p1} onChange={setP1} min="0" step="5" />
          <Champ id="dc-e1" label="Pince verticale e1, haut et bas (mm)" valeur={e1} onChange={setE1} min="10" step="5" />
          <Champ id="dc-e2" label="Pince e2, bord libre de l'aile – file (mm)" valeur={e2} onChange={setE2} min="10" step="5" />
          <Choix id="dc-d" label="Boulons" valeur={dB} onChange={setDB} options={[12, 16, 20, 24].map(v => [String(v), `M${v}`])} />
          <Choix id="dc-classe" label="Classe" valeur={classe} onChange={setClasse} options={[["4.6", "4.6"], ["8.8", "8.8"], ["10.9", "10.9"]]} />
        </div>
      </div>
      <div className="card" ref={refResultats}><h2>Résultats</h2>
        <div id="dc-verdict"><Verdict erreur={r.erreur} ok={r.ok} tauxMax={r.tauxMax} /></div>
        {!r.erreur && (<>
          <div style={{ display: "flex", gap: 16, flexWrap: "wrap", alignItems: "flex-start" }}>
            <Vue r={r} />
            <div style={{ flex: 1 }}>
              <p>2 cornières L {r.a} × {r.a} × {r.t}, longueur L<sub>c</sub> = <strong>{fmt(r.Lc, 0)} mm</strong> ; {r.n} boulon(s) M{r.d} {r.classe} par aile ;
                hauteur droite de l'âme de la solive {fmt(r.hw, 0)} mm</p>
              <ul id="dc-disp">{r.disp.map(([t, ok]) => <li key={t} style={{ color: ok ? undefined : "#d1242f" }}>{ok ? "✔" : "✖"} <Indices t={t} /></li>)}</ul>
            </div>
          </div>
          <TableVerifs id="dc-res" verifs={r.verifs} />
        </>)}
        <div className="actions"><BoutonCopier refResultats={refResultats} refDetail={refDetail} desactive={!!r.erreur} /></div>
      </div>
      <div className="card"><h2>Détail des calculs</h2>
        <div id="dc-detail" ref={refDetail}>{!r.erreur && (
          <div className="formula">
            d<sub>0</sub> = {r.d0} mm ; F<sub>v,Rd</sub> = α<sub>v</sub>·f<sub>ub</sub>·A<sub>s</sub>/γ<sub>M2</sub> = {fmt(r.Fv, 1)} kN par plan<br />
            Côté solive : excentricité z = {fmt(r.z, 0)} mm ; Σy² = {fmt(r.Sy2, 0)} mm² ; V/n = {fmt(r.Fv1, 1)} kN ; V·z·y<sub>max</sub>/Σy² = {fmt(r.Fh1, 1)} kN
            → F<sub>Ed</sub> = {fmt(r.FsEd, 1)} kN ≤ min(2F<sub>v,Rd</sub> = {fmt(2 * r.Fv, 1)} ; F<sub>b,Rd</sub> âme = {fmt(r.bAme.F, 1)} ; 2F<sub>b,Rd</sub> cornières = {fmt(2 * r.bCor.F, 1)}) kN<br />
            Pression diamétrale des cornières : α<sub>b</sub> = {fmt(r.bCor.ab, 3)}, k<sub>1</sub> = {fmt(r.bCor.k1, 2)} ; de l'âme : α<sub>b</sub> = {fmt(r.bAme.ab, 3)}, k<sub>1</sub> = 2,5 ;
            du support : F<sub>b,Rd</sub> = {fmt(r.bSup.F, 1)} kN<br />
            Côté support : V/(2n) = {fmt(r.FpEd, 1)} kN ≤ {fmt(r.FpRd, 1)} kN<br />
            Cornières : V<sub>pl</sub> brute = {fmt(r.VplG, 0)} kN ; nette = {fmt(r.VuN, 0)} kN ; bloc (A<sub>nt</sub> = {fmt(r.Ant, 0)} mm², A<sub>nv</sub> = {fmt(r.Anv, 0)} mm² par cornière) = {fmt(r.Vbloc, 0)} kN ;
            M = (V/2)·z = {fmt(r.Mcor, 2)} kN·m ≤ {fmt(r.MelRd, 2)} kN·m
          </div>
        )}</div>
      </div>
      <div className="note">
        <strong>À vérifier :</strong> attache articulée (rotation libre par déformation des cornières) ; solive non grugée — en cas de
        grugeage, vérifier le cisaillement de bloc et la flexion de l'âme grugée ; boulons ordinaires en trous normaux (catégorie A) ;
        plan de cisaillement dans la partie filetée ; excentricité côté support négligée (usuel pour des cornières minces) ;
        résistance de l'âme de la poutre porteuse ou du poteau en dehors de l'attache non vérifiée. Résultats non comparés au
        logiciel CorniX du CTICM.
      </div>
    </section>
  );
}
