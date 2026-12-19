import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Brings users closer to FMI Identity: one row per person, with roles, and one enrollment for each
 * former student row.
 *
 * It also starts a fresh session. Offers, applications, documents, submissions, grades, committees,
 * logs and additional student details are deleted. Papers are deleted for students that passed and
 * reset for the others. This cannot be undone: back up the database first.
 *
 * MySQL commits after every schema change, so a failure cannot be rolled back. That is why the data
 * is checked before anything is changed.
 */
export class IdentityUsers1797700000000 implements MigrationInterface {
  name = 'IdentityUsers1797700000000'

  public async up(queryRunner: QueryRunner): Promise<void> {
    try {
      await this.createHelperTables(queryRunner);
      await this.checkData(queryRunner);
    } catch(error) {
      await this.dropHelperTables(queryRunner);
      throw error;
    }
    await this.beginNewSession(queryRunner);
    await this.dropOldConstraints(queryRunner);
    await this.createAcademicTables(queryRunner);
    await this.createUsers(queryRunner);
    await this.repointUserReferences(queryRunner);
    await this.createEnrollments(queryRunner);
    await this.repointEnrollmentReferences(queryRunner);
    await this.dropOldTables(queryRunner);
    await this.addUserConstraints(queryRunner);
    await this.dropHelperTables(queryRunner);
  }

  public async down(): Promise<void> {
    throw new Error('This migration deletes data, so it cannot be reverted. Restore the database from a backup.');
  }

  private async createHelperTables(queryRunner: QueryRunner) {
    await this.dropHelperTables(queryRunner);
    // Maps each old user to the one that is kept for the same email address
    await queryRunner.query(`CREATE TABLE \`_user_map\` (\`oldId\` int NOT NULL, \`newId\` int NULL, \`email\` varchar(255) NOT NULL, \`isActive\` tinyint NOT NULL, INDEX (\`email\`), INDEX (\`newId\`), PRIMARY KEY (\`oldId\`)) ENGINE=InnoDB`);
    await queryRunner.query(`INSERT INTO \`_user_map\` (\`oldId\`, \`email\`, \`isActive\`) SELECT \`id\`, LOWER(TRIM(\`email\`)), \`deletedAt\` IS NULL FROM \`user\``);
    // Prefer an active account that has a password, then staff accounts, then the oldest one
    await queryRunner.query(`
      UPDATE \`_user_map\` map
      INNER JOIN (
        SELECT
          m.oldId,
          FIRST_VALUE(m.oldId) OVER (
            PARTITION BY m.email
            ORDER BY m.isActive DESC, u.password IS NULL, FIELD(u.type, 'admin', 'secretary', 'teacher', 'student'), m.oldId
          ) AS newId
        FROM \`_user_map\` m
        INNER JOIN \`user\` u ON u.id = m.oldId
      ) kept ON kept.oldId = map.oldId
      SET map.newId = kept.newId
    `);
    // Students that passed the final examination
    await queryRunner.query(`CREATE TABLE \`_graduate\` (\`studentId\` int NOT NULL, PRIMARY KEY (\`studentId\`)) ENGINE=InnoDB`);
    await queryRunner.query(`
      INSERT INTO \`_graduate\` (\`studentId\`)
      SELECT DISTINCT paper.studentId
      FROM \`paper\` paper
      INNER JOIN \`user\` student ON student.id = paper.studentId AND student.deletedAt IS NULL
      INNER JOIN \`specialization\` specialization ON specialization.id = student.specializationId
      INNER JOIN \`domain\` domain ON domain.id = specialization.domainId
      INNER JOIN (
        SELECT paperId, TRUNCATE(AVG((forPaper + forPresentation) / 2), 2) AS average
        FROM \`paper_grade\`
        GROUP BY paperId
      ) paperGrade ON paperGrade.paperId = paper.id
      LEFT JOIN \`submission\` submission ON submission.studentId = student.id AND submission.deletedAt IS NULL
      LEFT JOIN \`written_exam_grade\` exam ON exam.submissionId = submission.id
      WHERE paper.deletedAt IS NULL AND IF(
        domain.hasWrittenExam,
        GREATEST(COALESCE(exam.initialGrade, 0), COALESCE(exam.disputeGrade, 0)) >= 5
          AND paperGrade.average >= 5
          AND (GREATEST(COALESCE(exam.initialGrade, 0), COALESCE(exam.disputeGrade, 0)) + paperGrade.average) / 2 >= 6,
        paperGrade.average >= 6
      )
    `);
  }

