import { listConversations } from "@/app/services/chat-api";
import { getSessionToken } from "@/app/services/session-cookie";

const PROBLEM_TITLES: Record<number, string> = {
  401: "Unauthorized",
  502: "Bad Gateway",
};

/** Resposta de erro `application/problem+json` (LLD, "Erros"). */
function problem(status: 401 | 502, code: string, detail: string): Response {
  return new Response(
    JSON.stringify({ type: "about:blank", title: PROBLEM_TITLES[status], status, detail, code }),
    { status, headers: { "Content-Type": "application/problem+json" } },
  );
}

/**
 * A lista de Conversas da Pessoa, lida pelo cliente quando o `sync` manda recarregar tudo. Um
 * Server Action não serve, porque roda em série (LLD, "Cliente", "Leituras e tempo real").
 */
export async function GET() {
  const token = await getSessionToken();
  if (!token) {
    return problem(401, "unauthenticated", "A sessão não existe ou não vale mais.");
  }

  const result = await listConversations(token);
  switch (result.status) {
    case "ok":
      return Response.json({ conversations: result.conversations }, { headers: { "Cache-Control": "no-store" } });
    case "unauthenticated":
      return problem(401, "unauthenticated", "A sessão não existe ou não vale mais.");
    case "failure":
      return problem(502, "bad_gateway", "Não foi possível ler as conversas.");
  }
}
