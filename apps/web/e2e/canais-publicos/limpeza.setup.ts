import { test as setup } from "@playwright/test";
import { deleteLeftoverTestChannels } from "../support/database";

// Roda antes dos testes de `canais-publicos`, depois do projeto principal: um processo que caiu no
// meio de um teste deixa um Canal com as contas reais como Membros, e este passo o apaga.
setup("apaga os Canais que um teste deixou para trás", async () => {
  await deleteLeftoverTestChannels();
});