  private async dropHelperTables(queryRunner: QueryRunner) {
    await queryRunner.query(`DROP TABLE IF EXISTS \`_user_map\``);
    await queryRunner.query(`DROP TABLE IF EXISTS \`_graduate\``);
  }

  private async checkData(queryRunner: QueryRunner) {
    const problems: string[] = [];
    const check = async (message: string, query: string) => {
      const rows: { ids: string }[] = await queryRunner.query(query);
      const ids = rows.map(row => row.ids).filter(Boolean);
      if(ids.length > 0) {
        problems.push(`${message}: ${ids.join('; ')}`);
      }
    };
    await check('Users that share an email address but have different CNPs', `
      SELECT GROUP_CONCAT(u.id ORDER BY u.id SEPARATOR ', ') AS ids
      FROM \`_user_map\` map
      INNER JOIN \`user\` u ON u.id = map.oldId
      WHERE map.isActive AND TRIM(u.CNP) <> ''
      GROUP BY map.newId
      HAVING COUNT(DISTINCT TRIM(u.CNP)) > 1
    `);
    const checkUsers = (message: string, condition: string) => check(message, `SELECT u.id AS ids FROM \`user\` u WHERE ${condition}`);
    await checkUsers('Users without an email address', `TRIM(u.email) = ''`);
    await checkUsers('Users with a CNP longer than 16 characters', `CHAR_LENGTH(TRIM(u.CNP)) > 16`);
    await checkUsers('Students without a specialization', `u.type = 'student' AND u.specializationId IS NULL`);
    await checkUsers('Students whose promotion is not a year', `u.type = 'student' AND COALESCE(TRIM(u.promotion), '') NOT REGEXP '^[0-9]{4}$'`);
    await checkUsers('Students whose matriculation year is not a year', `u.type = 'student' AND COALESCE(TRIM(u.matriculationYear), '') NOT REGEXP '^[0-9]{4}$'`);
    await checkUsers('Students with an identification code longer than 64 characters', `u.type = 'student' AND CHAR_LENGTH(TRIM(u.identificationCode)) > 64`);
    if(problems.length > 0) {
      throw new Error(`Nothing was changed. Correct these users, then run the migration again (user IDs):\n- ${problems.join('\n- ')}`);
    }
  }

  private async beginNewSession(queryRunner: QueryRunner) {
    for(const table of [
      'log', 'paper_grade', 'written_exam_grade', 'document', 'document_reupload_request', 'application',
      'offer_topics', 'offer', 'submission', 'committee_member', 'committee_activity_day', 'committee_domains', 'refresh_token',
    ]) {
      await queryRunner.query(`DELETE FROM \`${table}\``);
    }
    await queryRunner.query(`DELETE paper FROM \`paper\` paper INNER JOIN \`_graduate\` graduate ON graduate.studentId = paper.studentId`);
    await queryRunner.query(`UPDATE \`paper\` SET \`isValid\` = NULL, \`scheduledGrading\` = NULL, \`committeeId\` = NULL`);
    await queryRunner.query(`DELETE FROM \`committee\``);
    // Papers of removed students were still listed, without a student
    await queryRunner.query(`
      UPDATE \`paper\` paper
      INNER JOIN \`user\` student ON student.id = paper.studentId
      SET paper.deletedAt = CURRENT_TIMESTAMP(6)
      WHERE paper.deletedAt IS NULL AND student.deletedAt IS NOT NULL
    `);
  }

