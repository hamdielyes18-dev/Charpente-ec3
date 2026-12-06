// Accueil : bandeau photo, présentation de l'outil et accès aux six modules de calcul.
// Les liens vers les modules restent des liens natifs /calculs#module (l'ancre ouvre l'onglet au chargement).

export const metadata = {
  title: "Calculs charpente métallique — Accueil",
};

const css = `
.accueil {
  --marine:#0b1f3a; --marine-2:#13325c; --acier:#1f5fa8; --acier-clair:#e8f0fa;
  --fond:#f4f6f9; --surface:#fff; --texte:#14213d; --discret:#5b6577; --bord:#dfe4ec;
  min-height:100vh; background:var(--fond); color:var(--texte);
  font-family:"Inter",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;
  -webkit-font-smoothing:antialiased;
}
.accueil *, .accueil *::before, .accueil *::after { box-sizing:border-box; }
html, body { margin:0; background:#f4f6f9; color-scheme:light; }

/* Barre supérieure */
.accueil .barre { position:absolute; inset:0 0 auto; z-index:2; }
.accueil .barre-in { max-width:1180px; margin:0 auto; display:flex; align-items:center; justify-content:space-between;
  gap:16px; padding:18px clamp(16px,4vw,32px); }
.accueil .marque img { display:block; height:44px; width:auto; border-radius:8px; }
.accueil .lien-barre { color:#fff; text-decoration:none; font-weight:600; font-size:.92rem; padding:9px 16px;
  border:1px solid rgba(255,255,255,.45); border-radius:999px; background:rgba(255,255,255,.08);
  backdrop-filter:blur(6px); -webkit-backdrop-filter:blur(6px); transition:background .15s, border-color .15s; }
.accueil .lien-barre:hover, .accueil .lien-barre:focus-visible { background:rgba(255,255,255,.18); border-color:#fff; outline:none; }

/* Bandeau */
.accueil .hero { position:relative; overflow:hidden; color:#fff;
  min-height:clamp(520px, 78vh, 720px); display:flex; align-items:flex-end;
  background:var(--marine) url("/assets/structure.webp") center 35%/cover no-repeat; }
.accueil .hero::before { content:""; position:absolute; inset:0;
  background:linear-gradient(100deg, rgba(11,31,58,.94) 0%, rgba(11,31,58,.82) 38%, rgba(11,31,58,.35) 70%, rgba(11,31,58,.15) 100%),
             linear-gradient(0deg, rgba(11,31,58,.65) 0%, rgba(11,31,58,0) 45%); }
.accueil .hero-in { position:relative; width:100%; max-width:1180px; margin:0 auto;
  padding:120px clamp(16px,4vw,32px) clamp(40px,7vw,72px); }
.accueil .surtitre { display:inline-flex; flex-wrap:wrap; gap:8px; margin:0 0 18px; padding:0; list-style:none; }
.accueil .surtitre li { font-size:.75rem; font-weight:600; letter-spacing:.04em; text-transform:uppercase;
  padding:6px 10px; border-radius:999px; background:rgba(255,255,255,.12); border:1px solid rgba(255,255,255,.25); }
.accueil h1 { margin:0; max-width:15em; font-size:clamp(2rem, 4.6vw, 3.3rem); line-height:1.08; letter-spacing:-.02em; font-weight:750; }
.accueil .chapo { margin:18px 0 0; max-width:36em; font-size:clamp(1rem, 1.6vw, 1.15rem); line-height:1.6; color:rgba(255,255,255,.86); }
.accueil .appels { display:flex; flex-wrap:wrap; gap:12px; margin-top:28px; }
.accueil .btn { display:inline-flex; align-items:center; justify-content:center; gap:8px; min-height:48px; padding:0 22px;
  border-radius:12px; font-weight:650; font-size:1rem; text-decoration:none; transition:transform .15s, background .15s, box-shadow .15s; }
.accueil .btn:focus-visible { outline:3px solid #9cc3f0; outline-offset:2px; }
.accueil .btn.primaire { background:#fff; color:var(--marine); box-shadow:0 8px 24px rgba(0,0,0,.25); }
.accueil .btn.primaire:hover { transform:translateY(-1px); box-shadow:0 12px 28px rgba(0,0,0,.3); }
.accueil .btn.secondaire { color:#fff; border:1px solid rgba(255,255,255,.5); background:rgba(255,255,255,.06); }
.accueil .btn.secondaire:hover { background:rgba(255,255,255,.16); }
.accueil .chiffres { display:flex; flex-wrap:wrap; gap:clamp(18px,4vw,48px); margin:40px 0 0; padding:22px 0 0;
  border-top:1px solid rgba(255,255,255,.2); }
.accueil .chiffres div { min-width:120px; }
.accueil .chiffres dt { font-size:1.6rem; font-weight:750; letter-spacing:-.01em; }
.accueil .chiffres dd { margin:2px 0 0; font-size:.86rem; color:rgba(255,255,255,.75); }

/* Modules */
.accueil .section { max-width:1180px; margin:0 auto; padding:clamp(40px,7vw,72px) clamp(16px,4vw,32px); }
.accueil .section-tete { display:flex; flex-wrap:wrap; align-items:flex-end; justify-content:space-between; gap:12px; margin-bottom:26px; }
.accueil .section h2 { margin:0; font-size:clamp(1.4rem, 2.6vw, 1.9rem); letter-spacing:-.015em; }
.accueil .section-tete p { margin:6px 0 0; color:var(--discret); max-width:40em; line-height:1.55; }
.accueil .grille { display:grid; grid-template-columns:repeat(auto-fill, minmax(min(100%, 300px), 1fr)); gap:18px; }
.accueil a.module { position:relative; display:flex; flex-direction:column; gap:10px; padding:22px; min-height:190px;
  text-decoration:none; color:inherit; background:var(--surface); border:1px solid var(--bord); border-radius:16px;
  box-shadow:0 1px 2px rgba(16,24,40,.04); transition:transform .18s, box-shadow .18s, border-color .18s; }
.accueil a.module:hover, .accueil a.module:focus-visible { transform:translateY(-3px); border-color:#b9cde6;
  box-shadow:0 14px 32px rgba(16,40,80,.12); outline:none; }
.accueil a.module:focus-visible { outline:3px solid #9cc3f0; outline-offset:2px; }
.accueil .icone { width:48px; height:48px; border-radius:12px; display:grid; place-items:center;
  background:var(--acier-clair); color:var(--acier); }
.accueil .icone svg { width:26px; height:26px; }
.accueil a.module h3 { margin:6px 0 0; font-size:1.08rem; }
.accueil a.module p { margin:0; color:var(--discret); font-size:.93rem; line-height:1.55; flex:1; }
.accueil .ouvrir { font-size:.9rem; font-weight:650; color:var(--acier); display:inline-flex; align-items:center; gap:6px; }
.accueil .ouvrir span { transition:transform .18s; }
.accueil a.module:hover .ouvrir span { transform:translateX(3px); }
.accueil .norme { position:absolute; top:22px; right:22px; font-size:.72rem; font-weight:600; color:var(--discret);
  background:var(--fond); border:1px solid var(--bord); padding:4px 8px; border-radius:999px; }

/* Pied de page */
.accueil .pied { border-top:1px solid var(--bord); background:var(--surface); }
.accueil .pied-in { max-width:1180px; margin:0 auto; padding:22px clamp(16px,4vw,32px);
  display:flex; flex-wrap:wrap; gap:8px 24px; justify-content:space-between; font-size:.85rem; color:var(--discret); }
.accueil .avert { display:inline-flex; align-items:center; gap:8px; }
.accueil .avert::before { content:""; width:8px; height:8px; border-radius:50%; background:#d99a00; flex:none; }

@media (max-width:640px) {
  .accueil .marque img { height:36px; }
  .accueil .lien-barre { padding:8px 12px; font-size:.85rem; }
  .accueil .hero::before { background:linear-gradient(0deg, rgba(11,31,58,.96) 0%, rgba(11,31,58,.86) 55%, rgba(11,31,58,.55) 100%); }
  .accueil .btn { flex:1 1 100%; }
}
@media (prefers-reduced-motion: reduce) {
  .accueil * { transition:none !important; }
}`;

