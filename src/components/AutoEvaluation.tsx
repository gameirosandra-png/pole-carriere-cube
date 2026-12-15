import { useRef, useState } from "react";

/**
 * Page publique /auto-evaluation : un apprenant ou un alumni fait relire son profil LinkedIn
 * et sa landing page par l'IA, et repart avec une note par critère et 3 actions prioritaires.
 * Le calcul se fait dans la fonction Supabase « auto-evaluation » (clé IA côté serveur, rien n'est conservé).
 */

export const URL_ANALYSE = "https://rprnngzrikebikjqivzg.supabase.co/functions/v1/auto-evaluation";

const METIERS = ["Product Builder No-Code", "Growth", "Automatisation et IA", "Développement web", "Autre"];
const RECHERCHES = ["Un emploi (CDI, CDD)", "Des missions freelance", "Les deux"];
const PDF_MAX = 2_500_000;

interface Critere {
  id: string;
  libelle: string;
  support: "linkedin" | "landing" | "les-deux";
  note: number;
  niveau: string;
  constat: string;
  conseil: string;
}
interface Resultat {
  synthese: string;
  criteres: Critere[];
  actions: { titre: string; pourquoi: string; exemple: string }[];
  reecritures: { titreLinkedin: string; propositionValeur: string };
  noteGlobale: number | null;
  avertissement?: string;
}

const lireFichier = (f: File) =>
  new Promise<string>((ok, ko) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result));
    r.onerror = () => ko(new Error("lecture"));
    r.readAsDataURL(f);
  });

function BoutonCopier({ texte }: { texte: string }) {
  const [fait, setFait] = useState(false);
  return (
    <button
      type="button"
      className="ae-copier"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(texte);
          setFait(true);
          setTimeout(() => setFait(false), 1800);
        } catch {
          /* presse-papiers indisponible : la personne sélectionne le texte à la main */
        }
      }}
    >
      {fait ? "Copié ✓" : "Copier"}
    </button>
  );
}

