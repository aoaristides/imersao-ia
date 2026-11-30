type DateParts = { year: number; month: number; day: number };

/** Ano, mês e dia do instante, no fuso dado. */
function datePartsIn(date: Date, timeZone: string): DateParts {
  const parts = new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "numeric",
    day: "numeric",
    timeZone,
  }).formatToParts(date);
  const read = (type: string) => Number(parts.find((part) => part.type === type)?.value);
  return { year: read("year"), month: read("month"), day: read("day") };
}

function keyOf({ year, month, day }: DateParts): string {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/** O dia do calendário do instante no fuso ("2026-11-09"): dois instantes do mesmo dia têm a mesma chave. */
export function dayKey(isoDate: string, timeZone: string): string {
  return keyOf(datePartsIn(new Date(isoDate), timeZone));
}

/** O dia anterior ao dado, no calendário (a aritmética é em UTC, sem horário de verão no meio). */
function previousDay({ year, month, day }: DateParts): DateParts {
  const previous = new Date(Date.UTC(year, month - 1, day - 1));
  return {
    year: previous.getUTCFullYear(),
    month: previous.getUTCMonth() + 1,
    day: previous.getUTCDate(),
  };
}

/**
 * Rótulo do DayDivider: "Hoje", "Ontem", a data sem o ano no ano corrente ("3 de novembro") e
 * com o ano nos anteriores ("3 de novembro de 2025"). "Hoje" e "Ontem" valem contra `now`, no fuso.
 */
export function dayLabel(isoDate: string, now: string, timeZone: string): string {
  const date = new Date(isoDate);
  const messageParts = datePartsIn(date, timeZone);
  const todayParts = datePartsIn(new Date(now), timeZone);
  const messageKey = keyOf(messageParts);

  if (messageKey === keyOf(todayParts)) {
    return "Hoje";
  }
  if (messageKey === keyOf(previousDay(todayParts))) {
    return "Ontem";
  }
  return new Intl.DateTimeFormat("pt-BR", {
    day: "numeric",
    month: "long",
    ...(messageParts.year === todayParts.year ? {} : { year: "numeric" }),
    timeZone,
  }).format(date);
}
