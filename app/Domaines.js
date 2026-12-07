"use client";

// Accueil : les domaines (actions, charpente métallique, béton armé, géotechnique, bois, hydraulique) ; un clic sur un domaine affiche ses éléments à
// calculer. Liens natifs /<rubrique>#module (l'ancre ouvre l'onglet au chargement).
import { useState } from "react";
import { DOMAINES } from "./domaines-data.js";

// Icônes au trait (24×24), couleur héritée
const trait = { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round" };
const ICONES = {
  actions: <svg viewBox="0 0 24 24" {...trait}><path d="M3 20h18M6 20V10h12v10" /><path d="M8 3v5M12 3v5M16 3v5M6.5 6.5L8 8l1.5-1.5M10.5 6.5L12 8l1.5-1.5M14.5 6.5L16 8l1.5-1.5" /></svg>,
  geotechnique: <svg viewBox="0 0 24 24" {...trait}><path d="M10 3h4v9h-4z" /><path d="M5 12h14v3H5z" /><path d="M2 18h20M4 21l2-3M9 21l2-3M14 21l2-3M19 21l2-3" /></svg>,
  bois: <svg viewBox="0 0 24 24" {...trait}><path d="M3 20h18M4 20l8-14 8 14" /><path d="M8 13h8M12 6v14" /></svg>,
  hydraulique: <svg viewBox="0 0 24 24" {...trait}><path d="M3 6h14v3H3zM15 9v12" /><path d="M7 13c0 1.5-1 2.3-1 3.3a1 1 0 0 0 2 0c0-1-1-1.8-1-3.3z" /></svg>,
  charpente: <svg viewBox="0 0 24 24" {...trait}><path d="M3 20h18M5 20V9l7-5 7 5v11" /><path d="M5 9h14M8 9l4 5 4-5M12 14v6" /></svg>,
  beton: <svg viewBox="0 0 24 24" {...trait}><path d="M3 20h18" /><rect x="5" y="8" width="14" height="12" /><path d="M5 12h14M9 8V4h6v4" /><circle cx="8" cy="16" r=".8" /><circle cx="12" cy="16" r=".8" /><circle cx="16" cy="16" r=".8" /></svg>,
  poutre: <svg viewBox="0 0 24 24" {...trait}><path d="M2 8h20M2 11h20M4 11l-2 4h4zM20 11l-2 4h4z" /><path d="M7 4v3M12 4v3M17 4v3" /></svg>,
  poteau: <svg viewBox="0 0 24 24" {...trait}><path d="M8 3h8M8 21h8M12 3v18" /><path d="M5 3c2 6 2 12 0 18" strokeDasharray="2 2" /></svg>,
  charges: <svg viewBox="0 0 24 24" {...trait}><path d="M3 8h11a3 3 0 1 0-3-3M3 12h15a3 3 0 1 1-3 3M3 16h8" /></svg>,
  assemblage: <svg viewBox="0 0 24 24" {...trait}><rect x="3" y="5" width="18" height="14" rx="2" /><circle cx="8" cy="10" r="1.6" /><circle cx="16" cy="10" r="1.6" /><circle cx="8" cy="15" r="1.6" /><circle cx="16" cy="15" r="1.6" /></svg>,
  pluvial: <svg viewBox="0 0 24 24" {...trait}><path d="M3 6h14v3H3zM15 9v12" /><path d="M7 13c0 1.5-1 2.3-1 3.3a1 1 0 0 0 2 0c0-1-1-1.8-1-3.3z" /></svg>,
  pont: <svg viewBox="0 0 24 24" {...trait}><path d="M3 6h18M3 9h18" /><path d="M10 9v3h4V9" /><path d="M12 12v5" /><path d="M10 17h4l-1 3h-2z" /></svg>,
  "ba-poutre": <svg viewBox="0 0 24 24" {...trait}><rect x="6" y="3" width="12" height="18" rx="1" /><rect x="8.5" y="5.5" width="7" height="13" rx="1" strokeDasharray="2 1.5" /><circle cx="9.5" cy="17" r=".9" /><circle cx="14.5" cy="17" r=".9" /><circle cx="12" cy="17" r=".9" /></svg>,
  "ba-poteau": <svg viewBox="0 0 24 24" {...trait}><rect x="8" y="3" width="8" height="18" /><path d="M8 7h8M8 11h8M8 15h8" strokeDasharray="1.5 1.5" /></svg>,
  "ba-dalle": <svg viewBox="0 0 24 24" {...trait}><path d="M3 10l6-4h12l-6 4z" /><path d="M3 10v3h12v-3M15 13l6-4V6" /></svg>,
  "ba-voile": <svg viewBox="0 0 24 24" {...trait}><rect x="5" y="3" width="14" height="18" /><path d="M9 3v18M15 3v18M5 9h14M5 15h14" strokeDasharray="1.5 1.5" /></svg>,
  "ba-semelle": <svg viewBox="0 0 24 24" {...trait}><path d="M10 3h4v11h-4z" /><path d="M4 14h16v4H4z" /><path d="M2 21h20" /></svg>,
  "ba-mur": <svg viewBox="0 0 24 24" {...trait}><path d="M8 3h3v15H8z" /><path d="M4 18h12v3H4z" /><path d="M11 6c3 1 6 1 9 0M11 10c3 1 6 1 9 0M11 14c3 1 6 1 9 0" /></svg>,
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
  const d = DOMAINES.find(x => x.id === ouvert);
  return (
    <>
      <div className="domaines">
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
      <div id="elements" aria-live="polite">
        {d && (
          <div className="groupe">
            <h3 className="titre-groupe">{d.titre} : éléments à calculer</h3>
            <nav className="grille" aria-label={`Éléments de ${d.titre.toLowerCase()}`}>
              {d.modules.map(m => <Carte key={m.id} m={m} href={`${d.chemin}#${m.id}`} />)}
            </nav>
          </div>
        )}
      </div>
    </>
  );
}
