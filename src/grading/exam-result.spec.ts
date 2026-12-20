import { Paper } from "../papers/entities/paper.entity";
import { getExamResult } from "./exam-result";

interface Grades {
  hasWrittenExam: boolean;
  writtenExam?: number;
  /** Average of each committee member */
  paper?: number[];
  equivalated?: ['written_exam' | 'paper', number];
}

function createPaper({ hasWrittenExam, writtenExam, paper = [], equivalated }: Grades): Paper {
  const grades = paper.map(grade => ({ forPaper: grade, forPresentation: grade }));
  return Object.assign(new Paper(), {
    enrollment: { studyProgram: { domain: { hasWrittenExam } } },
    submission: { writtenExamGrade: writtenExam === undefined ? null : { finalGrade: writtenExam }, equivalatedPart: equivalated?.[0] ?? null, equivalatedGrade: equivalated?.[1] ?? null },
    grades,
  });
}

describe('getExamResult', () => {

  it('passes a student with both parts and the average above the limits', () => {
    expect(getExamResult(createPaper({ hasWrittenExam: true, writtenExam: 5, paper: [7, 7] }))).toEqual({
      hasWrittenExam: true, writtenExamGrade: 5, paperGrade: 7, average: 6, isPromoted: true, equivalatedPart: null,
    });
  });

  it('fails a student that passed only one part, even if the average is high enough', () => {
    expect(getExamResult(createPaper({ hasWrittenExam: true, writtenExam: 4, paper: [10] }))).toMatchObject({ average: 7, isPromoted: false });
    expect(getExamResult(createPaper({ hasWrittenExam: true, writtenExam: 10, paper: [4] }))).toMatchObject({ average: 7, isPromoted: false });
  });

  it('fails a student that passed both parts with a low average', () => {
    expect(getExamResult(createPaper({ hasWrittenExam: true, writtenExam: 5, paper: [6] }))).toMatchObject({ average: 5.5, isPromoted: false });
  });

  it('does not round the average up', () => {
    // (5 + 6.99) / 2 = 5.995
    expect(getExamResult(createPaper({ hasWrittenExam: true, writtenExam: 5, paper: [7, 7, 6.98] }))).toMatchObject({ paperGrade: 6.99, average: 5.99, isPromoted: false });
  });

  it('does not lose a digit because of floating point errors', () => {
    expect(getExamResult(createPaper({ hasWrittenExam: true, writtenExam: 9, equivalated: ['paper', 7.12] }))).toMatchObject({ average: 8.06 });
    expect(getExamResult(createPaper({ hasWrittenExam: false, paper: [8, 8, 8, 8, 9] }))).toMatchObject({ paperGrade: 8.2, average: 8.2 });
  });

  it('has no average for students that were absent from a part', () => {
    expect(getExamResult(createPaper({ hasWrittenExam: true, writtenExam: 0, paper: [9] }))).toEqual({
      hasWrittenExam: true, writtenExamGrade: null, paperGrade: 9, average: null, isPromoted: false, equivalatedPart: null,
    });
    expect(getExamResult(createPaper({ hasWrittenExam: true, writtenExam: 9 }))).toMatchObject({ paperGrade: null, average: null, isPromoted: false });
  });

  it('only considers the paper if there is no written exam', () => {
    expect(getExamResult(createPaper({ hasWrittenExam: false, paper: [6] }))).toEqual({
      hasWrittenExam: false, writtenExamGrade: null, paperGrade: 6, average: 6, isPromoted: true, equivalatedPart: null,
    });
    expect(getExamResult(createPaper({ hasWrittenExam: false, paper: [5.5] }))).toMatchObject({ average: 5.5, isPromoted: false });
    expect(getExamResult(createPaper({ hasWrittenExam: false }))).toMatchObject({ average: null, isPromoted: false });
  });

  it('uses the grade of the equivalated part', () => {
    expect(getExamResult(createPaper({ hasWrittenExam: true, paper: [7], equivalated: ['written_exam', 5] }))).toEqual({
      hasWrittenExam: true, writtenExamGrade: 5, paperGrade: 7, average: 6, isPromoted: true, equivalatedPart: 'written_exam',
    });
    expect(getExamResult(createPaper({ hasWrittenExam: true, writtenExam: 5, equivalated: ['paper', 8.33] }))).toEqual({
      hasWrittenExam: true, writtenExamGrade: 5, paperGrade: 8.33, average: 6.66, isPromoted: true, equivalatedPart: 'paper',
    });
  });

  it('still needs the other part', () => {
    expect(getExamResult(createPaper({ hasWrittenExam: true, equivalated: ['paper', 10] }))).toMatchObject({ average: null, isPromoted: false });
    expect(getExamResult(createPaper({ hasWrittenExam: true, writtenExam: 4, equivalated: ['paper', 10] }))).toMatchObject({ average: 7, isPromoted: false });
  });

});
