import { describe, expect, it } from "vitest";
import {
  chiffresDeParametres,
  completeChannelConnection,
  createChannel,
  createContact,
  prisma,
  setChannelConfigStatus,
  tenantDb,
  upsertChannelConfig,
} from "../src/index";

// CE QUE LA PAGE PARAMÈTRES COMPTE (M44.1) : les boîtes reliées, celles qui
// sont à reconnecter, les contacts et les groupes de l'annuaire.

async function decor(email: string) {
  const account = await prisma.account.create({
    data: { email, firstName: "Vincent", lastName: "Morin" },
  });
  const db = tenantDb(account.id);
  let n = 0;
  const boite = async (
    type: "email" | "whatsapp",
    etat: "connected" | "error" | "pending" | "disabled" | null,
    reliee = true,
  ) => {
    const canal = await createChannel(db, {
      name: `Boîte ${++n}`,
      type,
      identifier:
        type === "email" ? `boite${n}@exemple.test` : `+3360000000${n}`,
    });
    if (etat) {
      await upsertChannelConfig(db, canal.id, {
        provider: type === "email" ? "gmail" : "unipile",
        status: "pending",
        connectionData: null,
      });
      if (reliee) {
        await completeChannelConnection(db, canal.id, {
          externalAccountId: `compte-${n}`,
          identifier: canal.identifier,
        });
      }
      await setChannelConfigStatus(db, canal.id, etat);
    }
    return canal;
  };
  return { account, db, boite };
}

describe("les chiffres de la page Paramètres", () => {
  it("un compte neuf ne compte rien", async () => {
    const { db } = await decor("parametres-1@relvo.test");
    expect(await chiffresDeParametres(db)).toEqual({
      activites: 0,
      boitesEmail: 0,
      whatsapp: false,
      boitesAReconnecter: 0,
      contacts: 0,
      groupes: 0,
    });
  });

  it("compte les boîtes reliées — pas un canal jamais connecté", async () => {
    const { db, boite } = await decor("parametres-2@relvo.test");
    await boite("email", "connected");
    await boite("email", "connected");
    // Le jeu de démonstration : un canal sans configuration compte.
    await boite("email", null);
    // On a ouvert la page du fournisseur, puis on est revenu : rien n'est relié.
    await boite("email", "pending", false);
    await boite("whatsapp", "connected");
    expect(await chiffresDeParametres(db)).toMatchObject({
      boitesEmail: 3,
      whatsapp: true,
      boitesAReconnecter: 0,
    });
  });

  it("une boîte est à reconnecter quand son accès ne tient plus — ni en cours de connexion, ni désactivée", async () => {
    const { db, boite } = await decor("parametres-3@relvo.test");
    await boite("email", "connected");
    await boite("email", "error");
    await boite("email", "pending");
    await boite("email", "disabled");
    await boite("whatsapp", "error");
    expect(await chiffresDeParametres(db)).toMatchObject({
      boitesEmail: 4,
      whatsapp: true,
      boitesAReconnecter: 2,
    });
  });

  it("compte les contacts et les groupes de la messagerie, ignorés compris", async () => {
    const { account, db, boite } = await decor("parametres-4@relvo.test");
    const whatsapp = await boite("whatsapp", "connected");
    await createContact(db, { lastName: "Baron" });
    await createContact(db, { lastName: "Benali" });
    for (const [key, type, status] of [
      ["g1", "whatsapp_group", "active"],
      ["g2", "whatsapp_group", "ignored"],
      ["d1", "whatsapp_direct", "active"],
    ] as const) {
      await prisma.conversation.create({
        data: {
          accountId: account.id,
          channelId: whatsapp.id,
          type,
          key,
          title: key,
          status,
        },
      });
    }
    expect(await chiffresDeParametres(db)).toMatchObject({
      contacts: 2,
      groupes: 2,
    });
  });

  it("ne compte rien d'un autre compte", async () => {
    const a = await decor("parametres-5@relvo.test");
    const b = await decor("parametres-6@relvo.test");
    await a.boite("email", "error");
    await createContact(a.db, { lastName: "Baron" });
    expect(await chiffresDeParametres(b.db)).toEqual({
      activites: 0,
      boitesEmail: 0,
      whatsapp: false,
      boitesAReconnecter: 0,
      contacts: 0,
      groupes: 0,
    });
  });
});
