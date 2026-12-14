import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { PageFicheCandidat } from "./components/FicheCandidat";
import { lireFicheDepuisHash } from "./accompagnement/ficheCandidat";
import { PageSimulateur } from "./components/SimulateurFreelance";
import { PageAutoEvaluation } from "./components/AutoEvaluation";
import "./styles.css";

// Un lien de fiche candidat (#candidat=…) ouvre la fiche seule, sans l'outil interne.
const ficheCandidat = window.location.hash.startsWith("#candidat=");
// #simulateur-freelance : le simulateur seul, comme un module à intégrer (page de l'école, iframe).
const simulateurSeul =
  window.location.hash === "#simulateur-freelance" || /^\/simulateur\/?$/.test(window.location.pathname);
if (simulateurSeul) document.title = "Simulateur freelance · École Cube";
// /auto-evaluation : relecture IA du profil LinkedIn et de la landing page, page publique pour la boîte à outils Grimp.
const autoEvaluation = /^\/auto-evaluation\/?$/.test(window.location.pathname);
if (autoEvaluation) document.title = "Auto-évaluation de ton profil · École Cube";

// Un autre lien de fiche collé dans le même onglet : on recharge pour l'afficher.
window.addEventListener("hashchange", () => {
  if (ficheCandidat || simulateurSeul || window.location.hash.startsWith("#candidat=") || window.location.hash === "#simulateur-freelance")
    window.location.reload();
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {ficheCandidat ? (
      <PageFicheCandidat fiche={lireFicheDepuisHash(window.location.hash)} />
    ) : autoEvaluation ? (
      <PageAutoEvaluation />
    ) : simulateurSeul ? (
      <PageSimulateur autonome />
    ) : (
      <App />
    )}
  </StrictMode>,
);
