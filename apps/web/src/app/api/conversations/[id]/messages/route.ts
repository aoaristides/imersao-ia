import { type NextRequest } from "next/server";
import { listMessages } from "@/app/services/chat-api";
import { getSessionToken } from "@/app/services/session-cookie";

const PROBLEM_TITLES: Record<number, string> = {
  401: "Unauthorized",
  404: "Not Found",
  502: "Bad Gateway",
};

/** Resposta de erro `application/problem+json` (LLD, "Erros"). */
function problem(status: 401 | 404 | 502, code: string, detail: string): Response {
  return new Response(
    JSON.stringify({ type: "about:blank", title: PROBLEM_TITLES[status], status, detail, code }),
    { status, headers: { "Content-Type": "application/problem+json" } },
  );
}

/**
 * Páginas anteriores do histórico, lidas pelo cliente: repassa `before` à API pelo service. Um
 * Server Action não serve, porque roda em série (LLD, "Cliente", "Leituras e tempo real").
 */
export async function GET(request: NextRequest, context: RouteContext<"/api/conversations/[id]/messages">) {
  const { id } = await context.params;
  const token = await getSessionToken();
  if (!token) {
    return problem(401, "unauthenticated", "A sessão não existe ou não vale mais.");
  }

  const before = request.nextUrl.searchParams.get("before") ?? undefined;
  const result = await listMessages(token, id, { before });
  switch (result.status) {
    case "ok":
      return Response.json(result.page, { headers: { "Cache-Control": "no-store" } });
    case "unauthenticated":
      return problem(401, "unauthenticated", "A sessão não existe ou não vale mais.");
    case "not_found":
      return problem(404, "conversation_not_found", "A Conversa não foi encontrada.");
    case "failure":
      return problem(502, "bad_gateway", "Não foi possível ler o histórico.");
  }
}
