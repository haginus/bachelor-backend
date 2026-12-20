import { View, Text } from "@react-pdf/renderer";
import React from "react";
import { Committee } from "../grading/entities/committee.entity";
import { NUMBERS, PAPER_TYPES } from "./constants";
import { Paper } from "../papers/entities/paper.entity";
import { Submission } from "../grading/entities/submission.entity";
import { StudyProgram } from "../users/entities/study-program.entity";
import { Enrollment } from "../users/entities/enrollment.entity";
import { User } from "../users/entities/user.entity";
import { ExamPart } from "../lib/enums/exam-part.enum";
import { PaperType } from "../lib/enums/paper-type.enum";
import { getExamResult } from "../grading/exam-result";
import { truncateNumber } from "../lib/utils";

export function flattenStyles(style: React.ComponentProps<typeof View | typeof Text>['style']) {
  if(Array.isArray(style)) {
    return style.reduce((acc, val) => ({ ...acc, ...flattenStyles(val) }), {});
  }
  return style;
}

export function getStudyProgramName(studyProgram: StudyProgram) {
  return [studyProgram.catalogName, studyProgram.name].filter(Boolean).join(' / ');
}

/** Last name, parent's initial and first name, as printed in catalogs */
export function getCatalogName(user: User) {
  return [user.lastName, user.parentInitial, user.firstName].filter(Boolean).join(' ');
}

/** Name of the student's directory in the final report */
export function getStudentDirectoryName(enrollment: Enrollment) {
  return `${enrollment.groupName}_${enrollment.user.fullName}`;
}

export function getPaperTypeName(paperType: PaperType | null) {
  return paperType ? PAPER_TYPES[paperType] : '';
}

const countryNames = new Intl.DisplayNames(['ro'], { type: 'region' });

/** Romanian name of a country, given its ISO 3166-1 alpha-2 code */
export function getCountryName(code: string | null | undefined) {
  if(!code) {
    return '';
  }
  return /^[A-Z]{2}$/i.test(code) ? countryNames.of(code.toUpperCase()) ?? code : code;
}

export function getWrittenExamGrade(submission: Submission) {
  const grade = submission?.writtenExamGrade?.finalGrade;
  return !!grade ? grade : null;
}

export const EQUIVALATED_NOTE = '* Notă echivalată dintr-o sesiune anterioară';

/** The grades printed in the final catalogs. Those from previous sessions are marked. */
export function getCatalogGrades(paper: Paper, equivalatedMark = '*') {
  const { writtenExamGrade, paperGrade, average, equivalatedPart } = getExamResult(paper);
  const format = (grade: number | null, part?: ExamPart) => (
    grade === null ? 'ABSENT' : grade.toFixed(2) + (part && part === equivalatedPart ? equivalatedMark : '')
  );
  return {
    writtenExam: format(writtenExamGrade, ExamPart.WrittenExam),
    paper: format(paperGrade, ExamPart.Paper),
    average: format(average),
  };
}

export function hasEquivalatedGrades(papers: Paper[]) {
  return papers.some(paper => paper.enrollment.studyProgram.domain.hasWrittenExam && !!paper.submission.equivalatedPart);
}

/** Whether the final examination was passed */
export function hasPassed(paper: Paper) {
  return getExamResult(paper).isPromoted;
}

export function gradeAverageString(committee: Committee, grade: number | null | undefined) {
  if(grade === undefined || grade === null) {
    return committee.finalGrades ? 'ABSENT' : '';
  }
  const gradeString = truncateNumber(grade, 2).toFixed(2).replace('.', ',');
  const supraunitaryPart = Math.floor(grade);
  const unitaryPart = gradeString.split(',')[1];
  return `${gradeString} (${NUMBERS[supraunitaryPart]}${unitaryPart == '00' ? '' : ` ${unitaryPart}%`})`;
}