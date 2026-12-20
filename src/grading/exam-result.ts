import type { Paper } from "../papers/entities/paper.entity";
import type { SubmissionResult } from "./entities/submission-result.entity";
import { ExamPart } from "../lib/enums/exam-part.enum";
import { truncateNumber } from "../lib/utils";

export type ExamResult = Omit<SubmissionResult, 'submissionId' | 'submission'>;

/** Lowest grade needed in each part, if there are two */
export const PART_PASS_GRADE = 5;
export const AVERAGE_PASS_GRADE = 6;

/**
 * Calculates the result of the final examination. It needs the grades of the paper, the domain of
 * the student and their submission, along with the grade of the written exam, if there is one.
 */
export function getExamResult(paper: Paper): ExamResult {
  const { hasWrittenExam } = paper.enrollment.studyProgram.domain;
  const { equivalatedPart = null, equivalatedGrade = null, writtenExamGrade: writtenExam } = paper.submission;
  // Students that did not come to the written exam are graded with 0
  const writtenExamGrade = hasWrittenExam && (equivalatedPart === ExamPart.WrittenExam ? equivalatedGrade : writtenExam?.finalGrade) || null;
  const paperGrade = (equivalatedPart === ExamPart.Paper ? equivalatedGrade : paper.gradeAverage) || null;
  const parts = hasWrittenExam ? [writtenExamGrade, paperGrade] : [paperGrade];
  const grades = parts.filter(grade => grade !== null);
  const average = grades.length === parts.length
    ? truncateNumber(grades.reduce((sum, grade) => sum + grade, 0) / grades.length, 2)
    : null;
  const isPromoted = average !== null && average >= AVERAGE_PASS_GRADE && grades.every(grade => grade >= PART_PASS_GRADE);
  return { hasWrittenExam, writtenExamGrade, paperGrade, average, isPromoted, equivalatedPart };
}
