"use client";

// Module Poinçonnement des dalles. Calculs dans lib/ba/poinconnement.js.
import { useMemo, useRef, useState } from "react";
import { useVue3D } from "../../vue3d-donnees.js";
import { calculerPoinconnement, BETA_FORFAIT } from "../../../lib/ba/poinconnement.js";
import { CLASSES_BETON } from "../../../lib/ba/materiaux.js";
import { fmt } from "../../../lib/format.js";
import { Verdict, LigneVerif, BoutonCopier, Champ } from "../../calculs/commun/Resultats.js";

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

const unite = (v, u) => `${fmt(v, u === "MPa" ? 3 : 0)} ${u}`;

// Chemin SVG d'un contour à la distance a (rectangle à coins arrondis ou cercle), échelle S, centre (cx, cy)
function chemin(r, a, S, cx, cy) {
  if (r.forme === "circulaire") {
    const R = (r.D / 2 + a) * S;
    return `M${cx + R},${cy} A${R},${R} 0 1 0 ${cx - R},${cy} A${R},${R} 0 1 0 ${cx + R},${cy} Z`;
  }
  const X = r.c1 / 2 * S, Y = r.c2 / 2 * S, A = a * S;
  return `M${cx + X + A},${cy - Y} V${cy + Y} A${A},${A} 0 0 1 ${cx + X},${cy + Y + A} H${cx - X} A${A},${A} 0 0 1 ${cx - X - A},${cy + Y}
    V${cy - Y} A${A},${A} 0 0 1 ${cx - X},${cy - Y - A} H${cx + X} A${A},${A} 0 0 1 ${cx + X + A},${cy - Y} Z`;
}

// Vue en plan : poteau, contours u1 et u_out, bords libres, trémie et tangentes
function Plan({ r }) {
  const W = 340, H = 300;
  const t = r.tremie;
  const etendue = Math.max(r.aOut + (r.forme === "circulaire" ? r.D / 2 : Math.max(r.c1, r.c2) / 2),
    t ? Math.max(Math.abs(t.x1), Math.abs(t.x2), Math.abs(t.y1), Math.abs(t.y2)) : 0) * 1.08;
  const S = (Math.min(W, H) / 2 - 10) / etendue, cx = W / 2, cy = H / 2;
  // le plan est dessiné avec y vers le haut
  const Y = y => cy - y * S, X = x => cx + x * S;
  const clip = r.position === "interieur" ? null
    : <clipPath id="bpo-clip"><rect x={X(r.forme === "circulaire" ? -1e9 : -r.c1 / 2)} y={0} width={W} height={r.position === "angle" ? Y(-r.c2 / 2) : H} /></clipPath>;
  let tang = null;
  if (t) {
    const coins = [[t.x1, t.y1], [t.x1, t.y2], [t.x2, t.y1], [t.x2, t.y2]];
    const ang = coins.map(([x, y]) => Math.atan2(y, x));
    const L = etendue * 1.5;
    const iMin = ang.indexOf(Math.min(...ang)), iMax = ang.indexOf(Math.max(...ang));
    tang = [iMin, iMax].map(i => <line key={i} x1={cx} y1={cy} x2={X(L * Math.cos(ang[i]))} y2={Y(L * Math.sin(ang[i]))} stroke="#c00" strokeDasharray="4 3" />);
  }
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", maxWidth: 380 }} role="img" aria-label="Vue en plan du poinçonnement">
      {clip && <defs>{clip}</defs>}
      <g clipPath={clip ? "url(#bpo-clip)" : undefined}>
        {r.arme && <path d={chemin(r, r.aOut, S, cx, cy)} fill="none" stroke="#2a7" strokeWidth="1.5" strokeDasharray="6 3" />}
        <path d={chemin(r, 2 * r.dm, S, cx, cy)} fill="none" stroke="#06c" strokeWidth="1.5" />
      </g>
      {r.forme === "circulaire"
        ? <circle cx={cx} cy={cy} r={r.D / 2 * S} fill="#9aa5b1" />
        : <rect x={X(-r.c1 / 2)} y={Y(r.c2 / 2)} width={r.c1 * S} height={r.c2 * S} fill="#9aa5b1" />}
      {r.position !== "interieur" && <line x1={X(-r.c1 / 2)} y1={0} x2={X(-r.c1 / 2)} y2={r.position === "angle" ? Y(-r.c2 / 2) : H} stroke="#333" strokeWidth="2" />}
      {r.position === "angle" && <line x1={X(-r.c1 / 2)} y1={Y(-r.c2 / 2)} x2={W} y2={Y(-r.c2 / 2)} stroke="#333" strokeWidth="2" />}
      {t && <rect x={X(t.x1)} y={Y(t.y2)} width={(t.x2 - t.x1) * S} height={(t.y2 - t.y1) * S} fill="#fff" stroke="#c00" strokeWidth="1.5" />}
      {tang}
      <text x={6} y={14} fontSize="11" fill="#06c">u₁ (2d)</text>
      {r.arme && <text x={6} y={28} fontSize="11" fill="#2a7">u<tspan fontSize="8" dy="2">out,ef</tspan></text>}
      <text x={W - 6} y={H - 6} fontSize="10" textAnchor="end">x →  ↑ y</text>
    </svg>
  );
}