  private async dropOldConstraints(queryRunner: QueryRunner) {
    const foreignKeys: [table: string, name: string][] = [
      ['activation_token', 'FK_868ff6bf50e1490b68d985ed008'],
      ['application', 'FK_8bd9711f01c7ba0d0a26710f23b'],
      ['committee_member', 'FK_00f2ee69ff4f91e0216bb51d1b0'],
      ['document', 'FK_efb7e46d33872b088a2014d7975'],
      ['log', 'FK_4010ac7535f24e58de115a17322'],
      ['log', 'FK_ba7a581f00fc1047a742c9ef206'],
      ['log', 'FK_cea2ed3a494729d4b21edbd2983'],
      ['log', 'FK_f57b65b91616cd678ae9873a57a'],
      ['offer', 'FK_8c71e2de9fae7ec3d0e9a101eb6'],
      ['paper', 'FK_17d96e51ee61725e0cc91204ef7'],
      ['paper', 'FK_a42a1dc5780fb4a26ab4f9e7752'],
      ['profile', 'FK_a24972ebd73b106250713dcddd9'],
      ['refresh_token', 'FK_8e913e288156c133999341156ad'],
      ['signature', 'FK_7300eb2628d8e5139f1f109f7eb'],
      ['specialization', 'FK_125bdc304cfe83ab8375553f181'],
      ['specialization', 'FK_6cd17babb2f0d36c11045fe41c5'],
      ['student_topics', 'FK_118bbf29c0689ae3c897a5f38bf'],
      ['student_topics', 'FK_35599d1d3ad61a3c680fea7e365'],
      ['submission', 'FK_a174d175dc504dce8df5c217014'],
      ['user', 'FK_6ee629b045554dc0b30beaa6c09'],
      ['user_extra_data', 'FK_01bf3ae1c2035a7a70aab3befbb'],
    ];
    for(const [table, name] of foreignKeys) {
      await queryRunner.query(`ALTER TABLE \`${table}\` DROP FOREIGN KEY \`${name}\``);
    }
  }

  private async createAcademicTables(queryRunner: QueryRunner) {
    await queryRunner.query(`RENAME TABLE \`domain\` TO \`domains\``);
    await queryRunner.query(`ALTER TABLE \`domains\` ADD \`identityId\` varchar(36) NULL, MODIFY \`paperType\` enum ('bachelor', 'diploma', 'master') NULL`);
    await queryRunner.query(`CREATE UNIQUE INDEX \`IDX_86a808a137fd1d8fcaccdd9a82\` ON \`domains\` (\`identityId\`)`);

    await queryRunner.query(`RENAME TABLE \`specialization\` TO \`study_programs\``);
    await queryRunner.query(`DROP INDEX \`FK_125bdc304cfe83ab8375553f181\` ON \`study_programs\``);
    await queryRunner.query(`DROP INDEX \`FK_6cd17babb2f0d36c11045fe41c5\` ON \`study_programs\``);
    await queryRunner.query(`ALTER TABLE \`study_programs\` ADD \`identityId\` varchar(36) NULL`);
    await queryRunner.query(`CREATE UNIQUE INDEX \`IDX_170ad4e491e3c58fa96b9329f3\` ON \`study_programs\` (\`identityId\`)`);
    await queryRunner.query(`ALTER TABLE \`study_programs\` ADD CONSTRAINT \`FK_f0957993902de5fc0ce5b425e02\` FOREIGN KEY (\`domainId\`) REFERENCES \`domains\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`);
  }

