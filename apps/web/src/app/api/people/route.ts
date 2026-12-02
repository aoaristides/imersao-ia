import { type NextRequest } from "next/server";
import { searchPeople } from "@/app/services/chat-api";
import { getSessionToken } from "@/app/services/session-cookie";

const PROBLEM_TITLES: Record<number, string> = {
  400: "Bad Request",
  401: "Unauthorized",
  404: "Not Found",
  502: "Bad Gateway",
};

/** Resposta de erro `application/problem+json` (LLD, "Erros"). */
function problem(status: 400 | 401 | 404 | 502, code: string, detail: string): Response {
  return new Response(
    JSON.stringify({ type: "about:blank", title: PROBLEM_TITLES[status], status, detail, code }),
    { status, headers: { "Content-Type": "application/problem+json" } },
  );
}

/**
 * A busca de Pessoas pelo nome, lida pelo cliente: repassa `q` e `not_member_of` à API pelo
 * service. Um Server Action não serve, porque roda em série (LLD, "Cliente", "Leituras e tempo real").
 */
export async function GET(request: NextRequest) {
  const token = await getSessionToken();
  if (!token) {
    return problem(401, "unauthenticated", "A sessão não existe ou não vale mais.");
  }

  const q = request.nextUrl.searchParams.get("q") ?? "";
  const notMemberOf = request.nextUrl.searchParams.get("not_member_of") ?? "";
  const result = await searchPeople(token, { q, notMemberOf });
  switch (result.status) {
    case "ok":
      return Response.json({ people: result.people }, { headers: { "Cache-Control": "no-store" } });
    case "invalid":
      return problem(400, "validation_failed", "A requisição tem dados inválidos.");
    case "unauthenticated":
      return problem(401, "unauthenticated", "A sessão não existe ou não vale mais.");
    case "not_found":
      return problem(404, "conversation_not_found", "A Conversa não foi encontrada.");
    case "failure":
      return problem(502, "bad_gateway", "Não foi possível buscar as pessoas.");
  }
}
