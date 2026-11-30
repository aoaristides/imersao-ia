import { NextResponse, type NextRequest } from "next/server";
import { env } from "./app/config/env";
import { loginPathFor, REQUESTED_PATH_HEADER } from "./app/utils/return-path";

/** Confere só se o cookie de sessão existe; quem valida a Sessão de verdade é a API do chat. */
export function proxy(request: NextRequest) {
  const requestedPath = request.nextUrl.pathname + request.nextUrl.search;

  if (request.cookies.has(env.SESSION_COOKIE_NAME)) {
    // O layout logado não recebe a URL; o cabeçalho leva o caminho pedido até ele.
    const headers = new Headers(request.headers);
    headers.set(REQUESTED_PATH_HEADER, requestedPath);
    // Tela logada não vai para o cache do navegador: voltar pelo histórico depois de sair não a mostra.
    const response = NextResponse.next({ request: { headers } });
    response.headers.set("Cache-Control", "no-store");
    return response;
  }

  const url = request.nextUrl.clone();
  const [pathname, search] = loginPathFor(requestedPath).split("?");
  url.pathname = pathname;
  url.search = search ? `?${search}` : "";
  return NextResponse.redirect(url);
}

export const config = {
  // Fora: "Entrar", as rotas do BFF, os arquivos do Next e os estáticos.
  matcher: ["/((?!entrar$|api/|_next/|.*\\..*).*)"],
};
