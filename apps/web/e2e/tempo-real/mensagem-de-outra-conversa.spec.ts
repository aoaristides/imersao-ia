import { expect, test } from "../fixtures";
import { addMember } from "../support/database";

test("a Mensagem que chegou em outro Canal aparece ao abri-lo", async ({
  loggedInPage: page,
  secondPerson,
  signInInNewContext,
  publicChannel: first,
  createChannel,
  gotoConnected,
}) => {
  const second = await createChannel({ nameSuffix: "b" });
  await addMember(second.id, secondPerson.id);
  const otherPage = await signInInNewContext(secondPerson);
  await gotoConnected(page, `/conversas/${first.id}`);
  await gotoConnected(otherPage, `/conversas/${second.id}`);

  await otherPage.getByRole("textbox", { name: `Mensagem para #${second.name}` }).fill("Olá do outro Canal");
  await otherPage.getByRole("button", { name: "Enviar mensagem" }).click();
  await expect(
    otherPage.getByRole("region", { name: `Mensagens de #${second.name}` }).getByRole("listitem"),
  ).toHaveCount(1);
  await expect(otherPage.getByText("Enviando…")).toHaveCount(0);
  await page
    .getByRole("complementary", { name: "Workspace" })
    .getByRole("link", { name: second.name })
    .click();

  await expect(page).toHaveURL(`/conversas/${second.id}`);
  const messages = page.getByRole("region", { name: `Mensagens de #${second.name}` }).getByRole("listitem");
  await expect(messages).toHaveCount(1);
  await expect(messages).toContainText("Olá do outro Canal");
});
