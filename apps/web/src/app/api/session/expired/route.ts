import { NextResponse, type NextRequest } from "next/server";
import { env } from "@/app/config/env";
import { getCurrentPerson } from "@/app/services/chat-api";
import { sessionCookieOptions } from "@/app/services/session-cookie";
import { loginPathFor, safeReturnPath } from "@/app/utils/return-path";

function redirectTo(request: NextRequest, path: string): NextResponse {
  // O host vem do cabeçalho: `nextUrl` traz o do servidor (`0.0.0.0` com `--hostname 0.0.0.0`).
  const host = request.headers.get("host") ?? request.nextUrl.host;
  const protocol = request.headers.get("x-forwarded-proto") ?? request.nextUrl.protocol.replace(":", "");
  return NextResponse.redirect(new URL(path, `${protocol}://${host}`));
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
    return redirectTo(request, loginPathFor(returnPath));
  }

  const result = await getCurrentPerson(token);
  // Sessão válida, ou a API falhou (rede, 5xx, tempo esgotado): o cookie fica, e o caminho pedido
  // mostra a tela pedida ou o erro de sessão com "Tentar de novo".
  if (result.status !== "unauthenticated") {
    return redirectTo(request, safeReturnPath(returnPath));
  }

  const response = redirectTo(request, loginPathFor(returnPath));
  response.cookies.set(env.SESSION_COOKIE_NAME, "", { ...sessionCookieOptions(), maxAge: 0 });
  return response;
}
