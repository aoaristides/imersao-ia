import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import type { RedisConnection } from '../redis/redis-client.js';
import { REDIS_CLIENT } from '../redis/redis.tokens.js';
import { EVENTS_RETENTION_MS } from './realtime-values.js';
import type { StoredEvent } from './stored-event.js';

const EPOCH_KEY = 'events:epoch';

/** O id do stream que não existe ou ainda não teve evento. */
const EMPTY_STREAM_ID = '0-0';

/** Um evento guardado com o cursor dele (`<época>:<id do stream>`). */
export interface RecoveredEvent {
  eventId: string;
  event: StoredEvent;
}

/**
 * O que a reconexão recebe: o cursor atual da Pessoa e, quando o cursor do cliente vale, os
 * eventos depois dele. `lost` quer dizer que o cliente deve recarregar (os `events` vêm vazios).
 */
export interface ReadSinceResult {
  lost: boolean;
  events: RecoveredEvent[];
  cursor: string;
}

function streamKey(personId: string): string {
  return `events:person:${personId}`;
}

/** Separa `<época>:<id>`; `undefined` se o texto não tem essa forma. A época não tem `:`. */
export function parseCursor(
  cursor: unknown,
): { epoch: string; id: string } | undefined {
  if (typeof cursor !== 'string') {
    return undefined;
  }
  const match = /^([^:]+):(\d+)-(\d+)$/.exec(cursor);
  return match ? { epoch: match[1], id: `${match[2]}-${match[3]}` } : undefined;
}

/** Compara dois ids de stream (`<ms>-<seq>`) pelos números; negativo quando `a` vem antes. */
function compareIds(a: string, b: string): number {
  const [aMs, aSeq] = a.split('-').map(Number);
  const [bMs, bSeq] = b.split('-').map(Number);
  return aMs - bMs || aSeq - bSeq;
}

/**
 * A resposta do `XINFO STREAM` como objeto. O cliente a devolve como mapa (RESP3); a lista plana de
 * nome e valor (RESP2) também é aceita.
 */
function infoToObject(reply: unknown): Record<string, unknown> {
  if (!Array.isArray(reply)) {
    return reply as Record<string, unknown>;
  }
  const list = reply as unknown[];
  const info: Record<string, unknown> = {};
  for (let index = 0; index + 1 < list.length; index += 2) {
    info[String(list[index])] = list[index + 1];
  }
  return info;
}

/** O id de uma entrada `[id, [campo, valor, ...]]`. */
function entryId(entry: unknown): string {
  return String((entry as unknown[])[0]);
}

function entryEvent(entry: unknown): StoredEvent {
  const fields = (entry as unknown[][])[1];
  const position = fields.findIndex((field) => field === 'event');
  return JSON.parse(String(fields[position + 1])) as StoredEvent;
}

/**
 * Os eventos por Pessoa no Redis (LLD, "Integrações externas", "Eventos por pessoa"): um stream por
 * Pessoa e uma época que denuncia a perda dos dados. O cursor é `<época>:<id do stream>`.
 */
@Injectable()
export class EventsStore {
  /**
   * Quando (ms) cada Pessoa perdeu um evento porque o Redis falhou. Fica na memória do processo:
   * um reinício da API a perde. Vale por conexão, e não é apagada ao ler: toda aba com cursor
   * anterior à perda recebe `reset`. Expira depois da retenção, quando um cursor mais velho que ela
   * já não vale de qualquer forma.
   */
  private readonly lostAt = new Map<string, number>();

  constructor(@Inject(REDIS_CLIENT) private readonly redis: RedisConnection) {}

  /**
   * Grava o evento no stream de cada Pessoa, cortando o que passou da retenção, e devolve o cursor
   * de cada uma, na ordem de `personIds`.
   */
  async append(personIds: string[], event: StoredEvent): Promise<string[]> {
    return this.appendEach(personIds.map((personId) => ({ personId, event })));
  }

  /**
   * Como `append`, com um evento por Pessoa (a carga do `conversation.member_added` muda de uma
   * Pessoa para outra). O mesmo objeto de evento é serializado uma vez só.
   */
  async appendEach(
    entries: { personId: string; event: StoredEvent }[],
  ): Promise<string[]> {
    const epoch = await this.epoch();
    const minId = String(Date.now() - EVENTS_RETENTION_MS);
    const serialized = new Map<StoredEvent, string>();
    const ids = await this.redis.commands(
      entries.map(({ personId, event }) => {
        let json = serialized.get(event);
        if (json === undefined) {
          json = JSON.stringify(event);
          serialized.set(event, json);
        }
        return [
          'XADD',
          streamKey(personId),
          'MINID',
          '~',
          minId,
          '*',
          'event',
          json,
        ];
      }),
    );
    return ids.map((id) => `${epoch}:${String(id)}`);
  }

