import { SetMetadata } from '@nestjs/common';

export const ALLOW_IN_CLOSED_SESSION_KEY = 'allow_in_closed_session';

/** Allows an action while a closed session is selected, because it does not change its data. */
export const AllowInClosedSession = () => SetMetadata(ALLOW_IN_CLOSED_SESSION_KEY, true);
