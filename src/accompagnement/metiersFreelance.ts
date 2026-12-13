// Fourchettes de TJM junior par métier, pour la page publique du simulateur.
// Elle sert à TOUTES les formations (No-Code, IA, Growth, parcours compétences, formations courtes),
// pas seulement aux Product Builders. Chiffres indicatifs, sourcés et datés, à revoir chaque année.
// Quand deux sources divergent, on garde la plus prudente pour le bas de fourchette.

import { REFERENTIEL, SOURCES_SALAIRE } from "./salaire";

export interface MetierFreelance {
  id: string;
  libelle: string;
  /** Formation(s) Cube qui y mènent, pour que chacun se retrouve. */
  formations: string;
  tjmMin: number;
  tjmMax: number;
  sources: { nom: string; url: string }[];
}

const depuisReferentiel = (id: string, formations: string): MetierFreelance => {
  const r = REFERENTIEL.find((x) => x.id === id)!;
  return {
    id,
    libelle: r.libelle,
    formations,
    tjmMin: r.tjmMin,
    tjmMax: r.tjmMax,
    sources: r.sources
      .map((s) => SOURCES_SALAIRE.find((x) => x.id === s))
      .filter((s): s is NonNullable<typeof s> => !!s)
      .map((s) => ({ nom: s.titre, url: s.url })),
  };
};

export const METIERS_FREELANCE: MetierFreelance[] = [
  depuisReferentiel("productBuilder", "Product Builder No-Code"),
  depuisReferentiel("automatisation", "No-Code, IA, formations courtes Make / n8n"),
  {
    id: "consultantIA",
    libelle: "Consultant·e IA / automatisation IA",
    formations: "Formations IA, parcours compétences",
    // Codeur.com, déc. 2026 : junior 175 €, confirmé 224 €, senior 294 €.
    tjmMin: 175,
    tjmMax: 300,
    sources: [{ nom: "Codeur.com · tarif moyen des consultants IA (décembre 2026)", url: "https://www.codeur.com/consultant/ia/tarif" }],
  },
  {
    id: "growth",
    libelle: "Growth Marketer",
    formations: "Growth Marketing",
    // travail-industrie.com (sept. 2026) : 300 à 400 € ; Régie Portage (août 2026) : 380 à 460 €.
    tjmMin: 300,
    tjmMax: 460,
    sources: [
      { nom: "Travail-Industrie · simulateur TJM growth junior (septembre 2026)", url: "https://travail-industrie.com/simulateur-tjm/marketing-communication/growth-hacker/junior" },
      { nom: "Régie Portage · grille TJM freelance 2026", url: "https://www.regie-portage.fr/freelance/freelance-grille-tjm/" },
    ],
  },
  depuisReferentiel("devNoCode", "No-Code, Bubble, formations courtes"),
  depuisReferentiel("chefProjet", "Toutes formations"),
  depuisReferentiel("productOwner", "Product Builder, parcours produit"),
];

/** Où se situe un TJM par rapport à la fourchette junior d'un métier. */
export function situerTjm(tjm: number, m: MetierFreelance): "sous" | "dans" | "au-dessus" {
  return tjm < m.tjmMin ? "sous" : tjm > m.tjmMax ? "au-dessus" : "dans";
}
