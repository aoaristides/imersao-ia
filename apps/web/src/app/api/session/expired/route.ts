import { NextResponse, type NextRequest } from "next/server";
import { env } from "@/app/config/env";
import { getCurrentPerson } from "@/app/services/chat-api";
import { sessionCookieOptions } from "@/app/services/session-cookie";

function redirectTo(request: NextRequest, pathname: string): NextResponse {
  const url = request.nextUrl.clone();
  url.pathname = pathname;
  url.search = "";
  return NextResponse.redirect(url);
}

/**
 * Apaga o cookie de uma Sessão que a API recusa e leva a "Entrar". Um Server Component não grava
 * cookie, então o layout logado redireciona para cá; a rota confere a Sessão de novo antes de
 * apagar, para um link de outro site não derrubar um cookie válido.
 */
export async function GET(request: NextRequest) {
  const token = request.cookies.get(env.SESSION_COOKIE_NAME)?.value;
  if (!token) {
    return redirectTo(request, "/entrar");
  }

  const result = await getCurrentPerson(token);
  if (result.status === "ok") {
    return redirectTo(request, "/");
  }

  const response = redirectTo(request, "/entrar");
  if (result.status === "unauthenticated") {
    response.cookies.set(env.SESSION_COOKIE_NAME, "", { ...sessionCookieOptions(), maxAge: 0 });
  }
  return response;
}
