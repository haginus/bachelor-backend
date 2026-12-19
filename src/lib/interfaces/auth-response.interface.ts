import type { Enrollment } from "../../users/entities/enrollment.entity";
import type { User } from "../../users/entities/user.entity";
import type { UserType } from "../enums/user-type.enum";
import type { SessionArea } from "./jwt-payload.interface";

export interface UserArea extends SessionArea {
  type: UserType;
  enrollment?: Enrollment;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  user: User;
  /** Every area the user can switch to, including the current one */
  areas: UserArea[];
  error?: any;
}
