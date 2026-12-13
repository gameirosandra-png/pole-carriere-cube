import { useState } from "react";
import { formatDate } from "../dates";
import { devinerPoste } from "../accompagnement/salaire";
import {
  HYPOTHESES_DEFAUT,
  MICRO_2026,
  euros,
  positionMarche,
  simulerDepuisRevenu,
  simulerDepuisTjm,
  type HypothesesFreelance,
} from "../accompagnement/freelance";
import { METIERS_FREELANCE, situerTjm } from "../accompagnement/metiersFreelance";

type Mode = "revenu" | "tjm";

interface Curseur {
  cle: keyof HypothesesFreelance;
  libelle: string;
  min: number;
  max: number;
  pas: number;
  format: (v: number) => string;
  aide?: string;
}

const CURSEURS: Curseur[] = [
  { cle: "joursParSemaine", libelle: "Jours travaillés par semaine", min: 1, max: 5, pas: 0.5, format: (v) => `${String(v).replace(".", ",")} j` },
  { cle: "semainesConges", libelle: "Semaines de congés par an", min: 0, max: 12, pas: 1, format: (v) => `${v} sem.` },
  {
    cle: "tauxFacturation",
    libelle: "Part du temps facturée",
    min: 0.4,
    max: 1,
    pas: 0.05,
    format: (v) => `${Math.round(v * 100)} %`,
    aide: "Le reste : prospection, devis, administratif, formation. Au démarrage, 60 à 70 % est réaliste.",
  },
  { cle: "heuresParJour", libelle: "Heures par jour", min: 4, max: 10, pas: 0.5, format: (v) => `${String(v).replace(".", ",")} h` },
  {
    cle: "fraisMensuels",
    libelle: "Frais pro par mois",
    min: 0,
    max: 1000,
    pas: 10,
    format: (v) => euros(v),
    aide: "Logiciels, assurance RC Pro, banque, comptabilité, matériel.",
  },
  { cle: "dureeMission", libelle: "Durée typique d'une mission", min: 1, max: 60, pas: 1, format: (v) => `${v} j` },
];

/**
 * Simulateur de revenus freelance, côté apprenant : il fait ses propres essais
 * (« je veux 3 000 € net, combien de jours, quel TJM ? »). Utilisable seul, comme un module à intégrer.
 */
