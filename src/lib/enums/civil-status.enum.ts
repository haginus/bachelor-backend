export const CivilStatus = {
  NotMarried: 'not_married',
  Married: 'married',
  Divorced: 'divorced',
  Widowed: 'widow',
  ReMarried: 're_married',
} as const;

export type CivilStatus = typeof CivilStatus[keyof typeof CivilStatus];
