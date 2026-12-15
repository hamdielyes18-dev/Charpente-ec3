"use client";

// Accueil : les domaines (actions, charpente métallique, béton armé, géotechnique, bois, hydraulique) ; un clic sur un domaine affiche ses éléments à
// calculer. Liens natifs /<rubrique>#module (l'ancre ouvre l'onglet au chargement).
// À l'ouverture d'un domaine, la page défile directement jusqu'à ses éléments (le titre du groupe en haut de l'écran) ;
// le bouton « Tous les domaines » ramène aux cartes des domaines.
import { useEffect, useRef, useState } from "react";
import { DOMAINES } from "./domaines-data.js";

// Icônes au trait (24×24), couleur héritée
const trait = { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round" };
export const ICONES = {
  // Domaines
  actions: <svg viewBox="0 0 24 24" {...trait}><path d="M3 20h18M6 20V10h12v10" /><path d="M8 3v5M12 3v5M16 3v5M6.5 6.5L8 8l1.5-1.5M10.5 6.5L12 8l1.5-1.5M14.5 6.5L16 8l1.5-1.5" /></svg>,
  charpente: <svg viewBox="0 0 24 24" {...trait}><path d="M3 20h18M5 20V9l7-5 7 5v11" /><path d="M5 9h14M8 9l4 5 4-5M12 14v6" /></svg>,
  beton: <svg viewBox="0 0 24 24" {...trait}><path d="M3 20h18" /><rect x="5" y="8" width="14" height="12" /><path d="M5 12h14M9 8V4h6v4" /><circle cx="8" cy="16" r=".8" /><circle cx="12" cy="16" r=".8" /><circle cx="16" cy="16" r=".8" /></svg>,
  geotechnique: <svg viewBox="0 0 24 24" {...trait}><path d="M10 3h4v9h-4z" /><path d="M5 12h14v3H5z" /><path d="M2 18h20M4 21l2-3M9 21l2-3M14 21l2-3M19 21l2-3" /></svg>,
  bois: <svg viewBox="0 0 24 24" {...trait}><path d="M3 20h18M4 20l8-14 8 14" /><path d="M8 13h8M12 6v14" /></svg>,
  prefabrique: <svg viewBox="0 0 24 24" {...trait}><path d="M3 20h18" /><rect x="4" y="13" width="16" height="4" /><path d="M8 13V7h8v6M12 7V3M9 3h6" /></svg>,
  "prefa-poutrelles": <svg viewBox="0 0 24 24" {...trait}><path d="M3 9h18M3 15h18" /><path d="M6 9v6M12 9v6M18 9v6" /><path d="M7 10.5c1.5 1 3.5 1 5 0M13 10.5c1.5 1 3.5 1 5 0" /></svg>,
  "prefa-predalle": <svg viewBox="0 0 24 24" {...trait}><rect x="3" y="13" width="18" height="3" /><path d="M3 13V8h18v5" /><path d="M7 13l2-4 2 4 2-4 2 4 2-4" /></svg>,
  "prefa-alveolaire": <svg viewBox="0 0 24 24" {...trait}><rect x="3" y="8" width="18" height="8" rx="1" /><circle cx="7" cy="12" r="1.6" /><circle cx="12" cy="12" r="1.6" /><circle cx="17" cy="12" r="1.6" /></svg>,
  modelisation: <svg viewBox="0 0 24 24" {...trait}><path d="M4 18V8l8-4 8 4v10l-8 4z" /><path d="M4 8l8 4 8-4M12 12v10" /></svg>,
  "modele-3d": <svg viewBox="0 0 24 24" {...trait}><path d="M3 20h18M5 20V8h14v12M5 8l7-5 7 5M12 8v12M5 14h14" /></svg>,
  "prefa-poutre": <svg viewBox="0 0 24 24" {...trait}><path d="M2 8h20M2 8v3h4l2 6h8l2-6h4V8" /><path d="M8 15h8" strokeDasharray="1.5 1.5" /></svg>,
  "prefa-poteau": <svg viewBox="0 0 24 24" {...trait}><path d="M2 21h20" /><rect x="9" y="3" width="6" height="18" /><path d="M15 9h4v3l-4 2M6 21v-4h12v4" /></svg>,
  "prefa-premur": <svg viewBox="0 0 24 24" {...trait}><path d="M3 21h18" /><rect x="6" y="4" width="3" height="17" /><rect x="15" y="4" width="3" height="17" /><path d="M9 7l6 3-6 3 6 3-6 3" /></svg>,
  "prefa-appui": <svg viewBox="0 0 24 24" {...trait}><path d="M2 9h14v4H2z" /><path d="M13 13v8h7v-8zM13 13h7" /><path d="M13 9v4" /></svg>,
  "prefa-levage": <svg viewBox="0 0 24 24" {...trait}><path d="M12 2v5M9 4.5h6" /><path d="M12 7L5 15M12 7l7 8" /><rect x="3" y="15" width="18" height="5" /></svg>,
  "prefa-fabricants": <svg viewBox="0 0 24 24" {...trait}><path d="M3 20V10l5 3V10l5 3V6h4v14z" /><path d="M3 20h18" /></svg>,
  couverture: <svg viewBox="0 0 24 24" {...trait}><path d="M2 13l10-7 10 7" /><path d="M5 11v9h14v-9" /><path d="M7 9.5l1 1.5M11 7l1 1.5M15 8.5l1 1.5" /></svg>,
  hydraulique: <svg viewBox="0 0 24 24" {...trait}><path d="M3 6h14v3H3zM15 9v12" /><path d="M7 13c0 1.5-1 2.3-1 3.3a1 1 0 0 0 2 0c0-1-1-1.8-1-3.3z" /></svg>,
  // Actions
  charges: <svg viewBox="0 0 24 24" {...trait}><path d="M3 8h11a3 3 0 1 0-3-3M3 12h15a3 3 0 1 1-3 3M3 16h8" /></svg>,
  vent: <svg viewBox="0 0 24 24" {...trait}><path d="M10 21V12l5-4 5 4v9z" /><path d="M2 10h5M2 14h6M2 18h6" /><path d="M6 8l2 2-2 2" /></svg>,
  "silo": <svg viewBox="0 0 24 24" {...trait}><path d="M6 4h12v10l-4 5h-4l-4-5z" /><path d="M6 8h12M12 19v2" /></svg>,
  "ba-descente": <svg viewBox="0 0 24 24" {...trait}><path d="M4 6h16M4 12h16M4 18h16M12 3v18" /><path d="M10 9l2 2 2-2M10 15l2 2 2-2" /></svg>,
  // Charpente métallique
  poutre: <svg viewBox="0 0 24 24" {...trait}><path d="M2 8h20M2 11h20M4 11l-2 4h4zM20 11l-2 4h4z" /><path d="M7 4v3M12 4v3M17 4v3" /></svg>,
  poteau: <svg viewBox="0 0 24 24" {...trait}><path d="M8 3h8M8 21h8M12 3v18" /><path d="M5 3c2 6 2 12 0 18" strokeDasharray="2 2" /></svg>,
  assemblage: <svg viewBox="0 0 24 24" {...trait}><rect x="3" y="5" width="18" height="14" rx="2" /><circle cx="8" cy="10" r="1.6" /><circle cx="16" cy="10" r="1.6" /><circle cx="8" cy="15" r="1.6" /><circle cx="16" cy="15" r="1.6" /></svg>,
  cornieres: <svg viewBox="0 0 24 24" {...trait}><path d="M3 3v18M3 7h8v10H3" /><path d="M11 7h10M11 17h10" /><circle cx="7" cy="10" r="1.2" /><circle cx="7" cy="14" r="1.2" /></svg>,
  soudure: <svg viewBox="0 0 24 24" {...trait}><path d="M2 19h20M11 19V4h2v15" /><path d="M8 19l3-3M16 19l-3-3" /><path d="M8 19h3v-3zM16 19h-3v-3z" fill="currentColor" /></svg>,
  pied: <svg viewBox="0 0 24 24" {...trait}><path d="M9 3v13M15 3v13M9 9h6" /><path d="M5 16h14v2H5z" /><path d="M7 18v3M17 18v3M2 21h20" /></svg>,
  pont: <svg viewBox="0 0 24 24" {...trait}><path d="M3 6h18M3 9h18" /><path d="M10 9v3h4V9" /><path d="M12 12v5" /><path d="M10 17h4l-1 3h-2z" /></svg>,
  portique: <svg viewBox="0 0 24 24" {...trait}><path d="M4 21V10l8-5 8 5v11" /><path d="M2 21h4M18 21h4" /></svg>,
  treillis: <svg viewBox="0 0 24 24" {...trait}><path d="M2 8h20M2 16h20M2 8v8M22 8v8" /><path d="M2 16l5-8 5 8 5-8 5 8" /></svg>,
  plancher: <svg viewBox="0 0 24 24" {...trait}><path d="M2 7h20M2 17h20" /><path d="M6 7v10M10 7v10M14 7v10M18 7v10" strokeDasharray="2 1.5" /></svg>,
  profils: <svg viewBox="0 0 24 24" {...trait}><path d="M3 4h10M3 20h10M8 4v16" /><rect x="15" y="8" width="7" height="8" rx="1.5" /><rect x="17" y="10" width="3" height="4" rx=".5" /></svg>,
  // Béton armé
  "ba-poutre": <svg viewBox="0 0 24 24" {...trait}><rect x="6" y="3" width="12" height="18" rx="1" /><rect x="8.5" y="5.5" width="7" height="13" rx="1" strokeDasharray="2 1.5" /><circle cx="9.5" cy="17" r=".9" /><circle cx="14.5" cy="17" r=".9" /><circle cx="12" cy="17" r=".9" /></svg>,
  "ba-continue": <svg viewBox="0 0 24 24" {...trait}><path d="M2 9h20v3H2z" /><path d="M3 12l-1.5 3h3zM12 12l-1.5 3h3zM21 12l-1.5 3h3z" /><path d="M3 18c3 2 6 2 9-1 3 3 6 3 9 1" strokeDasharray="2 1.5" /></svg>,
  "ba-te": <svg viewBox="0 0 24 24" {...trait}><path d="M3 4h18v5h-6v11H9V9H3z" /><circle cx="10.5" cy="17.5" r=".9" /><circle cx="13.5" cy="17.5" r=".9" /></svg>,
  "ba-poteau": <svg viewBox="0 0 24 24" {...trait}><rect x="8" y="3" width="8" height="18" /><path d="M8 7h8M8 11h8M8 15h8" strokeDasharray="1.5 1.5" /></svg>,
  "ba-poteau-circ": <svg viewBox="0 0 24 24" {...trait}><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="6" strokeDasharray="2 1.5" /><circle cx="12" cy="6" r=".9" /><circle cx="12" cy="18" r=".9" /><circle cx="6" cy="12" r=".9" /><circle cx="18" cy="12" r=".9" /></svg>,
  "ba-dalle": <svg viewBox="0 0 24 24" {...trait}><path d="M3 10l6-4h12l-6 4z" /><path d="M3 10v3h12v-3M15 13l6-4V6" /></svg>,
  "ba-poinconnement": <svg viewBox="0 0 24 24" {...trait}><path d="M2 8h20v4H2z" /><path d="M10 12h4v9h-4z" /><path d="M6 8l4 4M18 8l-4 4" strokeDasharray="1.5 1.5" /></svg>,
  "ba-escalier": <svg viewBox="0 0 24 24" {...trait}><path d="M3 21h4v-4h4v-4h4V9h4V5h2" /><path d="M3 21l18-16" strokeDasharray="2 2" /></svg>,
  "ba-balcon": <svg viewBox="0 0 24 24" {...trait}><path d="M3 3v18" /><path d="M3 13h16v2H3" /><path d="M19 13V7M11 13V7M15 13V7M7 13V7M7 7h12" /></svg>,
  "ba-corbeau": <svg viewBox="0 0 24 24" {...trait}><path d="M5 2v20h5V14l8-3V8h-8V2" /><path d="M14 5v3" /><path d="M14 2v3" /></svg>,
  "ba-linteau": <svg viewBox="0 0 24 24" {...trait}><path d="M3 3h18v18H3z" /><path d="M7 21v-9h10v9" /><path d="M5 9h14v3H5z" /></svg>,
  "ba-voile": <svg viewBox="0 0 24 24" {...trait}><rect x="5" y="3" width="14" height="18" /><path d="M9 3v18M15 3v18M5 9h14M5 15h14" strokeDasharray="1.5 1.5" /></svg>,
  "ba-voile-ouvertures": <svg viewBox="0 0 24 24" {...trait}><rect x="3" y="3" width="18" height="18" /><rect x="6" y="6" width="4" height="5" /><rect x="14" y="6" width="4" height="5" /><rect x="6" y="14" width="4" height="7" /><rect x="14" y="14" width="4" height="5" /></svg>,
  "ba-contreventement": <svg viewBox="0 0 24 24" {...trait}><path d="M4 21V3h16v18M4 12h16" /><path d="M4 3l16 9M4 12l16 9" strokeDasharray="2 1.5" /><path d="M1 7h2" /></svg>,
  "ba-reservoir": <svg viewBox="0 0 24 24" {...trait}><ellipse cx="12" cy="5" rx="8" ry="2.5" /><path d="M4 5v14c0 1.4 3.6 2.5 8 2.5s8-1.1 8-2.5V5" /><path d="M4 11c0 1.4 3.6 2.5 8 2.5s8-1.1 8-2.5" strokeDasharray="2 1.5" /></svg>,
  "ba-feu": <svg viewBox="0 0 24 24" {...trait}><path d="M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-3 2-4 2-6 2 1 3 2 3-4z" /><path d="M3 21h18" /></svg>,
  "ba-fluage": <svg viewBox="0 0 24 24" {...trait}><path d="M3 3v18h18" /><path d="M4 18c3-8 6-11 16-12" /><path d="M4 18c3-4 7-6 16-6" strokeDasharray="2 1.5" /></svg>,
  "ba-ancrage": <svg viewBox="0 0 24 24" {...trait}><path d="M3 4h12a5 5 0 0 1 0 10h-3" /><path d="M3 4v0M3 9h4M3 14h4M3 19h4" strokeDasharray="1 2" /><path d="M2 2v20" /></svg>,
  "ba-enrobage": <svg viewBox="0 0 24 24" {...trait}><rect x="3" y="3" width="18" height="18" /><rect x="7" y="7" width="10" height="10" strokeDasharray="2 1.5" /><path d="M3 12h4M5 10.5L3 12l2 1.5" /><circle cx="8.5" cy="15.5" r=".9" /><circle cx="15.5" cy="15.5" r=".9" /></svg>,
  // Géotechnique et fondations
  "ba-semelle": <svg viewBox="0 0 24 24" {...trait}><path d="M10 3h4v11h-4z" /><path d="M4 14h16v4H4z" /><path d="M2 21h20" /></svg>,
  "ba-excentree": <svg viewBox="0 0 24 24" {...trait}><path d="M3 2v19" strokeDasharray="2 1.5" /><path d="M4 3h4v11H4z" /><path d="M4 14h10v4H4z" /><path d="M8 9h13v3H8z" /><path d="M2 21h20" /></svg>,
  "ba-circulaire": <svg viewBox="0 0 24 24" {...trait}><circle cx="12" cy="12" r="9" /><rect x="10" y="10" width="4" height="4" /><path d="M3 12h18M12 3v18" strokeDasharray="1.5 2" /></svg>,
  "ba-pieux": <svg viewBox="0 0 24 24" {...trait}><path d="M10 2h4v6h-4z" /><path d="M4 8h16v4H4z" /><path d="M6 12v10M18 12v10M12 12v10" /><path d="M10 12l-4 8M14 12l4 8" strokeDasharray="1.5 1.5" /></svg>,
  "ba-pieu": <svg viewBox="0 0 24 24" {...trait}><path d="M10 2h4v20h-4z" /><path d="M2 7h7M15 7h7M2 13h7M15 13h7" strokeDasharray="2 1.5" /><path d="M8 18l2 2M16 18l-2 2" /></svg>,
  "ba-radier": <svg viewBox="0 0 24 24" {...trait}><path d="M2 15h20v4H2z" /><path d="M5 15V5M12 15V5M19 15V5" /><path d="M1 22h22" /></svg>,
  "ba-portance": <svg viewBox="0 0 24 24" {...trait}><path d="M10 2h4v8h-4z" /><path d="M6 10h12v3H6z" /><path d="M6 13c-2 5 3 8 6 6 3 2 8-1 6-6" strokeDasharray="2 1.5" /><path d="M12 13v6" strokeDasharray="1.5 1.5" /></svg>,
  "ba-mur": <svg viewBox="0 0 24 24" {...trait}><path d="M8 3h3v15H8z" /><path d="M4 18h12v3H4z" /><path d="M11 6c3 1 6 1 9 0M11 10c3 1 6 1 9 0M11 14c3 1 6 1 9 0" /></svg>,
  // Bois
  "bois-poutre": <svg viewBox="0 0 24 24" {...trait}><path d="M2 8h20v5H2z" /><path d="M4 10.5c3-1 6 1 9 0s5-1 7 0" /><path d="M4 13l-1.5 3h3zM20 13l-1.5 3h3z" /></svg>,
  "bois-poteau": <svg viewBox="0 0 24 24" {...trait}><path d="M9 2h6v20H9z" /><path d="M11 4c1 3-1 6 0 9s1 5 0 7M13 5c-1 2 1 4 0 7" /></svg>,
  // Hydraulique
  pluvial: <svg viewBox="0 0 24 24" {...trait}><path d="M3 6h14v3H3zM15 9v12" /><path d="M7 13c0 1.5-1 2.3-1 3.3a1 1 0 0 0 2 0c0-1-1-1.8-1-3.3z" /></svg>,
};

function Carte({ m, href }) {
  if (!m.pret) return (
    <div className="module" aria-disabled="true">
      <span className="icone" aria-hidden="true">{ICONES[m.id]}</span>
      <span className="norme">En préparation</span>
      <h3>{m.titre}</h3>
      <p>{m.texte}</p>
    </div>
  );
  return (
    <a className="module" href={href}>
      <span className="icone" aria-hidden="true">{ICONES[m.id]}</span>
      <span className="norme">{m.norme}</span>
      <h3>{m.titre}</h3>
      <p>{m.texte}</p>
      <span className="ouvrir">Ouvrir le module <span aria-hidden="true">→</span></span>
    </a>
  );
}


export default function Domaines() {
  const [ouvert, setOuvert] = useState(null);
  const refElements = useRef(null), refTitre = useRef(null), refDomaines = useRef(null);
  const d = DOMAINES.find(x => x.id === ouvert);
  const doux = () => (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth");
  const allerA = el => { if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 16, behavior: doux() }); };

  // Défilement direct vers les éléments du domaine ouvert ; le focus passe au titre (lecteurs d'écran, clavier)
  useEffect(() => {
    if (!ouvert) return;
    allerA(refElements.current);
    refTitre.current?.focus({ preventScroll: true });
  }, [ouvert]);
  // Accès direct depuis le bandeau (AccesRapide) : ouvre le domaine demandé (le défilement suit via l'effet ci-dessus)
  useEffect(() => {
    const f = e => { setOuvert(null); requestAnimationFrame(() => setOuvert(e.detail)); };
    window.addEventListener("ouvrir-domaine", f);
    return () => window.removeEventListener("ouvrir-domaine", f);
  }, []);
  const retour = () => {
    const bouton = document.getElementById(`domaine-${ouvert}`);
    allerA(refDomaines.current);
    bouton?.focus({ preventScroll: true });
  };
  return (
    <>
      <div className="domaines" ref={refDomaines}>
        {DOMAINES.map(x => {
          const prets = x.modules.filter(m => m.pret).length;
          return (
            <button key={x.id} type="button" id={`domaine-${x.id}`} className={`domaine${ouvert === x.id ? " actif" : ""}`}
              aria-expanded={ouvert === x.id} aria-controls="elements" onClick={() => setOuvert(o => (o === x.id ? null : x.id))}>
              <span className="icone grande" aria-hidden="true">{ICONES[x.id]}</span>
              <span className="norme">{x.norme}</span>
              <span className="titre-domaine">{x.titre}</span>
              <span className="texte-domaine">{x.texte}</span>
              <span className="compte">{prets} élément{prets > 1 ? "s" : ""} disponible{prets > 1 ? "s" : ""}
                {prets < x.modules.length && ` · ${x.modules.length - prets} en préparation`}</span>
              <span className="ouvrir">{ouvert === x.id ? "Masquer les éléments" : "Afficher les éléments à calculer"}
                <span aria-hidden="true" className="chevron">{ouvert === x.id ? "↑" : "↓"}</span></span>
            </button>
          );
        })}
      </div>
      <div id="elements" aria-live="polite" ref={refElements}>
        {d && (
          <div className="groupe">
            <div className="tete-groupe">
              <h3 className="titre-groupe" ref={refTitre} tabIndex={-1}>{d.titre} : éléments à calculer</h3>
              <button type="button" className="retour-domaines" onClick={retour}><span aria-hidden="true">↑</span> Tous les domaines</button>
            </div>
            <nav className="grille" aria-label={`Éléments de ${d.titre.toLowerCase()}`}>
              {d.modules.map(m => <Carte key={m.id} m={m} href={`${d.chemin}#${m.id}`} />)}
            </nav>
          </div>
        )}
      </div>
    </>
  );
}
