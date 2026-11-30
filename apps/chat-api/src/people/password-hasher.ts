import { Injectable, OnModuleInit } from '@nestjs/common';
import { hash, verify } from '@node-rs/argon2';
import { randomBytes } from 'node:crypto';

/**
 * Hash e verificação de senha em Argon2id, com os parâmetros padrão da biblioteca
 * (m=19456, t=2, p=1, o mínimo da OWASP).
 */
@Injectable()
export class PasswordHasher implements OnModuleInit {
  private dummyHash: string;

  /** Hash de uma senha aleatória, gerado uma vez na subida, para o login de e-mail sem conta. */
  async onModuleInit(): Promise<void> {
    this.dummyHash = await hash(randomBytes(32).toString('base64url'));
  }

  hash(password: string): Promise<string> {
    return hash(password);
  }

  verify(passwordHash: string, password: string): Promise<boolean> {
    return verify(passwordHash, password);
  }

  /**
   * Verifica a senha contra o hash fictício, para o tempo de resposta do e-mail sem conta
   * ser o de uma verificação de verdade (LLD, "Segurança"). Sempre devolve `false`.
   */
  async verifyAgainstDummy(password: string): Promise<boolean> {
    await verify(this.dummyHash, password);
    return false;
  }
}
