import { NextResponse, type NextRequest } from "next/server";
import { env } from "./app/config/env";

/** Confere só se o cookie de sessão existe; quem valida a Sessão de verdade é a API do chat. */
export function proxy(request: NextRequest) {
  if (request.cookies.has(env.SESSION_COOKIE_NAME)) {
    return NextResponse.next();
  }

  const url = request.nextUrl.clone();
  url.pathname = "/entrar";
  url.search = "";
  return NextResponse.redirect(url);
}

export const config = {
  // Fora: "Entrar", as rotas do BFF, os arquivos do Next e os estáticos.
  matcher: ["/((?!entrar$|api/|_next/|.*\\..*).*)"],
};
