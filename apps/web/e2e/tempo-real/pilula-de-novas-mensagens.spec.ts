import type { Locator, Page } from "@playwright/test";
import { expect, test as base } from "../fixtures";

/** Mais que a `distância do fim da lista` (100 px), para a Pessoa estar fora do fim. */
const READING_ABOVE_PX = 300;

type Reading = {
  /** A página da outra Pessoa, que envia. */
  otherPage: Page;
  /** A lista da primeira Pessoa, que já leu até o fim. */
  region: Locator;
  channelName: string;
};

/** Leva a lista a `distance` px do fim e espera o navegador processar o evento de rolagem. */
function scrollToDistanceFromEnd(region: Locator, distance: number): Promise<number> {
  return region.evaluate(async (element, offset) => {
    element.scrollTop = element.scrollHeight - element.clientHeight - offset;
    // O evento `scroll` sai antes do quadro seguinte: dois quadros garantem que o manipulador rodou.
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    return element.scrollTop;
  }, distance);
}

async function sendMessage(page: Page, channelName: string, body: string) {
  await page.getByRole("textbox", { name: `Mensagem para #${channelName}` }).fill(body);
  await page.getByRole("button", { name: "Enviar mensagem" }).click();
}

const test = base.extend<{ reading: Reading }>({
  // Duas Pessoas com o mesmo Canal aberto e uma lista longa, com a primeira no fim.
  reading: async (
    { loggedInPage: page, person, secondPerson, signInInNewContext, publicChannel: channel, seedMessages, gotoConnected },
    provide,
  ) => {
    const start = Date.now() - 24 * 3_600_000;
    await seedMessages(
      channel.id,
      Array.from({ length: 40 }, (_, index) => ({
        authorId: person.id,
        body: `mensagem ${index + 1}`,
        at: new Date(start + index * 60_000),
      })),
    );
    const otherPage = await signInInNewContext(secondPerson);
    await gotoConnected(page, `/conversas/${channel.id}`);
    await gotoConnected(otherPage, `/conversas/${channel.id}`);
    const region = page.getByRole("region", { name: `Mensagens de #${channel.name}` });
    await expect(region.getByText("mensagem 40", { exact: true })).toBeInViewport();
    await provide({ otherPage, region, channelName: channel.name });
  },
});

test("no fim, a Mensagem que chega rola a lista", async ({ reading, loggedInPage: page }) => {
  const { otherPage, region, channelName } = reading;
  // Dentro da `distância do fim da lista`, ainda conta como "no fim".
  await scrollToDistanceFromEnd(region, 50);

  await sendMessage(otherPage, channelName, "Chegou com a lista no fim");

  await expect(region.getByText("Chegou com a lista no fim")).toBeInViewport();
  await expect(page.getByRole("button", { name: "Novas mensagens" })).toHaveCount(0);
});

test("lendo mais acima, a lista não se move e aparece a pílula", async ({ reading, loggedInPage: page }) => {
  const { otherPage, region, channelName } = reading;
  const scrollTop = await scrollToDistanceFromEnd(region, READING_ABOVE_PX);

  await sendMessage(otherPage, channelName, "Chegou com a lista parada");

  await expect(region.getByText("Chegou com a lista parada")).toBeAttached();
  await expect(page.getByRole("button", { name: "Novas mensagens" })).toBeVisible();
  expect(await region.evaluate((element) => element.scrollTop)).toBe(scrollTop);
});

test("a pílula some ao rolar até o fim", async ({ reading, loggedInPage: page }) => {
  const { otherPage, region, channelName } = reading;
  await scrollToDistanceFromEnd(region, READING_ABOVE_PX);
  await sendMessage(otherPage, channelName, "Chegou para a pílula");
  const pill = page.getByRole("button", { name: "Novas mensagens" });
  await expect(pill).toBeVisible();

  await region.evaluate((element) => {
    element.scrollTop = element.scrollHeight;
  });

  await expect(pill).toHaveCount(0);
});

