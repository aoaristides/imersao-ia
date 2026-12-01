# Medição do p95 de `message.created`

F03-T02 · Critério: PRD da F03, histórias 1 e 3 (até 1 s no p95, da gravação à chegada)

## Ambiente

- Contêiner `chat-api` do Docker Compose de desenvolvimento (Node v26.13.0, linux/aarch64, 14 CPUs
  visíveis), numa máquina Apple M4 Pro, com o Postgres e o Redis nos outros contêineres do mesmo
  Compose.
- Banco `chat_test`; a API sobe dentro do próprio processo da medição, ouvindo em `127.0.0.1`, e os
  50 sockets clientes (`socket.io-client`, transporte `websocket`) rodam no mesmo processo. Não há
  rede entre o servidor e os clientes, e os clientes disputam o mesmo laço de eventos do Node.
- Sem Redis na publicação (a tarefa 07 o introduz): o evento sai direto, sem `event_id`.

## Método

- Script `apps/chat-api/test/measure/message-latency.ts`, rodado à mão, fora das suítes, com
  `docker compose -f compose.yaml exec chat-api pnpm measure:latency`.
- 50 Pessoas diferentes, cada uma com um socket conectado e todas Membros de um Canal novo.
- 200 Mensagens enviadas pelo REST (`POST /v1/conversations/:id/messages`), uma por vez, com a
  autoria alternando entre as 50 Pessoas. Cada envio espera a chegada nos 50 sockets (até 5 s)
  antes do seguinte.
- Em cada socket, o relógio monotônico (`performance.now`) marca a chegada do `message.created`; o
  script marca o início do envio e a leitura da resposta. Total: 10.000 chegadas esperadas.
- A API publica o evento antes de a resposta do envio chegar ao cliente, então o evento costuma
  chegar antes de a resposta ser lida. Por isso há duas medidas: o tempo da resposta do envio à
  chegada (o do critério, negativo quando o evento chega antes) e o do início do envio à chegada,
  que é um teto do tempo da gravação à chegada.

## Resultado

Três rodadas seguidas, as três com 10.000 de 10.000 chegadas (nenhuma perdida). Valores da última
rodada, com a faixa das três entre parênteses:

| Medida | Início do envio → chegada (teto) | Resposta do envio → chegada |
| --- | --- | --- |
| p50 | 2,39 ms (2,31 a 2,39) | −0,16 ms |
| p95 | 3,56 ms (3,46 a 3,76) | −0,05 ms (−0,06 a −0,05) |
| p99 | 4,94 ms (4,51 a 4,94) | −0,04 ms |
| Máximo | 7,01 ms (7,00 a 7,17) | −0,03 ms |

## Conclusão

O p95 do início do envio à chegada ficou em até 3,76 ms nas três rodadas, e o da resposta do envio
à chegada, abaixo de zero: o evento chega antes de o cliente ler a resposta. Os dois ficam muito
abaixo do critério de 1 s. A medição é local, num único processo e sem rede, e vale como prova de
que a publicação direta não acrescenta espera relevante; ela não prevê a latência de produção, e as
hipóteses de dimensionamento do HLD seguem "A definir".
