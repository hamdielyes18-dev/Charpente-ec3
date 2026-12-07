"use client";

// Fiches de fabricants (planchers préfabriqués, couverture et bardage) : gammes et liens vers les documents publics.
const Lien = ({ href, children }) => <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>;

export function Bibliotheque({ fabricants, titre }) {
  return (
    <div className="card"><h2>{titre}</h2>
      <div className="hint" style={{ marginBottom: 10 }}>Informations publiques des fabricants, sources citées ; liste non exhaustive, à vérifier
        sur la documentation en vigueur (Avis Technique, DTA, certificat NF, fiche technique).</div>
      <div className="biblio">
        {fabricants.map(f => (
          <div key={f.nom} className="biblio-fiche">
            <h3>{f.nom}</h3>
            {f.siege && <div className="hint">{f.siege}</div>}
            {f.type && <div className="hint">{f.type}</div>}
            <ul>{f.gammes.map(g => <li key={g}>{g}</li>)}</ul>
            <div className="biblio-docs">{f.docs.map(([t, u]) => <div key={u}><Lien href={u}>{t} ↗</Lien></div>)}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
