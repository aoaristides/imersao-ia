import { randomUUID } from "node:crypto";
import { expect, test as base } from "../fixtures";
import { deleteChannelsCreatedBy } from "../support/database";

type Fixtures = {
  /** Um nome de Canal que a Pessoa digita com maiúsculas e espaços, e o nome que a tela deve mostrar. */
  typedName: { typed: string; normalized: string };
};

/**
 * Os testes desta pasta criam Canais públicos pela tela, que incluem todas as Pessoas do banco: o
 * `cleanup` automático apaga no fim, passando ou falhando, os Canais criados pela Pessoa de teste.
 */
export const test = base.extend<Fixtures & { cleanup: void }>({
  cleanup: [
    async ({ person }, provide) => {
      await provide();
      await deleteChannelsCreatedBy(person.id);
    },
    { auto: true },
  ],

  typedName: async ({}, provide) => {
    const suffix = randomUUID().replaceAll("-", "").slice(0, 12);
    await provide({ typed: `E2E Planejamento ${suffix}!`, normalized: `e2e-planejamento-${suffix}` });
  },
});

export { expect };
