import { NextResponse, type NextRequest } from "next/server";
import { env } from "@/app/config/env";
import { getCurrentPerson } from "@/app/services/chat-api";
import { sessionCookieOptions } from "@/app/services/session-cookie";
import { loginPathFor, safeReturnPath } from "@/app/utils/return-path";

/**
 * Redireciona com `Location` relativo: o navegador o resolve contra o endereço que abriu
 * (RFC 9110, 10.2.2), então o destino não depende de `Host` nem de `X-Forwarded-Proto`.
 */
function redirectTo(path: string): NextResponse {
  return new NextResponse(null, { status: 307, headers: { Location: path } });
}

/**
 * Apaga o cookie de uma Sessão que a API recusa e leva a "Entrar", com o caminho pedido em
 * `?para=`. Um Server Component não grava cookie, então o layout logado e a tela "Entrar"
 * redirecionam para cá; a rota confere a Sessão de novo antes de apagar, para um link de outro
 * site não derrubar um cookie válido.
 */
export async function GET(request: NextRequest) {
  const returnPath = request.nextUrl.searchParams.get("para");
  const token = request.cookies.get(env.SESSION_COOKIE_NAME)?.value;
  if (!token) {
    return redirectTo(loginPathFor(returnPath));
  }

  const result = await getCurrentPerson(token);
  // Sessão válida, ou a API falhou (rede, 5xx, tempo esgotado): o cookie fica, e o caminho pedido
  // mostra a tela pedida ou o erro de sessão com "Tentar de novo".
  if (result.status !== "unauthenticated") {
    return redirectTo(safeReturnPath(returnPath));
  }

  const response = redirectTo(loginPathFor(returnPath));
  response.cookies.set(env.SESSION_COOKIE_NAME, "", { ...sessionCookieOptions(), maxAge: 0 });
  return response;
}