  private async createUsers(queryRunner: QueryRunner) {
    await queryRunner.query(`CREATE TABLE \`users\` (\`id\` int NOT NULL AUTO_INCREMENT, \`identityId\` varchar(36) NULL, \`roles\` text NOT NULL, \`firstName\` varchar(255) NOT NULL, \`lastName\` varchar(255) NOT NULL, \`title\` varchar(255) NULL, \`position\` varchar(255) NULL, \`email\` varchar(255) NOT NULL, \`language\` enum ('ro', 'en') NOT NULL DEFAULT 'ro', \`passwordHash\` varchar(255) NULL, \`validated\` tinyint NOT NULL DEFAULT 0, \`parentInitial\` varchar(32) NULL, \`birthLastName\` varchar(255) NULL, \`cnp\` varchar(16) NULL, \`identityCardNumber\` varchar(16) NULL, \`passportNumber\` varchar(16) NULL, \`residencePermitNumber\` varchar(16) NULL, \`personalEmail\` varchar(255) NULL, \`fatherFirstName\` varchar(255) NULL, \`motherFirstName\` varchar(255) NULL, \`dateOfBirth\` date NULL, \`civilStatus\` enum ('not_married', 'married', 'divorced', 'widow', 're_married') NULL, \`citizenship\` varchar(128) NULL, \`ethnicity\` varchar(128) NULL, \`landline\` varchar(32) NULL, \`mobile\` varchar(32) NULL, \`disabledAt\` datetime(6) NULL, \`createdAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), \`updatedAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6), \`placeOfBirthCountry\` varchar(128) NULL, \`placeOfBirthRegion\` varchar(128) NULL, \`placeOfBirthLocality\` varchar(128) NULL, \`addressCountry\` varchar(128) NULL, \`addressRegion\` varchar(128) NULL, \`addressLocality\` varchar(128) NULL, \`addressStreet\` varchar(255) NULL, \`addressNumber\` varchar(32) NULL, \`addressBuilding\` varchar(32) NULL, \`addressStair\` varchar(32) NULL, \`addressFloor\` varchar(32) NULL, \`addressApartment\` varchar(32) NULL, INDEX \`IDX_8b7f6e46144c652261e690bf7e\` (\`cnp\`), UNIQUE INDEX \`IDX_d687f3a4582db1f109d9b627d4\` (\`identityId\`), UNIQUE INDEX \`IDX_97672ac88f789774dd47f7c8be\` (\`email\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
    // Removed users only contribute to the merged one if none of them is active
    await queryRunner.query(`
      INSERT INTO \`users\` (\`id\`, \`roles\`, \`firstName\`, \`lastName\`, \`title\`, \`email\`, \`passwordHash\`, \`validated\`, \`cnp\`, \`disabledAt\`, \`createdAt\`, \`updatedAt\`)
      SELECT
        kept.id, merged.roles, kept.firstName, kept.lastName, COALESCE(NULLIF(TRIM(kept.title), ''), merged.title), map.email,
        kept.password, merged.validated, merged.cnp, kept.deletedAt, merged.createdAt, kept.updatedAt
      FROM \`user\` kept
      INNER JOIN \`_user_map\` map ON map.oldId = kept.id AND map.newId = kept.id
      INNER JOIN (
        SELECT
          m.newId,
          GROUP_CONCAT(DISTINCT u.type ORDER BY u.type SEPARATOR ',') AS roles,
          MAX(NULLIF(TRIM(u.title), '')) AS title,
          MAX(IF(u.type = 'student', 0, u.validated)) AS validated,
          MAX(NULLIF(TRIM(u.CNP), '')) AS cnp,
          MIN(u.createdAt) AS createdAt
        FROM \`_user_map\` m
        INNER JOIN \`user\` u ON u.id = m.oldId
        INNER JOIN \`_user_map\` keptMap ON keptMap.oldId = m.newId
        WHERE m.isActive OR NOT keptMap.isActive
        GROUP BY m.newId
      ) merged ON merged.newId = kept.id
    `);
  }

  private async repointUserReferences(queryRunner: QueryRunner) {
    // A user has one profile and one signature: keep those of the kept user, or the latest ones
    for(const table of ['profile', 'signature']) {
      await queryRunner.query(`
        DELETE owned FROM \`${table}\` owned
        INNER JOIN (
          SELECT
            o.id,
            ROW_NUMBER() OVER (PARTITION BY map.newId ORDER BY map.oldId = map.newId DESC, o.id DESC) AS position
          FROM \`${table}\` o
          INNER JOIN \`_user_map\` map ON map.oldId = o.userId
        ) ranked ON ranked.id = owned.id
        WHERE ranked.position > 1
      `);
    }
    for(const [table, column] of [['profile', 'userId'], ['signature', 'userId'], ['activation_token', 'userId'], ['paper', 'teacherId'], ['study_programs', 'secretaryId']]) {
      await queryRunner.query(`
        UPDATE \`${table}\` reference
        INNER JOIN \`_user_map\` map ON map.oldId = reference.\`${column}\`
        SET reference.\`${column}\` = map.newId
        WHERE map.oldId <> map.newId
      `);
    }
  }

