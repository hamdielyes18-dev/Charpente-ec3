"use client";

// Module Poteau en React. Les calculs sont dans lib/ec3/poteau.js ; ce composant ne fait que la saisie et l'affichage.
import { useMemo, useRef, useState } from "react";
import { useVue3D, geo } from "../../vue3d-donnees.js";
import { SECTIONS as PROFILS, NB_LAMINES, FABRICATIONS, avecFabrication } from "../../../lib/ec3/tubes.js";
import { calculerPoteau, classesSection, longueurFlambement, PIEDS, TETES } from "../../../lib/ec3/poteau.js";
import { ALPHA } from "../../../lib/ec3/commun.js";
import { fmt } from "../../../lib/format.js";
import { Sym, Verdict, LigneVerif, BoutonCopier, Champ, NUANCES } from "../commun/Resultats.js";
import { DiagrammeChi, FormesFlambement, SchemaPoteau } from "./Graphiques.js";
import { ChoixAppui } from "../commun/Appuis.js";

const INDEX_DEFAUT = PROFILS.findIndex(p => p.n === "IPE 200");
const nombre = s => +s;   // même conversion que le script d'origine (champ vide → 0)

function Detail({ r }) {
  const p = r.profil;
  return (
    <div className="formula">
      A = {fmt(p.A, 1)} cm² — I<sub>y</sub> = {fmt(p.Iy, 0)} cm⁴ — I<sub>z</sub> {r.g.catalogue ? "=" : "≈"} {fmt(r.Iz / 1e4, 0)} cm⁴<br />
      i<sub>y</sub> = √(I<sub>y</sub>/A) = {fmt(r.iy, 1)} mm — i<sub>z</sub> = {fmt(r.iz, 1)} mm<br />
      λ<sub>1</sub> = 93,9·ε = {fmt(r.lam1, 1)} (ε = {fmt(r.eps, 3)})<br />
      λ̄<sub>y</sub> = L<sub>cr,y</sub>/(i<sub>y</sub>·λ<sub>1</sub>) = <strong>{fmt(r.lamY, 3)}</strong> → courbe {r.cY} (α = {ALPHA[r.cY]}) → χ<sub>y</sub> = {fmt(r.chiY, 3)}<br />
      λ̄<sub>z</sub> = L<sub>cr,z</sub>/(i<sub>z</sub>·λ<sub>1</sub>) = <strong>{fmt(r.lamZ, 3)}</strong> → courbe {r.cZ} (α = {ALPHA[r.cZ]}) → χ<sub>z</sub> = {fmt(r.chiZ, 3)}<br />
      N<sub>b,Rd</sub> = χ<sub>min</sub>·A·f<sub>y</sub>/γ<sub>M1</sub> = {fmt(r.chi, 3)}·{fmt(p.A, 1)}·10²·{r.fy} = <strong>{fmt(r.NbRd, 1)} kN</strong>
    </div>
  );
}

const kNm = x => fmt(x / 1e6, 1);   // N·mm → kN·m