export default function ModulePoinconnementBA() {
  const [forme, setForme] = useState("rectangulaire"), [position, setPosition] = useState("interieur");
  const [c1, setC1] = useState("400"), [c2, setC2] = useState("400"), [D, setD] = useState("450");
  const [h, setH] = useState("250"), [dx, setDx] = useState("210"), [dy, setDy] = useState("200");
  const [Asx, setAsx] = useState("1000"), [Asy, setAsy] = useState("1000"), [fck, setFck] = useState("25");
  const [VEd, setVEd] = useState("600"), [p, setP] = useState("0"), [sigmaCp, setSigmaCp] = useState("0");
  const [betaMode, setBetaMode] = useState("forfait"), [beta, setBeta] = useState("1.15"), [MEd, setMEd] = useState("0");
  const [coefMax, setCoefMax] = useState("0.4"), [kmax, setKmax] = useState("1.5"), [phiW, setPhiW] = useState("10"), [brins, setBrins] = useState("1");
  const [tr, setTr] = useState(false), [tx1, setTx1] = useState("700"), [tx2, setTx2] = useState("1300"), [ty1, setTy1] = useState("-300"), [ty2, setTy2] = useState("300");
  const refResultats = useRef(null), refDetail = useRef(null);

  const r = useMemo(() => calculerPoinconnement({
    forme, position, c1: +c1, c2: +c2, D: +D, h: +h, dx: +dx, dy: +dy, Asx: +Asx, Asy: +Asy, fck: +fck, fyk: 500,
    VEd: +VEd, p: +p, sigmaCp: +sigmaCp, betaMode, beta: +beta, MEd: +MEd, coefMax: +coefMax, kmax: +kmax, phiW: +phiW, brins: +brins,
    tremie: tr ? { x1: +tx1, x2: +tx2, y1: +ty1, y2: +ty2 } : null,
  }), [forme, position, c1, c2, D, h, dx, dy, Asx, Asy, fck, VEd, p, sigmaCp, betaMode, beta, MEd, coefMax, kmax, phiW, brins, tr, tx1, tx2, ty1, ty2]);

  const circ = forme === "circulaire";
  const a = r.armatures;

  useVue3D("ba-poinconnement", { forme, position, c1, c2, D, h });
  return (
    <section id="ba-poinconnement" className="panel active">
      <div className="card">
        <h2>1. Poteau et dalle</h2>
        <div className="grid">
          <Choix id="bpo-forme" label="Section du poteau" valeur={forme} onChange={setForme}
            options={[["rectangulaire", "Rectangulaire"], ["circulaire", "Circulaire (poteau intérieur)"]]} />
          {!circ && <Choix id="bpo-pos" label="Position du poteau" valeur={position} onChange={setPosition}
            options={[["interieur", "Intérieur"], ["rive", "De rive (bord libre au nu, côté c₂)"], ["angle", "D'angle (bords libres au nu)"]]} />}
          {circ
            ? <Champ id="bpo-D" label="Diamètre D (mm)" valeur={D} onChange={setD} min="100" step="10" />
            : <>
              <Champ id="bpo-c1" label={<>Côté c<sub>1</sub> selon x (mm)</>} valeur={c1} onChange={setC1} min="100" step="10"
                aide="Pour un poteau de rive : côté perpendiculaire au bord libre." />
              <Champ id="bpo-c2" label={<>Côté c<sub>2</sub> selon y (mm)</>} valeur={c2} onChange={setC2} min="100" step="10" />
            </>}
          <Champ id="bpo-h" label="Épaisseur de la dalle h (mm)" valeur={h} onChange={setH} min="100" step="10" />
          <Champ id="bpo-dx" label={<>Hauteur utile d<sub>x</sub> (mm)</>} valeur={dx} onChange={setDx} min="50" step="5" />
          <Champ id="bpo-dy" label={<>Hauteur utile d<sub>y</sub> (mm)</>} valeur={dy} onChange={setDy} min="50" step="5" />
          <Champ id="bpo-asx" label={<>Aciers tendus A<sub>sx</sub> (mm²/m)</>} valeur={Asx} onChange={setAsx} min="0" step="50"
            aide="Aciers supérieurs moyens sur la largeur c + 6d (§6.4.4(1))." />
          <Champ id="bpo-asy" label={<>Aciers tendus A<sub>sy</sub> (mm²/m)</>} valeur={Asy} onChange={setAsy} min="0" step="50" />
          <Choix id="bpo-beton" label="Classe de béton" valeur={fck} onChange={setFck} options={CLASSES_BETON.map(v => [String(v.fck), v.nom])} />
        </div>
      </div>

      <div className="card">
        <h2>2. Effort de poinçonnement</h2>
        <div className="grid">
          <Champ id="bpo-V" label={<>Effort V<sub>Ed</sub> transmis par la dalle au poteau (kN, ELU)</>} valeur={VEd} onChange={setVEd} min="0" step="10" />
          <Champ id="bpo-p" label="Charge répartie ELU déduite à l'intérieur des contours (kN/m²)" valeur={p} onChange={setP} min="0" step="1"
            aide="0 : pas de réduction (côté sécurité)." />
          <Choix id="bpo-betamode" label="Coefficient β (excentricité)" valeur={betaMode} onChange={setBetaMode}
            options={[["forfait", `Forfaitaire (§6.4.3(6)) : ${String(BETA_FORFAIT[circ ? "interieur" : position]).replace(".", ",")}`], ["saisi", "Saisi"],
              ...(position === "interieur" || circ ? [["calcul", "Calculé avec le moment transmis (6.39 / 6.42)"]] : [])]} />
          {betaMode === "saisi" && <Champ id="bpo-beta" label="β" valeur={beta} onChange={setBeta} min="1" step="0.05" />}
          {betaMode === "calcul" && <Champ id="bpo-M" label={<>Moment M<sub>Ed</sub> transmis au poteau (kN·m)</>} valeur={MEd} onChange={setMEd} step="5" />}
          <Champ id="bpo-scp" label={<>Compression moyenne σ<sub>cp</sub> (MPa)</>} valeur={sigmaCp} onChange={setSigmaCp} min="0" step="0.1"
            aide="0 pour une dalle de béton armé sans effort normal." />
          <Choix id="bpo-max" label={<>Limite v<sub>Rd,max</sub> au nu</>} valeur={coefMax} onChange={setCoefMax}
            options={[["0.4", "0,4·ν·fcd (EN 1992-1-1/A1:2014)"], ["0.5", "0,5·ν·fcd (EN 1992-1-1:2004)"]]} />
          <Choix id="bpo-kmax" label={<>Plafond k<sub>max</sub> avec armatures</>} valeur={kmax} onChange={setKmax}
            options={[["1.5", "1,5 (valeur recommandée, A1:2014)"], ["2.5", "2,5 (AN française 2016, à confirmer)"]]} />
          <Choix id="bpo-phiw" label="Armatures de poinçonnement" valeur={phiW} onChange={setPhiW} options={[6, 8, 10, 12, 14].map(v => [String(v), `HA${v}`])} />
          <Choix id="bpo-brins" label="Type" valeur={brins} onChange={setBrins} options={[["1", "Épingles (1 branche)"], ["2", "Étriers (2 branches)"]]} />
        </div>
        <label className="case"><input id="bpo-tr" type="checkbox" checked={tr} onChange={e => setTr(e.target.checked)} />
          {" "}<span>Trémie à proximité (prise en compte si elle est à moins de 6d du nu, §6.4.2(3))</span></label>
        {tr && (
          <div className="grid">
            <Champ id="bpo-tx1" label={<>x<sub>1</sub> (mm, depuis le centre du poteau)</>} valeur={tx1} onChange={setTx1} step="10" />
            <Champ id="bpo-tx2" label={<>x<sub>2</sub> (mm)</>} valeur={tx2} onChange={setTx2} step="10" />
            <Champ id="bpo-ty1" label={<>y<sub>1</sub> (mm)</>} valeur={ty1} onChange={setTy1} step="10" />
            <Champ id="bpo-ty2" label={<>y<sub>2</sub> (mm)</>} valeur={ty2} onChange={setTy2} step="10" />
          </div>
        )}
      </div>

      <div className="card" ref={refResultats}><h2>Résultats</h2>
        <div id="bpo-verdict"><Verdict erreur={r.erreur} ok={r.ok} tauxMax={r.tauxMax}
          message={r.erreur ? undefined : r.ok ? (r.arme ? "Vérifié avec armatures de poinçonnement" : "Vérifié sans armatures de poinçonnement") : undefined} /></div>
        {!r.erreur && (<>
          {r.tremieIgnoree && <div className="hint">Trémie à {fmt(r.distT, 0)} mm du nu (&gt; 6d = {fmt(6 * r.dm, 0)} mm) : sans effet.</div>}
          <div style={{ display: "flex", flexWrap: "wrap", gap: 16, alignItems: "flex-start" }}>
            <div style={{ flex: "1 1 280px", maxWidth: 400 }}><Plan r={r} /></div>
            <div style={{ flex: "2 1 360px", overflowX: "auto" }}>
              <table id="bpo-arm">
                <thead><tr><th>Grandeur</th><th>Valeur</th></tr></thead>
                <tbody>
                  <tr><td>Périmètres u<sub>0</sub> ; u<sub>1</sub></td><td className="num">{fmt(r.u0, 0)} mm ; {fmt(r.u1, 0)} mm</td></tr>
                  <tr><td>β ; V<sub>Ed,red</sub> au contour u<sub>1</sub></td><td className="num">{fmt(r.beta, 3)} ; {fmt(r.VEd1, 1)} kN</td></tr>
                  <tr><td>v<sub>Ed</sub> ; v<sub>Rd,c</sub></td><td className="num">{fmt(r.vEd, 3)} ; {fmt(r.vRdc, 3)} MPa</td></tr>
                  {a && <>
                    <tr><td>A<sub>sw</sub>/s<sub>r</sub> (6.52)</td><td className="num"><strong>{fmt(a.AswSr * 10, 2)} cm²/m</strong></td></tr>
                    <tr><td>Contour u<sub>out,ef</sub> à {fmt(r.aOut, 0)} mm du nu</td><td className="num">{fmt(r.uOut, 0)} mm</td></tr>
                    <tr><td>Disposition</td><td className="num"><strong>{a.nCours} cours de {a.nParCours} {a.brins === 2 ? "étriers" : "épingles"} HA{a.phiW}</strong>
                      <div className="hint">1<sup>er</sup> cours à {a.s0} mm du nu, s<sub>r</sub> = {a.sr} mm, dernier à {a.distDernier} mm ;
                        s<sub>t</sub> ≈ {fmt(a.st, 0)} mm sur u<sub>1</sub> ; {a.total} armatures</div></td></tr>
                  </>}
                </tbody>
              </table>
            </div>
          </div>
          <div style={{ overflowX: "auto" }}>
            <table id="bpo-res">
              <thead><tr><th>Vérification</th><th>Sollicitation</th><th>Résistance / limite</th><th>Taux</th><th></th></tr></thead>
              <tbody>{r.verifs.map(v => (
                <LigneVerif key={v.cle} nom={<><Indices t={v.nom} /><div className="hint">{v.ref}</div></>} taux={v.taux}
                  sol={unite(v.sol, v.unite)} res={unite(v.res, v.unite)} />
              ))}</tbody>
            </table>
          </div>
        </>)}
        <div className="actions"><BoutonCopier refResultats={refResultats} refDetail={refDetail} desactive={!!r.erreur} /></div>
      </div>

      <div className="card"><h2>Détail des calculs</h2>
        <div id="bpo-detail" ref={refDetail}>{!r.erreur && (
          <div className="formula">
            d = (d<sub>x</sub> + d<sub>y</sub>)/2 = {fmt(r.dm, 1)} mm ; k = 1 + √(200/d) ≤ 2 = {fmt(r.k, 3)} ;
            ρ<sub>l</sub> = √(ρ<sub>lx</sub>·ρ<sub>ly</sub>) = √({fmt(r.rhox * 100, 3)} % × {fmt(r.rhoy * 100, 3)} %) = {fmt(r.rhoL * 100, 3)} % (≤ 2 %)<br />
            v<sub>Rd,c</sub> = max(0,18/γ<sub>c</sub>·k·(100ρ<sub>l</sub>f<sub>ck</sub>)<sup>1/3</sup> = {fmt(r.vc, 3)} ; v<sub>min</sub> = 0,035k<sup>1,5</sup>√f<sub>ck</sub> = {fmt(r.vmin, 3)})
            {r.sigmaCp > 0 && <> + 0,1·σ<sub>cp</sub></>} = <strong>{fmt(r.vRdc, 3)} MPa</strong> (6.47)<br />
            {r.betaDet && <>β = 1 + {r.forme === "circulaire" ? "0,6π·e/(D + 4d)" : `k·(M_Ed/V_Ed)·u₁/W₁ (k = ${fmt(r.betaDet.k, 3)}, W₁ = ${fmt(r.betaDet.W1 / 1e6, 3)} m²)`} avec
              e = {fmt(r.betaDet.e, 0)} mm : β = {fmt(r.beta, 3)}<br /></>}
            Au nu : v<sub>Ed,0</sub> = β·V<sub>Ed</sub>/(u<sub>0</sub>·d) = {fmt(r.vEd0, 3)} MPa ; v<sub>Rd,max</sub> = {String(r.coefMax).replace(".", ",")}·ν·f<sub>cd</sub> = {fmt(r.vRdMax, 3)} MPa (ν = {fmt(r.nu, 3)})<br />
            Contour u<sub>1</sub> à 2d : u<sub>1</sub> = {fmt(r.u1, 0)} mm{r.tremie ? " (partie masquée par la trémie déduite)" : ""} ;
            {r.p > 0 && <> V<sub>Ed,red</sub> = V<sub>Ed</sub> − p·A<sub>1</sub> = {fmt(r.VEd, 1)} − {fmt(r.p, 2)} × {fmt(r.A1 / 1e6, 3)} = {fmt(r.VEd1, 1)} kN ;</>}
            {" "}v<sub>Ed</sub> = β·V<sub>Ed,red</sub>/(u<sub>1</sub>·d) = <strong>{fmt(r.vEd, 3)} MPa</strong>
            {a && <><br />f<sub>ywd,ef</sub> = 250 + 0,25d ≤ f<sub>ywd</sub> = {fmt(a.fywdef, 1)} MPa ; A<sub>sw</sub>/s<sub>r</sub> = (v<sub>Ed</sub> − 0,75v<sub>Rd,c</sub>)·u<sub>1</sub>/(1,5·f<sub>ywd,ef</sub>) = {fmt(a.AswSr, 3)} mm²/mm ;
              par cours (s<sub>r</sub> = {a.sr} mm) : {fmt(a.AswCours, 0)} mm² → {a.nSection} armatures pour la section, {a.nEsp} pour s<sub>t</sub> ≤ 1,5d → {a.nParCours} ;
              v<sub>Rd,cs</sub> = {fmt(a.vRdcs, 3)} MPa<br />
              u<sub>out,ef</sub> = β·V<sub>Ed,red</sub>/(v<sub>Rd,c</sub>·d) = {fmt(r.uOut, 0)} mm (à {fmt(r.aOut, 0)} mm du nu) ; dernier cours au moins à u<sub>out,ef</sub> − 1,5d = {fmt(Math.max(0, a.dernier), 0)} mm du nu ;
              A<sub>sw,min</sub> = 0,08√f<sub>ck</sub>/f<sub>yk</sub>·s<sub>r</sub>·s<sub>t</sub>/1,5 = {fmt(a.AswMinLeg, 1)} mm² par branche</>}
          </div>
        )}</div>
      </div>

      <div className="note">
        <strong>À vérifier :</strong> v<sub>Rd,max</sub> au nu : l'AN française renvoie à la valeur recommandée, qui est 0,4·ν·f<sub>cd</sub> depuis
        l'amendement A1:2014 (0,5 dans le texte de 2004) ; valeur commune avec le module Dalle. k<sub>max</sub> : 1,5 (valeur
        recommandée) par défaut ; une compilation non officielle de l'AN 2016 indique 2,5, non confirmée sur le texte AFNOR. β forfaitaire
        (1,15 / 1,4 / 1,5) réservé aux structures contreventées dont les travées adjacentes ne diffèrent pas de plus de 25 %. Bord libre supposé au
        nu du poteau ; pour une rive, le contour réduit u<sub>1</sub>* (6.39 à 6.46) n'est pas utilisé. Trémie : demi-droites tangentes issues du
        centre du poteau (côté sécurité : l'EC2 permet de remplacer l<sub>2</sub> par √(l<sub>1</sub>l<sub>2</sub>) si l<sub>1</sub> &gt; l<sub>2</sub>),
        l'aire déduite de la charge ne retire pas la trémie. Premier cours à 0,5d, s<sub>r</sub> = 0,75d ; ancrage des armatures et armatures
        d'intégrité (§9.4.1(3)) non vérifiés.
      </div>
    </section>
  );
}
