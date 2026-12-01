import { z } from 'zod';

/** Variáveis de ambiente da API do chat, lidas e validadas uma vez na subida. */
export const envSchema = z.object({
  DATABASE_URL: z
    .string()
    .regex(/^postgres(ql)?:\/\//, 'deve ser uma URL postgres://'),
  // Nome do cookie de sessão que o BFF repassa: o mesmo valor da web (LLD, "Interfaces").
  SESSION_COOKIE_NAME: z.string().min(1),
  // Duração da Sessão, em dias sem uso (LLD, "Valores e configuração").
  SESSION_TTL_DAYS: z.coerce.number().int().min(1).default(30),
  // Origem da web aceita no handshake do WebSocket (LLD, "Sessão e login", "WebSocket").
  WEB_ORIGIN: z.url(),
  // Redis dos eventos por Pessoa, para a reconexão (LLD, "Integrações externas").
  REDIS_URL: z.string().regex(/^rediss?:\/\//, 'deve ser uma URL redis://'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
});

export type Env = z.infer<typeof envSchema>;

/**
 * Valida o ambiente. Em caso de erro, lança listando cada variável inválida pelo nome,
 * sem repetir o valor recebido (pode ser um segredo).
 */
export function parseEnv(raw: Record<string, unknown>): Env {
  const result = envSchema.safeParse(raw);
  if (result.success) {
    return result.data;
  }

  const problems = result.error.issues.map((issue) => {
    const name = issue.path.join('.') || '(ambiente)';
    return `${name}: ${issue.message}`;
  });
  throw new Error(
    `Configuração inválida. Variáveis com problema: ${problems.join('; ')}`,
  );
}

/** Lê o ambiente do processo. Único ponto do código que toca em `process.env`. */
export function loadEnv(): Env {
  return parseEnv(process.env);
}
