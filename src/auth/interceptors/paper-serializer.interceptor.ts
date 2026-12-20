import {
  CallHandler,
  ExecutionContext,
  mixin,
  NestInterceptor,
  Type,
} from '@nestjs/common';
import { instanceToPlain } from 'class-transformer';
import { Observable, map } from 'rxjs';
import { DocumentCategory } from '../../lib/enums/document-category.enum';
import { ExamPart } from '../../lib/enums/exam-part.enum';
import { UserType } from '../../lib/enums/user-type.enum';
import { Paper } from '../../papers/entities/paper.entity';
import { RequestUser } from '../../lib/interfaces/jwt-payload.interface';

export function PaperInterceptor(
  {
    extractor,
    stripGrades = false,
  }: {
    extractor?: (value: any) => Paper | Paper[] | undefined,
    stripGrades?: boolean,
  } = {},
): Type<NestInterceptor> {

  class MixinInterceptor implements NestInterceptor {
    intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
      const { user } = context.switchToHttp().getRequest() as { user: RequestUser };

      return next.handle().pipe(
        map((data) => {
          const serializedData = instanceToPlain(data);
          const papers = extractor?.(serializedData) || serializedData;
          if (!papers) return serializedData;

          if (Array.isArray(papers)) {
            Object.assign(papers, papers.map((paper) => this.serializePaper(paper, user)));
          } else {
            Object.assign(papers, this.serializePaper(papers, user));
          }
          return serializedData;
        }),
      );
    }

    private serializePaper(paper: Partial<Paper>, user: RequestUser): Partial<Paper> {
      const { submission } = paper;
      if(user.type === UserType.Teacher && submission) {
        submission.requiredDocuments = submission.requiredDocuments?.filter(document => document.category === DocumentCategory.PaperFiles);
        submission.documents = submission.documents?.filter(document => document.category === DocumentCategory.PaperFiles);
        // Teachers do not see the grades of the written exam
        submission.equivalatedGrade = submission.equivalatedPart === ExamPart.Paper ? submission.equivalatedGrade : null;
      }
      if(user.type === UserType.Student || stripGrades) {
        paper.grades = undefined;
        if(!paper.committee?.finalGrades) {
          // @ts-ignore
          paper.gradeAverage = undefined;
        }
      }
      return paper;
    }
  }

  return mixin(MixinInterceptor);
}