  private async createEnrollments(queryRunner: QueryRunner) {
    await queryRunner.query(`CREATE TABLE \`enrollments\` (\`id\` int NOT NULL AUTO_INCREMENT, \`identityId\` varchar(36) NULL, \`userId\` int NOT NULL, \`studyProgramId\` int NOT NULL, \`groupName\` varchar(255) NOT NULL, \`promotionYear\` int NOT NULL, \`enrollmentNumber\` varchar(64) NOT NULL, \`enrollmentYear\` int NOT NULL, \`fundingForm\` enum ('budget', 'tax') NULL, \`generalAverage\` float NULL, \`validated\` tinyint NOT NULL DEFAULT 0, \`graduatedAt\` datetime(6) NULL, \`createdAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), \`updatedAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6), \`deletedAt\` datetime(6) NULL, INDEX \`IDX_2193dbc8f54f4afc6ffa2dca38\` (\`enrollmentNumber\`), UNIQUE INDEX \`IDX_7b44119bcb59c98d4375d333bb\` (\`identityId\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
    // An enrollment keeps the ID of its student row, so that references to it stay valid
    await queryRunner.query(`
      INSERT INTO \`enrollments\` (\`id\`, \`userId\`, \`studyProgramId\`, \`groupName\`, \`promotionYear\`, \`enrollmentNumber\`, \`enrollmentYear\`, \`fundingForm\`, \`generalAverage\`, \`validated\`, \`graduatedAt\`, \`createdAt\`, \`updatedAt\`, \`deletedAt\`)
      SELECT
        student.id, map.newId, student.specializationId, COALESCE(TRIM(student.group), ''), CAST(TRIM(student.promotion) AS UNSIGNED),
        COALESCE(TRIM(student.identificationCode), ''), CAST(TRIM(student.matriculationYear) AS UNSIGNED), student.fundingForm, student.generalAverage,
        student.validated, IF(graduate.studentId IS NULL, NULL, CURRENT_TIMESTAMP(6)), student.createdAt, student.updatedAt, student.deletedAt
      FROM \`user\` student
      INNER JOIN \`_user_map\` map ON map.oldId = student.id
      LEFT JOIN \`_graduate\` graduate ON graduate.studentId = student.id
      WHERE student.type = 'student'
    `);
    await queryRunner.query(`ALTER TABLE \`enrollments\` ADD CONSTRAINT \`FK_de33d443c8ae36800c37c58c929\` FOREIGN KEY (\`userId\`) REFERENCES \`users\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`);
    await queryRunner.query(`ALTER TABLE \`enrollments\` ADD CONSTRAINT \`FK_ec3ec8de5f38d8ea997a0ceac44\` FOREIGN KEY (\`studyProgramId\`) REFERENCES \`study_programs\`(\`id\`) ON DELETE RESTRICT ON UPDATE NO ACTION`);

    await queryRunner.query(`CREATE TABLE \`enrollment_topics\` (\`enrollmentId\` int NOT NULL, \`topicId\` int NOT NULL, INDEX \`IDX_b72eccf7013759c0d55143c878\` (\`enrollmentId\`), INDEX \`IDX_753cd31b656fa66e2ee2620260\` (\`topicId\`), PRIMARY KEY (\`enrollmentId\`, \`topicId\`)) ENGINE=InnoDB`);
    await queryRunner.query(`
      INSERT INTO \`enrollment_topics\` (\`enrollmentId\`, \`topicId\`)
      SELECT topics.userId, topics.topicId
      FROM \`student_topics\` topics
      INNER JOIN \`enrollments\` enrollment ON enrollment.id = topics.userId
    `);
    await queryRunner.query(`ALTER TABLE \`enrollment_topics\` ADD CONSTRAINT \`FK_b72eccf7013759c0d55143c878f\` FOREIGN KEY (\`enrollmentId\`) REFERENCES \`enrollments\`(\`id\`) ON DELETE CASCADE ON UPDATE CASCADE`);
    await queryRunner.query(`ALTER TABLE \`enrollment_topics\` ADD CONSTRAINT \`FK_753cd31b656fa66e2ee26202601\` FOREIGN KEY (\`topicId\`) REFERENCES \`topic\`(\`id\`) ON DELETE CASCADE ON UPDATE CASCADE`);
  }

