"use client";

// Module Ponts roulants en React. Les calculs sont dans lib/ec3/pontRoulant.js (actions EN 1991-3, vérifications
// EN 1993-6) et lib/ec3/poutreContinue.js (poutre continue sous convoi) ; ce composant fait la saisie et l'affichage.
import { useMemo, useRef, useState } from "react";
import { useVue3D, geo } from "../../vue3d-donnees.js";
import { calculerPontRoulant, CLASSES_LEVAGE, SYSTEMES, PROFILS_PR, GAMMA_Q } from "../../../lib/ec3/pontRoulant.js";
import { fmt } from "../../../lib/format.js";
import { Verdict, LigneVerif, BoutonCopier, Champ, NUANCES } from "../commun/Resultats.js";
import Enveloppe from "./Enveloppe.js";
import SchemaRoulement from "./SchemaRoulement.js";

const nombre = s => (s === "" ? NaN : +s);

const OPTIONS_APPUI = [["articulation", "Articulation (appui simple)"], ["encastrement", "Encastrement"]];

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

// "M_y, V_z,Ed" → M<sub>y</sub>, V<sub>z,Ed</sub> (indices des noms de vérification calculés dans lib/)
function Indices({ t }) {
  const morceaux = t.split(/([A-Za-zδσητ]_[A-Za-z0-9,]*[A-Za-z0-9])/);
  return <>{morceaux.map((m, i) => {
    const k = m.match(/^([A-Za-zδσητ])_(.+)$/);
    return k ? <span key={i}>{k[1]}<sub>{k[2]}</sub></span> : m;
  })}</>;
}

const val = (v, unite) => unite ? `${fmt(v, unite === "mm" ? 1 : unite === "" ? 2 : 1)} ${unite}` : fmt(v, 3);

function TableauActions({ r }) {
  const A = r.actions, cA = A.crabeA;
  const lignes = [
    ["Charge par galet, pont chargé (rail le plus chargé)", <>Q<sub>r,max</sub></>, A.Qrmax, "kN"],
    ["Charge d'accompagnement (autre rail)", <>Q<sub>r,(max)</sub></>, A.Qracc, "kN"],
    ["Charge par galet, pont à vide", <>Q<sub>r,min</sub> / Q<sub>r,(min)</sub></>, null, `${fmt(A.Qrmin, 2)} / ${fmt(A.Qrmin_acc, 2)} kN`],
    ["Coefficients dynamiques", <>φ<sub>1</sub> ; φ<sub>2</sub> = φ<sub>2,min</sub> + β<sub>2</sub>·v<sub>h</sub> ; φ<sub>5</sub></>, null,
      `${fmt(A.phi1, 2)} ; ${fmt(A.phi2, 3)} ; ${fmt(A.phi5, 2)}`],
    ["Galet, groupe 1 (φ1·poids + φ2·charge levée)", <>Q<sub>r,max</sub> / Q<sub>r,(max)</sub></>, null, `${fmt(A.G1max, 2)} / ${fmt(A.G1acc, 2)} kN`],
    ["Effort d'entraînement", <>K = μ·ΣQ*<sub>r,min</sub></>, A.K, "kN"],
    ["Effort longitudinal par poutre", <>H<sub>L</sub> = φ<sub>5</sub>·K/n<sub>r</sub></>, A.HL, "kN"],
    ["Répartition des charges", <>ξ<sub>1</sub> ; ξ<sub>2</sub></>, null, `${fmt(A.xi1, 3)} ; ${fmt(A.xi2, 3)}`],
    ["Efforts transversaux d'accélération (par galet guidé)", <>H<sub>T,1</sub> ; H<sub>T,2</sub></>, null, `${fmt(A.HT1, 2)} ; ${fmt(A.HT2, 2)} kN`],
    ["Angle de mise en crabe", <>α = α<sub>F</sub> + α<sub>V</sub> + α<sub>0</sub> ≤ 0,015</>, null, `${fmt(A.alpha * 1000, 2)} ‰ rad`],
    ["Facteur de non-positivité", <>f = 0,3(1 − e<sup>−250α</sup>)</>, A.f, ""],
    ["Effort de guidage (guidage sur le rail chargé)", <>S = f·λ<sub>S</sub>·ΣQ<sub>r</sub></>, cA.S, "kN"],
    ["Efforts transversaux de mise en crabe, rail chargé", <>H<sub>S,1,1,T</sub> ; H<sub>S,1,2,T</sub></>, null, `${fmt(cA.HS1T[0], 2)} ; ${fmt(cA.HS1T[1], 2)} kN`],
    ["Efforts transversaux de mise en crabe, autre rail", <>H<sub>S,2,1,T</sub> ; H<sub>S,2,2,T</sub></>, null, `${fmt(cA.HS2T[0], 2)} ; ${fmt(cA.HS2T[1], 2)} kN`],
  ];
  return (
    <div style={{ overflowX: "auto" }}>
      <table>
        <thead><tr><th>Grandeur (valeurs caractéristiques)</th><th>Formule</th><th>Valeur</th></tr></thead>
        <tbody id="pr-actions">{lignes.map(([nom, f, v, u]) => (
          <tr key={nom}><td>{nom}</td><td className="formula">{f}</td>
            <td className="num"><strong>{v === null ? u : `${fmt(v, u === "" ? 3 : 2)} ${u}`}</strong></td></tr>
        ))}</tbody>
      </table>
    </div>
  );
}

