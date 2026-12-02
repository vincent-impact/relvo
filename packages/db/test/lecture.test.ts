import { describe, expect, it } from "vitest";
import {
  createFolder,
  getLectureAccount,
  prisma,
  tenantDb,
  updateFolder,
} from "../src/index";

// LE COMPTE TEL QUE LA LECTURE LE LIT (M31.2) — la partie fixe de l'appel :
// le dirigeant, ses boîtes actives, son secteur, ses dossiers par leur chemin.
// Rien de ce qui change avec le courrier n'y entre, et deux lectures du même
// compte rendent la même chose : c'est ce qui la laisse relire en cache.

async function makeAccount(email: string) {
  const account = await prisma.account.create({
    data: { email, firstName: "Mam's", lastName: "Diallo", sectors: ["food"] },
  });
  await prisma.folder.create({
    data: {
      accountId: account.id,
      name: "Général",
      slug: "general",
      isDefault: true,
    },
  });
  return { account, db: tenantDb(account.id) };
}

async function canal(
  accountId: string,
  type: "email" | "whatsapp",
  identifier: string,
  isActive = true,
) {
  return prisma.channel.create({
    data: { accountId, name: identifier, type, identifier, isActive },
  });
}

describe("getLectureAccount", () => {
  it("rend le dirigeant, ses boîtes actives et ses dossiers par leur chemin, en ordre d'arbre", async () => {
    const { account, db } = await makeAccount("lecture-compte@relvo.test");
    const fournisseurs = await createFolder(db, {
      name: "Fournisseurs",
      description: "Achats et livraisons",
    });
    await createFolder(db, {
      name: "Sauces du Sud",
      parentId: fournisseurs.id,
    });
    await createFolder(db, { name: "Clients" });
    const ancien = await createFolder(db, { name: "Ancien" });
    await updateFolder(db, ancien.id, { isActive: false });
    await canal(account.id, "whatsapp", "+33600000000");
    await canal(account.id, "email", "epinay@relvo.test");
    await canal(account.id, "email", "fermee@relvo.test", false);

    const compte = await getLectureAccount(db, account.id);
    expect(compte).toEqual({
      dirigeant: "Mam's Diallo",
      entreprise: null,
      messageries: ["+33600000000", "epinay@relvo.test"],
      secteurs: ["food"],
      domaines: [
        { nom: "Clients", description: null },
        { nom: "Fournisseurs", description: "Achats et livraisons" },
        { nom: "Fournisseurs › Sauces du Sud", description: null },
      ],
    });
    // Deux lectures du même compte : la même partie fixe, à l'octet.
    expect(await getLectureAccount(db, account.id)).toEqual(compte);
  });

  it("ne lit que le compte du client donné", async () => {
    const a = await makeAccount("lecture-a@relvo.test");
    const b = await makeAccount("lecture-b@relvo.test");
    await createFolder(a.db, { name: "Chantiers" });
    await canal(a.account.id, "email", "a@relvo.test");
    await canal(b.account.id, "email", "b@relvo.test");

    const compte = await getLectureAccount(b.db, b.account.id);
    expect(compte.domaines).toEqual([]);
    expect(compte.messageries).toEqual(["b@relvo.test"]);
  });
});
