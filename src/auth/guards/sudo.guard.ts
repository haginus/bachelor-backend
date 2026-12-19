import { Injectable, CanActivate, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { SUDO_KEY } from '../decorators/sudo.decorator';
import { Request } from 'express';
import { RequestUser } from '../../lib/interfaces/jwt-payload.interface';
import { UserType } from '../../lib/enums/user-type.enum';

@Injectable()
export class SudoGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiresSudo = this.reflector.getAllAndOverride<boolean>(SUDO_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!requiresSudo) {
      return true;
    }
    const request = context.switchToHttp().getRequest() as Request;
    const user = request.user as RequestUser | undefined;
    // TODO: require a recent FMI Identity sign-in. Until that is available, the password is not
    // checked. Some sudo endpoints have no other restriction, so the role check must stay.
    return user?.type === UserType.Admin;
  }
}
