// Route de l'assistant : reçoit l'historique de la conversation, interroge Claude et renvoie la réponse en flux texte.
// La clé d'API reste côté serveur (variable d'environnement ANTHROPIC_API_KEY, à définir sur Vercel).
import Anthropic from "@anthropic-ai/sdk";
import { CONSIGNE, HISTORIQUE_MAX, QUESTION_MAX } from "../../../lib/assistant/consigne.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;   // une démonstration détaillée peut prendre plus d'une minute

const reponse = (statut, erreur) =>
  new Response(JSON.stringify({ erreur }), { status: statut, headers: { "content-type": "application/json; charset=utf-8" } });

// Historique : messages { role: "user" | "assistant", content: texte }, le dernier venant de l'utilisateur
function nettoyer(brut) {
  if (!Array.isArray(brut)) return null;
  const messages = brut
    .filter(m => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string" && m.content.trim())
    .map(m => ({ role: m.role, content: m.content.slice(0, m.role === "user" ? QUESTION_MAX : 20000) }))
    .slice(-HISTORIQUE_MAX);
  while (messages.length && messages[0].role !== "user") messages.shift();
  if (!messages.length || messages.at(-1).role !== "user") return null;
  return messages;
}

export async function POST(requete) {
  if (!process.env.ANTHROPIC_API_KEY && !process.env.ANTHROPIC_AUTH_TOKEN)
    return reponse(503, "L'assistant n'est pas configuré sur ce serveur (clé d'API Anthropic absente).");

  let corps;
  try { corps = await requete.json(); } catch { return reponse(400, "Requête illisible."); }
  const messages = nettoyer(corps?.messages);
  if (!messages) return reponse(400, "Aucune question à traiter.");

  // Module ouvert par l'utilisateur : précisé à la suite de la question (le texte de la consigne reste identique, donc en cache)
  const contexte = typeof corps.contexte === "string" ? corps.contexte.slice(0, 200) : "";
  if (contexte) messages[messages.length - 1] = {
    role: "user", content: `${messages.at(-1).content}\n\n(Module ouvert dans l'application : ${contexte})`,
  };

  const client = new Anthropic();
  const flux = client.beta.messages.stream({
    model: "claude-opus-5-5",
    max_tokens: 16000,
    output_config: { effort: "high" },          // justification normative : la qualité prime
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",                         // en cas de refus par les filtres de sécurité, autre modèle
    system: [{ type: "text", text: CONSIGNE, cache_control: { type: "ephemeral" } }],
    messages,
  }, { signal: requete.signal });

  const encodeur = new TextEncoder();
  const sortie = new ReadableStream({
    async start(ctrl) {
      try {
        for await (const ev of flux) {
          if (ev.type === "content_block_delta" && ev.delta.type === "text_delta") ctrl.enqueue(encodeur.encode(ev.delta.text));
        }
        const fin = await flux.finalMessage();
        if (fin.stop_reason === "refusal") ctrl.enqueue(encodeur.encode("\n\n*Je ne peux pas répondre à cette demande.*"));
        else if (fin.stop_reason === "max_tokens") ctrl.enqueue(encodeur.encode("\n\n*Réponse tronquée : posez une question plus ciblée.*"));
      } catch (e) {
        const msg = e instanceof Anthropic.RateLimitError ? "Trop de demandes en ce moment : réessayez dans une minute."
          : e instanceof Anthropic.AuthenticationError ? "Clé d'API refusée : vérifiez la configuration du serveur."
          : e instanceof Anthropic.APIError ? `Erreur du service (${e.status ?? "réseau"}).`
          : "La connexion a été interrompue.";
        if (!requete.signal.aborted) ctrl.enqueue(encodeur.encode(`\n\n*${msg}*`));
      } finally {
        ctrl.close();
      }
    },
    cancel() { flux.abort(); },
  });

  return new Response(sortie, { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });
}
