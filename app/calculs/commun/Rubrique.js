"use client";

// Mise en page commune d'une rubrique de calcul (charpente métallique, béton armé) : en-tête, onglets gérés par
// l'ancre de l'adresse (#module), sous-titre normatif, un composant React par module.
import { useEffect, useRef, useState } from "react";
import { CHEMIN_MODULE, ALIAS_MODULES, DOMAINES } from "../../domaines-data.js";
import { ICONES } from "../../Domaines.js";
import Marque from "../../Marque.js";
import Fond from "../../Fond.js";
import Vue3D from "../../Vue3D.js";
import Assistant from "../../Assistant.js";

// Rubrique affichée (d'après le premier onglet) : sert à marquer l'icône active du rail.
const domaineDe = onglets => DOMAINES.find(d => d.modules.some(m => m.id === onglets[0].id));

export default function Rubrique({ onglets, titre, sousTitre, accueil = "/", autre }) {
  const [onglet, setOnglet] = useState(onglets[0].id);
  const refOnglets = useRef(null), refPlateau = useRef(null), refEntete = useRef(null);
  const valide = id => onglets.some(o => o.id === id);

  // Ouverture d'un module : on va directement à ses éléments (formulaire), juste sous l'en-tête fixe ; la vue 3D reste
  // au-dessus (bouton « Vue 3D » pour y remonter). Défilement doux sauf si le système demande moins d'animations.
  const allerAuModule = (doux = false) => requestAnimationFrame(() => {
    const plateau = refPlateau.current, entete = refEntete.current;
    if (!plateau) return;
    const haut = entete ? entete.getBoundingClientRect().bottom : 0;
    const cible = plateau.getBoundingClientRect().top + window.scrollY - haut - 12;
    const reduit = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: Math.max(cible, 0), behavior: doux && !reduit ? "smooth" : "auto" });
  });

  useEffect(() => {
    const lireAncre = () => {
      const brut = location.hash.slice(1);
      if (ALIAS_MODULES[brut]) { history.replaceState(history.state, "", `#${ALIAS_MODULES[brut]}`); }
      const id = ALIAS_MODULES[brut] ?? brut;
      // Module rangé dans une autre rubrique (ancien lien, par ex. /calculs#charges) : redirection vers sa page
      if (!valide(id) && CHEMIN_MODULE[id] && location.pathname !== CHEMIN_MODULE[id] && location.protocol.startsWith("http")
        && !document.getElementById("app")) { location.replace(`${CHEMIN_MODULE[id]}#${id}`); return; }
      if (valide(id)) { setOnglet(id); if (brut) { allerAuModule(); setTimeout(allerAuModule, 250); } }   // lien vers un module : directement à ses éléments (2e passe une fois la mise en page terminée)
    };
    lireAncre();
    window.addEventListener("hashchange", lireAncre);
    return () => window.removeEventListener("hashchange", lireAncre);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Sur petit écran, garde l'onglet actif visible dans la barre défilante.
  useEffect(() => {
    const barre = refOnglets.current, actif = barre?.querySelector("button.active");
    if (actif) barre.scrollLeft = actif.offsetLeft - (barre.clientWidth - actif.offsetWidth) / 2;   // sans défiler la page
  }, [onglet]);

  const choisir = id => {
    setOnglet(id);
    history.replaceState(history.state, "", `#${id}`);
    allerAuModule(true);
  };

  const actif = onglets.find(o => o.id === onglet);
  const domaine = domaineDe(onglets);

  return (
    <>
      <Fond />
      <div className="cadre">
        <nav className="rail" aria-label="Rubriques">
          <a className="rail-accueil" href={accueil} aria-label="Accueil — Votre guide génie civil" title="Accueil">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 21h18M5 21V10l7-6 7 6v11M9 21v-6h6v6" /></svg>
          </a>
          {DOMAINES.map(d => (
            <a key={d.id} href={d.chemin} className={d.id === domaine?.id ? "actif" : ""} aria-current={d.id === domaine?.id ? "page" : undefined}
              title={d.titre}>
              <span aria-hidden="true">{ICONES[d.id]}</span><span className="rail-nom">{d.titre}</span>
            </a>
          ))}
        </nav>

        <div className="cadre-corps">
          <header className="entete" ref={refEntete}>
            <div className="entete-in">
              <div className="entete-haut">
                <Marque href={accueil} taille={34} />
                <div className="entete-titres">
                  <div className="fil">{titre} › {actif?.titre}</div>
                  <h1>{actif?.titre}</h1>
                </div>
                <button type="button" className="lien-accueil lien-3d" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
                  title="Remonter à la vue 3D du module">Vue 3D ↑</button>
                {autre && <a className="lien-accueil" href={autre.href}>{autre.libelle}</a>}
                <a className="lien-accueil" href={accueil}>← Accueil</a>
              </div>
              <nav className="tabs" ref={refOnglets} aria-label="Modules de calcul">
                {onglets.map(o => (
                  <button key={o.id} data-tab={o.id} className={onglet === o.id ? "active" : ""} aria-current={onglet === o.id ? "page" : undefined}
                    onClick={() => choisir(o.id)}>
                    {o.titre}
                  </button>
                ))}
              </nav>
            </div>
          </header>

          <main className="wrap">
            <section className="bandeau" id="vue-3d" aria-label="Présentation du module">
              <Vue3D key={onglet} module={onglet} legende={actif?.titre} />
              <div className="bandeau-texte">
                <div className="bandeau-sur">{titre}</div>
                <h2>{actif?.titre}</h2>
                <div className="sub"><span>{sousTitre}</span></div>
                <p className="bandeau-note">Vue 3D à l'échelle, redessinée à chaque saisie (dimensions, profilé, nombre d'éléments). Les très petites pièces gardent une épaisseur minimale pour rester visibles.</p>
              </div>
            </section>
            <div className="plateau" ref={refPlateau} id="elements">
              {onglets.map(({ id, Module }) => (
                <div key={id} hidden={onglet !== id}><Module /></div>
              ))}
            </div>
          </main>
        </div>
      </div>
      <Assistant contexte={`${titre} › ${actif?.titre ?? ""}`} />
    </>
  );
}
