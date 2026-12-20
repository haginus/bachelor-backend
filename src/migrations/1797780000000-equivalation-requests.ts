import { MigrationInterface, QueryRunner } from "typeorm";

export class EquivalationRequests1797780000000 implements MigrationInterface {
  name = 'EquivalationRequests1797780000000'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE TABLE \`equivalation_request\` (\`id\` int NOT NULL AUTO_INCREMENT, \`submissionId\` int NOT NULL, \`part\` enum ('written_exam', 'paper') NOT NULL, \`grade\` decimal(4,2) NOT NULL, \`status\` enum ('pending', 'approved', 'rejected', 'cancelled') NOT NULL DEFAULT 'pending', \`sourceSubmissionId\` int NULL, \`sourceSessionName\` varchar(255) NOT NULL, \`comment\` varchar(1024) NULL, \`reviewedById\` int NULL, \`reviewedAt\` datetime(6) NULL, \`createdAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), INDEX \`IDX_14e9701400a7bf33a016f59bb6\` (\`submissionId\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
    await queryRunner.query(`ALTER TABLE \`submission_result\` ADD \`equivalatedPart\` enum ('written_exam', 'paper') NULL`);
    await queryRunner.query(`ALTER TABLE \`submission\` ADD \`equivalatedPart\` enum ('written_exam', 'paper') NULL, ADD \`equivalatedGrade\` decimal(4,2) NULL`);
    await queryRunner.query(`ALTER TABLE \`equivalation_request\` ADD CONSTRAINT \`FK_14e9701400a7bf33a016f59bb6f\` FOREIGN KEY (\`submissionId\`) REFERENCES \`submission\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`);
    await queryRunner.query(`ALTER TABLE \`equivalation_request\` ADD CONSTRAINT \`FK_2406b28c21855c2a6bcfaa2ef8e\` FOREIGN KEY (\`sourceSubmissionId\`) REFERENCES \`submission\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
    await queryRunner.query(`ALTER TABLE \`equivalation_request\` ADD CONSTRAINT \`FK_781a15d28c125affccce80cf766\` FOREIGN KEY (\`reviewedById\`) REFERENCES \`users\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE \`submission\` DROP COLUMN \`equivalatedGrade\`, DROP COLUMN \`equivalatedPart\``);
    await queryRunner.query(`ALTER TABLE \`submission_result\` DROP COLUMN \`equivalatedPart\``);
    await queryRunner.query(`DROP TABLE \`equivalation_request\``);
  }

}
