import { describe, expect, it } from "vitest";
import {
  actionDeLaTache,
  createTask,
  enrichTasks,
  prisma,
  tenantDb,
  type EtatDeTachePourAction,
} from "../src/index";

// UNE TÂCHE, UNE ACTION (M38.2) : la règle, sur ses quatre cas, puis ce que
// le domaine en rend pour une vraie tâche.

const nee: EtatDeTachePourAction = {
  ouverte: true,
  manuelle: false,
  decisionsRestantes: 0,
  repondreDans: null,
  messageDOrigine: "m1",
};

describe("actionDeLaTache — les quatre cas", () => {
  it("une tâche ajoutée à la main n'a aucune action, même rattachée à une conversation", () => {
    expect(
      actionDeLaTache({
        ...nee,
        manuelle: true,
        messageDOrigine: null,
        repondreDans: "c1",
      }),
    ).toBeNull();
  });

  it("née d'un message, sans rien d'attendu : ouvrir le message", () => {
    expect(actionDeLaTache(nee)).toBe("ouvrir-le-message");
  });

  it("un choix attendu : décider — avant de répondre", () => {
    expect(
      actionDeLaTache({ ...nee, repondreDans: "c1", decisionsRestantes: 2 }),
    ).toBe("decider");
  });

  it("une réponse attendue : répondre — et c'est ce que devient « décider » une fois le choix fait", () => {
    expect(actionDeLaTache({ ...nee, repondreDans: "c1" })).toBe("repondre");
    const aDecider = { ...nee, repondreDans: "c1", decisionsRestantes: 1 };
    expect(actionDeLaTache(aDecider)).toBe("decider");
    expect(actionDeLaTache({ ...aDecider, decisionsRestantes: 0 })).toBe(
      "repondre",
    );
  });
});

describe("actionDeLaTache — les bords", () => {
  it("une tâche faite n'agit plus", () => {
    expect(
      actionDeLaTache({ ...nee, ouverte: false, repondreDans: "c1" }),
    ).toBeNull();
  });

  it("un choix attendu sans conversation où le prendre : il reste à ouvrir le message", () => {
    expect(actionDeLaTache({ ...nee, decisionsRestantes: 1 })).toBe(
      "ouvrir-le-message",
    );
  });

  it("ni conversation ni message : rien", () => {
    expect(actionDeLaTache({ ...nee, messageDOrigine: null })).toBeNull();
  });
});

describe("la tâche enrichie porte son action", () => {
  it("une tâche posée à la main n'en a aucune", async () => {
    const account = await prisma.account.create({
      data: {
        email: "tache-action-a1@relvo.test",
        firstName: "Awa",
        lastName: "Diallo",
      },
    });
    await prisma.folder.create({
      data: {
        accountId: account.id,
        name: "Général",
        slug: "general",
        isDefault: true,
      },
    });
    const db = tenantDb(account.id);
    const tache = await createTask(db, { title: "Rappeler le plombier" });

    const [enrichie] = await enrichTasks(db, [tache]);

    expect(enrichie?.action).toBeNull();
    expect(enrichie?.manuelle).toBe(true);
  });
});
