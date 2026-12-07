"use client";

// Assistant Eurocodes : bouton flottant et panneau de conversation, sur l'accueil et dans toutes les rubriques.
// Deux voies d'accès à Claude :
// - application Next.js : route serveur /api/assistant (clé d'API côté serveur, réponse en flux) ;
// - page unique publiée sur claude.ai (élément #app) : capacité « sample » de la page, sans clé.
// Les réponses sont mises en forme par un petit moteur Markdown sans HTML brut (aucun innerHTML).
import { useEffect, useRef, useState } from "react";
import { CONSIGNE, HISTORIQUE_MAX, QUESTION_MAX } from "../lib/assistant/consigne.js";

const EXEMPLES = [
  "Démontre la vérification au déversement d'un IPE 300 en S355, portée 6 m, charge répartie 20 kN/m à l'ELU.",
  "Quelle est la longueur d'ancrage d'un HA16 en béton C25/30, bonnes conditions d'adhérence ?",
  "Comment calcule-t-on la portance d'une semelle selon la NF P 94-261 (méthode pressiométrique) ?",
  "Quelles combinaisons ELU et ELS utiliser pour un bâtiment courant (EN 1990, AN française) ?",
];

// ---------- Mise en forme ----------

// Texte en ligne : **gras**, *italique*, `code`, [lien](url), indices X_{Ed} et exposants x^{2}
function enLigne(texte, cle = "l") {
  const morceaux = [];
  const motif = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)\s]+\)|_\{[^}]+\}|\^\{[^}]+\}|(?<=[A-Za-zα-ωΑ-Ω])_[A-Za-z0-9]{1,5}(?:,[A-Za-z0-9]{1,5})*|\*[^*\s][^*]*\*)/g;
  let dernier = 0, m, i = 0;
  while ((m = motif.exec(texte))) {
    if (m.index > dernier) morceaux.push(texte.slice(dernier, m.index));
    const t = m[0], k = `${cle}-${i++}`;
    if (t.startsWith("**")) morceaux.push(<strong key={k}>{enLigne(t.slice(2, -2), k)}</strong>);
    else if (t.startsWith("`")) morceaux.push(<code key={k}>{t.slice(1, -1)}</code>);
    else if (t.startsWith("[")) {
      const [, lib, url] = t.match(/^\[([^\]]+)\]\(([^)\s]+)\)$/);
      const sur = url.startsWith("/") || url.startsWith("#") || url.startsWith("https://");
      morceaux.push(sur ? <a key={k} href={url} {...(url.startsWith("https://") ? { target: "_blank", rel: "noreferrer" } : {})}>{lib}</a> : lib);
    } else if (t.startsWith("_{")) morceaux.push(<sub key={k}>{t.slice(2, -1)}</sub>);
    else if (t.startsWith("_")) morceaux.push(<sub key={k}>{t.slice(1)}</sub>);
    else if (t.startsWith("^{")) morceaux.push(<sup key={k}>{t.slice(2, -1)}</sup>);
    else morceaux.push(<em key={k}>{enLigne(t.slice(1, -1), k)}</em>);
    dernier = m.index + t.length;
  }
  if (dernier < texte.length) morceaux.push(texte.slice(dernier));
  return morceaux;
}

// Bloc de calcul : indices et exposants mis en forme, le reste tel quel (police à chasse fixe)
const ligneCalcul = (l, k) => {
  const out = []; let d = 0, m, i = 0; const re = /_\{([^}]+)\}|\^\{([^}]+)\}/g;
  while ((m = re.exec(l))) {
    if (m.index > d) out.push(l.slice(d, m.index));
    out.push(m[1] != null ? <sub key={`${k}-${i++}`}>{m[1]}</sub> : <sup key={`${k}-${i++}`}>{m[2]}</sup>);
    d = m.index + m[0].length;
  }
  out.push(l.slice(d));
  return out;
};

