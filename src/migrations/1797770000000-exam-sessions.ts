import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Keeps more than one examination session: the settings become the first session, and everything that
 * belongs to a session refers to it. Documents, the list of required ones and the validation move from
 * papers to submissions, and each paper refers to its submission.
 *
 * MySQL commits after every schema change, so a failure cannot be rolled back. That is why the data
 * is checked before anything is changed. Back up the database first.
 */
export class ExamSessions1797770000000 implements MigrationInterface {
  name = 'ExamSessions1797770000000'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await this.checkData(queryRunner);
    await this.createSessions(queryRunner);
    await this.addSessionReferences(queryRunner);
    await this.linkPapersToSubmissions(queryRunner);
    await this.movePaperDetails(queryRunner);
    await this.moveDocuments(queryRunner);
    await this.createResults(queryRunner);
  }

  public async down(): Promise<void> {
    throw new Error('This migration cannot be reverted, because the previous schema only has room for one session. Restore the database from a backup.');
  }

  private async checkData(queryRunner: QueryRunner) {
    const [{ sessionCount }] = await queryRunner.query(`SELECT COUNT(*) AS sessionCount FROM \`session_settings\``);
    if(Number(sessionCount) > 1) {
      throw new Error('There should be a single row in session_settings.');
    }
    for(const table of ['paper', 'submission']) {
      const duplicates: { enrollmentId: number }[] = await queryRunner.query(
        `SELECT \`enrollmentId\` FROM \`${table}\` WHERE \`deletedAt\` IS NULL GROUP BY \`enrollmentId\` HAVING COUNT(*) > 1`
      );
      if(duplicates.length > 0) {
        throw new Error(`Enrollments with more than one ${table}: ${duplicates.map(row => row.enrollmentId).join(', ')}`);
      }
    }
  }

  private async createSessions(queryRunner: QueryRunner) {
    await queryRunner.query(`RENAME TABLE \`session_settings\` TO \`exam_session\``);
    await queryRunner.query(`ALTER TABLE \`exam_session\` MODIFY \`id\` int NOT NULL AUTO_INCREMENT, ADD \`createdAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), ADD \`closedAt\` datetime(6) NULL`);
    await queryRunner.query(`
      INSERT INTO \`exam_session\` (
        \`sessionName\`, \`currentPromotion\`, \`applyStartDate\`, \`applyEndDate\`, \`fileSubmissionStartDate\`,
        \`fileSubmissionEndDate\`, \`paperSubmissionEndDate\`, \`allowPaperGrading\`
      )
      SELECT 'Sesiune nouă', YEAR(CURRENT_DATE), CURRENT_DATE, CURRENT_DATE, CURRENT_DATE, CURRENT_DATE, CURRENT_DATE, 0
      FROM (SELECT COUNT(*) AS count FROM \`exam_session\`) existing
      WHERE existing.count = 0
    `);
  }

  private async addSessionReferences(queryRunner: QueryRunner) {
    const foreignKeys: [table: string, name: string][] = [
      ['submission', 'FK_b536cb3c501a73061c527f5895c'],
      ['offer', 'FK_225640cbc572fc3a455b8e21778'],
      ['committee', 'FK_755f6b2d990e7bc56620b20d856'],
      ['log', 'FK_fe16fa31f40cda318b2047b4477'],
    ];
    for(const [table, name] of foreignKeys) {
      await queryRunner.query(`ALTER TABLE \`${table}\` ADD \`sessionId\` int NULL`);
      await queryRunner.query(`UPDATE \`${table}\` SET \`sessionId\` = (SELECT \`id\` FROM \`exam_session\`)`);
      await queryRunner.query(`ALTER TABLE \`${table}\` MODIFY \`sessionId\` int NOT NULL`);
      if(table === 'submission') {
        await queryRunner.query(`CREATE INDEX \`IDX_b536cb3c501a73061c527f5895\` ON \`submission\` (\`sessionId\`)`);
      }
      await queryRunner.query(`ALTER TABLE \`${table}\` ADD CONSTRAINT \`${name}\` FOREIGN KEY (\`sessionId\`) REFERENCES \`exam_session\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
    }
  }

  private async linkPapersToSubmissions(queryRunner: QueryRunner) {
    await queryRunner.query(`ALTER TABLE \`paper\` ADD \`submissionId\` int NULL`);
    // Papers and submissions were created and removed together. An enrollment has at most one of each
    // that is not removed, and the removed ones are in the same order.
    const position = `ROW_NUMBER() OVER (PARTITION BY \`enrollmentId\`, \`deletedAt\` IS NULL ORDER BY \`id\`) AS position`;
    await queryRunner.query(`
      UPDATE \`paper\` paper
      INNER JOIN (SELECT \`id\`, \`enrollmentId\`, \`deletedAt\` IS NULL AS isActive, ${position} FROM \`paper\`) p ON p.id = paper.id
      INNER JOIN (SELECT \`id\`, \`enrollmentId\`, \`deletedAt\` IS NULL AS isActive, ${position} FROM \`submission\`) s
        ON s.enrollmentId = p.enrollmentId AND s.isActive = p.isActive AND s.position = p.position
      SET paper.submissionId = s.id, paper.updatedAt = paper.updatedAt
    `);
    // Papers that were removed before submissions existed
    await queryRunner.query(`ALTER TABLE \`submission\` ADD \`_paperId\` int NULL`);
    await queryRunner.query(`
      INSERT INTO \`submission\` (\`isSubmitted\`, \`enrollmentId\`, \`sessionId\`, \`deletedAt\`, \`_paperId\`)
      SELECT 0, \`enrollmentId\`, (SELECT \`id\` FROM \`exam_session\`), \`deletedAt\`, \`id\`
      FROM \`paper\`
      WHERE \`submissionId\` IS NULL
    `);
    await queryRunner.query(`UPDATE \`paper\` paper INNER JOIN \`submission\` submission ON submission._paperId = paper.id SET paper.submissionId = submission.id, paper.updatedAt = paper.updatedAt`);
    await queryRunner.query(`ALTER TABLE \`submission\` DROP COLUMN \`_paperId\``);
    await queryRunner.query(`ALTER TABLE \`paper\` MODIFY \`submissionId\` int NOT NULL`);
    await queryRunner.query(`CREATE INDEX \`IDX_f73f1247307fd847021d2e88dc\` ON \`paper\` (\`submissionId\`)`);
    await queryRunner.query(`ALTER TABLE \`paper\` ADD CONSTRAINT \`FK_f73f1247307fd847021d2e88dc7\` FOREIGN KEY (\`submissionId\`) REFERENCES \`submission\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`);
  }

  private async movePaperDetails(queryRunner: QueryRunner) {
    await queryRunner.query(`ALTER TABLE \`submission\` ADD \`isValid\` tinyint NULL, ADD \`requiredDocuments\` text NULL, ADD \`createdAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)`);
    await queryRunner.query(`
      UPDATE \`submission\` submission
      INNER JOIN \`paper\` paper ON paper.submissionId = submission.id
      SET submission.isValid = paper.isValid, submission.requiredDocuments = paper.requiredDocuments, submission.createdAt = paper.createdAt
    `);
    await queryRunner.query(`UPDATE \`submission\` SET \`requiredDocuments\` = '[]' WHERE \`requiredDocuments\` IS NULL`);
    await queryRunner.query(`ALTER TABLE \`submission\` MODIFY \`requiredDocuments\` text NOT NULL`);
    await queryRunner.query(`ALTER TABLE \`paper\` DROP COLUMN \`isValid\`, DROP COLUMN \`requiredDocuments\``);
  }

  private async moveDocuments(queryRunner: QueryRunner) {
    const foreignKeys: [table: string, oldName: string, newName: string][] = [
      ['document', 'FK_dce23e34ec9476f33a2ae621fb0', 'FK_e31c8d742df03e4480a8e520b0b'],
      ['document_reupload_request', 'FK_f0c356a087bb8ade4ac5cd69b36', 'FK_ab58bd11f6996451a7944fb0138'],
    ];
    for(const [table, oldName, newName] of foreignKeys) {
      await queryRunner.query(`ALTER TABLE \`${table}\` ADD \`submissionId\` int NULL`);
      await queryRunner.query(`UPDATE \`${table}\` owned INNER JOIN \`paper\` paper ON paper.id = owned.paperId SET owned.submissionId = paper.submissionId, owned.updatedAt = owned.updatedAt`);
      await queryRunner.query(`ALTER TABLE \`${table}\` DROP FOREIGN KEY \`${oldName}\``);
      await queryRunner.query(`ALTER TABLE \`${table}\` DROP COLUMN \`paperId\`, MODIFY \`submissionId\` int NOT NULL`);
      await queryRunner.query(`ALTER TABLE \`${table}\` ADD CONSTRAINT \`${newName}\` FOREIGN KEY (\`submissionId\`) REFERENCES \`submission\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`);
    }
  }

  private async createResults(queryRunner: QueryRunner) {
    await queryRunner.query(`CREATE TABLE \`submission_result\` (\`submissionId\` int NOT NULL, \`hasWrittenExam\` tinyint NOT NULL, \`writtenExamGrade\` decimal(4,2) NULL, \`paperGrade\` decimal(4,2) NULL, \`average\` decimal(4,2) NULL, \`isPromoted\` tinyint NOT NULL, PRIMARY KEY (\`submissionId\`)) ENGINE=InnoDB`);
    await queryRunner.query(`ALTER TABLE \`submission_result\` ADD CONSTRAINT \`FK_3ff0186775dd04fd7a209b6dca9\` FOREIGN KEY (\`submissionId\`) REFERENCES \`submission\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`);
  }

}
