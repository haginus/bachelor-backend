import { Injectable, CanActivate, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { USER_TYPES_KEY } from '../decorators/user-types.decorator';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { ALLOW_WITHOUT_AREA_KEY } from '../decorators/allow-without-area.decorator';
import { UserType } from '../../lib/enums/user-type.enum';
import { JwtPayload } from '../../lib/interfaces/jwt-payload.interface';

@Injectable()
export class UserTypesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const getMetadata = <T>(key: string) => this.reflector.getAllAndOverride<T | undefined>(key, [
      context.getHandler(),
      context.getClass(),
    ]);
    const requiredTypes = getMetadata<UserType[]>(USER_TYPES_KEY);
    const { user } = context.switchToHttp().getRequest() as { user?: JwtPayload };
    if (requiredTypes) {
      return requiredTypes.some((type) => user?.type === type);
    }
    if (getMetadata<boolean>(IS_PUBLIC_KEY) || getMetadata<boolean>(ALLOW_WITHOUT_AREA_KEY)) {
      return true;
    }
    return !!user?.type;
  }
}
