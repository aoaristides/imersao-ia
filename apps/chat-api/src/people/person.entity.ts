import { Column, Entity } from 'typeorm';
import { BaseEntity } from '../database/base.entity.js';

/** Pessoa do workspace: quem tem conta e entra no chat. */
@Entity('people')
export class Person extends BaseEntity {
  /** Gravado já normalizado: sem os espaços das pontas e em minúsculas. */
  @Column({ type: 'text', unique: true })
  email: string;

  @Column({ type: 'text' })
  name: string;

  /** Hash Argon2id da senha. */
  @Column({ type: 'text' })
  passwordHash: string;
}
