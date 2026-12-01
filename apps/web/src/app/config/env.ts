import { z } from "zod";

/** Variáveis de ambiente da web, lidas e validadas uma vez, no carregamento do módulo. */
const envSchema = z.object({
  CHAT_API_URL: z.url(),
  // Endereço em que o navegador abre o WebSocket da API do chat; lido no servidor e passado ao
  // provedor cliente, sem `NEXT_PUBLIC_` (spec da F03, "Cliente").
  CHAT_API_PUBLIC_URL: z.url(),
  SESSION_COOKIE_NAME: z.string().min(1),
  // Vazio vale como ausente: no local o cookie é só de host, sem o atributo Domain.
  SESSION_COOKIE_DOMAIN: z
    .string()
    .optional()
    .transform((value) => (value ? value : undefined)),
  // Só "true" ou "false": um valor digitado errado não desliga o Secure sem aviso.
  SESSION_COOKIE_SECURE: z
    .enum(["true", "false"])
    .transform((value) => value === "true"),
});

export type Env = z.infer<typeof envSchema>;

/**
 * Valida o ambiente. Em caso de erro, lança listando as variáveis inválidas pelo nome,
 * sem repetir o valor recebido (pode ser um segredo).
 */
export function parseEnv(raw: Record<string, unknown>): Env {
  const result = envSchema.safeParse(raw);
  if (result.success) {
    return result.data;
  }

  const names = [
    ...new Set(result.error.issues.map((issue) => issue.path.join(".") || "(ambiente)")),
  ];
  throw new Error(`Configuração inválida: ${names.join(", ")}`);
}

/** Ambiente já validado. Único ponto da web que lê `process.env`. */
export const env: Env = parseEnv(process.env);