function Detail({ r }) {
  const A = r.actions, p = r.profil, fl = r.flange;
  return (
    <div className="formula">
      <strong>Actions (EN 1991-3)</strong><br />
      Q<sub>r,max</sub> = [Q<sub>c</sub>/2 + (Q<sub>t</sub> + Q<sub>h</sub>)·(l − e<sub>min</sub>)/l]/2 = <strong>{fmt(A.Qrmax, 2)} kN</strong> ;
      Q<sub>r,(max)</sub> = [Q<sub>c</sub>/2 + (Q<sub>t</sub> + Q<sub>h</sub>)·e<sub>min</sub>/l]/2 = {fmt(A.Qracc, 2)} kN<br />
      φ<sub>2</sub> = {fmt(A.phi2min, 2)} + {fmt(A.beta2, 2)}·v<sub>h</sub> = {fmt(A.phi2, 3)} (tableau 2.5) ; groupe 1 : {fmt(A.phi1, 1)}·{fmt(A.Qc_max, 2)} + {fmt(A.phi2, 3)}·{fmt(A.Qh_max, 2)} = <strong>{fmt(A.G1max, 2)} kN</strong><br />
      K = {fmt(A.mu, 1)}·{fmt(A.sumQmin, 2)} = {fmt(A.K, 2)} kN ; ℓ<sub>s</sub> = (ξ<sub>1</sub> − 0,5)·l = {fmt(A.ls, 3)} m ;
      M = K·ℓ<sub>s</sub> = {fmt(A.Mk, 2)} kN·m ; H<sub>T,1</sub> = φ<sub>5</sub>·ξ<sub>2</sub>·M/a = {fmt(A.HT1, 2)} kN ; H<sub>T,2</sub> = φ<sub>5</sub>·ξ<sub>1</sub>·M/a = {fmt(A.HT2, 2)} kN<br />
      Mise en crabe ({A.boudins ? "galets à boudins" : "galets de guidage"}) : α<sub>F</sub> = {fmt(A.xF, 1)}/a<sub>ext</sub> = {fmt(A.alphaF * 1000, 3)} ‰ ;
      α<sub>V</sub> = y/a<sub>ext</sub> = {fmt(A.alphaV * 1000, 3)} ‰ (y = {fmt(A.y, 1)} mm) ; α<sub>0</sub> = 1 ‰ → α = {fmt(A.alpha * 1000, 3)} ‰{A.alphaBrut > 0.015 && " (plafonné à 15 ‰)"} ;
      f = {fmt(A.f, 3)} ; h = {fmt(A.crabeA.h, 3)} m ; λ<sub>S</sub> = {fmt(A.crabeA.lamS, 3)}<br />
      <br /><strong>Poutre de roulement</strong> — {p.n}, {r.N} travée{r.N > 1 ? "s" : ""} de {fmt(r.L, 2)} m ;
      g = {fmt(r.gProfil, 3)} (profilé) + {fmt(r.gRail, 3)} (rail) + {fmt(r.gSup, 3)} = <strong>{fmt(r.g, 3)} kN/m</strong><br />
      ELU : γ<sub>G</sub> = 1,35 (1,00 si favorable), γ<sub>Q</sub> = {fmt(GAMMA_Q, 2)} (EN 1991-3, tableau A.1) ; groupes de charges 1 et 5 (tableau 2.2)<br />
      M<sub>y,Ed</sub> = {fmt(r.MyMax, 1)} / {fmt(r.MyMin, 1)} kN·m ; V<sub>z,Ed</sub> = {fmt(r.VEd, 1)} kN ;
      M<sub>z,Ed</sub> semelle sup. / inf. = {fmt(r.MzSupEd, 2)} / {fmt(r.MzInfEd, 2)} kN·m ; N<sub>Ed</sub> = {fmt(r.NEd, 2)} kN<br />
      {r.pose && <>Efforts latéraux sur la semelle supérieure : H·(1 + h<sub>r</sub>/h<sub>f</sub>) ± V·e<sub>y</sub>/h<sub>f</sub>,
        avec h<sub>r</sub> = {fmt(r.hr, 0)} mm, e<sub>y</sub> = 0,25·b<sub>r</sub> = {fmt(r.ey, 1)} mm, h<sub>f</sub> = h − t<sub>f</sub> = {fmt(r.hf, 1)} mm (§5.6.2(4))<br /></>}
      W<sub>el,y</sub> = {fmt(r.Wel / 1e3, 0)} cm³ ; W<sub>semelle,z</sub> = t<sub>f</sub>·b²/6 = {fmt(r.Wf / 1e3, 1)} cm³ ;
      A<sub>v</sub> = {fmt(r.Av / 100, 1)} cm² ; V<sub>pl,Rd</sub> = {fmt(r.VplRd, 1)} kN<br />
      Déversement (§6.3.2.3) : A<sub>c</sub> = b·t<sub>f</sub> + t<sub>w</sub>·h<sub>w</sub>/5 = {fmt(fl.Ac / 100, 1)} cm² ;
      i<sub>z</sub> = {fmt(fl.ic, 1)} mm ; λ̄ = L<sub>c</sub>/(i<sub>z</sub>·λ<sub>1</sub>) = {fmt(fl.lamC, 3)} → courbe c → χ = {fmt(fl.chiC, 3)} ;
      N<sub>b,Rd</sub> = {fmt(fl.NbRd / 1e3, 1)} kN ; M<sub>z,Rd</sub> = {fmt(fl.MzRd / 1e6, 2)} kN·m
      {fl.Nf != null && <> ; à x = {fmt(fl.x, 2)} m : N<sub>f,Ed</sub> = M<sub>y</sub>/h<sub>f</sub> = {fmt(fl.Nf / 1e3, 1)} kN,
        M<sub>z,Ed</sub> = {fmt(fl.Mz / 1e6, 2)} kN·m, k<sub>zz</sub> = {fmt(fl.kzz, 3)} → {fmt(fl.n, 3)} + {fmt(fl.kzz, 3)}·{fmt(fl.Mz / fl.MzRd, 3)} = <strong>{fmt(fl.taux, 3)}</strong></>}<br />
      {r.ame && <>Âme sous galet : b<sub>eff</sub> = {fmt(r.ame.beff, 1)} mm ; ℓ<sub>eff</sub> = {fmt(r.ame.leff, 1)} mm (tableau 5.1) ;
        s<sub>s</sub> = ℓ<sub>eff</sub> − 2t<sub>f</sub> = {fmt(r.ame.ss, 1)} mm ; ℓ<sub>y</sub> = {fmt(r.ame.ly, 1)} mm ; λ̄<sub>F</sub> = {fmt(r.ame.lamF, 3)} ;
        χ<sub>F</sub> = {fmt(r.ame.chiF, 3)} ; F<sub>Rd</sub> = {fmt(r.ame.FRd / 1e3, 1)} kN<br />
        Réversibilité : σ<sub>oz</sub> = F/(ℓ<sub>eff</sub>·t<sub>w</sub>) = {fmt(r.rev.sz, 1)} MPa ; contrainte de comparaison {fmt(r.rev.crit, 1)} MPa<br /></>}
      {r.aile && <>Aile inférieure : m = 0,5(b − t<sub>w</sub>) − 0,8r − n = {fmt(r.aile.m, 1)} mm ; ℓ<sub>eff</sub> = {fmt(r.aile.leff, 1)} mm (tableau 6.2, cas b) ;
        σ<sub>f,Ed</sub> = {fmt(r.aile.sigF, 1)} MPa ; F<sub>f,Rd</sub> = {fmt(r.aile.FfRd / 1e3, 1)} kN<br />
        Contraintes locales (tableau 5.2) : μ = 2n/(b − t<sub>w</sub>) = {fmt(r.rev.mu, 3)} ; c<sub>x</sub> = {r.rev.cx.map(c => fmt(c, 3)).join(" ; ")} ;
        c<sub>y</sub> = {r.rev.cy.map(c => fmt(c, 3)).join(" ; ")} ; contrainte de comparaison {fmt(r.rev.crit, 1)} MPa (point {r.rev.detail?.point})<br /></>}
      Flèches (E·I<sub>y</sub>, E·I<sub>semelle</sub>) : δ<sub>z</sub> = {fmt(r.dz, 2)} mm ≤ {fmt(r.dzLim, 1)} mm ; δ<sub>y</sub> = {fmt(r.dy, 2)} mm ≤ L/600 = {fmt(r.L * 1000 / 600, 1)} mm
    </div>
  );
}

