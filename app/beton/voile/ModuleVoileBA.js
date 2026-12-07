"use client";

// Module Voile de contreventement. Calculs dans lib/ba/voile.js ; ce composant ne fait que la saisie et l'affichage.
import { useMemo, useRef, useState } from "react";
import { useVue3D } from "../../vue3d-donnees.js";
import { calculerVoile, effortsBase } from "../../../lib/ba/voile.js";
import { CLASSES_BETON, DIAMETRES } from "../../../lib/ba/materiaux.js";
import { fmt } from "../../../lib/format.js";
import { Verdict, LigneVerif, BoutonCopier, Champ } from "../../calculs/commun/Resultats.js";

const nombre = s => +s;
const BLEU = "#1f5fa8", ROUGE = "#b3261e";

function Choix({ id, label, valeur, onChange, options, aide }) {
  return (
    <div>
      <label htmlFor={id}>{label}</label>
      <select id={id} value={valeur} onChange={e => onChange(e.target.value)}>
        {options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
      </select>
      {aide && <div className="hint">{aide}</div>}
    </div>
  );
}

function Indices({ t }) {
  return <>{t.split(/([\p{L}\d]_[\p{L}\d,]+)/u).map((m, i) => {
    const k = m.match(/^([\p{L}\d])_([\p{L}\d,]+)$/u);
    return k ? <span key={i}>{k[1]}<sub>{k[2]}</sub></span> : <span key={i}>{m}</span>;
  })}</>;
}

// Vue en plan de la section de base : potelets, aciers d'âme (deux nappes)
function PlanVoile({ r }) {
  const W = 520, H = 150;
  const k = (W - 40) / r.L, X0 = 20, ht = Math.max(r.t * k, 26), Y0 = (H - ht) / 2 - 10;
  const sy = ht / r.t;
  const txt = { fill: "var(--text)", fontSize: 12 };
  const rB = Math.max(r.phiB / 2 * k, 2.6), rV = Math.max(r.phiV / 2 * k, 1.8);
  const yf = [r.a, r.t - r.a];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ maxWidth: W }} xmlns="http://www.w3.org/2000/svg">
      <rect x={X0} y={Y0} width={r.L * k} height={ht} fill="#e9ecf1" stroke="var(--muted)" strokeWidth="1.5" />
      {r.choix.barres.map((b, i) => {
        const potelet = b.A === 2 * Math.PI * r.phiB ** 2 / 4 && (b.y <= r.a + (r.choix.k - 1) * r.pasP + 1 || b.y >= r.L - r.a - (r.choix.k - 1) * r.pasP - 1);
        return yf.map((yy, j) => <circle key={`${i}-${j}`} cx={X0 + b.y * k} cy={Y0 + yy * sy} r={potelet ? rB : rV}
          fill={potelet ? ROUGE : BLEU} />);
      })}
      <text x={X0 + r.L * k / 2} y={Y0 + ht + 18} textAnchor="middle" style={txt}>l<tspan baselineShift="sub" fontSize="9">w</tspan> = {fmt(r.lw, 2)} m ; t = {fmt(r.t, 0)} mm</text>
      <text x={X0} y={Y0 + ht + 36} style={{ ...txt, fill: ROUGE }}>Potelets : {2 * r.choix.k} HA{r.phiB} par extrémité</text>
      <text x={X0 + r.L * k} y={Y0 + ht + 36} textAnchor="end" style={{ ...txt, fill: BLEU }}>Âme : 2 × HA{r.phiV} e = {r.sV} mm</text>
    </svg>
  );
}

