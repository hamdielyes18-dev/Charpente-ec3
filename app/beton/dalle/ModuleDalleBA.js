"use client";

// Module Planchers et dalles (dalle pleine). Les calculs sont dans lib/ba/dalle.js ; ce composant ne fait que la saisie et l'affichage.
import { useMemo, useRef, useState } from "react";
import { useVue3D } from "../../vue3d-donnees.js";
import { calculerDalle } from "../../../lib/ba/dalle.js";
import { CLASSES_BETON, DIAMETRES } from "../../../lib/ba/materiaux.js";
import { fmt } from "../../../lib/format.js";
import { Verdict, LigneVerif, BoutonCopier, Champ, ChoixCategorie } from "../../calculs/commun/Resultats.js";
import { PlanDalle, CoupeDalle } from "./GraphiquesDalle.js";

const nombre = s => +s;
const dec = v => (v.unite === "MPa" || v.cle === "mu" ? 3 : 1);
const NOMS_RIVES = { x0: "Rive gauche (appui de lx)", x1: "Rive droite (appui de lx)", y0: "Rive basse (appui de ly)", y1: "Rive haute (appui de ly)" };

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

function LigneAciers({ nom, n, phi }) {
  if (!n) return null;
  return (
    <tr>
      <td>{nom}</td>
      <td className="num">{fmt(n.M, 2)}</td>
      <td className="num">{fmt(n.d, 0)}</td>
      <td className="num">{fmt(n.As, 0)}</td>
      <td className="num">{fmt(n.AsReq, 0)}</td>
      <td className="num"><strong>HA{phi} e = {n.s}</strong></td>
      <td className="num">{fmt(n.AsProv, 0)}</td>
    </tr>
  );
}

