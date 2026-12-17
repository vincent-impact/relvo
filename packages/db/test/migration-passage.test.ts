import { describe, expect, it } from "vitest";
import {
  compteEstAPasser,
  createChannel,
  createContact,
  createFolder,
  createNote,
  createSubject,
  createTask,
  prisma,
  simulerLeRangement,
  tenantDb,
} from "../src/index";

// LA SIMULATION DU PASSAGE D'UN COMPTE AUX ACTIVITÉS (M37.3) — elle rend le
// relevé du rangement, et n'écrit rien.

async function decor(email: string) {
  const account = await prisma.account.create({
    data: {
      email,
      firstName: "Mam's",
      lastName: "Diallo",
      activatedAt: new Date(),
    },
  });
  const general = await prisma.folder.create({
    data: {
      accountId: account.id,
      name: "Général",
      slug: "general",
      isDefault: true,
    },
  });
  const db = tenantDb(account.id);
  const epinay = await createFolder(db, { name: "Épinay", color: "red" });
  const rh = await createFolder(db, { name: "RH", parentId: epinay.id });
  const recrutement = await createFolder(db, {
    name: "Recrutement",
    parentId: rh.id,
  });
  const coaching = await createFolder(db, { name: "Coaching", color: "blue" });
  const partout = await createNote(db, {
    folderId: general.id,
    name: "Urgences",
    content: "Le froid presse toujours.",
  });
  const conges = await createNote(db, {
    folderId: recrutement.id,
    name: "Congés",
    content: "Toute demande de congé passe par moi.",
  });
  const boite = await createChannel(db, {
    name: "epinay@",
    type: "email",
    identifier: "epinay@tastycrousty.test",
  });
  const karim = await createContact(db, {
    firstName: "Karim",
    lastName: "Benali",
    email: "karim@sauces.test",
    defaultFolderId: recrutement.id,
  });
  const sujet = (
    title: string,
    folderId: string | null,
    plus: { contactIds?: string[]; sansBoite?: boolean } = {},
  ) =>
    createSubject(db, {
      title,
      folderId,
      sourceChannelId: plus.sansBoite ? null : boite.id,
      contactIds: plus.contactIds ?? [],
    });
  const sujets = {
    direct: await sujet("Bail d'Épinay", epinay.id),
    rh: await sujet("Planning de mars", rh.id),
    profond: await sujet("Embauche d'un commis", recrutement.id),
    coaching: await sujet("Séance de janvier", coaching.id, {
      sansBoite: true,
    }),
    sansDossier: await sujet("Palette bloquée", null),
  };
  const tacheDuSujet = await createTask(db, {
    title: "Signer le contrat",
    subjectId: sujets.profond.id,
  });
  const tacheSeule = await createTask(db, { title: "Rappeler le notaire" });
  return {
    account,
    db,
    general,
    epinay,
    rh,
    recrutement,
    coaching,
    partout,
    conges,
    boite,
    karim,
    sujets,
    tacheDuSujet,
    tacheSeule,
  };
}

const etat = async (accountId: string) => ({
  activites: await prisma.activity.count({ where: { accountId } }),
  dossiers: await prisma.folder.count({ where: { accountId } }),
  instantanes: await prisma.organisationSnapshot.count({
    where: { accountId },
  }),
  evenements: await prisma.eventLog.count({ where: { accountId } }),
});

describe("simulerLeRangement", () => {
  it("rend le relevé du rangement et n'écrit rien", async () => {
    const c = await decor("passage-a1@relvo.test");
    const avant = await etat(c.account.id);

    const { releve } = await simulerLeRangement(c.db);

    expect(releve.activites.map((a) => [a.nom, a.couleur, a.sujets])).toEqual([
      // Le sujet sans dossier suit sa boîte, qui ne sert qu'Épinay.
      ["Épinay", "pink", 4],
      ["Coaching", "blue", 1],
    ]);
    expect(releve.activites[0]).toMatchObject({
      dossiers: ["RH"],
      instructions: 1,
      boites: ["epinay@tastycrousty.test"],
      contacts: 1,
    });
    expect(releve.dossiers).toEqual({ gardes: 1, remontes: 1 });
    expect(releve.perdu.instructionsDeGeneral).toBe(1);
    expect(await etat(c.account.id)).toEqual(avant);
    expect(await compteEstAPasser(c.db)).toBe(true);
  });
});
