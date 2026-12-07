"use client";

// Module Fluage et retrait du béton. Calculs dans lib/ba/fluage.js.
import { useMemo, useRef, useState } from "react";
import { useVue3D } from "../../vue3d-donnees.js";
import { calculerFluageRetrait } from "../../../lib/ba/fluage.js";
import { CLASSES_BETON } from "../../../lib/ba/materiaux.js";
import { fmt } from "../../../lib/format.js";
import { BoutonCopier, Champ } from "../../calculs/commun/Resultats.js";
import { Choix } from "../commun/Outils.js";

function Courbes({ r }) {
  const W = 460, H = 220, g = 44, d = 44, hb = 26, ht = 12;
  const pts = r.courbe, t0 = Math.log10(pts[0].t), t1 = Math.log10(pts[pts.length - 1].t);
  const X = t => g + (Math.log10(t) - t0) / (t1 - t0) * (W - g - d);
  const phiMax = Math.max(...pts.map(p => p.phi), 0.1), eMax = Math.max(...pts.map(p => p.ecs), 1e-6);
  const Y1 = v => H - hb - v / phiMax * (H - hb - ht), Y2 = v => H - hb - v / eMax * (H - hb - ht);
  const ligne = (f) => pts.map((p, i) => `${i ? "L" : "M"}${X(p.t).toFixed(1)},${f(p).toFixed(1)}`).join(" ");
  const decades = [];
  for (let k = Math.ceil(t0); k <= Math.floor(t1); k++) decades.push(10 ** k);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", maxWidth: 520 }} role="img" aria-label="Évolution du fluage et du retrait">
      <line x1={g} y1={H - hb} x2={W - d} y2={H - hb} stroke="#888" />
      <line x1={g} y1={ht} x2={g} y2={H - hb} stroke="#888" /><line x1={W - d} y1={ht} x2={W - d} y2={H - hb} stroke="#888" />
      {decades.map(t => <g key={t}><line x1={X(t)} y1={H - hb} x2={X(t)} y2={H - hb + 4} stroke="#888" />
        <text x={X(t)} y={H - hb + 15} fontSize="10" textAnchor="middle">{t >= 1000 ? `${fmt(t / 1000, 0)} 000` : t}</text></g>)}
      <text x={(W) / 2} y={H - 1} fontSize="10" textAnchor="middle">âge t (jours, échelle logarithmique)</text>
      <path d={ligne(p => Y1(p.phi))} fill="none" stroke="#1f6feb" strokeWidth="2" />
      <path d={ligne(p => Y2(p.ecs))} fill="none" stroke="#d1242f" strokeWidth="2" strokeDasharray="5 3" />
      <text x={4} y={ht + 8} fontSize="10" fill="#1f6feb">φ</text><text x={4} y={ht + 20} fontSize="10" fill="#1f6feb">{fmt(phiMax, 2)}</text>
      <text x={W - d + 4} y={ht + 8} fontSize="10" fill="#d1242f">ε (‰)</text><text x={W - d + 4} y={ht + 20} fontSize="10" fill="#d1242f">{fmt(eMax * 1e3, 3)}</text>
      <text x={g + 6} y={ht + 10} fontSize="10" fill="#1f6feb">— coefficient de fluage</text>
      <text x={g + 6} y={ht + 24} fontSize="10" fill="#d1242f">- - retrait total</text>
    </svg>
  );
}