export function PageAutoEvaluation() {
  const [email, setEmail] = useState("");
  const [metier, setMetier] = useState(METIERS[0]);
  const [recherche, setRecherche] = useState(RECHERCHES[2]);
  const [modeLinkedin, setModeLinkedin] = useState<"pdf" | "texte">("pdf");
  const [linkedinTexte, setLinkedinTexte] = useState("");
  const [pdf, setPdf] = useState<{ nom: string; data: string } | null>(null);
  const [landingUrl, setLandingUrl] = useState("");
  const [landingTexte, setLandingTexte] = useState("");
  const [voirTexteLanding, setVoirTexteLanding] = useState(false);
  const [erreur, setErreur] = useState("");
  const [enCours, setEnCours] = useState(false);
  const [resultat, setResultat] = useState<Resultat | null>(null);
  const haut = useRef<HTMLDivElement>(null);

  const choisirPdf = async (f: File | undefined) => {
    setErreur("");
    if (!f) return setPdf(null);
    if (f.type !== "application/pdf" && !f.name.toLowerCase().endsWith(".pdf")) return setErreur("Choisis un fichier PDF.");
    if (f.size > PDF_MAX) return setErreur("Ce PDF dépasse 2,5 Mo. Colle plutôt le texte de ton profil.");
    setPdf({ nom: f.name, data: await lireFichier(f) });
  };

  const envoyer = async (e: React.FormEvent) => {
    e.preventDefault();
    setErreur("");
    const avecLinkedin = modeLinkedin === "pdf" ? !!pdf : linkedinTexte.trim().length > 0;
    if (!avecLinkedin && !landingUrl.trim() && !landingTexte.trim())
      return setErreur("Ajoute au moins ton profil LinkedIn ou ta landing page.");
    setEnCours(true);
    setResultat(null);
    try {
      const rep = await fetch(URL_ANALYSE, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          metier,
          recherche,
          linkedinTexte: modeLinkedin === "texte" ? linkedinTexte : "",
          linkedinPdf: modeLinkedin === "pdf" ? pdf?.data ?? "" : "",
          landingUrl: landingUrl.trim(),
          landingTexte: voirTexteLanding ? landingTexte : "",
        }),
      });
      const corps = (await rep.json().catch(() => ({}))) as Resultat & { erreur?: string };
      if (!rep.ok || corps.erreur) throw new Error(corps.erreur || "L'analyse n'a pas abouti. Réessaie dans un instant.");
      setResultat(corps);
      if (corps.avertissement?.includes("colle le texte")) setVoirTexteLanding(true);
      setTimeout(() => document.getElementById("ae-resultat")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
    } catch (err) {
      setErreur(err instanceof Error && err.message !== "Failed to fetch" ? err.message : "Connexion impossible. Vérifie ta connexion et réessaie.");
    } finally {
      setEnCours(false);
    }
  };

  return (
    <div className="simu-public" ref={haut}>
      <header className="simu-hero">
        <div className="simu-hero-carte">
          <p className="simu-eyebrow">École Cube · Pôle carrière</p>
          <h1 id="titre-ae">Ton profil est-il prêt pour les recruteurs ?</h1>
          <p>
            Dépose ton profil LinkedIn et l'adresse de ta landing page. L'IA les relit avec la grille du pôle carrière : une note
            par critère, ce qui marche, ce qui bloque, et 3 actions à faire cette semaine, avec des exemples prêts à copier.
          </p>
          <ul className="simu-promesses">
            <li>Gratuit</li>
            <li>Résultat en 1 minute</li>
            <li>Rien n'est conservé</li>
          </ul>
        </div>
        <span className="simu-carre" aria-hidden="true" />
      </header>

      <main className="simu-corps" aria-labelledby="titre-ae">
        <form className="ae-formulaire" onSubmit={envoyer} noValidate>
          <fieldset className="ae-bloc">
            <legend>1. Toi</legend>
            <div className="ae-grille">
              <label className="ae-champ">
                <span>Mail de ton compte Grimp</span>
                <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
                <small>Sert seulement à vérifier que tu fais partie de l'école et à limiter le nombre d'analyses.</small>
              </label>
              <label className="ae-champ">
                <span>Métier visé</span>
                <select value={metier} onChange={(e) => setMetier(e.target.value)}>
                  {METIERS.map((m) => (
                    <option key={m}>{m}</option>
                  ))}
                </select>
              </label>
              <label className="ae-champ">
                <span>Tu cherches</span>
                <select value={recherche} onChange={(e) => setRecherche(e.target.value)}>
                  {RECHERCHES.map((m) => (
                    <option key={m}>{m}</option>
                  ))}
                </select>
              </label>
            </div>
          </fieldset>

          <fieldset className="ae-bloc">
            <legend>2. Ton profil LinkedIn</legend>
            <div className="simulateur-modes" role="group" aria-label="Comment ajouter ton profil">
              <button type="button" className={modeLinkedin === "pdf" ? "actif" : ""} aria-pressed={modeLinkedin === "pdf"} onClick={() => setModeLinkedin("pdf")}>
                Déposer le PDF
              </button>
              <button type="button" className={modeLinkedin === "texte" ? "actif" : ""} aria-pressed={modeLinkedin === "texte"} onClick={() => setModeLinkedin("texte")}>
                Coller le texte
              </button>
            </div>
            {modeLinkedin === "pdf" ? (
              <div className="ae-champ">
                <div className="ae-etapes">
                  <p className="ae-etapes-titre">Récupérer le PDF de ton profil (2 minutes, sur ordinateur)</p>
                  <ol>
                    <li>
                      Ouvre <a href="https://www.linkedin.com/in/me/" target="_blank" rel="noreferrer">ton profil LinkedIn</a> (ou en haut : <strong>Moi</strong> › <strong>Voir le profil</strong>).
                    </li>
                    <li>
                      Sous ta photo et ton titre, clique sur <strong>Plus</strong> (parfois appelé <strong>Ressources</strong>).
                    </li>
                    <li>
                      Choisis <strong>Enregistrer au format PDF</strong> : le fichier arrive dans tes Téléchargements.
                    </li>
                    <li>Dépose-le juste en dessous.</li>
                  </ol>
                  <p className="ae-aide">
                    Sur téléphone, l'appli LinkedIn ne le propose pas : ouvre linkedin.com dans ton navigateur en « version ordinateur ». Pas de bouton PDF ?{" "}
                    <button type="button" className="ae-lien" onClick={() => setModeLinkedin("texte")}>
                      Colle plutôt le texte de ton profil
                    </button>
                    .
                  </p>
                </div>
                <label className="ae-depot">
                  <input type="file" accept="application/pdf,.pdf" onChange={(e) => choisirPdf(e.target.files?.[0])} />
                  <span>{pdf ? `📄 ${pdf.nom}` : "Choisir le PDF de ton profil"}</span>
                </label>
              </div>
            ) : (
              <label className="ae-champ">
                <span>Texte de ton profil</span>
                <textarea
                  rows={7}
                  value={linkedinTexte}
                  onChange={(e) => setLinkedinTexte(e.target.value)}
                  placeholder="Sur ton profil, sélectionne tout (Ctrl+A ou Cmd+A), copie, puis colle ici. Pense à retirer ton téléphone."
                />
              </label>
            )}
          </fieldset>

          <fieldset className="ae-bloc">
            <legend>3. Ta landing page ou ton portfolio</legend>
            <label className="ae-champ">
              <span>Adresse de la page</span>
              <input type="url" inputMode="url" placeholder="https://…" value={landingUrl} onChange={(e) => setLandingUrl(e.target.value)} />
            </label>
            <button type="button" className="ae-lien" onClick={() => setVoirTexteLanding((v) => !v)} aria-expanded={voirTexteLanding}>
              {voirTexteLanding ? "Ne pas coller le texte" : "Ta page est faite avec Lovable ou Bolt ? Colle plutôt son texte"}
            </button>
            {voirTexteLanding && (
              <label className="ae-champ">
                <span>Texte de ta page</span>
                <textarea rows={6} value={landingTexte} onChange={(e) => setLandingTexte(e.target.value)} placeholder="Sélectionne tout le texte de ta page (Ctrl + A), copie, colle ici." />
              </label>
            )}
          </fieldset>

          {erreur && (
            <p className="ae-erreur" role="alert">
              {erreur}
            </p>
          )}
          <div className="ae-envoi">
            <button type="submit" className="ae-bouton" disabled={enCours}>
              {enCours ? "Analyse en cours… (environ 1 minute)" : "Analyser mon profil"}
            </button>
            <p className="ae-mention">
              Pense à retirer ton téléphone et ton adresse du texte. Ton contenu est envoyé à l'IA (Claude, d'Anthropic) uniquement pour
              produire l'analyse : il n'est ni enregistré par l'école, ni utilisé pour entraîner l'IA.
            </p>
          </div>
        </form>

        {enCours && (
          <div className="ae-attente" aria-live="polite">
            L'IA lit ton profil et ta page, critère par critère…
          </div>
        )}

        {resultat && <Rapport r={resultat} />}

        <section className="simu-cta">
          <div>
            <h2>Une question après ton analyse ?</h2>
            <p>
              Écris-moi sur Grimp : <strong>Tableau de bord › Besoin d'accompagnement ?</strong> Colle ta note globale et l'action qui
              te bloque, je te réponds par écrit.
            </p>
          </div>
        </section>
      </main>

      <footer className="simu-pied">
        <p>
          Outil conçu par <strong>Sandra Gameiro</strong>, responsable carrière à l'École Cube. Mis à disposition des apprenants et
          alumni de l'école.
        </p>
        <p className="secondaire">
          LinkedIn n'est jamais consulté automatiquement : seul ce que tu déposes est analysé. Avis indicatif généré par une IA, à
          relire avec ton jugement. 1 analyse par jour et 3 par mois et par personne : prends le temps d'appliquer les conseils entre deux.
        </p>
      </footer>
    </div>
  );
}