export default function ModuleDalleBA() {
  const [lx, setLx] = useState("4"), [ly, setLy] = useState("5"), [h, setH] = useState("200");
  const [g, setG] = useState("1.5"), [q, setQ] = useState("2.5"), [pp, setPp] = useState(true), [catQ, setCatQ] = useState("B");
  const [fck, setFck] = useState("25"), [c, setC] = useState("25"), [phi, setPhi] = useState("10");
  const [bords, setBords] = useState({ x0: "appui", x1: "continu", y0: "appui", y1: "appui" });
  const [unSens, setUnSens] = useState(false);
  const [poin, setPoin] = useState(false), [coefMax, setCoefMax] = useState("0.4");
  const [VEd, setVEd] = useState("300"), [c1, setC1] = useState("300"), [c2, setC2] = useState("300"), [beta, setBeta] = useState("1.15");
  const refResultats = useRef(null), refDetail = useRef(null);
  const basculer = cle => setBords(b => ({ ...b, [cle]: b[cle] === "continu" ? "appui" : "continu" }));

  const r = useMemo(() => calculerDalle({
    lx: nombre(lx), ly: nombre(ly), h: nombre(h), g: nombre(g), q: nombre(q), poidsPropre: pp, fck: nombre(fck), fyk: 500,
    c: nombre(c), phi: nombre(phi), bords, unSens,
    poinconnement: poin ? { VEd: nombre(VEd), c1: nombre(c1), c2: nombre(c2), beta: nombre(beta), coefMax: nombre(coefMax) } : null,
  }), [lx, ly, h, g, q, pp, fck, c, phi, bords, unSens, poin, VEd, c1, c2, beta, coefMax]);

  const diam = DIAMETRES.filter(v => v >= 6 && v <= 16).map(v => [String(v), `HA${v}`]);
  // après permutation des portées, la rive x0 du calcul est la rive y0 saisie (et ainsi de suite)
  const saisie = k => (r.echange ? { x0: "y0", x1: "y1", y0: "x0", y1: "x1" }[k] : k);
  const nomChapeau = k => `Chapeaux ${NOMS_RIVES[saisie(k)].split(" (")[0].toLowerCase()} (${r.bords[k] === "continu" ? "continue" : "appui simple, 15 %"})`;
  const sChap = !r.erreur ? Math.min(...["x0", "x1"].map(k => r.app[k]?.s ?? Infinity)) : 0;

  useVue3D("ba-dalle", { lx, ly, h, phi, bords, unSens: r?.unSens ?? unSens, sx: r?.travX?.s, sy: r?.travY?.s });
  return (
    <section id="ba-dalle" className="panel active">
      <div className="card">
        <h2>1. Dalle, matériaux et charges</h2>
        <div className="grid">
          <Champ id="bd-lx" label={<>Portée l<sub>x</sub> (m, entre nus d'appui)</>} valeur={lx} onChange={setLx} min="0.5" step="0.1" />
          <Champ id="bd-ly" label={<>Portée l<sub>y</sub> (m)</>} valeur={ly} onChange={setLy} min="0.5" step="0.1"
            aide="Le calcul prend la plus petite portée comme lx." />
          <Champ id="bd-h" label="Épaisseur h (mm)" valeur={h} onChange={setH} min="80" step="10" />
          <Choix id="bd-beton" label="Classe de béton" valeur={fck} onChange={setFck} options={CLASSES_BETON.map(v => [String(v.fck), v.nom])} />
          <Choix id="bd-acier" label="Acier" valeur="500" onChange={() => {}} options={[["500", "B500, fyk = 500 MPa"]]} />
          <Champ id="bd-c" label="Enrobage nominal c (mm)" valeur={c} onChange={setC} min="10" step="5" />
          <Choix id="bd-phi" label="Diamètre des barres" valeur={phi} onChange={setPhi} options={diam} />
          <Champ id="bd-g" label={<>Charges permanentes g<sub>k</sub> hors poids propre (kN/m²)</>} valeur={g} onChange={setG} min="0" step="0.25"
            aide="Revêtement, chape, cloisons, faux plafond…" />
          <ChoixCategorie id="bd-cat" valeur={catQ} codes={["A-plancher","B","C1","C2","C3","C4","C5","D1","D2","E1"]} onChoix={(code, c) => { setCatQ(code); if (c) { setQ(String(c.qk)); } }} />
          <Champ id="bd-q" label={<>Charge d'exploitation q<sub>k</sub> (kN/m²)</>} valeur={q} onChange={v => { setQ(v); setCatQ(""); }} min="0" step="0.5"
            aide="Renseignée par la catégorie d'usage ci-dessus (EN 1991-1-1, annexe nationale) ; modifiable." />
        </div>
        <div style={{ display: "flex", gap: 18, flexWrap: "wrap", marginTop: 12, fontSize: ".88rem" }}>
          <label className="case"><input id="bd-pp" type="checkbox" checked={pp} onChange={e => setPp(e.target.checked)} /> <span>Ajouter le poids propre (25 kN/m³)</span></label>
          <label className="case"><input id="bd-unsens" type="checkbox" checked={unSens} onChange={e => setUnSens(e.target.checked)} /> <span>Forcer le calcul dans un seul sens (dalle sur deux appuis)</span></label>
        </div>
      </div>

      <div className="card">
        <h2>2. Rives de la dalle</h2>
        <div className="grid">
          {Object.keys(NOMS_RIVES).map(k => (
            <Choix key={k} id={`bd-rive-${k}`} label={<Indices t={NOMS_RIVES[k]} />} valeur={bords[k]}
              onChange={v => setBords(b => ({ ...b, [k]: v }))} options={[["appui", "Appui simple (rive de rive)"], ["continu", "Continue ou encastrée"]]} />
          ))}
        </div>
        <div id="bd-plan" style={{ marginTop: 12 }}>
          <PlanDalle lx={nombre(lx)} ly={nombre(ly)} bords={bords} onBord={basculer} unSens={!r.erreur ? r.unSens : unSens} />
        </div>
        <div className="hint">Cliquez sur une rive pour passer d'appui simple (tirets) à continue (trait rouge épais).</div>
      </div>

      <div className="card">
        <h2>3. Poinçonnement (facultatif)</h2>
        <label className="case" style={{ fontSize: ".88rem" }}><input id="bd-poin" type="checkbox" checked={poin} onChange={e => setPoin(e.target.checked)} />
          {" "}<span>Vérifier le poinçonnement sous une charge localisée intérieure (aciers inférieurs tendus ; poteau
          porteur, rive, angle, trémie, armatures : module Poinçonnement)</span></label>
        {poin && (
          <div className="grid" style={{ marginTop: 10 }}>
            <Champ id="bd-V" label={<>Réaction d'appui V<sub>Ed</sub> (kN, ELU)</>} valeur={VEd} onChange={setVEd} min="0" step="10" />
            <Champ id="bd-c1" label={<>Dimension c<sub>1</sub> du poteau (mm)</>} valeur={c1} onChange={setC1} min="50" step="10" />
            <Champ id="bd-c2" label={<>Dimension c<sub>2</sub> (mm)</>} valeur={c2} onChange={setC2} min="50" step="10" />
            <Champ id="bd-beta" label="Coefficient d'excentricité β" valeur={beta} onChange={setBeta} min="1" step="0.05"
              aide="Valeurs approchées (fig. 6.21N) : 1,15 poteau intérieur ; 1,4 de rive ; 1,5 d'angle." />
            <div>
              <label htmlFor="bd-max">Limite v<sub>Rd,max</sub> au nu</label>
              <select id="bd-max" value={coefMax} onChange={e => setCoefMax(e.target.value)}>
                <option value="0.4">0,4·ν·fcd (EN 1992-1-1/A1:2014)</option>
                <option value="0.5">0,5·ν·fcd (EN 1992-1-1:2004)</option>
              </select>
              <div className="hint">Même réglage et même calcul que le module Poinçonnement.</div>
            </div>
          </div>
        )}
      </div>

      <div className="card" ref={refResultats}>
        <h2>4. Résultats</h2>
        <div id="bd-verdict"><Verdict erreur={r.erreur} ok={r.ok} tauxMax={r.tauxMax} /></div>
        <div style={{ overflowX: "auto" }}>
          <table>
            <thead><tr><th>Vérification</th><th>Sollicitation</th><th>Résistance / limite</th><th>Taux</th><th></th></tr></thead>
            <tbody id="bd-res">{!r.erreur && r.verifs.map(v => (
              <LigneVerif key={v.cle} nom={<><Indices t={v.nom} /><div className="hint">EN 1992-1-1 {v.ref}</div></>} taux={v.taux}
                sol={`${fmt(v.sol, dec(v))} ${v.unite}`} res={`${fmt(v.res, dec(v))} ${v.unite}`} />
            ))}</tbody>
          </table>
        </div>
        {!r.erreur && (
          <>
            <h3 style={{ marginTop: 16 }}>Aciers par mètre de largeur</h3>
            <div style={{ overflowX: "auto" }}>
              <table id="bd-aciers">
                <thead><tr><th>Nappe</th><th>M<sub>Ed</sub> (kN·m/m)</th><th>d (mm)</th><th>A<sub>s</sub> calcul (mm²/m)</th>
                  <th>A<sub>s</sub> retenu (mm²/m)</th><th>Choix</th><th>Fourni (mm²/m)</th></tr></thead>
                <tbody>
                  <LigneAciers nom={<>Travée, sens x (principal, lit inférieur)</>} n={r.travX} phi={r.phi} />
                  <LigneAciers nom={r.unSens ? "Répartition, sens y (≥ 20 % du principal)" : "Travée, sens y (lit inférieur, 2e lit)"} n={r.travY} phi={r.phi} />
                  <LigneAciers nom={nomChapeau("x0")} n={r.app.x0} phi={r.phi} />
                  <LigneAciers nom={nomChapeau("x1")} n={r.app.x1} phi={r.phi} />
                  <LigneAciers nom={nomChapeau("y0")} n={r.app.y0} phi={r.phi} />
                  <LigneAciers nom={nomChapeau("y1")} n={r.app.y1} phi={r.phi} />
                </tbody>
              </table>
            </div>
            <div className="note">
              <strong>Épaisseur :</strong> h = {fmt(r.h, 0)} mm ; prédimensionnement usuel l<sub>x</sub>/{r.unSens ? (r.K > 1 ? 35 : 30) : (r.K > 1 ? 45 : 40)} ={" "}
              {fmt(r.hPredim.pleine, 0)} mm pour une dalle pleine ; un plancher à corps creux (poutrelles + entrevous + table de compression)
              demanderait environ l/22,5 = {fmt(r.hPredim.corpsCreux, 0)} mm (par exemple 16+4 ou 20+5). Les poutrelles d'un plancher à
              corps creux relèvent d'un avis technique du fabricant et ne sont pas calculées ici.
              {r.echange && <><br />Les portées saisies ont été permutées : le calcul prend l<sub>x</sub> = {fmt(r.lx, 2)} m (plus petite portée).</>}
            </div>
          </>
        )}
        <div className="actions"><BoutonCopier refResultats={refResultats} refDetail={refDetail} desactive={!!r.erreur} /></div>
      </div>

      {!r.erreur && (
        <div className="card"><h2>Coupe sur 1 m (sens x)</h2>
          <div id="bd-coupe"><CoupeDalle h={r.h} c={r.c} phi={r.phi} sx={r.travX.s} sy={r.travY.s} sChapeau={Number.isFinite(sChap) ? sChap : 0} /></div>
        </div>
      )}

      <div className="card"><h2>Détail des calculs</h2>
        <div id="bd-detail" ref={refDetail}>{!r.erreur && (
          <div className="formula">
            Béton C{r.fck} : f<sub>cd</sub> = {fmt(r.bet.fcd, 2)} MPa ; f<sub>ctm</sub> = {fmt(r.bet.fctm, 2)} MPa — Acier B500 : f<sub>yd</sub> = {fmt(r.ac.fyd, 1)} MPa<br />
            Charges : poids propre {fmt(r.gPP, 2)} kN/m² ; G = {fmt(r.G, 2)} kN/m² ; p<sub>ELU</sub> = 1,35G + 1,5Q = <strong>{fmt(r.pELU, 2)} kN/m²</strong> ;
            p<sub>ELS</sub> = {fmt(r.pELS, 2)} kN/m²<br />
            Hauteurs utiles : d<sub>x</sub> = h − c − φ/2 = {fmt(r.dx, 0)} mm ; d<sub>y</sub> = d<sub>x</sub> − φ = {fmt(r.dy, 0)} mm<br />
            α = l<sub>x</sub>/l<sub>y</sub> = {fmt(r.lx, 2)}/{fmt(r.ly, 2)} = <strong>{fmt(r.alpha, 3)}</strong> →{" "}
            {r.unSens ? "dalle portant dans un seul sens : M0x = p·lx²/8" : <>dalle portant dans deux sens : plaque de Navier (ν = 0), μ<sub>x</sub> = {fmt(r.coefs.mx, 4)}, μ<sub>y</sub> = {fmt(r.coefs.my, 4)} (M = μ·p·l<sub>x</sub>²)</>}<br />
            M<sub>0x</sub> = {fmt(r.X.M0, 2)} kN·m/m{!r.unSens && <> ; M<sub>0y</sub> = {fmt(r.Y.M0, 2)} kN·m/m</>}<br />
            Continuité (méthode forfaitaire) : M<sub>appui</sub> = 0,5·M<sub>0</sub> sur rive continue ; M<sub>t</sub> = min(M<sub>0</sub> ; 1,25·M<sub>0</sub> − (M<sub>w</sub> + M<sub>e</sub>)/2)<br />
            → sens x : M<sub>w</sub> = {fmt(r.X.Mw, 2)} ; M<sub>e</sub> = {fmt(r.X.Me, 2)} ; M<sub>t</sub> = <strong>{fmt(r.X.Mt, 2)} kN·m/m</strong>
            {!r.unSens && <> — sens y : M<sub>w</sub> = {fmt(r.Y.Mw, 2)} ; M<sub>e</sub> = {fmt(r.Y.Me, 2)} ; M<sub>t</sub> = <strong>{fmt(r.Y.Mt, 2)} kN·m/m</strong> (≥ M<sub>t,x</sub>/4)</>}<br />
            A<sub>s,min</sub> = max(0,26·f<sub>ctm</sub>/f<sub>yk</sub> ; 0,0013)·b·d ; espacements maximaux : principal min(3h ; 400) = {r.sMaxP} mm,
            secondaire min(3,5h ; 450) = {r.sMaxS} mm (§9.3.1.1)<br /><br />
            Effort tranchant : V<sub>Ed</sub> = {fmt(r.VEd, 2)} kN/m ; k = {fmt(r.k, 3)} ; ρ<sub>l</sub> = {fmt(r.rhoL * 100, 3)} % ;
            v<sub>min</sub> = 0,34/γ<sub>c</sub>·√f<sub>ck</sub> = {fmt(r.vmin, 3)} MPa (AN française, dalles) ; V<sub>Rd,c</sub> = <strong>{fmt(r.VRdc, 1)} kN/m</strong><br />
            Flèche : ρ = {fmt(r.rhoReel * 100, 3)} %, pris ≥ ρ<sub>0</sub> = √f<sub>ck</sub>·10⁻³ → {fmt(r.rho * 100, 3)} % ; K = {fmt(r.K, 1)} ; facteur 500/f<sub>yk</sub>·A<sub>s,prov</sub>/A<sub>s,req</sub> = {fmt(r.facteurAcier, 3)} (≤ 1,5) ;
            {r.facteurPortee < 1 && <> l<sub>x</sub> &gt; 7 m : facteur 7/l<sub>x</sub> = {fmt(r.facteurPortee, 3)} (§7.4.2(2), cloisons fragiles) ;</>}
            (l/d)<sub>lim</sub> = <strong>{fmt(r.Ld, 1)}</strong> ; l<sub>x</sub>/d<sub>x</sub> = {fmt(r.LdReel, 1)}
            {r.poin && <><br /><br />
              Poinçonnement : d<sub>eff</sub> = (d<sub>x</sub> + d<sub>y</sub>)/2 = {fmt(r.poin.deff, 1)} mm ; u<sub>0</sub> = {fmt(r.poin.u0, 0)} mm ;
              u<sub>1</sub> = 2(c<sub>1</sub> + c<sub>2</sub>) + 4π·d = {fmt(r.poin.u1, 0)} mm ; k = {fmt(r.poin.k, 3)} ;
              ρ<sub>l</sub> = √(ρ<sub>x</sub>·ρ<sub>y</sub>) = {fmt(r.poin.rhoP * 100, 3)} %<br />
              v<sub>Rd,c</sub> = max(0,12·k·(100ρ<sub>l</sub>f<sub>ck</sub>)<sup>1/3</sup> ; 0,035·k<sup>3/2</sup>·√f<sub>ck</sub>) = <strong>{fmt(r.poin.vRdc, 3)} MPa</strong> ;
              v<sub>Ed</sub> = β·V<sub>Ed</sub>/(u<sub>1</sub>·d) = <strong>{fmt(r.poin.vEd, 3)} MPa</strong><br />
              Au nu : v<sub>Ed,0</sub> = {fmt(r.poin.vEd0, 3)} MPa ≤ v<sub>Rd,max</sub> = {String(r.poin.coefMax).replace(".", ",")}·ν·f<sub>cd</sub> = {fmt(r.poin.vRdMax, 3)} MPa (ν = {fmt(r.poin.nu, 3)})
            </>}
          </div>
        )}</div>
      </div>

      <div className="note">
        <strong>Hypothèses et points à vérifier :</strong> dalle pleine rectangulaire sous charge uniforme ; moments de deux sens par la
        plaque de Navier (ν = 0 à l'ELU), corrigés par la méthode forfaitaire pour la continuité — c'est une approche simplifiée, les
        tables de moments de plaques en élasticité (EN 1992-1-1 §5.4) ou un calcul aux éléments finis peuvent donner des valeurs différentes, en particulier pour les
        dalles d'angle ; la condition q ≤ max(2g ; 5 kN/m²) de la méthode forfaitaire est à vérifier. Effort tranchant sans armatures
        avec le v<sub>min</sub> des dalles de l'AN française. Flèche vérifiée par l'élancement limite (§7.4.2) et non par un calcul explicite, avec ρ pris au moins égal à ρ<sub>0</sub> (choix prudent pour les dalles peu armées) ;
        maîtrise de la fissuration non calculée (dispensée pour h ≤ 200 mm avec A<sub>s,min</sub>, §7.3.3(1)). Poinçonnement calculé par
        la fonction du module Poinçonnement (sans armatures spécifiques, v<sub>min</sub> = 0,035k<sup>3/2</sup>√f<sub>ck</sub>, β saisi, charge intérieure) ; trémies et rives : module Poinçonnement.
        Planchers à corps creux : épaisseur indicative seulement.
      </div>
    </section>
  );
}
