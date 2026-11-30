import { MigrationInterface, QueryRunner } from "typeorm";

export class CreateConversationsAndMessages1796200000000 implements MigrationInterface {
    name = 'CreateConversationsAndMessages1796200000000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "conversations" (
            "id" uuid NOT NULL,
            "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
            "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
            "kind" text NOT NULL,
            "name" text,
            "topic" text,
            CONSTRAINT "PK_conversations" PRIMARY KEY ("id"),
            CONSTRAINT "CK_conversations_kind" CHECK (kind IN ('public_channel')),
            CONSTRAINT "CK_conversations_name_length" CHECK (char_length(name) BETWEEN 1 AND 80),
            CONSTRAINT "CK_conversations_topic_length" CHECK (char_length(topic) <= 250),
            CONSTRAINT "CK_conversations_channel_has_name" CHECK (kind <> 'public_channel' OR name IS NOT NULL)
        )`);
        await queryRunner.query(`CREATE UNIQUE INDEX "conversations_name_key" ON "conversations" ("name") WHERE "name" IS NOT NULL`);

        await queryRunner.query(`CREATE TABLE "conversation_members" (
            "id" uuid NOT NULL,
            "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
            "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
            "conversation_id" uuid NOT NULL,
            "person_id" uuid NOT NULL,
            CONSTRAINT "PK_conversation_members" PRIMARY KEY ("id"),
            CONSTRAINT "UQ_conversation_members_conversation_person" UNIQUE ("conversation_id", "person_id"),
            CONSTRAINT "FK_conversation_members_conversation" FOREIGN KEY ("conversation_id") REFERENCES "conversations"("id") ON DELETE CASCADE ON UPDATE NO ACTION,
            CONSTRAINT "FK_conversation_members_person" FOREIGN KEY ("person_id") REFERENCES "people"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        )`);
        await queryRunner.query(`CREATE INDEX "IDX_conversation_members_person" ON "conversation_members" ("person_id")`);

        await queryRunner.query(`CREATE TABLE "messages" (
            "id" uuid NOT NULL,
            "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
            "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
            "conversation_id" uuid NOT NULL,
            "author_id" uuid NOT NULL,
            "client_id" uuid NOT NULL,
            "body" text NOT NULL,
            CONSTRAINT "PK_messages" PRIMARY KEY ("id"),
            CONSTRAINT "CK_messages_body_length" CHECK (char_length(body) BETWEEN 1 AND 4000),
            CONSTRAINT "UQ_messages_author_client" UNIQUE ("author_id", "client_id"),
            CONSTRAINT "FK_messages_conversation" FOREIGN KEY ("conversation_id") REFERENCES "conversations"("id") ON DELETE CASCADE ON UPDATE NO ACTION,
            CONSTRAINT "FK_messages_author" FOREIGN KEY ("author_id") REFERENCES "people"("id") ON DELETE NO ACTION ON UPDATE NO ACTION
        )`);
        await queryRunner.query(`CREATE INDEX "IDX_messages_conversation_id" ON "messages" ("conversation_id", "id")`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.dropTable("messages");
        await queryRunner.dropTable("conversation_members");
        await queryRunner.dropTable("conversations");
    }

}
