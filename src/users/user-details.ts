import type { User } from "./entities/user.entity";

/** Personal details without which the registration documents cannot be generated. */
const REQUIRED_USER_DETAILS = {
  dateOfBirth: (user: User) => user.dateOfBirth,
  citizenship: (user: User) => user.citizenship,
  placeOfBirthCountry: (user: User) => user.placeOfBirth?.country,
  placeOfBirthLocality: (user: User) => user.placeOfBirth?.locality,
  addressLocality: (user: User) => user.address?.locality,
  addressStreet: (user: User) => user.address?.street,
} as const satisfies Record<string, (user: User) => string | null | undefined>;

export type RequiredUserDetail = keyof typeof REQUIRED_USER_DETAILS;

export function getMissingUserDetails(user: User): RequiredUserDetail[] {
  return (Object.keys(REQUIRED_USER_DETAILS) as RequiredUserDetail[]).filter(detail => !REQUIRED_USER_DETAILS[detail](user));
}

export const PLACE_OF_BIRTH_FIELDS = ['country', 'region', 'locality'] as const;
export const ADDRESS_FIELDS = [...PLACE_OF_BIRTH_FIELDS, 'street', 'number', 'building', 'stair', 'floor', 'apartment'] as const;

/** Returns an object with every field. The missing ones are null. */
export function fillFields<K extends string>(object: Partial<Record<K, string | null>> | null | undefined, fields: readonly K[]) {
  return Object.fromEntries(fields.map(field => [field, object?.[field] || null])) as Record<K, string | null>;
}
