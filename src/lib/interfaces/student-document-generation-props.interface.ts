import { SessionSettings } from "../../common/entities/session-settings.entity";
import { Paper } from "../../papers/entities/paper.entity";
import { Enrollment } from "../../users/entities/enrollment.entity";

export interface StudentDocumentGenerationProps {
  enrollment: Enrollment;
  paper: Paper;
  sessionSettings: SessionSettings;
  signatureSample?: string;
}