  private async repointEnrollmentReferences(queryRunner: QueryRunner) {
    await queryRunner.query(`DROP INDEX \`IDX_a42a1dc5780fb4a26ab4f9e775\` ON \`paper\``);
    await queryRunner.query(`ALTER TABLE \`paper\` CHANGE \`studentId\` \`enrollmentId\` int NOT NULL`);
    await queryRunner.query(`CREATE INDEX \`IDX_e7ade8c6627e7614b6bbfc62f4\` ON \`paper\` (\`enrollmentId\`)`);
    await queryRunner.query(`ALTER TABLE \`paper\` ADD CONSTRAINT \`FK_e7ade8c6627e7614b6bbfc62f44\` FOREIGN KEY (\`enrollmentId\`) REFERENCES \`enrollments\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`);

    // Both tables are empty at this point
    await queryRunner.query(`ALTER TABLE \`application\` DROP COLUMN \`studentId\`, ADD \`enrollmentId\` int NOT NULL`);
    await queryRunner.query(`ALTER TABLE \`application\` ADD CONSTRAINT \`FK_aa54916e0237a1a840b1c48a99c\` FOREIGN KEY (\`enrollmentId\`) REFERENCES \`enrollments\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`);
    await queryRunner.query(`ALTER TABLE \`submission\` DROP COLUMN \`studentId\`, ADD \`enrollmentId\` int NOT NULL`);
    await queryRunner.query(`CREATE INDEX \`IDX_1bee9e778fd887da1644e93306\` ON \`submission\` (\`enrollmentId\`)`);
    await queryRunner.query(`ALTER TABLE \`submission\` ADD CONSTRAINT \`FK_1bee9e778fd887da1644e933063\` FOREIGN KEY (\`enrollmentId\`) REFERENCES \`enrollments\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`);
    // Students that keep their paper register it again in the new session
    await queryRunner.query(`INSERT INTO \`submission\` (\`isSubmitted\`, \`enrollmentId\`) SELECT DISTINCT 0, \`enrollmentId\` FROM \`paper\` WHERE \`deletedAt\` IS NULL`);
  }

  private async dropOldTables(queryRunner: QueryRunner) {
    await queryRunner.query(`ALTER TABLE \`log\` DROP COLUMN \`userExtraDataId\``);
    for(const table of ['user_extra_data', 'address', 'student_topics', 'user']) {
      await queryRunner.query(`DROP TABLE \`${table}\``);
    }
  }

  private async addUserConstraints(queryRunner: QueryRunner) {
    const foreignKeys: [table: string, name: string, column: string, onDelete: string][] = [
      ['activation_token', 'FK_868ff6bf50e1490b68d985ed008', 'userId', 'CASCADE'],
      ['committee_member', 'FK_00f2ee69ff4f91e0216bb51d1b0', 'teacherId', 'NO ACTION'],
      ['document', 'FK_efb7e46d33872b088a2014d7975', 'uploadedById', 'SET NULL'],
      ['log', 'FK_ba7a581f00fc1047a742c9ef206', 'byUserId', 'NO ACTION'],
      ['log', 'FK_cea2ed3a494729d4b21edbd2983', 'userId', 'NO ACTION'],
      ['log', 'FK_f57b65b91616cd678ae9873a57a', 'impersonatedByUserId', 'NO ACTION'],
      ['offer', 'FK_8c71e2de9fae7ec3d0e9a101eb6', 'teacherId', 'NO ACTION'],
      ['paper', 'FK_17d96e51ee61725e0cc91204ef7', 'teacherId', 'SET NULL'],
      ['profile', 'FK_a24972ebd73b106250713dcddd9', 'userId', 'CASCADE'],
      ['refresh_token', 'FK_8e913e288156c133999341156ad', 'userId', 'CASCADE'],
      ['signature', 'FK_7300eb2628d8e5139f1f109f7eb', 'userId', 'CASCADE'],
      ['study_programs', 'FK_1256b4679a4c3e4f3dc648a6d85', 'secretaryId', 'SET NULL'],
    ];
    for(const [table, name, column, onDelete] of foreignKeys) {
      await queryRunner.query(`ALTER TABLE \`${table}\` ADD CONSTRAINT \`${name}\` FOREIGN KEY (\`${column}\`) REFERENCES \`users\`(\`id\`) ON DELETE ${onDelete} ON UPDATE NO ACTION`);
    }
  }

}
