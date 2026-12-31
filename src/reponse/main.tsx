import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { PageReponse } from "./PageReponse";
import { lireJeton } from "./reponse";
import "./reponse.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <PageReponse jeton={lireJeton(window.location.pathname)} />
  </StrictMode>,
);