// Élévation : voile console, force latérale et diagramme des moments
function ElevationVoile({ mode, Ht, lw, V, M }) {
  const W = 300, H = 260;
  if (!(Ht > 0 && lw > 0)) return null;
  const k = Math.min(170 / Ht, 110 / lw), w = lw * k, h = Ht * k, X0 = 50, Y0 = 30;
  const txt = { fill: "var(--text)", fontSize: 12 };
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ maxWidth: W }} xmlns="http://www.w3.org/2000/svg">
      <defs><marker id="vo-fl" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill={ROUGE} /></marker></defs>
      <rect x={X0} y={Y0} width={w} height={h} fill="#e9ecf1" stroke="var(--text)" />
      <line x1={X0 - 20} y1={Y0 + h} x2={X0 + w + 20} y2={Y0 + h} stroke="var(--text)" strokeWidth="2" />
      {[...Array(8)].map((_, i) => <line key={i} x1={X0 - 16 + i * (w + 32) / 8} y1={Y0 + h} x2={X0 - 24 + i * (w + 32) / 8} y2={Y0 + h + 8} stroke="var(--text)" />)}
      {mode === "tete" && <line x1={X0 - 40} y1={Y0} x2={X0 - 2} y2={Y0} stroke={ROUGE} strokeWidth="2" markerEnd="url(#vo-fl)" />}
      {mode === "repartie" && [...Array(6)].map((_, i) => <line key={i} x1={X0 - 34} y1={Y0 + 6 + i * (h - 12) / 5} x2={X0 - 2} y2={Y0 + 6 + i * (h - 12) / 5} stroke={ROUGE} markerEnd="url(#vo-fl)" />)}
      <text x={X0 + w + 8} y={Y0 + h - 22} style={txt}>V = {fmt(V, 0)} kN</text>
      <text x={X0 + w + 8} y={Y0 + h - 6} style={txt}>M = {fmt(M, 0)} kN·m</text>
      <text x={X0 + w / 2} y={Y0 + h + 24} textAnchor="middle" style={txt}>section vérifiée (base)</text>
    </svg>
  );
}

