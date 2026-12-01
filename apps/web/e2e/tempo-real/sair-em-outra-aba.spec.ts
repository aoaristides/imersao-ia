import { expect, test } from "../fixtures";

test("sair numa aba leva a outra a Entrar", async ({
  loggedInPage: page,
  person,
  publicChannel: channel,
  gotoConnected,
}) => {
  const otherTab = await page.context().newPage();
  // Conta as conexões da outra aba: ela vai a "Entrar" pelo aviso do servidor, e não por um
  // handshake recusado de uma reconexão.
  let connections = 0;
  await otherTab.routeWebSocket(/\/socket\.io\//, (route) => {
    connections++;
    route.connectToServer();
  });
  await gotoConnected(otherTab, `/conversas/${channel.id}`);
  const connectionsWhenConnected = connections;

  await page.getByRole("button", { name: `Menu de ${person.name}` }).click();
  await page.getByRole("menuitem", { name: "Sair do Full Cycle" }).click();

  await expect(otherTab).toHaveURL(`/entrar?para=${encodeURIComponent(`/conversas/${channel.id}`)}`);
  await expect(otherTab.getByRole("heading", { name: "Entrar no Full Cycle" })).toBeVisible();
  expect(connections).toBe(connectionsWhenConnected);
});
