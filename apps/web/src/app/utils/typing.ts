/** Intervalo mínimo entre dois avisos de "digitando" de quem escreve (LLD, "Valores e configuração"). */
export const TYPING_NOTICE_INTERVAL_MS = 3_000;

/** Prazo de quem vê: sem novo aviso, a Pessoa sai do "digitando" (LLD, "Valores e configuração"). */
export const TYPING_EXPIRY_MS = 5_000;

/** Quem está digitando, como a API repassa. */
export type Typer = { id: string; name: string };

/**
 * O que a caixa de mensagem avisa a cada mudança do texto, sem tocar em socket nem relógio:
 * - `"start"`: o texto não está vazio e a Pessoa nunca avisou, ou o último aviso passou do intervalo;
 * - `"stop"`: o texto ficou vazio depois de um aviso;
 * - `null`: nada a avisar.
 *
 * `lastStartAt` é o instante do último `start` ainda valendo, ou `null` se a última coisa avisada
 * foi `stop` (ou nada).
 */
export function typingNotice(
  text: string,
  lastStartAt: number | null,
  now: number,
  intervalMs: number = TYPING_NOTICE_INTERVAL_MS,
): "start" | "stop" | null {
  if (text.length === 0) {
    return lastStartAt === null ? null : "stop";
  }
  if (lastStartAt === null || now - lastStartAt >= intervalMs) {
    return "start";
  }
  return null;
}

/** Põe a Pessoa no fim da lista, ou a deixa onde está se já estava (a ordem é a de chegada). */
export function addTyper(typers: Typer[], person: Typer): Typer[] {
  return typers.some((typer) => typer.id === person.id) ? typers : [...typers, person];
}

/** Tira a Pessoa da lista; sem ela, devolve a mesma lista. */
export function removeTyper(typers: Typer[], personId: string): Typer[] {
  return typers.some((typer) => typer.id === personId)
    ? typers.filter((typer) => typer.id !== personId)
    : typers;
}

/**
 * O texto do "digitando": "Fulano está digitando…", "Fulano e Beltrana estão digitando…" e, com
 * três ou mais, "Várias pessoas estão digitando…". Vazio, sem ninguém.
 */
export function typingLabel(typers: Typer[]): string {
  if (typers.length === 0) {
    return "";
  }
  if (typers.length === 1) {
    return `${typers[0].name} está digitando…`;
  }
  if (typers.length === 2) {
    return `${typers[0].name} e ${typers[1].name} estão digitando…`;
  }
  return "Várias pessoas estão digitando…";
}