export function SimulateurFreelance({
  posteVise = "Product Builder",
  choixMetier = false,
}: {
  posteVise?: string;
  /** Page publique : l'apprenant choisit son métier (toutes formations). */
  choixMetier?: boolean;
}) {
  const [mode, setMode] = useState<Mode>("revenu");
  const [metierId, setMetierId] = useState(METIERS_FREELANCE[0].id);
  const [h, setH] = useState<HypothesesFreelance>(HYPOTHESES_DEFAUT);
  const [tjmChoisi, setTjmChoisi] = useState(350);
  const maj = <K extends keyof HypothesesFreelance>(cle: K, v: HypothesesFreelance[K]) => setH((x) => ({ ...x, [cle]: v }));

  const s = mode === "revenu" ? simulerDepuisRevenu(h) : simulerDepuisTjm(h, tjmChoisi);
  const metier = METIERS_FREELANCE.find((m) => m.id === metierId) ?? METIERS_FREELANCE[0];
  const marche = choixMetier
    ? { position: situerTjm(s.tjm, metier), min: metier.tjmMin, max: metier.tjmMax, libelle: metier.libelle }
    : positionMarche(s.tjm, devinerPoste(posteVise));
  const r = s.repartition;
  const total = Math.max(1, r.cotisations + r.impot + r.frais + Math.max(0, r.net));
  const part = (n: number) => `${Math.max(0, (n / total) * 100)}%`;

  return (
    <div className="simulateur">
      <div className="simulateur-modes" role="group" aria-label="Type de simulation">
        <button className={mode === "revenu" ? "actif" : ""} aria-pressed={mode === "revenu"} onClick={() => setMode("revenu")}>
          Je vise un revenu
        </button>
        <button className={mode === "tjm" ? "actif" : ""} aria-pressed={mode === "tjm"} onClick={() => setMode("tjm")}>
          Je fixe mon TJM
        </button>
      </div>

      <div className="simulateur-grille">
        <div className="simulateur-reglages">
          {choixMetier && (
            <label className="champ simulateur-metier">
              <span>Mon métier visé</span>
              <select value={metierId} onChange={(e) => setMetierId(e.target.value)} aria-label="Métier visé">
                {METIERS_FREELANCE.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.libelle}
                  </option>
                ))}
              </select>
              <small className="secondaire">Formations : {metier.formations}</small>
            </label>
          )}
          {mode === "revenu" ? (
            <label className="champ simulateur-principal">
              <span>Ce que je veux dans ma poche chaque mois</span>
              <div className="simulateur-saisie">
                <input
                  type="range"
                  min={1000}
                  max={8000}
                  step={100}
                  value={h.netMensuel}
                  onChange={(e) => maj("netMensuel", Number(e.target.value))}
                  aria-label="Revenu net mensuel visé"
                />
                <strong>{euros(h.netMensuel)}</strong>
              </div>
            </label>
          ) : (
            <label className="champ simulateur-principal">
              <span>Mon taux journalier (TJM)</span>
              <div className="simulateur-saisie">
                <input
                  type="range"
                  min={100}
                  max={900}
                  step={10}
                  value={tjmChoisi}
                  onChange={(e) => setTjmChoisi(Number(e.target.value))}
                  aria-label="TJM facturé"
                />
                <strong>{euros(tjmChoisi)}</strong>
              </div>
            </label>
          )}

          {CURSEURS.map((c) => (
            <label key={c.cle} className="champ">
              <span>{c.libelle}</span>
              <div className="simulateur-saisie">
                <input
                  type="range"
                  min={c.min}
                  max={c.max}
                  step={c.pas}
                  value={h[c.cle] as number}
                  onChange={(e) => maj(c.cle, Number(e.target.value) as never)}
                  aria-label={c.libelle}
                />
                <strong>{c.format(h[c.cle] as number)}</strong>
              </div>
              {c.aide && <small className="secondaire">{c.aide}</small>}
            </label>
          ))}

          <label className="case">
            <input
              type="checkbox"
              checked={h.versementLiberatoire}
              onChange={(e) => maj("versementLiberatoire", e.target.checked)}
            />
            Payer l'impôt au fil de l'eau (versement libératoire, 2,2 %)
          </label>
          <label className="champ champ-court">
            <span>Taux de cotisations sociales</span>
            <div className="simulateur-saisie">
              <input
                type="number"
                min={10}
                max={40}
                step={0.1}
                value={Math.round(h.tauxCotisations * 1000) / 10}
                onChange={(e) => maj("tauxCotisations", Number(e.target.value) / 100)}
                aria-label="Taux de cotisations sociales en pourcentage"
              />
              <strong>%</strong>
            </div>
          </label>
        </div>

        <div className="simulateur-resultats" aria-live="polite">
          <div className="simulateur-chiffre">
            <span>{mode === "revenu" ? "TJM à facturer" : "Ce qui te reste chaque mois"}</span>
            <strong className="simulateur-reponse">{mode === "revenu" ? euros(s.tjm) : euros(s.netMensuel)}</strong>
            <small>
              {mode === "revenu" ? `par jour, soit ${euros(s.tauxHoraire)} de l'heure` : `pour ${euros(s.tjm)} par jour facturé`}
            </small>
          </div>

          <dl className="simulateur-details">
            <div>
              <dt>Jours facturés</dt>
              <dd>{String(s.joursFacturesMois).replace(".", ",")} / mois</dd>
            </div>
            <div>
              <dt>Missions</dt>
              <dd>
                {String(s.missionsParMois).replace(".", ",")} / mois
              </dd>
            </div>
            <div>
              <dt>Chiffre d'affaires</dt>
              <dd>{euros(s.caMensuel)} / mois</dd>
            </div>
            <div>
              <dt>Sur l'année</dt>
              <dd>{euros(s.caAnnuel)}</dd>
            </div>
          </dl>

          <div className="simulateur-barre" role="img" aria-label={`Sur ${euros(s.caAnnuel)} facturés par an : ${euros(r.cotisations)} de cotisations, ${euros(r.impot)} d'impôt, ${euros(r.frais)} de frais, ${euros(r.net)} pour toi`}>
            <span className="part-net" style={{ width: part(r.net) }} />
            <span className="part-cotisations" style={{ width: part(r.cotisations) }} />
            {r.impot > 0 && <span className="part-impot" style={{ width: part(r.impot) }} />}
            <span className="part-frais" style={{ width: part(r.frais) }} />
          </div>
          <ul className="simulateur-legende">
            <li>
              <span className="pastille-net" aria-hidden="true" />
              Pour toi : {euros(r.net)} / an
            </li>
            <li>
              <span className="pastille-cotisations" aria-hidden="true" />
              Cotisations : {euros(r.cotisations)}
            </li>
            {r.impot > 0 && (
              <li>
                <span className="pastille-impot" aria-hidden="true" />
                Impôt : {euros(r.impot)}
              </li>
            )}
            <li>
              <span className="pastille-frais" aria-hidden="true" />
              Frais : {euros(r.frais)}
            </li>
          </ul>

          <p className={`simulateur-marche marche-${marche.position}`}>
            {marche.position === "dans"
              ? `Dans la fourchette du marché junior ${marche.libelle.toLowerCase()} (${marche.min} à ${marche.max} €/jour).`
              : marche.position === "au-dessus"
                ? `Au-dessus du marché junior ${marche.libelle.toLowerCase()} (${marche.min} à ${marche.max} €/jour) : facture plus de jours, baisse tes frais, ou vise un revenu plus progressif.`
                : `Sous le marché junior ${marche.libelle.toLowerCase()} (${marche.min} à ${marche.max} €/jour) : tu peux viser plus haut.`}
          </p>
          {choixMetier && (
            <p className="simulateur-source-marche">
              Fourchette junior observée en 2026 :{" "}
              {metier.sources.map((src, i) => (
                <span key={src.url}>
                  {i > 0 && " · "}
                  <a href={src.url} target="_blank" rel="noreferrer">
                    {src.nom}
                  </a>
                </span>
              ))}
              . Un ordre de grandeur, pas un tarif imposé : ton expérience d'avant compte.
            </p>
          )}
          {s.depassePlafond && (
            <p className="simulateur-alerte">
              Plus de {euros(MICRO_2026.plafondCA)} par an : au-delà, la micro-entreprise ne suffit plus. Une société
              (EURL, SASU) est à étudier avec un expert-comptable.
            </p>
          )}
          {!s.depassePlafond && s.depasseTVA && (
            <p className="simulateur-alerte">
              Plus de {euros(MICRO_2026.seuilTVA)} par an : tu devras facturer la TVA (20 %) en plus de ton TJM. Ça ne
              change pas ce qui te reste, mais ça change le prix pour un client particulier.
            </p>
          )}
        </div>
      </div>

      <p className="note-methode">
        Estimation pour une micro-entreprise en activité libérale, avant impôt sur le revenu (sauf versement libératoire).
        Taux et seuils 2026 vérifiés le {formatDate(MICRO_2026.verifieLe)} {MICRO_2026.verifieLe.slice(0, 4)} :{" "}
        {MICRO_2026.sources.map((src, i) => (
          <span key={src.url}>
            {i > 0 && " · "}
            <a href={src.url} target="_blank" rel="noreferrer">
              {src.nom}
            </a>
          </span>
        ))}
        . Information, pas un conseil juridique ou fiscal : pour un cas précis, un expert-comptable.
      </p>
    </div>
  );
}

