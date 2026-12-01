# Medição do p95 dos Canais novos em tempo real

2026-12-01 · F04-T03 · Critério: PRD da F04, história 4 (até 1 s no p95, sem recarregar)

## Método

- Script `apps/chat-api/test/measure/channel-latency.ts`, rodado no contêiner `chat-api` com
  `pnpm measure:channels`, contra o banco `chat_test` e o Redis de testes. A API sobe dentro do
  próprio processo, ouvindo em `127.0.0.1`.
- 50 Pessoas diferentes, cada uma com um socket conectado.
- 50 Canais públicos criados pelo REST (`POST /v1/conversations`), um por vez, alternando quem cria.
- O banco de testes tinha de 1.717 a 1.817 Pessoas (o número de cada rodada está abaixo; cada
  rodada acrescenta as 50 Pessoas dela). Cada Canal público grava a participação de todas elas e
  guarda o evento no stream de cada uma, como num workspace desse tamanho; só os 50 sockets estão
  conectados.
- Cada Pessoa recebe `person_ids` só com ela, como a spec da F04 ("Tempo real", "Carga por
  Pessoa") define.
- Para cada Canal, o script espera a chegada do `conversation.member_added` aos 50 sockets (prazo
  de 5 s) e registra o instante de cada chegada. Duas medidas, as duas no relógio do mesmo processo:
  - **início → chegada:** do começo da requisição de criação até a chegada ao socket. É o teto do
    tempo que o PRD pede.
  - **resposta → chegada:** da leitura da resposta da criação até a chegada. A publicação sai fora
    da resposta, então esta medida poderia sair negativa (como a da F03); nesta medição saiu
    positiva, e o critério é conferido nas duas.
- A chegada é ao socket, sem a renderização da tela.

## Ambiente

Contêiner `chat-api` do Compose local (Linux aarch64, 14 CPUs visíveis, Node v26.13.0), PostgreSQL
18.6 e Redis 8.12.0 nos contêineres do mesmo Compose, tudo na mesma máquina e sem rede de produção.
As hipóteses de dimensionamento do HLD seguem "A definir"; esta medição não as fecha.

## Resultado

Três rodadas seguidas, 2.500 chegadas esperadas em cada (50 sockets × 50 Canais), nenhuma faltou.

| Rodada | Pessoas no banco | início → chegada p50 | p95 | p99 | máx. | resposta → chegada p95 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 1.717 | 32,70 ms | 39,20 ms | 55,49 ms | 55,72 ms | 8,57 ms |
| 2 | 1.767 | 34,08 ms | 40,77 ms | 51,02 ms | 51,26 ms | 9,36 ms |
| 3 | 1.817 | 35,00 ms | 41,16 ms | 52,45 ms | 52,76 ms | 9,03 ms |

O p95 do teto (início → chegada) fica entre 39,2 ms e 41,2 ms, e o de resposta → chegada, entre
8,6 ms e 9,4 ms: os dois abaixo do critério de 1 s (1.000 ms).

## Limites

- A medição é local, num único processo, sem a rede nem o navegador da produção, e com 1,7 mil
  Pessoas, não com o tamanho que um workspace real venha a ter.
- Não foi medida a variante em que `person_ids` leva todas as Pessoas do Canal em cada evento: a
  spec da F04 já registra que a carga é só da própria Pessoa, e esta medição vale para essa carga.
