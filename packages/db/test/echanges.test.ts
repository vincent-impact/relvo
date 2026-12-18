import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  dernierEchange,
  enregistrerEchange,
  epurerEchange,
  isDomainError,
  lireEchange,
  listerEchanges,
  noterGesteAnnule,
  prisma,
  tenantDb,
} from "../src/index";

// L'HISTORIQUE DES ÉCHANGES (M43.3) : un échange du dirigeant se garde côté
// serveur — ce qui s'y est dit, ce qui en est sorti —, se retrouve d'où qu'on
// l'ouvre, et part avec le compte.

async function compte(email: string) {
  const account = await prisma.account.create({
    data: { email, firstName: "Nora", lastName: "Dupré" },
  });
  return { account, db: tenantDb(account.id) };
}

const tour = (texte: string) => [
  { id: "u1", role: "user", parts: [{ type: "text", text: texte }] },
  { id: "a1", role: "assistant", parts: [{ type: "text", text: "Fait." }] },
];

const t0 = new Date("2026-12-18T09:00:00Z");
const plus = (min: number) => new Date(t0.getTime() + min * 60_000);

describe("l'historique des échanges", () => {
  it("un échange naît au premier tour, avec ce qui en est sorti", async () => {
    const { db } = await compte("echanges-1@relvo.test");
    const id = randomUUID();
    const r = await enregistrerEchange(
      db,
      {
        id,
        title: "Passe Ouverture Nîmes en urgent",
        page: "/fil",
        messages: tour("Passe Ouverture Nîmes en urgent"),
        results: [
          { texte: "Ouverture Nîmes est passé en urgent", href: "/sujets/x" },
        ],
        summary: "1 sujet modifié",
      },
      t0,
    );
    expect(r).toEqual({ id, cree: true });

    const e = await lireEchange(db, id);
    expect(e?.title).toBe("Passe Ouverture Nîmes en urgent");
    expect(e?.page).toBe("/fil");
    expect(e?.messages).toHaveLength(2);
    expect(e?.results).toEqual([
      { texte: "Ouverture Nîmes est passé en urgent", href: "/sujets/x" },
    ]);
    expect(e?.summary).toBe("1 sujet modifié");
    expect(e?.createdAt).toEqual(t0);
    expect(e?.lastTurnAt).toEqual(t0);
  });

  it("un tour de plus remplace ses messages ; son intitulé, sa page et son début ne bougent pas", async () => {
    const { db } = await compte("echanges-2@relvo.test");
    const id = randomUUID();
    const base = {
      id,
      title: "Où en est le bail ?",
      page: "/",
      messages: tour("Où en est le bail ?"),
      results: [],
      summary: "Une réponse, rien de modifié",
    };
    await enregistrerEchange(db, base, t0);
    const r = await enregistrerEchange(
      db,
      {
        ...base,
        title: "Autre chose",
        page: "/fil",
        messages: [...tour("Où en est le bail ?"), ...tour("Et le devis ?")],
        results: [{ texte: "Tâche créée", href: null }],
        summary: "1 tâche créée",
      },
      plus(3),
    );
    expect(r.cree).toBe(false);

    const e = await lireEchange(db, id);
    expect(e?.title).toBe("Où en est le bail ?");
    expect(e?.page).toBe("/");
    expect(e?.createdAt).toEqual(t0);
    expect(e?.lastTurnAt).toEqual(plus(3));
    expect(e?.messages).toHaveLength(4);
    expect(e?.summary).toBe("1 tâche créée");
  });

  it("la liste va du plus récent au plus ancien, sans les messages ; le dernier est celui qu'on reprend", async () => {
    const { db } = await compte("echanges-3@relvo.test");
    const [a, b, c] = [randomUUID(), randomUUID(), randomUUID()];
    const un = (id: string, title: string) => ({
      id,
      title,
      messages: tour(title),
      results: [],
      summary: "Une réponse, rien de modifié",
    });
    await enregistrerEchange(db, un(a, "Premier"), t0);
    await enregistrerEchange(db, un(b, "Deuxième"), plus(10));
    await enregistrerEchange(db, un(c, "Troisième"), plus(5));

    const liste = await listerEchanges(db);
    expect(liste.map((e) => e.title)).toEqual([
      "Deuxième",
      "Troisième",
      "Premier",
    ]);
    expect(liste[0]).not.toHaveProperty("messages");
    expect((await listerEchanges(db, { limit: 2 })).map((e) => e.id)).toEqual([
      b,
      c,
    ]);
    expect((await dernierEchange(db))?.id).toBe(b);
  });

  it("un échange n'appartient qu'à son compte", async () => {
    const { db: chezNora } = await compte("echanges-4@relvo.test");
    const { db: chezPaul } = await compte("echanges-5@relvo.test");
    const id = randomUUID();
    const e = {
      id,
      title: "À Nora",
      messages: tour("À Nora"),
      results: [],
      summary: "Une réponse, rien de modifié",
    };
    await enregistrerEchange(chezNora, e, t0);

    expect(await lireEchange(chezPaul, id)).toBeNull();
    expect(await listerEchanges(chezPaul)).toEqual([]);
    expect(await dernierEchange(chezPaul)).toBeNull();
    // Le même identifiant, depuis un autre compte : introuvable, jamais écrasé.
    const refus = await enregistrerEchange(
      chezPaul,
      { ...e, title: "À Paul" },
      plus(1),
    ).catch((err) => err);
    expect(isDomainError(refus) && refus.code).toBe("NOT_FOUND");
    expect((await lireEchange(chezNora, id))?.title).toBe("À Nora");
  });

  it("refuse un échange sans tour, sans intitulé ou mal nommé", async () => {
    const { db } = await compte("echanges-6@relvo.test");
    const bon = {
      id: randomUUID(),
      title: "Bonjour",
      messages: tour("Bonjour"),
      results: [],
      summary: "Une réponse, rien de modifié",
    };
    for (const mauvais of [
      { ...bon, messages: [] },
      { ...bon, title: "  " },
      { ...bon, id: "pas-un-identifiant" },
    ]) {
      const err = await enregistrerEchange(db, mauvais).catch((e) => e);
      expect(isDomainError(err) && err.code).toBe("VALIDATION");
    }
    expect(await lireEchange(db, "pas-un-identifiant")).toBeNull();
  });

  it("un geste annulé se retient, et ce qui en est sorti se récrit sans lui", async () => {
    const { db } = await compte("echanges-7@relvo.test");
    const id = randomUUID();
    await enregistrerEchange(
      db,
      {
        id,
        title: "Crée deux tâches",
        messages: tour("Crée deux tâches"),
        results: [
          { texte: "Tâche créée : Appeler", href: null },
          { texte: "Tâche créée : Écrire", href: null },
        ],
        summary: "2 tâches créées",
      },
      t0,
    );
    const note = (callId: string) =>
      noterGesteAnnule(db, id, {
        callId,
        results: [{ texte: "Tâche créée : Écrire", href: null }],
        summary: "1 tâche créée",
      });
    expect(await note("appel-1")).toBe(true);
    // Deux fois le même appel : une seule trace.
    expect(await note("appel-1")).toBe(true);

    const e = await lireEchange(db, id);
    expect(e?.cancelledCalls).toEqual(["appel-1"]);
    expect(e?.results).toHaveLength(1);
    expect(e?.summary).toBe("1 tâche créée");
    // Annuler n'est pas un tour : la date ne bouge pas.
    expect(e?.lastTurnAt).toEqual(t0);
    // Un tour de plus garde la trace de ce qui a été annulé.
    await enregistrerEchange(
      db,
      {
        id,
        title: "Crée deux tâches",
        messages: [...tour("Crée deux tâches"), ...tour("Merci")],
        results: [{ texte: "Tâche créée : Écrire", href: null }],
        summary: "1 tâche créée",
      },
      plus(1),
    );
    expect((await lireEchange(db, id))?.cancelledCalls).toEqual(["appel-1"]);
    // Sur un échange inconnu : rien à retenir.
    expect(
      await noterGesteAnnule(db, randomUUID(), {
        callId: "x",
        results: [],
        summary: "Une réponse, rien de modifié",
      }),
    ).toBe(false);
  });

  it("épurer récrit les messages sans toucher au reste", async () => {
    const { db } = await compte("echanges-8@relvo.test");
    const id = randomUUID();
    await enregistrerEchange(
      db,
      {
        id,
        title: "Retrouve le devis",
        messages: tour("Retrouve le devis"),
        results: [],
        summary: "Une réponse, rien de modifié",
      },
      t0,
    );
    await epurerEchange(db, id, [tour("Retrouve le devis")[0]]);
    const e = await lireEchange(db, id);
    expect(e?.messages).toHaveLength(1);
    expect(e?.lastTurnAt).toEqual(t0);
    expect(e?.summary).toBe("Une réponse, rien de modifié");
  });

  it("supprimer le compte efface ses échanges", async () => {
    const { account, db } = await compte("echanges-9@relvo.test");
    const id = randomUUID();
    await enregistrerEchange(db, {
      id,
      title: "Bonjour",
      messages: tour("Bonjour"),
      results: [],
      summary: "Une réponse, rien de modifié",
    });
    await prisma.account.delete({ where: { id: account.id } });
    expect(await prisma.relvoExchange.count({ where: { id } })).toBe(0);
  });
});
