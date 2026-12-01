"use server";

import { addMembers } from "@/app/services/chat-api";
import { getSessionToken } from "@/app/services/session-cookie";

/** Pessoas por adição ao Canal (LLD, "Valores e configuração"): a mesma regra da API. */
const MEMBERS_PER_ADDITION = 100;

export type AddMembersInput = { conversationId: string; personIds: string[] };

export type AddMembersActionResult =
  | { kind: "ok"; addedPersonIds: string[]; memberCount: number }
  | { kind: "invalid" }
  | { kind: "not_found" }
  | { kind: "not_editable" }
  | { kind: "unauthenticated" }
  | { kind: "failure" };

/**
 * Server Action de adicionar Pessoas ao Canal privado: valida a entrada como a API (de 1 até as
 * Pessoas por adição, sem repetir) e chama a API pelo service.
 */
export async function addMembersAction(input: AddMembersInput): Promise<AddMembersActionResult> {
  const personIds = Array.isArray(input.personIds) ? input.personIds.map(String) : [];
  const isValid =
    personIds.length >= 1 &&
    personIds.length <= MEMBERS_PER_ADDITION &&
    new Set(personIds.map((id) => id.toLowerCase())).size === personIds.length;
  if (!isValid) {
    return { kind: "invalid" };
  }

  const token = await getSessionToken();
  if (!token) {
    return { kind: "unauthenticated" };
  }
  const result = await addMembers(token, String(input.conversationId), personIds);
  return result.status === "ok"
    ? { kind: "ok", addedPersonIds: result.addedPersonIds, memberCount: result.memberCount }
    : { kind: result.status };
}
