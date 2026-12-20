import { SetMetadata } from '@nestjs/common';

export const SESSION_INDEPENDENT_KEY = 'session_independent';

/** Ignores the examination session selected by the user, because the data does not belong to one. */
export const SessionIndependent = () => SetMetadata(SESSION_INDEPENDENT_KEY, true);
