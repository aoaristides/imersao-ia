import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "../canais-publicos/fixtures";
import { chosen, results, searchBox, startPrivateChannelThroughDialog, uniqueTag } from "./criar-privado-pela-tela";

test("o passo Adicionar pessoas, com escolhidas e resultados, não tem violações de acessibilidade", async ({
  loggedInPage: page,
  typedName,
  createOtherPerson,
}) => {
  const tag = uniqueTag();
  await createOtherPerson(`Élida ${tag}`);
  await createOtherPerson(`Elias ${tag}`);
  const step = await startPrivateChannelThroughDialog(page, typedName.typed, typedName.normalized);
  await searchBox(step).fill(tag);
  await expect(results(step).getByRole("button")).toHaveCount(2);
  await results(step).getByRole("button").first().click();
  await expect(chosen(step).getByRole("listitem")).toHaveCount(1);
  await expect(results(step).getByRole("button")).toHaveCount(1);

  const analysis = await new AxeBuilder({ page }).analyze();

  expect(analysis.violations).toEqual([]);
});