function DetailInteraction({ r }) {
  const i = r.interaction, s = i.section, lt = i.LT;
  return (
    <div className="formula" style={{ marginTop: 12 }}>
      <strong>Interaction N–M (annexe B, méthode 2)</strong> — section de classe {r.classes.classe} :
      modules {i.plastique ? "plastiques" : "élastiques"}<br />
      W<sub>y</sub> = {fmt(i.Wy / 1e3, 1)} cm³ ; W<sub>z</sub> = {fmt(i.Wz / 1e3, 1)} cm³{i.plastique && !i.tube && " (Wpl,z approché, sans congés)"} ;
      M<sub>y,Rk</sub> = {kNm(i.MyRk)} kN·m ; M<sub>z,Rk</sub> = {kNm(i.MzRk)} kN·m<br />
      M<sub>y,Ed</sub> = {kNm(i.MyEd)} kN·m (ψ<sub>y</sub> = {fmt(i.psiY, 2)}) ; M<sub>z,Ed</sub> = {kNm(i.MzEd)} kN·m (ψ<sub>z</sub> = {fmt(i.psiZ, 2)})<br />
      C<sub>my</sub> = {fmt(i.Cmy, 3)}{i.deplacableY && " (nœuds déplaçables)"} ; C<sub>mz</sub> = {fmt(i.Cmz, 3)}{i.deplacableZ && " (nœuds déplaçables)"} ;
      C<sub>mLT</sub> = {fmt(i.CmLT, 3)} — tableau B.3 : C<sub>m</sub> = 0,6 + 0,4ψ ≥ 0,4<br />
      {i.sensibleDeversement
        ? <>Déversement : L<sub>LT</sub> = {fmt(i.LLT, 2)} m ; C<sub>1</sub> = {fmt(lt.C1, 3)} (formule approchée, à vérifier) ;
            M<sub>cr</sub> = {kNm(lt.Mcr)} kN·m ; λ̄<sub>LT</sub> = {fmt(lt.lam, 3)} — courbe {lt.courbe} → <strong>χ<sub>LT</sub> = {fmt(lt.chi, 3)}</strong><br /></>
        : i.tube
          ? <>Section creuse fermée, non sensible à la déformation de torsion : χ<sub>LT</sub> = 1, tableau B.1 (k<sub>zz</sub> des sections creuses rectangulaires)<br /></>
          : <>Élément non sensible au déversement (maintenu) : χ<sub>LT</sub> = 1, tableau B.1<br /></>}
      n<sub>y</sub> = N<sub>Ed</sub>/(χ<sub>y</sub>·N<sub>Rk</sub>/γ<sub>M1</sub>) = {fmt(i.ny, 3)} ;
      n<sub>z</sub> = N<sub>Ed</sub>/(χ<sub>z</sub>·N<sub>Rk</sub>/γ<sub>M1</sub>) = {fmt(i.nz, 3)}<br />
      k<sub>yy</sub> = {fmt(i.kyy, 3)} ; k<sub>yz</sub> = {fmt(i.kyz, 3)} ; k<sub>zy</sub> = {fmt(i.kzy, 3)}{i.sensibleDeversement && " (tableau B.2)"} ; k<sub>zz</sub> = {fmt(i.kzz, 3)}<br />
      (6.61) : n<sub>y</sub> + k<sub>yy</sub>·M<sub>y,Ed</sub>/(χ<sub>LT</sub>·M<sub>y,Rk</sub>/γ<sub>M1</sub>) + k<sub>yz</sub>·M<sub>z,Ed</sub>/(M<sub>z,Rk</sub>/γ<sub>M1</sub>)
      = {fmt(i.ny, 3)} + {fmt(i.kyy, 3)}·{fmt(i.termeMy, 3)} + {fmt(i.kyz, 3)}·{fmt(i.termeMz, 3)} = <strong>{fmt(i.eq661, 3)}</strong><br />
      (6.62) : n<sub>z</sub> + k<sub>zy</sub>·M<sub>y,Ed</sub>/(χ<sub>LT</sub>·M<sub>y,Rk</sub>/γ<sub>M1</sub>) + k<sub>zz</sub>·M<sub>z,Ed</sub>/(M<sub>z,Rk</sub>/γ<sub>M1</sub>)
      = {fmt(i.nz, 3)} + {fmt(i.kzy, 3)}·{fmt(i.termeMy, 3)} + {fmt(i.kzz, 3)}·{fmt(i.termeMz, 3)} = <strong>{fmt(i.eq662, 3)}</strong><br />
      {s.methode === "plastique"
        ? <>Section (§6.2.9.1{i.tube && (r.profil.forme === "rond" ? <>, tube rond : M<sub>N</sub> = M<sub>pl</sub>·(1 − n), prudent</> : ", éq. 6.39 et 6.40")}) : n = {fmt(s.n, 3)} ;{s.a !== null && <> a = {fmt(s.a, 3)} ;</>} M<sub>N,y,Rd</sub> = {kNm(s.MNy)} kN·m ; M<sub>N,z,Rd</sub> = {kNm(s.MNz)} kN·m ;
            (M<sub>y</sub>/M<sub>N,y</sub>)<sup>{fmt(s.alpha, 2)}</sup> + (M<sub>z</sub>/M<sub>N,z</sub>)<sup>{fmt(s.beta, 2)}</sup> = <strong>{fmt(s.taux, 3)}</strong></>
        : <>Section (§6.2.9.2) : σ = N/A + M<sub>y</sub>/W<sub>el,y</sub> + M<sub>z</sub>/W<sub>el,z</sub> = <strong>{fmt(s.sigma, 1)} MPa</strong> ≤ f<sub>y</sub>/γ<sub>M0</sub> = {r.fy} MPa</>}
    </div>
  );
}

