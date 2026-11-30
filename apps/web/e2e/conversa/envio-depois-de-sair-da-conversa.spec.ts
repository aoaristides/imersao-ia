import { expect, test } from "../fixtures";

test("o envio que termina depois de sair da Conversa não deixa o histórico velho ao voltar", async ({
  loggedInPage: page,
  createChannel,
  seedMessages,
  createOtherPerson,
}) => {
  const first = await createChannel({ nameSuffix: "a" });
  const second = await createChannel({ nameSuffix: "b" });
  const bia = await createOtherPerson("Bia Lima");
  await page.goto(`/conversas/${first.id}`);
  const sidebar = page.getByRole("complementary", { name: "Workspace" });
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(`**/conversas/${first.id}`, async (route) => {
    if (route.request().method() === "POST") {
      await gate;
    }
    await route.continue();
  });
  const box = page.getByRole("textbox", { name: `Mensagem para #${first.name}` });
  await box.fill("Enviada antes de sair.");
  await box.press("Enter");
  await sidebar.getByRole("link", { name: second.name }).click();
  await expect(page.getByRole("heading", { name: second.name, level: 1 })).toBeVisible();
  await seedMessages(first.id, [{ authorId: bia.id, body: "Chegou enquanto você estava fora.", at: new Date() }]);
  const sent = page.waitForResponse(
    (response) => response.request().method() === "POST" && response.url().includes(first.id),
  );
  release();
  await sent;

  await sidebar.getByRole("link", { name: first.name }).click();

  const history = page.getByRole("region", { name: `Mensagens de #${first.name}` });
  await expect(history.getByText("Enviada antes de sair.")).toBeVisible();
  await expect(history.getByText("Chegou enquanto você estava fora.")).toBeVisible();
});
