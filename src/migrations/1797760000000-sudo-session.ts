import { MigrationInterface, QueryRunner } from "typeorm";

export class SudoSession1797760000000 implements MigrationInterface {
  name = 'SudoSession1797760000000'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE \`refresh_token\` ADD \`sudoExpiresAt\` datetime NULL`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE \`refresh_token\` DROP COLUMN \`sudoExpiresAt\``);
  }

}