function ClassesSection({ c, upn, tube }) {
  const ligne = (nom, e) => (
    <tr>
      <td>{nom}</td>
      <td className="num">{fmt(e.rapport, 1)}</td>
      <td className="num">{e.limites.map(l => fmt(l, 1)).join(" / ")}</td>
      <td className="num"><strong>{e.classe}</strong></td>
    </tr>
  );
  const ok = c.classe <= 3;
  return (
    <>
      <div style={{ overflowX: "auto" }}>
        <table>
          <thead><tr><th>Élément</th><th>Rapport c/t</th><th>Limites classe 1 / 2 / 3</th><th>Classe</th></tr></thead>
          <tbody>
            {tube ? (c.rond ? ligne("Paroi du tube rond (D/t, limites 50ε², 70ε², 90ε²)", c.semelle)
              : <>{ligne("Paroi b (c = b − 3t)", c.semelle)}{ligne("Paroi h (c = h − 3t)", c.ame)}</>)
              : <>{ligne(upn ? "Semelle (console, c = b − tw − r)" : "Semelle (console)", c.semelle)}
                {ligne("Âme (compression)", c.ame)}</>}
          </tbody>
        </table>
      </div>
      <div className={`verdict ${ok ? "ok" : "ko"}`} style={{ marginTop: 12 }}>
        <span>{ok ? "✔" : "✖"}</span>
        <div>Classe de la section : {c.classe}
          <small>{ok
            ? "La section ne voile pas localement avant d'atteindre sa résistance élastique : le calcul de flambement ci-dessus est valable."
            : "Classe 4 : voilement local à traiter avec les largeurs efficaces (EN 1993-1-5), non calculé ici."}</small>
        </div>
      </div>
      <div className="hint">
        Calcul fait avec ε = √(235/f<sub>y</sub>) = {fmt(c.eps, 3)}. Limites tirées du tableau 5.2 de l'EN 1993-1-1 pour une section comprimée.
      </div>
    </>
  );
}

