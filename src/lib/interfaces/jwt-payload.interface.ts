import type { UserType } from "../enums/user-type.enum";

/** The part of the application a user is acting in: a staff role, or one of their enrollments. */
export interface SessionArea {
  /** Null until the user enters an area */
  type: UserType | null;
  /** Set if and only if `type` is 'student' */
  enrollmentId: number | null;
}

/** The user that makes the request. A class, so that it can be used in decorated signatures. */
export class RequestUser implements SessionArea {
  id!: number;
  email!: string;
  type!: UserType | null;
  enrollmentId!: number | null;
  _impersonatedBy?: number;
  /** ID of the refresh token of the session */
  rti!: number;
}

/**
 * Access and refresh tokens are signed with the same key, so each one states what it can be used for.
 * Always check `tokenUse` after verifying a token.
 */
export interface JwtPayload extends RequestUser {
  tokenUse: 'access';
}

export interface RefreshTokenPayload {
  tokenUse: 'refresh';
  id: number;
  userId: number;
  iat: number;
}
