import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { prisma } from "../src/index";

// LES INDEX DES CASCADES (PITFALLS #96). Effacer une ligne fait relire à la
// base tout ce qui la pointe — pour l'effacer avec elle, ou pour s'en
// détacher. Sans index sur la colonne qui pointe, c'est la table entière, À
// CHAQUE LIGNE EFFACÉE : retirer une messagerie de trente mille messages
// relisait le journal trente mille fois, et ne finissait pas.
//
// Ce qui s'efface EN NOMBRE — par une cascade, par le nettoyage, par la
// suppression d'une activité — est nommé ici ; toute colonne qui pointe une de
// ces tables a un index qui commence par elle. Une table de plus qui les
// pointe sans index fait échouer ce test, pas un retrait en production.

/** Les tables dont les lignes partent en nombre. */
const EFFACEES_EN_NOMBRE = [
  "conversations",
  "messages",
  "attachments",
  "subjects",
  "tasks",
  "actions",
  "contacts",
];

describe("ce qui pointe une ligne effacée en nombre a son index", () => {
  it("aucune clé étrangère vers ces tables sans un index qui commence par elle", async () => {
    const sans = await prisma.$queryRaw<{ colonne: string }[]>`
      select c.conrelid::regclass::text || '.' || a.attname as colonne
      from pg_constraint c
      join pg_attribute a
        on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
      where c.contype = 'f'
        and c.confrelid::regclass::text = any(${EFFACEES_EN_NOMBRE})
        and not exists (
          select 1 from pg_index i
          where i.indrelid = c.conrelid
            and i.indkey[0] = c.conkey[1]
            and i.indpred is null
        )
      order by 1`;
    expect(sans.map((s) => s.colonne)).toEqual([]);
  });

  it("retirer une messagerie a le temps de finir : sa transaction ne s'arrête pas à cinq secondes", () => {
    const source = readFileSync(
      join(__dirname, "../src/domain/channels.ts"),
      "utf8",
    );
    expect(source).toMatch(
      /const RETRAIT_D_UNE_MESSAGERIE = \{ timeout: 60_000, maxWait: 10_000 \}/,
    );
    expect(source).toMatch(/\}, RETRAIT_D_UNE_MESSAGERIE\);/);
  });
});
