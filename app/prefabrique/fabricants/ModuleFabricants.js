"use client";

// Fabricants et gammes du préfabriqué en France : fiches, valeurs publiées reprises dans les calculs, liens vers les documents.
import { useVue3D } from "../../vue3d-donnees.js";
import { Bibliotheque } from "../Bibliotheque.js";
import { FABRICANTS_PREFA, SOURCE_RECTOR_DTA, SOURCE_RECTOR_DA, SOURCE_KP1_GP, SOURCE_KP1_DA, SOURCE_SEAC, POUTRELLES_DTA, ALVEOLAIRES_RECTOR,
  KP1_GP_SYSTEMES, ALVEOLAIRES_KP1, KP1_DA_ROULANTES, SEAC_GF } from "../../../lib/prefa/gammes.js";

const Lien = ({ s }) => <a href={s.url} target="_blank" rel="noopener noreferrer">{s.titre} ↗</a>;

export default function ModuleFabricants() {
  useVue3D("prefa-fabricants", {});
  return (
    <section id="prefa-fabricants" className="panel active">
      <div className="card"><h2>Valeurs des fabricants utilisées dans les calculs</h2>
        <ul className="biblio-liste">
          <li><strong>Rector</strong> — {POUTRELLES_DTA.length} montages de poutrelles (onglet Poutrelles) : <Lien s={SOURCE_RECTOR_DTA} /> ;
            {" "}{ALVEOLAIRES_RECTOR.length} dalles alvéolées VSF et SCF (onglet Dalles alvéolées) : <Lien s={SOURCE_RECTOR_DA} /></li>
          <li><strong>KP1</strong> — {KP1_GP_SYSTEMES.length} systèmes de poutrelles GP sans étais et leurs longueurs maximales par cas de charge : <Lien s={SOURCE_KP1_GP} /> ;
            {" "}{ALVEOLAIRES_KP1.length} dalles DSL et DSR, prédimensionnement selon l'usage et {KP1_DA_ROULANTES.length} montages sous charges roulantes : <Lien s={SOURCE_KP1_DA} /></li>
          <li><strong>SEAC</strong> — poutrelles GF 170 / GF 180 ({SEAC_GF.length} configurations), prédalles précontraintes 6 à 9 cm, plancher à entrevous
            polystyrène : <Lien s={SOURCE_SEAC} /></li>
        </ul>
        <div className="hint">Valeurs publiques reprises telles qu'éditées ; seule la valeur utile au projet saisi est affichée dans chaque onglet. À vérifier
          sur la dernière version des documents (Avis Techniques, DTA, ATEx, certificats NF).</div>
      </div>
      <Bibliotheque titre="Fabricants français du préfabriqué" fabricants={FABRICANTS_PREFA} />
    </section>
  );
}