// Icônes au trait (24×24), couleur héritée
const trait = { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round" };
const ICONES = {
  poutre: <svg viewBox="0 0 24 24" {...trait}><path d="M2 8h20M2 11h20M4 11l-2 4h4zM20 11l-2 4h4z" /><path d="M7 4v3M12 4v3M17 4v3" /></svg>,
  poteau: <svg viewBox="0 0 24 24" {...trait}><path d="M8 3h8M8 21h8M12 3v18" /><path d="M5 3c2 6 2 12 0 18" strokeDasharray="2 2" /></svg>,
  charges: <svg viewBox="0 0 24 24" {...trait}><path d="M3 8h11a3 3 0 1 0-3-3M3 12h15a3 3 0 1 1-3 3M3 16h8" /></svg>,
  assemblage: <svg viewBox="0 0 24 24" {...trait}><rect x="3" y="5" width="18" height="14" rx="2" /><circle cx="8" cy="10" r="1.6" /><circle cx="16" cy="10" r="1.6" /><circle cx="8" cy="15" r="1.6" /><circle cx="16" cy="15" r="1.6" /></svg>,
  pluvial: <svg viewBox="0 0 24 24" {...trait}><path d="M3 6h14v3H3zM15 9v12" /><path d="M7 13c0 1.5-1 2.3-1 3.3a1 1 0 0 0 2 0c0-1-1-1.8-1-3.3z" /></svg>,
  pont: <svg viewBox="0 0 24 24" {...trait}><path d="M3 6h18M3 9h18" /><path d="M10 9v3h4V9" /><path d="M12 12v5" /><path d="M10 17h4l-1 3h-2z" /></svg>,
};

const modules = [
  { id: "poutre", titre: "Poutre", norme: "EN 1993-1-1", texte: "Flexion, déversement, effort tranchant et flèche. Charges ponctuelles et triangulaires, diagrammes V et M." },
  { id: "poteau", titre: "Poteau", norme: "EN 1993-1-1", texte: "Flambement y-y et z-z, classes de section, interaction effort normal – moments (annexe B)." },
  { id: "charges", titre: "Charges neige / vent", norme: "EN 1991-1-3 / 1-4", texte: "Neige avec surcharge d'altitude, pression de pointe du vent et coefficient d'exposition ce(z)." },
  { id: "assemblage", titre: "Assemblage boulonné", norme: "EN 1993-1-8", texte: "Cisaillement, pression diamétrale, traction et interaction pour boulons non précontraints." },
  { id: "pluvial", titre: "Eaux pluviales", norme: "DTU 60.11", texte: "Dimensionnement des gouttières, chéneaux et descentes d'eaux pluviales." },
  { id: "pont", titre: "Ponts roulants", norme: "EN 1991-3 · EN 1993-6", texte: "Actions d'un pont posé ou suspendu et vérification de la poutre de roulement continue." },
];

export default function Accueil() {
  return (
    <div className="accueil">
      <style dangerouslySetInnerHTML={{ __html: css }} />

      <header className="barre">
        <div className="barre-in">
          <span className="marque"><img src="/assets/logo-atm-bandeau.webp" alt="ATM Conception industrielle" width="106" height="44" /></span>
          <a className="lien-barre" href="/calculs#poutre">Accéder aux calculs</a>
        </div>
      </header>

      <section className="hero">
        <div className="hero-in">
          <ul className="surtitre">
            <li>Eurocode 3</li><li>Eurocode 1</li><li>Annexes nationales françaises</li>
          </ul>
          <h1>Calculs de charpente métallique - Version 2</h1>
          <p className="chapo">
            Vérifiez poutres, poteaux et assemblages, déterminez les charges climatiques et dimensionnez
            l'évacuation des eaux pluviales. Résultats instantanés, détail des calculs et note copiable.
          </p>
          <div className="appels">
            {/* Liens natifs (pas next/link) : le hash doit être présent au chargement pour ouvrir l'onglet. */}
            <a className="btn primaire" href="/calculs#poutre">Commencer un calcul <span aria-hidden="true">→</span></a>
            <a className="btn secondaire" href="#modules">Voir les modules</a>
          </div>
          <dl className="chiffres">
            <div><dt>6</dt><dd>modules de calcul</dd></div>
            <div><dt>102</dt><dd>profilés IPE, HE, UPN</dd></div>
            <div><dt>S235 – S355</dt><dd>nuances d'acier</dd></div>
          </dl>
        </div>
      </section>

      <main className="section" id="modules">
        <div className="section-tete">
          <div>
            <h2>Modules de calcul</h2>
            <p>Choisissez un calcul : les résultats se mettent à jour à chaque saisie, avec le taux de travail de chaque vérification.</p>
          </div>
        </div>
        <nav className="grille" aria-label="Modules de calcul">
          {modules.map(m => (
            <a key={m.id} className="module" href={`/calculs#${m.id}`}>
              <span className="icone" aria-hidden="true">{ICONES[m.id]}</span>
              <span className="norme">{m.norme}</span>
              <h3>{m.titre}</h3>
              <p>{m.texte}</p>
              <span className="ouvrir">Ouvrir le module <span aria-hidden="true">→</span></span>
            </a>
          ))}
        </nav>
      </main>

      <footer className="pied">
        <div className="pied-in">
          <span className="avert">Outil d'essai : à valider avant tout usage professionnel.</span>
          <span>ATM Conception industrielle</span>
        </div>
      </footer>
    </div>
  );
}
