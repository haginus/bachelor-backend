import type { Paper } from "../papers/entities/paper.entity";
import type { SubmissionResult } from "./entities/submission-result.entity";
import { truncateNumber } from "../lib/utils";

export type ExamResult = Omit<SubmissionResult, 'submissionId' | 'submission'>;

/** Lowest grade needed in each part, if there are two */
const PART_PASS_GRADE = 5;
const AVERAGE_PASS_GRADE = 6;

/**
 * Calculates the result of the final examination. It needs the grades of the paper, the domain of
 * the student and, if there is a written exam, its grade.
 */
export function getExamResult(paper: Paper): ExamResult {
  const { hasWrittenExam } = paper.enrollment.studyProgram.domain;
  // Students that did not come to the written exam are graded with 0
  const writtenExamGrade = hasWrittenExam && paper.submission?.writtenExamGrade?.finalGrade || null;
  const paperGrade = paper.gradeAverage || null;
  const parts = hasWrittenExam ? [writtenExamGrade, paperGrade] : [paperGrade];
  const grades = parts.filter(grade => grade !== null);
  const average = grades.length === parts.length
    ? truncateNumber(grades.reduce((sum, grade) => sum + grade, 0) / grades.length, 2)
    : null;
  const isPromoted = average !== null && average >= AVERAGE_PASS_GRADE && grades.every(grade => grade >= PART_PASS_GRADE);
  return { hasWrittenExam, writtenExamGrade, paperGrade, average, isPromoted };
}
