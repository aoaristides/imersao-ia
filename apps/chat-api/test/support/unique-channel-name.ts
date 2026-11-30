import { randomUUID } from 'node:crypto';

/** Nome de Canal único por chamada, válido pela regra do nome, para cada teste criar o próprio Canal. */
export function uniqueChannelName(prefix = 'canal'): string {
  return `${prefix}-${randomUUID().replaceAll('-', '').slice(0, 16)}`;
}
