// Accueil : reproduit calculs_charpente_ec3.html -> accueil.html à l'identique (contenu et styles).

export const metadata = {
  title: "Calculs charpente métallique — Accueil",
};

const css = `:root {
  --petrole-haut:#04262d; --petrole-bas:#0b5563; --accent:#13808b; --clair:#7fd0d6; --doux:#a9d8dc;
  color-scheme: dark;
}
* { box-sizing:border-box; }
html,body { margin:0; min-height:100%; background:var(--petrole-haut); color:#fff;
  font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif; }
body { position:relative; min-height:100vh; overflow-x:hidden; }
.fond { position:fixed; inset:0; z-index:-2;
  background:url("/assets/charpente.jpg") center/cover no-repeat; }
.voile { position:fixed; inset:0; z-index:-1;
  background:linear-gradient(160deg, rgba(4,38,45,.90) 0%, rgba(11,85,99,.82) 60%, rgba(4,38,45,.94) 100%); }
.wrap { max-width:980px; margin:0 auto; padding:28px 16px 40px; }
.logo { display:block; width:min(340px, 70vw); margin:0 auto 14px; border-radius:14px;
  box-shadow:0 8px 30px rgba(0,0,0,.35); }
h1 { text-align:center; font-size:1.6rem; margin:6px 0 4px; letter-spacing:.3px; }
.sub { text-align:center; color:var(--doux); font-size:.95rem; margin-bottom:26px; }
.grille { display:grid; grid-template-columns:repeat(auto-fit, minmax(230px, 1fr)); gap:14px; }
a.module { display:block; text-decoration:none; color:#fff; padding:18px 18px 16px;
  border:1px solid rgba(127,208,214,.35); border-radius:14px; background:rgba(4,38,45,.55);
  backdrop-filter:blur(4px); -webkit-backdrop-filter:blur(4px); transition:transform .12s, border-color .12s, background .12s; }
a.module:hover, a.module:focus-visible { transform:translateY(-2px); border-color:var(--clair); background:rgba(11,85,99,.6); outline:none; }
a.module h2 { font-size:1.02rem; margin:0 0 6px; color:var(--clair); }
a.module p { margin:0; font-size:.86rem; color:var(--doux); line-height:1.45; }
.pied { text-align:center; color:var(--doux); font-size:.78rem; margin-top:28px; opacity:.85; }
@media (max-width:480px) { h1 { font-size:1.3rem; } }`;

const modules = [
  { href: "/calculs#poutre", titre: "Poutre", texte: "Flexion, déversement, tranchant, flèche. Diagrammes V et M." },
  { href: "/calculs#poteau", titre: "Poteau", texte: "Flambement y-y et z-z, courbes χ, classes de section." },
  { href: "/calculs#charges", titre: "Charges neige / vent", texte: "Neige avec surcharge d'altitude, pression du vent, ce(z)." },
  { href: "/calculs#assemblage", titre: "Assemblage boulonné", texte: "Cisaillement, pression diamétrale, traction, interaction." },
  { href: "/calculs#pluvial", titre: "Eaux pluviales", texte: "Gouttières, chéneaux et descentes (DTU 60.11)." },
  { href: "/calculs#silo", titre: "Silo rectangulaire", texte: "Pressions de remplissage (EN 1991-4, silos élancés)." },
];

export default function Accueil() {
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: css }} />
      <div className="fond" aria-hidden="true" />
      <div className="voile" aria-hidden="true" />
      <div className="wrap">
        <img className="logo" src="/assets/logo-atm.webp" alt="ATM Conception industrielle" />
        <h1>Calculs de charpente métallique - Version 2</h1>
        <div className="sub">Eurocodes EN 1993 / EN 1991 — choisissez le calcul</div>

        <nav className="grille">
          {modules.map((m) => (
            // Lien natif (pas next/link) : le hash doit être présent au chargement pour ouvrir l'onglet.
            <a key={m.href} className="module" href={m.href}>
              <h2>{m.titre}</h2>
              <p>{m.texte}</p>
            </a>
          ))}
        </nav>

        <div className="pied">Outil d'essai : à valider avant tout usage professionnel.</div>
      </div>
    </>
  );
}
