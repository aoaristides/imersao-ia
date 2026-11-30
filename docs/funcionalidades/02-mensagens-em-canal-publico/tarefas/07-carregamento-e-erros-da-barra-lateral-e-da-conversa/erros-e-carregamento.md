# Verificação do carregamento e dos erros (F02-T07)

2026-11-30 · ambiente de desenvolvimento, Chromium do contêiner `e2e`, 1440 × 900.

Com a API do chat parada, a verificação da Sessão também falha, e o layout mostra "Não foi possível
verificar sua sessão" antes da barra lateral e da Conversa. Por isso, cada estado foi provocado só
nas rotas de Conversas e de Mensagens, com a Sessão funcionando.

## Como a falha foi provocada

A spec descreve a falha como a renomeação das tabelas `conversations` e `messages` no banco de
desenvolvimento. Este ambiente não deixa alterar o esquema do banco de desenvolvimento, então a
falha veio de um proxy temporário, que não toca no banco:

- um proxy HTTP no contêiner `e2e` repassa tudo à API do chat e, por rota, **segura** a resposta
  (carregamento) ou **responde 503** (falha): `GET /v1/conversations` (a lista),
  `GET /v1/conversations/:id` (a Conversa) e `GET /v1/conversations/:id/messages` (o histórico). A
  rota da Sessão (`/v1/sessions/me`) passa direto;
- uma segunda instância da web, em `next start` na porta 3100 do contêiner `web`, com
  `CHAT_API_URL` apontando para o proxy. A instância de desenvolvimento (porta 3000) e a API do chat
  não foram alteradas;
- um roteiro do Playwright, fora do repositório versionado, com uma Pessoa de teste Membro de um
  Canal com três Mensagens. O proxy e a segunda instância foram desligados no fim.

A chamada da web à API tem tempo limite de 5 s: o roteiro tira as capturas antes disso.

## Roteiro

1. **Barra lateral carregando.** Lista, Conversa e histórico seguros, a Conversa aberta pelo
   endereço. A barra lateral mostrou as linhas de esqueleto (`role="status"`, "Carregando suas
   conversas") com o cabeçalho "Full Cycle" de pé; a área, o cabeçalho em esqueleto, os esqueletos
   das Mensagens ("Carregando as mensagens") e a caixa de mensagem desabilitada (captura
   `barra-lateral-carregando`). Liberadas as rotas, a Conversa abriu, com a linha do Canal ativa.
2. **Histórico carregando.** Só o histórico seguro. O cabeçalho saiu com o nome do Canal, a área
   mostrou os esqueletos e a caixa de mensagem ficou desabilitada, com a barra lateral completa
   (captura `historico-carregando`). Liberado, o histórico chegou.
3. **Erro do histórico.** Só o histórico em falha: o cabeçalho com o nome, "Não foi possível
   carregar as mensagens desta conversa." e "Tentar de novo" (captura `historico-erro`). Desfeita a
   falha, o clique em "Tentar de novo" trouxe o histórico.
4. **Erro da Conversa.** Só a leitura da Conversa em falha: o mesmo erro, sem cabeçalho. Desfeita a
   falha, o clique em "Tentar de novo" trouxe a Conversa.
5. **Erro da barra lateral.** Só a lista em falha: "Não foi possível carregar suas conversas." e
   "Tentar de novo" na barra lateral, com o trilho, o cabeçalho e a Conversa de pé (captura
   `barra-lateral-erro`). Desfeita a falha, o clique trouxe a lista, com a linha do Canal ativa.
6. **Seção recolhida e linha ativa.** O clique em "Canais" recolheu a seção (captura
   `secao-recolhida`), e o segundo clique a expandiu, com a linha ativa (captura `linha-ativa`).

## Resultado

As seis etapas passaram. As capturas estão em `capturas/`, nos dois temas, e a comparação com o
Figma está em `validacao-visual.md`.
