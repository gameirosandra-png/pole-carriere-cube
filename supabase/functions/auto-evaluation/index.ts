// Edge Function « auto-evaluation » (projet Supabase helice-saas), appelée par la page publique
// https://pole-carriere-cube.vercel.app/auto-evaluation : un apprenant ou un alumni de l'École Cube fait relire
// son profil LinkedIn et sa landing page par l'IA, en autonomie, sans rendez-vous.
//
// - Accès : mail du compte Grimp obligatoire (présent dans la table alumni), plafonds par personne et par jour.
// - Le profil LinkedIn est COLLÉ ou déposé en PDF par la personne : LinkedIn n'est jamais lu automatiquement (CGU).
// - La landing page est lue depuis son adresse publique (adresses privées refusées, taille et durée bornées).
// - Rien du contenu n'est stocké ni journalisé. Seul un compteur est écrit (auto_eval_usages : empreinte du mail,
//   date, tokens) pour les plafonds et le reporting. À purger en fin de contrat Cube.
// - Clé : secret ANTHROPIC_API_KEY déjà posé (partagé avec veille-signaux). Modèle : Claude Sonnet 5.5 (choix de Sandra, 14/12).
// Sources : dépôt pole-carriere-cube, dossier supabase/functions/auto-evaluation (logique testée par Vitest).
import Anthropic from "npm:@anthropic-ai/sdk@1.20.0";
import { createClient } from "jsr:@supabase/supabase-js@2";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { consigne, htmlEnTexte, ipInterdite, LIMITES, lireDemande, lireResultat, plafondAtteint, SCHEMA, urlValide } from "./logique.ts";

const MODELE = Deno.env.get("MODELE_AUTO_EVAL") || "claude-sonnet-5-5";
const ORIGINES = ["https://pole-carriere-cube.vercel.app", "http://localhost:5173", "http://127.0.0.1:4173", "http://localhost:4173"];

const entetes = (origine: string | null) => ({
  "access-control-allow-origin": origine && (ORIGINES.includes(origine) || /^https:\/\/pole-carriere-cube-[a-z0-9-]+\.vercel\.app$/.test(origine)) ? origine : ORIGINES[0],
  "access-control-allow-methods": "POST, OPTIONS",
  "access-control-allow-headers": "content-type, authorization, apikey, x-client-info",
  vary: "origin",
});

async function empreinte(s: string) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`auto-eval:${s}`));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
}

async function lirePage(url: string): Promise<{ ok: true; titre: string; description: string; texte: string } | { ok: false; raison: string }> {
  let adresse = url;
  for (let saut = 0; saut < 4; saut++) {
    if (!urlValide(adresse)) return { ok: false, raison: "adresse refusée" };
    const hote = new URL(adresse).hostname.replace(/^\[|\]$/g, "");
    try {
      const ips = isIP(hote) ? [{ address: hote }] : await lookup(hote, { all: true });
      if (!ips.length || ips.some((i) => ipInterdite(i.address))) return { ok: false, raison: "adresse non publique" };
    } catch {
      return { ok: false, raison: "site introuvable" };
    }
    let rep: Response;
    try {
      rep = await fetch(adresse, {
        redirect: "manual",
        signal: AbortSignal.timeout(8000),
        headers: { "user-agent": "EcoleCube-AutoEvaluation/1.0 (+https://pole-carriere-cube.vercel.app/auto-evaluation)", accept: "text/html" },
      });
    } catch {
      return { ok: false, raison: "le site n'a pas répondu" };
    }
    if (rep.status >= 300 && rep.status < 400) {
      const suite = rep.headers.get("location");
      await rep.body?.cancel();
      if (!suite) return { ok: false, raison: "redirection sans adresse" };
      adresse = new URL(suite, adresse).toString();
      continue;
    }
    if (!rep.ok) return { ok: false, raison: `le site a répondu ${rep.status}` };
    if (!(rep.headers.get("content-type") ?? "").includes("html")) return { ok: false, raison: "ce n'est pas une page web" };
    const lecteur = rep.body?.getReader();
    if (!lecteur) return { ok: false, raison: "page vide" };
    const morceaux: Uint8Array[] = [];
    let total = 0;
    for (;;) {
      const { done, value } = await lecteur.read();
      if (done) break;
      total += value.byteLength;
      morceaux.push(value);
      if (total > LIMITES.pageOctets) {
        await lecteur.cancel();
        break;
      }
    }
    const tout = new Uint8Array(total);
    let pos = 0;
    for (const m of morceaux) {
      tout.set(m.subarray(0, Math.max(0, Math.min(m.byteLength, total - pos))), pos);
      pos += m.byteLength;
    }
    return { ok: true, ...htmlEnTexte(new TextDecoder().decode(tout)) };
  }
  return { ok: false, raison: "trop de redirections" };
}

