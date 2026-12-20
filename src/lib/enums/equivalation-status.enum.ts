export const EquivalationStatus = {
  Pending: 'pending',
  Approved: 'approved',
  Rejected: 'rejected',
  Cancelled: 'cancelled',
} as const;

export type EquivalationStatus = typeof EquivalationStatus[keyof typeof EquivalationStatus];
