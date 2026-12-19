import { BadRequestException, Injectable } from "@nestjs/common";
import { pick } from "lodash";
import { CsvParserService } from "../../csv/csv-parser.service";
import { ImportJobsService } from "../../common/services/import-jobs.service";
import { UserType } from "../../lib/enums/user-type.enum";
import { ImportResponse } from "../../lib/interfaces/import-response.interface";
import { ImportSpecification } from "../../lib/interfaces/import-specification.interface";
import { RequestUser } from "../../lib/interfaces/jwt-payload.interface";
import { EnrollmentDto } from "../dto/enrollment.dto";
import { StudentImportDto } from "../dto/student-import.dto";
import { TeacherImportDto } from "../dto/teacher-import.dto";
import { UserImportDto } from "../dto/user-import.dto";
import { Enrollment } from "../entities/enrollment.entity";
import { User } from "../entities/user.entity";
import { EnrollmentsService } from "./enrollments.service";
import { StudyProgramsService } from "./study-programs.service";
import { UsersService } from "./users.service";
import { translate } from "../../i18n/translate";

@Injectable()
export class UserImportsService {

  constructor(
    private readonly usersService: UsersService,
    private readonly enrollmentsService: EnrollmentsService,
    private readonly studyProgramsService: StudyProgramsService,
    private readonly csvParserService: CsvParserService,
    private readonly importJobsService: ImportJobsService,
  ) {}

  async import(file: Buffer, { role, studyProgramId }: UserImportDto, requestUser: RequestUser) {
    if(role === UserType.Teacher) {
      return this.importTeachers(file, requestUser);
    }
    if(!studyProgramId) {
      throw new BadRequestException(translate('errors.enrollments.studyProgramRequired'));
    }
    return this.importStudents(file, studyProgramId, requestUser);
  }

  private async importTeachers(file: Buffer, requestUser: RequestUser): Promise<ImportResponse<TeacherImportDto, User>> {
    const dtos = await this.csvParserService.parse(file, TeacherImportDto);
    const importJob = this.importJobsService.createJob<TeacherImportDto, User>(dtos, async (dto) => {
      const teacher = await this.usersService.create({ ...dto, roles: [UserType.Teacher] }, requestUser);
      return { result: 'created', data: teacher };
    });
    return importJob.getStatus();
  }

  private async importStudents(file: Buffer, studyProgramId: number, requestUser: RequestUser): Promise<ImportResponse<StudentImportDto, Enrollment>> {
    await this.studyProgramsService.findOne(studyProgramId);
    const dtos = await this.csvParserService.parse(file, StudentImportDto);
    const importJob = this.importJobsService.createJob<StudentImportDto, Enrollment>(dtos, async (dto) => {
      const details = pick(dto, ['firstName', 'lastName', 'cnp', 'email']);
      const enrollmentDto: EnrollmentDto = {
        studyProgramId,
        ...pick(dto, ['groupName', 'promotionYear', 'enrollmentNumber', 'enrollmentYear', 'fundingForm']),
      };
      const existingUser = await this.usersService.findOneByEmailNullable(dto.email);
      if(!existingUser) {
        const user = await this.usersService.create({ ...details, enrollments: [enrollmentDto] }, requestUser);
        const enrollment = user.enrollments.find(enrollment => enrollment.studyProgramId === studyProgramId && !enrollment.graduatedAt)!;
        return { result: 'created', data: await this.enrollmentsService.findOne(enrollment.id) };
      }
      if(!existingUser.roles.includes(UserType.Student)) {
        throw new BadRequestException(translate('errors.users.emailUsedByNonStudent'));
      }
      if(existingUser.identityId) {
        throw new BadRequestException(translate('errors.users.managedByIdentity'));
      }
      let documentsGenerated = false;
      if(this.usersService.canEditDetails(existingUser, requestUser)) {
        // The email address matches regardless of its case, so keep the existing one
        const result = await this.usersService.update(existingUser.id, { ...details, email: existingUser.email }, requestUser);
        documentsGenerated = result.documentsGenerated;
      }
      const existingEnrollment = existingUser.enrollments.find(enrollment => enrollment.studyProgramId === studyProgramId && !enrollment.graduatedAt);
      if(!existingEnrollment) {
        return { result: 'created', data: await this.enrollmentsService.create(existingUser.id, enrollmentDto, requestUser) };
      }
      const result = await this.enrollmentsService.update(existingUser.id, existingEnrollment.id, enrollmentDto, requestUser);
      documentsGenerated ||= result.documentsGenerated;
      return {
        result: 'updated',
        data: result.result,
        warnings: documentsGenerated ? ['Documentele au fost regenerate.'] : [],
      };
    });
    return importJob.getStatus();
  }

  getImportSpecification(role: UserImportDto['role']): ImportSpecification {
    if(role === UserType.Teacher) {
      return this.csvParserService.getImportSpecification(TeacherImportDto, {
        fileName: 'Exemplu import profesori.csv',
        mimeType: 'text/csv;charset=utf-8',
        encoding: 'utf-8',
        content: `Titlu,Nume,Prenume,CNP,E-mail
Prof.univ.dr.,Popescu,Ion,,ion.popescu@email.org
Conf.univ.dr.,Popescu,Ioana,2910706125181,ioana.popescu@email.org
`,
      });
    }
    return this.csvParserService.getImportSpecification(StudentImportDto, {
      fileName: 'Exemplu import studenți.csv',
      mimeType: 'text/csv;charset=utf-8',
      encoding: 'utf-8',
      content: `Nume,Prenume,CNP,E-mail,Grupă,Promoție,Număr matricol,An înmatriculare,Formă finanțare
Popescu,Ion,,ion.popescu@email.org,331,2026,123/2023,2023,buget
Popescu,Ioana,2910706125181,ioana.popescu@email.org,331,2026,124/2023,2023,taxă
`,
    }, { isStream: true });
  }

}
