/** Valida a configuração na subida do servidor, e não no primeiro uso. */
export async function register() {
  // eslint-disable-next-line no-restricted-properties -- NEXT_RUNTIME é do próprio Next, não da configuração da web.
  if (process.env.NEXT_RUNTIME === "nodejs") {
    await import("./app/config/env");
  }
}
