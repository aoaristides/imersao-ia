# Medição do p95 do histórico (F02-T03)

2026-11-30 · ambiente de desenvolvimento (Docker), PostgreSQL 18.6, API do chat em
`pnpm start:dev`, web em `next dev`, Chromium do contêiner `e2e`.

**Critério:** PRD da F02, história 4: abrir um Canal de até 100 mil Mensagens mostra as mais
recentes em até 1 s, no p95, e cada carga de Mensagens anteriores leva até 1 s, no p95.

## Como foi medido

Um teste temporário do Playwright, fora do repositório (apagado depois), fez o roteiro abaixo:
1. Criou uma Pessoa e um Canal pelas fixtures `person` e `publicChannel`.
2. Inseriu 100 mil Mensagens por SQL (`generate_series`, com `uuidv7()` deslocado para cada
   instante) e rodou `ANALYZE messages`.
3. Chamou a API do chat direto, `http://chat-api:3000`, com o cookie da Sessão: 200 chamadas
   seguidas à primeira página (`GET /v1/conversations/:id/messages`) e 200 a uma página do meio
   (`?before=` com a Mensagem de posição 50 001).
4. Na tela, 20 vezes:
   - do `goto` da Conversa até a última Mensagem ficar visível;
   - de rolar até o topo até a página anterior entrar na lista.
5. Apagou o Canal no fim (`DELETE ... WHERE id`), e as Mensagens foram junto: a contagem depois
   foi 0.

## Resultado

| Medida | p50 | p95 | Máximo | Teto do PRD |
| --- | --- | --- | --- | --- |
| API, primeira página | 1,7 ms | 2,7 ms | 4,7 ms | — |
| API, página do meio | 1,5 ms | 2,2 ms | 4,4 ms | — |
| Tela, abrir o Canal até a última Mensagem visível | 209 ms | 954 ms | 959 ms | 1 s |
| Tela, rolar ao topo até a página anterior aparecer | 64 ms | 115 ms | 116 ms | 1 s |

**Veredito:** dentro do critério. O p95 de abrir a tela (954 ms) passa por pouco: com 20
amostras, é a segunda pior, e a mediana é 209 ms. [inferência] A cauda vem do `next dev`
(compilação da rota na primeira navegação), e não da API, que responde em poucos milissegundos
com 100 mil Mensagens; a medição não separou a primeira navegação das demais, então isso não foi
verificado. A consulta usa o índice (`conversation_id`, `id`) e lê `tamanho da página` + 1 linhas,
então o tempo da API não depende do tamanho do histórico. Convém repetir a medição da tela contra
o build de produção (`next start`) quando houver ambiente para isso.
