import { SetMetadata } from '@nestjs/common';

export const ALLOW_WITHOUT_AREA_KEY = 'allow_without_area';

/** Allows users that are signed in, but have not entered an area. They are refused everywhere else. */
export const AllowWithoutArea = () => SetMetadata(ALLOW_WITHOUT_AREA_KEY, true);
