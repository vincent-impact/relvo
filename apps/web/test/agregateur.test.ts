import { describe, expect, it } from "vitest";
import { JOUR_DE_LA_FIN_DE_L_AGREGATEUR } from "@/lib/agregateur";
import { MOTS_DU_RELAIS } from "@/lib/parcours-relais";
import { MOTS_DU_PASSAGE } from "@/lib/parcours-whatsapp";
import {
  FIN_DE_L_AGREGATEUR,
  jourDeLaFinDeLAgregateur,
} from "../../../packages/db/src/domain/etapes-de-liaison";

// L'ARRÊT DE L'AGRÉGATEUR — une date, décidée par le dirigeant, dite à deux
// endroits : dans le domaine (les questions poussées, ce que le passage fait
// après elle) et sur les écrans. Ce fichier les tient d'accord.

describe("l'arrêt de l'agrégateur", () => {
  it("le lundi 4 janvier 2027, à minuit à Paris", () => {
    expect(FIN_DE_L_AGREGATEUR.toISOString()).toBe("2027-01-03T23:00:00.000Z");
    expect(jourDeLaFinDeLAgregateur()).toBe("lundi 4 janvier");
  });

  it("les écrans disent le même jour que le domaine", () => {
    expect(JOUR_DE_LA_FIN_DE_L_AGREGATEUR).toBe(jourDeLaFinDeLAgregateur());
    // Sur la feuille d'un WhatsApp et sur celle d'une boîte qu'il sert encore.
    expect(MOTS_DU_PASSAGE.feuille.phrase).toContain(
      "s’arrête le lundi 4 janvier",
    );
    expect(MOTS_DU_RELAIS.feuille.phrase).toContain(
      "s’arrête le lundi 4 janvier",
    );
  });
});
