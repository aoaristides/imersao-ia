import type { SyncEvent } from "chat-events";

/** `<época>:<ms>-<seq>`: a época não tem `:`, e o id é o do stream do Redis. */
type ParsedCursor = { epoch: string; ms: number; seq: number };

function parseCursor(cursor: string): ParsedCursor | null {
  const match = /^([^:]+):(\d+)-(\d+)$/.exec(cursor);
  return match ? { epoch: match[1], ms: Number(match[2]), seq: Number(match[3]) } : null;
}

/**
 * Compara dois cursores da mesma época: negativo quando `a` vem antes de `b`. `null` quando não
 * dá para comparar (época diferente ou texto que não é cursor).
 */
export function compareCursors(a: string, b: string): number | null {
  const left = parseCursor(a);
  const right = parseCursor(b);
  if (!left || !right || left.epoch !== right.epoch) {
    return null;
  }
  return left.ms - right.ms || left.seq - right.seq;
}

/**
 * O cursor mais novo entre o atual e o que chegou. Sem atual, ou com época diferente (o Redis
 * recomeçou), vale o que chegou.
 */
export function latestCursor(current: string | null, incoming: string | null | undefined): string | null {
  if (!incoming) {
    return current;
  }
  if (!current) {
    return incoming;
  }
  const order = compareCursors(current, incoming);
  return order === null || order < 0 ? incoming : current;
}

type CursorEvent = { event_id?: string };

/**
 * Ordena os eventos guardados até o `sync` pelo id de evento e tira os repetidos. Os sem id (o
 * Redis falhou ao guardar) ficam no fim, na ordem em que chegaram.
 */
export function orderPendingEvents<E extends CursorEvent>(events: E[]): E[] {
  const seen = new Set<string>();
  const withId: E[] = [];
  const withoutId: E[] = [];
  for (const event of events) {
    if (event.event_id === undefined) {
      withoutId.push(event);
    } else if (!seen.has(event.event_id)) {
      seen.add(event.event_id);
      withId.push(event);
    }
  }
  // `sort` é estável: ids de épocas diferentes (incomparáveis) mantêm a ordem de chegada.
  withId.sort((a, b) => compareCursors(a.event_id as string, b.event_id as string) ?? 0);
  return [...withId, ...withoutId];
}

export type EventSequencer<E extends CursorEvent> = {
  /** O último cursor recebido, para o `auth` do próximo handshake; nulo antes do primeiro. */
  cursor: () => string | null;
  /** Um evento chegou: guardado até o `sync`, e depois aplicado na hora. */
  receive: (event: E) => void;
  /** O `sync` chegou: aplica os guardados, em ordem e sem repetir, e passa a aplicar na chegada. */
  sync: (event: SyncEvent) => void;
  /** A conexão caiu: os eventos do ciclo seguinte voltam a esperar o `sync`. */
  disconnect: () => void;
};

/**
 * A ordem dos eventos de uma aba (spec da F03, "Conexão por aba"): guarda o cursor em memória e,
 * a cada conexão, segura os eventos até o `sync` e então os aplica em ordem de id de evento, sem
 * repetir um id. Sem React: quem usa passa `apply` e chama os métodos nos eventos do socket.
 */
export function createEventSequencer<E extends CursorEvent>(apply: (event: E) => void): EventSequencer<E> {
  let cursor: string | null = null;
  let isSynced = false;
  let pending: E[] = [];

  function applyAndAdvance(event: E) {
    apply(event);
    cursor = latestCursor(cursor, event.event_id);
  }

  return {
    cursor: () => cursor,
    receive(event) {
      if (isSynced) {
        // O mesmo evento pode chegar no reenvio e ao vivo (a publicação não espera o reenvio): o
        // que já está no cursor foi aplicado.
        if (event.event_id !== undefined && cursor !== null) {
          const order = compareCursors(event.event_id, cursor);
          if (order !== null && order <= 0) {
            return;
          }
        }
        applyAndAdvance(event);
      } else {
        pending.push(event);
      }
    },
    sync(event) {
      // Com `reset`, o cursor do `sync` vale por si (a época pode ter mudado); sem ele, só avança.
      cursor = event.reset ? event.cursor : latestCursor(cursor, event.cursor);
      const ordered = orderPendingEvents(pending);
      pending = [];
      isSynced = true;
      for (const item of ordered) {
        applyAndAdvance(item);
      }
    },
    disconnect() {
      isSynced = false;
      pending = [];
    },
  };
}