export function MiseEnForme({ texte }) {
  const lignes = texte.replace(/\r/g, "").split("\n");
  const blocs = [];
  let i = 0, n = 0;
  while (i < lignes.length) {
    const l = lignes[i], k = `b${n++}`;
    if (l.trim().startsWith("```")) {
      const corps = []; i++;
      while (i < lignes.length && !lignes[i].trim().startsWith("```")) corps.push(lignes[i++]);
      i++;
      blocs.push(<pre key={k}>{corps.map((c, j) => <span key={j}>{ligneCalcul(c, `${k}-${j}`)}{"\n"}</span>)}</pre>);
    } else if (/^\s*\|/.test(l)) {
      const rangs = [];
      while (i < lignes.length && /^\s*\|/.test(lignes[i])) rangs.push(lignes[i++]);
      const cellules = r => r.trim().replace(/^\||\|$/g, "").split("|").map(c => c.trim());
      const corps = rangs.filter(r => !/^\s*\|?\s*:?-{2,}/.test(r)).map(cellules);
      const [tete, ...reste] = corps;
      blocs.push(
        <div className="as-table" key={k}><table>
          <thead><tr>{tete.map((c, j) => <th key={j}>{enLigne(c, `${k}h${j}`)}</th>)}</tr></thead>
          <tbody>{reste.map((r, a) => <tr key={a}>{r.map((c, j) => <td key={j}>{enLigne(c, `${k}-${a}-${j}`)}</td>)}</tr>)}</tbody>
        </table></div>,
      );
    } else if (/^#{1,4}\s/.test(l)) {
      blocs.push(<h4 key={k}>{enLigne(l.replace(/^#+\s/, ""), k)}</h4>); i++;
    } else if (/^\s*([-*•]|\d+[.)])\s/.test(l)) {
      const ordonnee = /^\s*\d/.test(l), items = [];
      while (i < lignes.length && /^\s*([-*•]|\d+[.)])\s/.test(lignes[i])) items.push(lignes[i++].replace(/^\s*([-*•]|\d+[.)])\s/, ""));
      const L = ordonnee ? "ol" : "ul";
      blocs.push(<L key={k}>{items.map((t, j) => <li key={j}>{enLigne(t, `${k}-${j}`)}</li>)}</L>);
    } else if (!l.trim()) { i++; }
    else {
      const para = [];
      while (i < lignes.length && lignes[i].trim() && !/^(\s*\||#{1,4}\s|\s*```|\s*([-*•]|\d+[.)])\s)/.test(lignes[i])) para.push(lignes[i++]);
      blocs.push(<p key={k}>{para.map((t, j) => <span key={j}>{j > 0 && <br />}{enLigne(t, `${k}-${j}`)}</span>)}</p>);
    }
  }
  return <>{blocs}</>;
}

// ---------- Accès à Claude ----------

// Page unique publiée sur claude.ai : capacité « sample » (null si indisponible)
let sampleEnAttente = null;
const sampleArtifact = () => {
  if (typeof window === "undefined" || !document.getElementById("app") || !window.claude?.use) return Promise.resolve(null);
  sampleEnAttente ??= window.claude.use("sample").catch(() => null);
  return sampleEnAttente;
};

async function interroger(historique, contexte, signal, surTexte) {
  const sample = await sampleArtifact();
  if (sample) {
    // Sans mémoire : la consigne est jointe à la première question
    const entree = historique.map((m, j) => ({
      role: m.role,
      content: j === 0 ? `${CONSIGNE}\n\n---\n\n${m.content}` : m.content,
    }));
    if (contexte) entree[entree.length - 1] = { ...entree.at(-1), content: `${entree.at(-1).content}\n\n(Module ouvert dans l'application : ${contexte})` };
    try {
      const r = await sample(entree, { modelTier: "complex", cache: false, signal, onText: ({ text }) => surTexte(text) });
      return r.text + (r.truncated ? "\n\n*Réponse tronquée : posez une question plus ciblée.*" : "");
    } catch (e) {
      if (signal.aborted) throw e;
      throw new Error(e?.code === "not_granted" ? "Accès à Claude refusé pour cette page."
        : e?.code === "rate_limited" ? "Trop de demandes en ce moment : réessayez dans une minute." : "Le service n'a pas répondu.");
    }
  }
  if (typeof document !== "undefined" && document.getElementById("app"))
    throw new Error("L'assistant n'est pas accessible dans cette vue : ouvrez la page sur claude.ai et autorisez l'accès à Claude.");
  const r = await fetch("/api/assistant", {
    method: "POST", signal, headers: { "content-type": "application/json" },
    body: JSON.stringify({ messages: historique, contexte }),
  });
  if (!r.ok) {
    let msg = `Erreur ${r.status}.`;
    try { msg = (await r.json()).erreur ?? msg; } catch { /* réponse non JSON */ }
    throw new Error(msg);
  }
  const lecteur = r.body.getReader(), dec = new TextDecoder();
  let texte = "";
  for (;;) {
    const { done, value } = await lecteur.read();
    if (done) break;
    texte += dec.decode(value, { stream: true });
    surTexte(texte);
  }
  return texte;
}

// ---------- Composant ----------

export default function Assistant({ contexte }) {
  const [ouvert, setOuvert] = useState(false);
  const [messages, setMessages] = useState([]);           // { role, content }
  const [saisie, setSaisie] = useState("");
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState("");
  const arret = useRef(null), fil = useRef(null), champ = useRef(null);

  useEffect(() => { if (ouvert) champ.current?.focus(); }, [ouvert]);
  useEffect(() => { const f = fil.current; if (f) f.scrollTop = f.scrollHeight; }, [messages, enCours]);
  useEffect(() => {
    if (!ouvert) return;
    const echap = e => { if (e.key === "Escape") setOuvert(false); };
    window.addEventListener("keydown", echap);
    return () => window.removeEventListener("keydown", echap);
  }, [ouvert]);

  const envoyer = async question => {
    const q = (question ?? saisie).trim().slice(0, QUESTION_MAX);
    if (!q || enCours) return;
    const historique = [...messages, { role: "user", content: q }].slice(-HISTORIQUE_MAX);
    setMessages([...historique, { role: "assistant", content: "" }]);
    setSaisie(""); setErreur(""); setEnCours(true);
    const ctrl = new AbortController(); arret.current = ctrl;
    const maj = texte => setMessages(ms => [...ms.slice(0, -1), { role: "assistant", content: texte }]);
    try {
      maj(await interroger(historique, contexte, ctrl.signal, maj));
    } catch (e) {
      if (ctrl.signal.aborted) setMessages(ms => (ms.at(-1)?.content ? ms : ms.slice(0, -2)));
      else { setErreur(e.message || "Erreur inattendue."); setMessages(ms => ms.slice(0, -2)); setSaisie(q); }   // question rendue pour réessayer
    } finally {
      setEnCours(false); arret.current = null;
    }
  };

  const copier = t => navigator.clipboard?.writeText(t).catch(() => {});

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      {!ouvert && (
        <button type="button" className="as-bouton" onClick={() => setOuvert(true)} aria-haspopup="dialog">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z" /><path d="M8 9h8M8 12h5" /></svg>
          <span>Assistant Eurocodes</span>
        </button>
      )}
      {ouvert && (
        <section className="as-panneau" role="dialog" aria-modal="false" aria-label="Assistant Eurocodes">
          <header className="as-tete">
            <div>
              <div className="as-titre">Assistant Eurocodes</div>
              <div className="as-sous">Réponses et démonstrations selon les Eurocodes et les normes NF</div>
            </div>
            {messages.length > 0 && !enCours && (
              <button type="button" className="as-icone" onClick={() => { setMessages([]); setErreur(""); }} title="Nouvelle conversation" aria-label="Nouvelle conversation">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.3-5.6M4 4v4h4" /></svg>
              </button>
            )}
            <button type="button" className="as-icone" onClick={() => setOuvert(false)} title="Fermer" aria-label="Fermer l'assistant">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
            </button>
          </header>

          <div className="as-fil" ref={fil} aria-live="polite">
            {messages.length === 0 && (
              <div className="as-accueil">
                <p>Posez une question de calcul ou de conception : l'assistant cite les articles des normes, donne les formules et fait l'application numérique.</p>
                {contexte && <p className="as-ctx">Module ouvert : <strong>{contexte}</strong></p>}
                <div className="as-exemples">
                  {EXEMPLES.map(x => <button type="button" key={x} onClick={() => envoyer(x)}>{x}</button>)}
                </div>
              </div>
            )}
            {messages.map((m, j) => (
              <div key={j} className={`as-msg ${m.role === "user" ? "as-user" : "as-ia"}`}>
                {m.role === "user" ? <p>{m.content}</p>
                  : m.content ? <MiseEnForme texte={m.content} />
                  : <p className="as-attente"><span /><span /><span /> Analyse des normes…</p>}
                {m.role === "assistant" && m.content && !(enCours && j === messages.length - 1) && (
                  <button type="button" className="as-copier" onClick={() => copier(m.content)}>Copier</button>
                )}
              </div>
            ))}
            {erreur && <p className="as-erreur" role="alert">{erreur}</p>}
          </div>

          <form className="as-saisie" onSubmit={e => { e.preventDefault(); envoyer(); }}>
            <label htmlFor="as-question" className="as-masque">Votre question</label>
            <textarea id="as-question" ref={champ} rows={2} value={saisie} maxLength={QUESTION_MAX}
              placeholder="Ex. : vérifier un poteau HEA 200 de 4 m sous 600 kN…"
              onChange={e => setSaisie(e.target.value)}
              onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); envoyer(); } }} />
            {enCours
              ? <button type="button" className="as-envoi" onClick={() => arret.current?.abort()}>Arrêter</button>
              : <button type="submit" className="as-envoi" disabled={!saisie.trim()}>Envoyer</button>}
          </form>
          <p className="as-avert">Réponses générées par une IA : vérifiez les références dans le texte officiel des normes avant tout usage professionnel.</p>
        </section>
      )}
    </>
  );
}

