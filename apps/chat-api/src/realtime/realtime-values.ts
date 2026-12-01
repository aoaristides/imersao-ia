/**
 * Ping do WebSocket (LLD, "Valores e configuração"): o servidor pergunta a cada 10 s e espera 5 s
 * pela resposta. Menor que o padrão do Socket.IO (25 s e 20 s), para a queda sem fechamento da
 * conexão (Wi-Fi que some, computador suspenso) ser percebida em até 15 s.
 */
export const PING_INTERVAL_MS = 10_000;
export const PING_TIMEOUT_MS = 5_000;

/**
 * Intervalo de reconferência da Sessão no WebSocket (LLD, "Valores e configuração"): a cada volta,
 * a API reconfere a Sessão dos sockets conectados, que é o teto para uma Sessão revogada ou vencida
 * derrubar a aba. Constante, sem variável de ambiente.
 */
export const SESSION_RECHECK_INTERVAL_MS = 60_000;
