/** Forma gravada, comparada e contada do e-mail: sem os espaços das pontas e em minúsculas. */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}