Deno.serve(async (req) => {
  const cors = entetes(req.headers.get("origin"));
  const json = (status: number, corps: unknown) =>
    new Response(JSON.stringify(corps), { status, headers: { ...cors, "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.method !== "POST") return json(405, { erreur: "Méthode non permise." });

  const cle = Deno.env.get("ANTHROPIC_API_KEY");
  if (!cle) return json(503, { erreur: "L'analyse IA n'est pas encore activée. Reviens un peu plus tard !" });

  const lu = lireDemande(await req.json().catch(() => null));
  if ("erreur" in lu) return json(400, lu);
  const d = lu.demande;

  // Accès réservé à la communauté Cube : le mail doit être celui d'un compte Grimp (table alumni).
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { count: connu } = await db.from("alumni").select("id", { count: "exact", head: true }).ilike("email", d.email.replace(/[\\%_]/g, "\\$&")); // jokers échappés : « %@%.fr » ne doit rien ouvrir
  if (!connu)
    return json(403, {
      erreur: "Cette adresse ne correspond à aucun compte Grimp de l'École Cube. Utilise le mail de ton compte Grimp, ou écris-moi sur Grimp.",
    });

  // Plafonds sur 24 h glissantes pour tout le monde, et par personne sur 24 h et 30 jours.
  const hash = await empreinte(d.email);
  const maintenant = Date.now();
  const compter = async (depuis: string, avecHash: boolean) => {
    let q = db.from("auto_eval_usages").select("id", { count: "exact", head: true }).gte("created_at", depuis).eq("statut", "ok");
    if (avecHash) q = q.eq("email_hash", hash);
    return (await q).count ?? 0;
  };
  const [aujourdhuiGlobal, personne24h, personne30j] = await Promise.all([
    compter(new Date(maintenant - 864e5).toISOString(), false),
    compter(new Date(maintenant - 864e5).toISOString(), true),
    compter(new Date(maintenant - 30 * 864e5).toISOString(), true),
  ]);
  const refus = plafondAtteint({ aujourdhuiGlobal, personne24h, personne30j });
  if (refus) return json(429, { erreur: refus });

  // Landing page : le texte collé passe avant la lecture de l'adresse.
  let landing = d.landingTexte;
  let avertissement = "";
  if (!landing && d.landingUrl) {
    const page = await lirePage(d.landingUrl);
    if (!page.ok) {
      avertissement = `Ta page n'a pas pu être lue (${page.raison}). Colle son texte dans le champ prévu pour l'inclure.`;
    } else {
      landing = [page.titre && `Titre : ${page.titre}`, page.description && `Description : ${page.description}`, page.texte].filter(Boolean).join("\n");
      if (page.texte.length < LIMITES.texteUtile)
        avertissement =
          "Ta page est construite en JavaScript (Lovable, Bolt…) : l'IA n'en a lu que le titre et la description. Pour une analyse complète, colle le texte de ta page dans le champ prévu.";
    }
  }
  const evalues = { linkedin: !!(d.linkedinTexte || d.linkedinPdf), landing: landing.length >= 40 };
  if (!evalues.linkedin && !evalues.landing) return json(422, { erreur: avertissement || "Aucun contenu à analyser." });

  const contenu: Anthropic.Beta.BetaContentBlockParam[] = [];
  if (d.linkedinPdf)
    contenu.push({ type: "document", source: { type: "base64", media_type: "application/pdf", data: d.linkedinPdf }, title: "Profil LinkedIn (PDF)" });
  contenu.push({
    type: "text",
    text: [
      `Métier visé : ${d.metier}. Recherche : ${d.recherche}.`,
      d.linkedinTexte ? `<profil_linkedin>\n${d.linkedinTexte}\n</profil_linkedin>` : d.linkedinPdf ? "Le profil LinkedIn est le PDF joint." : "Profil LinkedIn : non fourni.",
      evalues.landing ? `<landing_page adresse="${d.landingUrl || "texte collé"}">\n${landing}\n</landing_page>` : "Landing page : non fournie.",
      "Évalue selon la grille et rends le JSON demandé.",
    ].join("\n\n"),
  });

  const noter = (statut: string, r?: Anthropic.Beta.BetaMessage) =>
    db.from("auto_eval_usages").insert({
      email_hash: hash,
      modele: r?.model ?? MODELE,
      tokens_entree: r?.usage.input_tokens ?? null,
      tokens_sortie: r?.usage.output_tokens ?? null,
      statut,
      supports: [evalues.linkedin && (d.linkedinPdf ? "linkedin-pdf" : "linkedin-texte"), evalues.landing && (d.landingTexte ? "landing-texte" : "landing-url")]
        .filter(Boolean)
        .join(","),
    });

  const client = new Anthropic({ apiKey: cle, maxRetries: 1, timeout: 90_000 });
  let reponse: Anthropic.Beta.BetaMessage;
  try {
    reponse = await client.beta.messages.create({
      model: MODELE,
      max_tokens: 8000,
      system: consigne(),
      output_config: { effort: "medium", format: { type: "json_schema", schema: SCHEMA } },
      // Si le modèle décline par erreur, l'API relance la même demande sur un modèle de repli.
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      messages: [{ role: "user", content: contenu }],
    } as Anthropic.Beta.MessageCreateParamsNonStreaming);
  } catch (e) {
    // On ne journalise que le type d'erreur, jamais le contenu de la personne.
    console.error("auto-evaluation : erreur IA", e instanceof Anthropic.APIError ? `${e.status} ${e.message.slice(0, 200)}` : "réseau");
    await noter("erreur");
    if (e instanceof Anthropic.RateLimitError) return json(429, { erreur: "Beaucoup de demandes en même temps. Réessaie dans une minute." });
    if (e instanceof Anthropic.BadRequestError) return json(422, { erreur: "Ce contenu n'a pas pu être analysé. Essaie de coller le texte plutôt que le PDF." });
    return json(502, { erreur: "Le service IA n'a pas répondu. Réessaie dans un instant." });
  }

  if (reponse.stop_reason === "refusal") {
    await noter("refus", reponse);
    return json(422, { erreur: "Ce contenu n'a pas pu être analysé." });
  }
  const brut = reponse.content
    .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text")
    .map((b) => b.text)
    .join("");
  try {
    const resultat = lireResultat(JSON.parse(brut), evalues);
    await noter("ok", reponse);
    return json(200, { ...resultat, avertissement });
  } catch {
    console.error("auto-evaluation : réponse IA inutilisable", reponse.stop_reason);
    await noter("erreur", reponse);
    return json(502, { erreur: "L'analyse n'a pas abouti. Relance-la." });
  }
});
