import { EventEmitter } from "node:events";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { bindConnection, type ConnectionSocket, type RealtimeState } from "./realtime-connection";

/** Um socket de mentira: emite os eventos e conta as chamadas de `connect()`. */
class FakeSocket extends EventEmitter {
  connected = false;
  active = true;
  connectCalls = 0;
  io = new EventEmitter();

  connect() {
    this.connectCalls++;
  }

  disconnect() {
    this.connected = false;
  }

  /** O servidor aceitou o handshake. */
  succeed() {
    this.connected = true;
    this.emit("connect");
  }
}

describe("bindConnection", () => {
  let socket: FakeSocket;
  let states: RealtimeState[];
  let unauthenticated: number;
  let target: EventEmitter & {
    addEventListener: EventEmitter["on"];
    removeEventListener: EventEmitter["off"];
  };

  beforeEach(() => {
    vi.useFakeTimers();
    socket = new FakeSocket();
    states = [];
    unauthenticated = 0;
    const emitter = new EventEmitter();
    target = Object.assign(emitter, {
      addEventListener: emitter.on.bind(emitter),
      removeEventListener: emitter.off.bind(emitter),
    });
    bindConnection(socket as unknown as ConnectionSocket, {
      onState: (state) => states.push(state),
      onUnauthenticated: () => unauthenticated++,
      target: target as unknown as Window,
      random: () => 0.5,
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("abre a conexão ao ligar", () => {
    expect(socket.connectCalls).toBe(1);
  });

  it("vai para Entrar quando o handshake recusa a Sessão, sem tentar de novo", () => {
    socket.active = false;

    socket.emit("connect_error", new Error("unauthenticated"));
    vi.advanceTimersByTime(10_000);

    expect(unauthenticated).toBe(1);
    expect(socket.connectCalls).toBe(1);
  });

  it("chama connect() de novo depois de uma espera quando o middleware recusa por outro motivo", () => {
    socket.active = false;

    socket.emit("connect_error", new Error("internal_error"));
    vi.advanceTimersByTime(1000);

    expect(socket.connectCalls).toBe(2);
    expect(states).toEqual(["disconnected", "connecting"]);
  });

  it("vai para Entrar uma vez só com o session.ended seguido da desconexão pelo servidor, sem reconectar", () => {
    socket.succeed();

    socket.emit("session.ended");
    socket.emit("disconnect", "io server disconnect");

    expect(unauthenticated).toBe(1);
    expect(socket.connectCalls).toBe(1);
  });

  it("vai para Entrar quando o servidor desconecta, sem reconectar", () => {
    socket.succeed();

    socket.emit("disconnect", "io server disconnect");

    expect(unauthenticated).toBe(1);
    expect(socket.connectCalls).toBe(1);
  });

  it("depois da Sessão acabada, o navegador online não reconecta e o handshake recusado não repete a ida a Entrar", () => {
    socket.succeed();
    socket.emit("session.ended");
    socket.emit("disconnect", "io server disconnect");

    target.emit("online");
    socket.emit("connect_error", new Error("unauthenticated"));

    expect(unauthenticated).toBe(1);
    expect(socket.connectCalls).toBe(1);
  });

  it("não vai para Entrar numa queda do transporte", () => {
    socket.succeed();

    socket.emit("disconnect", "transport close");

    expect(unauthenticated).toBe(0);
  });

  it("deixa o Manager reconectar sozinho num erro de transporte", () => {
    socket.active = true;

    socket.emit("connect_error", new Error("websocket error"));
    vi.advanceTimersByTime(10_000);

    expect(socket.connectCalls).toBe(1);
    expect(states).toEqual(["disconnected"]);
  });

  it("não deixa o retry pendente derrubar o estado depois que o socket conectou", () => {
    socket.active = false;
    socket.emit("connect_error", new Error("internal_error"));

    socket.succeed();
    vi.advanceTimersByTime(10_000);

    expect(states.at(-1)).toBe("connected");
    expect(socket.connectCalls).toBe(1);
  });

  it("ignora o retry quando o socket já conectou por outro caminho", () => {
    socket.active = false;
    socket.emit("connect_error", new Error("internal_error"));
    socket.connected = true;

    vi.advanceTimersByTime(10_000);

    expect(states).toEqual(["disconnected"]);
    expect(socket.connectCalls).toBe(1);
  });

  it("não mexe no estado quando o navegador volta a ficar online com o socket conectado", () => {
    socket.succeed();

    target.emit("online");

    expect(states).toEqual(["connected"]);
    expect(socket.connectCalls).toBe(1);
  });

  it("volta a conectar quando o navegador fica online com o socket desconectado", () => {
    target.emit("offline");

    target.emit("online");

    expect(states).toEqual(["connecting"]);
    expect(socket.connectCalls).toBe(2);
  });
});
