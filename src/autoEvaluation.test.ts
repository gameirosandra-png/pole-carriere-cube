import { describe, expect, it } from "vitest";
import { CRITERES, htmlEnTexte, ipInterdite, lireDemande, lireResultat, plafondAtteint, urlValide } from "../supabase/functions/auto-evaluation/logique";

const profil = "Product Builder No-Code | J'automatise les opérations des PME avec Make et Airtable. ".repeat(3);

const mail = { email: "Lea.Martin@exemple.fr " };

describe("lireDemande", () => {
  it("exige un mail valide", () => {
    expect(lireDemande({ linkedinTexte: profil })).toEqual({ erreur: expect.stringContaining("mail") });
    expect(lireDemande({ linkedinTexte: profil, email: "pas-un-mail" })).toEqual({ erreur: expect.stringContaining("mail") });
  });
  it("met le mail en minuscules", () => {
    const r = lireDemande({ ...mail, linkedinTexte: profil });
    expect("demande" in r && r.demande.email).toBe("lea.martin@exemple.fr");
  });
  it("refuse une demande vide", () => {
    expect(lireDemande({ ...mail })).toEqual({ erreur: expect.stringContaining("au moins") });
  });
  it("accepte un profil collé seul et borne les champs inconnus", () => {
    const r = lireDemande({ ...mail, linkedinTexte: profil, metier: "Pirate", recherche: "?" });
    expect("demande" in r && r.demande.metier).toBe("Autre");
    expect("demande" in r && r.demande.recherche).toBe("Les deux");
  });
  it("refuse un profil trop court", () => {
    expect(lireDemande({ ...mail, linkedinTexte: "Bonjour" })).toEqual({ erreur: expect.stringContaining("trop court") });
  });
  it("refuse une adresse LinkedIn ou non web comme landing page", () => {
    expect("erreur" in lireDemande({ ...mail, landingUrl: "https://www.linkedin.com/in/quelquun" })).toBe(true);
    expect("erreur" in lireDemande({ ...mail, landingUrl: "javascript:alert(1)" })).toBe(true);
  });
  it("vérifie que le fichier est bien un PDF", () => {
    expect(lireDemande({ ...mail, linkedinPdf: "aGVsbG8=" })).toEqual({ erreur: "Ce fichier n'est pas un PDF." });
    const r = lireDemande({ ...mail, linkedinPdf: "data:application/pdf;base64,JVBERi0xLjQK" });
    expect("demande" in r && r.demande.linkedinPdf).toBe("JVBERi0xLjQK");
  });
  it("refuse un PDF trop lourd", () => {
    expect(lireDemande({ ...mail, linkedinPdf: "JVBER" + "A".repeat(3_400_000) })).toEqual({ erreur: expect.stringContaining("trop lourd") });
  });
});

describe("sécurité de la lecture des pages", () => {
  it("n'accepte que http(s) public, sans identifiants ni port exotique", () => {
    expect(urlValide("https://mon-portfolio.fr")).toBe(true);
    expect(urlValide("ftp://site.fr")).toBe(false);
    expect(urlValide("https://user:mdp@site.fr")).toBe(false);
    expect(urlValide("http://site.fr:8080")).toBe(false);
    expect(urlValide("http://localhost")).toBe(false);
  });
  it("bloque les IP privées et locales", () => {
    for (const ip of ["127.0.0.1", "10.0.0.5", "192.168.1.1", "172.16.0.1", "169.254.169.254", "::1", "fd00::1", "::ffff:127.0.0.1"])
      expect(ipInterdite(ip), ip).toBe(true);
    for (const ip of ["76.76.21.21", "2606:4700::6810:84e5"]) expect(ipInterdite(ip), ip).toBe(false);
  });
});

describe("htmlEnTexte", () => {
  it("garde titre, description et texte, sans scripts", () => {
    const r = htmlEnTexte(
      `<html><head><title>Léa &amp; Co</title><meta name="description" content="J'aide les PME"></head>
       <body><script>var x=1</script><h1>Je construis vos outils</h1><p>Make&nbsp;et Airtable</p><a>Prendre RDV</a></body></html>`,
    );
    expect(r.titre).toBe("Léa & Co");
    expect(r.description).toBe("J'aide les PME");
    expect(r.texte).toBe("Je construis vos outils\nMake et Airtable\nPrendre RDV");
  });
});

describe("lireResultat", () => {
  const brut = {
    synthese: "Bon titre. Chantier : les preuves.",
    criteres: [
      { id: "titre", note: 7, constat: "Clair", conseil: "Ajoute la cible" },
      { id: "proposition", note: 2, constat: "Flou", conseil: "Dis pour qui" },
      { id: "inconnu", note: 4, constat: "x", conseil: "y" },
    ],
    actions: [
      { titre: "A", pourquoi: "p", exemple: "e" },
      { titre: "B", pourquoi: "p", exemple: "e" },
      { titre: "C", pourquoi: "p", exemple: "e" },
      { titre: "D", pourquoi: "p", exemple: "e" },
    ],
    reecritures: { titreLinkedin: "Product Builder | …", propositionValeur: "J'aide…" },
  };

  it("borne les notes, garde la grille complète et 3 actions", () => {
    const r = lireResultat(brut, { linkedin: true, landing: false });
    expect(r.criteres).toHaveLength(CRITERES.length);
    expect(r.criteres.find((c) => c.id === "titre")?.note).toBe(4);
    expect(r.criteres.find((c) => c.id === "proposition")?.note).toBe(0); // landing non fournie : non évalué
    expect(r.criteres.find((c) => c.id === "coherence")?.niveau).toBe("Non évalué");
    expect(r.actions.map((a) => a.titre)).toEqual(["A", "B", "C"]);
  });
  it("calcule la note globale sur les seuls critères évalués", () => {
    const r = lireResultat(brut, { linkedin: true, landing: true });
    // seuls titre (4) et proposition (2) ont une note : (4 + 2) / 8 = 75 %
    expect(r.noteGlobale).toBe(75);
  });
  it("vide la réécriture du titre si LinkedIn n'est pas fourni", () => {
    expect(lireResultat(brut, { linkedin: false, landing: true }).reecritures.titreLinkedin).toBe("");
  });
  it("rejette une réponse sans action", () => {
    expect(() => lireResultat({ ...brut, actions: [] }, { linkedin: true, landing: true })).toThrow();
  });
});

describe("plafondAtteint", () => {
  const zero = { aujourdhuiGlobal: 0, personne24h: 0, personne30j: 0 };
  it("laisse passer sous les plafonds", () => expect(plafondAtteint(zero)).toBeNull());
  it("bloque au plafond global du jour", () => expect(plafondAtteint({ ...zero, aujourdhuiGlobal: 30 })).toContain("plafond du jour"));
  it("bloque à 1 analyse par personne et par jour", () => expect(plafondAtteint({ ...zero, personne24h: 1 })).toContain("analyse du jour"));
  it("bloque à 3 analyses par personne sur 30 jours", () => expect(plafondAtteint({ ...zero, personne30j: 3 })).toContain("3 analyses du mois"));
});
