"use client";

// Catalogue des profilés standard. Données et calcul des caractéristiques dans lib/ec3/profilsATM.js.
import { useMemo, useState } from "react";
import { useVue3D } from "../../vue3d-donnees.js";
import { PROFILS_ATM, FAMILLES_ATM, classeCompression } from "../../../lib/ec3/profilsATM.js";
import { fmt } from "../../../lib/format.js";
import { NUANCES } from "../commun/Resultats.js";
import { Choix } from "../../beton/commun/Outils.js";

const cm = (x, k, d = 2) => (x === null || x === undefined ? "—" : fmt(x / k, d));

export default function ModuleProfilsATM() {
  const [fam, setFam] = useState("carre"), [mat, setMat] = useState("tous"), [fy, setFy] = useState("235");
  const liste = useMemo(() => PROFILS_ATM.filter(p => p.famille === fam && (mat === "tous" || p.matiere === mat)), [fam, mat]);
  const corniere = fam === "corniere";

  useVue3D("profils", { fam });
  return (
    <section id="profils" className="panel active">
      <div className="card">
        <h2>Profilés standard</h2>
        <div className="grid">
          <Choix id="pf-fam" label="Famille" valeur={fam} onChange={setFam} options={Object.entries(FAMILLES_ATM)} />
          <Choix id="pf-mat" label="Matière" valeur={mat} onChange={setMat} options={[["tous", "Toutes"], ["Acier", "Acier"], ["Inox", "Inox"]]} />
          <Choix id="pf-fy" label="Nuance (pour la classe de section)" valeur={fy} onChange={setFy} options={NUANCES} />
        </div>
        <div style={{ overflowX: "auto" }}>
          <table id="pf-table">
            <thead><tr>
              <th>Désignation</th><th>Matière</th><th>Barre (m)</th><th>Masse (kg/m)</th><th>Masse d'une barre (kg)</th><th>A (cm²)</th>
              <th>I<sub>y</sub> (cm⁴)</th><th>{corniere ? <>I<sub>v</sub> (cm⁴)</> : <>I<sub>z</sub> (cm⁴)</>}</th>
              <th>W<sub>el,y</sub> (cm³)</th><th>W<sub>pl,y</sub> (cm³)</th><th>{corniere ? <>i<sub>v</sub> (mm)</> : <>i<sub>y</sub> (mm)</>}</th>
              {corniere && <th>e (mm)</th>}<th>Classe (compression)</th>
            </tr></thead>
            <tbody>{liste.map(p => {
              const cl = p.matiere === "Acier" ? classeCompression(p, +fy) : null;
              return (
                <tr key={p.n}>
                  <td><strong>{p.n}</strong></td><td>{p.matiere}</td><td className="num">{fmt(p.L / 1000, 0)}</td>
                  <td className="num">{fmt(p.m, 2)}</td><td className="num">{fmt(p.masseBarre, 1)}</td><td className="num">{cm(p.A, 100)}</td>
                  <td className="num">{cm(p.Iy, 1e4)}</td><td className="num">{cm(corniere ? p.Iv : p.Iz, 1e4)}</td>
                  <td className="num">{cm(p.Wely, 1e3)}</td><td className="num">{cm(p.Wply, 1e3)}</td>
                  <td className="num">{fmt(corniere ? p.iv : p.i, 1)}</td>
                  {corniere && <td className="num">{fmt(p.e, 1)}</td>}
                  <td className="num">{cl === null ? "—" : cl === 3 && corniere ? "3 (ou mieux)" : cl}</td>
                </tr>
              );
            })}</tbody>
          </table>
        </div>
      </div>
      <div className="note">
        <strong>Origine et à vérifier :</strong> liste, longueurs de barre et matières issues du fichier
        de profilés standard (version 7). Les caractéristiques sont calculées ici à partir des dimensions :
        <ul>
          <li>tubes carrés et rectangulaires : angles arrondis des tubes formés à froid (EN 10219-2) ;</li>
          <li>cornières : congés de l'EN 10056-1.</li>
        </ul>
        Elles retrouvent les catalogues à l'arrondi près (par exemple □ 100 × 100 × 4 : A = 14,95 cm², I = 226 cm⁴). Nuance des
        tubes (S235 ou S355, EN 10219 ou EN 10210) et nuance de l'inox (1.4301, 1.4404…) à confirmer avec le fournisseur.
        L'inox relève de l'EN 1993-1-4 : il n'est pas utilisé dans les vérifications. La classe des cornières est donnée pour la
        compression (classe 3 au mieux, tableau 5.2).
      </div>
    </section>
  );
}