/** Page « Simulateur freelance » dans le menu de l'outil interne. */
export function PageSimulateur({ autonome = false }: { autonome?: boolean }) {
  if (autonome) return <PageSimulateurPublique />;
  return (
    <section aria-labelledby="titre-simulateur">
      <header className="entete-page">
        <p className="fc-sur-titre">Outil apprenant · à faire en séance ou en autonomie</p>
        <h1 id="titre-simulateur">Simulateur freelance</h1>
        <p className="sous-titre">
          « Je veux 3 000 € dans ma poche chaque mois : quel TJM, combien de jours, combien de missions ? » Chacun fait
          ses propres essais, chiffres 2026 sourcés à l'appui.
        </p>
      </header>
      <SimulateurFreelance />
    </section>
  );
}

/**
 * Page publique (/simulateur ou #simulateur-freelance), à partager aux apprenants et alumni
 * de toutes les formations, par exemple depuis la boîte à outils Grimp.
 * Aucun compte, aucune donnée enregistrée : tout se calcule dans le navigateur.
 */
export function PageSimulateurPublique() {
  return (
    <div className="simu-public">
      <header className="simu-hero">
        <div className="simu-hero-carte">
          <p className="simu-eyebrow">École Cube · Pôle carrière</p>
          <h1 id="titre-simulateur">Combien facturer en freelance ?</h1>
          <p>
            Tu sors d'une formation No-Code, IA, Growth ou d'un parcours compétences et tu envisages le freelance ? Indique
            ce que tu veux gagner chaque mois : le simulateur te donne ton TJM, le nombre de jours à facturer et ce que
            coûtent les cotisations.
          </p>
          <ul className="simu-promesses">
            <li>Gratuit, sans compte</li>
            <li>Rien n'est enregistré</li>
            <li>Chiffres 2026 sourcés</li>
          </ul>
        </div>
        <span className="simu-carre" aria-hidden="true" />
      </header>

      <main className="simu-corps" aria-labelledby="titre-simulateur">
        <SimulateurFreelance choixMetier />

        <section className="simu-cta">
          <div>
            <h2>Une question sur ton projet freelance ?</h2>
            <p>
              Écris-moi sur Grimp : <strong>Tableau de bord › Besoin d'accompagnement ?</strong> Dis-moi ton métier, ton
              TJM simulé et ce qui te bloque, je te réponds par écrit.
            </p>
          </div>
        </section>
      </main>

      <footer className="simu-pied">
        <p>
          Outil conçu par <strong>Sandra Gameiro</strong>, responsable carrière à l'École Cube. Mis à disposition des
          apprenants et alumni de l'école.
        </p>
        <p className="secondaire">
          Aucune donnée personnelle collectée ni conservée : les calculs restent dans ton navigateur. Estimation
          indicative, pas un conseil juridique ou fiscal.
        </p>
      </footer>
    </div>
  );
}
