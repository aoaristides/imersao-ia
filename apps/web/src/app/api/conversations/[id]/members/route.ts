import { listMembers } from "@/app/services/chat-api";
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
 * Os Membros da Conversa, lidos pelo cliente ao abrir a lista e a cada Membro adicionado. Um
 * Server Action não serve, porque roda em série (LLD, "Cliente", "Leituras e tempo real").
 */
export async function GET(_request: Request, context: RouteContext<"/api/conversations/[id]/members">) {
  const { id } = await context.params;
  const token = await getSessionToken();
  if (!token) {
    return problem(401, "unauthenticated", "A sessão não existe ou não vale mais.");
  }

  const result = await listMembers(token, id);
  switch (result.status) {
    case "ok":
      return Response.json({ members: result.members }, { headers: { "Cache-Control": "no-store" } });
    case "unauthenticated":
      return problem(401, "unauthenticated", "A sessão não existe ou não vale mais.");
    case "not_found":
      return problem(404, "conversation_not_found", "A Conversa não foi encontrada.");
    case "failure":
      return problem(502, "bad_gateway", "Não foi possível ler os membros.");
  }
}