export default function ModuleFluageBA() {
  const [fck, setFck] = useState("30"), [RH, setRH] = useState("60"), [b, setB] = useState("300"), [h, setH] = useState("500");
  const [expo, setExpo] = useState("4"), [t0, setT0] = useState("28"), [ts, setTs] = useState("3"), [t, setT] = useState("25550");
  const [ciment, setCiment] = useState("N"), [sig, setSig] = useState("10");
  const refResultats = useRef(null), refDetail = useRef(null);
  const Ac = +b * +h, u = expo === "4" ? 2 * (+b + +h) : expo === "3" ? 2 * +h + +b : expo === "2b" ? 2 * +b : 2 * +h;
  const r = useMemo(() => calculerFluageRetrait({ fck: +fck, RH: +RH, Ac, u, t0: +t0, ts: +ts, t: +t, ciment, sigmaC: +sig }),
    [fck, RH, Ac, u, t0, ts, t, ciment, sig]);

  useVue3D("ba-fluage", { b, h, RH, fck });
  return (
    <section id="ba-fluage" className="panel active">
      <div className="card">
        <h2>1. Béton, section et ambiance</h2>
        <div className="grid">
          <Choix id="bfl-beton" label="Classe de béton" valeur={fck} onChange={setFck} options={CLASSES_BETON.map(v => [String(v.fck), v.nom])} />
          <Choix id="bfl-ciment" label="Type de ciment" valeur={ciment} onChange={setCiment}
            options={[["S", "Classe S (CEM 32,5 N, prise lente)"], ["N", "Classe N (CEM 32,5 R, CEM 42,5 N)"], ["R", "Classe R (CEM 42,5 R, CEM 52,5 N et R)"]]} />
          <Champ id="bfl-RH" label="Humidité relative RH (%)" valeur={RH} onChange={setRH} min="20" max="100" step="5"
            aide="≈ 50 % intérieur chauffé, 80 % extérieur (EN 1992-1-1 figure 3.1)." />
          <Champ id="bfl-b" label="Largeur b (mm)" valeur={b} onChange={setB} min="50" step="10" />
          <Champ id="bfl-h" label="Hauteur h (mm)" valeur={h} onChange={setH} min="50" step="10" />
          <Choix id="bfl-expo" label="Faces exposées au séchage" valeur={expo} onChange={setExpo}
            options={[["4", "Les 4 faces (poteau, poutre isolée)"], ["3", "3 faces (b + 2h)"], ["2b", "2 faces de largeur b (dalle : b = 1 000)"], ["2h", "2 faces de hauteur h (voile)"]]} />
          <Champ id="bfl-t0" label={<>Âge au chargement t<sub>0</sub> (jours)</>} valeur={t0} onChange={setT0} min="1" step="1" />
          <Champ id="bfl-ts" label={<>Fin de la cure t<sub>s</sub> (jours)</>} valeur={ts} onChange={setTs} min="1" step="1" />
          <Champ id="bfl-t" label="Âge considéré t (jours)" valeur={t} onChange={setT} min="2" step="1" aide="25 550 j ≈ 70 ans (« temps infini »)." />
          <Champ id="bfl-sig" label={<>Contrainte de compression permanente σ<sub>c</sub> (MPa)</>} valeur={sig} onChange={setSig} min="0" step="0.5"
            aide="Sous combinaison quasi permanente ; 0 si inconnue." />
        </div>
      </div>
      <div className="card" ref={refResultats}><h2>Résultats</h2>
        {r.erreur ? <div className="verdict ko"><span>✖</span><div>{r.erreur}</div></div> : (<>
          <div style={{ overflowX: "auto" }}>
            <table id="bfl-res"><thead><tr><th>Grandeur</th><th>Valeur</th></tr></thead><tbody>
              <tr><td>Rayon moyen h<sub>0</sub> = 2A<sub>c</sub>/u</td><td className="num">{fmt(r.h0, 0)} mm</td></tr>
              <tr><td><strong>Coefficient de fluage φ(t, t<sub>0</sub>)</strong></td><td className="num"><strong>{fmt(r.fl.phi, 2)}</strong></td></tr>
              {r.nonLineaire && <tr><td>Fluage non linéaire (σ<sub>c</sub> &gt; 0,45·f<sub>ck</sub>(t<sub>0</sub>)) : φ<sub>nl</sub></td><td className="num"><strong>{fmt(r.phiNl, 2)}</strong></td></tr>}
              <tr><td>Module effectif E<sub>c,eff</sub> = E<sub>cm</sub>/(1 + φ)</td><td className="num">{fmt(r.EcEff, 0)} MPa</td></tr>
              <tr><td>Coefficient d'équivalence long terme α<sub>e</sub> = E<sub>s</sub>/E<sub>c,eff</sub></td><td className="num">{fmt(200000 / r.EcEff, 1)}</td></tr>
              <tr><td>Retrait de dessiccation ε<sub>cd</sub>(t)</td><td className="num">{fmt(r.re.ecd * 1e3, 3)} ‰</td></tr>
              <tr><td>Retrait endogène ε<sub>ca</sub>(t)</td><td className="num">{fmt(r.re.eca * 1e3, 3)} ‰</td></tr>
              <tr><td><strong>Retrait total ε<sub>cs</sub> = ε<sub>cd</sub> + ε<sub>ca</sub></strong></td><td className="num"><strong>{fmt(r.re.ecs * 1e3, 3)} ‰</strong></td></tr>
              <tr><td>Raccourcissement libre d'un élément de 10 m</td><td className="num">{fmt(r.re.ecs * 1e4, 1)} mm</td></tr>
            </tbody></table>
          </div>
          <Courbes r={r} />
        </>)}
        <div className="actions"><BoutonCopier refResultats={refResultats} refDetail={refDetail} desactive={!!r.erreur} /></div>
      </div>
      <div className="card"><h2>Détail des calculs</h2>
        <div id="bfl-detail" ref={refDetail}>{!r.erreur && (
          <div className="formula">
            A<sub>c</sub> = {fmt(Ac, 0)} mm², u = {fmt(u, 0)} mm, h<sub>0</sub> = {fmt(r.h0, 0)} mm ; f<sub>cm</sub> = {r.fl.fcm} MPa<br />
            Fluage (annexe B) : φ<sub>RH</sub> = {fmt(r.fl.phiRH, 3)} ; β(f<sub>cm</sub>) = {fmt(r.fl.bfcm, 3)} ; t<sub>0</sub> corrigé (ciment {r.ciment}) = {fmt(r.fl.t0c, 1)} j ;
            β(t<sub>0</sub>) = {fmt(r.fl.bt0, 3)} ; φ<sub>0</sub> = {fmt(r.fl.phi0, 3)} ; β<sub>H</sub> = {fmt(r.fl.bH, 0)} ; β<sub>c</sub>(t, t<sub>0</sub>) = {fmt(r.fl.bc, 3)}
            {" "}→ φ = {fmt(r.fl.phi, 3)}<br />
            k<sub>σ</sub> = σ<sub>c</sub>/f<sub>ck</sub>(t<sub>0</sub>) = {fmt(r.sigmaC, 1)}/{fmt(r.fckt0, 1)} = {fmt(r.ks, 3)} {r.nonLineaire ? <>&gt; 0,45 : φ<sub>nl</sub> = φ·exp(1,5(k<sub>σ</sub> − 0,45)) = {fmt(r.phiNl, 3)}</> : "≤ 0,45 : fluage linéaire"}<br />
            Retrait de dessiccation : β<sub>RH</sub> = {fmt(r.re.bRH, 3)} ; ε<sub>cd,0</sub> = {fmt(r.re.ecd0 * 1e3, 3)} ‰ ; k<sub>h</sub> = {fmt(r.re.kh, 3)} ;
            β<sub>ds</sub>(t, t<sub>s</sub>) = {fmt(r.re.bds, 3)} → ε<sub>cd</sub> = {fmt(r.re.ecd * 1e3, 3)} ‰<br />
            Retrait endogène : ε<sub>ca</sub>(∞) = 2,5(f<sub>ck</sub> − 10)·10⁻⁶ = {fmt(r.re.ecaInf * 1e3, 3)} ‰ ; β<sub>as</sub>(t) = {fmt(r.re.bas, 3)} → ε<sub>ca</sub> = {fmt(r.re.eca * 1e3, 3)} ‰
          </div>
        )}</div>
      </div>
      <div className="note">
        <strong>À vérifier :</strong> modèle de l'annexe B (valeurs moyennes, dispersion de l'ordre de ±20 %) ; température normale
        (10 à 30 °C, pas de correction §B.1(2)) ; ε<sub>cd,0</sub> calculé par l'expression B.11 (il retrouve le tableau 3.2) ;
        retrait endogène compté depuis le coulage. Classe de ciment à confirmer avec la fiche technique du fournisseur.
      </div>
    </section>
  );
}
