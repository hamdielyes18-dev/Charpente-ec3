"use client";

// Module Eaux pluviales en React. Les calculs sont dans lib/ec3/pluvial.js ; ce composant ne fait que la saisie et l'affichage.
import { useMemo, useState } from "react";
import { useVue3D } from "../../vue3d-donnees.js";
import { calculerGouttiere, calculerDescente, FORMES, CAS_DESCENTE } from "../../../lib/ec3/pluvial.js";
import { fmt } from "../../../lib/format.js";
import { Champ } from "../../calculs/commun/Resultats.js";

const nombre = s => +s;                                         // même conversion que le script d'origine (champ vide → 0)
const facultatif = s => (s.trim() === "" ? null : +s);         // champ facultatif : vide → pas de vérification
const nb = x => Number.isInteger(x) ? fmt(x, 0) : fmt(x, 2).replace(/0$/, "");   // 1 ; 1,1 ; 1,25

const Erreur = ({ msg }) => <div className="verdict ko"><span>✖</span><div>{msg}</div></div>;
const Verdict = ({ ok, titre, detail }) => (
  <div className={`verdict ${ok ? "ok" : "ko"}`}><span>{ok ? "✔" : "✖"}</span><div>{titre}<small>{detail}</small></div></div>
);
const Tableau = ({ lignes }) => (
  <div style={{ overflowX: "auto" }}>
    <table>
      <thead><tr><th>Donnée</th><th>Valeur</th></tr></thead>
      <tbody>{lignes.filter(Boolean).map(([nom, val, gras]) => (
        <tr key={nom}>
          <td>{gras ? <strong>{nom}</strong> : nom}</td>
          <td className="num">{gras ? <strong>{val}</strong> : val}</td>
        </tr>
      ))}</tbody>
    </table>
  </div>
);

function ResultatGouttiere({ r }) {
  if (r.erreur) return <Erreur msg={r.erreur} />;
  return (
    <>
      {r.verif
        ? <Verdict ok={r.verif.ok} titre={`Section proposée ${fmt(r.verif.sprop, 0)} cm² : ${r.verif.ok ? "suffisante" : "insuffisante"}`}
            detail={`Section requise ${fmt(r.requise, 0)} cm² par gouttière.`} />
        : <Verdict ok titre={`Section requise : ${fmt(r.requise, 0)} cm² par gouttière`}
            detail={`Forme ${r.libForme}, pente retenue ${r.pRet} mm/m, ${r.ng} gouttière(s), surface équivalente ${fmt(r.Seff, 0)} m² par gouttière.`} />}
      <Tableau lignes={[
        ["Surface équivalente par gouttière", `${fmt(r.Seff, 1)} m²`],
        ["Ligne du tableau 1 retenue", `${r.sRet} m²`],
        ["Colonne de pente retenue", `${r.pRet} mm/m`],
        ["Section de base (demi-circulaire)", `${r.base} cm²`],
        ["Majoration de forme × coefficient de sécurité", `× ${nb(r.forme)} × ${nb(r.cs)}`],
        ["Section requise par gouttière", `${fmt(r.requise, 0)} cm²`, true],
        r.verif && ["Section proposée", `${fmt(r.verif.sprop, 0)} cm²`],
      ]} />
      <div className="hint" style={{ marginTop: 8 }}>
        Le coefficient de sécurité majore la surface équivalente (choix de la ligne) ; la majoration de forme s'applique à la section lue.
      </div>
      {r.horsTableauPente && (
        <div className="note">
          <strong>Pente hors tableau :</strong> le tableau 1 commence à 1 mm/m. Pour une pente de {nb(r.pente)} mm/m, la colonne 1 mm/m
          est retenue, ce qui sous-estime la section requise. Augmenter la pente ou dimensionner par la formule de Bazin.
        </div>
      )}
    </>
  );
}

function ResultatDescente({ r }) {
  if (r.erreur) return <Erreur msg={r.erreur} />;
  return (
    <>
      {r.verif
        ? <Verdict ok={r.verif.ok} titre={`Diamètre proposé ${nb(r.verif.dprop)} mm : ${r.verif.ok ? "suffisant" : "insuffisant"}`}
            detail={`Diamètre minimal requis : ${r.diametre} mm.`} />
        : <Verdict ok titre={`Diamètre intérieur retenu : ${r.diametre} mm`}
            detail={`${r.cas} — ${r.nd} descente(s), surface équivalente ${fmt(r.Seff, 0)} m² par descente.`} />}
      <Tableau lignes={[
        ["Surface équivalente par descente", `${fmt(r.Seff, 1)} m²`],
        ["Capacité du diamètre retenu", `${r.imposeParDmin ? "≥ " : ""}${r.capacite} m²`],
        ["Section intérieure du tuyau", `${fmt(r.section, 1)} cm²`],
        ["Diamètre intérieur retenu", `${r.diametre} mm`, true],
        r.verif && ["Diamètre proposé", `${nb(r.verif.dprop)} mm`],
      ]} />
      {r.imposeParDmin && (
        <div className="hint" style={{ marginTop: 8 }}>
          Le tableau donne {r.dTableau * 10} mm ; le diamètre minimal saisi ({nb(r.dmin)} mm) est retenu.
        </div>
      )}
    </>
  );
}

