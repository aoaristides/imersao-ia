# Medição do p95 do "digitando"

F03-T04 · Critério: PRD da F03, história 3 (o aviso aparece em até 1 s no p95)

## Ambiente

- Contêiner `chat-api` do Docker Compose de desenvolvimento (Node v26.13.0, linux/aarch64, 14 CPUs
  visíveis), com o Postgres e o Redis nos outros contêineres do mesmo Compose.
- Banco `chat_test`; a API sobe dentro do próprio processo da medição, ouvindo em `127.0.0.1`, e os
  50 sockets clientes (`socket.io-client`, transporte `websocket`) rodam no mesmo processo. Não há
  rede entre o servidor e os clientes, e os clientes disputam o mesmo laço de eventos do Node. É a
  mesma base da medição do `message.created` (F03-T02).
- O "digitando" não usa banco nem Redis: o repasse confere só a sala do socket.

## O que a medição cobre

Ela mede a chegada do `typing.start` ao socket cliente. Não inclui a renderização da tela, o
intervalo de 3 s do aviso (`intervalo do aviso de digitando`) nem o tempo do navegador até emitir o
evento. O teste de ponta a ponta do Playwright mostra que o aviso aparece, mas não o mede.

## Método

- Script `apps/chat-api/test/measure/typing-latency.ts`, rodado à mão, fora das suítes, com
  `docker compose -f compose.yaml exec chat-api pnpm measure:typing`.
- 50 Pessoas diferentes, cada uma com um socket conectado, Membros de um Canal novo, todas com a
  Conversa aberta (`conversation.open` confirmado).
- 200 avisos (`typing.start`), um por vez, com o emissor em rodízio entre as 50 Pessoas. Cada aviso
  espera a chegada nos outros 49 sockets (até 5 s) antes do seguinte. Total: 9.800 chegadas
  esperadas.
- Em cada socket que recebe, o relógio monotônico (`performance.now`) marca a chegada; o script
  marca o instante da emissão. O tempo é "emissão → chegada".

## Resultado

Três rodadas seguidas, as três com 9.800 de 9.800 chegadas (nenhuma perdida). Valores da última
rodada, com a faixa das três entre parênteses:

| Medida | Emissão do `typing.start` → chegada |
| --- | --- |
| p50 | 0,41 ms (0,38 a 0,41) |
| p95 | 0,59 ms (0,55 a 0,59) |
| p99 | 0,98 ms (0,75 a 0,98) |
| Máximo | 1,56 ms (1,31 a 1,56) |

## Conclusão

O p95 ficou em até 0,59 ms nas três rodadas, muito abaixo do critério de 1 s. A medição é local,
num único processo e sem rede: ela mostra que o repasse pela sala não acrescenta espera relevante
até o socket, mas não prevê a latência de produção nem inclui a renderização. As hipóteses de
dimensionamento do HLD seguem "A definir".