export default function ModuleVoileBA() {
  const [lw, setLw] = useState("4"), [t, setT] = useState("200"), [hs, setHs] = useState("3"), [beta, setBeta] = useState("1");
  const [Nmax, setNmax] = useState("1500"), [Nmin, setNmin] = useState("600");
  const [mode, setMode] = useState("tete");
  const [V0, setV0] = useState("500"), [M0, setM0] = useState("2500");
  const [F, setF] = useState("200"), [w, setW] = useState("15"), [Ht, setHt] = useState("12");
  const [fck, setFck] = useState("25"), [c, setC] = useState("30");
  const [phiV, setPhiV] = useState("10"), [phiH, setPhiH] = useState("8"), [phiB, setPhiB] = useState("14");
  const [seisme, setSeisme] = useState(false);
  const refResultats = useRef(null), refDetail = useRef(null);

  const eff = mode === "base" ? { V: nombre(V0), M: nombre(M0) } : effortsBase(mode, { F: nombre(F), w: nombre(w), H: nombre(Ht) });
  const r = useMemo(() => calculerVoile({
    lw: nombre(lw), t: nombre(t), hs: nombre(hs), beta: nombre(beta), NEdMax: nombre(Nmax), NEdMin: nombre(Nmin), MEd: eff.M, VEd: eff.V,
    fck: nombre(fck), fyk: 500, c: nombre(c), phiV: nombre(phiV), phiH: nombre(phiH), phiB: nombre(phiB), seisme,
  }), [lw, t, hs, beta, Nmax, Nmin, eff.M, eff.V, fck, c, phiV, phiH, phiB, seisme]);

  const diam = (min, max) => DIAMETRES.filter(v => v >= min && v <= max).map(v => [String(v), `HA${v}`]);

  useVue3D("ba-voile", { lw, t, hs, Ht });
  return (
    <section id="ba-voile" className="panel active">
      <div className="card">
        <h2>1. Voile et matériaux</h2>
        <div className="grid">
          <Champ id="bv-lw" label={<>Longueur du voile l<sub>w</sub> (m)</>} valeur={lw} onChange={setLw} min="0.5" step="0.1" />
          <Champ id="bv-t" label="Épaisseur t (mm)" valeur={t} onChange={setT} min="100" step="10" aide="Usuel : 160 à 200 mm ; 200 mm et plus en zone sismique." />
          <Champ id="bv-hs" label={<>Hauteur libre d'étage h<sub>s</sub> (m)</>} valeur={hs} onChange={setHs} min="1" step="0.1" />
          <Champ id="bv-beta" label={<>Coefficient β (l<sub>0</sub> = β·h<sub>s</sub>)</>} valeur={beta} onChange={setBeta} min="0.3" step="0.05"
            aide="1 : voile tenu en tête et en pied par les planchers (§12.6.5.1) ; plus faible si raidi sur ses rives." />
          <Choix id="bv-beton" label="Classe de béton" valeur={fck} onChange={setFck} options={CLASSES_BETON.map(v => [String(v.fck), v.nom])} />
          <Champ id="bv-c" label="Enrobage c (mm)" valeur={c} onChange={setC} min="15" step="5" />
          <Choix id="bv-phiV" label="Aciers d'âme verticaux" valeur={phiV} onChange={setPhiV} options={diam(6, 16)} />
          <Choix id="bv-phiH" label="Aciers horizontaux" valeur={phiH} onChange={setPhiH} options={diam(6, 14)} />
          <Choix id="bv-phiB" label="Barres des potelets d'extrémité" valeur={phiB} onChange={setPhiB} options={diam(10, 25)} />
        </div>
      </div>

      <div className="card">
        <h2>2. Efforts (ELU) à la base du voile</h2>
        <div className="grid">
          <Champ id="bv-Nmax" label={<>Effort normal maximal N<sub>Ed,max</sub> (kN, compression +)</>} valeur={Nmax} onChange={setNmax} step="50" />
          <Champ id="bv-Nmin" label={<>Effort normal minimal N<sub>Ed,min</sub> (kN)</>} valeur={Nmin} onChange={setNmin} step="50"
            aide="Combinaison avec le vent ou le séisme et 1,0G : souvent la plus défavorable pour la flexion." />
          <Choix id="bv-mode" label="Efforts latéraux (vent, séisme)" valeur={mode} onChange={setMode}
            options={[["tete", "Force horizontale en tête"], ["repartie", "Charge répartie sur la hauteur (vent)"], ["base", "V et M saisis à la base"]]} />
          {mode === "base" && <>
            <Champ id="bv-V" label={<>Effort tranchant V<sub>Ed</sub> (kN)</>} valeur={V0} onChange={setV0} min="0" step="10" />
            <Champ id="bv-M" label={<>Moment dans le plan M<sub>Ed</sub> (kN·m)</>} valeur={M0} onChange={setM0} step="50" />
          </>}
          {mode === "tete" && <Champ id="bv-F" label="Force horizontale F (kN, pondérée)" valeur={F} onChange={setF} min="0" step="10"
            aide="Résultante des efforts sismiques ou de vent reprise par ce voile (part de la répartition entre voiles)." />}
          {mode === "repartie" && <Champ id="bv-w" label="Charge répartie w (kN/m de hauteur, pondérée)" valeur={w} onChange={setW} min="0" step="1" />}
          {mode !== "base" && <Champ id="bv-Ht" label="Hauteur du bâtiment au-dessus de la section (m)" valeur={Ht} onChange={setHt} min="1" step="0.5" />}
        </div>
        <div style={{ display: "flex", gap: 18, flexWrap: "wrap", marginTop: 12, fontSize: ".88rem" }}>
          <label className="case"><input id="bv-seisme" type="checkbox" checked={seisme} onChange={e => setSeisme(e.target.checked)} /> <span>Bâtiment en zone sismique (contrôle de l'épaisseur EC8)</span></label>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 12, marginTop: 10 }}>
          <div id="bv-elevation" style={{ flex: "0 1 300px" }}>
            <ElevationVoile mode={mode} Ht={mode === "base" ? nombre(hs) : nombre(Ht)} lw={nombre(lw)} V={eff.V} M={eff.M} />
          </div>
          <div className="hint" style={{ flex: "1 1 260px", alignSelf: "center" }}>
            {mode === "tete" && <>V = F ; M = F·H (voile console encastré à sa base).</>}
            {mode === "repartie" && <>V = w·H ; M = w·H²/2.</>}
            {mode === "base" && <>Efforts issus d'un calcul d'ensemble (répartition des efforts horizontaux entre voiles selon leurs rigidités).</>}
          </div>
        </div>
      </div>

      <div className="card" ref={refResultats}>
        <h2>3. Résultats</h2>
        <div id="bv-verdict"><Verdict erreur={r.erreur} ok={r.ok} tauxMax={r.tauxMax} /></div>
        <div style={{ overflowX: "auto" }}>
          <table>
            <thead><tr><th>Vérification</th><th>Sollicitation</th><th>Résistance / limite</th><th>Taux</th><th></th></tr></thead>
            <tbody id="bv-res">{!r.erreur && r.verifs.map(v => (
              <LigneVerif key={v.cle} nom={<><Indices t={v.nom} /><div className="hint">{v.ref}</div></>} taux={v.taux}
                sol={`${fmt(v.sol, 1)} ${v.unite}`} res={`${fmt(v.res, 1)} ${v.unite}`} />
            ))}</tbody>
          </table>
        </div>
        {!r.erreur && (
          <div className="note" id="bv-ferraillage">
            <strong>Ferraillage proposé :</strong> potelets d'extrémité : {2 * r.choix.k} HA{r.phiB} par extrémité
            ({r.choix.k > 1 ? `${r.choix.k} rangées de 2 barres espacées de ${r.pasP} mm` : "2 barres, une par face"}) avec cadres ;
            âme : 2 nappes de HA{r.phiV} e = {r.sV} mm ({fmt(r.AvAme, 0)} mm²/m) ; horizontaux : 2 nappes de HA{r.phiH} e = {r.sH} mm
            ({fmt(r.AhProv, 0)} mm²/m de hauteur), ancrés autour des potelets. Épingles reliant les deux nappes (§9.6.4).
          </div>
        )}
        <div className="actions"><BoutonCopier refResultats={refResultats} refDetail={refDetail} desactive={!!r.erreur} /></div>
      </div>

      {!r.erreur && <div className="card"><h2>Section à la base (vue en plan)</h2><div id="bv-plan"><PlanVoile r={r} /></div></div>}

      <div className="card"><h2>Détail des calculs</h2>
        <div id="bv-detail" ref={refDetail}>{!r.erreur && (
          <div className="formula">
            Béton C{r.fck} : f<sub>cd</sub> = {fmt(r.bet.fcd, 2)} MPa — B500 : f<sub>yd</sub> = {fmt(r.ac.fyd, 1)} MPa ; A<sub>c</sub> = l<sub>w</sub>·t = {fmt(r.Ac / 1e6, 3)} m²<br />
            Aciers d'âme : A<sub>s,v,min</sub> = 0,002·t = {fmt(r.AvMin, 0)} mm²/m ; s ≤ min(3t ; 400) = {fmt(r.sMax, 0)} mm → 2 HA{r.phiV} e = {r.sV} mm<br />
            Flexion composée dans le plan (diagramme rectangulaire, compatibilité des déformations, toutes les barres prises en compte) :<br />
            {r.choix.cas.map(x => <span key={x.N}>— N = {fmt(x.N, 0)} kN : M<sub>Rd</sub> = <strong>{x.horsDomaine ? "hors domaine" : `${fmt(x.MRd / 1e6, 0)} kN·m`}</strong>{x.x ? ` (axe neutre à ${fmt(x.x, 0)} mm)` : ""}<br /></span>)}
            M<sub>Ed</sub> = {fmt(r.MEd, 0)} kN·m ; A<sub>s,v</sub> total = {fmt(r.choix.As, 0)} mm² ({fmt(r.choix.As / r.Ac * 100, 2)} %)<br /><br />
            Effort tranchant : z = 0,8·l<sub>w</sub> = {fmt(r.z, 0)} mm ; θ = 45° ; ν<sub>1</sub> = {fmt(r.nu1, 3)} ;
            V<sub>Rd,max</sub> = t·z·ν<sub>1</sub>·f<sub>cd</sub>/2 = {fmt(r.VRdMax, 0)} kN<br />
            A<sub>sh</sub>/s = V<sub>Ed</sub>/(z·f<sub>yd</sub>) = {fmt(r.AhCalc, 0)} mm²/m ; minimum max(0,25·A<sub>s,v</sub> ; 0,001·t) = {fmt(r.AhMin, 0)} mm²/m
            → 2 HA{r.phiH} e = {r.sH} mm<br /><br />
            Hors plan : l<sub>0</sub> = β·h<sub>s</sub> = {fmt(r.l0, 0)} mm ; n<sub>Ed</sub> = N/l<sub>w</sub> + 6M/l<sub>w</sub>² = {fmt(r.nMax, 0)} kN/m ;
            e<sub>tot</sub> = l<sub>0</sub>/400 + max(t/30 ; 20) = {fmt(r.etot, 1)} mm ; Φ = 1,14(1 − 2e/t) − 0,02l<sub>0</sub>/t = {fmt(r.Phi, 3)} ;
            n<sub>Rd</sub> = Φ·t·f<sub>cd</sub> = {fmt(r.nRd, 0)} kN/m
          </div>
        )}</div>
      </div>

      <div className="note">
        <strong>Hypothèses et points à vérifier :</strong> voile rectangulaire isolé, section de base seule ; efforts latéraux à répartir au
        préalable entre les voiles (rigidités, torsion d'ensemble) ; vent et séisme à calculer selon EN 1991-1-4 et EN 1998-1.
        Compression hors plan par la formule simplifiée du béton non armé (§12.6.5.2), prudente. Tranchant avec θ = 45° et z = 0,8l<sub>w</sub>.
        En zone sismique, seul le contrôle d'épaisseur EC8 est fait : dimensionnement en capacité, confinement des éléments de rive,
        amplification de l'effort tranchant et longueur critique ne sont pas traités. Voiles avec ouvertures, voiles en L ou en U
        et linteaux non traités.
      </div>
    </section>
  );
}