export default function ModulePontRoulant() {
  const [type, setType] = useState("pose");
  const [Qh, setQh] = useState("50"), [Qt, setQt] = useState("10"), [Qc, setQc] = useState("60");
  const [l, setl] = useState("15"), [emin, setEmin] = useState("1"), [a, setA] = useState("3");
  const [hc, setHc] = useState("HC2"), [vh, setVh] = useState("0.1"), [phi5, setPhi5] = useState("1.5");
  const [mu, setMu] = useState("0.2"), [entr, setEntr] = useState("individuel"), [mw, setMw] = useState("2");
  const [systeme, setSysteme] = useState("IFF"), [guidage, setGuidage] = useState("boudins"), [x, setX] = useState("10");
  const [brS, setBrS] = useState("30");
  const [N, setN] = useState("3"), [L, setL] = useState("6"), [profil, setProfil] = useState("HEB 300");
  const [fy, setFy] = useState("235"), [Lc, setLc] = useState("6"), [gSup, setGSup] = useState("0");
  const [railMode, setRailMode] = useState("plat"), [rb, setRb] = useState("50"), [rh, setRh] = useState("30");
  const [rbr, setRbr] = useState("45"), [rbfr, setRbfr] = useState("125"), [rhr, setRhr] = useState("55");
  const [rIr, setRIr] = useState("90"), [rm, setRm] = useState("22.1");
  const [fixation, setFixation] = useState("b"), [nAile, setNAile] = useState("30");
  const [appuis, setAppuis] = useState({ gauche: "articulation", droite: "articulation" });
  const changerAppui = (cote, v) => setAppuis(q => ({ ...q, [cote]: v }));
  const refResultats = useRef(null), refDetail = useRef(null);
  const pose = type === "pose";

  const r = useMemo(() => {
    const rail = railMode === "plat"
      ? { mode: "plat", b: nombre(rb), h: nombre(rh) }
      : { mode: "saisie", br: nombre(rbr), bfr: nombre(rbfr), hr: nombre(rhr), Ir: nombre(rIr), masse: nombre(rm) };
    const br = pose ? (railMode === "plat" ? nombre(rb) : nombre(rbr)) : nombre(brS);
    return calculerPontRoulant({
      pont: { Qh: nombre(Qh), Qt: nombre(Qt), Qc: nombre(Qc), l: nombre(l), emin: nombre(emin), a: nombre(a), hc, vh: nombre(vh),
        phi5: nombre(phi5), mu: nombre(mu), entrainement: entr, mw: nombre(mw), systeme, guidage, x: nombre(x), br },
      type, N: nombre(N), L: nombre(L), profil, fy: nombre(fy), Lc: nombre(Lc), gSup: nombre(gSup), rail, fixation, nAile: nombre(nAile), appuis,
    });
  }, [type, Qh, Qt, Qc, l, emin, a, hc, vh, phi5, mu, entr, mw, systeme, guidage, x, brS, N, L, profil, fy, Lc, gSup,
      railMode, rb, rh, rbr, rbfr, rhr, rIr, rm, fixation, nAile, pose, appuis]);

  const X = r.erreur ? [] : r.parSection.map(q => q.x);

  useVue3D("pont", { type, l, N, L, profil: geo(PROFILS_PR.find(p => p.n === profil)) });
  return (
    <section id="pont" className="panel active">
      <div className="card">
        <h2>1. Pont roulant (EN 1991-3)</h2>
        <div className="grid">
          <Choix id="pr-type" label="Type de pont" valeur={type} onChange={setType}
            options={[["pose", "Pont posé (galets sur rail, semelle supérieure)"], ["suspendu", "Pont suspendu (galets sur l'aile inférieure)"]]} />
          <Champ id="pr-qh" label={<>Charge levée nominale Q<sub>h</sub> (kN)</>} valeur={Qh} onChange={setQh} min="0" step="1" />
          <Champ id="pr-qt" label={<>Poids du chariot et du palan Q<sub>t</sub> (kN)</>} valeur={Qt} onChange={setQt} min="0" step="1" />
          <Champ id="pr-qc" label={<>Poids du pont sans chariot Q<sub>c</sub> (kN)</>} valeur={Qc} onChange={setQc} min="0" step="1" />
          <Champ id="pr-l" label="Portée du pont l (m), entre rails" valeur={l} onChange={setl} min="1" step="0.1" />
          <Champ id="pr-emin" label={<>Approche minimale du crochet e<sub>min</sub> (m)</>} valeur={emin} onChange={setEmin} min="0" step="0.05" />
          <Champ id="pr-a" label="Empattement des galets a (m)" valeur={a} onChange={setA} min="0.5" step="0.05"
            aide="Deux galets par rail, entraxe a (galets guidés)." />
          <Choix id="pr-hc" label="Classe de levage" valeur={hc} onChange={setHc}
            options={Object.entries(CLASSES_LEVAGE).map(([k, [b, p]]) => [k, `${k} (β₂ = ${fmt(b, 2)}, φ₂,min = ${fmt(p, 2)})`])} />
          <Champ id="pr-vh" label={<>Vitesse de levage stationnaire v<sub>h</sub> (m/s)</>} valeur={vh} onChange={setVh} min="0" step="0.01" />
          <Champ id="pr-phi5" label="Coefficient dynamique φ5 (entraînements)" valeur={phi5} onChange={setPhi5} min="1" max="3" step="0.1"
            aide="Tableau 2.6 : 1,0 à 1,5 variation progressive ; 1,5 à 2,0 variation brusque ; 3,0 jeu important." />
          <Choix id="pr-mu" label="Coefficient de frottement μ" valeur={mu} onChange={setMu}
            options={[["0.2", "0,2 (acier / acier)"], ["0.5", "0,5 (acier / caoutchouc)"]]} />
          <Choix id="pr-entr" label="Entraînement" valeur={entr} onChange={setEntr}
            options={[["individuel", "Galets moteurs individuels"], ["central", "Entraînement central"]]} />
          {entr === "individuel" && <Champ id="pr-mw" label={<>Nombre de galets moteurs m<sub>w</sub></>} valeur={mw} onChange={setMw} min="1" max="4" step="1" />}
          <Choix id="pr-sys" label="Paires de galets (tableau 2.8)" valeur={systeme} onChange={setSysteme} options={Object.entries(SYSTEMES)} />
          <Choix id="pr-guid" label="Organes de guidage" valeur={guidage} onChange={setGuidage}
            options={[["boudins", "Galets à boudins"], ["galets", "Galets de guidage horizontaux"]]} />
          <Champ id="pr-x" label="Jeu entre rail et guidage x (mm)" valeur={x} onChange={setX} min="0" step="1" />
          {!pose && <Champ id="pr-brs" label="Largeur de roulement b (mm), pour l'usure y" valeur={brS} onChange={setBrS} min="1" step="1" />}
        </div>
      </div>

      <div className="card">
        <h2>2. Poutre de roulement (EN 1993-6)</h2>
        <div className="grid">
          <Champ id="pr-n" label="Nombre de travées égales" valeur={N} onChange={setN} min="1" max="6" step="1" aide="1 = poutre isostatique." />
          <Champ id="pr-L" label="Portée d'une travée L (m)" valeur={L} onChange={setL} min="1" step="0.1" />
          <Choix id="pr-appui-g" label="Extrémité gauche (plan vertical)" valeur={appuis.gauche} onChange={v => changerAppui("gauche", v)}
            options={OPTIONS_APPUI} />
          <Choix id="pr-appui-d" label="Extrémité droite (plan vertical)" valeur={appuis.droite} onChange={v => changerAppui("droite", v)}
            options={OPTIONS_APPUI} aide="Les appuis intermédiaires sont des appuis simples." />
          <Choix id="pr-profil" label="Profilé" valeur={profil} onChange={setProfil} options={PROFILS_PR.map(p => [p.n, p.n])} />
          <Choix id="pr-fy" label="Nuance" valeur={fy} onChange={setFy} options={NUANCES} />
          <Champ id="pr-lc" label={<>Distance entre maintiens latéraux de la semelle L<sub>c</sub> (m)</>} valeur={Lc} onChange={setLc} min="0.1" step="0.1"
            aide="L si la semelle n'est tenue latéralement qu'aux appuis." />
          <Champ id="pr-g" label="Charge permanente supplémentaire (kN/m)" valeur={gSup} onChange={setGSup} min="0" step="0.1"
            aide="Le poids du profilé et du rail est compté automatiquement." />
          {pose && <>
            <Choix id="pr-rail" label="Rail" valeur={railMode} onChange={setRailMode}
              options={[["plat", "Rail plat (fer plat ou carré)"], ["saisie", "Rail profilé (caractéristiques saisies)"]]} />
            {railMode === "plat" ? <>
              <Champ id="pr-rb" label="Largeur du rail plat (mm)" valeur={rb} onChange={setRb} min="10" step="5" />
              <Champ id="pr-rh" label="Hauteur du rail plat (mm)" valeur={rh} onChange={setRh} min="10" step="5"
                aide={<>Usure : hauteur réduite de 25 % pour ℓ<sub>eff</sub> (§5.6.2(2)).</>} />
            </> : <>
              <Champ id="pr-rbr" label={<>Largeur du champignon b<sub>r</sub> (mm)</>} valeur={rbr} onChange={setRbr} min="10" step="1" />
              <Champ id="pr-rbfr" label={<>Largeur du patin b<sub>fr</sub> (mm)</>} valeur={rbfr} onChange={setRbfr} min="10" step="1" />
              <Champ id="pr-rhr" label={<>Hauteur du rail h<sub>r</sub> (mm)</>} valeur={rhr} onChange={setRhr} min="10" step="1" />
              <Champ id="pr-rir" label={<>Inertie du rail usé I<sub>r</sub> (cm⁴)</>} valeur={rIr} onChange={setRIr} min="1" step="1"
                aide="Valeur du fournisseur, réduite pour l'usure (§5.6.2(2))." />
              <Champ id="pr-rm" label="Masse du rail (kg/m)" valeur={rm} onChange={setRm} min="0" step="0.1" />
            </>}
            <Choix id="pr-fix" label="Fixation du rail (tableau 5.1)" valeur={fixation} onChange={setFixation}
              options={[["b", "Rail non solidaire de la semelle (cas b)"], ["c", "Rail sur semelle élastomère ≥ 6 mm (cas c)"]]}
              aide="Rail solidaire (cas a) : le cas b est retenu, côté sécurité." />
          </>}
          {!pose && <Champ id="pr-naile" label="Distance n de l'axe du galet au bord de l'aile (mm)" valeur={nAile} onChange={setNAile} min="1" step="1" />}
        </div>
        {Number.isInteger(nombre(N)) && nombre(N) >= 1 && nombre(N) <= 6 && nombre(L) > 0 && (
          <div id="pr-schema" style={{ marginTop: 12 }}>
            <SchemaRoulement N={nombre(N)} L={nombre(L)} a={Math.min(nombre(a), nombre(L))} appuis={appuis} onAppui={changerAppui} />
          </div>
        )}
      </div>

      <div className="card" ref={refResultats}>
        <h2>3. Résultats</h2>
        <div id="pr-verdict"><Verdict erreur={r.erreur} ok={r.ok} tauxMax={r.tauxMax} /></div>
        <div style={{ overflowX: "auto" }}>
          <table>
            <thead><tr><th>Vérification</th><th>Sollicitation</th><th>Résistance / limite</th><th>Taux</th><th></th></tr></thead>
            <tbody id="pr-res">{!r.erreur && r.verifs.map(v => (
              <LigneVerif key={v.id} nom={<><Indices t={v.nom} /><div className="hint">{v.ref}</div></>} taux={v.taux}
                sol={val(v.sol, v.unite)} res={val(v.res, v.unite)} />
            ))}</tbody>
          </table>
        </div>
        {!r.erreur && (
          <div className="note">
            <strong>Hypothèses :</strong> un seul pont, deux galets par rail, deux poutres de roulement identiques. Chaque poutre est
            vérifiée sous la charge du rail chargé et sous celle du rail peu chargé, avec les efforts horizontaux correspondants
            (groupes 1 et 5 du tableau 2.2, γ<sub>Q</sub> = 1,35). Moments maximaux M<sub>y</sub> et M<sub>z</sub> supposés simultanés
            (côté sécurité). Semelle supposée tenue latéralement à chaque appui.
            {(r.enc[0] || r.enc[1]) && <> Encastrement d'extrémité supposé parfait dans le plan vertical (assemblage rigide à justifier) ;
              dans le plan horizontal les semelles restent articulées aux extrémités.</>}
          </div>
        )}
        <div className="actions">
          <BoutonCopier refResultats={refResultats} refDetail={refDetail} desactive={!!r.erreur} />
        </div>
      </div>

      {!r.erreur && <>
        <div className="card"><h2>Actions du pont roulant</h2><TableauActions r={r} /></div>

        <div className="card"><h2>Enveloppes des efforts (ELU)</h2>
          <Enveloppe titre="Moment vertical (kN·m) : enveloppes maximale et minimale" X={X} N={r.N} L={r.L} unite="kN·m"
            Ymax={r.parSection.map(q => q.Mp)} Ymin={r.parSection.map(q => q.Mn)} />
          <div style={{ marginTop: 10 }}>
            <Enveloppe titre={`Moment latéral de la semelle ${r.pose ? "supérieure" : "inférieure"} (kN·m)`} X={X} N={r.N} L={r.L} unite="kN·m"
              Ymax={r.parSection.map(q => (r.pose ? q.MzSup : q.MzInf))} Ymin={r.parSection.map(q => -(r.pose ? q.MzSup : q.MzInf))} />
          </div>
          <div className="hint" style={{ marginTop: 8 }}>Moment positif vers le haut (fibre inférieure tendue). Le moment latéral change de signe avec le sens des efforts horizontaux.</div>
          <div style={{ overflowX: "auto", marginTop: 12 }}>
            <table>
              <thead><tr><th>Appui</th><th>R<sub>v,Ed</sub> max (kN)</th><th>R<sub>h,Ed</sub> max (kN)</th><th>R<sub>v,k</sub> max (kN)</th>
                {(r.enc[0] || r.enc[1]) && <th>M<sub>Ed</sub> d'encastrement (kN·m)</th>}</tr></thead>
              <tbody>{r.reactions.map(q => (
                <tr key={q.appui}><td>{q.appui + 1}</td><td className="num">{fmt(q.RvEd, 1)}</td><td className="num">{fmt(q.RhEd, 1)}</td><td className="num">{fmt(q.RvK, 1)}</td>
                  {(r.enc[0] || r.enc[1]) && <td className="num">{q.MEd == null ? "—" : fmt(q.MEd, 1)}</td>}</tr>
              ))}</tbody>
            </table>
            <div className="hint">Réactions par poutre de roulement, pour le dimensionnement des consoles et poteaux (R<sub>h</sub> : effort horizontal au niveau du rail ou de l'aile).</div>
          </div>
        </div>
      </>}

      <div className="card"><h2>Détail des calculs</h2>
        <div id="pr-detail" ref={refDetail}>{!r.erreur && <Detail r={r} />}</div>
      </div>

      <div className="note">
        <strong>Non traités :</strong> fatigue (EN 1993-6 §9, à vérifier pour tout pont en service régulier), plusieurs ponts sur
        le même chemin de roulement, charges d'essai, tampons, basculement, vent en service, raidisseurs et voilement de l'âme
        en cisaillement, assemblages et fixations du rail, écart de flèche entre les deux poutres (tableau 7.2 b), galets à
        proximité d'une extrémité ou d'un joint (pont suspendu : tableau 6.2, cas a, c, d).
        <br /><strong>À vérifier :</strong> la méthode de déversement du §6.3.2.3 est écrite pour une poutre isostatique ; elle est
        appliquée ici travée par travée (semelle inférieure comprimée sur appui), avec l'interaction de l'éq. (6.62) de l'EN 1993-1-1
        (k<sub>zz</sub> de l'annexe B, C<sub>mz</sub> = 1). La torsion due à l'excentrement e<sub>y</sub> = 0,25·b<sub>r</sub> des charges
        de galet et au bras h<sub>r</sub> des efforts horizontaux est reprise par un couple de semelles (§5.6.2(4)), sans rigidité de torsion
        de Saint-Venant : méthode prudente. Les organes de guidage sont supposés au droit de la paire de galets avant (e<sub>1</sub> = 0,
        e<sub>2</sub> = a). Pour un pont suspendu, la charge de chaque position de galets est partagée entre deux galets, un de chaque
        côté de l'âme. Tableau 5.2 : à μ = 0,15, c<sub>y1</sub> vaut 0,76 alors que le tableau 5.3 donne 0,6 ; la valeur du tableau 5.2,
        plus défavorable, est retenue. Les données du fabricant du pont (charges de galets, φ, efforts horizontaux) priment sur les
        valeurs calculées ici (EN 1991-3 §2.7.1).
      </div>
    </section>
  );
}
