import { reconnectDelayMs } from "./reconnect-delay";

export type RealtimeState = "connecting" | "connected" | "disconnected";

/** Mensagem do `connect_error` quando a Sessão não vale (a API recusa o handshake com ela). */
export const UNAUTHENTICATED = "unauthenticated";

type Listener = (...args: never[]) => void;

/** O que a conexão usa do socket do Socket.IO; o socket real atende a esta forma. */
export type ConnectionSocket = {
  readonly connected: boolean;
  /** Verdadeiro enquanto o Manager reconecta sozinho; falso depois de um erro do middleware. */
  readonly active: boolean;
  connect(): unknown;
  disconnect(): unknown;
  on(event: string, listener: Listener): unknown;
  off(event: string, listener: Listener): unknown;
  io: {
    on(event: string, listener: Listener): unknown;
    off(event: string, listener: Listener): unknown;
  };
};

export type ConnectionEnvironment = {
  /** Recebe cada mudança do estado da conexão. */
  onState: (state: RealtimeState) => void;
  /**
   * Chamado quando a Sessão não vale: o handshake a recusa, chega `session.ended` ou o servidor
   * desconecta. A aba vai para "Entrar".
   */
  onUnauthenticated: () => void;
  /** O `window`, para ouvir `offline` e `online`. */
  target: Pick<Window, "addEventListener" | "removeEventListener">;
  random?: () => number;
};

/**
 * Liga a regra de conexão ao socket e devolve a função que a desliga, sem tocar em React.
 *
 * - Erro do middleware que não seja `unauthenticated`: o cliente desiste (`active` falso), então
 *   chama `connect()` de novo depois de uma espera. Erro de transporte o Manager reconecta sozinho
 *   (`active` verdadeiro), sem retry daqui.
 * - `session.ended` e a desconexão pelo servidor chamam `onUnauthenticated` uma vez, sem reconectar.
 * - O retry pendente se cancela ao conectar, e nunca mexe num socket que já conectou.
 * - O cliente ignora o `offline` do navegador quando o host é `localhost`: a aba o escuta.
 */
export function bindConnection(socket: ConnectionSocket, environment: ConnectionEnvironment): () => void {
  const { onState, onUnauthenticated, target, random } = environment;
  let attempt = 0;
  let retryTimer: ReturnType<typeof setTimeout> | undefined;
  let sessionEnded = false;

  function reconnectNow() {
    // Com a Sessão acabada, a aba já está a caminho de "Entrar": reconectar só geraria recusas.
    if (!sessionEnded && !socket.connected) {
      onState("connecting");
      socket.connect();
    }
  }

  function onConnect() {
    clearTimeout(retryTimer);
    attempt = 0;
    onState("connected");
  }

  function onDisconnect(reason: string) {
    onState("disconnected");
    // O servidor só desconecta quando a Sessão acabou (sair, revogação, vencimento): reconectar
    // seria um laço de recusas. O cliente não reconecta sozinho, e a aba vai para "Entrar".
    if (reason === "io server disconnect") {
      endSession();
    }
  }

  /** A Sessão acabou: vai para "Entrar" uma vez só, mesmo com o aviso e a desconexão em seguida. */
  function endSession() {
    if (sessionEnded) {
      return;
    }
    sessionEnded = true;
    clearTimeout(retryTimer);
    onUnauthenticated();
  }

  function onConnectError(error: Error) {
    if (error.message === UNAUTHENTICATED) {
      endSession();
      return;
    }
    onState("disconnected");
    if (socket.active) {
      return;
    }
    clearTimeout(retryTimer);
    retryTimer = setTimeout(reconnectNow, reconnectDelayMs(attempt++, random));
  }

  function onReconnectAttempt() {
    onState("connecting");
  }

  function onOffline() {
    socket.disconnect();
  }

  socket.on("connect", onConnect);
  socket.on("disconnect", onDisconnect);
  socket.on("connect_error", onConnectError);
  socket.on("session.ended", endSession);
  socket.io.on("reconnect_attempt", onReconnectAttempt);
  target.addEventListener("offline", onOffline);
  target.addEventListener("online", reconnectNow);
  socket.connect();

  return () => {
    clearTimeout(retryTimer);
    target.removeEventListener("offline", onOffline);
    target.removeEventListener("online", reconnectNow);
    socket.off("connect", onConnect);
    socket.off("disconnect", onDisconnect);
    socket.off("connect_error", onConnectError);
    socket.off("session.ended", endSession);
    socket.io.off("reconnect_attempt", onReconnectAttempt);
    socket.disconnect();
  };
}
