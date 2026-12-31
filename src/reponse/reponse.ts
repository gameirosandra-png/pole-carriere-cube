// Réponse après la présentation d'un profil : le lien personnel ne donne accès qu'à cette seule présentation.
// Les règles (validité, réponses possibles) sont dans la base ; la clé ci-dessous est publique par nature.
const BASE = "https://rprnngzrikebikjqivzg.supabase.co/rest/v1/rpc";
const CLE_PUBLIQUE = "sb_publishable_lDIBVXvJImNFMSor8vKrvg_Matchhc8";

export type Decision = "oui" | "non" | "attente";
export interface Vue {
  cote: "client" | "alumni";
  titre: string;
  entreprise: string | null;
  personne: string;
  appel: boolean | null;
  decision: Decision | null;
  clos: boolean;
}

/** Le jeton de /reponse/<jeton>, ou null si l'adresse est incomplète. */
export function lireJeton(chemin: string): string | null {
  const m = /^\/reponse\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\/?$/i.exec(chemin);
  return m ? m[1] : null;
}

async function appeler(fonction: string, corps: object): Promise<Vue | null> {
  const r = await fetch(`${BASE}/${fonction}`, {
    method: "POST",
    headers: { apikey: CLE_PUBLIQUE, "content-type": "application/json" },
    body: JSON.stringify(corps),
  });
  if (!r.ok) throw new Error(`Réponse ${r.status}`);
  return (await r.json()) as Vue | null;
}

export const lireVue = (jeton: string) => appeler("match_public", { p_jeton: jeton });
export const repondre = (jeton: string, appel: boolean, decision: Decision | null) =>
  appeler("match_repondre", { p_jeton: jeton, p_appel: appel, p_decision: decision });
