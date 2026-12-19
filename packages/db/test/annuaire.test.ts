import { describe, expect, it } from "vitest";
import {
  attachConversationToSubject,
  createActivity,
  createChannel,
  createContact,
  createSubject,
  listerAnnuaire,
  listerGroupes,
  prisma,
  setContactActivities,
  tenantDb,
} from "../src/index";

// L'ANNUAIRE (M44.5, M44.6) : chaque contact avec son rôle et les activités
// qu'il sert, dans l'ordre des activités ; les groupes de la messagerie, avec
// les activités des sujets qu'ils nourrissent ; un compte ne lit que les siens.

async function compte(email: string) {
  const account = await prisma.account.create({
    data: { email, firstName: "Vincent", lastName: "Morin" },
  });
  return { account, db: tenantDb(account.id) };
}

describe("l'annuaire", () => {
  it("donne à chaque contact son rôle et ses activités, dans l'ordre des activités", async () => {
    const { db } = await compte("annuaire-1@relvo.test");
    const comptoir = await createActivity(db, {
      name: "Le Comptoir",
      color: "teal",
    });
    const coaching = await createActivity(db, {
      name: "VM Coaching",
      color: "pink",
    });
    const anne = await createContact(db, {
      firstName: "Anne",
      lastName: "Garcia",
      company: "Crédit du Midi",
    });
    const hugo = await createContact(db, {
      firstName: "Hugo",
      lastName: "Baron",
      company: "Atelier Lumen",
    });
    await createContact(db, { lastName: "Zola" });
    await db.contact.updateMany({
      where: { id: hugo.id },
      data: { role: "supplier" },
    });
    // Posées à l'envers : l'ordre rendu est celui des activités, pas du geste.
    await setContactActivities(db, {
      contactId: anne.id,
      activityIds: [coaching.id, comptoir.id],
    });
    await setContactActivities(db, {
      contactId: hugo.id,
      activityIds: [comptoir.id],
    });

    const annuaire = await listerAnnuaire(db);
    expect(annuaire.map((c) => c.lastName)).toEqual([
      "Baron",
      "Garcia",
      "Zola",
    ]);
    const [baron, garcia, zola] = annuaire;
    expect(baron).toMatchObject({
      firstName: "Hugo",
      company: "Atelier Lumen",
      role: "supplier",
      activites: [{ id: comptoir.id, name: "Le Comptoir", color: "teal" }],
    });
    expect(garcia!.activites.map((a) => a.name)).toEqual([
      "Le Comptoir",
      "VM Coaching",
    ]);
    expect(garcia!.role).toBeNull();
    expect(zola!.activites).toEqual([]);
  });

  it("ne lit que les contacts du compte", async () => {
    const a = await compte("annuaire-2@relvo.test");
    const b = await compte("annuaire-3@relvo.test");
    await createContact(a.db, { lastName: "Du compte A" });
    await createContact(b.db, { lastName: "Du compte B" });
    expect((await listerAnnuaire(a.db)).map((c) => c.lastName)).toEqual([
      "Du compte A",
    ]);
  });
});

describe("les groupes de l'annuaire", () => {
  it("liste les groupes de la messagerie, le plus récent d'abord, avec les activités des sujets qu'ils nourrissent", async () => {
    const { account, db } = await compte("annuaire-groupes-1@relvo.test");
    const comptoir = await createActivity(db, {
      name: "Le Comptoir",
      color: "teal",
    });
    const coaching = await createActivity(db, {
      name: "VM Coaching",
      color: "pink",
    });
    const whatsapp = await createChannel(db, {
      name: "WhatsApp",
      type: "whatsapp",
      identifier: "+33600000001",
    });
    const groupe = (title: string, lastMessageAt: Date | null, extra = {}) =>
      prisma.conversation.create({
        data: {
          accountId: account.id,
          channelId: whatsapp.id,
          type: "whatsapp_group",
          key: `wa-group:${title}`,
          title,
          lastMessageAt,
          ...extra,
        },
      });
    const equipe = await groupe(
      "Équipe du Comptoir",
      new Date("2026-12-18T08:12:00Z"),
    );
    const chantier = await groupe(
      "Chantier rue Pasteur",
      new Date("2026-12-17T10:00:00Z"),
    );
    const famille = await groupe("Famille", new Date("2026-12-16T10:00:00Z"));
    const muet = await groupe("Sans message", null);
    // Un fil à une personne n'est pas un groupe.
    await prisma.conversation.create({
      data: {
        accountId: account.id,
        channelId: whatsapp.id,
        type: "whatsapp_direct",
        key: "wa:+33611111111",
        title: "Hugo Baron",
      },
    });

    const sujet = async (
      title: string,
      activityId: string,
      conversationId: string,
    ) => {
      const s = await createSubject(db, { title, activityId });
      await attachConversationToSubject(db, {
        subjectId: s.id,
        conversationId,
      });
      return s;
    };
    // Posés à l'envers : l'ordre rendu est celui des activités.
    await sujet("Séances de janvier", coaching.id, equipe.id);
    await sujet("Planning des fêtes", comptoir.id, equipe.id);
    await sujet("Inventaire", comptoir.id, equipe.id);
    // À la corbeille : il ne donne plus son activité au groupe.
    const jete = await sujet("Devis peinture", comptoir.id, chantier.id);
    await db.subject.updateMany({
      where: { id: jete.id },
      data: { status: "closed" },
    });
    // Ignoré après avoir nourri un sujet : il le dit, et ne porte plus rien.
    await sujet("Noël", comptoir.id, famille.id);
    await prisma.conversation.update({
      where: { id: famille.id },
      data: { status: "ignored" },
    });

    const groupes = await listerGroupes(db);
    expect(groupes.map((g) => g.title)).toEqual([
      "Équipe du Comptoir",
      "Chantier rue Pasteur",
      "Famille",
      "Sans message",
    ]);
    const [g1, g2, g3, g4] = groupes;
    expect(g1).toMatchObject({ id: equipe.id, ignore: false });
    expect(g1!.activites).toEqual([
      { id: comptoir.id, name: "Le Comptoir", color: "teal" },
      { id: coaching.id, name: "VM Coaching", color: "pink" },
    ]);
    expect(g2).toMatchObject({ ignore: false, activites: [] });
    expect(g3).toMatchObject({ ignore: true, activites: [] });
    expect(g4).toMatchObject({ id: muet.id, lastMessageAt: null });
  });

  it("ne lit que les groupes du compte", async () => {
    const a = await compte("annuaire-groupes-2@relvo.test");
    const b = await compte("annuaire-groupes-3@relvo.test");
    for (const c of [a, b]) {
      const canal = await createChannel(c.db, {
        name: "WhatsApp",
        type: "whatsapp",
        identifier: `+336${c.account.id.slice(0, 8)}`,
      });
      await prisma.conversation.create({
        data: {
          accountId: c.account.id,
          channelId: canal.id,
          type: "whatsapp_group",
          key: "wa-group:equipe",
          title: `Groupe de ${c.account.email}`,
        },
      });
    }
    expect((await listerGroupes(a.db)).map((g) => g.title)).toEqual([
      "Groupe de annuaire-groupes-2@relvo.test",
    ]);
  });
});
