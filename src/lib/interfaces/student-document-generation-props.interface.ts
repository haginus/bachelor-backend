import { ExamSession } from "../../common/entities/exam-session.entity";
import { Paper } from "../../papers/entities/paper.entity";
import { Enrollment } from "../../users/entities/enrollment.entity";

export interface StudentDocumentGenerationProps {
  enrollment: Enrollment;
  paper: Paper;
  sessionSettings: ExamSession;
  signatureSample?: string;
}