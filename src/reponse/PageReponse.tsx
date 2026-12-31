import { useEffect, useState } from "react";
import { lireVue, repondre, type Decision, type Vue } from "./reponse";

/**
 * Page publique /reponse/<jeton> : un alumni ou une entreprise dit si l'échange a eu lieu et si le profil est retenu.
 * Seul un clic sur un bouton enregistre une réponse : certains antivirus de messagerie ouvrent les liens tout seuls.
 */
export function PageReponse({ jeton }: { jeton: string | null }) {
  const [vue, setVue] = useState<Vue | null | undefined>(jeton ? undefined : null);
  const [panne, setPanne] = useState(false);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState(false);

  useEffect(() => {
    if (jeton) lireVue(jeton).then(setVue, () => setPanne(true));
  }, [jeton]);

  const choisir = async (appel: boolean, decision: Decision | null = null) => {
    if (!jeton) return;
    setEnvoi(true);
    setErreur(false);
    try {
      const suite = await repondre(jeton, appel, decision);
      if (suite) setVue(suite);
      else setErreur(true);
    } catch {
      setErreur(true);
    } finally {
      setEnvoi(false);
    }
  };

  return (
    <div className="rep-page">
      <main className="rep-carte" aria-live="polite">
        <p className="rep-ecole">
          <img src="/logo.svg" alt="" width="28" height="28" />
          Pôle carrière · École Cube
        </p>
        {panne ? (
          <>
            <h1>La page ne répond pas</h1>
            <p>Réessayez dans un instant, ou répondez simplement au mail reçu.</p>
          </>
        ) : vue === undefined ? (
          <p>Un instant…</p>
        ) : vue === null ? (
          <>
            <h1>Lien non reconnu</h1>
            <p>Ce lien n'existe pas ou n'est plus valable. Il suffit de répondre au mail reçu.</p>
          </>
        ) : (
          <Question vue={vue} envoi={envoi} erreur={erreur} choisir={choisir} />
        )}
      </main>
    </div>
  );
}

function Question(p: {
  vue: Vue;
  envoi: boolean;
  erreur: boolean;
  choisir: (appel: boolean, decision?: Decision) => Promise<void>;
}) {
  const { vue, envoi, erreur, choisir } = p;
  const client = vue.cote === "client";
  const autre = client ? vue.personne : (vue.entreprise ?? "l'entreprise");
  const repondu = !vue.clos && (vue.appel === false || vue.decision !== null);
  const bouton = (libelle: string, action: () => void, choisi = false, fort = false) => (
    <button type="button" className={fort ? "fort" : ""} disabled={envoi} aria-pressed={choisi} onClick={action}>
      {libelle}
      {choisi && " ✓"}
    </button>
  );

  return (
    <>
      <p className="rep-titre">{vue.titre}</p>
      {vue.clos ? (
        <>
          <h1>C'est déjà noté</h1>
          <p>{client ? "Merci pour votre retour." : "Merci pour ton retour."}</p>
        </>
      ) : vue.appel !== true ? (
        <>
          <h1>
            {client ? "Avez-vous échangé avec " : "As-tu échangé avec "}
            {autre}&nbsp;?
          </h1>
          <div className="rep-choix">
            {bouton("Oui, l'échange a eu lieu", () => void choisir(true), false, true)}
            {bouton("Pas encore", () => void choisir(false), vue.appel === false)}
          </div>
        </>
      ) : (
        <>
          <h1>{client ? "Retenez-vous son profil" : "Ton profil est-il retenu"}&nbsp;?</h1>
          <div className="rep-choix">
            {bouton("Oui", () => void choisir(true, "oui"), vue.decision === "oui", true)}
            {bouton("Non", () => void choisir(true, "non"), vue.decision === "non")}
            {bouton("Pas encore décidé", () => void choisir(true, "attente"), vue.decision === "attente")}
          </div>
        </>
      )}
      {repondu && (
        <p className="rep-merci">
          {client
            ? "Merci, votre réponse est enregistrée. Vous pouvez la modifier ici avec ce même lien."
            : "Merci, ta réponse est enregistrée. Tu peux la modifier ici avec ce même lien."}
        </p>
      )}
      {erreur && (
        <p className="rep-erreur" role="alert">
          La réponse n'est pas passée. {client ? "Répondez simplement au mail reçu." : "Réponds simplement au mail reçu."}
        </p>
      )}
    </>
  );
}