  /** O cursor atual da Pessoa: o último id gerado no stream dela, ou `0-0` se ele não existe. */
  async currentCursor(personId: string): Promise<string> {
    const epoch = await this.epoch();
    const { lastId } = await this.streamState(personId);
    return `${epoch}:${lastId}`;
  }

  /**
   * Os eventos da Pessoa depois do cursor, ou `lost`. O cursor está perdido quando a época difere
   * ou quando há eventos mais novos que ele e o primeiro que sobrou no stream é posterior a ele (ou
   * não sobrou nenhum): o corte pode ter apagado algum evento depois do cursor.
   */
  async readSince(
    personId: string,
    cursor: { epoch: string; id: string },
  ): Promise<ReadSinceResult> {
    const epoch = await this.epoch();
    const { lastId, firstId, length, added } = await this.streamState(personId);
    const current = `${epoch}:${lastId}`;
    if (cursor.epoch !== epoch || this.lostAfter(personId, cursor.id)) {
      return { lost: true, events: [], cursor: current };
    }
    const hasNewer = compareIds(lastId, cursor.id) > 0;
    // O cursor `0-0` é o de um stream que estava vazio: todo evento guardado é posterior a ele,
    // então o primeiro que sobrou ser posterior não prova corte. Aí o corte aparece em ter entrado
    // mais eventos do que sobraram.
    const mayHaveCut =
      cursor.id === EMPTY_STREAM_ID
        ? added > length
        : firstId === null || compareIds(firstId, cursor.id) > 0;
    if (hasNewer && mayHaveCut) {
      return { lost: true, events: [], cursor: current };
    }
    if (!hasNewer) {
      return { lost: false, events: [], cursor: current };
    }
    const entries = (await this.redis.command([
      'XRANGE',
      streamKey(personId),
      `(${cursor.id}`,
      '+',
    ])) as unknown[];
    const events = entries.map((entry) => ({
      eventId: `${epoch}:${entryId(entry)}`,
      event: entryEvent(entry),
    }));
    return { lost: false, events, cursor: current };
  }

  /**
   * Marca as Pessoas que perderam o evento agora: toda reconexão delas com cursor anterior a este
   * instante responde `reset`, de qualquer aba.
   */
  markLost(personIds: string[]): void {
    const now = Date.now();
    this.expireLostMarks(now);
    for (const personId of personIds) {
      this.lostAt.set(personId, now);
    }
  }

  /** Verdadeiro se a Pessoa perdeu um evento depois de o cursor (id de stream) ser gerado. */
  private lostAfter(personId: string, cursorId: string): boolean {
    this.expireLostMarks(Date.now());
    const at = this.lostAt.get(personId);
    return at !== undefined && Number(cursorId.split('-')[0]) < at;
  }

  private expireLostMarks(now: number): void {
    for (const [personId, at] of this.lostAt) {
      if (now - at > EVENTS_RETENTION_MS) {
        this.lostAt.delete(personId);
      }
    }
  }

  /**
   * O último id gerado, o primeiro id que sobrou, quantas entradas há e quantas já entraram; um
   * stream que não existe é vazio.
   */
  private async streamState(personId: string): Promise<{
    lastId: string;
    firstId: string | null;
    length: number;
    added: number;
  }> {
    let reply: unknown;
    try {
      reply = await this.redis.command([
        'XINFO',
        'STREAM',
        streamKey(personId),
      ]);
    } catch (error) {
      if (error instanceof Error && error.message.includes('no such key')) {
        return { lastId: EMPTY_STREAM_ID, firstId: null, length: 0, added: 0 };
      }
      throw error;
    }
    const info = infoToObject(reply);
    const first = info['first-entry'];
    return {
      lastId: String(info['last-generated-id']),
      firstId: first ? entryId(first) : null,
      length: Number(info['length']),
      // Sem `entries-added` (Redis anterior ao 7) o corte não é detectável: conta como perdido.
      added:
        info['entries-added'] === undefined
          ? Number.POSITIVE_INFINITY
          : Number(info['entries-added']),
    };
  }

  /**
   * A época, lida a cada uso para pegar a perda dos dados. `SET NX GET` (Redis 7 ou mais novo) é
   * atômico: devolve a época que já existia, ou nulo quando acabou de gravar a nova.
   */
  private async epoch(): Promise<string> {
    const fresh = randomUUID();
    const existing = await this.redis.command([
      'SET',
      EPOCH_KEY,
      fresh,
      'NX',
      'GET',
    ]);
    return typeof existing === 'string' ? existing : fresh;
  }
}
