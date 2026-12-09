// Accueil « Votre guide génie civil » : bandeau photo, présentation et choix du domaine (composant client Domaines).

import Domaines from "./Domaines.js";
import { DOMAINES } from "./domaines-data.js";
import Marque from "./Marque.js";
import Fond from "./Fond.js";
import Vue3D from "./Vue3D.js";
import Assistant from "./Assistant.js";
import AccesRapide, { BoutonDomaines } from "./AccesRapide.js";

export const metadata = {
  title: "Votre guide génie civil — Accueil",
};

const css = `
.accueil {
  --marine:#0b1f3a; --marine-2:#13325c; --acier:#1f5fa8; --acier-clair:#e8f0fa;
  --fond:#f4f6f9; --surface:#fff; --texte:#14213d; --discret:#5b6577; --bord:#dfe4ec;
  position:relative; z-index:1; min-height:100vh; background:transparent; color:var(--texte);
  font-family:"Inter",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;
  -webkit-font-smoothing:antialiased;
}
.accueil *, .accueil *::before, .accueil *::after { box-sizing:border-box; }
html, body { margin:0; color-scheme:light; }

/* Barre supérieure */
.accueil .barre { position:absolute; inset:0 0 auto; z-index:2; }
.accueil .barre-in { max-width:1180px; margin:0 auto; display:flex; align-items:center; justify-content:space-between;
  gap:16px; padding:18px clamp(16px,4vw,32px); }
.accueil .marque-nom { font-size:1.08rem; font-weight:500; letter-spacing:-.01em; white-space:nowrap; }
.accueil .marque-nom strong { font-weight:750; }
.accueil .lien-barre { color:#fff; text-decoration:none; font-weight:600; font-size:.92rem; padding:9px 16px;
  border:1px solid rgba(255,255,255,.45); border-radius:999px; background:rgba(255,255,255,.08);
  backdrop-filter:blur(6px); -webkit-backdrop-filter:blur(6px); transition:background .15s, border-color .15s; }
.accueil .lien-barre:hover, .accueil .lien-barre:focus-visible { background:rgba(255,255,255,.18); border-color:#fff; outline:none; }

/* Bandeau */
.accueil .hero { position:relative; overflow:hidden; color:#fff;
  min-height:clamp(520px, 78vh, 720px); display:flex; align-items:flex-end;
  background:transparent; }
.accueil .hero-in { position:relative; width:100%; max-width:1180px; margin:0 auto; display:grid;
  grid-template-columns:minmax(0,1.15fr) minmax(0,1fr); gap:24px; align-items:center;
  padding:120px clamp(16px,4vw,32px) clamp(40px,7vw,72px); }
.accueil .hero-vue { border:1px solid rgba(92,200,255,.22); border-radius:20px; background:rgba(10,24,38,.55); padding:10px; }
.accueil .hero-vue .v3d { height:320px; }
.accueil .hero-vue p { margin:6px 8px 4px; font:500 .74rem ui-monospace,"SF Mono",Menlo,Consolas,monospace; letter-spacing:.06em; color:#8fb0cc; }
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
.accueil button.btn, .accueil button.lien-barre { font:inherit; cursor:pointer; }
.accueil button.btn { border:0; font-weight:700; }
.accueil .acces { margin-top:22px; max-width:620px; }
.accueil .acces-recherche { position:relative; display:flex; align-items:center; gap:10px; height:54px; padding:0 14px 0 16px; border-radius:14px;
  background:rgba(255,255,255,.1); border:1px solid rgba(255,255,255,.28); backdrop-filter:blur(8px); transition:border-color .15s, background .15s; }
.accueil .acces-recherche:focus-within { border-color:#5cc8ff; background:rgba(10,24,38,.7); box-shadow:0 0 0 4px rgba(92,200,255,.18); }
.accueil .acces-recherche > svg { width:20px; height:20px; color:#9cc3f0; flex:none; }
.accueil .acces-recherche input { flex:1; min-width:0; height:100%; background:none; border:0; outline:none; color:#fff; font:inherit; font-size:1rem; }
.accueil .acces-recherche input::placeholder { color:#a9c1d8; }
.accueil .acces-effacer { background:none; border:0; color:#a9c1d8; font-size:1.4rem; cursor:pointer; line-height:1; padding:4px; }
.accueil .acces-liste, .accueil .acces-vide { position:absolute; z-index:20; left:0; right:0; top:calc(100% + 8px); margin:0; padding:6px; list-style:none;
  background:#0d1e2f; border:1px solid rgba(92,200,255,.35); border-radius:14px; box-shadow:0 18px 40px rgba(0,0,0,.45); }
.accueil .acces-vide { padding:14px 16px; color:#a9c1d8; font-size:.9rem; }
.accueil .acces-liste a { display:flex; align-items:center; gap:12px; padding:9px 10px; border-radius:10px; color:#fff; text-decoration:none; }
.accueil .acces-liste a.actif { background:rgba(92,200,255,.16); }
.accueil .acces-ic { width:34px; height:34px; flex:none; display:grid; place-items:center; border-radius:9px; background:rgba(92,200,255,.12); color:#5cc8ff; }
.accueil .acces-ic svg { width:20px; height:20px; }
.accueil .acces-t { flex:1; min-width:0; display:flex; flex-direction:column; }
.accueil .acces-t small { color:#8fb0cc; font-size:.78rem; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.accueil .acces-domaines { display:flex; flex-wrap:wrap; gap:8px; margin-top:14px; }
.accueil .acces-domaines button { display:inline-flex; align-items:center; gap:7px; height:36px; padding:0 12px; border-radius:999px; cursor:pointer;
  font:inherit; font-size:.84rem; font-weight:600; color:#e8f2fb; background:rgba(255,255,255,.07); border:1px solid rgba(255,255,255,.2); transition:background .15s, border-color .15s; }
.accueil .acces-domaines button:hover, .accueil .acces-domaines button:focus-visible { background:rgba(92,200,255,.18); border-color:#5cc8ff; outline:none; }
.accueil .acces-domaines svg { width:16px; height:16px; color:#5cc8ff; }
.accueil .acces-domaines em { font-style:normal; font-size:.72rem; color:#8fb0cc; background:rgba(0,0,0,.25); border-radius:999px; padding:1px 7px; }
.accueil .section, .accueil .pied { content-visibility:auto; contain-intrinsic-size:auto 900px; }
.accueil .btn.secondaire:hover { background:rgba(255,255,255,.16); }
.accueil .chiffres { display:flex; flex-wrap:wrap; gap:clamp(18px,4vw,48px); margin:40px 0 0; padding:22px 0 0;
  border-top:1px solid rgba(255,255,255,.2); }
.accueil .chiffres div { min-width:120px; }
.accueil .chiffres dt { font-size:1.6rem; font-weight:750; letter-spacing:-.01em; }
.accueil .chiffres dd { margin:2px 0 0; font-size:.86rem; color:rgba(255,255,255,.75); }

/* Modules */
.accueil .section { max-width:1180px; margin:0 auto; padding:clamp(40px,7vw,72px) clamp(16px,4vw,32px); }
.accueil .section-tete { display:flex; flex-wrap:wrap; align-items:flex-end; justify-content:space-between; gap:12px; margin-bottom:26px; }
.accueil .section-tete { color:#fff; }
.accueil .section-tete p { color:#a9c1d8 !important; }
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
.accueil div.module { position:relative; display:flex; flex-direction:column; gap:10px; padding:22px; min-height:150px;
  background:transparent; border:1px dashed var(--bord); border-radius:16px; color:var(--discret); }
.accueil div.module h3 { margin:6px 0 0; font-size:1.02rem; color:var(--texte); }
.accueil div.module p { margin:0; font-size:.9rem; line-height:1.5; }
.accueil div.module .icone { background:#eef1f5; color:var(--discret); }
.accueil .groupe + .groupe { margin-top:48px; }
.accueil .groupe h3.titre-groupe { margin:0; font-size:1.2rem; outline:none; color:#fff; }
.accueil .tete-groupe { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:8px 16px; margin-bottom:14px; }
.accueil .retour-domaines { font:inherit; font-size:.88rem; font-weight:600; color:#fff; background:rgba(92,200,255,.14); border:1px solid rgba(92,200,255,.55);
  border-radius:999px; padding:6px 14px; cursor:pointer; }
.accueil .retour-domaines:hover, .accueil .retour-domaines:focus-visible { background:rgba(92,200,255,.22); }
.accueil .groupe p.texte-groupe { margin:0 0 18px; color:var(--discret); font-size:.93rem; }
.accueil .domaines { display:grid; grid-template-columns:repeat(auto-fit, minmax(min(100%, 380px), 1fr)); gap:20px; margin-bottom:34px; }
.accueil button.domaine { position:relative; display:flex; flex-direction:column; align-items:flex-start; gap:10px; text-align:left;
  padding:28px; min-height:240px; font:inherit; color:inherit; cursor:pointer; background:var(--surface);
  border:1px solid var(--bord); border-radius:20px; box-shadow:0 1px 2px rgba(16,24,40,.04);
  transition:transform .18s, box-shadow .18s, border-color .18s; }
.accueil button.domaine:hover { transform:translateY(-3px); border-color:#b9cde6; box-shadow:0 14px 32px rgba(16,40,80,.12); }
.accueil button.domaine:focus-visible { outline:3px solid #9cc3f0; outline-offset:2px; }
.accueil button.domaine.actif { border-color:var(--acier); box-shadow:0 0 0 2px var(--acier) inset, 0 14px 32px rgba(16,40,80,.12); }
.accueil .icone.grande { width:60px; height:60px; border-radius:16px; }
.accueil .icone.grande svg { width:34px; height:34px; }
.accueil .titre-domaine { font-size:1.4rem; font-weight:750; letter-spacing:-.01em; margin-top:4px; }
.accueil .texte-domaine { color:var(--discret); line-height:1.55; flex:1; }
.accueil .compte { font-size:.85rem; font-weight:600; color:var(--texte); }
.accueil button.domaine .ouvrir { margin-top:4px; }
.accueil .chevron { margin-left:4px; }
.accueil .norme { position:absolute; top:22px; right:22px; font-size:.72rem; font-weight:600; color:var(--discret);
  background:var(--fond); border:1px solid var(--bord); padding:4px 8px; border-radius:999px; }

/* Pied de page */
.accueil .pied { border-top:1px solid rgba(92,200,255,.18); background:rgba(8,18,30,.86); }
.accueil .pied-in { max-width:1180px; margin:0 auto; padding:22px clamp(16px,4vw,32px);
  display:flex; flex-wrap:wrap; gap:8px 24px; justify-content:space-between; font-size:.85rem; color:#a9c1d8; }
.accueil .avert { display:inline-flex; align-items:center; gap:8px; }
.accueil .avert::before { content:""; width:8px; height:8px; border-radius:50%; background:#d99a00; flex:none; }

@media (max-width:900px) {
  .accueil .hero-in { grid-template-columns:1fr; }
  .accueil .hero-vue .v3d { height:240px; }
}
@media (max-width:640px) {
  .accueil .marque-nom { font-size:.95rem; }
  .accueil .lien-barre { padding:8px 12px; font-size:.85rem; }
  .accueil .btn { flex:1 1 100%; }
}
@media (prefers-reduced-motion: reduce) {
  .accueil * { transition:none !important; }
}`;

