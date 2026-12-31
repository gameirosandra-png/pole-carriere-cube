import { describe, expect, it } from "vitest";
import { lireJeton } from "./reponse";

describe("lireJeton", () => {
  const jeton = "0a1b2c3d-1111-4222-8333-444455556666";
  it("lit le jeton de l'adresse", () => {
    expect(lireJeton(`/reponse/${jeton}`)).toBe(jeton);
    expect(lireJeton(`/reponse/${jeton}/`)).toBe(jeton);
  });
  it("refuse une adresse incomplète ou détournée", () => {
    for (const c of ["/reponse.html", "/reponse/", "/reponse/abc", `/reponse/${jeton}/x`, `/autre/${jeton}`])
      expect(lireJeton(c)).toBeNull();
  });
});