export default function ModulePluvial() {
  const [S, setS] = useState("100");
  const [debit, setDebit] = useState("3");
  const [ng, setNg] = useState("1");
  const [pente, setPente] = useState("5");
  const [forme, setForme] = useState("1");
  const [cs, setCs] = useState("1");
  const [sprop, setSprop] = useState("");
  const [nd, setNd] = useState("1");
  const [mode, setMode] = useState("31");
  const [dmin, setDmin] = useState("60");
  const [cs2, setCs2] = useState("1");
  const [dprop, setDprop] = useState("");

  const rg = useMemo(() => calculerGouttiere({
    S: nombre(S), debit: nombre(debit), ng: nombre(ng), pente: nombre(pente), forme: nombre(forme), cs: nombre(cs), sprop: facultatif(sprop),
  }), [S, debit, ng, pente, forme, cs, sprop]);
  const rd = useMemo(() => calculerDescente({
    S: nombre(S), debit: nombre(debit), nd: nombre(nd), mode, cs: nombre(cs2), dmin: nombre(dmin), dprop: facultatif(dprop),
  }), [S, debit, nd, mode, cs2, dmin, dprop]);

  useVue3D("pluvial", { S, nd });
  return (
    <section id="pluvial" className="panel active">
      <div className="card">
        <h2>1. Données générales</h2>
        <div className="grid">
          <Champ id="v-S" label="Surface de toiture en plan (m²)" valeur={S} onChange={setS} min="1" step="5" />
          <Champ id="v-debit" label="Débit de pluie de calcul (l/min par m²)" valeur={debit} onChange={setDebit} min="0.5" step="0.5"
            aide="DTU 60.11 : 3 l/min par m². Une valeur plus forte augmente les sections requises." />
          <Champ id="v-ng" label="Nombre de gouttières ou chéneaux" valeur={ng} onChange={setNg} min="1" step="1" />
        </div>
      </div>

      <div className="card">
        <h2>2. Chéneau ou gouttière (DTU 60.11, partie II, §2, tableau 1)</h2>
        <div className="grid">
          <Champ id="v-pente" label="Pente du conduit (mm/m)" valeur={pente} onChange={setPente} min="0.5" max="20" step="0.5"
            aide="Entre 1 et 20 mm/m. La colonne retenue est la pente tabulée immédiatement inférieure (calcul par excès)." />
          <div>
            <label htmlFor="v-forme">Forme de la section</label>
            <select id="v-forme" value={forme} onChange={e => setForme(e.target.value)}>
              {FORMES.map(([v, lib]) => <option key={v} value={v}>{lib}</option>)}
            </select>
          </div>
          <Champ id="v-cs" label="Coefficient de sécurité sur le débit" valeur={cs} onChange={setCs} min="1" step="0.05"
            aide="1 = valeur de référence du DTU. Par exemple 1,2 pour majorer de 20 % la surface collectée." />
          <Champ id="v-sprop" label="Section proposée (cm²) — facultatif" valeur={sprop} onChange={setSprop} min="1" step="1" placeholder="ex. 150"
            aide="Si renseignée, le logiciel vérifie la section." />
        </div>
      </div>

      <div className="card">
        <h2>3. Résultat gouttière / chéneau</h2>
        <div id="v-res-g"><ResultatGouttiere r={rg} /></div>
      </div>

      <div className="card">
        <h2>4. Tuyau de descente (DTU 60.11, partie II, §3)</h2>
        <div className="grid">
          <Champ id="v-nd" label="Nombre de descentes" valeur={nd} onChange={setNd} min="1" step="1" />
          <div>
            <label htmlFor="v-mode">Cas de couverture</label>
            <select id="v-mode" value={mode} onChange={e => setMode(e.target.value)}>
              {CAS_DESCENTE.map(([v, lib]) => <option key={v} value={v}>{lib}</option>)}
            </select>
          </div>
          <Champ id="v-dmin" label="Diamètre intérieur minimal (mm)" valeur={dmin} onChange={setDmin} min="60" step="10"
            aide="Minimum réglementaire : 60 mm." />
          <Champ id="v-cs2" label="Coefficient de sécurité sur le débit" valeur={cs2} onChange={setCs2} min="1" step="0.05" />
          <Champ id="v-dprop" label="Diamètre proposé (mm) — facultatif" valeur={dprop} onChange={setDprop} min="60" step="10" placeholder="ex. 100" />
        </div>
        <div className="hint" style={{ marginTop: 10 }}>
          La surface desservie est celle de la toiture saisie en 1 ; elle est répartie entre les descentes. Au-delà de la capacité
          d'un tuyau, regrouper les descentes (§5).
        </div>
      </div>

      <div className="card">
        <h2>5. Résultat descente</h2>
        <div id="v-res-d"><ResultatDescente r={rd} /></div>
      </div>

      <div className="note">
        <strong>Source :</strong> DTU 60.11 partie II, tableaux 1, 2 et 3, lus sur les images du document (valeurs à vérifier).
        Le tableau 1 est établi pour des conduits demi-circulaires. Les tableaux 4 et 5 (trop-pleins, regroupements) ne sont pas
        encore intégrés.
      </div>
    </section>
  );
}
