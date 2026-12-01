import { MigrationInterface, QueryRunner } from "typeorm";

/** A busca de Pessoas compara o nome sem acento (spec da F04, "Busca de Pessoas"). */
export class AddUnaccent1796500000000 implements MigrationInterface {
    name = 'AddUnaccent1796500000000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS unaccent`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP EXTENSION IF EXISTS unaccent`);
    }

}
