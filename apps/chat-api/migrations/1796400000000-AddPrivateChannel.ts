import { MigrationInterface, QueryRunner } from "typeorm";

export class AddPrivateChannel1796400000000 implements MigrationInterface {
    name = 'AddPrivateChannel1796400000000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "conversations" DROP CONSTRAINT "CK_conversations_kind"`);
        await queryRunner.query(`ALTER TABLE "conversations" ADD CONSTRAINT "CK_conversations_kind" CHECK (kind IN ('public_channel', 'private_channel'))`);
        await queryRunner.query(`ALTER TABLE "conversations" DROP CONSTRAINT "CK_conversations_channel_has_name"`);
        await queryRunner.query(`ALTER TABLE "conversations" ADD CONSTRAINT "CK_conversations_channel_has_name" CHECK (kind NOT IN ('public_channel', 'private_channel') OR name IS NOT NULL)`);
    }

    /** Falha se já existir um Canal privado: apagar Canais não é papel da migração. */
    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "conversations" DROP CONSTRAINT "CK_conversations_channel_has_name"`);
        await queryRunner.query(`ALTER TABLE "conversations" ADD CONSTRAINT "CK_conversations_channel_has_name" CHECK (kind <> 'public_channel' OR name IS NOT NULL)`);
        await queryRunner.query(`ALTER TABLE "conversations" DROP CONSTRAINT "CK_conversations_kind"`);
        await queryRunner.query(`ALTER TABLE "conversations" ADD CONSTRAINT "CK_conversations_kind" CHECK (kind IN ('public_channel'))`);
    }

}
