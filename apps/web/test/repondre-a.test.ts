import { describe, expect, it } from "vitest";
import {
  boutonRepondreA,
  designer,
  repondreA,
  type MessageARepondre,
} from "@/lib/repondre-a";

// « Répondre à l'expéditeur », dans un fil à plusieurs : le nom et l'adresse
// viennent du MÊME message. Avant, le libellé prenait le nom de la fiche
// contact et l'envoi l'adresse du message — deux sources, qui pouvaient
// désigner deux personnes.

const recu = (m: Partial<MessageARepondre>): MessageARepondre => ({
  direction: "incoming",
  senderRaw: null,
  senderOwnName: null,
  replyTo: null,
  ...m,
});

describe("repondreA", () => {
  it("vise le dernier message reçu, pas le dernier message", () => {
    const r = repondreA([
      recu({ senderRaw: "julie@sogood.fr", senderOwnName: "Julie Martin" }),
      recu({ senderRaw: "Karim@SoGood.fr", senderOwnName: "Karim Benali" }),
      { ...recu({}), direction: "outgoing", senderRaw: "moi@test.fr" },
    ]);
    expect(r).toEqual({ adresse: "karim@sogood.fr", nom: "Karim Benali" });
  });

  it("deux noms sur une même adresse : le nom est celui du message auquel on répond", () => {
    const r = repondreA([
      recu({ senderRaw: "contact@sogood.fr", senderOwnName: "Julie Martin" }),
      recu({ senderRaw: "contact@sogood.fr", senderOwnName: "Karim Benali" }),
    ]);
    expect(r).toEqual({ adresse: "contact@sogood.fr", nom: "Karim Benali" });
  });

  it("avec un `Reply-To`, la réponse part là, sous le nom que cette adresse porte", () => {
    const r = repondreA([
      recu({
        senderRaw: "equipe@chantier.fr",
        senderOwnName: "Karim Benali via Équipe",
        replyTo: { raw: "karim@sogood.fr", name: "Karim Benali" },
      }),
    ]);
    expect(r).toEqual({ adresse: "karim@sogood.fr", nom: "Karim Benali" });
    // Un `Reply-To` sans nom ne prend pas celui de l'expéditeur : ce n'est pas son adresse.
    expect(
      repondreA([
        recu({
          senderRaw: "equipe@chantier.fr",
          senderOwnName: "Équipe chantier",
          replyTo: { raw: "karim@sogood.fr", name: null },
        }),
      ]),
    ).toEqual({ adresse: "karim@sogood.fr", nom: null });
  });

  it("un nom qui n'en est pas un — vide, ou l'adresse recopiée — ne compte pas", () => {
    for (const senderOwnName of [
      null,
      "  ",
      "karim@sogood.fr",
      "<KARIM@sogood.fr>",
    ]) {
      expect(
        repondreA([recu({ senderRaw: "karim@sogood.fr", senderOwnName })]),
      ).toEqual({ adresse: "karim@sogood.fr", nom: null });
    }
  });

  it("la fiche ne parle que si l'e-mail ne porte aucun nom", () => {
    const fiche = {
      senderRaw: "contact@sogood.fr",
      senderName: "Julie Martin",
    };
    expect(repondreA([recu({ ...fiche, senderOwnName: null })])).toEqual({
      adresse: "contact@sogood.fr",
      nom: "Julie Martin",
    });
    expect(
      repondreA([recu({ ...fiche, senderOwnName: "Karim Benali" })]),
    ).toEqual({ adresse: "contact@sogood.fr", nom: "Karim Benali" });
    // Et jamais pour un `Reply-To` : la fiche est celle de l'expéditeur.
    expect(
      repondreA([
        recu({ ...fiche, replyTo: { raw: "karim@perso.fr", name: null } }),
      ]),
    ).toEqual({ adresse: "karim@perso.fr", nom: null });
  });

  it("sans message reçu qui dise d'où il vient, personne à qui répondre", () => {
    expect(repondreA([])).toBeNull();
    expect(repondreA([recu({ senderOwnName: "Karim" })])).toBeNull();
    expect(
      repondreA([
        { ...recu({ senderRaw: "moi@test.fr" }), direction: "outgoing" },
      ]),
    ).toBeNull();
  });
});

describe("les libellés", () => {
  it("le bouton dit le prénom, la phrase le nom entier ; sans nom, l'adresse", () => {
    const karim = { adresse: "karim@sogood.fr", nom: "Karim Benali" };
    expect(boutonRepondreA(karim)).toBe("Répondre à Karim");
    expect(designer(karim)).toBe("Karim Benali");
    expect(boutonRepondreA({ ...karim, nom: "Benali, Karim" })).toBe(
      "Répondre à Benali",
    );
    const sansNom = { adresse: "karim@sogood.fr", nom: null };
    expect(boutonRepondreA(sansNom)).toBe("Répondre à l'expéditeur");
    expect(designer(sansNom)).toBe("karim@sogood.fr");
  });
});