function Rapport({ r }: { r: Resultat }) {
  const evalues = r.criteres.filter((c) => c.note > 0);
  const groupes: { titre: string; support: Critere["support"] }[] = [
    { titre: "Profil LinkedIn", support: "linkedin" },
    { titre: "Landing page", support: "landing" },
    { titre: "Les deux ensemble", support: "les-deux" },
  ];
  return (
    <section id="ae-resultat" className="ae-resultat" aria-labelledby="titre-resultat">
      <div className="ae-tete">
        {r.noteGlobale !== null && (
          <div className="ae-score" aria-label={`Note globale ${r.noteGlobale} sur 100`}>
            <strong>{r.noteGlobale}</strong>
            <span>/100</span>
          </div>
        )}
        <div>
          <h2 id="titre-resultat">Ton analyse</h2>
          <p className="ae-synthese">{r.synthese}</p>
          <p className="ae-sous">
            {evalues.length} critère{evalues.length > 1 ? "s" : ""} évalué{evalues.length > 1 ? "s" : ""} sur {r.criteres.length}
          </p>
        </div>
      </div>

      {r.avertissement && <p className="ae-avertissement">{r.avertissement}</p>}

      <h3 className="ae-h3">Tes 3 actions prioritaires</h3>
      <ol className="ae-actions">
        {r.actions.map((a, i) => (
          <li key={i}>
            <p className="ae-action-titre">{a.titre}</p>
            <p>{a.pourquoi}</p>
            {a.exemple && (
              <div className="ae-exemple">
                <p>{a.exemple}</p>
                <BoutonCopier texte={a.exemple} />
              </div>
            )}
          </li>
        ))}
      </ol>

      {(r.reecritures.titreLinkedin || r.reecritures.propositionValeur) && (
        <>
          <h3 className="ae-h3">Prêt à copier</h3>
          <div className="ae-reecritures">
            {r.reecritures.titreLinkedin && (
              <div className="ae-exemple">
                <p>
                  <span className="ae-etiquette">Titre LinkedIn</span>
                  {r.reecritures.titreLinkedin}
                </p>
                <BoutonCopier texte={r.reecritures.titreLinkedin} />
              </div>
            )}
            {r.reecritures.propositionValeur && (
              <div className="ae-exemple">
                <p>
                  <span className="ae-etiquette">Proposition de valeur</span>
                  {r.reecritures.propositionValeur}
                </p>
                <BoutonCopier texte={r.reecritures.propositionValeur} />
              </div>
            )}
          </div>
        </>
      )}

      <h3 className="ae-h3">Le détail, critère par critère</h3>
      {groupes.map((g) => (
        <div key={g.support} className="ae-groupe">
          <h4>{g.titre}</h4>
          <ul className="ae-criteres">
            {r.criteres
              .filter((c) => c.support === g.support)
              .map((c) => (
                <li key={c.id} className={`ae-critere niveau-${c.note}`}>
                  <div className="ae-critere-tete">
                    <span className="ae-critere-nom">{c.libelle}</span>
                    <span className="ae-jauge" aria-hidden="true">
                      {[1, 2, 3, 4].map((n) => (
                        <i key={n} className={n <= c.note ? "plein" : ""} />
                      ))}
                    </span>
                    <span className="ae-niveau">{c.niveau}</span>
                  </div>
                  <p>{c.constat}</p>
                  {c.conseil && (
                    <p className="ae-conseil">
                      <strong>À faire :</strong> {c.conseil}
                    </p>
                  )}
                </li>
              ))}
          </ul>
        </div>
      ))}
      <button type="button" className="ae-lien" onClick={() => window.print()}>
        Imprimer ou enregistrer en PDF
      </button>
    </section>
  );
}
