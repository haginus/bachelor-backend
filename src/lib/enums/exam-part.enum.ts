/** The parts of the final examination, for domains that have a written exam */
export const ExamPart = {
  WrittenExam: 'written_exam',
  Paper: 'paper',
} as const;

export type ExamPart = typeof ExamPart[keyof typeof ExamPart];
