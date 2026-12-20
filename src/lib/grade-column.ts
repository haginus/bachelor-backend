/** Options of a column that stores a grade with two decimal places, or none */
export const gradeColumn = {
  type: 'decimal',
  precision: 4,
  scale: 2,
  nullable: true,
  transformer: {
    to: (value: number | null) => value,
    from: (value: string | null) => value === null ? null : Number(value),
  },
} as const;
