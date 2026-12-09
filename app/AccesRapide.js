"use client";

// Accueil : accès rapide aux calculs, dans le bandeau.
// - recherche instantanée parmi tous les éléments de calcul (titre, norme, description, domaine ; accents ignorés),
//   navigation au clavier (flèches, Entrée, Échap) ;
// - un bouton par domaine : ouvre le domaine dans la liste et y fait défiler la page (événement « ouvrir-domaine » écouté par Domaines) ;
// - « Choisir un domaine » fait défiler la page jusqu'aux domaines par script (pas d'ancre : dans la version page unique,
//   l'ancre de l'adresse sert à choisir la rubrique).
import { useMemo, useRef, useState } from "react";
import { DOMAINES } from "./domaines-data.js";
import { ICONES } from "./Domaines.js";

const sansAccent = t => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const INDEX = DOMAINES.flatMap(d => d.modules.filter(m => m.pret).map(m => ({
  ...m, domaine: d.titre, href: `${d.chemin}#${m.id}`, cle: sansAccent(`${m.titre} ${m.norme} ${d.titre} ${m.texte}`),
})));

export const allerAuxDomaines = () => {
  const el = document.getElementById("domaines");
  if (!el) return;
  const doux = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
  window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 12, behavior: doux });
};
export const ouvrirDomaine = id => window.dispatchEvent(new CustomEvent("ouvrir-domaine", { detail: id }));

export function BoutonDomaines({ className = "btn primaire", children }) {
  return <button type="button" className={className} onClick={allerAuxDomaines}>{children}</button>;
}

export default function AccesRapide() {
  const [q, setQ] = useState(""), [i, setI] = useState(0);
  const liste = useRef(null);
  const res = useMemo(() => {
    const mots = sansAccent(q.trim()).split(/\s+/).filter(Boolean);
    if (!mots.length) return [];
    // classement : titre qui commence par le premier mot, puis titre qui le contient, puis le reste
    return INDEX.filter(m => mots.every(w => m.cle.includes(w)))
      .map(m => { const t = sansAccent(m.titre); return { m, s: t.startsWith(mots[0]) ? 0 : t.includes(mots[0]) ? 1 : 2 }; })
      .sort((a, b) => a.s - b.s).slice(0, 8).map(x => x.m);
  }, [q]);
  // clic sur le lien affiché : la version page unique intercepte les liens /<rubrique>#module (navigation sans rechargement)
  const aller = k => liste.current?.querySelectorAll("a")[k]?.click();
  return (
    <div className="acces">
      <div className="acces-recherche" role="combobox" aria-expanded={res.length > 0} aria-haspopup="listbox" aria-owns="acces-liste">
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
        <input value={q} onChange={e => { setQ(e.target.value); setI(0); }} placeholder="Rechercher un calcul : poutre, semelle, vent, poinçonnement…"
          aria-label="Rechercher un élément de calcul" aria-autocomplete="list" aria-controls="acces-liste"
          aria-activedescendant={res[i] ? `acces-${res[i].id}` : undefined}
          onKeyDown={e => {
            if (e.key === "ArrowDown") { e.preventDefault(); setI(x => Math.min(x + 1, res.length - 1)); }
            else if (e.key === "ArrowUp") { e.preventDefault(); setI(x => Math.max(x - 1, 0)); }
            else if (e.key === "Enter" && res[i]) { e.preventDefault(); aller(i); }
            else if (e.key === "Escape") setQ("");
          }} />
        {q && <button type="button" className="acces-effacer" aria-label="Effacer la recherche" onClick={() => setQ("")}>×</button>}
        {res.length > 0 && <ul id="acces-liste" role="listbox" ref={liste} className="acces-liste">
          {res.map((m, k) => <li key={m.id} id={`acces-${m.id}`} role="option" aria-selected={k === i}>
            {/* lien natif /<rubrique>#module : ouvre directement le module (et la version page unique le suit) */}
            <a href={m.href} className={k === i ? "actif" : ""} onMouseMove={() => k !== i && setI(k)}>
              <span className="acces-ic" aria-hidden="true">{ICONES[m.id]}</span>
              <span className="acces-t"><strong>{m.titre}</strong><small>{m.domaine} · {m.norme}</small></span>
              <span aria-hidden="true">→</span>
            </a></li>)}
        </ul>}
        {q.trim() && res.length === 0 && <div className="acces-vide">Aucun élément ne correspond. Essayez « poutre », « dalle », « pieu »…</div>}
      </div>
      <div className="acces-domaines" aria-label="Accès direct aux domaines">
        {DOMAINES.map(d => <button type="button" key={d.id} onClick={() => ouvrirDomaine(d.id)}>
          <span aria-hidden="true">{ICONES[d.id]}</span>{d.titre}<em>{d.modules.filter(m => m.pret).length}</em></button>)}
      </div>
    </div>
  );
}
