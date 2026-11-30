// Encaminhador de portas do contêiner `e2e` (LLD, "Ambiente de desenvolvimento"): o navegador do
// teste abre a web e a API por `localhost`, como o da máquina, para o cookie de sessão valer nas
// duas. Também mantém o contêiner de pé para o `playwright-cli`.
import net from "node:net";

const FORWARDS = [
  { listen: 3000, host: "web", port: 3000 },
  { listen: 3001, host: "chat-api", port: 3000 },
];

for (const { listen, host, port } of FORWARDS) {
  net
    .createServer((client) => {
      const target = net.connect(port, host);
      client.pipe(target).pipe(client);
      const close = () => {
        client.destroy();
        target.destroy();
      };
      client.on("error", close);
      target.on("error", close);
    })
    .listen(listen, () => {
      console.log(`localhost:${listen} -> ${host}:${port}`);
    });
}
