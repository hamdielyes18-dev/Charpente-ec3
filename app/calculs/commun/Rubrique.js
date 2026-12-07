"use client";

// Mise en page commune d'une rubrique de calcul (charpente métallique, béton armé) : en-tête, onglets gérés par
// l'ancre de l'adresse (#module), sous-titre normatif, un composant React par module.
import { useEffect, useRef, useState } from "react";
import { CHEMIN_MODULE, ALIAS_MODULES } from "../../domaines-data.js";
import Marque from "../../Marque.js";

export default function Rubrique({ onglets, titre, sousTitre, accueil = "/", autre }) {
  const [onglet, setOnglet] = useState(onglets[0].id);
  const refOnglets = useRef(null);
  const valide = id => onglets.some(o => o.id === id);

  useEffect(() => {
    const lireAncre = () => {
      const brut = location.hash.slice(1);
      if (ALIAS_MODULES[brut]) { history.replaceState(history.state, "", `#${ALIAS_MODULES[brut]}`); }
      const id = ALIAS_MODULES[brut] ?? brut;
      // Module rangé dans une autre rubrique (ancien lien, par ex. /calculs#charges) : redirection vers sa page
      if (!valide(id) && CHEMIN_MODULE[id] && location.pathname !== CHEMIN_MODULE[id] && location.protocol.startsWith("http")
        && !document.getElementById("app")) { location.replace(`${CHEMIN_MODULE[id]}#${id}`); return; }
      if (valide(id)) { setOnglet(id); window.scrollTo({ top: 0 }); }   // l'onglet s'ouvre en haut de page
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
    if (window.scrollY > 0) window.scrollTo({ top: 0 });
  };

  return (
    <>
      <header className="entete">
        <div className="entete-in">
          <div className="entete-haut">
            <Marque href={accueil} taille={38} />
            <h1>{titre}</h1>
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
        <div className="sub">{sousTitre}</div>
        {onglets.map(({ id, Module }) => (
          <div key={id} hidden={onglet !== id}><Module /></div>
        ))}
      </main>
    </>
  );
}
