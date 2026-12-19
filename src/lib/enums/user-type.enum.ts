export const UserType = {
  Admin: 'admin',
  Secretary: 'secretary',
  Student: 'student',
  Teacher: 'teacher',
} as const;

export type UserType = typeof UserType[keyof typeof UserType];

export type StaffRole = Exclude<UserType, 'student'>;

export const STAFF_ROLES: readonly StaffRole[] = [UserType.Admin, UserType.Secretary, UserType.Teacher];

export function isStaffRole(role: UserType): role is StaffRole {
  return role !== UserType.Student;
}