const CSS = `
.as-bouton { position:fixed; right:max(18px, env(safe-area-inset-right)); bottom:max(18px, env(safe-area-inset-bottom)); z-index:60;
  display:inline-flex; align-items:center; gap:10px; min-height:52px; padding:0 20px 0 16px; border:0; border-radius:999px; cursor:pointer;
  background:#5cc8ff; color:#0a1826; font:650 .95rem Inter,system-ui,sans-serif; box-shadow:0 10px 30px rgba(0,0,0,.35); }
.as-bouton:hover { background:#86d7ff; }
.as-bouton:focus-visible { outline:3px solid #fff; outline-offset:2px; }
.as-bouton svg, .as-icone svg { width:22px; height:22px; fill:none; stroke:currentColor; stroke-width:1.8; stroke-linecap:round; stroke-linejoin:round; }
.as-panneau { position:fixed; right:16px; bottom:16px; top:16px; z-index:60; width:min(520px, calc(100vw - 32px));
  display:flex; flex-direction:column; border-radius:20px; overflow:hidden; background:#0e2033; color:#e3eef9;
  border:1px solid rgba(92,200,255,.3); box-shadow:0 24px 70px rgba(0,0,0,.5); font-family:Inter,system-ui,sans-serif; }
.as-tete { display:flex; align-items:center; gap:6px; padding:14px 14px 12px 18px; border-bottom:1px solid rgba(92,200,255,.18); background:#0a1826; }
.as-tete > div { flex:1; min-width:0; }
.as-titre { font-weight:700; font-size:1.02rem; color:#fff; }
.as-sous { font-size:.76rem; color:#8fb0cc; }
.as-icone { width:40px; height:40px; border-radius:10px; border:0; background:transparent; color:#a9c1d8; cursor:pointer; display:grid; place-items:center; }
.as-icone:hover, .as-icone:focus-visible { background:rgba(92,200,255,.14); color:#fff; outline:none; }
.as-fil { flex:1; overflow-y:auto; padding:16px; display:flex; flex-direction:column; gap:12px; }
.as-accueil p { margin:0 0 10px; font-size:.9rem; line-height:1.55; color:#c4d6e8; }
.as-ctx strong { color:#5cc8ff; }
.as-exemples { display:flex; flex-direction:column; gap:8px; }
.as-exemples button { text-align:left; padding:10px 12px; border-radius:12px; border:1px solid rgba(92,200,255,.25); background:rgba(92,200,255,.06);
  color:#dcebfa; font:inherit; font-size:.85rem; line-height:1.45; cursor:pointer; }
.as-exemples button:hover, .as-exemples button:focus-visible { background:rgba(92,200,255,.16); border-color:#5cc8ff; outline:none; }
.as-msg { position:relative; max-width:100%; font-size:.9rem; line-height:1.6; }
.as-user { align-self:flex-end; max-width:88%; padding:10px 14px; border-radius:14px 14px 4px 14px; background:#5cc8ff; color:#0a1826; }
.as-user p { margin:0; white-space:pre-wrap; }
.as-ia { padding:12px 14px 30px; border-radius:14px 14px 14px 4px; background:#f4f6f9; color:#14213d; }
.as-ia p { margin:0 0 8px; } .as-ia p:last-child { margin-bottom:0; }
.as-ia h4 { margin:12px 0 6px; font-size:.95rem; color:#0b1f3a; } .as-ia h4:first-child { margin-top:0; }
.as-ia ul, .as-ia ol { margin:0 0 8px; padding-left:20px; } .as-ia li { margin:2px 0; }
.as-ia a { color:#1f5fa8; font-weight:600; }
.as-ia code { font:.84em ui-monospace,"SF Mono",Menlo,Consolas,monospace; background:#e6ebf2; padding:1px 5px; border-radius:5px; }
.as-ia pre { margin:0 0 8px; padding:10px 12px; border-radius:10px; background:#0e2033; color:#e3eef9; overflow-x:auto;
  font:.82rem/1.7 ui-monospace,"SF Mono",Menlo,Consolas,monospace; white-space:pre; }
.as-ia sub, .as-ia sup { font-size:.72em; }
.as-table { overflow-x:auto; margin:0 0 8px; }
.as-ia table { border-collapse:collapse; font-size:.84rem; width:100%; }
.as-ia th, .as-ia td { border:1px solid #d5dde8; padding:6px 8px; text-align:left; vertical-align:top; }
.as-ia th { background:#e8f0fa; }
.as-copier { position:absolute; right:8px; bottom:6px; border:0; background:none; color:#1f5fa8; font:600 .76rem Inter,system-ui,sans-serif; cursor:pointer; padding:4px 6px; border-radius:6px; }
.as-copier:hover { background:#e8f0fa; }
.as-attente { color:#5b6577; display:flex; align-items:center; gap:4px; }
.as-attente span { width:6px; height:6px; border-radius:50%; background:#1f5fa8; animation:as-point 1.2s ease-in-out infinite; }
.as-attente span:nth-child(2) { animation-delay:.2s; } .as-attente span:nth-child(3) { animation-delay:.4s; margin-right:6px; }
@keyframes as-point { 0%,100% { opacity:.25; } 50% { opacity:1; } }
.as-erreur { margin:0; padding:10px 12px; border-radius:10px; background:#fdecea; color:#b42318; font-size:.86rem; }
.as-saisie { display:flex; gap:8px; padding:12px; border-top:1px solid rgba(92,200,255,.18); background:#0a1826; }
.as-saisie textarea { flex:1; min-height:48px; max-height:160px; resize:vertical; padding:10px 12px; border-radius:12px; border:1px solid rgba(92,200,255,.3);
  background:#0e2033; color:#fff; font:inherit; font-size:.92rem; line-height:1.4; }
.as-saisie textarea::placeholder { color:#7f9bb5; }
.as-saisie textarea:focus { outline:none; border-color:#5cc8ff; box-shadow:0 0 0 3px rgba(92,200,255,.2); }
.as-envoi { flex:none; min-width:96px; min-height:48px; border:0; border-radius:12px; background:#5cc8ff; color:#0a1826; font:650 .92rem Inter,system-ui,sans-serif; cursor:pointer; }
.as-envoi:disabled { opacity:.45; cursor:not-allowed; }
.as-envoi:focus-visible { outline:3px solid #fff; outline-offset:2px; }
.as-avert { margin:0; padding:0 14px 12px; background:#0a1826; font-size:.72rem; color:#8fb0cc; }
.as-masque { position:absolute; width:1px; height:1px; overflow:hidden; clip:rect(0 0 0 0); }
@media (max-width:640px) {
  .as-panneau { inset:0; width:auto; border-radius:0; }
  .as-bouton span { display:none; }
  .as-bouton { padding:0; width:56px; justify-content:center; }
}
@media (prefers-reduced-motion: reduce) { .as-attente span { animation:none; } }
@media print { .as-bouton, .as-panneau { display:none; } }`;