test("a pílula pelo teclado leva ao fim", async ({ reading, loggedInPage: page }) => {
  const { otherPage, region, channelName } = reading;
  await scrollToDistanceFromEnd(region, READING_ABOVE_PX);
  await sendMessage(otherPage, channelName, "Chegou para o teclado");
  const pill = page.getByRole("button", { name: "Novas mensagens" });
  await expect(pill).toBeVisible();

  // A pílula vem logo antes da caixa de mensagem na ordem do Tab.
  await page.getByRole("textbox", { name: `Mensagem para #${channelName}` }).focus();
  await page.keyboard.press("Shift+Tab");
  await expect(pill).toBeFocused();
  await page.keyboard.press("Enter");

  await expect(region.getByText("Chegou para o teclado")).toBeInViewport();
  await expect(pill).toHaveCount(0);
  // O foco não se perde com o botão: fica na lista, de onde as setas rolam.
  await expect(region).toBeFocused();
});

test("a Mensagem da própria Pessoa sempre rola até o fim", async ({ reading, loggedInPage: page }) => {
  const { region, channelName } = reading;
  await scrollToDistanceFromEnd(region, READING_ABOVE_PX);

  await sendMessage(page, channelName, "Enviada por quem lia acima");

  await expect(region.getByText("Enviada por quem lia acima")).toBeInViewport();
  await expect(page.getByRole("button", { name: "Novas mensagens" })).toHaveCount(0);
});

/** Faz o envio da Pessoa falhar: a Mensagem fica "falhou" no fim da lista, depois das gravadas. */
async function sendThatFails(page: Page, channelId: string, channelName: string, region: Locator) {
  await page.route(`**/conversas/${channelId}`, (route) =>
    route.request().method() === "POST" ? route.abort() : route.continue(),
  );
  await sendMessage(page, channelName, "Envio que falhou");
  await expect(region.getByText("Não foi possível enviar.")).toBeVisible();
}

test("com um envio que falhou no fim, a Mensagem que chega mostra a pílula quando se lê mais acima", async ({
  reading,
  loggedInPage: page,
  publicChannel: channel,
}) => {
  const { otherPage, region, channelName } = reading;
  await sendThatFails(page, channel.id, channelName, region);
  const scrollTop = await scrollToDistanceFromEnd(region, READING_ABOVE_PX);

  await sendMessage(otherPage, channelName, "Chegou depois da falha, lendo acima");

  await expect(region.getByText("Chegou depois da falha, lendo acima")).toBeAttached();
  await expect(page.getByRole("button", { name: "Novas mensagens" })).toBeVisible();
  expect(await region.evaluate((element) => element.scrollTop)).toBe(scrollTop);
});

test("com um envio que falhou no fim, a Mensagem que chega rola a lista quando se está no fim", async ({
  reading,
  loggedInPage: page,
  publicChannel: channel,
}) => {
  const { otherPage, region, channelName } = reading;
  await sendThatFails(page, channel.id, channelName, region);

  await sendMessage(otherPage, channelName, "Chegou depois da falha, no fim");

  await expect(region.getByText("Chegou depois da falha, no fim")).toBeAttached();
  // A lista segue no fim: a Mensagem que falhou, a última, continua à vista.
  await expect(region.getByText("Não foi possível enviar.")).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole("button", { name: "Novas mensagens" })).toHaveCount(0);
});

test("rolar até o fim com a roda enquanto a pílula tem o foco leva o foco à lista", async ({
  reading,
  loggedInPage: page,
}) => {
  const { otherPage, region, channelName } = reading;
  await scrollToDistanceFromEnd(region, READING_ABOVE_PX);
  await sendMessage(otherPage, channelName, "Chegou para o foco");
  const pill = page.getByRole("button", { name: "Novas mensagens" });
  await expect(pill).toBeVisible();
  await pill.focus();

  await region.evaluate((element) => {
    element.scrollTop = element.scrollHeight;
  });

  await expect(pill).toHaveCount(0);
  await expect(region).toBeFocused();
});