export default function Accueil() {
  return (
    <>
    <Fond />
    <div className="accueil">
      <style dangerouslySetInnerHTML={{ __html: css }} />

      <header className="barre">
        <div className="barre-in">
          <Marque taille={44} clair />
          <BoutonDomaines className="lien-barre">Choisir un calcul</BoutonDomaines>
        </div>
      </header>

      <section className="hero">
        <div className="hero-in">
          <div>
          <ul className="surtitre">
            <li>Charpente métallique et bois</li><li>Béton armé et fondations</li><li>Eurocodes et annexes nationales françaises</li>
          </ul>
          <h1>Votre guide génie civil</h1>
          <p className="chapo">
            Actions, charpente métallique, béton armé, fondations et charpente bois selon les Eurocodes : choisissez un domaine, puis l'élément à calculer.
            Résultats instantanés, taux de travail de chaque vérification, détail des calculs et note copiable.
          </p>
          <div className="appels">
            {/* Défilement par script : une ancre #domaines serait prise pour une rubrique par la version page unique. */}
            <BoutonDomaines>Choisir un domaine <span aria-hidden="true">↓</span></BoutonDomaines>
          </div>
          <AccesRapide />
          <dl className="chiffres">
            <div><dt>{DOMAINES.length}</dt><dd>domaines</dd></div>
            <div><dt>{DOMAINES.reduce((n, d) => n + d.modules.filter(m => m.pret).length, 0)}</dt><dd>éléments de calcul</dd></div>
            <div><dt>EC 0 · 1 · 2 · 3 · 5 · 7</dt><dd>Eurocodes, AN françaises</dd></div>
          </dl>
          </div>
          <figure className="hero-vue" style={{ margin: 0 }}>
            <Vue3D module="portique" legende="portique de hangar sous vent" sansCotes />
            <p>VUE 3D · PORTIQUE DE HANGAR SOUS VENT</p>
          </figure>
        </div>
      </section>

      <main className="section" id="domaines">
        <div className="section-tete">
          <div>
            <h2>Domaines de calcul</h2>
            <p>Cliquez sur un domaine pour accéder directement à ses éléments à calculer.</p>
          </div>
        </div>
        <Domaines />
      </main>

      <footer className="pied">
        <div className="pied-in">
          <span className="avert">Outil d'essai : à valider avant tout usage professionnel.</span>
          <span>Votre guide génie civil</span>
        </div>
      </footer>
    </div>
    <Assistant />
    </>
  );
}
