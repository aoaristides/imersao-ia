# Medição do p95 de `message.created`

F03-T02 · Critério: PRD da F03, história 1 (até 1 s no p95, da gravação à chegada)

## Ambiente

- Contêiner `chat-api` do Docker Compose de desenvolvimento (Node v26.13.0, linux/aarch64, 14 CPUs
  visíveis), numa máquina Apple M4 Pro, com o Postgres e o Redis nos outros contêineres do mesmo
  Compose.
- Banco `chat_test`; a API sobe dentro do próprio processo da medição, ouvindo em `127.0.0.1`, e os
  50 sockets clientes (`socket.io-client`, transporte `websocket`) rodam no mesmo processo. Não há
  rede entre o servidor e os clientes, e os clientes disputam o mesmo laço de eventos do Node.
- Sem Redis na publicação (a tarefa 07 o introduz): o evento sai direto, sem `event_id`.

## O que a medição cobre

Ela mede a chegada do `message.created` ao socket cliente. Não inclui a renderização da tela: o
tempo até a Mensagem aparecer (junção no cache do SWR e desenho da lista) não foi medido aqui, e
só o teste de ponta a ponta do Playwright mostra que ela aparece.

## Método

- Script `apps/chat-api/test/measure/message-latency.ts`, rodado à mão, fora das suítes, com
  `docker compose -f compose.yaml exec chat-api pnpm measure:latency`.
- 50 Pessoas diferentes, cada uma com um socket conectado e todas Membros de um Canal novo.
- 200 Mensagens enviadas pelo REST (`POST /v1/conversations/:id/messages`), uma por vez, com a
  autoria alternando entre as 50 Pessoas. Cada envio espera a chegada nos 50 sockets (até 5 s)
  antes do seguinte.
- Em cada socket, o relógio monotônico (`performance.now`) marca a chegada do `message.created`; o
  script marca o início do envio e a leitura da resposta. Total: 10.000 chegadas esperadas.

## Por que o critério usa o teto "início do envio → chegada"

O CA8 pede o tempo "entre a resposta do envio e a chegada". Medido assim, o valor sai negativo por
construção: a spec manda publicar o evento depois do commit e antes de a resposta HTTP voltar ao
cliente, então o `message.created` chega ao socket antes de o cliente ler a resposta. Um p95
negativo não diz nada sobre o critério de 1 s. Por isso a asserção do script e a conclusão usam o
teto "início do envio → chegada", que contém o tempo da gravação, da resposta e da publicação e é
sempre maior ou igual ao tempo "gravação → chegada" que o PRD pede. A medida "resposta → chegada"
fica registrada abaixo só para mostrar essa ordem.

## Resultado

Três rodadas seguidas, as três com 10.000 de 10.000 chegadas (nenhuma perdida). Valores da última
rodada, com a faixa das três entre parênteses:

| Medida | Início do envio → chegada (teto) | Resposta do envio → chegada |
| --- | --- | --- |
| p50 | 2,64 ms (2,46 a 2,64) | −0,16 ms (−0,17 a −0,16) |
| p95 | 3,79 ms (3,65 a 3,90) | −0,05 ms (−0,06 a −0,05) |
| p99 | 5,20 ms (4,86 a 5,28) | −0,04 ms |
| Máximo | 7,59 ms (7,24 a 7,59) | −0,03 ms |

## Conclusão

O p95 do teto "início do envio → chegada" ficou em até 3,90 ms nas três rodadas, muito abaixo do
critério de 1 s. A medida "resposta → chegada" fica abaixo de zero em todas as chegadas, o que
confirma que o evento sai antes da resposta. A medição é local, num único processo e sem rede, e
vale como prova de que a publicação direta não acrescenta espera relevante até o socket; ela não
prevê a latência de produção nem inclui a renderização, e as hipóteses de dimensionamento do HLD
seguem "A definir". O p95 do "digitando" é medido na tarefa 04.
