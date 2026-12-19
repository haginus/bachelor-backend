import { Raw } from "typeorm";
import { UserType } from "../lib/enums/user-type.enum";

/** SQL condition matching users that have a role. `roles` is stored as a comma-separated list. */
function roleCondition(rolesColumn: string, role: UserType) {
  // The role is interpolated in the query, so only accept known values.
  if(!Object.values(UserType).includes(role)) {
    throw new Error(`Unknown role: ${role}`);
  }
  return `FIND_IN_SET('${role}', ${rolesColumn}) > 0`;
}

/** Matches users that have a role, in find options */
export function HasRole(role: UserType) {
  return Raw<any>(rolesColumn => roleCondition(rolesColumn, role));
}

/** Matches users that have a role, in query builders */
export function hasRoleCondition(userAlias: string, role: UserType) {
  return roleCondition(`${userAlias}.roles`, role);
}