export default function ModulePoteau() {
  const [profil, setProfil] = useState(String(INDEX_DEFAUT));
  const [fy, setFy] = useState("275");
  const [fab, setFab] = useState("froid");
  const [N, setN] = useState("600");
  const [Ly, setLy] = useState("4");
  const [Lz, setLz] = useState("4");
  const [MyT, setMyT] = useState("0"), [MyP, setMyP] = useState("0");
  const [MzT, setMzT] = useState("0"), [MzP, setMzP] = useState("0");
  const [LLT, setLLT] = useState("");
  const [sensible, setSensible] = useState(true);
  const [depY, setDepY] = useState(false), [depZ, setDepZ] = useState(false);
  // Longueurs de flambement : déduites des appuis (L_cr = K·L) ou saisies
  const [mode, setMode] = useState("appuis");
  const [H, setH] = useState("4");
  const [memes, setMemes] = useState(true);
  const [appuis, setAppuis] = useState({ y: { pied: "articule", tete: "articulee" }, z: { pied: "articule", tete: "articulee" } });
  const changerAppui = (plan, ext, val) => setAppuis(a => memes
    ? { y: { ...a.y, [ext]: val }, z: { ...a.y, [ext]: val } }
    : { ...a, [plan]: { ...a[plan], [ext]: val } });
  const basculerMemes = v => { setMemes(v); if (v) setAppuis(a => ({ y: a.y, z: { ...a.y } })); };
  const refResultats = useRef(null), refDetail = useRef(null);

  const parAppuis = mode === "appuis";
  const kY = longueurFlambement(appuis.y.pied, appuis.y.tete), kZ = longueurFlambement(appuis.z.pied, appuis.z.tete);
  const erreurAppuis = parAppuis ? (kY.erreur || kZ.erreur) : null;
  const LcrY = parAppuis ? (kY.K ?? 0) * nombre(H) : nombre(Ly);
  const LcrZ = parAppuis ? (kZ.K ?? 0) * nombre(H) : nombre(Lz);
  const dY = parAppuis ? !!kY.deplacable : depY, dZ = parAppuis ? !!kZ.deplacable : depZ;
  const conditions = parAppuis && !erreurAppuis ? { y: { ...appuis.y, K: kY.K }, z: { ...appuis.z, K: kZ.K } } : null;

  const p = useMemo(() => avecFabrication(PROFILS[+profil], fab), [profil, fab]);
  const tube = p?.t === "TUBE";
  const r = useMemo(() => erreurAppuis ? { erreur: erreurAppuis } : calculerPoteau({
    profil: p, fy: nombre(fy), N: nombre(N), Lcry: LcrY, Lcrz: LcrZ,
    moments: {
      MyTete: nombre(MyT), MyPied: nombre(MyP), MzTete: nombre(MzT), MzPied: nombre(MzP),
      LLT: nombre(LLT) || LcrZ, sensibleDeversement: sensible, deplacableY: dY, deplacableZ: dZ,
    },
  }), [erreurAppuis, p, fy, N, LcrY, LcrZ, MyT, MyP, MzT, MzP, LLT, sensible, dY, dZ]);
  const classes = useMemo(() => classesSection(p, nombre(fy)), [p, fy]);

  const fmtN = x => fmt(x, 0);
  const i = r.interaction;
  const cellules = v => {
    if (v.cle === "section-nm") return i.section.methode === "plastique"
      ? [<>M<sub>y</sub> = {kNm(i.MyEd)} ; M<sub>z</sub> = {kNm(i.MzEd)} kN·m</>, <>M<sub>N,y,Rd</sub> = {kNm(i.section.MNy)} kN·m</>]
      : [<>σ = {fmt(i.section.sigma, 1)} MPa</>, <>f<sub>y</sub>/γ<sub>M0</sub> = {r.fy} MPa</>];
    if (v.cle === "eq661") return [<>k<sub>yy</sub> = {fmt(i.kyy, 3)} ; k<sub>yz</sub> = {fmt(i.kyz, 3)}</>, <>χ<sub>LT</sub> = {fmt(i.LT.chi, 3)}</>];
    if (v.cle === "eq662") return [<>k<sub>zy</sub> = {fmt(i.kzy, 3)} ; k<sub>zz</sub> = {fmt(i.kzz, 3)}</>, <>χ<sub>z</sub> = {fmt(r.chiZ, 3)}</>];
    return [<>N<sub>Ed</sub> = {fmtN(r.N)} kN</>,
      v.chi !== undefined ? <><Sym s={v.symR} /> = {fmt(v.chi, 3)}</> : <><Sym s={v.symR} /> = {fmtN(v.res)} kN</>];
  };
  const lignes = r.erreur ? [] : r.verifs.map(v => {
    const [sol, res] = cellules(v);
    return <LigneVerif key={v.cle} nom={v.nom} taux={v.taux} sol={sol} res={res} />;
  });

  useVue3D("poteau", { profil: geo(p), H: parAppuis ? H : Math.max(LcrY, LcrZ) || H, Ly: LcrY, Lz: LcrZ });
  return (
    <section id="poteau" className="panel active">
      <div className="card">
        <h2>1. Profilé, matériau, efforts</h2>
        <div className="grid">
          <div>
            <label htmlFor="t-profil">Profilé</label>
            <select id="t-profil" value={profil} onChange={e => setProfil(e.target.value)}>
              <optgroup label="Profilés laminés">{PROFILS.slice(0, NB_LAMINES).map((q, i) => <option key={q.n} value={i}>{q.n}</option>)}</optgroup>
              <optgroup label="Tubes standard (acier)">{PROFILS.slice(NB_LAMINES).map((q, i) => <option key={q.n} value={NB_LAMINES + i}>{q.n}</option>)}</optgroup>
            </select>
          </div>
          {tube && (
            <div>
              <label htmlFor="t-fab">Fabrication du tube</label>
              <select id="t-fab" value={fab} onChange={e => setFab(e.target.value)}>
                {Object.entries(FABRICATIONS).map(([v, n]) => <option key={v} value={v}>{n}</option>)}
              </select>
            </div>
          )}
          <div>
            <label htmlFor="t-nuance">Nuance d'acier</label>
            <select id="t-nuance" value={fy} onChange={e => setFy(e.target.value)}>
              {NUANCES.map(([v, n]) => <option key={v} value={v}>{n}</option>)}
            </select>
          </div>
          <Champ id="t-N" label={<>Effort normal de compression N<sub>Ed</sub> (kN)</>} valeur={N} onChange={setN} min="0" step="10" />
          <div>
            <label htmlFor="t-mode">Longueurs de flambement</label>
            <select id="t-mode" value={mode} onChange={e => setMode(e.target.value)}>
              <option value="appuis">Déduites des appuis (Lcr = K·L)</option>
              <option value="saisie">Saisies (cas particuliers, portiques)</option>
            </select>
          </div>
          {parAppuis ? (
            <>
              <Champ id="t-H" label="Hauteur du poteau L (m)" valeur={H} onChange={setH} min="0.5" step="0.1" />
              <ChoixAppui id="t-pied-y" label={memes ? "Pied (deux plans)" : "Pied, flambement autour de y-y"} valeur={appuis.y.pied}
                onChange={v => changerAppui("y", "pied", v)} options={PIEDS} />
              <ChoixAppui id="t-tete-y" label={memes ? "Tête (deux plans)" : "Tête, flambement autour de y-y"} valeur={appuis.y.tete}
                onChange={v => changerAppui("y", "tete", v)} options={TETES} />
              {!memes && (
                <>
                  <ChoixAppui id="t-pied-z" label="Pied, flambement autour de z-z" valeur={appuis.z.pied}
                    onChange={v => changerAppui("z", "pied", v)} options={PIEDS} />
                  <ChoixAppui id="t-tete-z" label="Tête, flambement autour de z-z" valeur={appuis.z.tete}
                    onChange={v => changerAppui("z", "tete", v)} options={TETES} />
                </>
              )}
            </>
          ) : (
            <>
              <Champ id="t-Ly" label={<>Longueur de flambement L<sub>cr,y</sub> (m)</>} valeur={Ly} onChange={setLy} min="0.5" step="0.1" />
              <Champ id="t-Lz" label={<>Longueur de flambement L<sub>cr,z</sub> (m)</>} valeur={Lz} onChange={setLz} min="0.5" step="0.1" />
            </>
          )}
        </div>
        {parAppuis && (
          <div style={{ display: "flex", gap: 18, flexWrap: "wrap", marginTop: 12, fontSize: ".88rem" }}>
            <label className="case"><input id="t-memes" type="checkbox" checked={memes} onChange={e => basculerMemes(e.target.checked)} /> <span>Mêmes appuis dans les deux plans de flambement</span></label>
          </div>
        )}
        {parAppuis && !erreurAppuis && (
          <div className="hint" style={{ marginTop: 10 }}>
            K<sub>y</sub> = {fmt(kY.K, kY.K === 0.699 ? 3 : 1)} → L<sub>cr,y</sub> = {fmt(LcrY, 2)} m ;
            K<sub>z</sub> = {fmt(kZ.K, kZ.K === 0.699 ? 3 : 1)} → L<sub>cr,z</sub> = {fmt(LcrZ, 2)} m
            {(dY || dZ) && <> — nœuds déplaçables ({[dY && "y", dZ && "z"].filter(Boolean).join(" et ")}) : C<sub>m</sub> = 0,9</>}.
            Valeurs théoriques d'Euler (encastrements parfaits) : un encastrement réel est souple, prendre plutôt 0,85 au lieu de 0,7,
            0,65 au lieu de 0,5 et 2,1 au lieu de 2 si la rigidité n'est pas justifiée (mode « Saisies »).
          </div>
        )}
        <div className="hint" style={{ marginTop: 10 }}>
          {tube
            ? <>Courbes de flambement EC3 Tab. 6.2 pour sections creuses : courbe a si le tube est fini à chaud (EN 10210), courbe c s'il est formé à froid (EN 10219).
                Fabrication des tubes à confirmer avec le fournisseur (formés à froid retenu par défaut, côté sécurité).</>
            : <>Courbes de flambement EC3 Tab. 6.2 pour profilés I laminés : h/b &gt; 1,2 et t<sub>f</sub> ≤ 40 mm → axe y-y courbe a, axe z-z courbe b.</>}
        </div>
      </div>

      <div className="card">
        <h2>Moments et maintiens (interaction N–M)</h2>
        <div className="grid">
          <Champ id="t-MyT" label={<>M<sub>y,Ed</sub> en tête (kN·m)</>} valeur={MyT} onChange={setMyT} step="5" />
          <Champ id="t-MyP" label={<>M<sub>y,Ed</sub> en pied (kN·m)</>} valeur={MyP} onChange={setMyP} step="5" />
          <Champ id="t-MzT" label={<>M<sub>z,Ed</sub> en tête (kN·m)</>} valeur={MzT} onChange={setMzT} step="1" />
          <Champ id="t-MzP" label={<>M<sub>z,Ed</sub> en pied (kN·m)</>} valeur={MzP} onChange={setMzP} step="1" />
          <Champ id="t-LLT" label={<>Longueur entre maintiens au déversement L<sub>LT</sub> (m)</>} valeur={LLT} onChange={setLLT}
            min="0.5" step="0.1" placeholder={`= Lcr,z (${fmt(LcrZ, 2)} m)`} aide="Vide : égale à Lcr,z." />
        </div>
        <div style={{ display: "flex", gap: 18, flexWrap: "wrap", marginTop: 12, fontSize: ".88rem" }}>
          {tube
            ? <span className="hint">Tube (section fermée) : pas de déversement, tableau B.1.</span>
            : <label className="case"><input type="checkbox" checked={sensible} onChange={e => setSensible(e.target.checked)} /> <span>Poteau sensible au déversement (tableau B.2)</span></label>}
          {!parAppuis && (
            <>
              <label className="case"><input type="checkbox" checked={depY} onChange={e => setDepY(e.target.checked)} /> <span>Nœuds déplaçables selon y (C<sub>my</sub> = 0,9)</span></label>
              <label className="case"><input type="checkbox" checked={depZ} onChange={e => setDepZ(e.target.checked)} /> <span>Nœuds déplaçables selon z (C<sub>mz</sub> = 0,9)</span></label>
            </>
          )}
        </div>
        <div className="hint" style={{ marginTop: 10 }}>
          Moments d'extrémité, diagramme linéaire entre tête et pied, sans charge transversale en travée.
          Mêmes signes en tête et en pied : courbure simple (moment uniforme si égaux) ; signes opposés : courbure double.
          Tous les moments à 0 : compression centrée seule.
        </div>
      </div>

      <div className="card" ref={refResultats}>
        <h2>2. Résultats</h2>
        <div id="t-verdict">
          <Verdict erreur={r.erreur} ok={r.ok} tauxMax={r.tauxMax}
            message={r.classe4 ? "Vérification non satisfaite : section de classe 4 (voir voilement local)" : undefined} />
        </div>
        <div style={{ overflowX: "auto" }}>
          <table>
            <thead><tr><th>Vérification</th><th>Sollicitation</th><th>Résistance</th><th>Taux</th><th></th></tr></thead>
            <tbody id="t-res">{lignes}</tbody>
          </table>
        </div>
        <div id="t-notes">
          {!r.erreur && (
            <div className="note">
              <strong>Hypothèses :</strong> classe de section du tableau 5.2 en compression pure (côté sécurité en flexion composée).{" "}
              {r.avecMoments && !r.classe4
                ? <>Interaction N–M selon l'annexe B (méthode 2) de l'EN 1993-1-1 : choix de la méthode à confirmer avec l'annexe nationale.
                    {" "}{tube
                      ? <>Tube : caractéristiques calculées à partir des dimensions (angles arrondis EN 10219-2), pas de déversement (section fermée),
                          k<sub>zz</sub> des sections creuses du tableau B.1, de même forme que k<sub>yy</sub> (symétrie de révolution pour les tubes ronds). </>
                      : <>C<sub>1</sub> des valeurs tabulées NCCI SN003 (diagramme linéaire, k = 1 ; hors EN 1993-1-1, à confirmer) ; W<sub>pl,z</sub> approché. </>}Section : moments maximaux supposés simultanés.
                    Effort tranchant et charges transversales en travée non pris en compte.</>
                : <>Compression centrée seule (aucun moment saisi).</>}
              {" "}{parAppuis
                ? <>Longueurs de flambement d'Euler pour une barre isolée aux appuis parfaits (K<sub>y</sub> = {fmt(kY.K, kY.K === 0.699 ? 3 : 1)},
                    K<sub>z</sub> = {fmt(kZ.K, kZ.K === 0.699 ? 3 : 1)}) : à vérifier si le poteau fait partie d'un portique (rigidité réelle des
                    encastrements et des poutres).</>
                : <>Longueurs de flambement saisies par l'utilisateur.</>}
              {r.classe4 && <> <strong>Section de classe 4 : les résistances ci-dessus, calculées avec la section brute, ne sont pas valables.</strong></>}
            </div>
          )}
        </div>
        <div className="actions"><BoutonCopier refResultats={refResultats} refDetail={refDetail} desactive={!!r.erreur} /></div>
      </div>

      <div className="card"><h2>Détail des calculs</h2>
        <div id="t-detail" ref={refDetail}>{!r.erreur && <><Detail r={r} />{i && !i.erreur && <DetailInteraction r={r} />}</>}</div>
      </div>

      <div className="card"><h2>Schéma des appuis, des charges et des longueurs de flambement</h2>
        <div id="t-schema">
          <SchemaPoteau N={nombre(N)} Ly={LcrY} Lz={LcrZ} H={nombre(H)}
            conditions={parAppuis ? { y: { ...appuis.y, K: kY.K ?? NaN }, z: { ...appuis.z, K: kZ.K ?? NaN } } : null}
            onAppui={parAppuis ? changerAppui : undefined}
            moments={r.avecMoments ? { MyT: nombre(MyT), MyP: nombre(MyP), MzT: nombre(MzT), MzP: nombre(MzP) } : null} />
        </div>
      </div>

      {!r.erreur && (
        <>
          <div className="card"><h2>Flambement : courbes de réduction et formes</h2>
            <div id="t-diagChi"><DiagrammeChi lamY={r.lamY} lamZ={r.lamZ} chiY={r.chiY} chiZ={r.chiZ} cY={r.cY} cZ={r.cZ} /></div>
            <div id="t-diagForme" style={{ marginTop: 10 }}><FormesFlambement Ly={r.Ly} Lz={r.Lz} conditions={conditions} /></div>
            <div className="hint" style={{ marginTop: 8 }}>
              Les points marquent (λ̄, χ) pour chaque axe. Plus le point est bas sur la courbe, plus la réduction de résistance est forte.
              Les formes de flambement sont schématiques (demi-sinusoïde), elles ne sont pas un calcul modal.
            </div>
          </div>
        </>
      )}

      <div className="card"><h2>Voilement local (classes de section)</h2>
        <div id="t-voil"><ClassesSection c={classes} upn={p.t === "UPN"} tube={p.t === "TUBE"} /></div>
      </div>
    </section>
  );
}
