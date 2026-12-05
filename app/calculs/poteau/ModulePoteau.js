"use client";

// Module Poteau en React. Les calculs sont dans lib/ec3/poteau.js ; ce composant ne fait que la saisie et l'affichage.
import { useMemo, useRef, useState } from "react";
import { PROFILS } from "../../../lib/ec3/profils.js";
import { calculerPoteau, classesSection } from "../../../lib/ec3/poteau.js";
import { ALPHA } from "../../../lib/ec3/commun.js";
import { fmt } from "../../../lib/format.js";
import { Sym, Verdict, LigneVerif, BoutonCopier, Champ, NUANCES } from "../commun/Resultats.js";
import { DiagrammeChi, FormesFlambement, SchemaPoteau } from "./Graphiques.js";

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

function ClassesSection({ c, upn }) {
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
            {ligne(upn ? "Semelle (console, c = b − tw − r)" : "Semelle (console)", c.semelle)}
            {ligne("Âme (compression)", c.ame)}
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
  const [N, setN] = useState("600");
  const [Ly, setLy] = useState("4");
  const [Lz, setLz] = useState("4");
  const refResultats = useRef(null), refDetail = useRef(null);

  const p = PROFILS[+profil];
  const r = useMemo(() => calculerPoteau({
    profil: p, fy: nombre(fy), N: nombre(N), Lcry: nombre(Ly), Lcrz: nombre(Lz),
  }), [p, fy, N, Ly, Lz]);
  const classes = useMemo(() => classesSection(p, nombre(fy)), [p, fy]);

  const fmtN = x => fmt(x, 0);
  const lignes = r.erreur ? [] : r.verifs.map(v => (
    <LigneVerif key={v.cle} nom={v.nom} taux={v.taux}
      sol={<>N<sub>Ed</sub> = {fmtN(r.N)} kN</>}
      res={v.chi !== undefined ? <><Sym s={v.symR} /> = {fmt(v.chi, 3)}</> : <><Sym s={v.symR} /> = {fmtN(v.res)} kN</>} />
  ));

  return (
    <section id="poteau" className="panel active">
      <div className="card">
        <h2>1. Profilé, matériau, efforts</h2>
        <div className="grid">
          <div>
            <label htmlFor="t-profil">Profilé</label>
            <select id="t-profil" value={profil} onChange={e => setProfil(e.target.value)}>
              {PROFILS.map((q, i) => <option key={q.n} value={i}>{q.n}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="t-nuance">Nuance d'acier</label>
            <select id="t-nuance" value={fy} onChange={e => setFy(e.target.value)}>
              {NUANCES.map(([v, n]) => <option key={v} value={v}>{n}</option>)}
            </select>
          </div>
          <Champ id="t-N" label={<>Effort normal de compression N<sub>Ed</sub> (kN)</>} valeur={N} onChange={setN} min="0" step="10" />
          <Champ id="t-Ly" label={<>Longueur de flambement L<sub>cr,y</sub> (m)</>} valeur={Ly} onChange={setLy} min="0.5" step="0.1" />
          <Champ id="t-Lz" label={<>Longueur de flambement L<sub>cr,z</sub> (m)</>} valeur={Lz} onChange={setLz} min="0.5" step="0.1" />
        </div>
        <div className="hint" style={{ marginTop: 10 }}>
          Courbes de flambement EC3 Tab. 6.2 pour profilés I laminés : h/b &gt; 1,2 et t<sub>f</sub> ≤ 40 mm → axe y-y courbe a, axe z-z courbe b.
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
              <strong>Hypothèses :</strong> section de classe 1, 2 ou 3 supposée, compression pure seulement.{" "}
              <strong>L'interaction flexion + compression (N–M, EC3 §6.3.3) n'est pas calculée</strong> : un poteau soumis à des moments doit être vérifié séparément.
              {r.classe4 && <> <strong>Section de classe 4 : les résistances ci-dessus, calculées avec la section brute, ne sont pas valables.</strong></>}
            </div>
          )}
        </div>
        <div className="actions"><BoutonCopier refResultats={refResultats} refDetail={refDetail} desactive={!!r.erreur} /></div>
      </div>

      <div className="card"><h2>Détail des calculs</h2>
        <div id="t-detail" ref={refDetail}>{!r.erreur && <Detail r={r} />}</div>
      </div>

      {!r.erreur && (
        <>
          <div className="card"><h2>Schéma des charges et longueurs de flambement</h2>
            <div id="t-schema"><SchemaPoteau N={r.N} Ly={r.Ly} Lz={r.Lz} /></div>
          </div>
          <div className="card"><h2>Flambement : courbes de réduction et formes</h2>
            <div id="t-diagChi"><DiagrammeChi lamY={r.lamY} lamZ={r.lamZ} chiY={r.chiY} chiZ={r.chiZ} cY={r.cY} cZ={r.cZ} /></div>
            <div id="t-diagForme" style={{ marginTop: 10 }}><FormesFlambement Ly={r.Ly} Lz={r.Lz} /></div>
            <div className="hint" style={{ marginTop: 8 }}>
              Les points marquent (λ̄, χ) pour chaque axe. Plus le point est bas sur la courbe, plus la réduction de résistance est forte.
              Les formes de flambement sont schématiques (demi-sinusoïde), elles ne sont pas un calcul modal.
            </div>
          </div>
        </>
      )}

      <div className="card"><h2>Voilement local (classes de section)</h2>
        <div id="t-voil"><ClassesSection c={classes} upn={p.t === "UPN"} /></div>
      </div>
    </section>
  );
}
